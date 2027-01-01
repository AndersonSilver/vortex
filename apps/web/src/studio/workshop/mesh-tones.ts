/**
 * Separa as cores da textura em filamentos. Primeiro acha as cores que a peça tem de verdade, sem contar a sombra que o
 * gerador pinta junto; depois ficam até quatro, e cada uma das outras vai inteira para a mais parecida. As manchas soltas
 * somem, e a divisa entre duas cores é recortada onde a textura muda, e não na aresta do triângulo.
 */
import { extent, type Solid } from "./mesh-file";
import type { Skin } from "./mesh-glb";
import { neighbours } from "./paint-find";
import { repaint } from "./cut-colors";
import type { Cell, Point } from "./paint-tree";

/** Quanto a claridade pesa. Quase nada: na sombra a cor escurece e continua sendo a mesma. */
const LIGHTNESS = 0.12;
/** Abaixo desta claridade a cor já é preto, e aí o escuro pesa. */
const DARK = 0.35;
const DARKNESS = 0.5;
/** Até onde a cor vai, da cinza à mais viva. */
const VIVID = 0.22;
/** Cor apagada se separa da cinza com pouco; a viva, que na sombra fica mais viva ainda, precisa de mais. */
const SOFT = 0.1;
/** Duas cores mais próximas que isto são a mesma. */
const SAME = 0.06;
/** Cor que cobre menos que esta parte da peça não aparece na lista. */
const LEAST_SHARE = 0.004;
/** Mais que isto de cores ninguém compara. */
const MOST_KINDS = 8;
/** Quanto a área conta para uma cor ficar: detalhe pequeno de cor bem diferente ainda ganha de área grande quase igual. */
const WEIGHT = 0.4;
/** Quanto vale concordar com os vizinhos, perto da distância entre a cor do triângulo e a do filamento. */
const AGREE = 0.09;
const ROUNDS = 12;
/** Mancha com menos que esta parte da superfície fica com a cor em volta. */
const SPECK = 0.0004;
/** Faixa mais estreita que esta parte do lado maior também: é a mistura entre duas cores, na borda delas. */
const STRIP = 0.003;
/** Divisa em que a cor muda menos que isto de um triângulo para o outro, perto da diferença entre as duas cores, é sombra ou rubor, e não outra cor. */
const FADE = 0.3;
/** A que distância da divisa as duas cores são comparadas, em relação ao lado maior. */
const REACH = 0.01;
/** Mancha menor que esta parte da superfície, e que no meio só chega a esta parte do caminho até a cor dela, é rubor. */
const BLUSH_SHARE = 0.004;
const BLUSH = 0.68;

