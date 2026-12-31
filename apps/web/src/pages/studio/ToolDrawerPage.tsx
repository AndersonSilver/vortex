import { useCallback, useMemo, useRef, useState } from "react";
import { useDelivery, useMaking } from "../../studio/account";
import { newId } from "../../studio/design";
import { MaterialSelect, useMaterial } from "../../studio/MaterialSelect";
import { autoFill, CELL, cellsOf, drawerItems, fitPlan, free, LIMITS, readPlan, taken, tallest, UNIT, type Bin, type Plan } from "../../studio/workshop/drawer";
import { Check, Choice, ColorField, duration, Figures, grams, NumField, Part, plain, Stepper, useKept } from "./bench";
import { itemsGroup, Stage3D, useWeighed } from "./stage";
import { ToolFrame } from "./ToolFrame";

const opening = (): Plan => {
  const empty = readPlan({ width: 400, depth: 300, height: 60, bins: [] })!;
  return { ...empty, bins: autoFill(empty, newId) };
};
const load = (raw: unknown): Plan => (raw ? (readPlan(raw) ?? opening()) : opening());

interface Drag {
  id: string | null;
  /** Casa em que o gesto começou, e a distância dela ao canto da caixinha. */
  x: number;
  y: number;
  dx: number;
  dy: number;
}
type Box = Pick<Bin, "x" | "y" | "w" | "d">;

