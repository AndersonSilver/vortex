/** A malha da pessoa fica aqui, fora da tela: arquivo grande não trava a página. */
import type { ManifoldToplevel } from "manifold-3d/manifold";
import kitUrl from "manifold-3d/manifold.wasm?url";
import { forgetSplit, split, splitBill, wholeBill, writeSplit } from "./color-split";
import { cutMesh, pinSheet, type CutResult } from "./mesh-cut";
import { MeshProblem, readMesh, rest, extent, type Loaded, type Marks, type Paint, type Solid } from "./mesh-file";
import { measureMesh, turnSolid } from "./mesh-measure";
import { closed, coat } from "./mesh-coat";
import { level, turned, wallsOf, type Figure } from "./mesh-stand";
import { readSkin } from "./mesh-glb";
import { cellsOf, marksOf as inkMarks, openInk, packInk, type Ink } from "./mesh-ink";
import { divide, mouthsOf, normalsOf, pull, undivided, viewOf, type Division } from "./mesh-parts";
import { loadOf, plateCost, type Load, type PlateCost, type Seat } from "./mesh-print";
import { ONE_COLOR, writeSheets, type Sheet } from "./mesh-write";
import type { Bench, MeshTask, MeshTasks, Pose, Shown, Wish } from "./mesh-desk";
import { swatchOf, tonesOf, type Step, type Swatch } from "./mesh-tones";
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
/** A pintura que vale para a peça gerada, parte por parte. */
let ink: { hexes: string[]; cells: Cell[][]; division: Division } | null = null;
let swatch: Swatch | null = null;
let mouths: number | null = null;
/** O que cada peça já pediu da impressora, com o ajuste em que foi medida. */
let loads = new Map<string, Load>();