const curve = Float32Array.from({ length: 256 }, (_, i) => (i <= 10 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
/**
 * Da tela para um espaço em que a distância é quanto duas cores são diferentes, com ou sem sombra. Parte do OKLab: a
 * sombra multiplica os três números dele pela mesma conta, então o tom dividido pela claridade não muda.
 */
function toned([red, green, blue]: ArrayLike<number> & Iterable<number>, into: Float32Array, at: number) {
  const [r, g, b] = [curve[Math.min(255, Math.round(red))], curve[Math.min(255, Math.round(green))], curve[Math.min(255, Math.round(blue))]];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const light = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const lit = 0.75 / Math.max(light, 0.3);
  const [x, y] = [(1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s) * lit, (0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s) * lit];
  const tone = VIVID / (Math.hypot(x, y) + SOFT);
  into[at] = light * LIGHTNESS - DARKNESS * Math.max(0, DARK - light);
  into[at + 1] = x * tone;
  into[at + 2] = y * tone;
}
const gap = (a: ArrayLike<number>, at: number, b: ArrayLike<number>, to: number) => Math.hypot(a[at] - b[to], a[at + 1] - b[to + 1], a[at + 2] - b[to + 2]);

/** Uma cor da peça: a que aparece onde a luz bate, e quanto da superfície ela cobre. */
export interface Kind {
  hex: string;
  share: number;
}
export interface Tones {
  /** As cores que ficaram, da que cobre mais para a que cobre menos. */
  hexes: string[];
  cells: Cell[];
  /** Todas as cores da peça, e quais delas ficaram. */
  kinds: Kind[];
  keep: number[];
}
/** O que não muda com as cores pedidas. */
export interface Swatch {
  solid: Solid;
  skin: Skin;
  near: Int32Array;
  area: Float32Array;
  /** Aresta mais longa de cada um, em mm. */
  long: Float32Array;
  kinds: Kind[];
  centers: Float32Array;
  /** Qual das cores é a de cada triângulo. */
  tints: Uint8Array;
}
type Measured = Pick<Swatch, "near" | "area" | "long">;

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
  const near = neighbours(solid);
  const { min, max } = extent(points);
  const centers = palette(lab, area);
  const middle = (face: number, k: number) => (points[faces[face * 3] * 3 + k] + points[faces[face * 3 + 1] * 3 + k] + points[faces[face * 3 + 2] * 3 + k]) / 3;
  const away = (a: number, b: number) => Math.hypot(middle(a, 0) - middle(b, 0), middle(a, 1) - middle(b, 1), middle(a, 2) - middle(b, 2));
  const tints = spread({ near, area, long }, lab, centers, Math.max(...max.map((value, k) => value - min[k])), away);
  return { solid, skin, near, area, long, ...kindsOf(seen, area, centers, tints) };
}

/** As cores da peça. Trabalha com elas contadas em caixinhas: não depende de sorte nem do tamanho da malha. */
function palette(lab: Float32Array, area: Float32Array): Float32Array {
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
  let centers = [all.reduce((a, b) => (b[3] > a[3] ? b : a)).slice()];
  const nearest = (bin: number[]) => centers.map((center) => gap(bin, 0, center, 0)).reduce((best, far, i) => (far < best[1] ? [i, far] : best), [0, Infinity]);
  /** Leva cada centro para o meio do que é dele. */
  const settleCenters = () => {
    for (let round = 0; round < 16; round++) {
      const sums = centers.map(() => [0, 0, 0, 0]);
      for (const bin of all) {
        const sum = sums[nearest(bin)[0]];
        for (let k = 0; k < 3; k++) sum[k] += bin[k] * bin[3];
        sum[3] += bin[3];
      }
      centers = sums.filter((sum) => sum[3] > 0).map((sum) => [sum[0] / sum[3], sum[1] / sum[3], sum[2] / sum[3], sum[3]]);
    }
  };
  while (centers.length < MOST_KINDS + 4) {
    // A próxima é a que está mais longe das que já há, contando também quanto ela aparece.
    const [next, pull] = all.reduce<[number[] | null, number]>((best, bin) => {
      const own = nearest(bin)[1] ** 2 * Math.sqrt(bin[3] / total);
      return own > best[1] ? [bin, own] : best;
    }, [null, 0]);
    if (!next || pull < 1e-6) break;
    centers.push(next.slice());
    settleCenters();
  }
  // Duas quase iguais são uma só, e a que mal aparece não conta.
  while (centers.length > 1) {
    let [drop, least] = [-1, SAME];
    centers.forEach((center, i) => {
      for (let other = 0; other < i; other++) {
        const far = gap(center, 0, centers[other], 0);
        if (far < least) [drop, least] = [center[3] < centers[other][3] ? i : other, far];
      }
    });
    if (drop < 0) {
      const small = centers.reduce((least, center, i) => (center[3] < centers[least][3] ? i : least), 0);
      if (centers.length <= MOST_KINDS && centers[small][3] >= total * LEAST_SHARE) break;
      drop = small;
    }
    centers.splice(drop, 1);
    settleCenters();
  }
  return Float32Array.from(centers.flatMap((center) => center.slice(0, 3)));
}

/** Passa cada mancha pequena ou estreita para a cor que mais encosta nela. */
function settle(tints: Uint8Array, { near, area, long }: Measured, least: number, narrow: number) {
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
    if (!around.size) continue;
    const rim = [...around.values()].reduce((sum, value) => sum + value, 0);
    if (size >= least && (size * 2) / rim >= narrow) continue;
    const [to] = [...around].reduce((a, b) => (b[1] > a[1] ? b : a));
    for (const face of own) tints[face] = to;
  }
}

