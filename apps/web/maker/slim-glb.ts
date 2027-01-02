/**
 * Alivia o GLB que vem do gerador. Ele manda 1,5 milhão de triângulos, e o Bambu Studio avisa que a peça é pesada a
 * partir de 1 milhão. Triângulo sai só de onde a superfície é lisa, e os pontos que ficam não mudam de lugar: as
 * normais, a textura e a divisão em partes continuam valendo.
 */
import { MeshoptSimplifier } from "meshoptimizer/simplifier";
import { around, torn, volume } from "./lighter";

/** Peça com até isto de triângulos fica como veio. */
const LIGHT = 500_000;
/** Quanto a superfície pode sair do lugar, em relação ao lado maior: 0,012 mm numa peça de 100 mm. Só vai ao próximo valor a peça que continuar pesada. */
const ERRORS = [0.00012, 0.00024, 0.00048];
const ROUNDS = 8;
/** Peso da textura na conta: sem ele, o desenho escorrega onde a superfície é lisa. */
const SKIN = 0.1;

interface Accessor {
  bufferView?: number;
  byteOffset?: number;
  componentType: number;
  count: number;
  type: string;
  min?: number[];
  max?: number[];
  normalized?: boolean;
  sparse?: unknown;
}
interface View {
  buffer: number;
  byteOffset?: number;
  byteLength: number;
  byteStride?: number;
  target?: number;
}
interface Primitive {
  attributes: Record<string, number>;
  indices?: number;
  mode?: number;
  material?: number;
  targets?: unknown;
}
interface Scene {
  accessors?: Accessor[];
  bufferViews?: View[];
  buffers?: { byteLength: number; uri?: string }[];
  meshes?: { primitives: Primitive[] }[];
  images?: { bufferView?: number }[];
  materials?: { pbrMetallicRoughness?: { baseColorTexture?: unknown } }[];
  animations?: unknown[];
  skins?: unknown[];
  extensionsRequired?: string[];
}
const WIDE: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const BYTES: Record<number, number> = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const FLOAT = 5126;

/** O primeiro ponto que aparece em cada lugar. Na emenda da textura o mesmo lugar tem mais de um ponto. */
function welded(points: Float32Array): Uint32Array {
  const bits = new Uint32Array(points.map((value) => value + 0).buffer);
  const count = points.length / 3;
  let size = 1;
  while (size < count * 2) size *= 2;
  const table = new Int32Array(size).fill(-1);
  const first = new Uint32Array(count);
  for (let i = 0; i < count; i++) {
    const [x, y, z] = [bits[i * 3], bits[i * 3 + 1], bits[i * 3 + 2]];
    let hash = Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca6b) ^ Math.imul(z, 0xc2b2ae35);
    hash ^= hash >>> 15;
    let slot = hash & (size - 1);
    while (table[slot] >= 0) {
      const other = table[slot];
      if (bits[other * 3] === x && bits[other * 3 + 1] === y && bits[other * 3 + 2] === z) break;
      slot = (slot + 1) & (size - 1);
    }
    if (table[slot] < 0) table[slot] = i;
    first[i] = table[slot];
  }
  return first;
}

/** Menos triângulos na mesma forma. Se a malha não fechar como antes, volta a que veio. */
function thin(points: Float32Array, faces: Uint32Array, uvs: Float32Array | null, error: number): Uint32Array {
  const first = welded(points);
  const solid = (of: Uint32Array) => of.map((i) => first[i]);
  const whole = solid(faces);
  const given = torn(whole);
  const lock = new Uint8Array(points.length / 3);
  const hold = (spots: Set<number>) => {
    if (!spots.size) return;
    const near = around(whole, spots);
    for (let i = 0; i < lock.length; i++) if (near.has(first[i])) lock[i] = 1;
  };
  // Aresta que já chegou estranha fica como veio: aqui só não se cria outra.
  hold(given);
  const skin = uvs ?? new Float32Array(points.length / 3);
  for (let round = 0; round < ROUNDS; round++) {
    const fewer = MeshoptSimplifier.simplifyWithAttributes(faces, points, 3, skin, uvs ? 2 : 1, uvs ? [SKIN, SKIN] : [0], lock, 0, error, ["ErrorAbsolute"])[0];
    const left = solid(fewer);
    const knots = new Set([...torn(left)].filter((spot) => !given.has(spot)));
    if (!knots.size) return fewer.length && Math.abs(volume(points, left) / volume(points, whole) - 1) < 0.005 ? fewer : faces;
    // Em dobra apertada duas paredes encostam na mesma aresta: o trecho fica travado, e o resto é aliviado de novo.
    hold(knots);
  }
  return faces;
}

