"use client";

import { AiChat02Icon, ComputerIcon, Settings02Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Popover } from "radix-ui";
import { Button } from "../ui/button";
import { cn } from "../ui/cn";
import { Dialog, DialogContent } from "../ui/dialog";
import { Icon } from "@/components/ui/icon";
import { useApp } from "@/lib/client/app-store";

/**
 * O login com ChatGPT/OpenAI foi removido. Este componente agora só mostra o provedor de IA
 * em uso (Gemini CLI local ou API do Google) e abre um painel informativo. `planLabel` é
 * mantido porque outras telas o importam.
 */
export function planLabel(plan: string | null | undefined) {
  return plan ?? null;
}

/** Rótulo do provedor em uso, vindo de /api/auth (campo `name`). */
function providerLabel(name: string | null | undefined) {
  return name || "Assistente de IA";
}

/** Botão/estado do provedor de IA no topo. */
export function ChatGPTAccount({ compact = false, status = false }: { compact?: boolean; status?: boolean }) {
  const auth = useApp((s) => s.auth);
  const setLoginOpen = useApp((s) => s.setLoginOpen);

  if (!auth) return <div className={cn("bg-white/[0.04]", compact ? "size-[32px] rounded-[10px]" : "home-account-placeholder h-9 rounded-full")} aria-hidden />;

  const ready = auth.connected;
  const label = providerLabel(auth.name);

  if (status) {
    return (
      <button
        onClick={() => setLoginOpen(true)}
        aria-label={`Provedor de IA: ${label}${ready ? ", pronto" : ", precisa de ajuste"}`}
        className="flex h-8 min-w-0 items-center gap-1.5 rounded-[9px] px-2 text-[12px] text-ink-2 transition-colors hover:bg-white/[0.07] hover:text-ink"
      >
        <i className="led shrink-0" style={{ opacity: ready ? 1 : 0.35 }} aria-hidden />
        <span className="truncate">{label}</span>
      </button>
    );
  }

  return (
    <button
      onClick={() => setLoginOpen(true)}
      aria-label={`Provedor de IA: ${label}`}
      title={`Provedor de IA: ${label}`}
      className={cn(
        "relative flex items-center justify-center gap-2 text-ink transition-colors",
        compact ? "control size-[32px] rounded-[10px] p-0 text-[13.5px] hover:border-line-strong" : "home-pill home-account px-4",
      )}
    >
      <Icon icon={AiChat02Icon} className="size-4 shrink-0" />
      {compact && (
        <span className="absolute right-1 top-1 flex size-1.5">
          <span className="led absolute inset-0 rounded-full" style={{ opacity: ready ? 1 : 0.35 }} />
        </span>
      )}
      {!compact && (
        <>
          <span>{compact ? "" : "Assistente"}</span>
          <span className="home-account-plan text-ink-3">{ready ? "pronto" : "ajustar"}</span>
        </>
      )}
    </button>
  );
}

/** Painel informativo do provedor de IA. Não há OAuth: tudo é configurado por .env/CLI. */
export function LoginDialog() {
  const open = useApp((s) => s.loginOpen);
  const setOpen = useApp((s) => s.setLoginOpen);
  const auth = useApp((s) => s.auth);
  const openSettings = useApp((s) => s.openSettings);

  const ready = Boolean(auth?.connected);
  const label = providerLabel(auth?.name);
  const detail = auth?.loginError ?? null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        title={ready ? `${label} pronto` : "Configurar o provedor de IA"}
        description={
          ready
            ? "O Arrasta usa uma IA local, sem login nem chave obrigatória. O editor funciona direto."
            : "O Arrasta funciona sem login. Escolha um dos modos abaixo para gerar textos e imagens."
        }
        className="w-[min(460px,calc(100vw-32px))]"
      >
        <div className="flex flex-col gap-3 pt-1">
          <ul className="mb-1 flex flex-col gap-2.5 text-[13.5px] text-ink-2">
            {[
              "Sem login com ChatGPT/OpenAI",
              "Modo CLI local (Gemini CLI / Antigravity): sem chave",
              "Modo API Google: defina GEMINI_API_KEY no .env para texto e imagens (Nano Banana)",
            ].map((t) => (
              <li key={t} className="flex items-start gap-2.5">
                <Icon icon={Tick02Icon} className="mt-0.5 size-4 shrink-0 text-ink-3" />
                {t}
              </li>
            ))}
          </ul>

          <div className="rounded-[12px] border border-line bg-white/[0.03] px-3.5 py-3 text-[13px]">
            <p className="flex items-center gap-2 text-ink">
              <Icon icon={ComputerIcon} className="size-4 text-ink-2" />
              <span className="font-medium">{label}</span>
              <span className="ml-auto text-[12px] text-ink-3">{ready ? "pronto" : "precisa de ajuste"}</span>
            </p>
            {detail && <p className="mt-2 text-[12.5px] text-ink-3">{detail}</p>}
            {!detail && !ready && (
              <p className="mt-2 text-[12.5px] text-ink-3">
                Instale o Gemini CLI (<code>npm i -g @google/gemini-cli</code>) ou defina <code>GEMINI_API_KEY</code> no arquivo <code>.env</code> e reinicie o servidor.
              </p>
            )}
          </div>

          <Button variant="glass" size="lg" className="w-full justify-start px-4" onClick={() => { setOpen(false); openSettings("escrita"); }}>
            <Icon icon={Settings02Icon} className="text-ink-2" />
            Instruções e estilo de escrita
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
