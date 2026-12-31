/** O que se sabe de uma malha sem abrir o fatiador: tamanho, volume, furos, suporte e onde ela cabe. */
import { packPlates, type MaterialKey } from "../../lib/bambu-project";
import { estimate } from "../estimate";
import { extent, looseEdges, type Solid } from "./mesh-file";

export type Axis = 0 | 1 | 2;

export interface Report {
  size: [number, number, number];
  triangles: number;
  /** cm³ */
  volume: number;
  /** cm² */
  surface: number;
  /** Pontas de cada aresta aberta: x, y, z de um lado e do outro, em mm. */
  holes: Float32Array;
  /** Quantas bocas abertas essas arestas formam. */
  mouths: number;
  /** Pedaços que não se tocam. */
  bodies: number;
  /** Área que fica no ar, a mais de 45 graus, em cm². */
  overhang: number;
  /** Área que encosta na mesa, em cm². */
  contact: number;
  grams: number;
  hours: number;
}

/** Quem é ligado a quem: devolve o grupo de cada ponto. */
export function groups(count: number, links: ArrayLike<number>, step: 2 | 3): Int32Array {
  const parent = new Int32Array(count).map((_, i) => i);
  const root = (i: number) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  for (let i = 0; i < links.length; i += step) for (let k = 1; k < step; k++) parent[root(links[i + k])] = root(links[i]);
  return parent.map((_, i) => root(i));
}

export function measureMesh(solid: Solid, material: MaterialKey, infill: number): Report {
  const { points, faces } = solid;
  const { min, max } = extent(points);
  let [volume, surface, overhang, contact] = [0, 0, 0, 0];
  for (let i = 0; i < faces.length; i += 3) {
    const [a, b, c] = [faces[i] * 3, faces[i + 1] * 3, faces[i + 2] * 3];
    const [ax, ay, az] = [points[a], points[a + 1], points[a + 2]];
    const [ux, uy, uz, vx, vy, vz] = [points[b] - ax, points[b + 1] - ay, points[b + 2] - az, points[c] - ax, points[c + 1] - ay, points[c + 2] - az];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const area = Math.hypot(nx, ny, nz) / 2;
    volume += (ax * nx + ay * ny + az * nz) / 6;
    surface += area;
    if (nz < -area * 2 * 0.7072) {
      if (Math.max(az, points[b + 2], points[c + 2]) < min[2] + 0.25) contact += area;
      else overhang += area;
    }
  }
  const loose = looseEdges(solid);
  const holes = new Float32Array(loose.length * 3);
  loose.forEach((at, i) => holes.set(points.subarray(at * 3, at * 3 + 3), i * 3));
  const total = points.length / 3;
  const size: Report["size"] = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
  const rims = loose.length ? groups(total, loose, 2) : null;
  const kin = groups(total, faces, 3);
  // A conta de peso lê uma peça assentada na mesa, com o canto em (0, 0).
  const vertices = Array.from(points, (value, i) => value - min[i % 3]);
  const packing = packPlates([{ width: size[0], depth: size[1], colors: ["#FFFFFF"], touches: () => true }], Math.max(256, size[0] + 1, size[1] + 1));
  const { grams, hours } = estimate([{ name: "", parts: [{ name: "", colorHex: "#FFFFFF", vertices, triangles: Array.from(faces) }], support: overhang > contact * 0.25 && overhang > 150 }], packing, material, infill);
  return {
    size,
    triangles: faces.length / 3,
    volume: Math.abs(volume) / 1000,
    surface: surface / 100,
    holes,
    mouths: rims ? new Set(loose.map((at) => rims[at])).size : 0,
    bodies: new Set(faces.length ? Array.from(faces, (at) => kin[at]) : []).size,
    overhang: overhang / 100,
    contact: contact / 100,
    grams,
    hours,
  };
}

/** Gira de quarto em quarto de volta e assenta de novo. */
export function turnSolid({ points, faces }: Solid, axis: Axis): Solid {
  const [b, c] = [((axis + 1) % 3) as Axis, ((axis + 2) % 3) as Axis];
  const out = new Float32Array(points.length);
  for (let i = 0; i < points.length; i += 3) {
    out[i + axis] = points[i + axis];
    out[i + b] = -points[i + c];
    out[i + c] = points[i + b];
  }
  return { points: out, faces };
}

export interface Machine {
  name: string;
  bed: [number, number, number];
}
export const MACHINES: Machine[] = [
  { name: "Bambu A1 mini", bed: [180, 180, 180] },
  { name: "Bambu A1, P1S e X1C", bed: [256, 256, 256] },
  { name: "Ender 3", bed: [220, 220, 250] },
  { name: "Creality K1", bed: [220, 220, 250] },
];

/** Cabe na mesa? `turn`: só girada, e em quantos graus. */
export function fitOf([x, y, z]: [number, number, number], [bx, by, bz]: [number, number, number]): { fits: boolean; turn: number } {
  if (z > bz) return { fits: false, turn: 0 };
  for (let turn = 0; turn <= 90; turn += 1) {
    const [sin, cos] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)];
    if (x * cos + y * sin <= bx + 1e-3 && x * sin + y * cos <= by + 1e-3) return { fits: true, turn };
  }
  return { fits: false, turn: 0 };
}
