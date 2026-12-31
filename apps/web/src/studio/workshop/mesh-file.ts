/**
 * Lê a malha de um arquivo que a pessoa trouxe: STL (binário ou texto), .3mf (inclusive o do Bambu
 * Studio, que guarda cada objeto num arquivo à parte) e OBJ. Tudo sai em milímetros, com os pontos
 * repetidos já juntos, que é o que permite dizer se a malha está fechada.
 */
import { strFromU8, unzipSync } from "three/examples/jsm/libs/fflate.module.js";

export interface Solid {
  /** x, y, z de cada ponto, em mm. */
  points: Float32Array;
  /** Três índices por triângulo. */
  faces: Uint32Array;
}

/** O que o fatiador já escreveu num arquivo fatiado: vale mais que qualquer conta nossa. */
export interface Sliced {
  plates: number;
  seconds: number;
  grams: number;
}

export interface LoadedItem {
  name: string;
  /** Quantas iguais há no arquivo. */
  count: number;
  solid: Solid;
}
export interface Loaded {
  items: LoadedItem[];
  sliced: Sliced | null;
}

/** Motivo que a pessoa pode ler. */
export class MeshProblem extends Error {}

const MAX_TRIANGLES = 6_000_000;

/** Junta os pontos iguais. `grid` maior que zero junta também os que estão a menos de um passo dele. */
export function weldSoup(soup: Float32Array, grid = 0): Solid {
  const corners = soup.length / 3;
  let size = 1;
  while (size < corners * 2) size *= 2;
  const table = new Int32Array(size).fill(-1);
  const points = new Float32Array(soup.length);
  const keys = new Int32Array(soup.length);
  const own = new Int32Array(3);
  const bits = new Int32Array(new Float32Array(1).buffer);
  const real = new Float32Array(bits.buffer);
  const index = new Uint32Array(corners);
  let count = 0;
  for (let i = 0; i < corners; i++) {
    for (let k = 0; k < 3; k++) {
      const value = soup[i * 3 + k];
      if (grid > 0) own[k] = Math.round(value / grid);
      else {
        // Menos zero e zero são o mesmo lugar.
        real[0] = value + 0;
        own[k] = value === 0 ? 0 : bits[0];
      }
    }
    let hash = (Math.imul(own[0], 73856093) ^ Math.imul(own[1], 19349663) ^ Math.imul(own[2], 83492791)) >>> 0;
    hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d) >>> 0;
    let slot = (hash ^ (hash >>> 13)) & (size - 1);
    for (;;) {
      const at = table[slot];
      if (at < 0) {
        table[slot] = count;
        keys.set(own, count * 3);
        points[count * 3] = soup[i * 3];
        points[count * 3 + 1] = soup[i * 3 + 1];
        points[count * 3 + 2] = soup[i * 3 + 2];
        index[i] = count++;
        break;
      }
      if (keys[at * 3] === own[0] && keys[at * 3 + 1] === own[1] && keys[at * 3 + 2] === own[2]) {
        index[i] = at;
        break;
      }
      slot = (slot + 1) & (size - 1);
    }
  }
  // Triângulo com dois cantos no mesmo ponto não tem área: fora.
  const faces = new Uint32Array(index.length);
  let used = 0;
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i], index[i + 1], index[i + 2]];
    if (a === b || b === c || a === c) continue;
    faces[used++] = a;
    faces[used++] = b;
    faces[used++] = c;
  }
  return { points: points.slice(0, count * 3), faces: faces.slice(0, used) };
}

function readStl(bytes: Uint8Array): Float32Array {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const claimed = bytes.length >= 84 ? view.getUint32(80, true) : -1;
  // Muito STL binário começa com "solid": quem decide é o tamanho do arquivo.
  if (claimed > 0 && bytes.length >= 84 + claimed * 50) {
    if (claimed > MAX_TRIANGLES) throw new MeshProblem("O arquivo tem triângulos demais para abrir no navegador.");
    const soup = new Float32Array(claimed * 9);
    for (let i = 0; i < claimed; i++) {
      const at = 84 + i * 50 + 12;
      for (let k = 0; k < 9; k++) soup[i * 9 + k] = view.getFloat32(at + k * 4, true);
    }
    return soup;
  }
  const text = new TextDecoder().decode(bytes);
  if (!/^\s*solid/.test(text)) throw new MeshProblem("Este STL está incompleto ou não é um STL.");
  const values: number[] = [];
  for (const match of text.matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g)) values.push(+match[1], +match[2], +match[3]);
  return new Float32Array(values.slice(0, Math.floor(values.length / 9) * 9));
}

