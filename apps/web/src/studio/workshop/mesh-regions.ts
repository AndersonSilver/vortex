/**
 * Divide a peça em regiões de uma tinta só. A divisa fica onde a cor da textura pula; onde ela só escurece aos poucos, ou
 * dentro de uma dobra, é sombra, e a região continua.
 */
import { extent, type Solid } from "./mesh-file";
import type { Skin } from "./mesh-glb";
import { skyOf } from "./mesh-sky";
import { facesOut, neighbours } from "./paint-find";
import { gap, hueGap, toned, toneGap, type Tone } from "./tone-space";

/** O que a textura e a forma dizem de cada triângulo. */
export interface Faces {
  solid: Solid;
  many: number;
  /** O lado maior da peça, em mm. */
  side: number;
  near: Int32Array;
  middle: Float32Array;
  /** A cor da textura, como ela aparece e no espaço dos tons. */
  seen: Float32Array;
  tone: Float32Array;
  sky: Float32Array;
  area: Float32Array;
  /** A área, quase zero onde ninguém enxerga: a cor de lá não diz nada. */
  size: Float32Array;
  total: number;
}
export type Region = number[];
/** Quanto a cor pula numa divisa, já multiplicado pelo comprimento, o comprimento, e quanto ela corre por dentro de uma dobra. */
type Rim = [number, number, number];
export interface Regions {
  of: Int32Array;
  own: Region[];
  sizes: number[];
  tones: Tone[];
  rims: Map<number, Rim>[];
  /** Quantos triângulos há entre cada um e a divisa da região dele. */
  depth: Int16Array;
}

/** Os pontos de cada triângulo em que a textura é lida. */
const SPOTS = [
  [1 / 3, 1 / 3, 1 / 3],
  [0.7, 0.15, 0.15],
  [0.15, 0.7, 0.15],
  [0.15, 0.15, 0.7],
  [0.45, 0.45, 0.1],
  [0.45, 0.1, 0.45],
  [0.1, 0.45, 0.45],
];
/** Quanto a claridade pesa numa divisa: muito entre duas superfícies abertas, quase nada dentro de uma dobra. */
const OPEN = 0.5;
const CREASE = 0.1;
/** Até onde a cor é comparada de cada lado da divisa, em relação ao lado maior. */
const REACH = 0.008;
/** Triângulos vizinhos mais parecidos que isto já começam juntos. */
const SAME = 0.03;
/** Regiões param de se juntar quando a divisa mais fraca é mais forte que isto. */
const BORDER = 0.045;
/** Quanto a diferença entre as duas cores conta, ao lado da força da divisa. */
const FAR = 1.1;
/** O desconto de quem muda de cor aos poucos numa superfície lisa: é a mesma tinta na sombra. Divisa com pulo maior que `GRADUAL`, ou dentro de uma dobra, não tem. */
const EASE = 0.015;
const GRADUAL = 0.03;
/** Região menor que esta parte da superfície é sujeira, e se junta fácil. */
const SPECK = 3e-5;

export const sideOf = ({ points }: Solid) => {
  const { min, max } = extent(points);
  return Math.max(...max.map((value, k) => value - min[k]));
};
export const lengthOf = ({ points, faces }: Solid, edge: number) => {
  const [a, b] = [faces[edge] * 3, faces[edge - (edge % 3) + ((edge + 1) % 3)] * 3];
  return Math.hypot(points[a] - points[b], points[a + 1] - points[b + 1], points[a + 2] - points[b + 2]);
};

