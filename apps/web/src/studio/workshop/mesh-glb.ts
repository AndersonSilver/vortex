/**
 * Lê só a forma de um GLB: pontos e triângulos, já com a posição de cada parte. No GLB a altura é o y e a medida
 * é o metro; aqui sai com a altura em z e em milímetros. `seams` diz em que triângulo cada malha começa. As cores e a textura ficam com quem desenha a prévia.
 */
import { MAX_TRIANGLES, MeshProblem } from "./mesh-file";

interface Accessor {
  bufferView?: number;
  byteOffset?: number;
  componentType: number;
  count: number;
}
interface Node {
  mesh?: number;
  children?: number[];
  matrix?: number[];
  translation?: number[];
  rotation?: number[];
  scale?: number[];
}
interface Scene {
  scene?: number;
  scenes?: { nodes?: number[] }[];
  nodes?: Node[];
  meshes?: { primitives: { attributes: { POSITION?: number }; indices?: number; mode?: number }[] }[];
  accessors?: Accessor[];
  bufferViews?: { byteOffset?: number; byteStride?: number }[];
  extensionsRequired?: string[];
}
/** Matriz 4×4 por colunas, como no arquivo. */
type Matrix = number[];
const SAME: Matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const times = (a: Matrix, b: Matrix): Matrix => b.map((_, i) => [0, 1, 2, 3].reduce((sum, k) => sum + a[k * 4 + (i % 4)] * b[Math.floor(i / 4) * 4 + k], 0));

function placeOf({ matrix, translation: [x, y, z] = [0, 0, 0], rotation: [a, b, c, d] = [0, 0, 0, 1], scale: [u, v, w] = [1, 1, 1] }: Node): Matrix {
  if (matrix) return matrix;
  return [
    (1 - 2 * (b * b + c * c)) * u, 2 * (a * b + c * d) * u, 2 * (a * c - b * d) * u, 0,
    2 * (a * b - c * d) * v, (1 - 2 * (a * a + c * c)) * v, 2 * (b * c + a * d) * v, 0,
    2 * (a * c + b * d) * w, 2 * (b * c - a * d) * w, (1 - 2 * (a * a + b * b)) * w, 0,
    x, y, z, 1,
  ];
}

const BAD = "A peça veio num formato que não consigo abrir.";
const SIZES: Record<number, number> = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 };

export function readGlb(bytes: Uint8Array): { soup: Float32Array; seams: number[] } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 28 || view.getUint32(0, true) !== 0x46546c67) throw new MeshProblem(BAD);
  const head = view.getUint32(12, true);
  const file = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + head))) as Scene;
  // Comprimida: os números não estão no arquivo do jeito comum.
  if (file.extensionsRequired?.some((name) => /draco|meshopt|quantization/i.test(name))) throw new MeshProblem(BAD);
  const body = 20 + head + 8;

  /** Leitor de um conjunto de números: `part` é qual dos números de cada item. */
  const reader = (index: number, width: number) => {
    const { bufferView, byteOffset = 0, componentType, count } = file.accessors![index];
    const { byteOffset: start = 0, byteStride } = file.bufferViews![bufferView ?? -1] ?? {};
    const size = SIZES[componentType];
    if (bufferView === undefined || !size) throw new MeshProblem(BAD);
    const step = byteStride ?? size * width;
    const from = body + start + byteOffset;
    const read = componentType === 5126 ? (at: number) => view.getFloat32(at, true) : size === 4 ? (at: number) => view.getUint32(at, true) : size === 2 ? (at: number) => view.getUint16(at, true) : (at: number) => view.getUint8(at);
    return { count, at: (item: number, part: number) => read(from + item * step + part * size) };
  };

  const pieces: { place: Matrix; points: ReturnType<typeof reader>; order: ReturnType<typeof reader> | null }[] = [];
  const walk = (index: number, above: Matrix) => {
    const node = file.nodes![index];
    const place = times(above, placeOf(node));
    for (const { attributes, indices, mode = 4 } of node.mesh === undefined ? [] : file.meshes![node.mesh].primitives) {
      if (mode === 4 && attributes.POSITION !== undefined) pieces.push({ place, points: reader(attributes.POSITION, 3), order: indices === undefined ? null : reader(indices, 1) });
    }
    node.children?.forEach((child) => walk(child, place));
  };
  file.scenes?.[file.scene ?? 0]?.nodes?.forEach((index) => walk(index, SAME));

  const corners = pieces.reduce((sum, { points, order }) => sum + (order ?? points).count, 0);
  if (corners / 3 > MAX_TRIANGLES) throw new MeshProblem("A peça tem triângulos demais para abrir no navegador.");
  const soup = new Float32Array(corners * 3);
  const seams: number[] = [];
  let used = 0;
  for (const { place, points, order } of pieces) {
    seams.push(used / 9);
    // Parte espelhada troca o lado de fora: a volta do triângulo se inverte junto.
    const [a, b, c, , d, e, f, , g, h, i] = place;
    const mirrored = a * (e * i - f * h) - d * (b * i - c * h) + g * (b * f - c * e) < 0;
    const { count } = order ?? points;
    for (let n = 0; n < count; n++) {
      const corner = mirrored ? n - (n % 3) + [0, 2, 1][n % 3] : n;
      const item = order ? order.at(corner, 0) : corner;
      const [x, y, z] = [points.at(item, 0), points.at(item, 1), points.at(item, 2)];
      const to = (row: number) => (place[row] * x + place[4 + row] * y + place[8 + row] * z + place[12 + row]) * 1000;
      soup[used++] = to(0);
      soup[used++] = -to(2);
      soup[used++] = to(1);
    }
  }
  return { soup, seams };
}
