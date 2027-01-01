/** Os ajustes da peça: tamanho em mm, posição, giro, base plana e o aviso do que pode dar errado na impressora. */
import { useState, type CSSProperties, type KeyboardEvent } from "react";
import { useToast } from "../../components/Toast";
import { plain } from "../../pages/studio/bench";
import { MmSlider } from "../parts";
import type { Bench } from "../workshop/mesh-desk";
import type { Way } from "../workshop/mesh-stand";
import { moved, needsSupport, sizeOf, tallOf, tallRange, UPRIGHT, type Look, type Ready, type Stance, type Verdict } from "./piece";

const HALF = Math.SQRT1_2;
/** As posições de um toque. A frente da peça olha para a pessoa; deitada, olha para cima. */
const WAYS: [string, Way | null, string][] = [
  ["Em pé", null, "M12 4v16M8 20h8M9 7.500a3 3 0 1 0 6 0 3 3 0 1 0-6 0"],
  ["Deitada", [-HALF, 0, 0, HALF], "M4 15h16M4 19h16M5 12a2.500 2.500 0 1 0 5 0 2.500 2.500 0 1 0-5 0"],
  ["De lado", [0, 0, HALF, HALF], "M7 4v12M17 8v8M4 20h16M7 10h10"],
  ["De ponta-cabeça", [1, 0, 0, 0], "M12 20V4M8 4h8M9 16.500a3 3 0 1 0 6 0 3 3 0 1 0-6 0"],
];
const same = (a: Way | null, b: Way | null) => (a && b ? Math.abs(a.reduce((sum, value, i) => sum + value * b[i], 0)) > 0.9999 : a === b);

/** Até quanto a base plana pode cortar, e com quanto ela começa. */
export const mostFlat = (high: number) => Math.max(0.2, Math.round(high * 3) / 10);
const firstFlat = (high: number) => Math.min(mostFlat(high), Math.max(0.5, Math.min(3, Math.round(high * 0.2) / 10)));

