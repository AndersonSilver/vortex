import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { type Group } from "three";
import { useToast } from "../../components/Toast";
import { downloadBlob, fileNameFor } from "../../lib/three-mf";
import { MaterialSelect, materialOf, useMaterial } from "../../studio/MaterialSelect";
import { MmSlider } from "../../studio/parts";
import type { MeshTasks, Shown } from "../../studio/workshop/mesh-desk";
import { extent } from "../../studio/workshop/mesh-file";
import { areasOf, facesOut, inBox } from "../../studio/workshop/paint-find";
import { ball, band, dab, eachLeaf, tintsIn, writeMarks, type Cell, type Shape } from "../../studio/workshop/paint-tree";
import { Choice, Figures, Part, plain } from "./bench";
import { MeshDrop, MeshList, MeshSwap, mm, PoseFields, titleOf, useMeshFile, type MeshState } from "./mesh-bench";
import { PaintCanvas } from "./paint-canvas";
import { Stage3D, type Hand } from "./stage";
import { ToolFrame } from "./ToolFrame";

const TOOLS = [
  ["area", "Área"],
  ["brush", "Pincel"],
  ["band", "Faixa"],
] as const;
type Tool = (typeof TOOLS)[number][0];
const HOW: Record<Tool, string> = {
  area: "Clique numa área: a cor vai até a quina. Quanto maior o ângulo, mais longe ela chega.",
  brush: "Arraste em cima da peça para pintar. Arraste no fundo para girar.",
  band: "Escolha de que altura até que altura e pinte a volta toda.",
};
const START = ["#F4F2F7", "#17131F", "#7C5CFF", "#D8343F"];
const MORE = ["#F2B632", "#2F6FE4", "#2E9E5B", "#8A5A3C", "#F08A4B", "#E889B5", "#9AA0AC", "#5BC0DE"];
const BEDS = [
  [256, "A1, P1S e X1C"],
  [180, "A1 mini"],
] as const;
/** Quantas pinceladas dá para desfazer. */
const MEMORY = 60;

type Stroke = [number, Cell][];
interface Sheet {
  cells: Cell[];
  undo: Stroke[];
  redo: Stroke[];
}

/** Quanto da superfície cada cor cobre, de 0 a 1. */
function sharesOf(canvas: PaintCanvas, cells: Cell[], colors: number): number[] {
  const out = new Array<number>(colors).fill(0);
  let all = 0;
  cells.forEach((cell, face) =>
    eachLeaf(cell, ...canvas.corners(face), (tint, a, b, c) => {
      const [u, v] = [b.map((value, k) => value - a[k]), c.map((value, k) => value - a[k])];
      const size = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
      out[tint] += size;
      all += size;
    }),
  );
  return out.map((value) => value / (all || 1));
}

