/**
 * A peça pintada vista como cubinhos: quais são de dentro, que mancha de cor cada um alcança e, daí, a
 * qual parte ele pertence. É aqui que se decide por onde as cores se separam.
 */
import { extent, type Paint, type Solid } from "./mesh-file";

export type Vec = [number, number, number];

export interface Grid {
  /** Lado do cubinho, em mm. */
  step: number;
  /** Centro do primeiro cubinho. */
  from: Vec;
  size: Vec;
  /** 1 onde há material. */
  inside: Uint8Array;
}

/** Uma mancha: triângulos vizinhos da mesma cor. */
export interface Patch {
  tint: number;
  /** mm² */
  area: number;
  /** Para onde ela olha, na média. */
  facing: Vec;
  /** Parte da área que olha para trás: acima de zero, a mancha dá a volta na peça. */
  behind: number;
  /** Um ponto dela, para a pessoa achar na peça. */
  spot: Vec;
}

export interface Labels {
  patches: Patch[];
  /** A mancha mais perto de cada cubinho, e a que distância, em cubinhos. */
  near: Uint16Array;
  away: Float32Array;
  /** Cubinhos por onde a superfície passa. */
  skin: Uint8Array;
}

const CELLS = 5.2e6;
const FINEST = 0.22;
const PAD = 4;
export const NONE = 0xffff;

/** Preenche por colunas: a linha que sobe entra e sai do material nas faces que atravessa. */
export function gridOf(solid: Solid, cells = CELLS): Grid {
  const { min, max } = extent(solid.points);
  const span = [0, 1, 2].map((k) => max[k] - min[k]);
  let step = Math.max(FINEST, Math.cbrt((span[0] * span[1] * span[2]) / cells));
  const sized = () => span.map((side) => Math.ceil(side / step) + PAD * 2) as Vec;
  while (sized().reduce((a, b) => a * b, 1) > cells) step *= 1.03;
  const size = sized();
  // Fora de qualquer medida redonda, para a coluna não passar em cima de uma aresta.
  const from = [0, 1, 2].map((k) => min[k] - PAD * step + step * [0.4871, 0.5113, 0.5][k]) as Vec;
  const [wide, deep, tall] = size;
  const turns = new Int8Array(wide * deep * (tall + 1));
  const { points, faces } = solid;
  const flat = (at: number, k: number) => (points[at * 3 + k] - from[k]) / step;
  for (let i = 0; i < faces.length; i += 3) {
    const [a, b, c] = [faces[i], faces[i + 1], faces[i + 2]];
    const [ax, ay, bx, by, cx, cy] = [flat(a, 0), flat(a, 1), flat(b, 0), flat(b, 1), flat(c, 0), flat(c, 1)];
    const double = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (!double) continue;
    const [az, bz, cz] = [flat(a, 2), flat(b, 2), flat(c, 2)];
    for (let y = Math.max(0, Math.ceil(Math.min(ay, by, cy))); y <= Math.min(deep - 1, Math.max(ay, by, cy)); y++) {
      for (let x = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); x <= Math.min(wide - 1, Math.max(ax, bx, cx)); x++) {
        const u = ((bx - x) * (cy - y) - (cx - x) * (by - y)) / double;
        const v = ((cx - x) * (ay - y) - (ax - x) * (cy - y)) / double;
        const w = 1 - u - v;
        if (u < 0 || v < 0 || w < 0) continue;
        const z = Math.min(tall, Math.max(0, Math.ceil(u * az + v * bz + w * cz)));
        // Face virada para baixo: a coluna está entrando.
        turns[x + wide * (y + deep * z)] += double < 0 ? 1 : -1;
      }
    }
  }
  const inside = new Uint8Array(wide * deep * tall);
  const layer = wide * deep;
  const count = new Int16Array(layer);
  for (let z = 0; z < tall; z++) {
    for (let i = 0; i < layer; i++) {
      count[i] += turns[i + z * layer];
      if (count[i] > 0) inside[i + z * layer] = 1;
    }
  }
  return { step, from, size, inside };
}