/** A gaveta vista de cima, uma casa por quadrado. Arrastar no vazio cria caixinha; arrastar uma muda de lugar. */
function PlanBoard({ plan, chosen, onChoose, onBins }: { plan: Plan; chosen: string | null; onChoose: (id: string | null) => void; onBins: (bins: Bin[]) => void }) {
  const board = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const [ghost, setGhost] = useState<Box | null>(null);
  const [nx, ny] = cellsOf(plan);
  const most = Math.floor((plan.bed - 2) / CELL);
  const [left, top] = [(plan.width - nx * CELL) / 2, (plan.depth - ny * CELL) / 2];
  const cellAt = (event: React.PointerEvent): [number, number] => {
    const at = new DOMPoint(event.clientX, event.clientY).matrixTransform(board.current!.getScreenCTM()!.inverse());
    return [Math.floor((at.x - left) / CELL), Math.floor((at.y - top) / CELL)];
  };
  const inside = (value: number, count: number) => Math.min(count - 1, Math.max(0, value));

  function down(event: React.PointerEvent) {
    const [x, y] = cellAt(event);
    if (x < 0 || y < 0 || x >= nx || y >= ny) return onChoose(null);
    const id = taken(plan)[y][x];
    const bin = plan.bins.find((item) => item.id === id);
    board.current!.setPointerCapture(event.pointerId);
    drag.current = { id, x, y, dx: bin ? x - bin.x : 0, dy: bin ? y - bin.y : 0 };
    onChoose(id);
    if (!id) setGhost({ x, y, w: 1, d: 1 });
  }
  function move(event: React.PointerEvent) {
    const from = drag.current;
    if (!from) return;
    const [cx, cy] = cellAt(event);
    if (from.id) {
      const bin = plan.bins.find((item) => item.id === from.id)!;
      const [x, y] = [cx - from.dx, cy - from.dy];
      if ((x !== bin.x || y !== bin.y) && free(taken(plan, bin.id), x, y, bin.w, bin.d)) onBins(plan.bins.map((item) => (item.id === bin.id ? { ...item, x, y } : item)));
      return;
    }
    // Do ponto de partida até o dedo, sem passar do que a mesa imprime.
    const span = (start: number, end: number): [number, number] => {
      const size = Math.min(most, Math.abs(end - start) + 1);
      return [end < start ? start - size + 1 : start, size];
    };
    const [x, w] = span(from.x, inside(cx, nx));
    const [y, d] = span(from.y, inside(cy, ny));
    if (free(taken(plan), x, y, w, d)) setGhost({ x, y, w, d });
  }
  function up() {
    if (drag.current && ghost) {
      const id = newId();
      onBins([...plan.bins, { id, ...ghost, h: Math.min(6, tallest(plan)), cols: 1, rows: 1, scoop: false, tab: false }]);
      onChoose(id);
    }
    drag.current = null;
    setGhost(null);
  }
  function key(event: React.KeyboardEvent, bin: Bin) {
    const step = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[event.key];
    if (step && free(taken(plan, bin.id), bin.x + step[0], bin.y + step[1], bin.w, bin.d)) onBins(plan.bins.map((item) => (item.id === bin.id ? { ...item, x: bin.x + step[0], y: bin.y + step[1] } : item)));
    else if (event.key === "Delete" || event.key === "Backspace") {
      onBins(plan.bins.filter((item) => item.id !== bin.id));
      onChoose(null);
    } else if (event.key === "Enter" || event.key === " ") onChoose(bin.id);
    else if (!step) return;
    event.preventDefault();
  }

  return (
    <svg ref={board} className="wb-plan" viewBox={`-10 -10 ${plan.width + 20} ${plan.depth + 20}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => ((drag.current = null), setGhost(null))} aria-label="Gaveta vista de cima. Arraste no vazio para criar uma caixinha.">
      <rect x="-7" y="-7" width={plan.width + 14} height={plan.depth + 14} rx="9" fill="none" stroke="rgba(255,255,255,.2)" strokeWidth="3" />
      <rect width={plan.width} height={plan.depth} rx="4" fill="#0f0d15" />
      {Array.from({ length: nx * ny }, (_, i) => (
        <rect key={i} x={left + (i % nx) * CELL + 1.6} y={top + Math.floor(i / nx) * CELL + 1.6} width={CELL - 3.2} height={CELL - 3.2} rx="4" fill="#1b1823" />
      ))}
      {plan.bins.map((bin) => {
        const [x, y, w, d] = [left + bin.x * CELL + 1, top + bin.y * CELL + 1, bin.w * CELL - 2, bin.d * CELL - 2];
        return (
          <g key={bin.id} className={bin.id === chosen ? "on" : ""} tabIndex={0} role="button" aria-pressed={bin.id === chosen} aria-label={`Caixinha de ${bin.w} por ${bin.d}, ${bin.h * UNIT} mm de altura`} onKeyDown={(event) => key(event, bin)}>
            <rect x={x} y={y} width={w} height={d} rx="4.5" fill={plan.colorB} />
            <rect x={x + 2.4} y={y + 2.4} width={w - 4.8} height={d - 4.8} rx="3" fill="rgba(11,10,16,.34)" />
            {bin.scoop && <rect x={x + 2.4} y={y + d - 12} width={w - 4.8} height="9.6" rx="3" fill={plan.colorB} opacity="0.4" />}
            {bin.tab && <rect x={x + 2.4} y={y + 2.4} width={w - 4.8} height="9" rx="2" fill={plan.colorB} />}
            <path d={[...Array.from({ length: bin.cols - 1 }, (_, i) => `M${x + (w * (i + 1)) / bin.cols} ${y}v${d}`), ...Array.from({ length: bin.rows - 1 }, (_, i) => `M${x} ${y + (d * (i + 1)) / bin.rows}h${w}`)].join("")} stroke={plan.colorB} strokeWidth="2.4" />
            <text x={x + w / 2} y={y + d / 2} fill="#fff" fontSize="10.5" textAnchor="middle" dominantBaseline="central">
              {bin.h * UNIT}
            </text>
          </g>
        );
      })}
      {ghost && <rect x={left + ghost.x * CELL + 1} y={top + ghost.y * CELL + 1} width={ghost.w * CELL - 2} height={ghost.d * CELL - 2} rx="4.5" fill="rgba(167,139,255,.3)" stroke="#a78bff" strokeWidth="1.6" strokeDasharray="5 4" />}
    </svg>
  );
}

export default function ToolDrawerPage() {
  const [plan, setPlan] = useKept("vortex-oficina:gaveta", load);
  const change = (next: Partial<Plan>) => setPlan((before) => fitPlan({ ...before, ...next }));
  const [chosen, setChosen] = useState<string | null>(null);
  const [view, setView] = useState<"plan" | "solid">("plan");
  const [material, setMaterial] = useMaterial();
  const deliver = useDelivery();
  const making = useMaking();
  const [saving, setSaving] = useState(false);

  const [nx, ny] = cellsOf(plan);
  const top = tallest(plan);
  const most = Math.floor((plan.bed - 2) / CELL);
  const bin = plan.bins.find(({ id }) => id === chosen);
  const edit = (next: Partial<Bin>) => change({ bins: plan.bins.map((item) => (item.id === chosen ? { ...item, ...next } : item)) });
  const grows = (w: number, d: number) => !!bin && w <= most && d <= most && free(taken(plan, bin.id), bin.x, bin.y, w, d);
  const empty = taken(plan).flat().filter((cell) => cell === null).length;

  const items = useMemo(() => (plan.bins.length || plan.base ? drawerItems(plan) : []), [plan]);
  const { weighed, stale } = useWeighed(items, plan.bed, material);
  const make = useCallback(() => (items.length ? itemsGroup(items) : null), [items]);
  const kinds = new Map<string, number>();
  for (const { w, d, h } of plan.bins) kinds.set(`${w}×${d}, ${h * UNIT} mm`, (kinds.get(`${w}×${d}, ${h * UNIT} mm`) ?? 0) + 1);

  const side = (label: string, key: "width" | "depth" | "height") => {
    const [min, max] = key === "height" ? LIMITS.height : LIMITS.side;
    return <NumField label={label} unit="mm" min={min} max={max} digits={0} value={plan[key]} onChange={(value) => value !== null && cellsOf({ ...plan, [key]: value }).reduce((a, b) => a * b) <= LIMITS.cells && change({ [key]: value })} />;
  };

  return (
    <ToolFrame title="Organizador de gaveta" lead="Meça a gaveta por dentro e desenhe as caixinhas em cima dela. Tudo encaixa na base e sai do lugar quando você quer, no padrão aberto Gridfinity.">
      <div className="tool-two">
        <div className="tool-form">
          <Part title="A gaveta por dentro">
            <div className="tool-pair">
              {side("Largura", "width")}
              {side("Profundidade", "depth")}
              {side("Altura", "height")}
            </div>
            <p className="st-muted">
              Cabem {nx} × {ny} casas de 42 mm e caixinhas de até {top * UNIT} mm{plan.stack ? ", mais 4 mm do encaixe de cima" : ""}. Meça a altura até onde a gaveta fecha.
            </p>
          </Part>
          <Part title={bin ? `Caixinha de ${bin.w} × ${bin.d}` : "Caixinhas"}>
            {bin ? (
              <>
                <div className="wb-steps">
                  <Stepper label="Largura" value={bin.w} min={1} max={grows(bin.w + 1, bin.d) ? bin.w + 1 : bin.w} onChange={(w) => edit({ w })} />
                  <Stepper label="Profundidade" value={bin.d} min={1} max={grows(bin.w, bin.d + 1) ? bin.d + 1 : bin.d} onChange={(d) => edit({ d })} />
                  <Stepper label="Altura" value={bin.h} min={2} max={top} show={(h) => `${h * UNIT} mm`} onChange={(h) => edit({ h })} />
                  <Stepper label="Divisões de lado a lado" value={bin.cols} min={1} max={Math.min(8, bin.w * 3)} onChange={(cols) => edit({ cols })} />
                  <Stepper label="Divisões de frente a fundo" value={bin.rows} min={1} max={Math.min(8, bin.d * 3)} onChange={(rows) => edit({ rows })} />
                </div>
                <Check checked={bin.scoop} onChange={(scoop) => edit({ scoop })}>
                  Rampa na frente, para puxar miudeza
                </Check>
                <Check checked={bin.tab} onChange={(tab) => edit({ tab })}>
                  Aba no fundo, para etiqueta
                </Check>
                <div className="wb-row">
                  <button type="button" className="st-mini" onClick={() => change({ bins: plan.bins.map((item) => ({ ...item, h: bin.h })) })}>
                    Todas nesta altura
                  </button>
                  <button
                    type="button"
                    className="st-mini"
                    onClick={() => {
                      change({ bins: plan.bins.filter(({ id }) => id !== chosen) });
                      setChosen(null);
                    }}
                  >
                    Tirar esta
                  </button>
                </div>
              </>
            ) : (
              <p className="st-muted">Arraste no espaço vazio da planta para criar uma. Clique numa caixinha para mudar altura, divisões e rampa, ou arraste para trocar de lugar.</p>
            )}
            <div className="wb-row">
              <button type="button" className="key-line" disabled={!empty} onClick={() => change({ bins: [...plan.bins, ...autoFill(plan, newId)] })}>
                Preencher o vazio
              </button>
              <button
                type="button"
                className="key-line"
                disabled={!plan.bins.length}
                onClick={() => {
                  change({ bins: [] });
                  setChosen(null);
                }}
              >
                Limpar
              </button>
            </div>
          </Part>
          <Part title="Impressão">
            <Choice
              label="Mesa"
              value={plan.bed}
              options={[
                [180, "A1 mini"],
                [256, "A1, P1S e X1C"],
              ]}
              onChange={(bed) => change({ bed })}
            />
            <Check checked={plan.base} onChange={(base) => change({ base })}>
              Imprimir a base
            </Check>
            {plan.base && (
              <Check checked={plan.fill} onChange={(fill) => change({ fill })}>
                Borda na base, para ela não andar na gaveta
              </Check>
            )}
            <Check checked={plan.stack} onChange={(stack) => change({ stack })}>
              Encaixe em cima, para empilhar
            </Check>
            <div className="wb-colors">
              <ColorField label="Caixinhas" value={plan.colorB} onChange={(colorB) => change({ colorB })} />
              {plan.base && <ColorField label="Base" value={plan.colorA} onChange={(colorA) => change({ colorA })} />}
            </div>
            <MaterialSelect value={material} onChange={setMaterial} />
          </Part>
          <button
            type="button"
            className="key"
            disabled={!items.length || saving}
            onClick={async () => {
              setSaving(true);
              await deliver({ slug: "ferramenta/gaveta", recipe: plan, material });
              setSaving(false);
            }}
          >
            {saving ? making : "Baixar .3mf"}
          </button>
          <p className="st-muted">Base e caixinhas saem em placas separadas. Imprima uma de cada antes do resto e confira o encaixe.</p>
        </div>

        <div className="wb-result">
          <div className="wb-board">
            <div className="wb-stage-top">
              <Choice
                value={view}
                options={[
                  ["plan", "Planta"],
                  ["solid", "Em 3D"],
                ]}
                onChange={setView}
              />
              {view === "plan" && <span>Frente da gaveta embaixo. O número é a altura, em mm.</span>}
            </div>
            {view === "plan" ? <PlanBoard plan={plan} chosen={chosen} onChoose={setChosen} onBins={(bins) => change({ bins })} /> : <Stage3D make={make} view="gaveta" label="Prévia 3D da gaveta montada" elevation={0.85} azimuth={0.45} close={0.8} />}
          </div>
          <Figures
            busy={stale}
            lines={[
              { label: "Caixinhas", value: plain(plan.bins.length), note: empty ? `${plain(empty)} casas vazias` : "Gaveta cheia" },
              { label: "Filamento", value: weighed ? grams(weighed.grams) : "–" },
              { label: "Tempo", value: weighed ? duration(weighed.hours) : "–" },
              { label: "Placas", value: weighed ? plain(weighed.plates) : "–" },
            ]}
          />
          {kinds.size > 0 && <p className="st-muted">{[...kinds].map(([kind, count]) => `${count} de ${kind}`).join("; ")}.</p>}
        </div>
      </div>
    </ToolFrame>
  );
}
