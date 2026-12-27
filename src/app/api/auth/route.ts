import { authStatus, listModels } from "@/lib/server/codex";

export const dynamic = "force-dynamic";

/**
 * O login com ChatGPT/OpenAI foi removido. A rota agora só informa o estado do provedor de IA
 * (Gemini CLI local ou API do Google). Mantemos o endpoint e o formato da resposta para a
 * interface continuar funcionando sem bloqueios.
 */
export async function GET() {
  const [status, models] = await Promise.all([authStatus(), listModels()]);
  return Response.json({ ...status, models });
}

/** As ações de login/logout deixaram de existir; respondemos sempre com o estado atual. */
export async function POST() {
  return Response.json(await authStatus());
}