/** Os 13 vizinhos que já passaram, na ida; os outros 13, na volta. */
const BEFORE: [number, number, number, number][] = [];
for (let z = -1; z <= 0; z++) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (z < 0 || y < 0 || (y === 0 && x < 0)) BEFORE.push([x, y, z, Math.hypot(x, y, z)]);

/** Leva a semente mais perto a cada cubinho. As bordas da grade ficam de fora. */
export function spread([wide, deep, tall]: Vec, label: Uint16Array, away: Float32Array) {
  const shifts = BEFORE.map(([x, y, z]) => x + wide * (y + deep * z));
  const costs = BEFORE.map(([, , , cost]) => cost);
  const many = shifts.length;
  for (const way of [1, -1]) {
    for (let k = 1; k < tall - 1; k++) {
      const z = way > 0 ? k : tall - 1 - k;
      for (let j = 1; j < deep - 1; j++) {
        const y = way > 0 ? j : deep - 1 - j;
        const row = wide * (y + deep * z);
        for (let i = 1; i < wide - 1; i++) {
          const at = row + (way > 0 ? i : wide - 1 - i);
          let best = away[at];
          let from = -1;
          for (let n = 0; n < many; n++) {
            const other = at + shifts[n] * way;
            const total = away[other] + costs[n];
            if (total < best) [best, from] = [total, other];
          }
          if (from < 0) continue;
          away[at] = best;
          label[at] = label[from];
        }
      }
    }
  }
}

/** Visita os cubinhos por onde cada triângulo passa. */
function walkPaint(paint: Paint, { step, from, size: [wide, deep] }: Grid, see: (cell: number, tint: number, off: number, area: number, normal: Vec, spot: Vec) => void) {
  const p = paint.points;
  for (const run of paint.runs) {
    for (let i = run.from * 9; i < (run.from + run.count) * 9; i += 9) {
      const [ux, uy, uz, vx, vy, vz] = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2], p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]];
      const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      const double = Math.hypot(nx, ny, nz);
      if (!double) continue;
      const normal: Vec = [nx / double, ny / double, nz / double];
      const cuts = Math.max(1, Math.ceil((Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(ux - vx, uy - vy, uz - vz)) / step) * 1.6));
      const each = double / 2 / (cuts * cuts);
      for (let a = 0; a < cuts; a++) {
        for (let b = 0; b < cuts - a; b++) {
          for (let half = 0; half < (b < cuts - a - 1 ? 2 : 1); half++) {
            const [s, t] = [(a + (half ? 2 : 1) / 3) / cuts, (b + (half ? 2 : 1) / 3) / cuts];
            const spot: Vec = [p[i] + s * ux + t * vx, p[i + 1] + s * uy + t * vy, p[i + 2] + s * uz + t * vz];
            const [x, y, z] = [(spot[0] - from[0]) / step, (spot[1] - from[1]) / step, (spot[2] - from[2]) / step];
            const [cx, cy, cz] = [Math.round(x), Math.round(y), Math.round(z)];
            see(cx + wide * (cy + deep * cz), run.tint, Math.hypot(x - cx, y - cy, z - cz), each, normal, spot);
          }
        }
      }
    }
  }
}