export function facesIn(solid: Solid, skin: Skin): Faces & { out: Float32Array } {
  const { points, faces, kept } = solid;
  const many = faces.length / 3;
  const [middle, seen, tone] = [new Float32Array(many * 3), new Float32Array(many * 3), new Float32Array(many * 3)];
  const area = new Float32Array(many);
  const color = new Float32Array(3);
  const spots = [0, 1, 2].map(() => new Float32Array(SPOTS.length));
  for (let face = 0; face < many; face++) {
    const [a, b, c] = [faces[face * 3] * 3, faces[face * 3 + 1] * 3, faces[face * 3 + 2] * 3];
    const [ux, uy, uz, vx, vy, vz] = [points[b] - points[a], points[b + 1] - points[a + 1], points[b + 2] - points[a + 2], points[c] - points[a], points[c + 1] - points[a + 1], points[c + 2] - points[a + 2]];
    area[face] = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    SPOTS.forEach(([u, v, w], i) => {
      skin(kept ? kept[face] : face, u, v, w, color);
      for (let k = 0; k < 3; k++) spots[k][i] = color[k];
    });
    for (let k = 0; k < 3; k++) {
      middle[face * 3 + k] = (points[a + k] + points[b + k] + points[c + k]) / 3;
      // A do meio, e não a média: um respingo na textura não muda a cor do triângulo.
      seen[face * 3 + k] = spots[k].sort()[SPOTS.length >> 1];
    }
    toned(seen.subarray(face * 3, face * 3 + 3), tone, face * 3);
  }
  const near = neighbours(solid);
  const out = facesOut(solid);
  for (let round = 0; round < 2; round++) dust(near, seen, tone);
  const sky = skyOf(solid, out, middle);
  const size = area.map((value, face) => value * Math.max(1e-4, Math.min(1, (sky[face] - 0.01) / 0.05)));
  return { solid, many, side: sideOf(solid), near, middle, seen, tone, sky, area, size, total: area.reduce((sum, value) => sum + value, 0), out };
}
/** O triângulo que não combina com nenhum vizinho fica com a cor do vizinho mais parecido com os outros. */
function dust(near: Int32Array, seen: Float32Array, tone: Float32Array) {
  const [was, shown] = [tone.slice(), seen.slice()];
  for (let face = 0; face < near.length / 3; face++) {
    const beside = [near[face * 3], near[face * 3 + 1], near[face * 3 + 2]].filter((other) => other >= 0);
    if (beside.length < 2 || beside.some((other) => gap(was, face * 3, was, other * 3, 1) < 0.05)) continue;
    const loss = (other: number) => beside.reduce((sum, next) => sum + gap(was, other * 3, was, next * 3, 1), 0);
    const from = beside.reduce((best, other) => (loss(other) < loss(best) ? other : best));
    for (let k = 0; k < 3; k++) [tone[face * 3 + k], seen[face * 3 + k]] = [was[from * 3 + k], shown[from * 3 + k]];
  }
}

/** Quanto a cor pula em cada aresta, e quanto a peça dobra para dentro nela. Cada aresta aparece uma vez só; no lado repetido fica -1. */
interface Seams {
  jumps: Float32Array;
  folds: Float32Array;
}
function seamsOf({ solid: { points, faces }, many, side, near, middle, tone, sky, out }: Faces & { out: Float32Array }): Seams {
  const jumps = new Float32Array(many * 3).fill(-1);
  const folds = new Float32Array(many * 3);
  const reach = side * REACH;
  /** Anda para longe da aresta: na beira dela as duas cores já se misturaram. */
  const walk = (face: number, from: number, x: number, y: number, z: number, steps: number[]) => {
    steps.length = 1;
    steps[0] = face;
    let [at, last, gone] = [face, from, 0];
    for (let step = 0; step < 8 && gone < reach; step++) {
      let [to, most] = [-1, gone];
      for (let k = 0; k < 3; k++) {
        const next = near[at * 3 + k];
        if (next < 0 || next === last || next === from) continue;
        const far = Math.hypot(middle[next * 3] - x, middle[next * 3 + 1] - y, middle[next * 3 + 2] - z);
        if (far > most) [to, most] = [next, far];
      }
      if (to < 0) break;
      [last, at, gone] = [at, to, most];
      steps.push(at);
    }
  };
  const [here, there]: number[][] = [[], []];
  for (let face = 0; face < many; face++) {
    for (let k = 0; k < 3; k++) {
      const other = near[face * 3 + k];
      if (other < face) continue;
      const [p, q] = [faces[face * 3 + k] * 3, faces[face * 3 + ((k + 1) % 3)] * 3];
      const [x, y, z] = [(points[p] + points[q]) / 2, (points[p + 1] + points[q + 1]) / 2, (points[p + 2] + points[q + 2]) / 2];
      walk(face, other, x, y, z, here);
      walk(other, face, x, y, z, there);
      const [a, b] = [here[here.length - 1] * 3, there[there.length - 1] * 3];
      const [dx, dy, dz] = [middle[b] - middle[a], middle[b + 1] - middle[a + 1], middle[b + 2] - middle[a + 2]];
      const hollow = Math.max(0, (dx * (out[a] - out[b]) + dy * (out[a + 1] - out[b + 1]) + dz * (out[a + 2] - out[b + 2])) / (Math.hypot(dx, dy, dz) || 1) / 2);
      const lit = Math.min(1, Math.max(0, (Math.min(sky[face], sky[other]) - 0.15) / 0.4));
      const light = CREASE + (OPEN - CREASE) * Math.min(Math.max(0, 1 - hollow * 4), lit);
      let most = 0;
      for (let i = 0; i < Math.max(here.length, there.length); i++) most = Math.max(most, gap(tone, here[Math.min(i, here.length - 1)] * 3, tone, there[Math.min(i, there.length - 1)] * 3, light));
      jumps[face * 3 + k] = most;
      folds[face * 3 + k] = hollow;
    }
  }
  return { jumps, folds };
}

