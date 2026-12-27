import { resolveConfig, type AiConfig } from "./config";
import { GeminiCliProvider } from "./gemini-cli";
import { GoogleGenAiProvider } from "./google";
import type { AiProvider, ProviderStatus } from "./types";

export { AiError } from "./types";
export type { AiProvider, AiUsage, GenerateOptions, ProviderStatus } from "./types";

/** Monta o provedor conforme a configuração (.env / padrão free-first). */
export function createProvider(config: AiConfig = resolveConfig()): AiProvider {
  return config.provider === "google" ? new GoogleGenAiProvider(config) : new GeminiCliProvider(config);
}

/** O provedor é resolvido a cada chamada para refletir mudanças no .env sem reiniciar módulos. */
export function provider(): AiProvider {
  return createProvider();
}

export async function providerStatus(): Promise<ProviderStatus> {
  return provider().status();
}