function readObj(bytes: Uint8Array): Float32Array {
  const points: number[] = [];
  const soup: number[] = [];
  for (const line of new TextDecoder().decode(bytes).split("\n")) {
    const words = line.trim().split(/\s+/);
    if (words[0] === "v") points.push(+words[1], +words[2], +words[3]);
    if (words[0] !== "f") continue;
    const face = words.slice(1).map((word) => {
      const at = parseInt(word, 10);
      return at < 0 ? points.length / 3 + at : at - 1;
    });
    for (let i = 1; i + 1 < face.length; i++) for (const at of [face[0], face[i], face[i + 1]]) soup.push(points[at * 3], points[at * 3 + 1], points[at * 3 + 2]);
  }
  return new Float32Array(soup);
}

// ---- .3mf ----

/** Linha a linha do 3MF: x' = x·m0 + y·m3 + z·m6 + m9, e assim por diante. */
type Turn = number[];
const STILL: Turn = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
const turnOf = (text: string | undefined): Turn => {
  const values = text?.trim().split(/\s+/).map(Number) ?? [];
  return values.length === 12 && values.every(Number.isFinite) ? values : STILL;
};
/** Primeiro `a`, depois `b`. */
const join = (a: Turn, b: Turn): Turn => {
  const out: number[] = [];
  for (let row = 0; row < 4; row++) for (let k = 0; k < 3; k++) out.push(a[row * 3] * b[k] + a[row * 3 + 1] * b[3 + k] + a[row * 3 + 2] * b[6 + k] + (row === 3 ? b[9 + k] : 0));
  return out;
};
const attribute = (tag: string, name: string) => new RegExp(`(?:^|[\\s:])${name}\\s*=\\s*"([^"]*)"`).exec(tag)?.[1];
const plain = (text: string) => text.replace(/&(lt|gt|quot|apos|amp|#\d+);/g, (_, code: string) => ({ lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" })[code] ?? String.fromCodePoint(Number(code.slice(1)) || 32));
const UNITS: Record<string, number> = { micron: 0.001, millimeter: 1, centimeter: 10, inch: 25.4, foot: 304.8, meter: 1000 };

interface Raw {
  name: string;
  count: number;
  soup: Float32Array;
}
interface Piece {
  name: string;
  points: Float64Array | null;
  faces: Uint32Array | null;
  inner: { id: string; path: string; turn: Turn }[];
}

/** Três números de cada etiqueta. Quase todo programa grava nesta ordem; quando não, lê uma a uma. */
function triples(body: string, tag: string, [a, b, c]: [string, string, string]): number[] {
  const out: number[] = [];
  for (const match of body.matchAll(new RegExp(`<(?:\\w+:)?${tag}\\s+${a}="([^"]*)"\\s+${b}="([^"]*)"\\s+${c}="([^"]*)"`, "g"))) out.push(+match[1], +match[2], +match[3]);
  if (!out.length) for (const [found] of body.matchAll(new RegExp(`<(?:\\w+:)?${tag}\\b[^>]*>`, "g"))) out.push(...[a, b, c].map((key) => Number(attribute(found, key))));
  return out;
}

function readModel(text: string, home: string, pieces: Map<string, Piece>): { id: string; path: string; turn: Turn }[] {
  for (const [, head, body] of text.matchAll(/<(?:\w+:)?object\b([^>]*)>([\s\S]*?)<\/(?:\w+:)?object>/g)) {
    const id = attribute(head, "id");
    // Modificador e bloqueio de suporte não são peça.
    if (!id || /support|other/.test(attribute(head, "type") ?? "")) continue;
    const points = triples(body, "vertex", ["x", "y", "z"]);
    const faces = triples(body, "triangle", ["v1", "v2", "v3"]);
    const inner = [...body.matchAll(/<(?:\w+:)?component\b[^>]*>/g)].map(([tag]) => ({ id: attribute(tag, "objectid") ?? "", path: attribute(tag, "path")?.replace(/^\//, "") ?? home, turn: turnOf(attribute(tag, "transform")) }));
    pieces.set(`${home}#${id}`, { name: plain(attribute(head, "name") ?? ""), points: points.length ? new Float64Array(points) : null, faces: faces.length ? new Uint32Array(faces) : null, inner });
  }
  return [...text.matchAll(/<(?:\w+:)?item\b[^>]*>/g)]
    .filter(([tag]) => attribute(tag, "printable") !== "0")
    .map(([tag]) => ({ id: attribute(tag, "objectid") ?? "", path: attribute(tag, "path")?.replace(/^\//, "") ?? home, turn: turnOf(attribute(tag, "transform")) }));
}

/** Tempo e peso que o Bambu Studio (ou o Orca) gravou ao fatiar. */
function slicedOf(text: string | undefined): Sliced | null {
  if (!text) return null;
  const all = (key: string) => [...text.matchAll(new RegExp(`key="${key}"\\s+value="([^"]*)"`, "g"))].map((match) => Number(match[1])).filter((value) => value > 0);
  const [seconds, grams] = [all("prediction"), all("weight")];
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
  return seconds.length && grams.length ? { plates: seconds.length, seconds: sum(seconds), grams: sum(grams) } : null;
}

/** Partes que o Bambu usa para tirar material, mudar ajuste ou marcar suporte: não são a peça. */
function notMaterial(text: string | undefined): Set<string> {
  const out = new Set<string>();
  for (const [tag] of text?.matchAll(/<part\b[^>]*>/g) ?? []) {
    const kind = attribute(tag, "subtype");
    if (kind && kind !== "normal_part") out.add(attribute(tag, "id") ?? "");
  }
  return out;
}

function read3mf(bytes: Uint8Array): { raws: Raw[]; sliced: Sliced | null } {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, { filter: ({ name }) => /\.model$|slice_info\.config$|model_settings\.config$/.test(name) });
  } catch {
    throw new MeshProblem("Não consegui abrir este .3mf. O arquivo pode ter vindo incompleto.");
  }
  const pieces = new Map<string, Piece>();
  const names = Object.keys(files).filter((name) => name.endsWith(".model"));
  const main = names.find((name) => /3dmodel\.model$/i.test(name)) ?? names[0];
  if (!main) throw new MeshProblem("Este .3mf só tem o resultado do fatiador, sem a peça dentro.");
  let build: { id: string; path: string; turn: Turn }[] = [];
  let unit = 1;
  for (const name of names) {
    const text = strFromU8(files[name]);
    const items = readModel(text, name, pieces);
    if (name !== main) continue;
    build = items;
    unit = UNITS[attribute(/<(?:\w+:)?model\b[^>]*>/.exec(text)?.[0] ?? "", "unit") ?? "millimeter"] ?? 1;
  }
  const settings = Object.keys(files).find((name) => name.endsWith("model_settings.config"));
  const skipped = notMaterial(settings && strFromU8(files[settings]));
  const names3d = new Map<string, string>();
  for (const [, id, body] of (settings ? strFromU8(files[settings]) : "").matchAll(/<object\s+id="([^"]*)"[^>]*>([\s\S]*?)<\/object>/g)) {
    const name = /<metadata\s+key="name"\s+value="([^"]*)"/.exec(body)?.[1];
    if (name) names3d.set(id, plain(name));
  }
  let read = 0;
  const place = (soup: number[], { id, path, turn }: { id: string; path: string; turn: Turn }, depth: number) => {
    const piece = pieces.get(`${path}#${id}`);
    if (!piece || depth > 8 || (depth > 0 && skipped.has(id))) return;
    if (piece.points && piece.faces) {
      if ((read += piece.faces.length / 3) > MAX_TRIANGLES) throw new MeshProblem("O arquivo tem triângulos demais para abrir no navegador.");
      // Peça espelhada pela posição vira do avesso; os cantos trocam de ordem para a face continuar para fora.
      const [a, b, c, d, e, f, g, h, i] = turn;
      const mirrored = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g) < 0;
      for (let t = 0; t < piece.faces.length; t += 3) {
        for (const corner of mirrored ? [0, 2, 1] : [0, 1, 2]) {
          const at = piece.faces[t + corner] * 3;
          const [x, y, z] = [piece.points[at], piece.points[at + 1], piece.points[at + 2]];
          for (let k = 0; k < 3; k++) soup.push((x * turn[k] + y * turn[3 + k] + z * turn[6 + k] + turn[9 + k]) * unit);
        }
      }
    }
    for (const inner of piece.inner) place(soup, { ...inner, turn: join(inner.turn, turn) }, depth + 1);
  };
  // A mesma peça na mesma posição de imprimir, em outro lugar da mesa, conta como cópia.
  const found = new Map<string, Raw>();
  for (const { id, path, turn } of build) {
    const key = `${path}#${id}|${turn.slice(0, 9).map((value) => value.toFixed(4)).join()}`;
    const known = found.get(key);
    if (known) {
      known.count++;
      continue;
    }
    const soup: number[] = [];
    place(soup, { id, path, turn: [...turn.slice(0, 9), 0, 0, 0] }, 0);
    if (soup.length) found.set(key, { name: names3d.get(id) ?? pieces.get(`${path}#${id}`)?.name ?? "", count: 1, soup: new Float32Array(soup) });
  }
  const info = Object.keys(files).find((name) => name.endsWith("slice_info.config"));
  return { raws: [...found.values()], sliced: slicedOf(info && strFromU8(files[info])) };
}

function tidy(soup: Float32Array): Solid {
  let solid = weldSoup(soup);
  // Alguns programas gravam o mesmo ponto com um fio de diferença. Só junta se isso fechar a malha.
  const open = looseEdges(solid).length;
  if (open) {
    const closer = weldSoup(soup, 0.002);
    if (looseEdges(closer).length < open) solid = closer;
  }
  return rest(solid);
}

/** Abre o arquivo. Cada peça sai com o canto de baixo em z = 0 e o meio em x = y = 0. */
export function readMesh(name: string, bytes: Uint8Array): Loaded {
  const kind = name.toLowerCase().split(".").pop();
  const title = name.replace(/\.[^.]+$/, "");
  let sliced: Sliced | null = null;
  let raws: Raw[];
  if (kind === "3mf") ({ raws, sliced } = read3mf(bytes));
  else if (kind === "stl") raws = [{ name: title, count: 1, soup: readStl(bytes) }];
  else if (kind === "obj") raws = [{ name: title, count: 1, soup: readObj(bytes) }];
  else throw new MeshProblem("Use um arquivo STL, .3mf ou OBJ.");
  const items = raws
    .filter(({ soup }) => soup.length && soup.every(Number.isFinite))
    .map(({ name: own, count, soup }, index) => ({ name: own.replace(/\.(stl|3mf|obj|step|stp)$/i, "") || (raws.length > 1 ? `Peça ${index + 1}` : title), count, solid: tidy(soup) }))
    .filter(({ solid }) => solid.faces.length);
  if (!items.length) throw new MeshProblem(kind === "3mf" ? "Não achei nenhuma peça neste .3mf." : "Não achei nenhum triângulo neste arquivo.");
  return { items, sliced };
}

/** Assenta a peça na mesa, com o meio dela em (0, 0). */
export function rest({ points, faces }: Solid): Solid {
  const { min, max } = extent(points);
  const move = [-(min[0] + max[0]) / 2, -(min[1] + max[1]) / 2, -min[2]];
  return { points: points.map((value, i) => value + move[i % 3]), faces };
}

export function extent(points: ArrayLike<number>): { min: [number, number, number]; max: [number, number, number] } {
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < points.length; i++) {
    const k = i % 3;
    if (points[i] < min[k]) min[k] = points[i];
    if (points[i] > max[k]) max[k] = points[i];
  }
  return { min, max };
}

/** Arestas que não têm uma vizinha virada para o outro lado, aos pares de pontos: é por onde a malha está aberta. */
export function looseEdges({ points, faces }: Solid): number[] {
  const total = points.length / 3;
  const balance = new Map<number, number>();
  for (let i = 0; i < faces.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const [a, b] = [faces[i + k], faces[i + ((k + 1) % 3)]];
      const key = a < b ? a * total + b : b * total + a;
      const next = (balance.get(key) ?? 0) + (a < b ? 1 : -1);
      if (next) balance.set(key, next);
      else balance.delete(key);
    }
  }
  const out: number[] = [];
  for (const [key, count] of balance) {
    const [a, b] = [Math.floor(key / total), key % total];
    for (let i = 0; i < Math.abs(count); i++) out.push(...(count > 0 ? [a, b] : [b, a]));
  }
  return out;
}
