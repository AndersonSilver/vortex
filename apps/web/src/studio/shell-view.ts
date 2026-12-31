/**
 * A malha pronta que vem do servidor, só para a tela. Ela tem menos triângulos que a do arquivo, com um
 * desvio que não aparece em pixel nenhum, e viaja apertada: uma caneca inteira cabe em cerca de 1 MB.
 * Quem aperta é o `maker/shell-view.ts`.
 */
import { MeshoptDecoder } from "meshoptimizer/decoder";
import type { Shell } from "./mug";
import { lit } from "./sculpt";

/** Cabeçalho: pontos, índices, bytes das posições, bytes das direções, x, y e z do canto e o passo da régua. */
export const VIEW_HEAD = 32;
/** Bytes por ponto: x, y, z e se ele fica numa quina, em 16 bits cada. */
export const VIEW_STRIDE = 8;

export async function openView(file: ArrayBuffer): Promise<Shell> {
  await MeshoptDecoder.ready;
  const head = new DataView(file);
  const [count, corners, places, ways] = [0, 4, 8, 12].map((at) => head.getUint32(at, true));
  const [x, y, z, step] = [16, 20, 24, 28].map((at) => head.getFloat32(at, true));
  const bytes = new Uint8Array(file);
  const [packed, turned, faces] = [new Uint16Array(count * 4), new Int16Array(count * 4), new Uint32Array(corners)];
  MeshoptDecoder.decodeVertexBuffer(new Uint8Array(packed.buffer), count, VIEW_STRIDE, bytes.subarray(VIEW_HEAD, VIEW_HEAD + places));
  MeshoptDecoder.decodeVertexBuffer(new Uint8Array(turned.buffer), count, VIEW_STRIDE, bytes.subarray(VIEW_HEAD + places, VIEW_HEAD + places + ways), "OCTAHEDRAL");
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(faces.buffer), corners, 4, bytes.subarray(VIEW_HEAD + places + ways));
  const [points, normals] = [new Float32Array(count * 3), new Float32Array(count * 3)];
  const corner = [x, y, z];
  for (let i = 0; i < count; i++) {
    const edge = packed[i * 4 + 3];
    for (let axis = 0; axis < 3; axis++) {
      points[i * 3 + axis] = corner[axis] + packed[i * 4 + axis] * step;
      normals[i * 3 + axis] = edge ? 0 : turned[i * 4 + axis] / 32767;
    }
  }
  return lit({ points, faces, normals });
}
