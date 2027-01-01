/** Como a peça gerada fica na mesa: virada, com a base cortada reta, e quanto as paredes dela têm de espessura. */
import { closed } from "./mesh-coat";
import { shave } from "./mesh-cut";
import { extent, type Solid } from "./mesh-file";
import { tintAt, repaint } from "./cut-colors";
import { castAt, type Finder } from "./paint-find";
import type { Cell, Point } from "./paint-tree";

/** Giro qualquer, em quatérnio: x, y, z, w, com a altura em z. */
export type Way = [number, number, number, number];

export function turned({ points, faces }: Solid, [x, y, z, w]: Way): Solid {
  const rows = [
    [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
    [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
    [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
  ];
  const out = new Float32Array(points.length);
  for (let i = 0; i < points.length; i += 3) for (let k = 0; k < 3; k++) out[i + k] = rows[k][0] * points[i] + rows[k][1] * points[i + 1] + rows[k][2] * points[i + 2];
  return { points: out, faces };
}

/** Uma parte, já na posição, com a cor de cada triângulo quando ela é pintada. */
export interface Figure {
  /** Que parte da peça é esta. */
  part: number;
  solid: Solid;
  cells: Cell[] | null;
}
const cornersOf = ({ points, faces }: Solid, face: number) =>
  [0, 1, 2].map((k) => {
    const at = faces[face * 3 + k] * 3;
    return [points[at], points[at + 1], points[at + 2]];
  }) as [Point, Point, Point];

/** Corta a parte na altura `flat` e fica com o de cima, fechado. `null`: ela estava toda embaixo do corte. */
export function level({ part, solid, cells }: Figure, flat: number, core: number): Figure | null {
  const { min, max } = extent(solid.points);
  if (min[2] >= flat) return { part, solid, cells };
  if (max[2] <= flat) return null;
  const whole = closed(solid);
  const cut = shave(whole, flat);
  if (!cut) return null;
  return {
    part,
    solid: cut.solid,
    cells:
      cells &&
      Array.from(cut.from, (face, own): Cell => {
        // A tampa do corte e a dos buracos não vieram da pessoa: ficam com a cor do miolo.
        const cell = face < 0 || face >= cells.length ? core : cells[face];
        if (typeof cell === "number") return cell;
        const corners = cornersOf(cut.solid, own);
        const old = cornersOf(whole, face);
        if (corners.every((corner, k) => corner.every((value, axis) => value === old[k][axis]))) return cell;
        return repaint(...corners, (spot) => tintAt(cell, ...old, spot));
      }),
  };
}

export interface Walls {
  /** Onde a parede foi medida, da mais fina para a mais grossa, um fio de cabelo para fora: x, y, z no tamanho do arquivo. */
  spots: Float32Array;
  /** A espessura em cada um, na mesma ordem. */
  thick: Float32Array;
  /** Quantos pontos foram sorteados, com os que não acharam parede do outro lado. */
  many: number;
}
/** Pontos medidos: com isto, uma área de 0,2% da peça ainda recebe uns cinquenta. */
const PROBES = 24_000;
/** Os dois lados têm de estar quase de costas um para o outro: quina não é parede. */
const BACK = 0.6;

/** Mede a parede atrás de pontos espalhados por igual na superfície. Cada parte é medida sozinha. */
export function wallsOf(parts: { solid: Solid; finder: Finder }[]): Walls {
  const areas = parts.map(({ solid }) => {
    const out = new Float64Array(solid.faces.length / 3);
    for (let face = 0; face < out.length; face++) {
      const [a, b, c] = cornersOf(solid, face);
      out[face] = Math.hypot((b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
    }
    return out;
  });
  const total = areas.reduce((sum, own) => own.reduce((more, area) => more + area, sum), 0);
  const step = total / PROBES;
  const found: { thick: number; spot: Point }[] = [];
  let [due, past, many] = [step / 2, 0, 0];
  parts.forEach(({ solid, finder }, part) => {
    const long = Math.hypot(...extent(solid.points).max);
    areas[part].forEach((area, face) => {
      past += area;
      for (; due < past; due += step) {
        many++;
        const [a, b, c] = cornersOf(solid, face);
        // Sorteio fixo: a mesma peça dá sempre a mesma resposta.
        const u = Math.sqrt((many * 0.754877666) % 1);
        const v = (many * 0.569840291) % 1;
        const spot = [0, 1, 2].map((k) => a[k] * (1 - u) + b[k] * u * (1 - v) + c[k] * u * v) as Point;
        const normal = outOf(a, b, c);
        const hit = castAt(solid, finder, spot, normal.map((value) => -value), true);
        if (!hit) continue;
        const other = outOf(...cornersOf(solid, hit.face));
        if (-(normal[0] * other[0] + normal[1] * other[1] + normal[2] * other[2]) < BACK) continue;
        found.push({ thick: hit.far, spot: spot.map((value, k) => value + normal[k] * long * 0.002) as Point });
      }
    });
  });
  found.sort((a, b) => a.thick - b.thick);
  return { spots: Float32Array.from(found.flatMap(({ spot }) => spot)), thick: Float32Array.from(found, ({ thick }) => thick), many };
}
function outOf(a: Point, b: Point, c: Point): Point {
  const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const size = Math.hypot(x, y, z) || 1;
  return [x / size, y / size, z / size];
}
