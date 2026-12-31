/**
 * A malha das peças esculpidas (field.ts). A superfície sai de uma grade de tetraedros: cada aresta
 * cortada vira um ponto e cada tetraedro, um ou dois triângulos; por construção a malha é fechada.
 *
 * A grade é mais fina que o bico da impressora, para o traço sair limpo. São milhões de contas, então
 * a peça é dividida em andares, feitos em paralelo e costurados no fim pelos pontos da divisa.
 */
import { MeshoptSimplifier } from "meshoptimizer/simplifier";
import { clamp, mix, type Box, type Field } from "./field";
import type { Shell } from "./mug";

/** Um andar da peça. */
export interface Storey {
  points: Float32Array;
  normals: Float32Array;
  faces: Uint32Array;
  /** Pontos da divisa: o índice de cada um e a chave que o andar vizinho também conhece. */
  seam: { index: Uint32Array; key: Float64Array };
}

const BLOCK = 5;

/** Lista de números que cresce sozinha, sem o peso de uma lista comum com milhões de itens. */
class Growing {
  size = 0;
  data: Float32Array | Uint32Array;
  constructor(data: Float32Array | Uint32Array) {
    this.data = data;
  }
  push3(a: number, b: number, c: number) {
    if (this.size + 3 > this.data.length) {
      const bigger = new (this.data.constructor as Float32ArrayConstructor)(this.data.length * 2);
      bigger.set(this.data);
      this.data = bigger;
    }
    this.data[this.size++] = a;
    this.data[this.size++] = b;
    this.data[this.size++] = c;
  }
}

/**
 * O andar `index` de `count` da superfície, com `cell` mm de grade. A função não pode crescer mais que
 * 1 mm por mm: é o que deixa pular o que está longe da superfície. `careful` não pula nada dentro dos
 * blocos: mais lento, para função que salta.
 */
