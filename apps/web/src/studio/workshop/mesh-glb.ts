/**
 * Lê um GLB. `readGlb` traz só a forma: pontos e triângulos, já com a posição de cada parte. No GLB a altura é o y e
 * a medida é o metro; aqui sai com a altura em z e em milímetros. `seams` diz em que triângulo cada malha começa.
 * `readSkin` traz a cor da textura em qualquer ponto de um triângulo.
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
  meshes?: { primitives: { attributes: { POSITION?: number; TEXCOORD_0?: number }; indices?: number; mode?: number; material?: number }[] }[];
  accessors?: Accessor[];
  bufferViews?: { byteOffset?: number; byteLength?: number; byteStride?: number }[];
  materials?: { pbrMetallicRoughness?: { baseColorTexture?: { index: number }; baseColorFactor?: number[] } }[];
  textures?: { source?: number; extensions?: { EXT_texture_webp?: { source: number } } }[];
  images?: { bufferView?: number; mimeType?: string }[];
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

type Reader = { count: number; at: (item: number, part: number) => number };
interface Patch {
  place: Matrix;
  points: Reader;
  order: Reader | null;
  uvs: Reader | null;
  material: number | undefined;
}
/** Parte espelhada troca o lado de fora: a volta do triângulo se inverte junto. */
const mirrors = ([a, b, c, , d, e, f, , g, h, i]: Matrix) => a * (e * i - f * h) - d * (b * i - c * h) + g * (b * f - c * e) < 0;
const TURN = [0, 2, 1];

function openGlb(bytes: Uint8Array): { file: Scene; body: number; patches: Patch[] } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 28 || view.getUint32(0, true) !== 0x46546c67) throw new MeshProblem(BAD);
  const head = view.getUint32(12, true);
  const file = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + head))) as Scene;
  // Comprimida: os números não estão no arquivo do jeito comum.
  if (file.extensionsRequired?.some((name) => /draco|meshopt|quantization/i.test(name))) throw new MeshProblem(BAD);
  const body = 20 + head + 8;

  /** Leitor de um conjunto de números: `part` é qual dos números de cada item. */
  const reader = (index: number, width: number): Reader => {
    const { bufferView, byteOffset = 0, componentType, count } = file.accessors![index];
    const { byteOffset: start = 0, byteStride } = file.bufferViews![bufferView ?? -1] ?? {};
    const size = SIZES[componentType];
    if (bufferView === undefined || !size) throw new MeshProblem(BAD);
    const step = byteStride ?? size * width;
    const from = body + start + byteOffset;
    const read = componentType === 5126 ? (at: number) => view.getFloat32(at, true) : size === 4 ? (at: number) => view.getUint32(at, true) : size === 2 ? (at: number) => view.getUint16(at, true) : (at: number) => view.getUint8(at);
    return { count, at: (item: number, part: number) => read(from + item * step + part * size) };
  };

  const patches: Patch[] = [];
  const walk = (index: number, above: Matrix) => {
    const node = file.nodes![index];
    const place = times(above, placeOf(node));
    for (const { attributes, indices, material, mode = 4 } of node.mesh === undefined ? [] : file.meshes![node.mesh].primitives) {
      if (mode === 4 && attributes.POSITION !== undefined) patches.push({ place, points: reader(attributes.POSITION, 3), order: indices === undefined ? null : reader(indices, 1), uvs: attributes.TEXCOORD_0 === undefined ? null : reader(attributes.TEXCOORD_0, 2), material });
    }
    node.children?.forEach((child) => walk(child, place));
  };
  file.scenes?.[file.scene ?? 0]?.nodes?.forEach((index) => walk(index, SAME));
  return { file, body, patches };
}

