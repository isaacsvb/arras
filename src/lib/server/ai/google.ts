import { promises as fs } from "node:fs";
import { randomUUID } from "node:crypto";
import type { AiConfig } from "./config";
import { friendly } from "./errors";
import { parseJson } from "./json";
import { TYPE_BY_EXT } from "../storage";
import { AiError, type AiProvider, type GenerateOptions, type GeneratedImage, type ImageOptions, type ProviderStatus } from "./types";

/**
 * Provedor que usa o SDK oficial do Google (@google/genai) com uma GEMINI_API_KEY.
 * Gera texto estruturado (JSON) e imagens (Nano Banana) direto do painel do editor.
 * O SDK é importado sob demanda para que o modo CLI não precise do pacote instalado.
 */
export class GoogleGenAiProvider implements AiProvider {
  readonly id = "google" as const;
  readonly label = "Google AI (Gemini)";
  readonly supportsImages = true;

  constructor(private readonly config: AiConfig) {}

  private async client() {
    if (!this.config.apiKey) {
      throw new AiError("Defina GEMINI_API_KEY no .env para usar o modo API do Google.", true);
    }
    let mod: typeof import("@google/genai");
    try {
      mod = await import("@google/genai");
    } catch {
      throw new AiError("O pacote @google/genai não está instalado. Rode `npm run setup`.", true);
    }
    return new mod.GoogleGenAI({ apiKey: this.config.apiKey });
  }

  async generate<T>(options: GenerateOptions): Promise<T> {
    options.onThread?.(randomUUID());
    options.onEvent?.({ type: "status", text: "Pensando com o Gemini" });
    const ai = await this.client();

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [{ text: options.prompt }];
    for (const file of options.images ?? []) {
      try {
        const data = await fs.readFile(file);
        parts.push({ inlineData: { mimeType: mimeOf(file), data: data.toString("base64") } });
      } catch {
        // Uma imagem ilegível não deve derrubar a tarefa inteira.
      }
    }

    try {
      const response = await ai.models.generateContent({
        model: this.config.textModel,
        contents: [{ role: "user", parts }],
        config: {
          responseMimeType: "application/json",
          responseSchema: toGeminiSchema(options.schema),
          abortSignal: options.signal,
          ...thinkingFor(options.effort, this.config.thinking),
        },
      });
      const usage = response.usageMetadata;
      if (usage) {
        options.onUsage?.({
          inputTokens: usage.promptTokenCount ?? 0,
          cachedInputTokens: usage.cachedContentTokenCount ?? null,
          outputTokens: usage.candidatesTokenCount ?? 0,
        });
      }
      const text = response.text ?? "";
      if (!text.trim()) throw new AiError("A IA não respondeu. Tente de novo.");
      return parseJson<T>(text);
    } catch (error) {
      throw asAiError(error, options.signal);
    }
  }

  async generateImage(options: ImageOptions): Promise<GeneratedImage> {
    const ai = await this.client();
    try {
      const response = await ai.models.generateContent({
        model: this.config.imageModel,
        contents: options.prompt,
        config: { abortSignal: options.signal },
      });
      const parts = response.candidates?.[0]?.content?.parts ?? [];
      for (const part of parts) {
        const inline = part.inlineData;
        if (inline?.data) {
          return {
            data: Buffer.from(inline.data, "base64"),
            extension: extOf(inline.mimeType),
          };
        }
      }
      // Sem imagem: o modelo pode ter devolvido só texto explicando a recusa.
      const note = parts.map((p) => p.text).filter(Boolean).join(" ").trim();
      throw new AiError(note || "A IA não gerou a imagem desta vez. Tente de novo.");
    } catch (error) {
      throw asAiError(error, options.signal);
    }
  }

  async status(): Promise<ProviderStatus> {
    const ready = Boolean(this.config.apiKey);
    return {
      connected: ready,
      provider: this.id,
      label: this.label,
      model: this.config.textModel,
      detail: ready ? null : "Defina GEMINI_API_KEY no .env para usar o modo API do Google.",
      images: true,
    };
  }
}

function mimeOf(file: string): string {
  const ext = file.split(".").pop()?.toLowerCase() ?? "";
  return TYPE_BY_EXT[ext] ?? "image/jpeg";
}

function extOf(mimeType: string | undefined): string {
  if (!mimeType) return "png";
  if (/png/.test(mimeType)) return "png";
  if (/webp/.test(mimeType)) return "webp";
  return "jpg";
}

function thinkingFor(effort: GenerateOptions["effort"], enabled: boolean) {
  // Os modelos Gemini 3.x recusam thinkingBudget (erro 400). Por padrão não enviamos
  // thinkingConfig: o modelo decide o raciocínio sozinho, o que funciona em 2.5 e 3.x.
  // Só enviamos um orçamento quando AI_THINKING=on e o esforço for medium/high.
  if (!enabled || effort === "low" || !effort) return {};
  const budget = effort === "high" ? 4096 : 1024;
  return { thinkingConfig: { thinkingBudget: budget } };
}

function asAiError(error: unknown, signal?: AbortSignal): AiError {
  if (signal?.aborted) return new AiError("Cancelado.");
  if (error instanceof AiError) return error;
  const detail = error instanceof Error ? error.message : String(error);
  return new AiError(friendly(detail));
}

/**
 * O JSON Schema do Arrasta usa `additionalProperties: false` e tipos como ["string","null"],
 * que o SDK do Gemini não aceita. Converte para o formato que o responseSchema espera.
 */
type JsonSchema = {
  type?: string | string[];
  properties?: Record<string, JsonSchema>;
  items?: JsonSchema;
  required?: string[];
  enum?: unknown[];
  minItems?: number;
  maxItems?: number;
  [key: string]: unknown;
};

function toGeminiSchema(schema: object): Record<string, unknown> {
  return convert(schema as JsonSchema);
}

function convert(node: JsonSchema): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  // Tipos união com null viram o tipo base + nullable.
  let type = node.type;
  if (Array.isArray(type)) {
    const base = type.find((t) => t !== "null");
    if (type.includes("null")) result.nullable = true;
    type = base;
  }
  if (typeof type === "string") result.type = type.toUpperCase();
  if (node.enum) result.enum = node.enum;
  if (typeof node.minItems === "number") result.minItems = node.minItems;
  if (typeof node.maxItems === "number") result.maxItems = node.maxItems;
  if (node.items) result.items = convert(node.items);
  if (node.properties) {
    result.properties = Object.fromEntries(Object.entries(node.properties).map(([key, value]) => [key, convert(value)]));
    if (node.required) result.required = node.required;
  }
  return result;
}
