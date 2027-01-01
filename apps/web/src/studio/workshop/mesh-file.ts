/**
 * Lê a malha de um arquivo que a pessoa trouxe: STL (binário ou texto), .3mf (inclusive o do Bambu
 * Studio, que guarda cada objeto num arquivo à parte) e OBJ. Tudo sai em milímetros, com os pontos
 * repetidos já juntos, que é o que permite dizer se a malha está fechada.
 */
import { read3mf } from "./mesh-3mf";
import { readGlb } from "./mesh-glb";
import type { Cell } from "./paint-tree";
import type { Filament, Recipe } from "./recipe";

export interface Solid {
  /** x, y, z de cada ponto, em mm. */
  points: Float32Array;
  /** Três índices por triângulo. */
  faces: Uint32Array;
  /** De que triângulo do arquivo veio cada um, quando algum ficou de fora. */
  kept?: Uint32Array;
}

/** A cor de cada triângulo do arquivo: a lisa em `base` e, por cima, as que a pintura divide. */
export interface Marks {
  base: Uint8Array;
  cells: [number, Cell][];
}

/** O que o fatiador já escreveu num arquivo fatiado: vale mais que qualquer conta nossa. */
export interface Sliced {
  plates: number;
  seconds: number;
  grams: number;
}

/** Triângulos seguidos que têm a mesma cor e são da mesma parte. */
export interface Run {
  /** Parte do objeto. As da mesma cor, sem pintura, contam como uma só. */
  shell: number;
  /** Qual filamento do arquivo. */
  tint: number;
  from: number;
  count: number;
}
/** A superfície com as cores do arquivo, já dividida onde a pintura divide o triângulo. */
export interface Paint {
  /** Nove números por triângulo, em mm. */
  points: Float32Array;
  runs: Run[];
}

export interface LoadedItem {
  name: string;
  /** Quantas iguais há no arquivo. */
  count: number;
  solid: Solid;
  /** Só quando o objeto tem mais de uma cor. */
  paint: Paint | null;
  marks: Marks | null;
  /** A cor do objeto, quando é uma só. */
  tint: number;
  /** Ajuste que vale só para este objeto. */
  own: Partial<Recipe>;
  /** Em que triângulo do arquivo cada malha começa, quando ele traz várias. */
  seams?: number[];
}
/** Uma placa do arquivo: que objetos ela tem e onde fica o meio de cada um, em mm. */
export interface PlateMap {
  places: { item: number; x: number; y: number }[];
  /** Canto da torre de limpeza, no mesmo sistema. */
  tower: [number, number] | null;
}
export interface Loaded {
  items: LoadedItem[];
  sliced: Sliced | null;
  /** Vazio quando o arquivo não diz a cor. */
  filaments: Filament[];
  /** Os ajustes de impressão que vieram no arquivo. */
  recipe: Partial<Recipe> | null;
  plates: PlateMap[];
}

/** Motivo que a pessoa pode ler. */
export class MeshProblem extends Error {}

export const MAX_TRIANGLES = 6_000_000;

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
  const kept = new Uint32Array(index.length / 3);
  let used = 0;
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i], index[i + 1], index[i + 2]];
    if (a === b || b === c || a === c) continue;
    kept[used / 3] = i / 3;
    faces[used++] = a;
    faces[used++] = b;
    faces[used++] = c;
  }
  return { points: points.slice(0, count * 3), faces: faces.slice(0, used), ...(used < index.length && { kept: kept.slice(0, used / 3) }) };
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

function tidy(soup: Float32Array): Solid {
  let solid = weldSoup(soup);
  // Alguns programas gravam o mesmo ponto com um fio de diferença. Só junta se isso fechar a malha.
  const open = looseEdges(solid).length;
  if (open) {
    const closer = weldSoup(soup, 0.002);
    if (looseEdges(closer).length < open) solid = closer;
  }
  return { ...rest(solid), kept: solid.kept };
}

/** Abre o arquivo. Cada peça sai com o canto de baixo em z = 0 e o meio em x = y = 0. */
export function readMesh(name: string, bytes: Uint8Array): Loaded {
  const kind = name.toLowerCase().split(".").pop();
  const title = name.replace(/\.[^.]+$/, "");
  if (kind === "3mf") return read3mf(title, bytes, tidy);
  if (kind !== "stl" && kind !== "obj" && kind !== "glb") throw new MeshProblem("Use um arquivo STL, .3mf ou OBJ.");
  const { soup, seams } = kind === "glb" ? readGlb(bytes) : { soup: kind === "stl" ? readStl(bytes) : readObj(bytes), seams: undefined };
  const solid = soup.length && soup.every(Number.isFinite) ? tidy(soup) : null;
  if (!solid?.faces.length) throw new MeshProblem("Não achei nenhum triângulo neste arquivo.");
  return { items: [{ name: title, count: 1, solid, paint: null, marks: null, tint: 0, own: {}, seams }], sliced: null, filaments: [], recipe: null, plates: [] };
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
