/**
 * Separa as cores da textura em até quatro: cada triângulo recebe a cor mais parecida, as manchas soltas somem e a
 * divisa entre duas cores é recortada onde a textura muda, e não na aresta do triângulo.
 */
import { extent, type Solid } from "./mesh-file";
import type { Skin } from "./mesh-glb";
import { neighbours } from "./paint-find";
import { repaint } from "./cut-colors";
import type { Cell, Point } from "./paint-tree";

/** A claridade pesa menos que o tom: sombra que o gerador pintou não vira outra cor. */
const LIGHTNESS = 0.6;
/** Duas cores mais próximas que isto são a mesma. */
const SAME = 0.075;
/** Cor que cobre menos que esta parte da peça não ganha um filamento. */
const LEAST_SHARE = 0.0015;
/** Quanto vale concordar com os vizinhos, perto da distância entre a cor do triângulo e a do filamento. */
const AGREE = 0.16;
const ROUNDS = 8;
/** Mancha com menos que esta parte da superfície fica com a cor em volta. */
const SPECK = 0.00025;

const curve = Float32Array.from({ length: 256 }, (_, i) => (i <= 10 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
/** Da tela para OKLab, com a claridade já no peso dela. */
function toned([red, green, blue]: ArrayLike<number> & Iterable<number>, into: Float32Array, at: number) {
  const [r, g, b] = [curve[Math.min(255, Math.round(red))], curve[Math.min(255, Math.round(green))], curve[Math.min(255, Math.round(blue))]];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  into[at] = (0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s) * LIGHTNESS;
  into[at + 1] = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  into[at + 2] = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
}
const gap = (a: ArrayLike<number>, at: number, b: ArrayLike<number>, to: number) => Math.hypot(a[at] - b[to], a[at + 1] - b[to + 1], a[at + 2] - b[to + 2]);

export interface Tones {
  /** As cores achadas, da que cobre mais para a que cobre menos. */
  hexes: string[];
  cells: Cell[];
}
/** O que não muda com o número de cores pedido. */
export interface Swatch {
  solid: Solid;
  skin: Skin;
  near: Int32Array;
  area: Float32Array;
  /** A cor média de cada triângulo, na tela e em OKLab. */
  seen: Float32Array;
  lab: Float32Array;
  /** Aresta mais longa de cada um, em mm. */
  long: Float32Array;
}

const SPOTS = [
  [1 / 3, 1 / 3, 1 / 3],
  [0.7, 0.15, 0.15],
  [0.15, 0.7, 0.15],
  [0.15, 0.15, 0.7],
];
const rowOf = ({ kept }: Solid, face: number) => (kept ? kept[face] : face);

export function swatchOf(solid: Solid, skin: Skin): Swatch {
  const { points, faces } = solid;
  const many = faces.length / 3;
  const [area, long, seen, lab] = [new Float32Array(many), new Float32Array(many), new Float32Array(many * 3), new Float32Array(many * 3)];
  const color = new Float32Array(3);
  for (let face = 0; face < many; face++) {
    const [a, b, c] = [faces[face * 3] * 3, faces[face * 3 + 1] * 3, faces[face * 3 + 2] * 3];
    const [ux, uy, uz, vx, vy, vz] = [points[b] - points[a], points[b + 1] - points[a + 1], points[b + 2] - points[a + 2], points[c] - points[a], points[c + 1] - points[a + 1], points[c + 2] - points[a + 2]];
    area[face] = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    long[face] = Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(ux - vx, uy - vy, uz - vz));
    for (const [u, v, w] of SPOTS) {
      skin(rowOf(solid, face), u, v, w, color);
      for (let k = 0; k < 3; k++) seen[face * 3 + k] += color[k] / SPOTS.length;
    }
    toned(seen.subarray(face * 3, face * 3 + 3), lab, face * 3);
  }
  return { solid, skin, near: neighbours(solid), area, long, seen, lab };
}

/** Os tons que melhor resumem a peça. Trabalha com as cores contadas em caixinhas: não depende de sorte nem do tamanho da malha. */
function palette({ lab, area }: Swatch, most: number): Float32Array {
  const bins = new Map<number, number[]>();
  const slot = (value: number) => Math.round(value * 48) + 64;
  for (let face = 0; face < area.length; face++) {
    const key = slot(lab[face * 3]) + 256 * (slot(lab[face * 3 + 1]) + 256 * slot(lab[face * 3 + 2]));
    let bin = bins.get(key);
    if (!bin) bins.set(key, (bin = [0, 0, 0, 0]));
    for (let k = 0; k < 3; k++) bin[k] += lab[face * 3 + k] * area[face];
    bin[3] += area[face];
  }
  const all = [...bins.values()].filter(([, , , size]) => size > 0).map(([l, a, b, size]) => [l / size, a / size, b / size, size]);
  const total = all.reduce((sum, [, , , size]) => sum + size, 0);
  const centers = [all.reduce((a, b) => (b[3] > a[3] ? b : a)).slice(0, 3)];
  const nearest = (bin: number[]) => centers.map((center) => gap(bin, 0, center, 0)).reduce((best, far, i) => (far < best[1] ? [i, far] : best), [0, Infinity]);
  while (centers.length < most) {
    // A próxima é a que está mais longe das que já há, contando também quanto ela aparece.
    const [next, pull] = all.reduce<[number[] | null, number]>((best, bin) => {
      const own = nearest(bin)[1] ** 2 * Math.sqrt(bin[3] / total);
      return own > best[1] ? [bin, own] : best;
    }, [null, 0]);
    if (!next || pull < 1e-6) break;
    centers.push(next.slice(0, 3));
    for (let round = 0; round < 16; round++) {
      const sums = centers.map(() => [0, 0, 0, 0]);
      for (const bin of all) {
        const sum = sums[nearest(bin)[0]];
        for (let k = 0; k < 3; k++) sum[k] += bin[k] * bin[3];
        sum[3] += bin[3];
      }
      sums.forEach((sum, i) => sum[3] > 0 && (centers[i] = [sum[0] / sum[3], sum[1] / sum[3], sum[2] / sum[3]]));
    }
  }
  const share = centers.map(() => 0);
  for (const bin of all) share[nearest(bin)[0]] += bin[3] / total;
  const order = share.map((_, i) => i).sort((a, b) => share[b] - share[a]);
  const good: number[][] = [];
  for (const i of order) if (!good.length || (share[i] >= LEAST_SHARE && good.every((other) => gap(other, 0, centers[i], 0) >= SAME))) good.push(centers[i]);
  return Float32Array.from(good.flat());
}

/** Passa cada mancha pequena para a cor que mais encosta nela. */
function settle(tints: Uint8Array, { near, area, long }: Swatch, least: number) {
  const seen = new Uint8Array(tints.length);
  for (let seed = 0; seed < tints.length; seed++) {
    if (seen[seed]) continue;
    const own = [seed];
    seen[seed] = 1;
    let size = 0;
    const around = new Map<number, number>();
    for (let at = 0; at < own.length; at++) {
      const face = own[at];
      size += area[face];
      for (let k = 0; k < 3; k++) {
        const next = near[face * 3 + k];
        if (next < 0) continue;
        if (tints[next] !== tints[seed]) around.set(tints[next], (around.get(tints[next]) ?? 0) + Math.min(long[face], long[next]));
        else if (!seen[next]) {
          seen[next] = 1;
          own.push(next);
        }
      }
    }
    if (size >= least || !around.size) continue;
    const [to] = [...around].reduce((a, b) => (b[1] > a[1] ? b : a));
    for (const face of own) tints[face] = to;
  }
}

export function tonesOf(swatch: Swatch, most: number): Tones {
  const { solid, skin, near, area, long, seen, lab } = swatch;
  const { points, faces } = solid;
  const many = area.length;
  const centers = palette(swatch, most);
  const count = centers.length / 3;
  const costs = new Float32Array(many * count);
  const tints = new Uint8Array(many);
  for (let face = 0; face < many; face++) {
    for (let tint = 0; tint < count; tint++) {
      costs[face * count + tint] = gap(lab, face * 3, centers, tint * 3);
      if (costs[face * count + tint] < costs[face * count + tints[face]]) tints[face] = tint;
    }
  }
  for (let round = 0; round < ROUNDS; round++) {
    let moved = 0;
    for (let face = 0; face < many; face++) {
      let [best, least] = [tints[face], Infinity];
      for (let tint = 0; tint < count; tint++) {
        let cost = costs[face * count + tint];
        for (let k = 0; k < 3; k++) {
          const next = near[face * 3 + k];
          if (next >= 0 && tints[next] !== tint) cost += AGREE / 3;
        }
        if (cost < least) [best, least] = [tint, cost];
      }
      if (best !== tints[face]) {
        tints[face] = best;
        moved++;
      }
    }
    if (!moved) break;
  }
  const surface = area.reduce((sum, value) => sum + value, 0);
  settle(tints, swatch, surface * SPECK);

  // A cor de cada filamento é a média do que ele cobre.
  const sums = Array.from({ length: count }, () => [0, 0, 0, 0]);
  for (let face = 0; face < many; face++) {
    const sum = sums[tints[face]];
    for (let k = 0; k < 3; k++) sum[k] += seen[face * 3 + k] * area[face];
    sum[3] += area[face];
  }
  const order = sums.map((_, i) => i).filter((i) => sums[i][3] > 0).sort((a, b) => sums[b][3] - sums[a][3]);
  const seat = sums.map((_, i) => order.indexOf(i));
  const hexes = order.map((i) => `#${sums[i].slice(0, 3).map((value) => Math.min(255, Math.round(value / sums[i][3])).toString(16).padStart(2, "0")).join("").toUpperCase()}`);

  const { min, max } = extent(points);
  const fine = Math.max(...max.map((value, k) => value - min[k])) / 250;
  const color = new Float32Array(3);
  const spot = new Float32Array(3);
  const cells: Cell[] = new Array(many);
  const corner = (side: number) => Array.from(points.subarray(faces[side] * 3, faces[side] * 3 + 3)) as Point;
  for (let face = 0; face < many; face++) {
    cells[face] = seat[tints[face]];
    if (long[face] <= fine * 1.5) continue;
    const beside = new Set([tints[face]]);
    for (let k = 0; k < 3; k++) if (near[face * 3 + k] >= 0) beside.add(tints[near[face * 3 + k]]);
    const row = rowOf(solid, face);
    // Triângulo grande pode ter um desenho inteiro dentro dele.
    if (long[face] > fine * 4) {
      for (let tint = 0; tint < count; tint++) {
        if (beside.has(tint)) continue;
        for (const [u, v, w] of SPOTS) {
          skin(row, u, v, w, color);
          toned(color, spot, 0);
          if (gap(spot, 0, centers, tint * 3) < SAME / 2) beside.add(tint);
        }
      }
    }
    if (beside.size < 2) continue;
    const [a, b, c] = [corner(face * 3), corner(face * 3 + 1), corner(face * 3 + 2)];
    const less = (p: Point, q: Point): Point => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
    const dot = (p: Point, q: Point) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
    const [e, f] = [less(b, a), less(c, a)];
    const [ee, ef, ff] = [dot(e, e), dot(e, f), dot(f, f)];
    const whole = ee * ff - ef * ef;
    if (whole <= 0) continue;
    cells[face] = repaint(a, b, c, (p) => {
      const g = less(p, a);
      const [ge, gf] = [dot(g, e), dot(g, f)];
      const [v, w] = [(ge * ff - gf * ef) / whole, (gf * ee - ge * ef) / whole];
      skin(row, 1 - v - w, v, w, color);
      toned(color, spot, 0);
      let [best, least] = [tints[face], Infinity];
      for (const tint of beside) {
        const far = gap(spot, 0, centers, tint * 3);
        if (far < least) [best, least] = [tint, far];
      }
      return seat[best];
    }, fine);
  }
  return { hexes, cells };
}
