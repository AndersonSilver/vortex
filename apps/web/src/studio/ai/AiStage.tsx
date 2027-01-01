/** O palco do Estúdio IA: a espera, a imagem ou a peça pronta, zoom e tela cheia. */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import type { AiCreationDTO } from "@vortex/shared";
import { Quaternion, Vector3, type Points } from "three";
import { PreviewEngine } from "../../components/personalizer/engine";
import { useHand } from "../../pages/studio/stage";
import { ZoomBar } from "../ZoomBar";
import { calm } from "../motion";
import { beamOff, readWith, swapWith } from "./beam";
import { isOpen } from "./data";
import { pieceCloud, type Cloud } from "./clouds";
import { FindingNote } from "./FindingNote";
import { howMany, Particles, type Shape } from "./Particles";
import type { Painting } from "./painting";
import { PIECE_TILT, PIECE_YAW } from "./swarm";
import type { Walls } from "../workshop/mesh-stand";
import { bodyOf, dotsOf, dress, light, partAt, plateOf, posture as put, sceneOf, spread, tiltOf, unveil, type Piece, type Posture } from "./piece";

const PRINT_MS = 3200;
/** As partículas chegam ao lugar da peça antes de ela se imprimir ali. */
const LANDING_MS = 1500;
/** E somem enquanto as camadas sobem. */
const FADING_MS = 2200;
/** A imagem gerada aparece por cima das partículas que a desenharam. */
const DRAWN_MS = 1700;
const SPREAD_MS = 800;
const GLOW_MS = 900;
const TURN_MS = 480;
/** O feixe sobe trocando a textura pelos filamentos. */
const SWAP_MS = 1400;
/** A mesma criação espera sempre com a mesma forma. */
const formOf = (id: string) => parseInt(id.slice(0, 6), 16);

const hold: typeof put = (group, next) => {
  put(group, next);
  group.userData.posture = next;
};
/** Para onde olha a superfície neste ponto da tela. Lê em volta também: numa malha orgânica, um triângulo só engana. */
const AROUND = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [Math.cos((i * Math.PI) / 4) * 7, Math.sin((i * Math.PI) / 4) * 7]);
function facing(engine: PreviewEngine, x: number, y: number): Vector3 | null {
  const at = (dx: number, dy: number) => {
    const hit = engine.pick(x + dx, y + dy);
    const normal = hit?.face?.normal ?? hit?.normal;
    return hit && normal ? normal.clone().transformDirection(hit.object.matrixWorld) : null;
  };
  const middle = at(0, 0);
  if (!middle) return null;
  const sum = middle.clone();
  for (const [dx, dy] of AROUND) {
    const near = at(dx, dy);
    if (near && near.dot(middle) > 0.5) sum.add(near);
  }
  return sum.normalize();
}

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
  /** A posição na mesa. `null`: ainda não foi medida. */
  posture: Posture | null;
  /** A peça foi virada, girada ou cortada: só aparece depois de medida. */
  moved: boolean;
  /** Com a mesa embaixo, para ver o tamanho e o giro. */
  adjusting: boolean;
  bed: 180 | 256;
  /** Espera um toque no lado que vai para a mesa. */
  onLay: ((out: Vector3) => void) | null;
  /** Onde a parede é fina: os primeiros `count` pontos. */
  thin: { walls: Walls; count: number } | null;
  /** As ferramentas de pintar, por cima da peça. */
  tools?: ReactNode;
  /** Lugar do botão de gerar, embaixo da imagem pronta. */
  onEcho: (place: HTMLElement | null) => void;
  children?: ReactNode;
}

