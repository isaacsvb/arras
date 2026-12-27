import type { AiProviderId } from "./types";
import type { Effort } from "../../types";

/**
 * Configuração do provedor de IA, lida do ambiente (.env) ou de data/settings.json.
 * Regra "free-first": sem nenhuma chave, o padrão é o Gemini CLI local (keyless).
 * Com GEMINI_API_KEY no .env, o padrão passa a ser o SDK oficial do Google.
 */

export interface AiConfig {
  provider: AiProviderId;
  /** Chave da API do Google, quando o modo "google" estiver em uso. */
  apiKey: string | null;
  /** Modelo de texto. */
  textModel: string;
  /** Modelo de imagem (Nano Banana por padrão). */
  imageModel: string;
  /** Caminho/binário do Gemini CLI. */
  cliCommand: string;
  /** Argumentos extras fixos para o CLI (separados por espaço), se o usuário quiser. */
  cliArgs: string[];
  /** Flag do CLI que recebe o prompt. Padrão "-p" (Gemini CLI / Antigravity). */
  cliPromptFlag: string;
  /** Flag do CLI que escolhe o modelo. Padrão "-m". Vazio desativa. */
  cliModelFlag: string;
  /** Enviar thinkingConfig à API do Google? Desligado por padrão (os modelos 3.x recusam). */
  thinking: boolean;
}

// Aliases "latest" acompanham o modelo atual e evitam modelos aposentados (ex.: gemini-2.5-flash
// foi descontinuado para contas novas). Dá para fixar outro nome por AI_TEXT_MODEL / AI_IMAGE_MODEL.
const DEFAULT_TEXT_MODEL = "gemini-flash-latest";
const DEFAULT_IMAGE_MODEL = "gemini-2.5-flash-image";

function env(name: string): string | null {
  const value = process.env[name];
  return value && value.trim() ? value.trim() : null;
}

/** Lê a chave da API do Google em qualquer um dos nomes aceitos. */
export function resolveApiKey(): string | null {
  return env("GEMINI_API_KEY") ?? env("GOOGLE_API_KEY") ?? env("GOOGLE_GENAI_API_KEY");
}

/**
 * Decide o provedor:
 * - AI_PROVIDER=google|gemini-cli força o modo.
 * - Sem AI_PROVIDER: usa "google" se houver GEMINI_API_KEY; senão "gemini-cli".
 */
export function resolveConfig(): AiConfig {
  const apiKey = resolveApiKey();
  const explicit = env("AI_PROVIDER")?.toLowerCase();
  let provider: AiProviderId;
  if (explicit === "google" || explicit === "api") provider = "google";
  else if (explicit === "gemini-cli" || explicit === "cli") provider = "gemini-cli";
  else provider = apiKey ? "google" : "gemini-cli";

  return {
    provider,
    apiKey,
    textModel: env("AI_TEXT_MODEL") ?? env("GEMINI_MODEL") ?? DEFAULT_TEXT_MODEL,
    imageModel: env("AI_IMAGE_MODEL") ?? DEFAULT_IMAGE_MODEL,
    cliCommand: env("GEMINI_CLI") ?? env("AI_CLI_COMMAND") ?? "gemini",
    cliArgs: (env("AI_CLI_ARGS") ?? "").split(/\s+/).filter(Boolean),
    cliPromptFlag: env("AI_CLI_PROMPT_FLAG") ?? "-p",
    cliModelFlag: env("AI_CLI_MODEL_FLAG") ?? "-m",
    thinking: /^(on|true|1)$/i.test(env("AI_THINKING") ?? ""),
  };
}

/** Mapeia o esforço do Arrasta para uma dica textual (usada no prompt do CLI). */
export function effortHint(effort: Effort | undefined): string {
  switch (effort) {
    case "high":
      return "Pense com cuidado antes de responder.";
    case "medium":
      return "Pense o necessário antes de responder.";
    default:
      return "Responda de forma direta.";
  }
}
