/** Leva a pintura da peça inteira para os pedaços depois do corte. */
import type { Paint, Run, Solid } from "./mesh-file";
import { castNear, facesOut, finderOf, type Finder } from "./paint-find";
import { eachLeaf, parts, tintsIn, type Cell, type Point } from "./paint-tree";

const corner = ({ points, faces }: Solid, side: number): Point => {
  const at = faces[side] * 3;
  return [points[at], points[at + 1], points[at + 2]];
};
const cornersOf = (solid: Solid, face: number): [Point, Point, Point] => [corner(solid, face * 3), corner(solid, face * 3 + 1), corner(solid, face * 3 + 2)];

/** O ponto está no triângulo? Devolve quanto ele sobra para dentro do lado mais apertado; negativo é fora. */
function within(p: Point, a: Point, b: Point, c: Point): number {
  const less = (u: Point, v: Point): Point => [u[0] - v[0], u[1] - v[1], u[2] - v[2]];
  const dot = (u: Point, v: Point) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const [u, v, w] = [less(b, a), less(c, a), less(p, a)];
  const [uu, uv, vv, wu, wv] = [dot(u, u), dot(u, v), dot(v, v), dot(w, u), dot(w, v)];
  const whole = uu * vv - uv * uv || 1e-12;
  const [s, t] = [(wu * vv - wv * uv) / whole, (wv * uu - wu * uv) / whole];
  return Math.min(s, t, 1 - s - t);
}
/** A cor da peça original neste ponto do triângulo. */
export function tintAt(cell: Cell, a: Point, b: Point, c: Point, p: Point): number {
  if (typeof cell === "number") return cell;
  const kids = parts(cell.code, a, b, c);
  let best = 0;
  let deep = -Infinity;
  kids.forEach((corners, i) => {
    const own = within(p, ...corners);
    if (own > deep) [best, deep] = [i, own];
  });
  return tintAt(cell.kids[best], ...kids[best], p);
}
/** Pinta um triângulo ponto a ponto, em pedaços de até `least` mm. */
export function repaint(a: Point, b: Point, c: Point, tint: (p: Point) => number, least = 0.4, depth = 0): Cell {
  const far = (u: Point, v: Point) => (u[0] - v[0]) ** 2 + (u[1] - v[1]) ** 2 + (u[2] - v[2]) ** 2;
  const sides = [far(b, c), far(c, a), far(a, b)];
  const longest = Math.max(...sides);
  if (longest < least * least || depth > 14) return tint([(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3]);
  const code = (sides.indexOf(longest) << 2) | 1;
  const kids = parts(code, a, b, c).map((corners) => repaint(...corners, tint, least, depth + 1));
  return typeof kids[0] === "number" && kids[0] === kids[1] ? kids[0] : { code, kids };
}

/** O que se repete a cada corte da mesma peça. */
let known: { of: Solid; finder: Finder; out: Float32Array; whole: Map<string, number> } | null = null;
const keyOf = (corners: Point[]) => corners.flat().join();

/** A cor mais usada: é a do miolo que o corte deixa à mostra. */
export function mainTint(cells: Cell[]): number {
  const counts: number[] = [];
  for (const cell of cells) if (typeof cell === "number") counts[cell] = (counts[cell] ?? 0) + 1;
  let best = 0;
  counts.forEach((count, tint) => {
    if (count > (counts[best] ?? 0)) best = tint;
  });
  return best;
}

export function paintCut(solid: Solid, cells: Cell[], pieces: Solid[]): Cell[][] {
  const core = mainTint(cells);
  if (cells.every((cell) => cell === core)) return pieces.map(({ faces }) => new Array<Cell>(faces.length / 3).fill(core));
  if (known?.of !== solid) known = { of: solid, finder: finderOf(solid), out: facesOut(solid), whole: new Map(cells.map((_, face) => [keyOf(cornersOf(solid, face)), face])) };
  const { finder, out, whole } = known;
  return pieces.map((piece) => {
    const facing = facesOut(piece);
    return Array.from({ length: piece.faces.length / 3 }, (_, face): Cell => {
      const own = cornersOf(piece, face);
      // Quem o corte não tocou continua igual, com a pintura inteira.
      const same = whole.get(keyOf(own));
      if (same !== undefined) return cells[same];
      const middle = [0, 1, 2].map((k) => (own[0][k] + own[1][k] + own[2][k]) / 3) as Point;
      const from = castNear(solid, finder, middle, 0.02, (other) => facing[face * 3] * out[other * 3] + facing[face * 3 + 1] * out[other * 3 + 1] + facing[face * 3 + 2] * out[other * 3 + 2] > 0.98);
      if (from < 0) return core;
      const cell = cells[from];
      return typeof cell === "number" ? cell : repaint(...own, (p) => tintAt(cell, ...cornersOf(solid, from), p));
    });
  });
}

/** A malha pintada do jeito que a tela desenha: triângulos soltos, juntos por cor. */
export function paintOf(solid: Solid, cells: Cell[]): Paint {
  const groups = new Map<number, number[]>();
  cells.forEach((cell, face) =>
    eachLeaf(cell, ...cornersOf(solid, face), (tint, ...corners) => {
      let group = groups.get(tint);
      if (!group) groups.set(tint, (group = []));
      for (const [x, y, z] of corners) group.push(x, y, z);
    }),
  );
  const points = new Float32Array([...groups.values()].reduce((sum, group) => sum + group.length, 0));
  const runs: Run[] = [];
  let at = 0;
  for (const [tint, group] of groups) {
    points.set(group, at);
    runs.push({ shell: 0, tint, from: at / 9, count: group.length / 9 });
    at += group.length;
  }
  return { points, runs };
}
export const tintsOf = (cells: Cell[]): number[] => {
  const all = new Set<number>();
  for (const cell of cells) tintsIn(cell, all);
  return [...all];
};