function Painting({ mesh }: { mesh: MeshState }) {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { desk, file, opened, pose, shown, fresh } = mesh;
  const { filaments, recipe } = opened!;
  const title = titleOf(file!);
  const [material, setMaterial] = useMaterial(materialOf(filaments[0]?.kind));
  const [bed, setBed] = useState<number>(recipe?.bed === 180 ? 180 : 256);
  const [hexes, setHexes] = useState(() => {
    const own = filaments.map(({ hex }) => hex.slice(0, 7).toUpperCase());
    return [...own, ...START.filter((hex) => !own.includes(hex)).slice(0, Math.max(0, 4 - own.length))];
  });
  const [tint, setTint] = useState(2);
  const [tool, setTool] = useState<Tool>("area");
  const [angle, setAngle] = useState(30);
  const [radius, setRadius] = useState(3);
  const size = useMemo(() => (shown ? (extent(shown.solid.points).max.map((value, k) => (k < 2 ? value * 2 : value)) as [number, number, number]) : null), [shown]);
  const height = size?.[2] ?? 1;
  const [span, setSpan] = useState<[number, number]>([0, 0.25]);
  const [low, high] = [Math.min(...span) * height, Math.max(...span) * height];

  // A pintura de cada objeto do arquivo. Virar e aumentar não mexe nela.
  const sheets = useRef(new Map<number, Sheet>());
  const [version, setVersion] = useState(0);
  const [ready, setReady] = useState<{ of: Shown; canvas: PaintCanvas; near: Int32Array; out: Float32Array } | null>(null);
  const latest = useRef(hexes);
  latest.current = hexes;
  useEffect(() => {
    if (!shown || !fresh) return;
    let alive = true;
    desk
      .ask("canvas", pose)
      .then(({ finder, marks }: MeshTasks["canvas"]["out"]) => {
        if (!alive) return;
        let sheet = sheets.current.get(pose.item);
        if (!sheet) {
          const cells: Cell[] = marks ? Array.from(marks.base) : new Array<Cell>(shown.solid.faces.length / 3).fill(shown.tint);
          for (const [face, cell] of marks?.cells ?? []) cells[face] = cell;
          sheets.current.set(pose.item, (sheet = { cells, undo: [], redo: [] }));
        }
        setReady({ of: shown, canvas: new PaintCanvas(shown.solid, finder, sheet.cells, latest.current), near: finder.near, out: facesOut(shown.solid) });
        setVersion((old) => old + 1);
      })
      .catch((error: Error) => alive && showToast(error.message, "error"));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desk, shown, fresh]);

  const live = ready?.of === shown ? ready : null;
  const canvas = live?.canvas ?? null;
  const sheet = sheets.current.get(pose.item);
  const areas = useMemo(() => (live ? areasOf(live.near, live.out, angle) : null), [live, angle]);
  // Enquanto a nova não chega, a anterior continua na tela.
  const make = useCallback(() => ready?.canvas.group ?? null, [ready]);

  // O palco só redesenha quando alguém avisa; nessa hora a tinta que mudou vai para a tela.
  const [pulse, setPulse] = useState(0);
  const nudge = useCallback(() => setPulse((old) => old + 1), []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const tune = useCallback((_: Group) => ready?.canvas.flush(), [ready, pulse]);
  useEffect(() => {
    canvas?.recolor(hexes);
    nudge();
  }, [canvas, hexes, nudge]);
  useEffect(() => {
    canvas?.slice(tool === "band" ? [low, high] : null);
    canvas?.light([]);
    canvas?.aim(null);
    nudge();
  }, [canvas, tool, low, high, nudge]);

  const stroke = useRef(new Map<number, Cell>());
  const put = (faces: ArrayLike<number>, next: (cell: Cell, face: number) => Cell) => {
    const changed: number[] = [];
    for (let i = 0; i < faces.length; i++) {
      const face = faces[i];
      const old = sheet!.cells[face];
      const cell = next(old, face);
      if (cell === old) continue;
      if (!stroke.current.has(face)) stroke.current.set(face, old);
      sheet!.cells[face] = cell;
      changed.push(face);
    }
    if (changed.length) canvas!.refresh(changed);
    nudge();
  };
  const shape = (faces: ArrayLike<number>, form: Shape, least: number) => put(faces, (cell, face) => dab(cell, ...canvas!.corners(face), form, tint, least));
  const settle = () => {
    if (!stroke.current.size || !sheet) return;
    sheet.undo.push([...stroke.current]);
    if (sheet.undo.length > MEMORY) sheet.undo.shift();
    sheet.redo = [];
    stroke.current = new Map();
    setVersion((old) => old + 1);
  };
  const step = (from: "undo" | "redo") => {
    const last = sheet?.[from].pop();
    if (!last || !canvas) return;
    sheet![from === "undo" ? "redo" : "undo"].push(last.map(([face]) => [face, sheet!.cells[face]]));
    for (const [face, cell] of last) sheet!.cells[face] = cell;
    canvas.refresh(last.map(([face]) => face));
    nudge();
    setVersion((old) => old + 1);
  };

  const every = useMemo(() => (shown ? Uint32Array.from({ length: shown.solid.faces.length / 3 }, (_, i) => i) : new Uint32Array()), [shown]);
  const seen = useRef(-1);
  useEffect(() => void (seen.current = -1), [areas]);
  const areaAt = (face: number) => {
    const own = areas!.area[face];
    return areas!.faces.subarray(areas!.from[own], areas!.from[own + 1]);
  };
  const daub = (hit: Parameters<Hand["press"]>[0]) => {
    const spot = canvas!.spotOf(hit);
    canvas!.aim(spot, radius);
    const { out } = live!;
    const own = hit.faceIndex! * 3;
    // Parede fina: o pincel não atravessa para o lado de trás.
    const facing = (face: number) => out[face * 3] * out[own] + out[face * 3 + 1] * out[own + 1] + out[face * 3 + 2] * out[own + 2] > -0.35;
    const reach = spot.map((value) => [value - radius, value + radius]);
    shape(
      inBox(
        canvas!.finder,
        reach.map(([from]) => from),
        reach.map(([, to]) => to),
      ).filter(facing),
      ball(spot, radius),
      Math.min(0.8, Math.max(0.25, radius / 10)),
    );
  };
  const hand: Hand | undefined = !canvas || !sheet ? undefined : {
    press(hit) {
      if (tool === "brush") {
        daub(hit);
        return true;
      }
      if (tool === "area") press.current = areas!.area[hit.faceIndex!];
      return false;
    },
    glide(hit, pressed) {
      if (tool === "brush") {
        if (pressed && hit) return daub(hit);
        canvas.aim(hit && canvas.spotOf(hit), radius);
        return nudge();
      }
      if (tool !== "area") return;
      const own = hit ? areas!.area[hit.faceIndex!] : -1;
      if (own === seen.current) return;
      seen.current = own;
      canvas.light(hit ? areaAt(hit.faceIndex!) : []);
      nudge();
    },
    lift: settle,
  };
  const press = useRef(-1);

  const latestStep = useRef(step);
  latestStep.current = step;
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && event.target.matches("input:not([type=range], [type=color]), select, textarea")) return;
      const held = event.ctrlKey || event.metaKey;
      const letter = event.key.toLowerCase();
      if (held && (letter === "z" || letter === "y")) {
        event.preventDefault();
        latestStep.current(letter === "y" || event.shiftKey ? "redo" : "undo");
      } else if (!held && /^[1-9]$/.test(event.key) && +event.key <= latest.current.length) setTint(+event.key - 1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const shares = useMemo(() => (canvas && sheet ? sharesOf(canvas, sheet.cells, hexes.length) : null), [canvas, version, hexes.length]);
  const used = shares?.filter((share) => share > 0).length ?? 0;

  const [saving, setSaving] = useState(false);
  async function write(): Promise<Blob | null> {
    if (!sheet) return null;
    setSaving(true);
    try {
      const counts = hexes.map(() => 0);
      for (const cell of sheet.cells) if (typeof cell === "number") counts[cell]++;
      const base = counts.indexOf(Math.max(...counts));
      const marks = new Map<number, string>();
      const tints = new Set<number>();
      sheet.cells.forEach((cell, face) => {
        tintsIn(cell, tints);
        if (cell !== base) marks.set(face, writeMarks(cell));
      });
      const { bytes, fits } = await desk.ask("paintWrite", { title, pose, colors: hexes, base, tints: [...tints], marks, bed, material });
      if (!fits) showToast("A peça é maior que a mesa. Dá para diminuir aqui ou cortar em Cortar peça grande.", "error");
      return new Blob([bytes as BlobPart], { type: "model/3mf" });
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Não consegui gerar o arquivo.", "error");
      return null;
    } finally {
      setSaving(false);
    }
  }
  async function save() {
    const blob = await write();
    if (blob) downloadBlob(blob, fileNameFor(`${title} pintada`));
  }
  async function split() {
    const blob = await write();
    if (blob) navigate("/oficina/separar-cores", { state: { file: new File([blob], `${title}.3mf`) } });
  }

  return (
    <div className="tool-two">
      <div className="tool-form">
        <Part title="A peça">
          <MeshSwap mesh={mesh} />
          <MeshList mesh={mesh} />
          <PoseFields mesh={mesh} />
        </Part>
        <Part title="Cor">
          <div className="wb-inks" role="radiogroup" aria-label="Cor da tinta">
            {hexes.map((hex, index) => (
              <button key={index} type="button" role="radio" aria-checked={tint === index} aria-label={`Cor ${index + 1}, ${hex}`} onClick={() => setTint(index)}>
                <i style={{ background: hex }} />
                <small>{shares && shares[index] > 0 ? `${plain(Math.max(1, shares[index] * 100))}%` : "–"}</small>
              </button>
            ))}
            {hexes.length < 16 && (
              <button
                type="button"
                className="wb-ink-more"
                aria-label="Mais uma cor"
                onClick={() => {
                  setHexes([...hexes, MORE.find((hex) => !hexes.includes(hex)) ?? "#9AA0AC"]);
                  setTint(hexes.length);
                }}
              >
                <i>+</i>
                <small>Nova</small>
              </button>
            )}
          </div>
          <label className="wb-color">
            <input type="color" value={hexes[tint]} onChange={(event) => setHexes(hexes.map((hex, index) => (index === tint ? event.target.value.toUpperCase() : hex)))} />
            <span>Trocar a cor escolhida</span>
          </label>
        </Part>
        <Part title="Pintar com">
          <Choice value={tool} options={TOOLS} onChange={setTool} />
          <p className="st-muted">{HOW[tool]}</p>
          {tool === "area" && <MmSlider label="Ângulo da quina" unit="°" hint="180° pinta tudo que está ligado." value={angle} range={[1, 180, 1]} onChange={setAngle} />}
          {tool === "brush" && <MmSlider label="Raio do pincel" value={radius} range={[0.5, 30, 0.5]} onChange={setRadius} />}
          {tool === "band" && (
            <>
              <MmSlider label="De" value={Math.round(span[0] * height * 10) / 10} range={[0, Math.ceil(height * 10) / 10, 0.1]} onChange={(value) => setSpan([value / height, span[1]])} />
              <MmSlider label="Até" value={Math.round(span[1] * height * 10) / 10} range={[0, Math.ceil(height * 10) / 10, 0.1]} onChange={(value) => setSpan([span[0], value / height])} />
              <button
                type="button"
                className="key-line"
                disabled={!canvas}
                onClick={() => {
                  shape(every, band(low - 0.001, high + 0.001), 0.4);
                  settle();
                }}
              >
                Pintar a faixa
              </button>
            </>
          )}
        </Part>
        <Part title="Para imprimir">
          <Choice label="Mesa" value={bed} options={BEDS} onChange={setBed} />
        </Part>
        <MaterialSelect value={material} onChange={setMaterial} />
        <button type="button" className="key" disabled={!canvas || saving} onClick={() => void save()}>
          {saving ? "Gerando…" : "Baixar .3mf pintado"}
        </button>
        <button type="button" className="key-line" disabled={!canvas || saving || used < 2} onClick={() => void split()}>
          Separar por cor
        </button>
      </div>
      <div className="wb-result">
        <Stage3D
          make={shown ? make : null}
          view={`${file!.name}|${file!.lastModified}|${pose.item}|${pose.turns.join("")}`}
          label={`Prévia 3D de ${title} para pintar`}
          elevation={0.24}
          azimuth={0.62}
          tune={tune}
          hand={hand}
          onPick={
            tool === "area" && canvas
              ? (hit) => {
                  if (!hit || areas!.area[hit.faceIndex!] !== press.current) return;
                  put(areaAt(hit.faceIndex!), () => tint);
                  settle();
                }
              : undefined
          }
          busy={canvas ? null : "Preparando a peça…"}
        >
          {canvas && sheet && (
            <div className="wb-stage-low wb-steps">
              <button type="button" className="st-mini" disabled={!sheet.undo.length} onClick={() => step("undo")}>
                Desfazer
              </button>
              <button type="button" className="st-mini" disabled={!sheet.redo.length} onClick={() => step("redo")}>
                Refazer
              </button>
              <button
                type="button"
                className="st-mini"
                onClick={() => {
                  put(every, () => tint);
                  settle();
                }}
              >
                Pintar tudo
              </button>
            </div>
          )}
        </Stage3D>
        <Figures
          busy={!canvas}
          lines={[
            { label: "Cores na peça", value: canvas ? plain(used) : "…", note: used > 1 ? "Imprime com AMS ou separada por cor" : "Pinte uma área para começar" },
            { label: "Tamanho", value: size ? mm(size) : "…" },
          ]}
        />
      </div>
    </div>
  );
}

export default function ToolPaintPage() {
  const mesh = useMeshFile();
  return (
    <ToolFrame title="Pintar peça" lead="Dê cor a um STL direto no navegador e baixe o .3mf que o Bambu Studio já abre pintado.">
      {mesh.opened ? <Painting key={`${mesh.file!.name}|${mesh.file!.lastModified}`} mesh={mesh} /> : <MeshDrop mesh={mesh} art="pintar" title="Solte a peça aqui ou clique para escolher" />}
    </ToolFrame>
  );
}