export function storey(field: Field, box: Box, cell: number, index = 0, count = 1, careful = false): Storey {
  // A grade fica deslocada um quarto de casa: a mesa nunca cai em cima de um ponto dela.
  const from = [box.x[0] - cell * 1.5, box.y[0] - cell * 1.5, box.z[0] - cell * 1.25];
  const size = [box.x, box.y, box.z].map(([low, high]) => Math.ceil((high - low) / cell / BLOCK + 0.8) * BLOCK + 2);
  const [nx, ny, nz] = size;
  const layer = nx * ny;
  const [bx, by, bz] = size.map((n) => Math.ceil((n - 2) / BLOCK));
  const [own0, own1] = [Math.round((bz * index) / count), Math.round((bz * (index + 1)) / count)];
  // Dois blocos a mais de cada lado: é por eles que se sabe o que o vizinho vai chamar.
  const [low, high] = [Math.max(0, own0 - 2), Math.min(bz, own1 + 2)];
  const base = low * BLOCK;
  const layers = Math.min(nz, 1 + high * BLOCK + 2) - base;
  const total = layer * layers;
  // Duas redes cúbicas intercaladas: a segunda fica no meio das casas da primeira.
  const values = new Float32Array(total * 2).fill(NaN);
  const value = (id: number, i: number, j: number, k: number, half: number) => {
    let v = values[id];
    if (v !== v) {
      // A beirada da grade é sempre ar: a peça nunca sai aberta.
      const edge = i < 1 || j < 1 || k < 1 || i >= nx - 1 || j >= ny - 1 || k >= nz - 1;
      v = field(from[0] + (i + half) * cell, from[1] + (j + half) * cell, from[2] + (k + half) * cell);
      if (edge && v < 0.01) v = 0.01;
      if (Math.abs(v) < 1e-5) v = 1e-5;
      values[id] = v;
    }
    return v;
  };

  const points = new Growing(new Float32Array(3 << 16));
  const own = new Growing(new Uint32Array(3 << 17));
  // Uma fileira do vizinho, só para alisar a divisa com os mesmos dados dos dois lados.
  const ghosts = new Growing(new Uint32Array(3 << 15));
  let faces = own;
  const cuts = new Map<number, number>();
  const seam: [number, number][] = [];
  /** O mesmo ponto da grade tem o mesmo número em qualquer andar. */
  const globally = (id: number) => (id >= total ? id - total + layer * nz : id) + base * layer;
  // Camadas da grade por onde passa a divisa com os andares vizinhos.
  const borders = [index > 0 ? 1 + own0 * BLOCK : -9, index < count - 1 ? 1 + own1 * BLOCK : -9];
  const spot = (id: number): [number, number, number] => {
    const half = id >= total ? 0.5 : 0;
    const flat = id % total;
    return [from[0] + ((flat % nx) + half) * cell, from[1] + ((Math.floor(flat / nx) % ny) + half) * cell, from[2] + (Math.floor(flat / layer) + base + half) * cell];
  };
  const cut = (a: number, b: number): number => {
    const [p, q] = a < b ? [a, b] : [b, a];
    const key = p * total * 2 + q;
    let at = cuts.get(key);
    if (at === undefined) {
      const [va, vb] = [values[p], values[q]];
      // Longe das pontas da aresta não nasce triângulo sem área.
      const t = clamp(va / (va - vb), 0.04, 0.96);
      const [[ax, ay, az], [cx, cy, cz]] = [spot(p), spot(q)];
      at = points.size / 3;
      points.push3(mix(ax, cx, t), mix(ay, cy, t), mix(az, cz, t));
      cuts.set(key, at);
      const [k0, k1] = [Math.floor((p % total) / layer) + base, Math.floor((q % total) / layer) + base];
      if (borders.some((border) => Math.abs(k0 - border) < 3 || Math.abs(k1 - border) < 3)) seam.push([at, globally(p) * layer * nz * 2 + globally(q)]);
    }
    return at;
  };
  let emit = false;
  let touched = false;
  const three = (p: number, q: number, r: number, s: number, flip: boolean) => {
    const [u, v, w] = [cut(p, q), cut(p, r), cut(p, s)];
    if (flip) faces.push3(u, w, v);
    else faces.push3(u, v, w);
  };
  const four = (p: number, q: number, r: number, s: number) => {
    // p e q dentro, r e s fora.
    const [u, v, w, t] = [cut(p, r), cut(p, s), cut(q, s), cut(q, r)];
    faces.push3(u, v, w);
    faces.push3(u, w, t);
  };
  /** Um tetraedro de volume positivo: `a` vê b, c, d em sentido anti-horário. */
  const tetra = (a: number, b: number, c: number, d: number) => {
    const code = (values[a] < 0 ? 1 : 0) | (values[b] < 0 ? 2 : 0) | (values[c] < 0 ? 4 : 0) | (values[d] < 0 ? 8 : 0);
    if (code === 0 || code === 15) return;
    touched = true;
    if (!emit) return;
    switch (code) {
      case 1: return three(a, b, c, d, false);
      case 14: return three(a, b, c, d, true);
      case 2: return three(b, a, d, c, false);
      case 13: return three(b, a, d, c, true);
      case 4: return three(c, a, b, d, false);
      case 11: return three(c, a, b, d, true);
      case 8: return three(d, a, c, b, false);
      case 7: return three(d, a, c, b, true);
      case 3: return four(a, b, c, d);
      case 12: return four(c, d, a, b);
      case 5: return four(a, c, d, b);
      case 10: return four(d, b, a, c);
      case 9: return four(a, d, b, c);
      case 6: return four(b, c, a, d);
    }
  };

  const radius = cell * (BLOCK / 2 + 1) * Math.sqrt(3) + cell * 0.5;
  const seen = new Uint8Array(bx * by * (high - low));
  const queue: number[] = [];
  for (let id = 0; id < seen.length; id++) {
    const middle = [id % bx, Math.floor(id / bx) % by, Math.floor(id / bx / by) + low].map((b, axis) => from[axis] + (1 + (b + 0.5) * BLOCK) * cell);
    if (Math.abs(field(middle[0], middle[1], middle[2])) > radius) continue;
    seen[id] = 1;
    queue.push(id);
  }
  // Onde a função salta, o meio do bloco engana. A superfície que chega na beirada de um bloco chama
  // o vizinho: assim a malha fecha mesmo que ele tenha ficado de fora.
  while (queue.length) {
    const id = queue.pop()!;
    const [ci, cj, ck] = [id % bx, Math.floor(id / bx) % by, Math.floor(id / bx / by) + low];
    emit = ck >= own0 - 1 && ck <= own1;
    faces = ck >= own0 && ck < own1 ? own : ghosts;
    const [bi, bj, bk] = [1 + ci * BLOCK, 1 + cj * BLOCK, 1 + ck * BLOCK];
    const [li, lj, lk] = [bi, bj, bk].map((first, axis) => Math.min(first + BLOCK, size[axis] - 1) - 1);
    for (let k = bk; k <= lk; k++) {
      for (let j = bj; j <= lj; j++) {
        for (let i = bi; i <= li; i++) {
          const a = i + j * nx + (k - base) * layer;
          // Longe demais para a superfície passar por qualquer casa vizinha.
          if (Math.abs(value(a, i, j, k, 0)) > cell * 2.6 && !careful) continue;
          const [ax, ay, az] = [a + 1, a + nx, a + layer];
          const m = a + total;
          touched = false;
          value(ax, i + 1, j, k, 0);
          value(ay, i, j + 1, k, 0);
          value(az, i, j, k + 1, 0);
          // As casas em volta das três arestas que saem deste ponto.
          value(m, i, j, k, 0.5);
          value(m - 1, i - 1, j, k, 0.5);
          value(m - nx, i, j - 1, k, 0.5);
          value(m - layer, i, j, k - 1, 0.5);
          value(m - 1 - nx, i - 1, j - 1, k, 0.5);
          value(m - 1 - layer, i - 1, j, k - 1, 0.5);
          value(m - nx - layer, i, j - 1, k - 1, 0.5);
          tetra(a, ax, m - nx - layer, m - layer);
          tetra(a, ax, m - layer, m);
          tetra(a, ax, m, m - nx);
          tetra(a, ax, m - nx, m - nx - layer);
          tetra(a, ay, m - 1 - layer, m - 1);
          tetra(a, ay, m - 1, m);
          tetra(a, ay, m, m - layer);
          tetra(a, ay, m - layer, m - 1 - layer);
          tetra(a, az, m - 1 - nx, m - nx);
          tetra(a, az, m - nx, m);
          tetra(a, az, m, m - 1);
          tetra(a, az, m - 1, m - 1 - nx);
          if (!touched) continue;
          for (let dk = k === bk ? -1 : 0; dk <= (k === lk ? 1 : 0); dk++) {
            for (let dj = j === bj ? -1 : 0; dj <= (j === lj ? 1 : 0); dj++) {
              for (let di = i === bi ? -1 : 0; di <= (i === li ? 1 : 0); di++) {
                const [ni, nj, nk] = [ci + di, cj + dj, ck + dk];
                if (ni < 0 || nj < 0 || nk < low || ni >= bx || nj >= by || nk >= high) continue;
                const near = ni + bx * (nj + by * (nk - low));
                if (seen[near]) continue;
                seen[near] = 1;
                queue.push(near);
              }
            }
          }
        }
      }
    }
  }

  const at = points.data.slice(0, points.size) as Float32Array;
  const made = own.data.slice(0, own.size) as Uint32Array;
  const normals = settle(field, at, cell, box.z[0]);
  const around = new Uint32Array(own.size + ghosts.size);
  around.set(made);
  around.set(ghosts.data.subarray(0, ghosts.size), own.size);
  sharpen(at, normals, around, box.z[0], cell);
  return pack({ points: at, normals, faces: made, seam: { index: Uint32Array.from(seam, ([i]) => i), key: Float64Array.from(seam, ([, key]) => key) } });
}

