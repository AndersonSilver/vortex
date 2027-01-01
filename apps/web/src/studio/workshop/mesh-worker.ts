/** A malha da pessoa fica aqui, fora da tela: arquivo grande não trava a página. */
import type { ManifoldToplevel } from "manifold-3d/manifold";
import kitUrl from "manifold-3d/manifold.wasm?url";
import { forgetSplit, split, splitBill, wholeBill, writeSplit } from "./color-split";
import { cutMesh, pinSheet, type CutResult } from "./mesh-cut";
import { MeshProblem, readMesh, rest, extent, type Loaded, type Marks, type Paint, type Solid } from "./mesh-file";
import { measureMesh, turnSolid } from "./mesh-measure";
import { divide, paintParts, pull, viewOf, type Division } from "./mesh-parts";
import { loadOf, plateCost, type Load, type Seat } from "./mesh-print";
import { ONE_COLOR, writeSheets, type Sheet } from "./mesh-write";
import type { MeshTask, MeshTasks, Pose, Shown, Wish } from "./mesh-desk";
import { mainTint, paintCut, paintOf, tintsOf } from "./cut-colors";
import { finderOf } from "./paint-find";
import { writeMarks, type Cell } from "./paint-tree";
import { recipeOf } from "./recipe";

const EMPTY: Loaded = { items: [], sliced: null, filaments: [], recipe: null, plates: [] };
let file: Loaded = EMPTY;
let posed: { key: string; solid: Solid; paint: Paint | null } | null = null;
let cut: { result: CutResult; pins: Solid | null; cells: Cell[][] } | null = null;
/** As partes da peça do arquivo, quando ela já veio dividida. */
let division: Division | null = null;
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

/** A pintura do objeto, na ordem dos triângulos que ficaram na malha. */
function marksOf(item: number): Marks | null {
  const { solid: { kept }, marks } = file.items[item];
  if (!marks || !kept) return marks && { base: marks.base.slice(), cells: marks.cells };
  const seat = new Map([...kept].map((from, to) => [from, to]));
  return { base: Uint8Array.from(kept, (from) => marks.base[from]), cells: marks.cells.flatMap(([from, cell]): Marks["cells"] => (seat.has(from) ? [[seat.get(from)!, cell]] : [])) };
}

const divisionOf = (item: number) => (division ??= divide(file.items[item].solid, file.items[item].seams ?? []));
/** Cada parte assentada na mesa, para imprimir solta. */
const looseParts = (pose: Pose) => {
  const own = divisionOf(pose.item);
  const { solid } = poseOf(pose);
  return Array.from({ length: own.count }, (_, part) => rest(pull(solid, own, part)));
};

let kit: Promise<ManifoldToplevel> | null = null;
/** O cortador de sólidos pesa: só baixa quando alguém separa cores. */
const kitOf = () =>
  (kit ??= import("manifold-3d").then(async ({ default: load }) => {
    const made = await load({ locateFile: () => kitUrl });
    made.setup();
    return made;
  }));

