/**
 * As partes de uma peça que o gerador já entregou dividida. Cada parte é uma malha do arquivo; quando ele traz uma
 * malha só, cada pedaço que não encosta nos outros.
 */
import { extent, looseEdges, type Paint, type Solid } from "./mesh-file";
import { groups } from "./mesh-measure";

/** De que parte é cada triângulo. As partes vão da maior para a menor. */
export interface Division {
  of: Uint16Array;
  count: number;
}
/** Uma parte pronta para desenhar, com a altura em y, e quantas bocas abertas ela tem. */
export interface PartView {
  points: Float32Array;
  normals: Float32Array;
  faces: Uint32Array;
  mouths: number;
}

/** Mais do que isto ninguém pinta: as sobras ficam com a parte mais perto. */
const MOST = 24;
/** Parte menor que isto, perto da peça inteira, é cisco da malha. */
const CRUMB = 0.02;

const boxOf = ({ points, faces }: Solid, rows: number[]) => {
  const [min, max] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  for (const row of rows) {
    for (let k = 0; k < 9; k++) {
      const value = points[faces[row * 3 + Math.floor(k / 3)] * 3 + (k % 3)];
      if (value < min[k % 3]) min[k % 3] = value;
      if (value > max[k % 3]) max[k % 3] = value;
    }
  }
  return { middle: min.map((low, k) => (low + max[k]) / 2), long: Math.hypot(...min.map((low, k) => max[k] - low)) };
};

/** `seams`: em que triângulo do arquivo cada malha começa. */
export function divide(solid: Solid, seams: number[]): Division {
  const { points, faces, kept } = solid;
  const many = faces.length / 3;
  const found = new Map<number, number[]>();
  const put = (key: number, row: number) => {
    const rows = found.get(key);
    if (rows) rows.push(row);
    else found.set(key, [row]);
  };
  if (seams.length > 1) {
    let mesh = 0;
    for (let row = 0; row < many; row++) {
      const from = kept ? kept[row] : row;
      while (mesh + 1 < seams.length && from >= seams[mesh + 1]) mesh++;
      put(mesh, row);
    }
  } else {
    const kin = groups(points.length / 3, faces, 3);
    for (let row = 0; row < many; row++) put(kin[faces[row * 3]], row);
  }
  const parts = [...found.values()].map((rows) => ({ rows, ...boxOf(solid, rows) })).sort((a, b) => b.long - a.long);
  const { min, max } = extent(points);
  const least = Math.hypot(...min.map((low, k) => max[k] - low)) * CRUMB;
  const whole = Math.max(1, parts.slice(0, MOST).filter(({ long }) => long >= least).length);
  const of = new Uint16Array(many);
  parts.forEach(({ rows, middle }, i) => {
    let part = i;
    if (i >= whole) {
      const away = parts.slice(0, whole).map((other) => Math.hypot(...other.middle.map((value, k) => value - middle[k])));
      part = away.indexOf(Math.min(...away));
    }
    for (const row of rows) of[row] = part;
  });
  return { of, count: whole };
}

/** A peça como uma parte só. */
export const undivided = ({ faces }: Solid): Division => ({ of: new Uint16Array(faces.length / 3), count: 1 });

/** Só os triângulos de uma parte, no mesmo lugar em que estavam. */
export function pull({ points, faces }: Solid, { of }: Division, part: number): Solid {
  const seat = new Int32Array(points.length / 3).fill(-1);
  const [spots, rows]: number[][] = [[], []];
  for (let row = 0; row < of.length; row++) {
    if (of[row] !== part) continue;
    for (let k = 0; k < 3; k++) {
      const at = faces[row * 3 + k];
      if (seat[at] < 0) {
        seat[at] = spots.length / 3;
        spots.push(points[at * 3], points[at * 3 + 1], points[at * 3 + 2]);
      }
      rows.push(seat[at]);
    }
  }
  return { points: new Float32Array(spots), faces: new Uint32Array(rows) };
}

/** Normais macias: a soma das faces vizinhas, cada uma com o peso da sua área. */
export function normalsOf({ points, faces }: Solid): Float32Array {
  const normals = new Float32Array(points.length);
  for (let i = 0; i < faces.length; i += 3) {
    const [a, b, c] = [faces[i] * 3, faces[i + 1] * 3, faces[i + 2] * 3];
    const [ux, uy, uz] = [points[b] - points[a], points[b + 1] - points[a + 1], points[b + 2] - points[a + 2]];
    const [vx, vy, vz] = [points[c] - points[a], points[c + 1] - points[a + 1], points[c + 2] - points[a + 2]];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const at of [a, b, c]) {
      normals[at] += nx;
      normals[at + 1] += ny;
      normals[at + 2] += nz;
    }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const long = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    for (let k = 0; k < 3; k++) normals[i + k] /= long;
  }
  return normals;
}
/** Quantas bocas abertas a malha tem. */
export function mouthsOf(solid: Solid): number {
  const loose = looseEdges(solid);
  if (!loose.length) return 0;
  const rims = groups(solid.points.length / 3, loose, 2);
  return new Set(loose.map((at) => rims[at])).size;
}

export function viewOf(solid: Solid): PartView {
  const points = new Float32Array(solid.points.length);
  for (let i = 0; i < points.length; i += 3) points.set([solid.points[i], solid.points[i + 2], -solid.points[i + 1]], i);
  return { points, normals: normalsOf({ points, faces: solid.faces }), faces: solid.faces.slice(), mouths: mouthsOf(solid) };
}

/** A peça montada com uma cor em cada parte, no formato em que se calcula a troca de filamento. */
export function paintParts({ points, faces }: Solid, { of, count }: Division, tints: number[]): Paint {
  const sizes = new Array<number>(count).fill(0);
  for (const part of of) sizes[part]++;
  let from = 0;
  const runs = sizes.map((size, part) => ({ shell: part, tint: tints[part], from: (from += size) - size, count: size }));
  const next = runs.map((run) => run.from);
  const soup = new Float32Array(faces.length * 3);
  for (let row = 0; row < of.length; row++) {
    const to = next[of[row]]++ * 9;
    for (let k = 0; k < 9; k++) soup[to + k] = points[faces[row * 3 + Math.floor(k / 3)] * 3 + (k % 3)];
  }
  return { points: soup, runs: runs.filter((run) => run.count > 0) };
}
