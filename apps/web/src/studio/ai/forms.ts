/** As formas da vitrine e da impressão de espera. São contas prontas: aparecem na hora, sem esculpir nada. */
import { BufferAttribute, BufferGeometry } from "three";

export interface Form {
  /** Raio na altura `t`, de 0 a 1, para cada ângulo. A altura da peça vale 1. */
  radius: (t: number, angle: number) => number;
  color: string;
  /** Aberta em cima, como um vaso. */
  open: boolean;
}

const swell = (t: number, at: number, width: number) => Math.exp(-(((t - at) / width) ** 2));

export const FORMS: Form[] = [
  {
    // Vaso de gomos torcidos.
    radius: (t, angle) => (0.17 + 0.15 * swell(t, 0.36, 0.3) + 0.055 * swell(t, 1.02, 0.14)) * (1 + 0.1 * Math.cos(angle * 9 + t * 5.4)),
    color: "#cfc5f2",
    open: true,
  },
  {
    // Chama de três pontas, que gira até fechar.
    radius: (t, angle) => 0.335 * Math.max(0, 1 - t ** 2.4) ** 0.62 * (0.62 + 0.38 * Math.min(1, t * 5 + 0.55)) * (1 + 0.24 * Math.cos(angle * 3 + t * 4.6) + 0.035 * Math.cos(angle * 24 + t * 9)),
    color: "#efe6d8",
    open: false,
  },
  {
    // Ânfora com ondas em diagonal.
    radius: (t, angle) => (0.12 + 0.2 * swell(t, 0.55, 0.27) + 0.06 * swell(t, 0, 0.1)) * (1 + 0.055 * Math.sin(angle * 12 + Math.sin(t * 15) * 1.6)),
    color: "#8f7be0",
    open: true,
  },
];

const ROWS = 150;
const AROUND = 216;
/** A peça inteira, com a base em y = 0. `size` é a altura dela. */
export function formGeometry({ radius, open }: Form, size: number): BufferGeometry {
  // De baixo para cima por fora e, na que é aberta, de volta por dentro até o fundo.
  const path: [number, number][] = [[0, 0]];
  for (let i = 0; i <= ROWS; i++) path.push([1, i / ROWS]);
  if (open) for (let i = ROWS; i >= 8; i -= 2) path.push([0.88, i / ROWS]);
  path.push([0, path[path.length - 1][1]]);
  const wide = AROUND + 1;
  const points = new Float32Array(path.length * wide * 3);
  path.forEach(([share, t], row) => {
    for (let column = 0; column < wide; column++) {
      const angle = ((column % AROUND) / AROUND) * Math.PI * 2;
      const r = share * radius(t, angle) * size;
      points.set([Math.cos(angle) * r, t * size, Math.sin(angle) * r], (row * wide + column) * 3);
    }
  });
  const faces: number[] = [];
  for (let row = 0; row + 1 < path.length; row++) {
    for (let column = 0; column < AROUND; column++) {
      const a = row * wide + column;
      faces.push(a, a + wide, a + 1, a + 1, a + wide, a + wide + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(points, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  // A primeira e a última coluna são o mesmo lugar: com a mesma luz, a emenda some.
  const normal = geometry.getAttribute("normal") as BufferAttribute;
  for (let row = 0; row < path.length; row++) {
    const [a, b] = [row * wide, row * wide + AROUND];
    const [x, y, z] = [normal.getX(a) + normal.getX(b), normal.getY(a) + normal.getY(b), normal.getZ(a) + normal.getZ(b)];
    const length = Math.hypot(x, y, z) || 1;
    for (const at of [a, b]) normal.setXYZ(at, x / length, y / length, z / length);
  }
  return geometry;
}
