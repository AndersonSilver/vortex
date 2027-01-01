/** A pintura de uma peça gerada: como ela viaja entre a tela e o worker, e como fica guardada na conta. */
import { gunzipSync, gzipSync, strFromU8, strToU8 } from "three/examples/jsm/libs/fflate.module.js";
import { MeshProblem, type Marks, type Solid } from "./mesh-file";
import type { Division } from "./mesh-parts";
import { leafOf, readMarks, tintsIn, writeMarks, type Cell } from "./paint-tree";

export interface Ink {
  /** Os filamentos da peça. */
  hexes: string[];
  /** A cor de cada parte antes da tinta: é ela que a borracha traz de volta. */
  bases: number[];
  /** A cor de cada triângulo, parte por parte. */
  marks: Marks[];
}
/** O máximo que o Bambu Studio aceita num projeto. */
export const MOST_INKS = 16;
/** Quantos filamentos um AMS carrega. */
export const AMS_INKS = 4;
/** O que a impressora precisa para trocar de filamento sozinha. */
export const amsFor = (count: number) => (count > AMS_INKS ? `Precisa de ${Math.ceil(count / AMS_INKS)} AMS: cada um leva ${AMS_INKS} filamentos.` : "Precisa de AMS.");

export const marksOf = (cells: Cell[]): Marks => ({ base: Uint8Array.from(cells, leafOf), cells: cells.flatMap((cell, face): Marks["cells"] => (typeof cell === "number" ? [] : [[face, cell]])) });
export function cellsOf({ base, cells }: Marks): Cell[] {
  const out: Cell[] = Array.from(base);
  for (const [face, cell] of cells) out[face] = cell;
  return out;
}

interface Saved {
  v: 1;
  hexes: string[];
  bases: number[];
  /** Cor e quantidade, um par depois do outro, na ordem dos triângulos do arquivo. */
  runs: number[];
  /** Os triângulos de mais de uma cor, no texto do Bambu Studio. */
  marks: [number, string][];
}
/** O lugar no arquivo de cada triângulo da malha: não muda se o jeito de limpar a malha mudar. */
const rowOf = ({ kept }: Solid, face: number) => (kept ? kept[face] : face);

export function packInk(solid: Solid, { of }: Division, { hexes, bases, marks }: Ink): Uint8Array {
  const trees = marks.map(({ cells }) => new Map(cells));
  const next = marks.map(() => 0);
  const saved: Saved = { v: 1, hexes, bases, runs: [], marks: [] };
  const { runs } = saved;
  let row = 0;
  for (let face = 0; face < of.length; face++) {
    const part = of[face];
    const own = next[part]++;
    const tint = marks[part].base[own];
    const to = rowOf(solid, face) + 1;
    if (runs.length && runs[runs.length - 2] === tint) runs[runs.length - 1] += to - row;
    else runs.push(tint, to - row);
    row = to;
    const tree = trees[part].get(own);
    if (tree !== undefined) saved.marks.push([to - 1, writeMarks(tree)]);
  }
  return gzipSync(strToU8(JSON.stringify(saved)), { level: 6 });
}

const BROKEN = "Não consegui abrir a pintura guardada desta peça.";
export function openInk(solid: Solid, { of, count }: Division, bytes: Uint8Array): Ink {
  let saved: Saved;
  try {
    saved = JSON.parse(strFromU8(gunzipSync(bytes))) as Saved;
  } catch {
    throw new MeshProblem(BROKEN);
  }
  const { v, hexes, bases, runs, marks } = saved;
  const known = (tint: number) => Number.isInteger(tint) && tint >= 0 && tint < hexes.length;
  if (v !== 1 || !hexes?.length || hexes.length > MOST_INKS || !hexes.every((hex) => /^#[0-9A-F]{6}$/.test(hex)) || bases?.length !== count || !bases.every(known)) throw new MeshProblem(BROKEN);
  const trees = new Map(marks);
  const sizes = new Array<number>(count).fill(0);
  for (const part of of) sizes[part]++;
  const out = sizes.map((size): Marks => ({ base: new Uint8Array(size), cells: [] }));
  const next = sizes.map(() => 0);
  let [run, end] = [0, runs[1]];
  for (let face = 0; face < of.length; face++) {
    const row = rowOf(solid, face);
    while (row >= end && run + 2 < runs.length) end += runs[(run += 2) + 1];
    if (row >= end || !known(runs[run])) throw new MeshProblem(BROKEN);
    const own = next[of[face]]++;
    out[of[face]].base[own] = runs[run];
    const text = trees.get(row);
    if (text === undefined) continue;
    const cell = readMarks(text, (tint) => tint - 1);
    const used = new Set<number>();
    tintsIn(cell, used);
    if (![...used].every(known)) throw new MeshProblem(BROKEN);
    out[of[face]].cells.push([own, cell]);
  }
  return { hexes, bases, marks: out };
}