/** Fila em que sai sempre o mais barato. */
class Queue<T extends { cost: number }> {
  private items: T[] = [];
  get size() {
    return this.items.length;
  }
  push(item: T) {
    const { items } = this;
    let at = items.push(item) - 1;
    while (at > 0) {
      const up = (at - 1) >> 1;
      if (items[up].cost <= item.cost) break;
      items[at] = items[up];
      at = up;
    }
    items[at] = item;
  }
  pop(): T {
    const { items } = this;
    const top = items[0];
    const last = items.pop()!;
    const count = items.length;
    if (!count) return top;
    let at = 0;
    for (;;) {
      let kid = at * 2 + 1;
      if (kid >= count) break;
      if (kid + 1 < count && items[kid + 1].cost < items[kid].cost) kid++;
      if (items[kid].cost >= last.cost) break;
      items[at] = items[kid];
      at = kid;
    }
    items[at] = last;
    return top;
  }
}

/** Junta os triângulos pela divisa mais fraca primeiro, até sobrarem só divisas de verdade. */
function grow({ solid, many, near, tone, size, total }: Faces, seams: Seams, edges: number[]): Int32Array {
  const up = Int32Array.from({ length: many }, (_, i) => i);
  const find = (i: number) => {
    while (up[i] !== i) i = up[i] = up[up[i]];
    return i;
  };
  const [mean, sizes] = [tone.slice(), size.slice()];
  const join = (to: number, from: number) => {
    const sum = sizes[to] + sizes[from] || 1e-9;
    for (let k = 0; k < 3; k++) mean[to * 3 + k] = (mean[to * 3 + k] * sizes[to] + mean[from * 3 + k] * sizes[from]) / sum;
    sizes[to] = sum;
    up[from] = to;
  };
  const faceOf = (edge: number) => Math.floor(edge / 3);
  // Primeiro, pedacinhos de cor quase igual.
  const soft = new Float32Array(many * 3);
  for (const edge of edges) soft[edge] = gap(tone, faceOf(edge) * 3, tone, near[edge] * 3, OPEN);
  for (const edge of edges.slice().sort((a, b) => soft[a] - soft[b])) {
    const [a, b] = [find(faceOf(edge)), find(near[edge])];
    if (a !== b && gap(mean, a * 3, mean, b * 3, OPEN) < SAME) join(a, b);
  }
  // Depois, pedacinho com pedacinho.
  const rims = new Map<number, Map<number, Rim>>();
  for (const edge of edges) {
    const [a, b] = [find(faceOf(edge)), find(near[edge])];
    if (a !== b) touch(rims, a, b, seams, edge, lengthOf(solid, edge));
  }
  const toneAt = (i: number): Tone => [mean[i * 3], mean[i * 3 + 1], mean[i * 3 + 2]];
  const costOf = (a: number, b: number, [jump, long, fold]: Rim) => {
    const ease = EASE * Math.max(0, 1 - jump / long / GRADUAL) * Math.max(0, 1 - (fold / long) * 4);
    const cost = Math.max(jump / long, FAR * toneGap(toneAt(a), toneAt(b)) - ease);
    const small = Math.min(sizes[a], sizes[b]) / total / SPECK;
    return small < 1 ? cost * small * 0.5 : cost;
  };
  const age = new Int32Array(many);
  const queue = new Queue<{ cost: number; a: number; b: number; age: number }>();
  for (const [a, beside] of rims) for (const [b, rim] of beside) if (a < b) queue.push({ cost: costOf(a, b, rim), a, b, age: 0 });
  while (queue.size) {
    const next = queue.pop();
    if (next.cost > BORDER) break;
    if (up[next.a] !== next.a || up[next.b] !== next.b || age[next.a] + age[next.b] !== next.age) continue;
    const [to, from] = sizes[next.a] >= sizes[next.b] ? [next.a, next.b] : [next.b, next.a];
    join(to, from);
    merge(rims, to, from);
    age[to]++;
    for (const [other, rim] of rims.get(to)!) queue.push({ cost: costOf(to, other, rim), a: to, b: other, age: age[to] + age[other] });
  }
  return up.map((_, face) => find(face));
}
function touch(rims: Map<number, Map<number, Rim>>, a: number, b: number, { jumps, folds }: Seams, edge: number, long: number) {
  for (const [from, to] of [[a, b], [b, a]]) {
    let beside = rims.get(from);
    if (!beside) rims.set(from, (beside = new Map()));
    const rim = beside.get(to);
    if (!rim) beside.set(to, [jumps[edge] * long, long, folds[edge] * long]);
    else {
      rim[0] += jumps[edge] * long;
      rim[1] += long;
      rim[2] += folds[edge] * long;
    }
  }
}
/** As divisas de `from` passam a ser de `to`. */
export function merge(rims: Map<number, Map<number, Rim>>, to: number, from: number) {
  const own = rims.get(to)!;
  own.delete(from);
  for (const [other, rim] of rims.get(from)!) {
    if (other === to) continue;
    const mine = own.get(other);
    const sum: Rim = mine ? [mine[0] + rim[0], mine[1] + rim[1], mine[2] + rim[2]] : rim;
    own.set(other, sum);
    const back = rims.get(other)!;
    back.delete(from);
    back.set(to, sum);
  }
  rims.delete(from);
}

