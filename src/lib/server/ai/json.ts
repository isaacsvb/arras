import { AiError } from "./types";

/**
 * O Codex garantia o JSON pelo --output-schema. Fora dele (Gemini CLI, resposta de texto),
 * o modelo pode embrulhar o JSON em cercas de código ou texto. Estas funções recuperam o
 * objeto JSON esperado sem mudar o formato que o frontend consome.
 */

/** Acrescenta ao prompt a instrução de responder só com o JSON do schema. */
export function withSchemaInstruction(prompt: string, schema: object): string {
  return `${prompt}

RESPONDA APENAS COM UM ÚNICO OBJETO JSON válido que siga exatamente este JSON Schema, sem texto antes ou depois, sem cercas de código (\`\`\`), sem comentários. Use exatamente os campos e os tipos indicados:
${JSON.stringify(schema)}`;
}

/** Remove cercas de código ``` e ```json ao redor do conteúdo. */
function stripFences(text: string): string {
  const trimmed = text.trim();
  const fence = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return fence ? fence[1].trim() : trimmed;
}

/** Extrai o primeiro objeto JSON balanceado de um texto, ignorando chaves dentro de strings. */
function firstJsonObject(text: string): string | null {
  const start = text.indexOf("{");
  if (start < 0) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i += 1) {
    const char = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

/** Converte o texto bruto do modelo no objeto JSON do schema, ou lança AiError. */
export function parseJson<T>(raw: string): T {
  const candidates = [stripFences(raw), raw];
  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate) as T;
    } catch {
      const extracted = firstJsonObject(candidate);
      if (extracted) {
        try {
          return JSON.parse(extracted) as T;
        } catch {
          // Continua tentando.
        }
      }
    }
  }
  throw new AiError("A IA respondeu fora do formato esperado. Tente de novo.");
}
