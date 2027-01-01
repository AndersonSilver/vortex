/** Achar triângulo depressa: quem está sob o cursor, quem está perto do pincel e quem é da mesma área. */
import type { Solid } from "./mesh-file";
import { reachOf, type Point } from "./paint-tree";

/** Caixas dentro de caixas. Os números de cada uma: caixa em `box`, e em `link` o filho da direita ou o começo e a conta. */
export interface Finder {
  box: Float32Array;
  link: Int32Array;
  order: Uint32Array;
  /** O vizinho de cada lado de cada triângulo, ou -1. */
  near: Int32Array;
}

/** Quem encosta em quem. Aresta com mais de dois triângulos só liga os dois primeiros. */
export function neighbours({ points, faces }: Solid): Int32Array {
  const near = new Int32Array(faces.length).fill(-1);
  let size = 4;
  while (size < faces.length * 1.5) size *= 2;
  const slots = new Int32Array(size).fill(-1);
  const total = points.length / 3;
  const keyAt = (side: number) => {
    const face = side - (side % 3);
    const [a, b] = [faces[side], faces[face + ((side + 1) % 3)]];
    return a < b ? a * total + b : b * total + a;
  };
  for (let side = 0; side < faces.length; side++) {
    const key = keyAt(side);
    let slot = (Math.imul(key % 4294967291, 0x9e3779b1) >>> 7) & (size - 1);
    for (;;) {
      const other = slots[slot];
      if (other < 0) {
        slots[slot] = side;
        break;
      }
      if (keyAt(other) === key) {
        if (near[other] < 0) {
          near[other] = Math.floor(side / 3);
          near[side] = Math.floor(other / 3);
        }
        break;
      }
      slot = (slot + 1) & (size - 1);
    }
  }
  return near;
}

export function finderOf(solid: Solid): Finder {
  const { points, faces } = solid;
  const count = faces.length / 3;
  const order = Uint32Array.from({ length: count }, (_, i) => i);
  const middle = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) middle[i * 3 + k] = (points[faces[i * 3] * 3 + k] + points[faces[i * 3 + 1] * 3 + k] + points[faces[i * 3 + 2] * 3 + k]) / 3;
  const box: number[] = [];
  const link: number[] = [];
  const build = (from: number, to: number) => {
    const at = link.length / 2;
    const [low, high] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
    const [near, far] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
    for (let i = from; i < to; i++) {
      for (let k = 0; k < 3; k++) {
        const own = middle[order[i] * 3 + k];
        if (own < near[k]) near[k] = own;
        if (own > far[k]) far[k] = own;
        for (let corner = 0; corner < 3; corner++) {
          const value = points[faces[order[i] * 3 + corner] * 3 + k];
          if (value < low[k]) low[k] = value;
          if (value > high[k]) high[k] = value;
        }
      }
    }
    box.push(...low, ...high);
    // Folha guarda o começo e a conta; galho guarda só o filho da direita, porque o da esquerda vem logo depois.
    link.push(from, to - from);
    if (to - from <= 6) return;
    const spans = far.map((value, k) => value - near[k]);
    const axis = spans.indexOf(Math.max(...spans));
    const half = (near[axis] + far[axis]) / 2;
    let cut = from;
    for (let i = from; i < to; i++) {
      if (middle[order[i] * 3 + axis] >= half) continue;
      const held = order[i];
      order[i] = order[cut];
      order[cut++] = held;
    }
    if (cut === from || cut === to) cut = (from + to) >> 1;
    build(from, cut);
    link[at * 2] = link.length / 2;
    link[at * 2 + 1] = 0;
    build(cut, to);
  };
  build(0, count);
  return { box: Float32Array.from(box), link: Int32Array.from(link), order, near: neighbours(solid) };
}