/** A interpolação na grade erra um pouco nas curvas: cada ponto anda até a superfície de verdade. Devolve para onde ela olha ali. */
function settle(field: Field, points: Float32Array, cell: number, table: number): Float32Array {
  const normals = new Float32Array(points.length);
  const step = cell * 0.1;
  for (let i = 0; i < points.length; i += 3) {
    const [x, y, z] = [points[i], points[i + 1], points[i + 2]];
    // O que está na mesa fica na mesa.
    if (Math.abs(z - table) < 1e-3) {
      normals[i + 2] = -1;
      continue;
    }
    const d = field(x, y, z);
    const [gx, gy, gz] = [(field(x + step, y, z) - d) / step, (field(x, y + step, z) - d) / step, (field(x, y, z + step) - d) / step];
    const steep = Math.sqrt(gx * gx + gy * gy + gz * gz);
    if (steep < 1e-6) {
      normals[i + 2] = 1;
      continue;
    }
    const [ux, uy, uz] = [gx / steep, gy / steep, gz / steep];
    normals.set([ux, uy, uz], i);
    const move = clamp(d / steep, -cell * 0.16, cell * 0.16);
    points[i] = x - ux * move;
    points[i + 1] = y - uy * move;
    points[i + 2] = Math.max(table, z - uz * move);
  }
  return normals;
}