/** Uma medida. Só vale ao sair do campo: no meio da digitação o número ainda não é o que a pessoa quer. */
function Side({ label, value, onChange }: { label: string; value: number; onChange: (mm: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const settle = () => {
    const mm = parseFloat((draft ?? "").replace(",", "."));
    setDraft(null);
    if (mm > 0 && Math.abs(mm - value) >= 0.05) onChange(mm);
  };
  const key = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") event.currentTarget.blur();
    const step = event.key === "ArrowUp" ? 1 : event.key === "ArrowDown" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    setDraft(null);
    onChange(Math.max(1, Math.round(value) + step));
  };
  return (
    <label>
      <span>{label}</span>
      <input inputMode="decimal" value={draft ?? plain(value, 1)} aria-label={`${label}, em milímetros`} onFocus={(event) => event.target.select()} onChange={(event) => setDraft(event.target.value)} onBlur={settle} onKeyDown={key} />
    </label>
  );
}

interface CheckProps {
  facts: Bench | null;
  verdict: Verdict | null;
  look: Look;
  parts: number;
  /** Só o que merece atenção: o resto fica na tela de ajustes. */
  brief?: boolean;
  /** A parede fina está acesa na peça. */
  pointing?: boolean;
  onPoint?: (on: boolean) => void;
  onGrow?: (tall: number) => void;
  onFlat?: () => void;
}
/** O que a impressora vai encontrar, em português simples. */
export function PrintCheck({ facts, verdict, look, parts, brief, pointing, onPoint, onGrow, onFlat }: CheckProps) {
  if (!facts || !verdict)
    return (
      <div className="ia-verdict" role="status">
        <strong>Conferindo se dá para imprimir…</strong>
      </div>
    );
  const { walls, thinnest, grow, bed, tippy } = verdict;
  const bad = [walls !== null, !look.loose && bed === null, tippy, facts.lost > 0].filter(Boolean).length;
  const thin = thinnest !== null && ` A mais fina tem perto de ${plain(Math.max(0.1, thinnest), 1)} mm.`;
  return (
    <div className={`ia-verdict ${bad ? "warn" : "fine"}`} role="status">
      <strong>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={bad ? "M12 7v6M12 16.800v.2M12 3.500 21 19.500H3Z" : "m5 12.500 4.500 4.500L19 7.500"} />
        </svg>
        {bad ? "Vale conferir antes de imprimir" : "Pronta para imprimir"}
      </strong>
      <ul className="ia-check">
        {walls && (
          <li className="bad">
            {walls === "gone" ? "Tem parede mais fina que o bico de 0,4 mm: ela some na impressão." : "Tem parede com menos de 0,8 mm: o bico passa uma vez só, e ela quebra fácil."}
            {thin}
            {!brief && grow === null && " Aumentar não resolve. Se puder, gere de novo pedindo paredes grossas."}
            {!brief && (
              <span>
                {grow !== null && (
                  <button type="button" onClick={() => onGrow?.(grow)}>
                    Aumentar a peça
                  </button>
                )}
                <button type="button" aria-pressed={pointing} onClick={() => onPoint?.(!pointing)}>
                  {pointing ? "Esconder" : "Mostrar onde"}
                </button>
              </span>
            )}
          </li>
        )}
        {tippy && (
          <li className="bad">
            {look.loose && parts > 1 ? "Tem parte que encosta pouco na mesa e pode soltar." : "Encosta pouco na mesa e pode soltar no meio da impressão."}
            {!brief && (look.flat ? " Corte um pouco mais ou mude a posição." : "")}
            {!brief && !look.flat && (
              <span>
                <button type="button" onClick={onFlat}>
                  Ligar a base plana
                </button>
              </span>
            )}
          </li>
        )}
        {!look.loose && bed === null && <li className="bad">Deste jeito não cabe na mesa de 256 mm. Diminua, gire ou mude a posição.</li>}
        {facts.lost > 0 && <li className="bad">{facts.lost === 1 ? "A base plana tirou uma parte inteira" : `A base plana tirou ${facts.lost} partes inteiras`}. Corte menos para ela voltar.</li>}
        {!brief && !walls && <li>As paredes aguentam o bico de 0,4 mm.</li>}
        {facts.mouths > 0 ? <li>{facts.mouths === 1 ? "A malha veio com uma abertura, e o arquivo já sai com ela fechada." : `A malha veio com ${facts.mouths} aberturas, e o arquivo já sai com elas fechadas.`}</li> : !brief && <li>{parts > 1 ? "Todas as partes são fechadas, sem buraco." : "Malha fechada, sem buraco."}</li>}
        {!brief && !tippy && <li>Fica firme na mesa.</li>}
        {!look.loose && bed === 256 && <li>Pede mesa de 256 mm, como a da A1 e a da P1. Na A1 mini não cabe.</li>}
        {!brief && !look.loose && bed === 180 && <li>Cabe na mesa da A1 mini, de 180 mm.</li>}
        <li>{needsSupport(facts) ? "Tem parte no ar: o arquivo já vai com suporte em árvore ligado." : "Imprime sem suporte."}</li>
      </ul>
    </div>
  );
}

interface DockProps extends Omit<CheckProps, "brief" | "onGrow" | "onFlat"> {
  title: string;
  ready: Ready;
  stance: Stance | null;
  onLook: (look: Look) => void;
  /** Esperando a pessoa tocar no lado que vai para a mesa. */
  laying: boolean;
  onLaying: (on: boolean) => void;
  onDone: () => void;
  /** Peso e tempo, embaixo do nome. */
  cost: string;
}
/** O painel de quem está ajustando. */
export function AdjustDock({ title, ready, stance, look, onLook, laying, onLaying, onDone, cost, ...check }: DockProps) {
  const { showToast } = useToast();
  const { opened } = ready;
  const { size } = opened.items[0];
  const tall = tallOf(size, look);
  const [low, high] = tallRange(size);
  const sides = stance && sizeOf(opened, stance, look);
  const full = sides ? sides[2] + look.flat : 0;
  const grow = (next: number) => onLook({ ...look, tall: Math.min(high, Math.max(low, next)) });
  const setSide = (axis: number, mm: number) => {
    if (!sides) return;
    // As três andam juntas: a peça cresce inteira, sem deformar.
    const next = (tall * (mm + (axis === 2 ? look.flat : 0))) / (axis === 2 ? full : sides[axis]);
    if (next > high + 0.05 || next < low - 0.05) showToast(next > high ? "Parei no maior tamanho que cabe numa mesa de 256 mm." : "Parei no menor tamanho que ainda dá para imprimir.", "info");
    grow(next);
  };
  const turn = (way: Way | null) => {
    onLaying(false);
    onLook({ ...look, way });
  };
  const flatten = () => onLook({ ...look, flat: look.flat ? 0 : firstFlat(full) });
  return (
    <section className="ia-dock" aria-label="Ajustes da peça">
      <div className="ia-dock-body">
        <div className="ia-dock-name">
          <h2>Ajustar a peça</h2>
          <p>{[title, cost].filter(Boolean).join(" · ")}</p>
        </div>

        <div className="ia-sizes" role="group" aria-label="Tamanho">
          <span>
            Tamanho <em>em mm, sem deformar</em>
          </span>
          <div>
            {["Largura", "Profundidade", "Altura"].map((label, axis) => (
              <Side key={label} label={label} value={sides?.[axis] ?? 0} onChange={(mm) => setSide(axis, mm)} />
            ))}
          </div>
          <div className="st-slider">
            <input
              type="range"
              min={low}
              max={high}
              step={1}
              value={tall}
              style={{ "--at": `${((tall - low) / (high - low || 1)) * 100}%` } as CSSProperties}
              aria-label="Tamanho da peça"
              aria-valuetext={sides ? `${plain(sides[2], 0)} milímetros de altura` : undefined}
              onChange={(event) => grow(event.target.valueAsNumber)}
            />
          </div>
        </div>

        <div className="ia-ways" role="group" aria-label="Posição na mesa">
          <span>Posição</span>
          <div>
            {WAYS.map(([name, way, icon]) => (
              <button key={name} type="button" aria-pressed={!laying && same(look.way, way)} onClick={() => turn(way)}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={icon} />
                </svg>
                {name}
              </button>
            ))}
          </div>
          <button type="button" className="key-line" aria-pressed={laying} onClick={() => onLaying(!laying)}>
            {laying ? "Toque no lado que vai na mesa" : "Escolher o lado que apoia"}
          </button>
        </div>

        <MmSlider label="Girar na mesa" unit="°" value={look.spin} range={[0, 359, 1]} onChange={(spin) => onLook({ ...look, spin })} />

        <div className="ia-flat">
          <label>
            <span>
              Base plana
              <em>Corta um pouco embaixo, para a peça encostar inteira na mesa.</em>
            </span>
            <input type="checkbox" role="switch" checked={look.flat > 0} disabled={!sides} onChange={flatten} />
          </label>
          {look.flat > 0 && full > 0 && <MmSlider label="Quanto cortar" value={look.flat} range={[0.2, mostFlat(full), 0.1]} onChange={(flat) => onLook({ ...look, flat })} />}
        </div>

        <PrintCheck {...check} look={look} onGrow={grow} onFlat={flatten} />
      </div>
      <div className="ia-dock-go">
        <button type="button" className="key" onClick={onDone}>
          Pronto
        </button>
        {moved(look) || look.tall !== null ? (
          <button type="button" className="ia-quiet" onClick={() => (onLaying(false), onLook({ ...look, tall: null, ...UPRIGHT }))}>
            Voltar ao original
          </button>
        ) : (
          <p className="ia-small">Ajustar não custa créditos.</p>
        )}
      </div>
    </section>
  );
}