/** O primeiro triângulo que a reta encontra pela frente; com `inside`, pelas costas, que é como se vê a parede de dentro da peça. */
export function castAt({ points, faces }: Solid, { box, link, order }: Finder, from: ArrayLike<number>, way: ArrayLike<number>, inside = false): { face: number; far: number } | null {
  let best = Infinity;
  let face = -1;
  const stack = [0];
  while (stack.length) {
    const at = stack.pop()!;
    let [enter, leave] = [0, best];
    for (let k = 0; k < 3; k++) {
      const [one, two] = [(box[at * 6 + k] - from[k]) / way[k], (box[at * 6 + 3 + k] - from[k]) / way[k]];
      if (Number.isNaN(one) || Number.isNaN(two)) continue;
      enter = Math.max(enter, Math.min(one, two));
      leave = Math.min(leave, Math.max(one, two));
    }
    if (enter > leave) continue;
    const count = link[at * 2 + 1];
    if (!count) {
      stack.push(link[at * 2], at + 1);
      continue;
    }
    for (let i = link[at * 2]; i < link[at * 2] + count; i++) {
      const own = order[i];
      const [a, b, c] = [faces[own * 3] * 3, faces[own * 3 + 1] * 3, faces[own * 3 + 2] * 3];
      const [e1x, e1y, e1z] = [points[b] - points[a], points[b + 1] - points[a + 1], points[b + 2] - points[a + 2]];
      const [e2x, e2y, e2z] = [points[c] - points[a], points[c + 1] - points[a + 1], points[c + 2] - points[a + 2]];
      const [px, py, pz] = [way[1] * e2z - way[2] * e2y, way[2] * e2x - way[0] * e2z, way[0] * e2y - way[1] * e2x];
      const det = e1x * px + e1y * py + e1z * pz;
      // Só um dos lados da face conta.
      if ((inside ? -det : det) <= 1e-12) continue;
      const [tx, ty, tz] = [from[0] - points[a], from[1] - points[a + 1], from[2] - points[a + 2]];
      const u = (tx * px + ty * py + tz * pz) / det;
      if (u < 0 || u > 1) continue;
      const [qx, qy, qz] = [ty * e1z - tz * e1y, tz * e1x - tx * e1z, tx * e1y - ty * e1x];
      const v = (way[0] * qx + way[1] * qy + way[2] * qz) / det;
      if (v < 0 || u + v > 1) continue;
      const far = (e2x * qx + e2y * qy + e2z * qz) / det;
      if (far > 0 && far < best) [best, face] = [far, own];
    }
  }
  return face < 0 ? null : { face, far: best };
}

/** Os triângulos cuja caixa encosta nesta. */
export function inBox({ box, link, order }: Finder, low: ArrayLike<number>, high: ArrayLike<number>): number[] {
  const out: number[] = [];
  const stack = [0];
  while (stack.length) {
    const at = stack.pop()!;
    let apart = false;
    for (let k = 0; k < 3; k++) apart ||= box[at * 6 + k] > high[k] || box[at * 6 + 3 + k] < low[k];
    if (apart) continue;
    const count = link[at * 2 + 1];
    if (!count) stack.push(link[at * 2], at + 1);
    else for (let i = link[at * 2]; i < link[at * 2] + count; i++) out.push(order[i]);
  }
  return out;
}

/** Para onde cada face olha. */
export function facesOut({ points, faces }: Solid): Float32Array {
  const out = new Float32Array(faces.length);
  for (let i = 0; i < faces.length; i += 3) {
    const [a, b, c] = [faces[i] * 3, faces[i + 1] * 3, faces[i + 2] * 3];
    const [ux, uy, uz] = [points[b] - points[a], points[b + 1] - points[a + 1], points[b + 2] - points[a + 2]];
    const [vx, vy, vz] = [points[c] - points[a], points[c + 1] - points[a + 1], points[c + 2] - points[a + 2]];
    const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const long = Math.hypot(x, y, z) || 1;
    out.set([x / long, y / long, z / long], i);
  }
  return out;
}

/** As áreas da peça: triângulos vizinhos ficam juntos enquanto a dobra entre eles for menor que o ângulo. */
export function areasOf(near: Int32Array, out: Float32Array, angle: number): { area: Int32Array; from: Uint32Array; faces: Uint32Array } {
  const count = near.length / 3;
  const bend = angle >= 180 ? -2 : Math.cos((angle * Math.PI) / 180);
  const area = new Int32Array(count).fill(-1);
  const faces = new Uint32Array(count);
  const from: number[] = [];
  let used = 0;
  for (let seed = 0; seed < count; seed++) {
    if (area[seed] >= 0) continue;
    const own = from.length;
    from.push(used);
    area[seed] = own;
    faces[used++] = seed;
    for (let at = from[own]; at < used; at++) {
      const face = faces[at];
      for (let k = 0; k < 3; k++) {
        const next = near[face * 3 + k];
        if (next < 0 || area[next] >= 0) continue;
        if (out[face * 3] * out[next * 3] + out[face * 3 + 1] * out[next * 3 + 1] + out[face * 3 + 2] * out[next * 3 + 2] < bend) continue;
        area[next] = own;
        faces[used++] = next;
      }
    }
  }
  return { area, from: Uint32Array.from([...from, used]), faces };
}

/** O triângulo que passa por este ponto, a menos de `slack` mm, entre os que `fits` aceita; -1 se nenhum. */
export function castNear(solid: Solid, finder: Finder, spot: Point, slack: number, fits: (face: number) => boolean): number {
  let [best, least] = [-1, slack * slack];
  for (const face of inBox(finder, spot.map((value) => value - slack), spot.map((value) => value + slack))) {
    if (!fits(face)) continue;
    const [a, b, c] = [0, 1, 2].map((k) => Array.from(solid.points.subarray(solid.faces[face * 3 + k] * 3, solid.faces[face * 3 + k] * 3 + 3)) as Point);
    const far = reachOf(spot, a, b, c);
    if (far <= least) [best, least] = [face, far];
  }
  return best;
}