/**
 * A grade não sabe onde está a quina e a deixa em degraus. Cada ponto conhece o plano dos vizinhos:
 * onde eles discordam há uma dobra, e o ponto vai para o encontro dos planos. No resto, um leve
 * puxão para a média dos vizinhos espalha os pontos por igual.
 */
function sharpen(points: Float32Array, normals: Float32Array, faces: Uint32Array, table: number, cell: number) {
  const count = points.length / 3;
  // Por ponto: média dos vizinhos (3), soma das direções (3), quádrica dos planos (6 + 3).
  const W = 15;
  const sum = new Float32Array(count * W);
  const uses = new Uint16Array(count);
  for (let i = 0; i < faces.length; i++) {
    const [a, b] = [faces[i], faces[i % 3 === 2 ? i - 2 : i + 1]];
    const [o, p, q] = [a * W, b * 3, a * 3];
    // Distâncias a partir do próprio ponto: os números ficam pequenos e a conta, exata.
    const [x, y, z] = [points[p] - points[q], points[p + 1] - points[q + 1], points[p + 2] - points[q + 2]];
    const [u, v, w] = [normals[p], normals[p + 1], normals[p + 2]];
    const d = u * x + v * y + w * z;
    sum[o] += x;
    sum[o + 1] += y;
    sum[o + 2] += z;
    sum[o + 3] += u;
    sum[o + 4] += v;
    sum[o + 5] += w;
    sum[o + 6] += u * u;
    sum[o + 7] += u * v;
    sum[o + 8] += u * w;
    sum[o + 9] += v * v;
    sum[o + 10] += v * w;
    sum[o + 11] += w * w;
    sum[o + 12] += u * d;
    sum[o + 13] += v * d;
    sum[o + 14] += w * d;
    uses[a]++;
  }
  const limit = cell * 0.45;
  for (let v = 0; v < count; v++) {
    // O pé da peça fica plano na mesa.
    if (!uses[v] || points[v * 3 + 2] - table < 1e-3) continue;
    const s = sum.subarray(v * W, v * W + W);
    const n = uses[v];
    let [x, y, z] = [(s[0] / n) * 0.35, (s[1] / n) * 0.35, (s[2] / n) * 0.35];
    const size = Math.hypot(s[3], s[4], s[5]);
    if (size / n < 0.985 && size > 0) {
      // Mínimo da quádrica, preso de leve perto da média para não disparar ao longo da dobra.
      const hold = 0.06 * n;
      const [a, b, c, d, e, f] = [s[6] + hold, s[7], s[8], s[9] + hold, s[10], s[11] + hold];
      const [p, q, r] = [s[12] + hold * x, s[13] + hold * y, s[14] + hold * z];
      const [i, j, k] = [d * f - e * e, c * e - b * f, b * e - c * d];
      const whole = a * i + b * j + c * k;
      if (whole > 1e-9) {
        x = (i * p + j * q + k * r) / whole;
        y = (j * p + (a * f - c * c) * q + (b * c - a * e) * r) / whole;
        z = (k * p + (b * c - a * e) * q + (a * d - b * b) * r) / whole;
      }
      // Em cima da dobra não há uma direção só: fica zero, e o `lit` separa os lados.
      if (size / n < 0.96) normals.fill(0, v * 3, v * 3 + 3);
    }
    const far = Math.hypot(x, y, z);
    const keep = far > limit ? limit / far : 1;
    points[v * 3] += x * keep;
    points[v * 3 + 1] += y * keep;
    points[v * 3 + 2] = Math.max(table, points[v * 3 + 2] + z * keep);
  }
}

