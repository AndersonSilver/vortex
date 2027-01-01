/**
 * O que se vê enquanto a primeira malha não chega: a peça nasce da mesa para cima, como na impressora,
 * por dentro do próprio contorno em arame. As etapas são as da conta de verdade (sculpt.ts).
 */
import { useEffect, useRef, useState } from "react";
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
/** Quanto a tela demora para dar lugar à peça pronta. */
const LEAVE_MS = 650;

const stageAt = (done: number) => STAGES.reduce((last, { from }, i) => (done >= from ? i : last), 0);

export function Sculpting({ active, piece, cover }: { active: boolean; /** Recorte sem fundo. */ piece?: string; /** Foto, para quem não tem recorte. */ cover?: string }) {
  const [shown, setShown] = useState(active);
  // Voltou a esculpir: aparece na mesma hora. Acabou: sai em seguida, já com a peça inteira.
  if (active && !shown) setShown(true);
  useEffect(() => {
    if (active || !shown) return;
    const timer = setTimeout(() => setShown(false), LEAVE_MS);
    return () => clearTimeout(timer);
  }, [active, shown]);
  return shown ? <Forge ready={!active} image={piece ?? cover} cut={Boolean(piece)} /> : null;
}

/** O andamento na tela: a etapa, a porcentagem e os triângulos. */
function useRun(ready: boolean) {
  const root = useRef<HTMLDivElement>(null);
  const percent = useRef<HTMLElement>(null);
  const count = useRef<HTMLElement>(null);
  const [stage, setStage] = useState(0);
  /** Onde o número estava: na hora de fechar em 100% ele segue dali. */
  const at = useRef(0);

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
    let last = performance.now();
    const step = (time: number) => {
      const passed = Math.min(0.1, Math.max(0, time - last) / 1000);
      last = time;
      // Entre uma notícia e outra anda devagar, sempre um pouco à frente da conta e nunca perto do fim.
      const goal = ready ? 1 : Math.min(0.97, real + (1 - real) * 0.22);
      now += Math.max(0, goal - now) * (1 - Math.exp(-passed * (ready ? 9 : now < real ? 2.6 : 0.35)));
      at.current = now;
      drawn += (faces - drawn) * (1 - Math.exp(-passed * 3));
      root.current?.style.setProperty("--done", String(Math.ceil(now * LAYERS) / LAYERS));
      root.current?.style.setProperty("--run", now.toFixed(4));
      if (percent.current) percent.current.textContent = `${Math.round(now * 100)}%`;
      if (count.current) count.current.textContent = drawn > 500 ? `${(Math.round(drawn / 10) * 10).toLocaleString("pt-BR")} triângulos` : "";
      setStage(stageAt(now));
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      stop();
      cancelAnimationFrame(frame);
    };
  }, [ready]);
  return { root, percent, count, stage };
}

function Steps({ run: { percent, count, stage } }: { run: ReturnType<typeof useRun> }) {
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
        <span>{note}</span>
        <span ref={count} aria-hidden="true" />
      </p>
    </>
  );
}

function Forge({ ready, image, cut }: { ready: boolean; image?: string; cut: boolean }) {
  const run = useRun(ready);
  const { root } = run;
  const [fact, setFact] = useState(() => Math.floor(Math.random() * FACTS.length));

  useEffect(() => {
    const timer = setInterval(() => setFact((now) => (now + 1) % FACTS.length), FACT_MS);
    return () => clearInterval(timer);
  }, []);

  return (
    <div ref={root} className={ready ? "st-forge ready" : "st-forge"} style={image ? { ["--piece" as string]: `url("${image}")` } : undefined}>
      {image && (
        <div className={cut ? "st-forge-piece" : "st-forge-piece photo"} aria-hidden="true">
          <img className="ghost" src={image} alt="" />
          {cut && <i className="net" />}
          <img className="made" src={image} alt="" />
          <i className="beam">
            <b />
          </i>
        </div>
      )}
      <div className="st-forge-text">
        <Steps run={run} />
        <p className="st-forge-fact" key={fact} aria-hidden="true">
          {FACTS[fact]}
        </p>
      </div>
    </div>
  );
}

/**
 * A peça que está na tela está sendo refeita: outro tecido, outra gola. A anterior fica, inteira e
 * apagada, até a nova chegar.
 */
export function Remaking({ active }: { active: boolean }) {
  const [shown, setShown] = useState(active);
  if (active && !shown) setShown(true);
  useEffect(() => {
    if (active || !shown) return;
    const timer = setTimeout(() => setShown(false), LEAVE_MS);
    return () => clearTimeout(timer);
  }, [active, shown]);
  return shown ? <RemakingCard ready={!active} /> : null;
}

function RemakingCard({ ready }: { ready: boolean }) {
  const run = useRun(ready);
  return (
    <div ref={run.root} className={ready ? "st-remake st-forge-text ready" : "st-remake st-forge-text"}>
      <Steps run={run} />
    </div>
  );
}
