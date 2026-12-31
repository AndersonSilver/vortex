/** Prepara a malha que a tela mostra: menos triângulos e tudo apertado. Quem abre é o `src/studio/shell-view.ts`. */
import { MeshoptEncoder } from "meshoptimizer/encoder";
import { MeshoptSimplifier } from "meshoptimizer/simplifier";
import type { Shell } from "../src/studio/mug";
import { VIEW_HEAD, VIEW_STRIDE } from "../src/studio/shell-view";

/** Até quanto a superfície pode sair do lugar, em mm: menos que meio pixel com a peça enchendo uma tela grande. */
const ERROR = 0.03;
/** Quanto pesa mudar a direção da luz num ponto. */
const SHADE = 0.1;
/** A régua das posições tem 14 bits: passos de menos de 0,01 mm numa caneca. */
const TICKS = 2 ** 14 - 1;
const WAY_BITS = 10;

/** Ponto de quina não tem uma direção só: ele vai marcado, e a luz dele é decidida na tela, face a face. */
export async function packView({ points, faces, normals }: Shell): Promise<Uint8Array | null> {
  if (!normals || !faces.length) return null;
  await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
  const [placed, corners] = [Float32Array.from(points), Uint32Array.from(faces)];
  const kept = MeshoptSimplifier.simplifyWithAttributes(corners, placed, 3, normals, 3, [SHADE, SHADE, SHADE], null, 0, ERROR, ["ErrorAbsolute"])[0].slice();
  const [order, count] = MeshoptEncoder.reorderMesh(kept, true, true);

  const [low, high] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  for (let i = 0; i < placed.length; i++) {
    if (placed[i] < low[i % 3]) low[i % 3] = placed[i];
    if (placed[i] > high[i % 3]) high[i % 3] = placed[i];
  }
  const step = Math.max(...high.map((value, axis) => value - low[axis])) / TICKS;
  const [places, ways] = [new Uint16Array(count * 4), new Float32Array(count * 4)];
  // Direção nenhuma o formato não guarda: o que vai no lugar é para cima, e quem abre olha a marca.
  const isEdge = (i: number) => !normals[i * 3] && !normals[i * 3 + 1] && !normals[i * 3 + 2];
  for (let i = 0; i < order.length; i++) {
    const to = order[i];
    // Ponto que nenhum triângulo usa mais.
    if (to >= count) continue;
    for (let axis = 0; axis < 3; axis++) {
      places[to * 4 + axis] = Math.round((placed[i * 3 + axis] - low[axis]) / step);
      ways[to * 4 + axis] = normals[i * 3 + axis];
    }
    if (isEdge(i)) places[to * 4 + 3] = ways[to * 4 + 2] = 1;
  }
  const parts = [
    MeshoptEncoder.encodeVertexBuffer(new Uint8Array(places.buffer), count, VIEW_STRIDE),
    MeshoptEncoder.encodeVertexBuffer(MeshoptEncoder.encodeFilterOct(ways, count, VIEW_STRIDE, WAY_BITS), count, VIEW_STRIDE),
    MeshoptEncoder.encodeIndexBuffer(new Uint8Array(kept.buffer), kept.length, 4),
  ];
  const file = new Uint8Array(VIEW_HEAD + parts.reduce((sum, part) => sum + part.length, 0));
  const head = new DataView(file.buffer);
  [count, kept.length, parts[0].length, parts[1].length].forEach((value, i) => head.setUint32(i * 4, value, true));
  [...low, step].forEach((value, i) => head.setFloat32(16 + i * 4, value, true));
  let at = VIEW_HEAD;
  for (const part of parts) {
    file.set(part, at);
    at += part.length;
  }
  return file;
}
