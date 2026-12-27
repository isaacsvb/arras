import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { effortHint, type AiConfig } from "./config";
import { friendly, lastLine } from "./errors";
import { parseJson, withSchemaInstruction } from "./json";
import { AiError, type AiProvider, type GenerateOptions, type GeneratedImage, type ImageOptions, type ProviderStatus } from "./types";

const RUN_TIMEOUT_MS = 6 * 60 * 1000;

/**
 * Provedor que fala com um CLI local de IA (Gemini CLI `gemini -p` ou o CLI do Antigravity).
 * Não exige chave: usa o login/local do próprio CLI. Mantém o mesmo contrato JSON do frontend,
 * injetando o schema no prompt e extraindo o objeto JSON da resposta em texto.
 */
export class GeminiCliProvider implements AiProvider {
  readonly id = "gemini-cli" as const;
  readonly label = "Gemini CLI";
  /** O CLI não expõe geração de imagem de forma estável; imagens pedem o modo API. */
  readonly supportsImages = false;

  constructor(private readonly config: AiConfig) {}

  async generate<T>(options: GenerateOptions): Promise<T> {
    options.onThread?.(randomUUID());
    options.onEvent?.({ type: "status", text: "Pensando com o Gemini CLI" });

    const imageRefs = (options.images ?? []).map((p) => `@${p}`).join(" ");
    const prompt = [
      effortHint(options.effort),
      imageRefs ? `Analise as imagens anexadas: ${imageRefs}` : "",
      withSchemaInstruction(options.prompt, options.schema),
    ]
      .filter(Boolean)
      .join("\n\n");

    const text = await this.run(prompt, options.signal);
    const result = parseJson<T>(text);
    options.onUsage?.({ inputTokens: 0, cachedInputTokens: null, outputTokens: 0 });
    return result;
  }

  async generateImage(_options: ImageOptions): Promise<GeneratedImage> {
    throw new AiError(
      "A geração de imagens pelo Gemini CLI não está disponível. Defina GEMINI_API_KEY no .env para gerar imagens pelo modo API (Nano Banana).",
      true,
    );
  }

  async status(): Promise<ProviderStatus> {
    const found = await this.cliAvailable();
    return {
      connected: found,
      provider: this.id,
      label: this.label,
      model: this.config.textModel,
      detail: found ? null : `Não encontrei o comando "${this.config.cliCommand}". Instale o Gemini CLI (npm i -g @google/gemini-cli) ou defina GEMINI_API_KEY no .env.`,
      images: false,
    };
  }

  private cliAvailable(): Promise<boolean> {
    if (this.config.cliCommand.includes("/") || this.config.cliCommand.includes("\\")) {
      return Promise.resolve(existsSync(this.config.cliCommand));
    }
    return new Promise((resolve) => {
      const probe = spawn(process.platform === "win32" ? "where" : "which", [this.config.cliCommand], { stdio: "ignore" });
      probe.on("exit", (code) => resolve(code === 0));
      probe.on("error", () => resolve(false));
    });
  }

  private run(prompt: string, signal?: AbortSignal): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      const args = [...this.config.cliArgs];
      if (this.config.cliModelFlag && this.config.textModel) args.push(this.config.cliModelFlag, this.config.textModel);
      // O prompt vai por stdin para não estourar o limite de tamanho da linha de comando.
      if (this.config.cliPromptFlag) args.push(this.config.cliPromptFlag);

      const child = spawn(/*turbopackIgnore: true*/ this.config.cliCommand, args, {
        stdio: ["pipe", "pipe", "pipe"],
        env: process.env,
      });

      let stdout = "";
      let stderr = "";
      let settled = false;
      const finish = (fn: () => void) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
        fn();
      };

      const onAbort = () => {
        child.kill("SIGTERM");
        finish(() => reject(new AiError("Cancelado.")));
      };
      const timer = setTimeout(() => {
        child.kill("SIGTERM");
        finish(() => reject(new AiError("A IA demorou demais e eu parei. Tente de novo.")));
      }, RUN_TIMEOUT_MS);

      if (signal?.aborted) return onAbort();
      signal?.addEventListener("abort", onAbort, { once: true });

      child.stdout?.on("data", (chunk: Buffer) => (stdout += chunk.toString()));
      child.stderr?.on("data", (chunk: Buffer) => (stderr = (stderr + chunk.toString()).slice(-4000)));
      child.on("error", (error) => {
        const message = /ENOENT/.test(error.message)
          ? `Não encontrei o comando "${this.config.cliCommand}". Instale o Gemini CLI ou ajuste GEMINI_CLI no .env.`
          : `Não consegui abrir o Gemini CLI: ${error.message}`;
        finish(() => reject(new AiError(message, true)));
      });
      child.on("exit", (code) => {
        if (code === 0 && stdout.trim()) return finish(() => resolve(stdout));
        const detail = lastLine(stderr) ?? lastLine(stdout) ?? `O Gemini CLI saiu com código ${code}.`;
        finish(() => reject(new AiError(friendly(detail))));
      });

      child.stdin?.end(prompt);
    });
  }
}
