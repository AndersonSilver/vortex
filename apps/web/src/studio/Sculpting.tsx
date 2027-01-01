/**
 * O que se vê enquanto a primeira malha não chega: a peça nasce da mesa para cima, como na impressora,
 * por dentro do próprio contorno em arame. As etapas são as da conta de verdade (sculpt.ts).
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Portrait, PreviewEngine } from "../components/personalizer/engine";
import { Rising } from "./Rising";
import { onSculpted, sculptProgress } from "./sculptor";
import "./sculpting.css";

/** De que ponto da conta em diante cada etapa vale. */
const STAGES = [
  { from: 0, name: "Riscando o molde", note: "Medidas, curvas e encaixes viram uma conta só." },
  { from: 0.03, name: "Montando a grade", note: "O espaço vira milhões de cubinhos: dentro ou fora da peça?" },
  { from: 0.3, name: "Esculpindo as formas", note: "Os volumes saem da grade, uma fatia por processador." },
  { from: 0.6, name: "Afinando o traço", note: "As arestas se partem ao meio até o detalhe aparecer." },
  { from: 0.9, name: "Fechando a malha", note: "As fatias são costuradas. Só peça sem furo imprime direito." },
] as const;

const FACTS = [
  "Toda peça 3D é uma casca de triângulos. O recheio, quem inventa é o fatiador.",
  "O bico da impressora tem 0,4 mm. Traço mais fino que isso quase não aparece no plástico.",
  "Uma camada de 0,2 mm tem a altura de duas folhas de papel.",
  "O PLA derrete perto dos 210 °C e fica firme de novo em segundos.",
  "Parede que inclina até uns 45 graus imprime no ar, sem suporte.",
  "O PLA costuma vir do milho ou da cana, não do petróleo.",
  "Um rolo de 1 kg guarda uns 330 metros de filamento.",
  "O .3mf leva peças, cores e ajustes num arquivo só. O STL leva apenas a forma.",
  "Trocar de cor gasta filamento na limpeza do bico. Menos trocas, menos sobra.",
  "O miolo pode ser quase vazio: quem segura a peça são as paredes.",
];
const FACT_MS = 5200;
/** A peça sobe em degraus, como as camadas. */
const LAYERS = 64;
/** A peça pronta vai do meio da tela para o lugar dela no palco. */
const GLIDE_MS = 520;
/** Quanto a tela demora para dar lugar à peça pronta. */
const LEAVE_MS = 650;
/** A subida inteira, da mesa ao topo, quando não há conta a esperar. */
const SWEEP_MS = 1300;

const stageAt = (done: number) => STAGES.reduce((last, { from }, i) => (done >= from ? i : last), 0);

/**
 * A abertura de uma bancada: o retrato da peça que está no palco escondido e a hora em que ela aparece. A bancada
 * chama `pose` a cada peça que põe em cena. Até `open`, baixar espera.
 */
export function useOpening() {
  const [real, setReal] = useState<Portrait | null>(null);
  const [open, setOpen] = useState(false);
  const engine = useRef<PreviewEngine | null>(null);
  const last = useRef(0);
  const pose = (made: PreviewEngine) => {
    engine.current = made;
    if (open) return;
    made.hold(true);
    const shot = made.portrait();
    const turn = ++last.current;
    if (!shot) return setReal(null);
    // Só troca com a imagem já aberta: senão a peça pisca entre uma e outra.
    const image = new Image();
    image.src = shot.image;
    const swap = () => turn === last.current && setReal(shot);
    void image.decode().then(swap, swap);
  };
  const [onOpen] = useState(() => () => setOpen(true));
  // Só depois que o retrato some: andando por baixo dele, a peça apareceria em dobro.
  const [onGone] = useState(() => () => engine.current?.hold(false));
  return { open, pose, curtain: { real, onOpen, onGone } };
}

interface SculptingProps {
  ready: boolean;
  /** O retrato da peça montada: entra no lugar do recorte e pousa em cima dela. */
  real: Portrait | null;
  onOpen: () => void;
  onGone: () => void;
  /** Quanto das peças já foi montado, num kit. */
  share?: number;
  /** Recorte sem fundo. */
  piece?: string;
  /** Foto, para quem não tem recorte. */
  cover?: string;
  /** A peça clicada na lista pousa aqui. */
  landing?: boolean;
}

/**
 * A abertura de toda bancada. `ready`: a peça está montada no palco. Peça esculpida fica aqui o tempo da conta;
 * a de forma simples já está pronta e só passa pela subida. Assim que dá, quem sobe é a própria peça, com o nome
 * e as cores da pessoa. Enquanto isto está na tela, o palco fica escondido (sculpting.css).
 */
