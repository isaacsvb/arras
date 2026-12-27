import type { AgentEvent, Effort } from "../../types";

/** Uso de tokens reportado por um provedor, quando disponível. */
export interface AiUsage {
  inputTokens: number;
  cachedInputTokens: number | null;
  outputTokens: number;
}

/** Um pedido de geração de texto estruturado (JSON) para o provedor de IA. */
export interface GenerateOptions {
  /** O prompt completo, já montado pelos arquivos de prompts/schema do Arrasta. */
  prompt: string;
  /** O JSON Schema que a resposta precisa seguir, campo por campo. */
  schema: object;
  /** Caminhos de imagens locais para o modelo analisar. */
  images?: string[];
  /** Esforço de raciocínio pedido (low/medium/high). O provedor mapeia para o seu equivalente. */
  effort?: Effort;
  /** Permite ao modelo abrir páginas da web, quando o provedor suportar. */
  webSearch?: boolean;
  /** Redação e análise não precisam de ferramentas de shell. */
  disableShell?: boolean;
  signal?: AbortSignal;
  onEvent?: (event: AgentEvent) => void;
  onUsage?: (usage: AiUsage) => void;
  /** Id da conversa; usado para agrupar as imagens que ela gera. */
  onThread?: (id: string) => void;
}

/** Um pedido de geração de imagem. Devolve os bytes da imagem. */
export interface ImageOptions {
  prompt: string;
  signal?: AbortSignal;
}

export interface GeneratedImage {
  data: Buffer;
  /** Extensão sem ponto: "png", "jpg" ou "webp". */
  extension: string;
}

/** O estado do provedor para a interface (substitui o antigo status de login do ChatGPT). */
export interface ProviderStatus {
  /** O provedor está pronto para gerar? Com Gemini CLI local ou GEMINI_API_KEY, fica true sem login. */
  connected: boolean;
  /** Identificador do provedor em uso: "gemini-cli" ou "google". */
  provider: AiProviderId;
  /** Rótulo amigável para a interface (ex.: "Gemini CLI", "Google AI (Gemini)"). */
  label: string;
  /** Modelo em uso, quando conhecido. */
  model: string | null;
  /** Detalhe de um impedimento (ex.: CLI não encontrado), quando houver. */
  detail: string | null;
  /** Suporta geração de imagens no painel do editor? */
  images: boolean;
}

export type AiProviderId = "gemini-cli" | "google";

/** Erro de IA. `needsSetup` sinaliza à interface uma configuração que falta (ex.: instalar o Gemini CLI). */
export class AiError extends Error {
  needsSetup: boolean;
  constructor(message: string, needsSetup = false) {
    super(message);
    this.name = "AiError";
    this.needsSetup = needsSetup;
  }
}

/** Contrato que todo provedor de IA implementa. */
export interface AiProvider {
  readonly id: AiProviderId;
  readonly label: string;
  /** Gera texto estruturado e devolve o objeto já validado contra o schema. */
  generate<T>(options: GenerateOptions): Promise<T>;
  /** Gera uma imagem a partir do prompt. */
  generateImage(options: ImageOptions): Promise<GeneratedImage>;
  /** Diz se o provedor está pronto (CLI instalado, chave presente, etc.). */
  status(): Promise<ProviderStatus>;
  /** Suporta geração de imagens? */
  readonly supportsImages: boolean;
}