export function readGlb(bytes: Uint8Array): { soup: Float32Array; seams: number[] } {
  const { patches } = openGlb(bytes);
  const corners = patches.reduce((sum, { points, order }) => sum + (order ?? points).count, 0);
  if (corners / 3 > MAX_TRIANGLES) throw new MeshProblem("A peça tem triângulos demais para abrir no navegador.");
  const soup = new Float32Array(corners * 3);
  const seams: number[] = [];
  let used = 0;
  for (const { place, points, order } of patches) {
    seams.push(used / 9);
    const mirrored = mirrors(place);
    const { count } = order ?? points;
    for (let n = 0; n < count; n++) {
      const corner = mirrored ? n - (n % 3) + TURN[n % 3] : n;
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

/** Lado maior com que a textura é lida: mais que isto é grão, e o grão vira respingo na separação. */
const SKIN_SIDE = 1024;
async function pixelsOf(bytes: Uint8Array, type: string): Promise<ImageData> {
  const picture = await createImageBitmap(new Blob([bytes as BlobPart], { type }));
  const shrink = Math.min(1, SKIN_SIDE / Math.max(picture.width, picture.height));
  const [width, height] = [picture.width, picture.height].map((side) => Math.max(1, Math.round(side * shrink)));
  const context = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true })!;
  context.drawImage(picture, 0, 0, width, height);
  picture.close();
  return context.getImageData(0, 0, width, height);
}

/** A cor, de 0 a 255, no ponto de pesos `u`, `v` e `w` dos três cantos de um triângulo do arquivo. */
export type Skin = (face: number, u: number, v: number, w: number, into: Float32Array) => void;
/** `null`: a peça não tem textura. Os triângulos e os cantos vêm na mesma ordem de `readGlb`. */
export async function readSkin(bytes: Uint8Array): Promise<Skin | null> {
  const { file, body, patches } = openGlb(bytes);
  const pictures = new Map<number, ImageData>();
  const skins: { from: number; picture: ImageData | null; tint: number[]; uvs: Float32Array }[] = [];
  let from = 0;
  for (const { place, points, order, uvs, material } of patches) {
    const { baseColorTexture, baseColorFactor = [1, 1, 1] } = file.materials?.[material ?? -1]?.pbrMetallicRoughness ?? {};
    const texture = baseColorTexture && file.textures?.[baseColorTexture.index];
    const source = texture && (texture.extensions?.EXT_texture_webp?.source ?? texture.source);
    const image = source === undefined ? undefined : file.images?.[source];
    const view = image?.bufferView === undefined ? undefined : file.bufferViews?.[image.bufferView];
    if (source !== undefined && view && uvs && !pictures.has(source)) {
      const start = body + (view.byteOffset ?? 0);
      pictures.set(source, await pixelsOf(bytes.slice(start, start + (view.byteLength ?? 0)), image?.mimeType ?? "image/png"));
    }
    const { count } = order ?? points;
    const spots = new Float32Array(uvs ? count * 2 : 0);
    const mirrored = mirrors(place);
    for (let n = 0; uvs && n < count; n++) {
      const corner = mirrored ? n - (n % 3) + TURN[n % 3] : n;
      const item = order ? order.at(corner, 0) : corner;
      spots[n * 2] = uvs.at(item, 0);
      spots[n * 2 + 1] = uvs.at(item, 1);
    }
    // O fator vem em luz, e a textura em tela.
    skins.push({ from, picture: (source !== undefined && uvs && pictures.get(source)) || null, tint: baseColorFactor.slice(0, 3).map((value) => Math.max(0, value) ** (1 / 2.2)), uvs: spots });
    from += count / 3;
  }
  if (!pictures.size) return null;
  let last = 0;
  return (face, u, v, w, into) => {
    if (face < skins[last].from) last = 0;
    while (last + 1 < skins.length && face >= skins[last + 1].from) last++;
    const { from: first, picture, tint, uvs } = skins[last];
    let at = -1;
    if (picture) {
      const k = (face - first) * 6;
      const [x, y] = [uvs[k] * u + uvs[k + 2] * v + uvs[k + 4] * w, uvs[k + 1] * u + uvs[k + 3] * v + uvs[k + 5] * w];
      const column = Math.min(picture.width - 1, Math.floor((x - Math.floor(x)) * picture.width));
      at = (column + picture.width * Math.min(picture.height - 1, Math.floor((y - Math.floor(y)) * picture.height))) * 4;
    }
    for (let k = 0; k < 3; k++) into[k] = (at < 0 ? 255 : picture!.data[at + k]) * tint[k];
  };
}