const keyOf = ({ item, turns, scale, way }: Pose) => `${item}|${turns.join("")}|${scale}|${way?.join() ?? ""}`;
function poseOf(pose: Pose): { solid: Solid; paint: Paint | null } {
  const { item, turns, scale, way } = pose;
  const key = keyOf(pose);
  if (posed?.key !== key) {
    const place = (from: Solid): Solid => {
      const square = turns.reduce(turnSolid, from);
      const free = way ? turned(square, way) : square;
      return rest(scale === 1 ? free : { points: free.points.map((value) => value * scale), faces: free.faces });
    };
    const { solid, paint } = file.items[item];
    const moved = turns.length > 0 || scale !== 1 || !!way;
    posed = { key, solid: moved ? place(solid) : solid, paint: paint && (moved ? { points: place({ points: paint.points, faces: new Uint32Array() }).points, runs: paint.runs } : paint) };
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
const divisionFor = (divided: boolean) => (divided ? divisionOf(0) : undivided(file.items[0].solid));
const holdInk = ({ hexes, marks }: Ink, own: Division) => void (ink = { hexes, cells: marks.map(cellsOf), division: own });
const NOTHING_LEFT = "A base plana tirou a peça inteira. Corte menos.";
/** As partes na posição de imprimir, já sem o que a base plana tirou. */
function figuresOf(pose: Pose, own: Division, cells: Cell[][] | null): Figure[] {
  const { solid } = poseOf(pose);
  return Array.from({ length: own.count }, (_, part): Figure => ({ part, solid: pull(solid, own, part), cells: cells && cells[part] })).flatMap((figure) => {
    const left = pose.flat ? level(figure, pose.flat, figure.cells ? mainTint(figure.cells) : 0) : figure;
    return left ?? [];
  });
}
/** A peça montada, com todas as partes numa malha só. */
function whole(solids: Solid[]): Solid {
  if (solids.length === 1) return solids[0];
  const points = new Float32Array(solids.reduce((sum, solid) => sum + solid.points.length, 0));
  const faces = new Uint32Array(solids.reduce((sum, solid) => sum + solid.faces.length, 0));
  let [spot, row] = [0, 0];
  for (const solid of solids) {
    points.set(solid.points, spot * 3);
    faces.set(solid.faces.map((at) => at + spot), row);
    spot += solid.points.length / 3;
    row += solid.faces.length;
  }
  return { points, faces };
}
const lower = ({ points, faces }: Solid, by: number): Solid => ({ points: points.map((value, i) => (i % 3 === 2 ? value - by : value)), faces });
const plain = ({ solid }: Figure, tint: number) => new Array<Cell>(solid.faces.length / 3).fill(tint);
/** O que a impressora encontra: gasto, apoio e sobra no ar. `cellsIn` diz a cor de cada triângulo de uma parte. */
function benchOf(pose: Pose, own: Division, loose: boolean, { filaments, recipe }: Wish, cells: Cell[][] | null, cellsIn: (figure: Figure) => Cell[]): Bench {
  const asked = recipeOf(filaments, file.recipe, file.items[0].own, recipe);
  const figures = figuresOf(pose, own, cells);
  if (!figures.length) throw new MeshProblem(NOTHING_LEFT);
  const floor = Math.min(...figures.map(({ solid }) => extent(solid.points).min[2]));
  const inked = figures.map((figure) => ({ solid: loose ? rest(figure.solid) : lower(figure.solid, floor), cells: cellsIn(figure) }));
  const trays = new Map<string, Seat[]>();
  for (const ones of loose ? inked.map((one) => [one]) : [inked]) {
    const all = ones.length > 1 ? ones.flatMap(({ cells: some }) => some) : ones[0].cells;
    const tints = tintsOf(all);
    const paint = tints.length > 1 ? joined(ones.map(({ solid, cells: some }) => paintOf(solid, some))) : null;
    const seat = { load: loadOf(whole(ones.map(({ solid }) => solid)), paint, mainTint(all), asked, filaments.length), count: 1, recipe: asked };
    // Solta, cada conjunto de cores tem a sua placa: ninguém troca de filamento no meio.
    const key = tints.sort().join();
    trays.set(key, [...(trays.get(key) ?? []), seat]);
  }
  const costs = [...trays.values()].map((seats) => plateCost(seats, asked, filaments));
  const marks = [...trays.values()].flat().map(({ load }) => load);
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
  mouths ??= sum(Array.from({ length: own.count }, (_, part) => mouthsOf(pull(file.items[0].solid, own, part))));
  return {
    grams: sum(costs.map(({ grams }) => grams)),
    hours: sum(costs.map(({ hours }) => hours)),
    changes: sum(costs.map(({ changes }) => changes)),
    overhang: sum(marks.map(({ overhang }) => overhang)) / 100,
    mouths,
    lean: Math.max(...marks.map(({ height, contact }) => height / Math.sqrt(Math.max(contact, 1e-3)))),
    lost: own.count - figures.length,
  };
}
/** As pinturas das partes numa só. */
function joined(paints: Paint[]): Paint {
  const points = new Float32Array(paints.reduce((sum, paint) => sum + paint.points.length, 0));
  const runs: Paint["runs"] = [];
  let at = 0;
  paints.forEach((paint, shell) => {
    points.set(paint.points, at);
    for (const run of paint.runs) runs.push({ ...run, shell, from: run.from + at / 9 });
    at += paint.points.length;
  });
  return { points, runs };
}

let kit: Promise<ManifoldToplevel> | null = null;
/** O cortador de sólidos pesa: só baixa quando alguém separa cores. */
const kitOf = () =>
  (kit ??= import("manifold-3d").then(async ({ default: load }) => {
    const made = await load({ locateFile: () => kitUrl });
    made.setup();
    return made;
  }));

const DO: { [Kind in keyof MeshTasks]: (input: MeshTasks[Kind]["in"], tell: (step: Step) => void) => MeshTasks[Kind]["out"] | Promise<MeshTasks[Kind]["out"]> } = {
  open({ name, bytes }) {
    file = readMesh(name, new Uint8Array(bytes));
    posed = cut = division = ink = swatch = mouths = null;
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
  partsMeasure: ({ pose, divided, tints, loose, ...wish }) => benchOf(pose, divisionFor(divided), loose, wish, null, (figure) => plain(figure, tints[figure.part])),
  partsWrite({ title, pose, divided, colors, tints, loose, bed, material, process }) {
    const own = divisionFor(divided);
    const nameOf = (part: number) => (own.count > 1 ? `${title}, parte ${part + 1}` : title);
    const bodies = figuresOf(pose, own, null).map(({ part, solid }) => ({ name: nameOf(part), solid: closed(solid), tint: tints[part] }));
    if (!bodies.length) throw new MeshProblem(NOTHING_LEFT);
    const sheets: Sheet[] = loose ? bodies.map((body) => ({ name: body.name, tray: String(body.tint), bodies: [body] })) : [{ name: title, bodies }];
    return writeSheets(title, sheets, colors, bed, material, process);
  },
  easel({ divided }) {
    const own = divisionFor(divided);
    return Array.from({ length: own.count }, (_, part) => {
      const solid = pull(file.items[0].solid, own, part);
      return { solid, normals: normalsOf(solid), finder: finderOf(solid) };
    });
  },
  inkOpen({ bytes, divided }) {
    const own = divisionFor(divided);
    const opened = openInk(file.items[0].solid, own, bytes);
    holdInk(opened, own);
    return opened;
  },
  inkKeep({ ink: given, divided }) {
    const own = divisionFor(divided);
    holdInk(given, own);
    return packInk(file.items[0].solid, own, given);
  },
  inkMeasure: ({ pose, loose, ...wish }) => benchOf(pose, ink!.division, loose, wish, ink!.cells, ({ cells }) => cells!),
  async inkWrite({ title, pose, loose, bed, material, process }) {
    const own = await kitOf();
    const parts = figuresOf(pose, ink!.division, ink!.cells).map(({ part, solid, cells }) => ({ part, solid, cells: cells!, tints: tintsOf(cells!) }));
    if (!parts.length) throw new MeshProblem(NOTHING_LEFT);
    const used = [...new Set(parts.flatMap(({ tints }) => tints))].sort((a, b) => a - b);
    const slot = (tint: number) => used.indexOf(tint);
    let fused = 0;
    const made = parts.map(({ part, solid, cells, tints }): Sheet => {
      const name = ink!.division.count > 1 ? `${title}, parte ${part + 1}` : title;
      const tray = [...tints].sort().join();
      const place = loose ? rest(solid) : solid;
      try {
        return { name, tray, bodies: coat(own, place, cells).map(({ tint, solid: body }, i) => ({ name: tints.length > 1 ? `${name}, cor ${i + 1}` : name, solid: body, tint: slot(tint) })) };
      } catch (error) {
        if (!(error instanceof MeshProblem)) throw error;
        // A malha não vira sólido nem com as bocas fechadas: vai inteira, com a cor marcada em cada triângulo.
        fused++;
        const base = mainTint(cells);
        const text = (cell: Cell): string => writeMarks(typeof cell === "number" ? slot(cell) : { code: cell.code, kids: cell.kids.map(slotted) });
        const slotted = (cell: Cell): Cell => (typeof cell === "number" ? slot(cell) : { code: cell.code, kids: cell.kids.map(slotted) });
        return { name, tray, bodies: [{ name, solid: place, tint: slot(base), tints: tints.map(slot), marks: new Map(cells.flatMap((cell, face) => (cell === base ? [] : [[face, text(cell)] as [number, string]]))) }] };
      }
    });
    const sheets = loose ? made : [{ name: title, bodies: made.flatMap(({ bodies }) => bodies) }];
    return { ...writeSheets(title, sheets, used.map((tint) => ink!.hexes[tint]), bed, material, process), fused };
  },
  stance: ({ ways }) => ways.map((way) => extent(turned(file.items[0].solid, way).points)),
  walls({ divided }) {
    const own = divisionFor(divided);
    return wallsOf(
      Array.from({ length: own.count }, (_, part) => {
        const solid = pull(file.items[0].solid, own, part);
        return { solid, finder: finderOf(solid) };
      }),
    );
  },
  async tones({ bytes, pick }, tell) {
    if (!swatch) {
      const skin = bytes && (await readSkin(new Uint8Array(bytes)));
      if (!skin) throw new MeshProblem("Não achei a textura desta peça.");
      swatch = swatchOf(file.items[0].solid, skin, tell);
    }
    const { hexes, cells, kinds, keep } = tonesOf(swatch, pick);
    return { hexes, kinds, keep, bases: [0], marks: [inkMarks(cells)] };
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
    const result = await (DO[kind] as (given: unknown, tell: (step: Step) => void) => unknown)(input, (step) => self.postMessage({ id, step }));
    self.postMessage({ id, result }, { transfer: buffersIn(result) });
  } catch (error) {
    self.postMessage({ id, failed: error instanceof MeshProblem ? error.message : "Não consegui trabalhar com essa malha. Ela pode ser grande demais para este aparelho." });
  }
};
