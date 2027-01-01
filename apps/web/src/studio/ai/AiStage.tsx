/** O palco do Estúdio IA: a espera, a peça pronta, zoom e tela cheia. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { AiCreationDTO } from "@vortex/shared";
import { PreviewEngine } from "../../components/personalizer/engine";
import { ZoomBar } from "../ZoomBar";
import { calm } from "../motion";
import { isOpen } from "./data";
import { Layers } from "./Layers";
import { dress, sceneOf, type Piece } from "./piece";

const PRINT_MS = 3200;
/** A mesma criação espera sempre com a mesma forma. */
const formOf = (id: string) => parseInt(id.slice(0, 6), 16);

interface Props {
  creation: AiCreationDTO | null;
  piece: Piece | null;
  problem: string | null;
  color: string;
  textured: boolean;
  /** Retrato para a galeria, tirado assim que a peça aparece. */
  onPortrait: (id: string, image: string) => void;
  children?: ReactNode;
}

export function AiStage({ creation, piece, problem, color, textured, onPortrait, children }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [engine, setEngine] = useState<PreviewEngine | null>(null);
  const [blind, setBlind] = useState(false);
  /** A criação que está desenhada no palco. */
  const [shown, setShown] = useState<string | null>(null);
  const [full, setFull] = useState(false);
  const latest = useRef({ color, textured, onPortrait });
  latest.current = { color, textured, onPortrait };

  useEffect(() => {
    let made: PreviewEngine;
    try {
      made = new PreviewEngine(box.current!, canvas.current!);
    } catch {
      return setBlind(true);
    }
    made.spin = 0.45;
    setEngine(made);
    return () => {
      made.dispose();
      setEngine(null);
    };
  }, []);

  useEffect(() => {
    if (engine) engine.wheelNeedsCtrl = !full;
  }, [engine, full]);

  // A cena só muda quando a peça é outra. A cor se troca por cima dela.
  const bytes = piece?.bytes;
  const id = piece?.id ?? null;
  useEffect(() => {
    if (!engine) return;
    if (!bytes || !id) {
      engine.show(null, "");
      return setShown(null);
    }
    let alive = true;
    sceneOf(bytes)
      .then((group) => {
        if (!alive) return;
        const { color, textured, onPortrait } = latest.current;
        dress(group, color, textured);
        engine.show(group, id, 0.2, 0.35);
        setShown(id);
        const image = engine.snapshot(520, 420);
        if (image) onPortrait(id, image);
        if (!calm()) engine.print(PRINT_MS);
      })
      .catch(() => alive && setBlind(true));
    return () => {
      alive = false;
    };
  }, [engine, bytes, id]);
  useEffect(() => engine?.adjust((group) => dress(group, color, textured)), [engine, color, textured]);

  useEffect(() => {
    if (!full) return;
    const leave = (event: KeyboardEvent) => event.key === "Escape" && setFull(false);
    window.addEventListener("keydown", leave);
    document.documentElement.classList.add("ia-locked");
    return () => {
      window.removeEventListener("keydown", leave);
      document.documentElement.classList.remove("ia-locked");
    };
  }, [full]);

  const ready = !!creation && shown === creation.id;
  const working = !!creation && isOpen(creation);
  // Pronta no servidor e ainda a caminho daqui.
  const coming = creation?.status === "done" && !ready && !problem && !blind;
  return (
    <div className={`ia-stage${full ? " full" : ""}${ready ? " ready" : ""}`}>
      <div ref={box} className="ia-canvas">
        <canvas ref={canvas} role="img" aria-label={ready ? `${creation.title}, em 3D` : "Prévia 3D"} />
      </div>
      {!ready && <Layers key={`${creation?.id}${working || coming}`} done={coming ? 1 : working ? 0.04 + (creation.progress / 100) * 0.94 : 1} idle={!working && !coming} form={creation ? formOf(creation.id) : 0} />}
      <div className="ia-stage-top">
        {children}
        {ready && (
          <button type="button" className="ia-full" onClick={() => setFull((now) => !now)} aria-label={full ? "Sair da tela cheia" : "Ver em tela cheia"} title={full ? "Sair da tela cheia (Esc)" : "Tela cheia"}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={full ? "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"} />
            </svg>
          </button>
        )}
      </div>
      <StageNote creation={creation} problem={problem ?? (blind && creation?.status === "done" ? "Este navegador não abriu a prévia em 3D. O arquivo pode ser baixado do mesmo jeito." : null)} coming={coming} ready={ready} />
      {ready && <ZoomBar engine={engine} />}
    </div>
  );
}

function StageNote({ creation, problem, coming, ready }: { creation: AiCreationDTO | null; problem: string | null; coming: boolean; ready: boolean }) {
  if (ready) return null;
  const note = (() => {
    if (problem) return { head: "Não deu para mostrar", text: problem };
    if (!creation) return { head: "A sua peça aparece aqui", text: "Mande uma foto ou descreva o que imaginou." };
    if (creation.status === "failed") return { head: "A peça não saiu", text: `${creation.problem ?? "O gerador não conseguiu fazer esta peça."}${creation.credits > 0 ? ` ${creation.credits === 1 ? "O crédito voltou" : `Os ${creation.credits} créditos voltaram`} para a sua conta.` : ""}` };
    if (coming) return { head: "Trazendo a peça", text: "Ela já está pronta e guardada na sua conta." };
    if (creation.status === "waiting") return { head: "Na fila do gerador", text: "Começa em instantes. Pode sair desta página: a peça fica em Minhas criações." };
    return { head: "Imprimindo a ideia", percent: creation.progress, text: "Leva alguns minutos. Pode sair desta página: a peça fica em Minhas criações." };
  })();
  return (
    <div className={`ia-note${creation?.status === "failed" || problem ? " bad" : ""}`} role="status">
      <strong>
        {note.head}
        {note.percent !== undefined && <b aria-hidden="true">{note.percent}%</b>}
      </strong>
      {note.percent !== undefined && <i className="ia-bar" style={{ "--done": note.percent / 100 } as React.CSSProperties} aria-hidden="true" />}
      <p>{note.text}</p>
    </div>
  );
}
