/** O palco do Estúdio IA: a espera, a imagem ou a peça pronta, zoom e tela cheia. */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import type { AiCreationDTO } from "@vortex/shared";
import { PreviewEngine } from "../../components/personalizer/engine";
import { useHand } from "../../pages/studio/stage";
import { ZoomBar } from "../ZoomBar";
import { calm } from "../motion";
import { isOpen } from "./data";
import { pieceCloud, type Cloud } from "./clouds";
import { howMany, Particles, type Shape } from "./Particles";
import type { Painting } from "./painting";
import { dress, light, partAt, sceneOf, spread, unveil, type Piece } from "./piece";

const PRINT_MS = 3200;
/** As partículas chegam ao lugar da peça antes de ela se imprimir ali. */
const LANDING_MS = 1500;
/** E somem enquanto as camadas sobem. */
const FADING_MS = 2200;
/** A imagem gerada aparece por cima das partículas que a desenharam. */
const DRAWN_MS = 1700;
const SPREAD_MS = 800;
const GLOW_MS = 900;
/** A mesma criação espera sempre com a mesma forma. */
const formOf = (id: string) => parseInt(id.slice(0, 6), 16);

interface Props {
  creation: AiCreationDTO | null;
  piece: Piece | null;
  problem: string | null;
  /** A cor de cada parte; a peça inteira tem uma só. */
  paint: string[];
  textured: boolean;
  /** As partes se afastam, para ver cada uma. */
  apart: boolean;
  /** A parte que a pessoa está colorindo. */
  part: number | null;
  onPart: (part: number | null) => void;
  /** A foto do pedido, a que já foi enviada ou a imagem que o gerador fez. */
  photo: string | null;
  /** A página empilhada rola: a rodinha só aproxima a peça com Ctrl. */
  scrolls: boolean;
  /** Retrato para a galeria, tirado assim que a peça aparece. */
  onPortrait: (id: string, image: string, fresh?: boolean) => void;
  painting: Painting;
  /** As ferramentas de pintar, por cima da peça. */
  tools?: ReactNode;
  /** Lugar do botão de gerar, embaixo da imagem pronta. */
  onEcho: (place: HTMLElement | null) => void;
  children?: ReactNode;
}