/** A cor média de parte dos triângulos, postos em ordem por `rank`: do pedaço `from` ao pedaço `to` da área deles. */
function meanOf(own: Region, rank: (face: number) => number, { tone, size }: Faces, from: number, to: number): Tone {
  const STEPS = 400;
  const steps = new Float64Array(STEPS + 1);
  const stepOf = (face: number) => Math.min(STEPS, Math.round(rank(face) * STEPS));
  let all = 0;
  for (const face of own) {
    steps[stepOf(face)] += size[face];
    all += size[face];
  }
  let [low, sum] = [0, steps[0]];
  while (low < STEPS && sum < all * from) sum += steps[++low];
  let high = low;
  while (high < STEPS && sum < all * to) sum += steps[++high];
  const mean = [0, 0, 0, 0];
  for (const face of own) {
    const step = stepOf(face);
    if (step < low || step > high) continue;
    for (let k = 0; k < 3; k++) mean[k] += tone[face * 3 + k] * size[face];
    mean[3] += size[face];
  }
  return [mean[0] / mean[3], mean[1] / mean[3], mean[2] / mean[3]];
}
/** A tinta da região: a do miolo, onde a luz bate. Na pequena, a que mais se afasta da cor em volta; o resto já é passagem. */
function toneOf(own: Region, at: number, of: Int32Array, depth: Int16Array, faces: Faces): Tone {
  const { near, tone, size, total } = faces;
  const deep = own.map((face) => depth[face]).sort((a, b) => a - b)[own.length >> 1];
  const core = own.filter((face) => depth[face] >= deep);
  if (own.reduce((sum, face) => sum + size[face], 0) > total * 0.01) return meanOf(core, (face) => tone[face * 3], faces, 0.4, 0.9);
  const beside = [0, 0, 0, 0];
  for (const face of own) {
    if (depth[face]) continue;
    for (let k = 0; k < 3; k++) {
      const other = near[face * 3 + k];
      if (other < 0 || of[other] === at) continue;
      for (let j = 0; j < 3; j++) beside[j] += tone[other * 3 + j];
      beside[3]++;
    }
  }
  const around = beside.map((value) => value / (beside[3] || 1));
  return meanOf(core, (face) => gap(tone, face * 3, around, 0, 0.2), faces, 0.5, 0.95);
}