/** Junta à vizinha maior a mancha em que a cor chega aos poucos: é a mesma superfície, só que na sombra. */
function blend(tints: Uint8Array, { near, area, long }: Measured, lab: Float32Array, centers: Float32Array, reach: number, away: (from: number, to: number) => number) {
  const many = tints.length;
  /** Anda alguns triângulos para dentro da mancha, para longe da divisa: na beira dela as duas cores se misturam. */
  const inward = (face: number, patch: Int32Array): number => {
    let [at, last] = [face, -1];
    for (let step = 0, gone = 0; step < 12 && gone < reach; step++) {
      let [to, most] = [-1, away(face, at)];
      for (let k = 0; k < 3; k++) {
        const next = near[at * 3 + k];
        if (next < 0 || next === last || patch[next] !== patch[face]) continue;
        const far = away(face, next);
        if (to < 0 || far > most) [to, most] = [next, far];
      }
      if (to < 0) break;
      [last, at, gone] = [at, to, most];
    }
    return at;
  };
  for (let turn = 0; turn < 6; turn++) {
    const patch = new Int32Array(many).fill(-1);
    const faces: number[][] = [];
    for (let seed = 0; seed < many; seed++) {
      if (patch[seed] >= 0) continue;
      const own = [seed];
      patch[seed] = faces.length;
      for (let at = 0; at < own.length; at++) {
        for (let k = 0; k < 3; k++) {
          const next = near[own[at] * 3 + k];
          if (next < 0 || patch[next] >= 0 || tints[next] !== tints[seed]) continue;
          patch[next] = faces.length;
          own.push(next);
        }
      }
      faces.push(own);
    }
    const sizes = faces.map((own) => own.reduce((sum, face) => sum + area[face], 0));
    const total = sizes.reduce((sum, value) => sum + value, 0);
    let moved = 0;
    for (const at of sizes.map((_, i) => i).sort((a, b) => sizes[a] - sizes[b])) {
      // Quanto a cor pula em cada divisa da mancha, e o comprimento dela.
      const rims = new Map<number, [number, number]>();
      for (const face of faces[at]) {
        for (let k = 0; k < 3; k++) {
          const next = near[face * 3 + k];
          if (next < 0 || patch[next] === at) continue;
          const rim = rims.get(patch[next]) ?? [0, 0];
          const wide = Math.min(long[face], long[next]);
          rims.set(patch[next], [rim[0] + gap(lab, inward(face, patch) * 3, lab, inward(next, patch) * 3) * wide, rim[1] + wide]);
        }
      }
      const whole = [...rims.values()].reduce((sum, [, wide]) => sum + wide, 0);
      if (!rims.size) continue;
      const own = tints[faces[at][0]] * 3;
      let [to, least] = [-1, FADE];
      if (sizes[at] < total * BLUSH_SHARE) {
        const [main] = [...rims].reduce((a, b) => (b[1][1] > a[1][1] ? b : a));
        const beside = tints[faces[main][0]] * 3;
        const mean = [0, 1, 2].map((k) => faces[at].reduce((sum, face) => sum + lab[face * 3 + k] * area[face], 0) / sizes[at]);
        if (beside !== own && gap(mean, 0, centers, beside) < gap(centers, own, centers, beside) * BLUSH) to = main;
      }
      for (const [other, [jump, wide]] of rims) {
        const tint = tints[faces[other][0]];
        if (tint * 3 === own) continue;
        const soft = jump / wide / gap(centers, tint * 3, centers, own);
        if (sizes[other] > sizes[at] && wide > whole * 0.15 && soft < least) [to, least] = [other, soft];
      }
      if (to < 0) continue;
      const tint = tints[faces[to][0]];
      for (const face of faces[at]) tints[face] = tint;
      moved++;
    }
    if (!moved) break;
  }
}

/** A cor de cada triângulo: a mais parecida, com um empurrão dos vizinhos. */
function spread(measured: Measured, lab: Float32Array, centers: Float32Array, side: number, away: (from: number, to: number) => number): Uint8Array {
  const { near, area } = measured;
  const many = area.length;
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
  blend(tints, measured, lab, centers, side * REACH, away);
  settle(tints, measured, area.reduce((sum, value) => sum + value, 0) * SPECK, side * STRIP);
  return tints;
}

