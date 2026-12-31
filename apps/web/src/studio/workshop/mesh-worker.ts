/** A malha da pessoa fica aqui, fora da tela: arquivo grande não trava a página. */
import { cutMesh, pinSheet, type CutResult } from "./mesh-cut";
import { MeshProblem, readMesh, rest, extent, type Loaded, type Paint, type Solid } from "./mesh-file";
import { measureMesh, turnSolid } from "./mesh-measure";
import { loadOf, plateCost, type Load, type Seat } from "./mesh-print";
import { writeSolids } from "./mesh-write";
import type { MeshTask, MeshTasks, Pose, Shown, Wish } from "./mesh-desk";
import { recipeOf } from "./recipe";

const EMPTY: Loaded = { items: [], sliced: null, filaments: [], recipe: null, plates: [] };
let file: Loaded = EMPTY;
let posed: { key: string; solid: Solid; paint: Paint | null } | null = null;
let cut: { result: CutResult; pins: Solid | null } | null = null;
/** O que cada peça já pediu da impressora, com o ajuste em que foi medida. */
let loads = new Map<string, Load>();

const keyOf = ({ item, turns, scale }: Pose) => `${item}|${turns.join("")}|${scale}`;
function poseOf(pose: Pose): { solid: Solid; paint: Paint | null } {
  const { item, turns, scale } = pose;
  const key = keyOf(pose);
  if (posed?.key !== key) {
    const place = (from: Solid): Solid => {
      const turned = turns.reduce(turnSolid, from);
      return rest(scale === 1 ? turned : { points: turned.points.map((value) => value * scale), faces: turned.faces });
    };
    const { solid, paint } = file.items[item];
    posed = { key, solid: turns.length || scale !== 1 ? place(solid) : solid, paint: paint && (turns.length || scale !== 1 ? { points: place({ points: paint.points, faces: new Uint32Array() }).points, runs: paint.runs } : paint) };
  }
  return posed;
}
const copy = ({ points, faces }: Solid): Solid => ({ points: points.slice(), faces: faces.slice() });
/** Pintada, a malha lisa não vai para a tela: só a colorida. */
const shownOf = (pose: Pose): Shown => {
  const { solid, paint } = poseOf(pose);
  return { solid: copy(solid), paint: paint && { points: paint.points.slice(), runs: paint.runs }, tint: file.items[pose.item].tint };
};
function seatAt(pose: Pose, { filaments, recipe }: Wish, count: number): Seat {
  const own = file.items[pose.item].own;
  // O que a pessoa mexeu na tela vale mais que o ajuste do objeto.
  const asked = recipeOf(filaments, file.recipe, own, recipe);
  const key = [keyOf(pose), asked.layer, asked.walls, asked.tops, asked.bottoms, filaments.length].join();
  let load = loads.get(key);
  if (!load) {
    const { solid, paint } = poseOf(pose);
    load = loadOf(solid, paint, file.items[pose.item].tint, asked, filaments.length);
    if (loads.size > 60) loads = new Map();
    loads.set(key, load);
  }
  return { load, count, recipe: asked };
}

const DO: { [Kind in keyof MeshTasks]: (input: MeshTasks[Kind]["in"]) => MeshTasks[Kind]["out"] } = {
  open({ name, bytes }) {
    file = readMesh(name, new Uint8Array(bytes));
    posed = cut = null;
    loads = new Map();
    const items = file.items.map(({ name: title, count, solid, paint, tint, own }) => ({
      name: title,
      own,
      count,
      triangles: solid.faces.length / 3,
      size: extent(solid.points).max.map((value, k) => (k < 2 ? value * 2 : value)) as [number, number, number],
      tints: paint ? [...new Set(paint.runs.map((run) => run.tint))].sort((a, b) => a - b) : [tint],
    }));
    return { items, sliced: file.sliced, filaments: file.filaments, recipe: file.recipe, plates: file.plates };
  },
  view: shownOf,
  measure({ pose, ...wish }) {
    const seat = seatAt(pose, wish, 1);
    return { report: measureMesh(poseOf(pose).solid, seat.load), cost: plateCost([seat], seat.recipe, wish.filaments) };
  },
  layout: ({ plate }) => [...new Set(file.plates[plate].places.map(({ item }) => item))].map((item) => ({ item, shown: shownOf({ item, turns: [], scale: 1 }) })),
  plate: ({ items, scale, ...wish }) =>
    plateCost(
      items.map(({ item, count }) => seatAt({ item, turns: [], scale }, wish, count)),
      recipeOf(wish.filaments, file.recipe, wish.recipe),
      wish.filaments,
    ),
  cut({ pose, cuts, rule }) {
    const result = cutMesh(poseOf(pose).solid, cuts, rule);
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
