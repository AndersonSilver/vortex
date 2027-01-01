/** Minhas criações: tudo o que a conta gerou, para abrir, baixar de novo ou apagar. */
import { useEffect, useState } from "react";
import type { AiCreationDTO } from "@vortex/shared";
import { useToast } from "../../components/Toast";
import { extractErrorMessage } from "../../lib/api-client";
import { useStudioAccount } from "../account";
import { useMaterial } from "../MaterialSelect";
import { StudioDialog } from "../parts";
import { isOpen, useCreations, useDeleteCreation, useSentPhoto } from "./data";
import { useSavePiece } from "./download";
import "../gallery.css";
import { Layers } from "./Layers";
import { fileOf } from "./piece";

const when = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
const stateOf = ({ mode, status, progress }: AiCreationDTO) => (status === "done" ? (mode === "image" ? "Imagem" : "Pronta") : status === "failed" ? "Não saiu" : status === "waiting" ? "Na fila" : `Gerando, ${progress}%`);

/** O retrato da peça; sem ele, a foto enviada; sem foto, o que a pessoa escreveu. */
export function AiPicture({ creation }: { creation: AiCreationDTO }) {
  const photo = useSentPhoto(!creation.thumb && creation.photos > 0 ? creation.id : null);
  if (isOpen(creation)) return <Layers done={0.04 + (creation.progress / 100) * 0.94} form={parseInt(creation.id.slice(0, 6), 16)} />;
  if (creation.thumb) return <img className={creation.mode === "image" ? "photo" : undefined} src={creation.thumb} alt="" draggable={false} />;
  if (photo) return <img className={`photo${creation.mode === "image" ? "" : " sent"}`} src={photo} alt="" draggable={false} />;
  return <q>{creation.prompt || creation.title}</q>;
}

export function AiGallery({ current, onOpen, onGone }: { current: string | null; onOpen: (id: string) => void; onGone: (id: string) => void }) {
  const [page, setPage] = useState(0);
  const { data, isError } = useCreations(page);
  const remove = useDeleteCreation();
  const { save, saving } = useSavePiece();
  const { showToast } = useToast();
  const [material] = useMaterial();
  const { data: account } = useStudioAccount();
  const pays = !!account && account.charging && !account.exempt;
  const [removing, setRemoving] = useState<AiCreationDTO | null>(null);
  const last = data ? Math.max(0, Math.ceil(data.total / data.pageSize) - 1) : 0;
  useEffect(() => {
    if (data && page > last) setPage(last);
  }, [data, page, last]);

  if (isError) return <p className="ia-none">Não consegui carregar as suas criações. Tente de novo em instantes.</p>;
  if (!data) return <p className="ia-none">Carregando…</p>;
  if (data.total === 0) return <p className="ia-none">A primeira peça que você gerar fica guardada aqui, para abrir e baixar quando quiser.</p>;
  return (
    <>
      <div className="ia-grid">
        {data.items.map((creation) => (
          <article key={creation.id} className={`ia-card${creation.id === current ? " on" : ""}`}>
            <button type="button" className="ct-art" onClick={() => onOpen(creation.id)} aria-label={`Abrir ${creation.title}`}>
              <AiPicture creation={creation} />
              <span aria-hidden="true">Abrir</span>
            </button>
            <strong title={creation.title}>{creation.title}</strong>
            <p>
              {when(creation.createdAt)} · <span className={creation.status}>{stateOf(creation)}</span>
            </p>
            <div>
              {creation.status === "done" && creation.mode !== "image" && (
                <button type="button" disabled={saving !== null} onClick={() => void save(creation, () => fileOf(creation, material))}>
                  {saving === creation.id ? "Montando…" : pays && !creation.released ? "Baixar · 1 crédito" : "Baixar"}
                </button>
              )}
              {!isOpen(creation) && (
                <button type="button" onClick={() => setRemoving(creation)} aria-label={`Apagar ${creation.title}`} title="Apagar">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13M10 11v5M14 11v5" />
                  </svg>
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
      {last > 0 && (
        <nav className="shelf-pages" aria-label="Páginas">
          <button type="button" className="key-line" disabled={page === 0} onClick={() => setPage(page - 1)}>
            ← Mais novas
          </button>
          {page + 1} de {last + 1}
          <button type="button" className="key-line" disabled={page >= last} onClick={() => setPage(page + 1)}>
            Mais antigas →
          </button>
        </nav>
      )}
      {removing && (
        <StudioDialog
          request={{
            title: "Apagar esta criação?",
            message: removing.status === "done" ? `"${removing.title}" sai da sua conta de vez. Para ter de novo, só gerando outra.` : `"${removing.title}" sai da lista.`,
            confirmLabel: "Apagar",
            danger: true,
            onConfirm: () =>
              remove.mutate(removing.id, {
                onSuccess: () => onGone(removing.id),
                onError: (error) => showToast(extractErrorMessage(error, "Não consegui apagar. Tente de novo."), "error"),
              }),
          }}
          onClose={() => setRemoving(null)}
        />
      )}
    </>
  );
}
