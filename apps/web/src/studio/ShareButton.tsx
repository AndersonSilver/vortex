import { useState } from "react";
import { AxiosError } from "axios";
import { useToast } from "../components/Toast";
import { StudioDialog } from "./parts";
import { shareLink } from "./share";

/** Guarda o desenho e entrega o link: no celular abre o "compartilhar" do aparelho; no computador, copia. */
export function ShareButton({ slug, title, value, photo }: { slug: string; title: string; value: () => unknown; /** O desenho leva uma foto da pessoa. */ photo?: boolean }) {
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [shown, setShown] = useState<string | null>(null);

  async function share() {
    setBusy(true);
    try {
      const link = await shareLink(slug, value());
      if (window.matchMedia("(pointer: coarse)").matches && navigator.share) {
        try {
          await navigator.share({ title, url: link });
        } catch (error) {
          // Fechar a janela do aparelho não é erro; qualquer outra recusa mostra o link na tela.
          if (!(error instanceof DOMException && error.name === "AbortError")) setShown(link);
        }
        return;
      }
      try {
        await navigator.clipboard.writeText(link);
        showToast("Link copiado. Quem abrir vê este desenho e pode baixar ou mudar. Vale por 6 meses.", "success");
      } catch {
        setShown(link);
      }
    } catch (error) {
      const message = error instanceof AxiosError ? error.response?.data?.message : undefined;
      showToast(message ?? "Não consegui criar o link. Tente de novo.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="st-second" disabled={busy} onClick={() => (photo ? setAsking(true) : void share())}>
        🔗 {busy ? "Criando…" : "Link do desenho"}
      </button>
      {asking && (
        <StudioDialog
          request={{
            title: "Criar link com a foto?",
            message: "A foto vai junto com o desenho e fica guardada na loja por 6 meses. Quem tiver o link consegue ver.",
            confirmLabel: "Criar link",
            onConfirm: () => void share(),
          }}
          onClose={() => setAsking(false)}
        />
      )}
      {shown && (
        <StudioDialog
          request={{ title: "Link do desenho", label: "Copie e mande para quem quiser", initial: shown, confirmLabel: "Pronto", onConfirm: () => undefined }}
          onClose={() => setShown(null)}
        />
      )}
    </>
  );
}
