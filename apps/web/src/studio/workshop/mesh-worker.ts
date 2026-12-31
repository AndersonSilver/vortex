/** A malha da pessoa fica aqui, fora da tela: arquivo grande não trava a página. */
import { cutMesh, pinSheet, type CutResult } from "./mesh-cut";
import { MeshProblem, readMesh, rest, extent, type LoadedItem, type Solid } from "./mesh-file";
import { measureMesh, turnSolid } from "./mesh-measure";
import { writeSolids } from "./mesh-write";
import type { MeshTask, MeshTasks, Pose } from "./mesh-desk";

let items: LoadedItem[] = [];
let posed: { key: string; solid: Solid } | null = null;
let cut: { result: CutResult; pins: Solid | null } | null = null;

function solidOf({ item, turns, scale }: Pose): Solid {
  const key = `${item}|${turns.join("")}|${scale}`;
  if (posed?.key !== key) {
    let solid = turns.reduce(turnSolid, items[item].solid);
    if (scale !== 1) solid = { points: solid.points.map((value) => value * scale), faces: solid.faces };
    posed = { key, solid: rest(solid) };
  }
  return posed.solid;
}
const copy = ({ points, faces }: Solid): Solid => ({ points: points.slice(), faces: faces.slice() });

const DO: { [Kind in keyof MeshTasks]: (input: MeshTasks[Kind]["in"]) => MeshTasks[Kind]["out"] } = {
  open({ name, bytes }) {
    const loaded = readMesh(name, new Uint8Array(bytes));
    items = loaded.items;
    posed = cut = null;
    return { sliced: loaded.sliced, items: items.map((item) => ({ name: item.name, count: item.count, triangles: item.solid.faces.length / 3, size: extent(item.solid.points).max.map((value, k) => (k < 2 ? value * 2 : value)) as [number, number, number] })) };
  },
  view: (pose) => copy(solidOf(pose)),
  measure: ({ pose, material, infill }) => measureMesh(solidOf(pose), material, infill),
  cut({ pose, cuts, rule }) {
    const result = cutMesh(solidOf(pose), cuts, rule);
    cut = { result, pins: rule && result.pins ? pinSheet(result.pins, rule) : null };
    return { ...result, parts: result.parts.map(({ solid, place }) => ({ solid: copy(solid), place })) };
  },
  write({ title, bed, material }) {
    if (!cut) throw new MeshProblem("Corte a peça antes de baixar.");
    const { parts } = cut.result;
    const solids = parts.map(({ solid }, i) => ({ name: `${title} ${i + 1} de ${parts.length}`, solid }));
    return writeSolids(title, cut.pins ? [...solids, { name: "Pinos", solid: cut.pins }] : solids, bed, material);
  },
};

const buffersIn = (value: unknown): ArrayBuffer[] => {
  if (ArrayBuffer.isView(value)) return [value.buffer as ArrayBuffer];
  return typeof value === "object" && value !== null ? Object.values(value).flatMap(buffersIn) : [];
};

self.onmessage = ({ data: { id, kind, input } }: MessageEvent<MeshTask>) => {
  try {
    const result = (DO[kind] as (given: unknown) => unknown)(input);
    self.postMessage({ id, result }, { transfer: buffersIn(result) });
  } catch (error) {
    self.postMessage({ id, failed: error instanceof MeshProblem ? error.message : "Não consegui trabalhar com essa malha. Ela pode ser grande demais para este aparelho." });
  }
};