/** Mede as regiões de novo, com os números em ordem. */
function measure(faces: Faces, seams: Seams, edges: number[], names: Int32Array): Regions {
  const { solid, many, near, size } = faces;
  const order = new Map<number, number>();
  const of = names.map((name) => {
    let at = order.get(name);
    if (at === undefined) order.set(name, (at = order.size));
    return at;
  });
  const own: Region[] = Array.from({ length: order.size }, () => []);
  for (let face = 0; face < many; face++) own[of[face]].push(face);
  const rims = new Map<number, Map<number, Rim>>(own.map((_, i) => [i, new Map()]));
  for (const edge of edges) {
    const [a, b] = [of[Math.floor(edge / 3)], of[near[edge]]];
    if (a !== b) touch(rims, a, b, seams, edge, lengthOf(solid, edge));
  }
  const depth = depthOf(near, of);
  return { of, own, sizes: own.map((region) => region.reduce((sum, face) => sum + size[face], 0)), tones: own.map((region, i) => toneOf(region, i, of, depth, faces)), rims: own.map((_, i) => rims.get(i)!), depth };
}
export function depthOf(near: Int32Array, of: ArrayLike<number>, most = 32000): Int16Array {
  const depth = new Int16Array(near.length / 3).fill(-1);
  let layer: number[] = [];
  for (let face = 0; face < depth.length; face++) {
    for (let k = 0; k < 3; k++) {
      const other = near[face * 3 + k];
      if (other < 0 || of[other] === of[face]) continue;
      depth[face] = 0;
      layer.push(face);
      break;
    }
  }
  for (let step = 1; layer.length && step < most; step++) {
    const next: number[] = [];
    for (const face of layer) {
      for (let k = 0; k < 3; k++) {
        const other = near[face * 3 + k];
        if (other < 0 || depth[other] >= 0) continue;
        depth[other] = step;
        next.push(other);
      }
    }
    layer = next;
  }
  return depth;
}
export const rimOf = (beside: Map<number, Rim>) => [...beside.values()].reduce((sum, [, long]) => sum + long, 0);
export const skyIn = (own: Region, { sky, area }: Faces) => {
  const [lit, all] = own.reduce(([sum, whole], face) => [sum + sky[face] * area[face], whole + area[face]], [0, 0]);
  return lit / (all || 1);
};

/** Faixa mais estreita que isto, em relação ao lado maior, pode ser só a passagem entre duas cores; no fundo de uma dobra, pode ser mais larga. */
const STRIP = 0.007;
const SHADE_STRIP = 0.036;
/** O quanto a faixa pode fugir da mistura das duas cores, e a divisa fraca demais para uma faixa fina ser outra tinta. */
const MIX = 0.035;
const WEAK = 0.055;

/** Para qual região vai cada faixa fina que é só sombra ou mistura das vizinhas. */
function strips({ own, sizes, tones, rims }: Regions, faces: Faces): Map<number, number> {
  const { side, total } = faces;
  const to = new Map<number, number>();
  own.forEach((region, at) => {
    if (sizes[at] > total * 0.004 || !rims[at].size) return;
    const rim = rimOf(rims[at]);
    const wide = (2 * sizes[at]) / rim;
    const most = side * (skyIn(region, faces) < 0.4 ? SHADE_STRIP : STRIP);
    if (wide > most * 2) return;
    const big = [...rims[at]].filter(([other, [, long]]) => sizes[other] > sizes[at] * 2 && !to.has(other) && long > rim * 0.08);
    const mine = tones[at];
    let [best, least] = [-1, MIX];
    for (const [a, [, longA]] of big) {
      if (longA < rim * 0.25) continue;
      for (const [b, [, longB]] of big) {
        if (longA + (a === b ? 0 : longB) < rim * 0.6) continue;
        const [p, q] = [tones[a], tones[b]];
        // Do preto ao branco a passagem é mais larga.
        if (wide > most * (1 + Math.abs(p[0] - q[0]))) continue;
        const [dx, dy] = [q[1] - p[1], q[2] - p[2]];
        const long = dx * dx + dy * dy;
        const along = long < 1e-9 ? 0 : Math.max(0, Math.min(1, ((mine[1] - p[1]) * dx + (mine[2] - p[2]) * dy) / long));
        const light = p[0] + (q[0] - p[0]) * along;
        const off = Math.hypot(mine[1] - p[1] - along * dx, mine[2] - p[2] - along * dy) + Math.max(0, mine[0] - light - 0.08, light - 0.3 - mine[0]) * 0.8;
        if (off < least - 1e-9 && gap(mine, 0, p, 0, OPEN) <= gap(mine, 0, q, 0, OPEN)) [best, least] = [a, off];
      }
    }
    if (best < 0 && wide < side * STRIP) {
      let weakest = WEAK;
      for (const [other, [jump, long]] of big) if (long > rim * 0.3 && jump / long < weakest) [best, weakest] = [other, jump / long];
    }
    if (best >= 0) to.set(at, best);
  });
  return to;
}

