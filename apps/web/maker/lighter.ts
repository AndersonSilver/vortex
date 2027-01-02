/**
 * Alivia a malha que vai para o arquivo. A esculpida tem triângulo de sobra para a luz da tela; para imprimir basta a
 * forma. Nada sai do lugar mais do que `ERROR`, e malha que não fechar direito depois disso vai como estava.
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { threadId } from "node:worker_threads";
import { MeshoptEncoder } from "meshoptimizer/encoder";
import { MeshoptSimplifier } from "meshoptimizer/simplifier";
import type { MfPart } from "../src/lib/three-mf";

/** Em mm. O próprio Bambu Studio arredonda o contorno de cada camada em 0,012. */
const ERROR = 0.012;
/** Peça menor que isto já é leve. */
const FEW = 8000;
/** A conta de peça maior que isto demora mais do que ler o resultado do disco. */
const MANY = 60_000;
const ROUNDS = 8;
/** Cabe o dobro do quadrado disto num número exato: até 33 milhões de pontos. */
const PAIR = 2 ** 25;

/** O que o arquivo escreve de uma parte. */
export interface Written {
  vertices: ArrayLike<number>;
  triangles: ArrayLike<number>;
  /** Casas depois da vírgula. */
  places: number;
}

/** O corpo de uma caneca é o mesmo para todo mundo: aliviado uma vez, fica guardado junto das malhas (shell-shelf.ts). */
let shelf: ((mark: string) => string) | null = null;
export const keepLightOn = (folder: string, version: string) => {
  shelf = (mark) => join(folder, `${mark}.${version}.light`);
};

export const lighterReady = () => Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);

/** Os pontos das arestas que não têm exatamente uma face de cada lado. Vazio: a malha é fechada. */
export function torn(faces: Uint32Array): Set<number> {
  // Cada aresta vira um número, o mesmo nos dois sentidos, com o sentido na última casa: em ordem, elas têm de vir aos pares.
  const edges = new Float64Array(faces.length);
  for (let i = 0; i < faces.length; i++) {
    const [from, to] = [faces[i], faces[i % 3 === 2 ? i - 2 : i + 1]];
    edges[i] = from < to ? (from * PAIR + to) * 2 : (to * PAIR + from) * 2 + 1;
  }
  edges.sort();
  const points = new Set<number>();
  for (let i = 0; i < edges.length; ) {
    const edge = Math.floor(edges[i] / 2);
    let next = i + 1;
    while (next < edges.length && Math.floor(edges[next] / 2) === edge) next++;
    if (next - i !== 2 || edges[i] === edges[i + 1]) points.add(Math.floor(edge / PAIR)).add(edge % PAIR);
    i = next;
  }
  return points;
}

/** O que está a até quatro faces destes pontos. */
export function around(faces: Uint32Array, points: Set<number>): Set<number> {
  let reached = points;
  for (let ring = 0; ring < 4; ring++) {
    const wider = new Set(reached);
    for (let i = 0; i < faces.length; i += 3) {
      const [a, b, c] = [faces[i], faces[i + 1], faces[i + 2]];
      if (reached.has(a) || reached.has(b) || reached.has(c)) wider.add(a).add(b).add(c);
    }
    reached = wider;
  }
  return reached;
}

/** Seis vezes o volume, somado a partir do primeiro ponto, para não perder casas. */
export function volume(points: Float32Array, faces: Uint32Array): number {
  let sum = 0;
  const at = (i: number, axis: number) => points[faces[i] * 3 + axis] - points[axis];
  for (let i = 0; i < faces.length; i += 3) {
    const [x, y, z] = [at(i, 0), at(i, 1), at(i, 2)];
    sum += x * (at(i + 1, 1) * at(i + 2, 2) - at(i + 1, 2) * at(i + 2, 1)) + y * (at(i + 1, 2) * at(i + 2, 0) - at(i + 1, 0) * at(i + 2, 2)) + z * (at(i + 1, 0) * at(i + 2, 1) - at(i + 1, 1) * at(i + 2, 0));
  }
  return sum;
}

function remembered(points: Float32Array, faces: Uint32Array): Uint32Array {
  if (!shelf || faces.length < MANY * 3) return simplify(points, faces);
  const path = shelf(createHash("sha256").update(`${ERROR}`).update(points).update(faces).digest("hex"));
  try {
    const kept = readFileSync(path);
    utimesSync(path, new Date(), new Date());
    return new Uint32Array(kept.buffer.slice(kept.byteOffset, kept.byteOffset + kept.byteLength));
  } catch {
    const fewer = simplify(points, faces);
    // Sem disco, a peça sai do mesmo jeito; só não fica guardada.
    try {
      mkdirSync(join(path, ".."), { recursive: true });
      const draft = `${path}.${process.pid}-${threadId}`;
      writeFileSync(draft, new Uint8Array(fewer.buffer, fewer.byteOffset, fewer.byteLength));
      renameSync(draft, path);
    } catch (error) {
      console.error("[estúdio] Malha leve não guardada:", (error as Error).message);
    }
    return fewer;
  }
}

function simplify(points: Float32Array, faces: Uint32Array): Uint32Array {
  const count = points.length / 3;
  const lock = new Uint8Array(count);
  // Dois pontos no mesmo lugar exato o simplificador toma por um só. Ele enxerga cada um a milésimos do outro.
  const apart = points.map((value, i) => value + ((Math.imul(i + 1, 0x9e3779b1) >>> 0) / 2 ** 32 - 0.5) * 2e-3);
  // Aresta que já chegou estranha fica como veio: aqui só não se cria outra.
  const given = torn(faces);
  for (const v of around(faces, given)) lock[v] = 1;
  for (let round = 0; round < ROUNDS; round++) {
    const fewer = MeshoptSimplifier.simplifyWithAttributes(faces, apart, 3, new Float32Array(count), 1, [0], lock, 0, ERROR, ["ErrorAbsolute"])[0];
    const knots = new Set([...torn(fewer)].filter((v) => !given.has(v)));
    if (!knots.size) return fewer.length && Math.abs(volume(points, fewer) / volume(points, faces) - 1) < 0.005 ? fewer : faces;
    // Em dobra apertada duas paredes encostam na mesma aresta: o trecho fica travado, e o resto é aliviado de novo.
    for (const v of around(faces, knots)) lock[v] = 1;
  }
  return faces;
}

/** Três casas bastam, a não ser que dois pontos vizinhos virem um só. */
function placesFor(points: ArrayLike<number>): number {
  const seen = new Set<string>();
  for (let i = 0; i < points.length; i += 3) seen.add(`${Math.round(points[i] * 1e3)},${Math.round(points[i + 1] * 1e3)},${Math.round(points[i + 2] * 1e3)}`);
  return seen.size === points.length / 3 ? 3 : 4;
}

export function lighter({ vertices, triangles }: MfPart): Written {
  if (triangles.length < FEW * 3) return { vertices, triangles, places: 4 };
  const faces = remembered(Float32Array.from(vertices), Uint32Array.from(triangles)).slice();
  // Na ordem em que se usam: números vizinhos parecidos comprimem melhor. Ponto que sobrou sem face sai.
  const [order, count] = MeshoptEncoder.reorderMesh(faces, true, true);
  const kept = new Float64Array(count * 3);
  for (let i = 0; i < order.length; i++) {
    if (order[i] >= count) continue;
    for (let axis = 0; axis < 3; axis++) kept[order[i] * 3 + axis] = vertices[i * 3 + axis];
  }
  return { vertices: kept, triangles: faces, places: placesFor(kept) };
}