/** Troca muitos triângulos por poucos onde a superfície é lisa, errando no máximo `error` mm. Não mexe na divisa. */
export async function lighten(part: Storey, error: number): Promise<Storey> {
  await MeshoptSimplifier.ready;
  const lock = new Uint8Array(part.points.length / 3);
  for (const i of part.seam.index) lock[i] = 1;
  // Dois pontos no mesmo lugar exato o simplificador toma por um só. Ele enxerga cada um a milésimos do outro.
  const apart = part.points.map((value, i) => value + ((Math.imul(i + 1, 0x9e3779b1) >>> 0) / 2 ** 32 - 0.5) * 2e-3);
  // Em dobra apertada o simplificador às vezes encosta duas paredes na mesma aresta; o trecho fica travado e ele tenta de novo.
  for (let round = 0; round < 5; round++) {
    const [faces] = MeshoptSimplifier.simplifyWithAttributes(part.faces, apart, 3, part.normals, 3, [0.06, 0.06, 0.06], lock, 0, error, ["ErrorAbsolute", "LockBorder"]);
    const knots = crowded(faces, lock.length);
    if (!knots.size) return pack({ ...part, faces });
    for (let ring = 0; ring < 2; ring++) {
      const wider = new Set(knots);
      for (let i = 0; i < part.faces.length; i += 3) if ([0, 1, 2].some((k) => knots.has(part.faces[i + k]))) for (let k = 0; k < 3; k++) wider.add(part.faces[i + k]);
      for (const v of wider) knots.add(v);
    }
    for (const v of knots) lock[v] = 1;
  }
  return part;
}

/** Os pontos das arestas usadas mais de uma vez no mesmo sentido: ali há duas paredes coladas. */
function crowded(faces: Uint32Array, count: number): Set<number> {
  const seen = new Set<number>();
  const found = new Set<number>();
  for (let i = 0; i < faces.length; i++) {
    const [a, b] = [faces[i], faces[i % 3 === 2 ? i - 2 : i + 1]];
    const key = a * count + b;
    if (seen.has(key)) found.add(a).add(b);
    seen.add(key);
  }
  return found;
}

/** Joga fora os pontos que nenhum triângulo usa. */
function pack({ points, normals, faces, seam }: Storey): Storey {
  const renamed = new Int32Array(points.length / 3).fill(-1);
  let count = 0;
  const out = new Uint32Array(faces.length);
  for (let i = 0; i < faces.length; i++) {
    if (renamed[faces[i]] < 0) renamed[faces[i]] = count++;
    out[i] = renamed[faces[i]];
  }
  const [at, up] = [new Float32Array(count * 3), new Float32Array(count * 3)];
  renamed.forEach((to, i) => {
    if (to < 0) return;
    for (let axis = 0; axis < 3; axis++) {
      at[to * 3 + axis] = points[i * 3 + axis];
      up[to * 3 + axis] = normals[i * 3 + axis];
    }
  });
  const kept = [...seam.index.keys()].filter((i) => renamed[seam.index[i]] >= 0);
  return { points: at, normals: up, faces: out, seam: { index: Uint32Array.from(kept, (i) => renamed[seam.index[i]]), key: Float64Array.from(kept, (i) => seam.key[i]) } };
}