export function AiStage({ creation, piece, problem, paint, textured, apart, part, onPart, photo, scrolls, onPortrait, painting, tools, onEcho, children }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [engine, setEngine] = useState<PreviewEngine | null>(null);
  const [blind, setBlind] = useState(false);
  /** A criação que está desenhada no palco. */
  const [shown, setShown] = useState<string | null>(null);
  const [landing, setLanding] = useState<{ id: string; cloud: Cloud } | null>(null);
  const [full, setFull] = useState(false);
  const { easel, hand, tap, shot, waiting } = painting;
  const painted = painting.painted && !textured;
  const latest = useRef({ paint, textured, onPortrait, easel, painted });
  latest.current = { paint, textured, onPortrait, easel, painted };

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
  const source = !waiting && piece && (piece.divided ? piece.ready?.parts : piece.bytes);
  const id = piece?.id ?? null;
  useEffect(() => {
    if (!engine) return;
    if (!source || !id) {
      engine.show(null, "");
      setLanding(null);
      return setShown(null);
    }
    let alive = true;
    sceneOf(source)
      .then(async (group) => {
        if (!alive) return;
        if (!calm()) {
          setLanding({ id, cloud: pieceCloud(group, howMany()) });
          await new Promise((done) => setTimeout(done, LANDING_MS));
          if (!alive) return;
        }
        const { paint, textured, onPortrait, easel, painted } = latest.current;
        dress(group, paint, textured);
        if (easel?.id === id) unveil(group, easel.group, painted);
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
  }, [engine, source, id]);
  const colors = paint.join();
  useEffect(() => engine?.adjust((group) => dress(group, colors.split(","), textured)), [engine, colors, textured]);

  // A peça pintada entra por cima da outra, no mesmo lugar.
  const gap = useRef({ id: "", share: 0 });
  useEffect(() => {
    if (!engine || !shown || easel?.id !== shown) return;
    easel.draw = () => engine.adjust(() => {});
    engine.adjust((group) => {
      unveil(group, easel.group, painted);
      if (piece?.divided && gap.current.id === shown) spread(group, gap.current.share);
    });
  }, [engine, shown, easel, painted, piece?.divided]);
  useHand(engine, box, canvas, shown && easel?.id === shown ? hand : undefined);
  const busy = painting.mode !== null;
  useEffect(() => {
    if (!engine || !busy) return;
    engine.still();
  }, [engine, busy]);
  useEffect(() => {
    const image = shot && engine && shown ? engine.snapshot(520, 420) : null;
    if (image) latest.current.onPortrait(shown!, image, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shot]);

  // Afastar e juntar as partes. A peça que já abre separada espera a impressão terminar.
  useEffect(() => {
    if (!engine || !shown || !piece?.divided) return;
    const fresh = gap.current.id !== shown;
    if (fresh) gap.current = { id: shown, share: 0 };
    const from = gap.current.share;
    const goal = apart ? 1 : 0;
    if (from === goal) return;
    let frame = 0;
    const wait = fresh && !calm() ? PRINT_MS + 200 : 0;
    const began = performance.now() + wait;
    const step = (now: number) => {
      const t = calm() ? 1 : Math.min(1, Math.max(0, (now - began) / SPREAD_MS));
      gap.current.share = from + (goal - from) * (1 - (1 - t) ** 3);
      engine.adjust((group) => spread(group, gap.current.share));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    const timer = window.setTimeout(() => {
      engine.zoomTo(goal ? 0.76 : 1);
      frame = requestAnimationFrame(step);
    }, wait);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [engine, shown, piece?.divided, apart]);

  useEffect(() => {
    if (!engine || part === null) return;
    let frame = 0;
    const began = performance.now();
    const step = (now: number) => {
      const left = Math.max(0, 1 - (now - began) / GLOW_MS);
      engine.adjust((group) => light(group, part, left));
      if (left) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      engine.adjust((group) => light(group, null, 0));
    };
  }, [engine, part]);

  // Toque curto escolhe a parte; arrasto gira a peça.
  const press = useRef<{ x: number; y: number; at: number } | null>(null);
  const choosePart = (event: ReactPointerEvent) => {
    const from = press.current;
    press.current = null;
    if (!from || !engine || !piece || shown !== piece.id) return;
    if (Math.hypot(event.clientX - from.x, event.clientY - from.y) > 6 || event.timeStamp - from.at > 500) return;
    if (painting.mode) return tap(engine.pick(event.clientX, event.clientY));
    if (piece.divided && !painting.painted) onPart(partAt(engine.pick(event.clientX, event.clientY)?.object ?? null));
  };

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
  const picture = creation?.status === "done" && creation.mode === "image";
  const coming = creation?.status === "done" && !ready && !problem && (picture ? !photo : !blind);
  const failed = creation?.status === "failed";

  // As partículas ficam mais um pouco, apagando, e só então saem de cena.
  const [swarming, setSwarming] = useState(true);
  useEffect(() => {
    if (!ready) return setSwarming(true);
    const timer = window.setTimeout(() => setSwarming(false), calm() ? 0 : FADING_MS);
    return () => window.clearTimeout(timer);
  }, [ready]);

  const drawn = picture ? photo : null;
  const [bare, setBare] = useState<string | null>(null);
  useEffect(() => {
    if (!drawn) return setBare(null);
    const timer = window.setTimeout(() => setBare(drawn), calm() ? 0 : DRAWN_MS);
    return () => window.clearTimeout(timer);
  }, [drawn]);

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
  }, [ready, drawn]);

  return (
    <div className={`ia-stage${full ? " full" : ""}${ready ? " ready" : ""}`}>
      <div ref={box} className="ia-canvas" onPointerDown={({ clientX: x, clientY: y, timeStamp: at }) => (press.current = { x, y, at })} onPointerUp={choosePart}>
        <canvas ref={canvas} role="img" aria-label={ready ? `${creation.title}, em 3D` : "Prévia 3D"} />
      </div>
      {(!ready || swarming) && <Particles shape={shape} progress={share} tint={creation?.texture ? 0.2 + 0.7 * (share ?? 0) : 0} below={below} leaving={ready || (!!drawn && bare === drawn)} />}
      {drawn && <img className={`ia-drawn${bare === drawn ? " on" : ""}`} src={drawn} alt={creation!.title} style={{ "--below": `${below + 12}px` } as CSSProperties} />}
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
          <StageNote creation={creation} photo={!!photo} problem={problem ?? (blind && !picture && creation?.status === "done" ? "Este navegador não abriu a prévia em 3D. O arquivo pode ser baixado do mesmo jeito." : null)} coming={coming} />
          {drawn && <div ref={onEcho} className="ia-echo" />}
        </div>
      )}
      {ready && tools}
      {ready && painting.busy && (
        <p className="ia-busy" role="status">
          {painting.busy}
        </p>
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
  const image = creation?.mode === "image";
  const stays = `Pode sair desta página: a ${image ? "imagem" : "peça"} fica em Minhas criações.`;
  const note = (() => {
    if (problem) return { head: "Não deu para mostrar", text: problem };
    if (!creation || (creation.status === "failed" && photo)) return { head: "A foto está pronta", text: "Confira a qualidade e o acabamento e gere a peça." };
    if (creation.status === "failed")
      return { head: image ? "A imagem não saiu" : "A peça não saiu", text: `${creation.problem ?? "O gerador não conseguiu."}${creation.credits > 0 ? ` ${creation.credits === 1 ? "O crédito voltou" : `Os ${creation.credits} créditos voltaram`} para a sua conta.` : ""}` };
    if (coming) return { head: image ? "Trazendo a imagem" : "Trazendo a peça", text: "Ela já está pronta e guardada na sua conta." };
    if (creation.status === "done") return { head: "A imagem está pronta", text: "Gostou? Ela vira peça em 3D com um clique." };
    if (creation.status === "waiting") return { head: "Na fila do gerador", text: `Começa em instantes. ${stays}` };
    return { head: image ? "Desenhando a ideia" : "Imprimindo a ideia", percent: creation.progress, text: image ? stays : `Leva alguns minutos. ${stays}` };
  })();
  return (
    <div className={`ia-note${(creation?.status === "failed" && !photo) || problem ? " bad" : ""}`} role="status">
      <strong>
        {note.head}
        {note.percent !== undefined && <b aria-hidden="true">{note.percent}%</b>}
      </strong>
      {note.percent !== undefined && <i className="ia-bar" style={{ "--done": note.percent / 100 } as CSSProperties} aria-hidden="true" />}
      <p>{note.text}</p>
    </div>
  );
}