/** Junta a pintura em manchas. As menores que `least` mm² ficam com a cor em volta. */
export function labelsOf(paint: Paint, grid: Grid, least: number): Labels {
  const { size } = grid;
  const [wide, deep, tall] = size;
  const total = wide * deep * tall;
  const tint = new Uint8Array(total).fill(255);
  const off = new Float32Array(total).fill(9);
  walkPaint(paint, grid, (cell, color, far) => {
    if (far < off[cell]) [off[cell], tint[cell]] = [far, color];
  });
  const skin = new Uint8Array(total);
  const cells: number[] = [];
  for (let i = 0; i < total; i++) if (tint[i] !== 255) cells.push(i), (skin[i] = 1);
  const around: number[] = [];
  for (let z = -1; z <= 1; z++) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (x || y || z) around.push(x + wide * (y + deep * z));
  const near = new Uint16Array(total).fill(NONE);
  let patches: Patch[] = [];
  // A mancha pequena passa para a vizinha e a conta recomeça, até só sobrar o que vale separar.
  for (let round = 0; round < 6; round++) {
    near.fill(NONE);
    patches = [];
    const queue = new Int32Array(cells.length);
    for (const seed of cells) {
      if (near[seed] !== NONE) continue;
      const id = patches.length;
      if (id >= NONE - 1) break;
      patches.push({ tint: tint[seed], area: 0, facing: [0, 0, 0], behind: 0, spot: [0, 0, 0] });
      near[seed] = id;
      let [head, tail] = [0, 1];
      queue[0] = seed;
      while (head < tail) {
        const here = queue[head++];
        for (const shift of around) {
          const next = here + shift;
          if (tint[next] !== tint[seed] || near[next] !== NONE) continue;
          near[next] = id;
          queue[tail++] = next;
        }
      }
    }
    walkPaint(paint, grid, (cell, _, __, area, normal) => {
      const patch = patches[near[cell]];
      patch.area += area;
      for (let k = 0; k < 3; k++) patch.facing[k] += normal[k] * area;
    });
    const small = patches.map(({ area }) => area < least);
    if (!small.some(Boolean) || small.every(Boolean)) break;
    const votes = patches.map(() => new Map<number, number>());
    for (const cell of cells) {
      if (!small[near[cell]]) continue;
      for (const shift of around) {
        const other = near[cell + shift];
        if (other === NONE || other === near[cell]) continue;
        const own = votes[near[cell]];
        own.set(patches[other].tint, (own.get(patches[other].tint) ?? 0) + (small[other] ? 0.01 : 1));
      }
    }
    let moved = false;
    const to = votes.map((own) => [...own].reduce((a, b) => (b[1] > a[1] ? b : a), [255, 0])[0]);
    for (const cell of cells) {
      const id = near[cell];
      if (!small[id] || to[id] === 255) continue;
      tint[cell] = to[id];
      moved = true;
    }
    if (!moved) break;
  }
  const closest = patches.map(() => -Infinity);
  for (const patch of patches) {
    const long = Math.hypot(...patch.facing) || 1;
    patch.facing = patch.facing.map((value) => value / long) as Vec;
  }
  walkPaint(paint, grid, (cell, _, __, area, normal, spot) => {
    const id = near[cell];
    const patch = patches[id];
    const straight = normal[0] * patch.facing[0] + normal[1] * patch.facing[1] + normal[2] * patch.facing[2];
    if (straight < 0.02) patch.behind += area / patch.area;
    if (straight > closest[id]) [closest[id], patch.spot] = [straight, spot];
  });
  const away = new Float32Array(total).fill(1e6);
  for (const cell of cells) away[cell] = 0;
  spread(size, near, away);
  return { patches, near, away, skin };
}

/** De que mancha é cada triângulo da pintura, para a pessoa escolher clicando. */
export function zonesOf({ points: p, runs }: Paint, { step, from, size: [wide, deep] }: Grid, { near }: Labels): Uint16Array {
  const zones = new Uint16Array(p.length / 9);
  for (const run of runs) {
    for (let i = run.from; i < run.from + run.count; i++) {
      const [x, y, z] = [0, 1, 2].map((k) => Math.round(((p[i * 9 + k] + p[i * 9 + 3 + k] + p[i * 9 + 6 + k]) / 3 - from[k]) / step));
      zones[i] = near[x + wide * (y + deep * z)];
    }
  }
  return zones;
}
