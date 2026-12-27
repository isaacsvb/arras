/**
 * Camada de compatibilidade. O Arrasta já não usa o Codex/ChatGPT: as tarefas agora passam
 * pela camada de provedor de IA em `./ai` (Gemini CLI local por padrão, ou o SDK @google/genai
 * quando houver GEMINI_API_KEY). Este arquivo mantém a API antiga (`runCodex`, `CodexError`,
 * `authStatus`, etc.) para não tocar nos muitos pontos de chamada, redirecionando tudo ao provedor.
 */
import { AiError, provider, providerStatus } from "./ai";
import type { AiUsage } from "./ai";
import type { AuthStatus, ModelOption } from "../types";
import type { GenerateOptions } from "./ai/types";

/** Erro de IA. `needsLogin` vira sinônimo de `needsSetup` para a interface existente. */
export class CodexError extends Error {
  needsLogin: boolean;
  constructor(message: string, needsLogin = false) {
    super(message);
    this.name = "CodexError";
    this.needsLogin = needsLogin;
  }
}

function toCodexError(error: unknown): CodexError {
  if (error instanceof CodexError) return error;
  if (error instanceof AiError) return new CodexError(error.message, error.needsSetup);
  if (error instanceof Error) return new CodexError(error.message);
  return new CodexError("Algo deu errado do nosso lado. Tente de novo.");
}

export interface CodexUsage {
  inputTokens: number;
  cachedInputTokens: number | null;
  outputTokens: number;
}

export type RunOptions = GenerateOptions;

/** Roda uma tarefa de IA e devolve o JSON no formato do schema pedido. */
export async function runCodex<T>(options: RunOptions): Promise<T> {
  try {
    return await provider().generate<T>({
      ...options,
      onUsage: options.onUsage ? (usage: AiUsage) => options.onUsage?.(usage) : undefined,
    });
  } catch (error) {
    throw toCodexError(error);
  }
}

/**
 * Antes, o Codex gravava a imagem numa pasta e esta função a localizava pelo id da conversa.
 * Agora o provedor devolve os bytes direto (ver `/api/image`), então isto é mantido só por
 * compatibilidade e devolve uma lista vazia.
 */
export async function generatedImages(_threadId: string): Promise<string[]> {
  return [];
}

/** Estado para a interface: com o provedor pronto, a app abre direto, sem login. */
export async function authStatus(): Promise<AuthStatus> {
  const status = await providerStatus();
  return {
    connected: status.connected,
    mode: "app",
    email: null,
    name: status.label,
    plan: null,
    method: null,
    loginPending: false,
    loginUrl: null,
    loginError: status.detail,
    system: null,
  };
}

/** O provedor não expõe uma lista de modelos; o modelo vem do .env/config. */
export async function listModels(): Promise<ModelOption[]> {
  return [];
}

// O login OAuth do ChatGPT deixou de existir. As funções abaixo viram operações vazias
// para manter a rota /api/auth funcionando sem quebrar a interface.
export async function startLogin(): Promise<{ url: string | null; error: string | null }> {
  return { url: null, error: null };
}

export async function cancelLogin(): Promise<void> {}

export async function logout(): Promise<void> {}