/** Mancha bem mais clara que uma região escura é outra tinta, mesmo do mesmo tom, como a língua dentro da boca: a luz não clareia tanto. */
const GLOW = 0.28;
/** Separa de volta o que escorreu: a divisa era fraca, mas a cor do triângulo é a de outro pedaço da peça, ou clara demais para a região dele. */
function strays({ of, own: regions, sizes, tones }: Regions, { near, size, sky, tone, total }: Faces): Int32Array | null {
  const names = of.slice();
  let next = regions.length;
  regions.forEach((region, at) => {
    const own = tones[at];
    /** Junta os triângulos marcados em manchas, e cada mancha que vale a pena vira uma região, até onde `inside` deixar. */
    const split = (marked: Set<number>, least: number, inside: (patch: Region) => (face: number) => boolean) => {
      const done = new Set<number>();
      for (const seed of marked) {
        if (done.has(seed)) continue;
        const patch = [seed];
        done.add(seed);
        for (const face of patch) {
          for (let k = 0; k < 3; k++) {
            const other = near[face * 3 + k];
            if (other < 0 || done.has(other) || !marked.has(other)) continue;
            done.add(other);
            patch.push(other);
          }
        }
        const sum = patch.reduce((all, face) => all + size[face], 0);
        if (sum < total * least || patch.reduce((all, face) => all + sky[face] * size[face], 0) < sum * 0.3) continue;
        const fits = inside(patch);
        for (const face of patch) names[face] = next;
        for (const face of patch) {
          for (let k = 0; k < 3; k++) {
            const other = near[face * 3 + k];
            if (other < 0 || names[other] !== at || !fits(other)) continue;
            names[other] = next;
            patch.push(other);
          }
        }
        next++;
      }
    };
    if (own[0] < 0.5) split(new Set(region.filter((face) => tone[face * 3] > own[0] + GLOW)), 2e-4, () => (face) => tone[face * 3] > own[0] + GLOW / 2);
    if (sizes[at] < total * 0.02) return;
    const others = regions.flatMap((_, i) => (i !== at && sizes[i] > total * 0.001 && hueGap(tones[i], 0, own, 0) > 0.06 ? [i] : []));
    const like = new Map<number, number>();
    for (const face of region) {
      const mine = hueGap(tone, face * 3, own, 0);
      if (mine < 0.03) continue;
      let [best, least] = [-1, mine * 0.6];
      for (const other of others) {
        const far = hueGap(tone, face * 3, tones[other], 0);
        if (far < least) [best, least] = [other, far];
      }
      if (best >= 0) like.set(face, best);
    }
    split(new Set(like.keys()), 5e-4, (patch) => {
      const votes = new Map<number, number>();
      for (const face of patch) votes.set(like.get(face)!, (votes.get(like.get(face)!) ?? 0) + size[face]);
      const [model] = [...votes].reduce((a, b) => (b[1] > a[1] ? b : a));
      // Cresce até onde a cor fica na metade do caminho.
      return (face) => hueGap(tone, face * 3, tones[model], 0) <= hueGap(tone, face * 3, own, 0) * 0.9;
    });
  });
  return next > regions.length ? names : null;
}

export function regionsOf(faces: Faces & { out: Float32Array }): Regions {
  const seams = seamsOf(faces);
  const edges: number[] = [];
  seams.jumps.forEach((jump, edge) => {
    if (jump >= 0) edges.push(edge);
  });
  let regions = measure(faces, seams, edges, grow(faces, seams, edges));
  for (let turn = 0; turn < 4; turn++) {
    const to = strips(regions, faces);
    if (!to.size) break;
    const root = (at: number): number => (to.has(at) ? root(to.get(at)!) : at);
    regions = measure(faces, seams, edges, regions.of.map(root));
  }
  const names = strays(regions, faces);
  return names ? measure(faces, seams, edges, names) : regions;
}