export function Sculpting({ ready, real, onOpen, onGone, share = 0, piece, cover, landing }: SculptingProps) {
  const [phase, setPhase] = useState<"run" | "glide" | "leave" | "gone">("run");
  // A peça saiu do palco e está sendo esculpida de novo: volta na mesma hora.
  if (!ready && phase !== "run") setPhase("run");
  useEffect(() => {
    if (phase === "leave") onOpen();
    if (phase === "gone") onGone();
    if (!ready || phase === "gone") return;
    // Com a aba escondida o navegador para a animação; o relógio garante a saída.
    const timer = phase === "run" ? setTimeout(() => setPhase("glide"), SWEEP_MS * 3) : phase === "glide" ? setTimeout(() => setPhase("leave"), real ? GLIDE_MS : 0) : setTimeout(() => setPhase("gone"), LEAVE_MS);
    return () => clearTimeout(timer);
  }, [ready, real, phase, onOpen, onGone]);
  const [end] = useState(() => () => setPhase((now) => (now === "run" ? "glide" : now)));
  return phase === "gone" ? null : <Forge ready={ready} share={share} phase={phase} onEnd={end} real={real} image={piece ?? cover} cut={piece !== undefined} landing={landing} />;
}

/** Letra que demora mais do que isto não segura a peça. */
const PATIENCE_MS = 2500;
/**
 * Hora de montar a primeira peça: depois que o carregamento já está pintado na tela e as letras chegaram. A conta
 * de uma caneca trava a página por um instante; assim ela é feita uma vez só, e com algo bonito à vista.
 */
export function useCurtain(fontsIn: boolean): boolean {
  const [painted, setPainted] = useState(false);
  const [late, setLate] = useState(false);
  useEffect(() => {
    let frame = requestAnimationFrame(() => (frame = requestAnimationFrame(() => setPainted(true))));
    // Aba escondida não desenha.
    const hidden = setTimeout(() => setPainted(true), 300);
    const limit = setTimeout(() => setLate(true), PATIENCE_MS);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(hidden);
      clearTimeout(limit);
    };
  }, []);
  const [open, setOpen] = useState(false);
  const due = painted && (fontsIn || late);
  if (due && !open) setOpen(true);
  return open || due;
}