export function AiStage({ creation, piece, problem, paint, textured, apart, part, onPart, photo, scrolls, onPortrait, painting, posture, moved, adjusting, bed, onLay, thin, tools, onEcho, children }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [engine, setEngine] = useState<PreviewEngine | null>(null);
  const [blind, setBlind] = useState(false);
  /** A criação que está desenhada no palco. */
  const [shown, setShown] = useState<string | null>(null);
  const [landing, setLanding] = useState<{ id: string; cloud: Cloud } | null>(null);
  const [full, setFull] = useState(false);
  const { easel, hand, tap, shot, waiting, finding, found } = painting;
  const painted = painting.painted && !textured;
  // Enquanto as cores são achadas, o que está à vista é de onde elas vêm.
  const skin = textured || !!finding;
  const latest = useRef({ paint, skin, onPortrait, easel, painted, posture, found });
  latest.current = { paint, skin, onPortrait, easel, painted, posture, found };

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
  const settled = !moved || !!posture || (!!piece && shown === piece.id);
  const source = !waiting && settled && piece && (piece.divided ? piece.ready?.parts : piece.bytes);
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
        if (latest.current.posture) hold(group, latest.current.posture);
        if (!calm()) {
          setLanding({ id, cloud: pieceCloud(group, howMany()) });
          await new Promise((done) => setTimeout(done, LANDING_MS));
          if (!alive) return;
        }
        const { paint, skin, onPortrait, easel, painted, posture } = latest.current;
        if (posture) hold(group, posture);
        dress(group, paint, skin);
        if (easel?.id === id) unveil(group, easel.group, painted);
        engine.show(group, id, PIECE_TILT, PIECE_YAW);
        engine.sink(!!posture?.sunk);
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
  useEffect(() => engine?.adjust((group) => dress(group, colors.split(","), skin)), [engine, colors, skin]);

  // A peça pintada entra por cima da outra, no mesmo lugar.
  const gap = useRef({ id: "", share: 0 });
  useEffect(() => {
    if (!engine || !shown || easel?.id !== shown) return;
    easel.draw = () => engine.adjust(() => {});
    engine.adjust((group) => {
      unveil(group, easel.group, painted);
      if (piece?.divided && gap.current.id === shown) spread(group, gap.current.share);
    });
    // A pintada também é cortada no chão.
    engine.sink(!!latest.current.posture?.sunk);
  }, [engine, shown, easel, painted, piece?.divided]);

  const beam = !finding ? null : finding.name === "show" ? "swap" : "read";
  useEffect(() => {
    if (!engine || !shown || !beam || calm()) return;
    const own = easel?.id === shown ? easel.group : null;
    const began = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const ms = Math.max(0, now - began);
      engine.adjust((group) => {
        const body = bodyOf(group);
        if (beam === "read") return readWith(group, body, ms);
        if (!own) return;
        body.visible = true;
        swapWith(group, body, own, Math.min(1, ms / SWAP_MS));
      });
      if (beam === "read" || ms < SWAP_MS) frame = requestAnimationFrame(step);
    };
    step(began);
    // Pelo relógio, e não pelo quadro: em outra aba o navegador para de desenhar.
    const timer = beam === "swap" ? window.setTimeout(() => latest.current.found(), SWAP_MS) : 0;
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      engine.adjust((group) => {
        beamOff(bodyOf(group), ...(own ? [own] : []));
        if (own) unveil(group, own, latest.current.painted);
      });
    };
  }, [engine, shown, beam, easel]);

  // Virar, girar e cortar a base. A volta é animada; o que vem do controle deslizante acompanha a mão.
  useEffect(() => {
    if (!engine || !shown || !posture) return;
    let from: Posture | undefined;
    engine.adjust((group) => (from = group.userData.posture as Posture | undefined));
    if (from === posture) return;
    const to = posture;
    const start = from ?? to;
    const turned = start.tilt.angleTo(to.tilt) > 1e-3;
    const steady = !turned && start.size.distanceTo(to.size) < 1e-6;
    let frame = 0;
    const step = (share: number) => {
      const t = share < 1 ? 1 - (1 - share) ** 3 : 1;
      engine.adjust((group) => {
        hold(group, t < 1 ? { ...to, tilt: new Quaternion().slerpQuaternions(start.tilt, to.tilt, t), place: new Vector3().lerpVectors(start.place, to.place, t), size: new Vector3().lerpVectors(start.size, to.size, t), spin: start.spin + (to.spin - start.spin) * t } : to);
        if (piece?.divided && gap.current.id === shown) spread(group, gap.current.share);
      });
      if (!steady) engine.reframe();
    };
    engine.sink(to.sunk);
    if (!turned || calm()) return step(1);
    const began = performance.now();
    const run = (now: number) => {
      const share = Math.min(1, Math.max(0, (now - began) / TURN_MS));
      step(share);
      if (share < 1) frame = requestAnimationFrame(run);
    };
    frame = requestAnimationFrame(run);
    return () => cancelAnimationFrame(frame);
  }, [engine, shown, posture, piece?.divided]);

  const unit = posture?.unit ?? 0;
  const table = useRef<ReturnType<typeof plateOf> | null>(null);
  useEffect(() => {
    if (!engine || !shown || !adjusting) return;
    table.current = plateOf(bed);
    engine.lay(table.current);
    return () => {
      table.current = null;
      engine.lay(null);
    };
  }, [engine, shown, adjusting, bed]);
  useEffect(() => {
    table.current?.scale.setScalar(unit || 1e-6);
    engine?.adjust(() => {});
  }, [engine, shown, adjusting, bed, unit]);

  const opened = piece?.ready?.opened;
  const [walls, thinCount] = [thin?.walls, thin?.count ?? 0];
  useEffect(() => {
    if (!engine || !shown || !opened || !walls || !thinCount) return;
    let dots: Points | null = null;
    engine.adjust((group) => tiltOf(group).add((dots = dotsOf(opened, walls, thinCount))));
    return () => engine.adjust(() => dots?.removeFromParent());
  }, [engine, shown, opened, walls, thinCount]);

  // Quem ajustou ganha um retrato novo, com a peça do jeito que ficou.
  const before = useRef<Posture | null>(null);
  useEffect(() => {
    if (!engine || !shown) return;
    if (adjusting) return void (before.current = latest.current.posture);
    if (!before.current || before.current === latest.current.posture) return;
    before.current = null;
    const timer = window.setTimeout(() => {
      const image = engine.snapshot(520, 420);
      if (image) latest.current.onPortrait(shown, image, true);
    }, TURN_MS + 60);
    return () => window.clearTimeout(timer);
  }, [engine, shown, adjusting]);

  useHand(engine, box, canvas, shown && easel?.id === shown ? hand : undefined);
  const busy = painting.mode !== null || adjusting;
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
    if (onLay) {
      const out = facing(engine, event.clientX, event.clientY);
      return out ? onLay(out) : undefined;
    }
    if (adjusting) return;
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
  const laying = ready && !!onLay;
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
    <div className={`ia-stage${full ? " full" : ""}${ready ? " ready" : ""}${laying ? " laying" : ""}${beam === "read" ? " finding" : ""}`}>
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
      {laying && (
        <p className="ia-ask" role="status">
          Toque no lado que vai encostar na mesa. Arraste para girar.
        </p>
      )}
      {ready && finding && <FindingNote finding={finding} />}
      {ready && painting.busy && !finding && (
        <p className="ia-busy" role="status">
          <i aria-hidden="true" />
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