/** Põe as cores em ordem de tamanho. A de cada filamento é a da metade mais clara do que ele cobre: a outra está na sombra. */
function kindsOf(seen: Float32Array, area: Float32Array, centers: Float32Array, tints: Uint8Array): Pick<Swatch, "kinds" | "centers" | "tints"> {
  const count = centers.length / 3;
  const lightOf = (face: number) => seen[face * 3] * 0.3 + seen[face * 3 + 1] * 0.59 + seen[face * 3 + 2] * 0.11;
  const steps = Array.from({ length: count }, () => new Float64Array(256));
  for (let face = 0; face < tints.length; face++) steps[tints[face]][Math.min(255, Math.round(lightOf(face)))] += area[face];
  const sizes = steps.map((own) => own.reduce((sum, value) => sum + value, 0));
  const middles = steps.map((own, i) => {
    let [step, sum] = [0, own[0]];
    while (step < 255 && sum < sizes[i] / 2) sum += own[++step];
    return step;
  });
  const sums = steps.map(() => [0, 0, 0, 0]);
  for (let face = 0; face < tints.length; face++) {
    if (Math.round(lightOf(face)) < middles[tints[face]]) continue;
    const sum = sums[tints[face]];
    for (let k = 0; k < 3; k++) sum[k] += seen[face * 3 + k] * area[face];
    sum[3] += area[face];
  }
  const total = sizes.reduce((sum, value) => sum + value, 0);
  const order = sizes.map((_, i) => i).filter((i) => sizes[i] > 0).sort((a, b) => sizes[b] - sizes[a]);
  const hexOf = ([red, green, blue, size]: number[]) => `#${[red, green, blue].map((value) => Math.min(255, Math.round(value / size)).toString(16).padStart(2, "0")).join("").toUpperCase()}`;
  return {
    kinds: order.map((i) => ({ hex: hexOf(sums[i]), share: sizes[i] / total })),
    centers: Float32Array.from(order.flatMap((i) => Array.from(centers.subarray(i * 3, i * 3 + 3)))),
    tints: tints.map((tint) => order.indexOf(tint)),
  };
}

/** A cor que recebe cada uma das que não ficaram. */
const heirsOf = ({ centers, kinds }: Swatch, keep: number[]) =>
  kinds.map((_, kind) => (keep.includes(kind) ? kind : keep.reduce((best, other) => (gap(centers, kind * 3, centers, other * 3) < gap(centers, kind * 3, centers, best * 3) ? other : best))));
/** As `most` cores que mais fazem falta: sai primeiro a que menos muda a peça ao virar outra. */
function choose(swatch: Swatch, most: number): number[] {
  let keep = swatch.kinds.map((_, kind) => kind);
  while (keep.length > most) {
    const loss = (kind: number) => {
      const left = keep.filter((other) => other !== kind);
      const heirs = heirsOf(swatch, left);
      return swatch.kinds.reduce((sum, { share }, own) => sum + share ** WEIGHT * gap(swatch.centers, own * 3, swatch.centers, heirs[own] * 3), 0);
    };
    const [out] = keep.map((kind): [number, number] => [kind, loss(kind)]).reduce((a, b) => (b[1] < a[1] ? b : a));
    keep = keep.filter((kind) => kind !== out);
  }
  return keep;
}

/** `pick`: até quantas cores, ou quais delas. */
export function tonesOf(swatch: Swatch, pick: number | number[]): Tones {
  const { solid, skin, near, long, kinds, centers, tints } = swatch;
  const { points, faces } = solid;
  const many = tints.length;
  const count = kinds.length;
  const known = typeof pick === "number" ? [] : kinds.flatMap((_, kind) => (pick.includes(kind) ? [kind] : []));
  const keep = known.length ? known : choose(swatch, typeof pick === "number" ? pick : count);
  const seat = heirsOf(swatch, keep).map((kind) => keep.indexOf(kind));
  const hexes = keep.map((kind) => kinds[kind].hex);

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
    if (new Set([...beside].map((tint) => seat[tint])).size < 2) continue;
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
  return { hexes, cells, kinds, keep };
}