/** Costura os andares numa malha só. `pieces` mantém pedaços separados, como as letras; sem ele fica só o maior. */
export function stitch(parts: Storey[], pieces = false): Shell & { normals: Float32Array; faces: Uint32Array; points: Float32Array } {
  const shared = new Map<number, number>();
  let count = 0;
  let size = 0;
  const names = parts.map((part) => {
    const keys = new Map<number, number>();
    part.seam.index.forEach((i, k) => keys.set(i, part.seam.key[k]));
    size += part.faces.length;
    return Uint32Array.from({ length: part.points.length / 3 }, (_, i) => {
      const key = keys.get(i);
      if (key === undefined) return count++;
      if (!shared.has(key)) shared.set(key, count++);
      return shared.get(key)!;
    });
  });
  const whole: Storey = { points: new Float32Array(count * 3), normals: new Float32Array(count * 3), faces: new Uint32Array(size), seam: { index: new Uint32Array(), key: new Float64Array() } };
  let at = 0;
  parts.forEach((part, p) => {
    names[p].forEach((to, i) => {
      whole.points.set(part.points.subarray(i * 3, i * 3 + 3), to * 3);
      whole.normals.set(part.normals.subarray(i * 3, i * 3 + 3), to * 3);
    });
    for (const i of part.faces) whole.faces[at++] = names[p][i];
  });

  // Só o maior pedaço: lasca solta não imprime e bolha fechada por dentro não faz falta.
  const { faces } = whole;
  const parent = Int32Array.from({ length: count }, (_, i) => i);
  const root = (i: number) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  for (let i = 0; i < faces.length; i += 3) {
    parent[root(faces[i + 1])] = root(faces[i]);
    parent[root(faces[i + 2])] = root(faces[i]);
  }
  // Pelo tamanho no espaço, não pela contagem: parte lisa tem pouco triângulo.
  const spans = new Map<number, [number, number, number, number]>();
  // Película sem espessura e bolha (volume negativo) também saem.
  const volumes = new Map<number, number>();
  if (pieces) {
    const { points } = whole;
    for (let i = 0; i < faces.length; i += 3) {
      const [a, b, c] = [faces[i] * 3, faces[i + 1] * 3, faces[i + 2] * 3];
      const [ax, ay, az] = [points[a], points[a + 1], points[a + 2]];
      const [bx, by, bz] = [points[b], points[b + 1], points[b + 2]];
      const [cx, cy, cz] = [points[c], points[c + 1], points[c + 2]];
      const id = root(faces[i]);
      volumes.set(id, (volumes.get(id) ?? 0) + (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6);
    }
  }
  for (let v = 0; v < count; v++) {
    const id = root(v);
    const span = spans.get(id) ?? [Infinity, -Infinity, Infinity, -Infinity];
    const [x, z] = [whole.points[v * 3], whole.points[v * 3 + 2]];
    spans.set(id, [Math.min(span[0], x), Math.max(span[1], x), Math.min(span[2], z), Math.max(span[3], z)]);
  }
  const sizes = [...spans].map(([id, s]) => [id, Math.hypot(s[1] - s[0], s[3] - s[2])]).sort((a, b) => b[1] - a[1]);
  const keep = new Set((pieces ? sizes.filter(([id, span]) => span > 1.2 && volumes.get(id)! > 0.4) : sizes.slice(0, 1)).map(([id]) => id));
  if (keep.size < sizes.length) {
    const kept: number[] = [];
    for (let i = 0; i < faces.length; i += 3) if (keep.has(root(faces[i]))) kept.push(faces[i], faces[i + 1], faces[i + 2]);
    whole.faces = Uint32Array.from(kept);
  }
  return pack(whole);
}

/** Toda aresta é percorrida uma vez em cada sentido? Soma de números embaralhados: zera quando os pares batem. */
export function closed(faces: ArrayLike<number>): boolean {
  let [a, b] = [0, 0];
  const mark = (p: number, q: number, salt: number) => {
    let h = Math.imul(p ^ salt, 0x9e3779b1) ^ Math.imul(q + salt, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35);
    return h ^ (h >>> 13);
  };
  for (let i = 0; i < faces.length; i++) {
    const [p, q] = [faces[i], faces[i % 3 === 2 ? i - 2 : i + 1]];
    const sign = p < q ? 1 : -1;
    const [low, high] = p < q ? [p, q] : [q, p];
    a = (a + sign * mark(low, high, 17)) | 0;
    b = (b + sign * mark(low, high, 9973)) | 0;
  }
  return a === 0 && b === 0;
}

/** A peça inteira de uma vez, sem dividir: para conta pequena e para quando não há como rodar em paralelo. */
export const surface = (field: Field, box: Box, cell: number, pieces = false): Shell => {
  const quick = stitch([storey(field, box, cell)], pieces);
  return closed(quick.faces) ? quick : stitch([storey(field, box, cell, 0, 1, true)], pieces);
};

/** O mesmo que `surface`, já com menos triângulos onde a superfície é lisa. */
export async function sculpt(field: Field, box: Box, cell: number, error: number, pieces = false): Promise<Shell> {
  const light = stitch([await lighten(storey(field, box, cell), error)], pieces);
  return closed(light.faces) ? light : surface(field, box, cell, pieces);
}

/**
 * A mesma malha pronta para a tela: em cima de uma dobra cada lado ganha o próprio ponto, para a luz
 * quebrar na quina em vez de escorrer por ela. Não serve para imprimir, porque ali a malha se abre.
 */
export function lit({ points, faces, normals }: Shell): Shell {
  if (!normals) return { points, faces };
  const count = points.length / 3;
  const plane = (i: number): [number, number, number] => {
    const [a, b, c] = [faces[i] * 3, faces[i + 1] * 3, faces[i + 2] * 3];
    const [ux, uy, uz] = [points[b] - points[a], points[b + 1] - points[a + 1], points[b + 2] - points[a + 2]];
    const [vx, vy, vz] = [points[c] - points[a], points[c + 1] - points[a + 1], points[c + 2] - points[a + 2]];
    return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  };
  const around = new Map<number, number[]>();
  for (let i = 0; i < faces.length; i++) {
    const v = faces[i] * 3;
    if (normals[v] || normals[v + 1] || normals[v + 2]) continue;
    const list = around.get(faces[i]);
    if (list) list.push(i);
    else around.set(faces[i], [i]);
  }
  const index = Uint32Array.from(faces);
  const [extra, up]: [number[], number[]] = [[], []];
  for (const [v, corners] of around) {
    const planes = corners.map((i) => plane(i - (i % 3)));
    const sizes = planes.map((n) => Math.hypot(...n));
    const groups: { sum: [number, number, number]; to: number }[] = [];
    // Do maior triângulo para o menor: os lascados seguem a direção dos grandes.
    const order = corners.map((_, k) => k).sort((a, b) => sizes[b] - sizes[a]);
    for (const k of order) {
      const n = planes[k];
      const size = sizes[k] || 1;
      let group = groups.find(({ sum }) => (sum[0] * n[0] + sum[1] * n[1] + sum[2] * n[2]) / (Math.hypot(...sum) * size) > 0.86);
      if (!group) {
        group = { sum: [0, 0, 0], to: groups.length ? count + extra.length / 3 : v };
        if (groups.length) extra.push(points[v * 3], points[v * 3 + 1], points[v * 3 + 2]);
        groups.push(group);
      }
      for (let axis = 0; axis < 3; axis++) group.sum[axis] += n[axis];
      index[corners[k]] = group.to;
    }
    for (const { sum, to } of groups) {
      const size = Math.hypot(...sum) || 1;
      for (let axis = 0; axis < 3; axis++) up[to * 3 + axis] = sum[axis] / size;
    }
  }
  const [at, out] = [new Float32Array(count * 3 + extra.length), new Float32Array(count * 3 + extra.length)];
  at.set(points);
  at.set(extra, count * 3);
  out.set(normals);
  // Lista esparsa: só os pontos de dobra têm valor.
  up.forEach((value, i) => (out[i] = value));
  return { points: at, faces: index, normals: out };
}
