/** Deixa as mensagens de erro do provedor legíveis para a pessoa. */
export function friendly(detail: string): string {
  if (/usage limit|rate limit|429|quota|resource_exhausted/i.test(detail)) {
    return "Você atingiu o limite de uso da IA por agora. Tente mais tarde ou troque o modelo nas configurações.";
  }
  if (/model.*(not|isn't).*(supported|available|found)|not found|404/i.test(detail)) {
    return "Esse modelo não está disponível. Escolha outro nas configurações ou no .env.";
  }
  if (/ENOTFOUND|ECONNRESET|ETIMEDOUT|network|fetch failed|ENETUNREACH/i.test(detail)) {
    return "A conexão com a IA caiu. Confira sua internet e tente de novo.";
  }
  if (/401|unauthori[sz]ed|api[_\s-]?key|permission|403|forbidden/i.test(detail)) {
    return "A IA recusou o acesso. Confira a GEMINI_API_KEY no .env ou o login do Gemini CLI, e tente de novo.";
  }
  return detail.length > 280 ? `${detail.slice(0, 277)}…` : detail;
}

export function lastLine(text: string): string | null {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  return lines.at(-1) ?? null;
}