/** O GLB mais leve, ou `null` quando ele já é leve ou traz algo que não se sabe aliviar. */
export async function slimGlb(bytes: Uint8Array): Promise<Uint8Array | null> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const head = view.getUint32(12, true);
  const file = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + head))) as Scene;
  const body = 20 + head + 8;
  const { accessors = [], bufferViews = [], meshes = [] } = file;
  const primitives = meshes.flatMap((mesh) => mesh.primitives);
  const known = ({ attributes, indices, mode = 4, targets }: Primitive) =>
    mode === 4 && !targets && indices !== undefined && accessors[attributes.POSITION]?.componentType === FLOAT && [indices, ...Object.values(attributes)].every((at) => accessors[at].bufferView !== undefined && !accessors[at].sparse && WIDE[accessors[at].type]) && Object.values(attributes).every((at) => (BYTES[accessors[at].componentType] * WIDE[accessors[at].type]) % 4 === 0);
  if (file.extensionsRequired?.length || file.animations?.length || file.skins?.length || file.buffers?.length !== 1 || !primitives.every(known)) return null;
  const triangles = primitives.reduce((sum, { indices }) => sum + accessors[indices!].count / 3, 0);
  if (triangles <= LIGHT) return null;
  await MeshoptSimplifier.ready;

  /** Os bytes de um conjunto de números, um item depois do outro. */
  const packed = (index: number, only?: Uint32Array): Uint8Array => {
    const { bufferView, byteOffset = 0, componentType, count, type } = accessors[index];
    const { byteOffset: start = 0, byteStride } = bufferViews[bufferView!];
    const item = BYTES[componentType] * WIDE[type];
    const from = body + start + byteOffset;
    const many = only?.length ?? count;
    const data = new Uint8Array(many * item);
    for (let i = 0; i < many; i++) {
      const at = from + (only ? only[i] : i) * (byteStride ?? item);
      for (let k = 0; k < item; k++) data[i * item + k] = bytes[at + k];
    }
    return data;
  };
  const floats = (index: number) => new Float32Array(packed(index).buffer);
  const whole = (index: number): Uint32Array => {
    const data = packed(index);
    const kind = accessors[index].componentType;
    return kind === 5125 ? new Uint32Array(data.buffer) : Uint32Array.from(kind === 5123 ? new Uint16Array(data.buffer) : data);
  };

  const sources = primitives.map(({ attributes, indices, material }) => {
    const textured = !!file.materials?.[material ?? -1]?.pbrMetallicRoughness?.baseColorTexture;
    const spots = attributes.TEXCOORD_0;
    return { points: floats(attributes.POSITION), faces: whole(indices!), uvs: textured && spots !== undefined && accessors[spots].componentType === FLOAT ? floats(spots) : null };
  });
  // O lado maior da peça dividida é o de todas as partes juntas, e não o de cada uma.
  const [low, high] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  for (const { points } of sources) {
    for (let i = 0; i < points.length; i++) {
      if (points[i] < low[i % 3]) low[i % 3] = points[i];
      if (points[i] > high[i % 3]) high[i % 3] = points[i];
    }
  }
  const long = Math.max(...high.map((value, k) => value - low[k]));
  let fewer: Uint32Array[] = [];
  for (const error of ERRORS) {
    fewer = sources.map(({ points, faces, uvs }) => thin(points, faces, uvs, error * long));
    if (fewer.reduce((sum, { length }) => sum + length / 3, 0) <= LIGHT) break;
  }

  const [chunks, views, kept]: [Uint8Array[], View[], Accessor[]] = [[], [], []];
  let used = 0;
  const store = (data: Uint8Array, more: Partial<View> = {}) => {
    chunks.push(data);
    views.push({ buffer: 0, byteOffset: used, byteLength: data.length, ...more });
    used += data.length;
    const gap = (4 - (used % 4)) % 4;
    if (gap) chunks.push(new Uint8Array(gap));
    used += gap;
    return views.length - 1;
  };
  primitives.forEach((primitive, n) => {
    const seat = new Int32Array(sources[n].points.length / 3).fill(-1);
    const order: number[] = [];
    const faces = fewer[n].map((at) => (seat[at] >= 0 ? seat[at] : (seat[at] = order.push(at) - 1)));
    const only = Uint32Array.from(order);
    for (const [name, index] of Object.entries(primitive.attributes)) {
      const data = packed(index, only);
      const { componentType, type, normalized } = accessors[index];
      const range = name === "POSITION" ? rangeOf(new Float32Array(data.buffer)) : {};
      primitive.attributes[name] = kept.push({ bufferView: store(data, { target: 34962 }), componentType, count: only.length, type, ...(normalized && { normalized }), ...range }) - 1;
    }
    primitive.indices = kept.push({ bufferView: store(new Uint8Array(faces.buffer), { target: 34963 }), componentType: 5125, count: faces.length, type: "SCALAR" }) - 1;
  });
  for (const image of file.images ?? []) {
    if (image.bufferView === undefined) continue;
    const { byteOffset = 0, byteLength } = bufferViews[image.bufferView];
    image.bufferView = store(bytes.slice(body + byteOffset, body + byteOffset + byteLength));
  }
  return written({ ...file, accessors: kept, bufferViews: views, buffers: [{ byteLength: used }] }, chunks, used);
}

function rangeOf(points: Float32Array): { min: number[]; max: number[] } {
  const [min, max] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  points.forEach((value, i) => {
    min[i % 3] = Math.min(min[i % 3], value);
    max[i % 3] = Math.max(max[i % 3], value);
  });
  return { min, max };
}

function written(file: Scene, chunks: Uint8Array[], length: number): Uint8Array {
  const text = new TextEncoder().encode(JSON.stringify(file));
  const head = Math.ceil(text.length / 4) * 4;
  const out = new Uint8Array(28 + head + length);
  const view = new DataView(out.buffer);
  [0x46546c67, 2, out.length, head, 0x4e4f534a].forEach((value, i) => view.setUint32(i * 4, value, true));
  out.fill(32, 20, 20 + head);
  out.set(text, 20);
  view.setUint32(20 + head, length, true);
  view.setUint32(24 + head, 0x004e4942, true);
  let at = 28 + head;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}
