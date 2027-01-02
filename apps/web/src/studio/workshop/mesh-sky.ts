/** Quanto do céu cada triângulo enxerga: é o que separa a tinta escura da sombra que o gerador pinta nas dobras. */
import { extent, type Solid } from "./mesh-file";

const DIRECTIONS = 28;
const GRID = 320;
/** O que vem de baixo ilumina pouco, e a base, encostada na mesa, não vê nada: até esta altura, em relação ao tamanho da peça. */
const GROUND = 0.3;
const TABLE = 0.01;

/** De 0, escondido, a 1, aberto. Olha a peça de vários lados e vê quem aparece em cada um. */
export function skyOf({ points, faces }: Solid, out: Float32Array, middle: Float32Array): Float32Array {
  const many = faces.length / 3;
  const [seen, all] = [new Float32Array(many), new Float32Array(many)];
  const corners = points.length / 3;
  const [xs, ys, zs] = [new Float32Array(corners), new Float32Array(corners), new Float32Array(corners)];
  const { min, max } = extent(points);
  const center = [0, 1, 2].map((k) => (min[k] + max[k]) / 2);
  const round = Math.hypot(...center.map((value, k) => max[k] - value)) || 1;
  const scale = GRID / 2 / round;
  const floor = min[2] + round * 2 * TABLE;
  const depth = new Float32Array(GRID * GRID);
  for (let way = 0; way < DIRECTIONS; way++) {
    const up = 1 - (2 * (way + 0.5)) / DIRECTIONS;
    const flat = Math.sqrt(1 - up * up);
    const [wx, wy, wz] = [Math.cos(way * 2.399963) * flat, Math.sin(way * 2.399963) * flat, up];
    const weight = up < 0 ? GROUND : 1;
    // Os dois eixos da tela de quem olha desta direção.
    const long = Math.hypot(wx, wy) || 1;
    const [ux, uy] = [-wy / long, wx / long];
    const [vx, vy, vz] = [-wz * uy, wz * ux, wx * uy - wy * ux];
    for (let i = 0; i < corners; i++) {
      const [x, y, z] = [points[i * 3] - center[0], points[i * 3 + 1] - center[1], points[i * 3 + 2] - center[2]];
      xs[i] = (x * ux + y * uy) * scale + GRID / 2;
      ys[i] = (x * vx + y * vy + z * vz) * scale + GRID / 2;
      zs[i] = x * wx + y * wy + z * wz;
    }
    depth.fill(-Infinity);
    for (let face = 0; face < many; face++) {
      if (wx * out[face * 3] + wy * out[face * 3 + 1] + wz * out[face * 3 + 2] <= 0) continue;
      const [a, b, c] = [faces[face * 3], faces[face * 3 + 1], faces[face * 3 + 2]];
      const [ax, ay, bx, by, cx, cy] = [xs[a], ys[a], xs[b], ys[b], xs[c], ys[c]];
      const whole = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (!whole) continue;
      const [left, right] = [Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), Math.min(GRID - 1, Math.floor(Math.max(ax, bx, cx) - 0.5))];
      const [low, high] = [Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), Math.min(GRID - 1, Math.floor(Math.max(ay, by, cy) - 0.5))];
      for (let y = low; y <= high; y++) {
        for (let x = left; x <= right; x++) {
          const s = ((x + 0.5 - ax) * (cy - ay) - (y + 0.5 - ay) * (cx - ax)) / whole;
          const t = ((bx - ax) * (y + 0.5 - ay) - (by - ay) * (x + 0.5 - ax)) / whole;
          if (s < 0 || t < 0 || s + t > 1) continue;
          const z = zs[a] + s * (zs[b] - zs[a]) + t * (zs[c] - zs[a]);
          if (z > depth[y * GRID + x]) depth[y * GRID + x] = z;
        }
      }
    }
    for (let face = 0; face < many; face++) {
      const facing = wx * out[face * 3] + wy * out[face * 3 + 1] + wz * out[face * 3 + 2];
      if (facing <= 0) continue;
      all[face] += facing;
      const [x, y, z] = [middle[face * 3] - center[0], middle[face * 3 + 1] - center[1], middle[face * 3 + 2] - center[2]];
      const column = Math.min(GRID - 1, Math.max(0, Math.floor((x * ux + y * uy) * scale + GRID / 2)));
      const row = Math.min(GRID - 1, Math.max(0, Math.floor((x * vx + y * vy + z * vz) * scale + GRID / 2)));
      // A folga cresce com a inclinação: um quadradinho da grade cobre mais altura na parede de lado.
      const slack = (1.5 * Math.sqrt(Math.max(0, 1 - facing * facing))) / Math.max(0.15, facing) / scale + 0.006 * round;
      const resting = up < 0 && middle[face * 3 + 2] < floor;
      if (!resting && x * wx + y * wy + z * wz >= depth[row * GRID + column] - slack) seen[face] += facing * weight;
    }
  }
  return seen.map((value, face) => (all[face] ? value / all[face] : 0));
}
