import { AiError, provider } from "@/lib/server/ai";
import { picturePrompt } from "@/lib/server/picture";
import { assertId, getProject, saveAsset } from "@/lib/server/storage";
import type { Slide } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 600;

/** Gera a imagem de um card com o provedor de IA e a guarda nas imagens do carrossel. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { projectId?: string; slide?: Partial<Slide>; cover?: boolean; idea?: string };
  try {
    assertId(body.projectId ?? "");
  } catch {
    return Response.json({ error: "Carrossel inválido." }, { status: 400 });
  }
  const project = await getProject(body.projectId!);
  if (!project) return Response.json({ error: "Esse carrossel não existe mais." }, { status: 404 });
  const slide = {
    kind: body.slide?.kind ?? "content",
    title: String(body.slide?.title ?? ""),
    body: String(body.slide?.body ?? ""),
    imageIdea: String(body.slide?.imageIdea ?? ""),
  };
  if (!slide.title.trim() && !slide.body.trim() && !body.idea?.trim()) return Response.json({ error: "Escreva o card antes de pedir a imagem." }, { status: 400 });

  const ai = provider();
  if (!ai.supportsImages) {
    return Response.json(
      { error: "A geração de imagens exige o modo API do Google. Defina GEMINI_API_KEY no .env e tente de novo.", needsLogin: true },
      { status: 400 },
    );
  }

  try {
    const image = await ai.generateImage({
      prompt: picturePrompt({ slide, design: project.design, cover: Boolean(body.cover), idea: String(body.idea ?? "") }),
      signal: request.signal,
    });
    const url = await saveAsset(
      project.id,
      `gerada-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${image.extension}`,
      image.data,
    );
    return Response.json({ url, note: "" });
  } catch (error) {
    const known = error instanceof AiError;
    if (!known) console.error(error);
    return Response.json(
      { error: known ? error.message : "Não consegui gerar a imagem.", needsLogin: known ? error.needsSetup : false },
      { status: known && error.needsSetup ? 400 : 500 },
    );
  }
}