const DO: { [Kind in keyof MeshTasks]: (input: MeshTasks[Kind]["in"]) => MeshTasks[Kind]["out"] | Promise<MeshTasks[Kind]["out"]> } = {
  open({ name, bytes }) {
    file = readMesh(name, new Uint8Array(bytes));
    posed = cut = division = null;
    forgetSplit();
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
    const { tint } = file.items[pose.item];
    const { solid } = poseOf(pose);
    let cells: Cell[][] = [];
    if (file.filaments.length) {
      const own = marksOf(pose.item);
      const whole: Cell[] = own ? Array.from(own.base) : new Array<Cell>(solid.faces.length / 3).fill(tint);
      for (const [face, cell] of own?.cells ?? []) whole[face] = cell;
      cells = paintCut(solid, whole, result.parts.map((part) => part.solid));
    }
    cut = { result, pins: rule && result.pins ? pinSheet(result.pins, rule) : null, cells };
    return { ...result, parts: result.parts.map((part) => ({ solid: copy(part.solid), place: part.place })), paints: cells.map((own, i) => paintOf(result.parts[i].solid, own)) };
  },
  async split({ pose, rule }) {
    const { solid, paint } = poseOf(pose);
    if (!paint) throw new MeshProblem("Esta peça tem uma cor só. Pinte antes de separar.");
    return split(await kitOf(), keyOf(pose), solid, paint, rule);
  },
  splitBill({ pose, rule, copies, bed, ...wish }) {
    const seat = seatAt(pose, wish, copies);
    return { before: wholeBill(plateCost([seat], seat.recipe, wish.filaments)), after: splitBill("", rule, copies, seat.recipe, wish.filaments, bed) };
  },
  splitWrite: ({ title, rule, copies, bed, material, pose, filaments, recipe }) => writeSplit(title, rule, copies, seatAt(pose, { filaments, recipe }, 1).recipe, filaments, bed, material),
  canvas(pose) {
    return { finder: finderOf(poseOf(pose).solid), marks: marksOf(pose.item) };
  },
  paintWrite: ({ title, pose, colors, base, tints, marks, bed, material, process }) => writeSheets(title, [{ name: title, bodies: [{ solid: poseOf(pose).solid, tint: base, marks, tints }] }], colors, bed, material, process),
  parts({ item }) {
    const own = divisionOf(item);
    return Array.from({ length: own.count }, (_, part) => viewOf(pull(file.items[item].solid, own, part)));
  },
  partsMeasure({ pose, tints, loose, filaments, recipe }) {
    const asked = recipeOf(filaments, file.recipe, file.items[pose.item].own, recipe);
    const seat = (solid: Solid, paint: Paint | null, tint: number): Seat => ({ load: loadOf(solid, paint, tint, asked, filaments.length), count: 1, recipe: asked });
    // Solta, cada cor tem a sua placa: ninguém troca de filamento no meio.
    const trays = loose
      ? [...new Set(tints)].map((tint) => looseParts(pose).filter((_, part) => tints[part] === tint).map((solid) => seat(solid, null, tint)))
      : [[seat(poseOf(pose).solid, paintParts(poseOf(pose).solid, divisionOf(pose.item), tints), tints[0])]];
    const costs = trays.map((seats) => plateCost(seats, asked, filaments));
    const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
    return { grams: sum(costs.map(({ grams }) => grams)), hours: sum(costs.map(({ hours }) => hours)), changes: sum(costs.map(({ changes }) => changes)), overhang: sum(trays.flat().map(({ load }) => load.overhang)) / 100 };
  },
  partsWrite({ title, pose, colors, tints, loose, bed, material, process }) {
    const own = divisionOf(pose.item);
    const sheets: Sheet[] = loose
      ? looseParts(pose).map((solid, part) => ({ name: `${title}, parte ${part + 1}`, tray: String(tints[part]), bodies: [{ solid, tint: tints[part] }] }))
      : [{ name: title, bodies: Array.from({ length: own.count }, (_, part) => ({ name: `${title}, parte ${part + 1}`, solid: pull(poseOf(pose).solid, own, part), tint: tints[part] })) }];
    return writeSheets(title, sheets, colors, bed, material, process);
  },
  write({ title, bed, material }) {
    if (!cut) throw new MeshProblem("Corte a peça antes de baixar.");
    const { result: { parts }, cells, pins } = cut;
    const sheets: Sheet[] = parts.map(({ solid }, i) => {
      const own = cells[i];
      const tint = own ? mainTint(own) : 0;
      const marks = own && new Map(own.flatMap((cell, face) => (cell === tint ? [] : [[face, writeMarks(cell)] as [number, string]])));
      return { name: `${title} ${i + 1} de ${parts.length}`, bodies: [{ solid, tint, marks, tints: own && tintsOf(own) }] };
    });
    if (pins) sheets.push({ name: "Pinos", bodies: [{ solid: pins, tint: cells.length ? mainTint(cells.flat()) : 0 }] });
    return writeSheets(title, sheets, cells.length ? file.filaments.map(({ hex }) => hex) : [ONE_COLOR], bed, material);
  },
};

const buffersIn = (value: unknown): ArrayBuffer[] => {
  if (ArrayBuffer.isView(value)) return [value.buffer as ArrayBuffer];
  return typeof value === "object" && value !== null ? Object.values(value).flatMap(buffersIn) : [];
};

self.onmessage = async ({ data: { id, kind, input } }: MessageEvent<MeshTask>) => {
  try {
    const result = await (DO[kind] as (given: unknown) => unknown)(input);
    self.postMessage({ id, result }, { transfer: buffersIn(result) });
  } catch (error) {
    self.postMessage({ id, failed: error instanceof MeshProblem ? error.message : "Não consegui trabalhar com essa malha. Ela pode ser grande demais para este aparelho." });
  }
};
