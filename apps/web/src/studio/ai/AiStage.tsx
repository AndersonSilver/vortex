/** O palco do Estúdio IA: a espera, a peça pronta, zoom e tela cheia. */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { AiCreationDTO } from "@vortex/shared";
import { PreviewEngine } from "../../components/personalizer/engine";
import { ZoomBar } from "../ZoomBar";
import { calm } from "../motion";
import { isOpen } from "./data";
import { pieceCloud, type Cloud } from "./clouds";
import { howMany, Particles, type Shape } from "./Particles";
import { dress, sceneOf, type Piece } from "./piece";

const PRINT_MS = 3200;
/** As partículas chegam ao lugar da peça antes de ela se imprimir ali. */
const LANDING_MS = 1500;
/** E somem enquanto as camadas sobem. */
const FADING_MS = 2200;
/** A mesma criação espera sempre com a mesma forma. */
const formOf = (id: string) => parseInt(id.slice(0, 6), 16);

interface Props {
  creation: AiCreationDTO | null;
  piece: Piece | null;
  problem: string | null;
  color: string;
  textured: boolean;
  /** A foto do pedido: a escolhida no formulário ou a que já foi enviada. */
  photo: string | null;
  /** A página empilhada rola: a rodinha só aproxima a peça com Ctrl. */
  scrolls: boolean;
  /** Retrato para a galeria, tirado assim que a peça aparece. */
  onPortrait: (id: string, image: string) => void;
  children?: ReactNode;
}

export function AiStage({ creation, piece, problem, color, textured, photo, scrolls, onPortrait, children }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [engine, setEngine] = useState<PreviewEngine | null>(null);
  const [blind, setBlind] = useState(false);
  /** A criação que está desenhada no palco. */
  const [shown, setShown] = useState<string | null>(null);
  const [landing, setLanding] = useState<{ id: string; cloud: Cloud } | null>(null);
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
    if (engine) engine.wheelNeedsCtrl = scrolls && !full;
  }, [engine, scrolls, full]);

  // A cena só muda quando a peça é outra. A cor se troca por cima dela.
  const bytes = piece?.bytes;
  const id = piece?.id ?? null;
  useEffect(() => {
    if (!engine) return;
    if (!bytes || !id) {
      engine.show(null, "");
      setLanding(null);
      return setShown(null);
    }
    let alive = true;
    sceneOf(bytes)
      .then(async (group) => {
        if (!alive) return;
        if (!calm()) {
          setLanding({ id, cloud: pieceCloud(group, howMany()) });
          await new Promise((done) => setTimeout(done, LANDING_MS));
          if (!alive) return;
        }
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
  const failed = creation?.status === "failed";

  // As partículas ficam mais um pouco, apagando, e só então saem de cena.
  const [swarming, setSwarming] = useState(true);
  useEffect(() => {
    if (!ready) return setSwarming(true);
    const timer = window.setTimeout(() => setSwarming(false), calm() ? 0 : FADING_MS);
    return () => window.clearTimeout(timer);
  }, [ready]);

  const shape: Shape =
    landing && landing.id === creation?.id
      ? { kind: "piece", ...landing }
      : failed && !photo
        ? { kind: "dust" }
        : photo
          ? { kind: "photo", url: photo }
          : creation
            ? { kind: "forms", first: formOf(creation.id) }
            : { kind: "brand" };
  const share = working ? 0.03 + (creation.progress / 100) * 0.95 : null;

  const note = useRef<HTMLDivElement>(null);
  const [below, setBelow] = useState(0);
  useLayoutEffect(() => {
    const read = () => setBelow(note.current ? box.current!.clientHeight - note.current.offsetTop : 0);
    read();
    const eye = new ResizeObserver(read);
    eye.observe(box.current!);
    if (note.current) eye.observe(note.current);
    return () => eye.disconnect();
  }, [ready]);

  return (
    <div className={`ia-stage${full ? " full" : ""}${ready ? " ready" : ""}`}>
      <div ref={box} className="ia-canvas">
        <canvas ref={canvas} role="img" aria-label={ready ? `${creation.title}, em 3D` : "Prévia 3D"} />
      </div>
      {(!ready || swarming) && <Particles shape={shape} progress={share} tint={creation?.texture ? 0.2 + 0.7 * (share ?? 0) : 0} below={below} leaving={ready} />}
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
      {!ready && (
        <div ref={note} className="ia-note-place">
          <StageNote creation={creation} photo={!!photo} problem={problem ?? (blind && creation?.status === "done" ? "Este navegador não abriu a prévia em 3D. O arquivo pode ser baixado do mesmo jeito." : null)} coming={coming} />
        </div>
      )}
      {ready && <ZoomBar engine={engine} />}
    </div>
  );
}

function StageNote({ creation, photo, problem, coming }: { creation: AiCreationDTO | null; photo: boolean; problem: string | null; coming: boolean }) {
  if (!creation && !photo && !problem)
    return (
      <div className="ia-note first">
        <h1>
          Mostre ou descreva. <span>A peça nasce aqui.</span>
        </h1>
        <p>Uma foto ou uma frase vira uma peça em 3D, pronta para a sua impressora.</p>
      </div>
    );
  const note = (() => {
    if (problem) return { head: "Não deu para mostrar", text: problem };
    if (!creation || (creation.status === "failed" && photo)) return { head: "A foto está pronta", text: "Confira a qualidade e a textura e gere a peça." };
    if (creation.status === "failed") return { head: "A peça não saiu", text: `${creation.problem ?? "O gerador não conseguiu fazer esta peça."}${creation.credits > 0 ? ` ${creation.credits === 1 ? "O crédito voltou" : `Os ${creation.credits} créditos voltaram`} para a sua conta.` : ""}` };
    if (coming) return { head: "Trazendo a peça", text: "Ela já está pronta e guardada na sua conta." };
    if (creation.status === "waiting") return { head: "Na fila do gerador", text: "Começa em instantes. Pode sair desta página: a peça fica em Minhas criações." };
    return { head: "Imprimindo a ideia", percent: creation.progress, text: "Leva alguns minutos. Pode sair desta página: a peça fica em Minhas criações." };
  })();
  return (
    <div className={`ia-note${(creation?.status === "failed" && !photo) || problem ? " bad" : ""}`} role="status">
      <strong>
        {note.head}
        {note.percent !== undefined && <b aria-hidden="true">{note.percent}%</b>}
      </strong>
      {note.percent !== undefined && <i className="ia-bar" style={{ "--done": note.percent / 100 } as React.CSSProperties} aria-hidden="true" />}
      <p>{note.text}</p>
    </div>
  );
}