/** O andamento na tela: a etapa, a porcentagem e os triângulos. Com tudo pronto, chega a 100% na velocidade de `sweep`. */
function useRun(ready: boolean, onEnd?: () => void, share = 0, sweep = SWEEP_MS) {
  const root = useRef<HTMLDivElement>(null);
  const percent = useRef<HTMLElement>(null);
  const count = useRef<HTMLElement>(null);
  const [stage, setStage] = useState(0);
  /** Onde o número estava: na hora de fechar em 100% ele segue dali. */
  const at = useRef(0);
  const least = useRef(0);
  least.current = share * 0.7;

  // As novidades chegam aos saltos, várias de uma vez. O número na tela corre atrás delas sem parar nem voltar.
  useEffect(() => {
    let [real, faces, now, drawn] = [0, 0, at.current, 0];
    let { round } = sculptProgress();
    const read = () => {
      const next = sculptProgress();
      // Trocou de ideia no meio: a conta é outra.
      if (next.faces && next.round !== round) [real, faces, now, drawn, round] = [0, 0, 0, 0, next.round];
      real = Math.max(real, next.done);
      faces = Math.max(faces, next.faces);
    };
    read();
    const stop = onSculpted(read);
    let frame = 0;
    let ended = false;
    let last = performance.now();
    const step = (time: number) => {
      const elapsed = Math.min(500, Math.max(0, time - last));
      const passed = Math.min(0.1, elapsed / 1000);
      last = time;
      // Entre uma notícia e outra anda devagar, sempre um pouco à frente da conta e nunca perto do fim.
      real = Math.max(real, least.current);
      const goal = Math.min(0.97, real + (1 - real) * 0.22);
      // Pelo relógio: computador lento desenha menos quadros, mas a peça chega inteira na mesma hora.
      if (ready) now = Math.min(1, now + elapsed / sweep);
      else now += Math.max(0, goal - now) * (1 - Math.exp(-passed * (now < real ? 2.6 : 0.35)));
      at.current = now;
      drawn += (faces - drawn) * (1 - Math.exp(-passed * 3));
      root.current?.style.setProperty("--done", String(Math.ceil(now * LAYERS) / LAYERS));
      root.current?.style.setProperty("--run", now.toFixed(4));
      if (percent.current) percent.current.textContent = `${Math.round(now * 100)}%`;
      if (count.current) count.current.textContent = drawn > 500 ? `${(Math.round(drawn / 10) * 10).toLocaleString("pt-BR")} triângulos` : "";
      setStage(stageAt(now));
      if (now === 1 && !ended) {
        ended = true;
        onEnd?.();
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      stop();
      cancelAnimationFrame(frame);
    };
  }, [ready, onEnd, sweep]);
  return { root, percent, count, stage };
}

function Steps({ run: { percent, count, stage }, quick }: { run: ReturnType<typeof useRun>; quick?: boolean }) {
  const { name, note } = STAGES[stage];
  return (
    <>
      <p className="st-forge-head">
        <strong key={stage} role="status">
          {name}
        </strong>
        <span ref={percent} aria-hidden="true" />
      </p>
      <ol aria-hidden="true">
        {STAGES.map(({ from }, i) => (
          <li key={from} style={{ ["--from" as string]: from, ["--to" as string]: STAGES[i + 1]?.from ?? 1 }} />
        ))}
      </ol>
      <p className="st-forge-note">
        <span>{quick ? "Está quase: falta só montar." : note}</span>
        <span ref={count} aria-hidden="true" />
      </p>
    </>
  );
}

function Forge({ ready, share, phase, onEnd, real, image, cut, landing }: { ready: boolean; share: number; phase: "run" | "glide" | "leave"; onEnd: () => void; real: Portrait | null; image?: string; cut: boolean; landing?: boolean }) {
  const run = useRun(ready, onEnd, share);
  /** Ficou pronta logo de cara: as explicações de cada etapa passariam rápido demais para ler. */
  const [quick, setQuick] = useState<boolean | null>(null);
  if (quick === null && (ready || run.stage > 1)) setQuick(ready);
  const { root } = run;
  const [fact, setFact] = useState(() => Math.floor(Math.random() * FACTS.length));
  useEffect(() => {
    const timer = setInterval(() => setFact((now) => (now + 1) % FACTS.length), FACT_MS);
    return () => clearInterval(timer);
  }, []);

  // O retrato anda e cresce até ficar exatamente em cima da peça do palco: a troca não se vê.
  const own = useRef<HTMLDivElement>(null);
  const landed = phase !== "run";
  useLayoutEffect(() => {
    if (!landed || !real || !own.current || !root.current) return;
    const from = own.current.getBoundingClientRect();
    const stage = root.current.getBoundingClientRect();
    own.current.style.transform = `translate(${real.left - (from.left - stage.left)}px, ${real.top - (from.top - stage.top)}px) scale(${real.width / from.width})`;
  }, [landed, real, root]);

  return (
    <div ref={root} className={`st-forge${landed ? " landed" : ""}${phase === "leave" ? " ready" : ""}${landing ? " landing" : ""}`}>
      <div className="st-forge-slot">
        {image && !real && <Rising images={[image]} cut={cut} landing={landing} />}
        {real && <Rising key={real.image} images={[real.image]} ratio={real.width / real.height} className="real" box={own} />}
      </div>
      <div className="st-forge-text">
        <Steps run={run} quick={quick === true} />
        <p className="st-forge-fact" key={fact} aria-hidden="true">
          {FACTS[fact]}
        </p>
      </div>
    </div>
  );
}

/** Conta que termina antes disto não mostra o cartão. */
const CARD_AFTER_MS = 400;
/** O cartão corre até 100% em tão pouco tempo, e só então sai. */
const CARD_END_MS = 320;

/**
 * A peça que está na tela está sendo refeita: outro tecido, outra gola. A anterior fica, inteira e
 * apagada, até a nova chegar. `busy`: o cartão está na tela e ainda não chegou a 100%; baixar espera por ele.
 */
export function useRemaking(active: boolean): { busy: boolean; card: "run" | "end" | "leave" | null } {
  const [card, setCard] = useState<"run" | "end" | "leave" | null>(null);
  // Na mesma pintura em que a conta acaba: o botão nunca se adianta ao cartão.
  if (!active && card === "run") setCard("end");
  if (active && (card === "end" || card === "leave")) setCard("run");
  useEffect(() => {
    if (active ? card !== null : card === null) return;
    const [wait, next] = active ? ([CARD_AFTER_MS, "run"] as const) : card === "end" ? ([CARD_END_MS, "leave"] as const) : ([LEAVE_MS, null] as const);
    const timer = setTimeout(() => setCard(next), wait);
    return () => clearTimeout(timer);
  }, [active, card]);
  return { busy: active || card === "run" || card === "end", card };
}

export function RemakingCard({ card }: { card: ReturnType<typeof useRemaking>["card"] }) {
  return card && <RemakingSteps card={card} />;
}

function RemakingSteps({ card }: { card: "run" | "end" | "leave" }) {
  const run = useRun(card !== "run", undefined, 0, CARD_END_MS * 0.8);
  return (
    <div ref={run.root} className={card === "leave" ? "st-remake st-forge-text ready" : "st-remake st-forge-text"}>
      <Steps run={run} />
    </div>
  );
}
