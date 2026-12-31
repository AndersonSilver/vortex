/**
 * De quem é cada cubinho e em que ordem as partes saem da peça. Mancha que se vê inteira de um lado vira
 * encaixe reto, de fundo plano; a que dá a volta leva o volume que fica mais perto dela.
 */
import { NONE, spread, type Grid, type Labels, type Vec } from "./color-grid";

/** `base`: segura as outras. `inlay`: entra reto, como tampa. `chunk`: pedaço inteiro da peça. */
export type Way = "base" | "inlay" | "chunk";

export interface Piece {
  /** Manchas que ela leva. */
  patches: number[];
  tint: number;
  way: Way;
  /** mm³, pelos cubinhos. */
  volume: number;
  /** Para onde sai da peça montada. Nulo: não achei saída. */
  out: Vec | null;
  /** Posição na desmontagem, a partir de zero. */
  turn: number;
  /** Peça em que esta vai pintada, impressa junto. -1: sai sozinha. */
  with: number;
  /** Parte da cor dela que ficou com o vizinho para ela conseguir sair, de 0 a 1. */
  lost: number;
}

export interface Plan {
  /** Que peça ocupa cada cubinho; `NONE` do lado de fora. */
  owner: Uint16Array;
  pieces: Piece[];
}

const TURNED = 0.06;
/** O que sobra de outra cor em cima de um encaixe não pode ser mais fino que isto, em mm. */
const COVER = 0.9;
const CRUMB = 6;

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** O que fazer com uma mancha em vez de separar: imprimir junto, trocando de cor, ou esquecer a cor dela. */
export type Keep = "paint" | "drop";
/** Até onde a tinta desce na mancha impressa junto, em mm. */
const COAT = 1.2;

/** `depth`: quanto o encaixe entra, em mm. */
export function planOf(grid: Grid, labels: Labels, depth: number, base: number, kept: Map<number, Keep>): Plan {
  const { patches, away, skin } = labels;
  const near = kept.size ? hosted(grid, labels, kept) : labels.near;
  const { size, step, from, inside } = grid;
  const [wide, deep, tall] = size;
  const total = inside.length;
  const at = (cell: number): Vec => {
    const z = Math.floor(cell / (wide * deep));
    const y = Math.floor((cell - z * wide * deep) / wide);
    return [from[0] + (cell - wide * (y + deep * z)) * step, from[1] + y * step, from[2] + z * step];
  };
  const sides = [1, -1, wide, -wide, wide * deep, -wide * deep];

  // Quem toca quem na superfície: mancha com um vizinho só está dentro dele.
  const touch = patches.map(() => new Map<number, number>());
  const lows = patches.map(() => Infinity);
  for (let i = 0; i < total; i++) {
    if (!skin[i]) continue;
    const id = near[i];
    lows[id] = Math.min(lows[id], dot(at(i), patches[id].facing));
    for (const side of sides) {
      const other = near[i + side];
      if (!skin[i + side] || other === id) continue;
      touch[id].set(other, (touch[id].get(other) ?? 0) + 1);
    }
  }
  const way = patches.map(({ behind }, id): Way => (id === base ? "base" : behind < TURNED ? "inlay" : "chunk"));
  const inlays = patches.map((_, id) => id).filter((id) => way[id] === "inlay").sort((a, b) => patches[b].area - patches[a].area);
  /** O encaixe em que esta mancha está cravada, se houver. */
  const host = patches.map((_, id) => {
    if (way[id] !== "inlay" || touch[id].size !== 1) return -1;
    const [other] = touch[id].keys();
    return way[other] === "inlay" && patches[other].area > patches[id].area ? other : -1;
  });

  // Embaixo dos encaixes fica quem estaria mais perto se eles não existissem.
  const owner = new Uint16Array(near);
  if (inlays.length) {
    const far = new Float32Array(total).fill(1e6);
    owner.fill(NONE);
    for (let i = 0; i < total; i++) if (skin[i] && way[near[i]] !== "inlay") [owner[i], far[i]] = [near[i], 0];
    spread(size, owner, far);
  }
  for (const id of inlays) {
    const { facing } = patches[id];
    const inner = host[id] >= 0;
    const floor = lows[id] - (inner ? Math.max(0.8, depth * 0.6) : depth);
    const mine = (label: number) => label === id || host[label] === id;
    // Só os cubinhos na sombra da mancha: anda da superfície para dentro e confere cada um.
    const seen = new Set<number>();
    const queue: number[] = [];
    for (let i = 0; i < total; i++) if (skin[i] && mine(near[i])) queue.push(i), seen.add(i);
    const leaves = (cell: number): boolean => {
      const z = Math.floor(cell / (wide * deep));
      const y = Math.floor((cell - z * wide * deep) / wide);
      const x = cell - wide * (y + deep * z);
      let last = cell;
      for (let s = 0.5; ; s += 0.5) {
        const here = Math.round(x + facing[0] * s) + wide * (Math.round(y + facing[1] * s) + deep * Math.round(z + facing[2] * s));
        if (!inside[here]) return mine(near[last]);
        last = here;
      }
    };
    while (queue.length) {
      const cell = queue.pop()!;
      if (inside[cell]) {
        if (dot(at(cell), facing) < floor) continue;
        if (!mine(near[cell]) && away[cell] * step < COVER) continue;
        if (!leaves(cell)) continue;
        owner[cell] = id;
      } else if (!skin[cell]) continue;
      else owner[cell] = id;
      for (const side of sides) {
        const next = cell + side;
        if (seen.has(next)) continue;
        seen.add(next);
        queue.push(next);
      }
    }
  }

  const { block, pieces } = blocksOf(grid, owner, CRUMB, (patch) => ({ patches: [patch], tint: patches[patch].tint, way: way[patch] }));
  const plan = order(grid, skin, block, pieces, patches.map(({ facing }) => facing));
  return kept.size ? coated(grid, labels, plan, kept) : plan;
}

/** Cada mancha que não se separa passa para a vizinha com quem tem mais divisa. */
function hosted({ size: [wide, deep] }: Grid, { patches, near, skin }: Labels, kept: Map<number, Keep>): Uint16Array {
  const shared = patches.map(() => new Map<number, number>());
  for (let i = 0; i < near.length; i++) {
    if (!skin[i]) continue;
    for (const side of [1, wide, wide * deep]) {
      const [a, b] = [near[i], near[i + side]];
      if (!skin[i + side] || a === b) continue;
      shared[a].set(b, (shared[a].get(b) ?? 0) + 1);
      shared[b].set(a, (shared[b].get(a) ?? 0) + 1);
    }
  }
  const host = patches.map((_, id) => id);
  // Mancha junta dentro de mancha junta: segue até achar uma que saia.
  for (let round = 0; round < 8; round++) {
    for (const id of kept.keys()) {
      if (!kept.has(host[id])) continue;
      const [to] = [...shared[id]].filter(([other]) => !kept.has(host[other])).reduce((a, b) => (b[1] > a[1] ? b : a), [-1, 0]);
      if (to >= 0) host[id] = host[to];
    }
  }
  return near.map((label) => (label === NONE ? NONE : host[label]));
}

/** A tinta das manchas impressas junto: uma casca fina em cima da peça que as leva. */
function coated(grid: Grid, { patches, near, away }: Labels, { owner, pieces }: Plan, kept: Map<number, Keep>): Plan {
  const out = owner.slice();
  const all = [...pieces];
  const slots = new Map<number, number>();
  for (let i = 0; i < owner.length; i++) {
    if (owner[i] === NONE || kept.get(near[i]) !== "paint" || away[i] * grid.step > COAT) continue;
    const { tint } = patches[near[i]];
    if (pieces[owner[i]].tint === tint) continue;
    const key = near[i] * NONE + owner[i];
    let slot = slots.get(key);
    if (slot === undefined) {
      slot = all.length;
      slots.set(key, slot);
      const host = pieces[owner[i]];
      all.push({ ...host, patches: [near[i]], tint, way: "inlay", volume: 0, lost: 0, with: owner[i], turn: -2 });
    }
    out[i] = slot;
    all[slot].volume += grid.step ** 3;
  }
  return { owner: out, pieces: all };
}

/** Cada bloco solto é uma peça. Migalha passa para quem ela encosta. */
function blocksOf(grid: Grid, owner: Uint16Array, crumb: number, about: (label: number) => Pick<Piece, "patches" | "tint" | "way">): { block: Uint16Array; pieces: Piece[]; label: number[] } {
  const { size: [wide, deep], step, inside } = grid;
  const total = inside.length;
  const sides = [1, -1, wide, -wide, wide * deep, -wide * deep];
  const block = new Uint16Array(total).fill(NONE);
  const found: { label: number; cells: Int32Array | null; count: number }[] = [];
  const queue = new Int32Array(total);
  const largest = new Map<number, number>();
  for (let seed = 0; seed < total; seed++) {
    if (!inside[seed] || block[seed] !== NONE) continue;
    const id = found.length;
    let [head, tail] = [0, 1];
    queue[0] = seed;
    block[seed] = id;
    while (head < tail) {
      const here = queue[head++];
      for (const side of sides) {
        const next = here + side;
        if (!inside[next] || block[next] !== NONE || owner[next] !== owner[seed]) continue;
        block[next] = id;
        queue[tail++] = next;
      }
    }
    const label = owner[seed];
    found.push({ label, cells: tail * step ** 3 < crumb ? queue.slice(0, tail) : null, count: tail });
    if (tail > (found[largest.get(label) ?? -1]?.count ?? 0)) largest.set(label, id);
  }
  const alive = found.map(() => true);
  found.forEach(({ cells, count }, id) => {
    if (!cells) return;
    const votes = new Map<number, number>();
    for (const cell of cells) for (const side of sides) if (inside[cell + side] && block[cell + side] !== id) votes.set(block[cell + side], (votes.get(block[cell + side]) ?? 0) + 1);
    const [to] = [...votes].reduce((a, b) => (b[1] > a[1] ? b : a), [-1, 0]);
    if (to < 0) return;
    for (const cell of cells) block[cell] = to;
    found[to].count += count;
    alive[id] = false;
  });
  const slot = new Map<number, number>();
  found.forEach((_, id) => alive[id] && slot.set(id, slot.size));
  for (let i = 0; i < total; i++) if (block[i] !== NONE) block[i] = slot.get(block[i])!;
  const kept = found.filter((_, id) => alive[id]);
  return { block, label: kept.map(({ label }) => label), pieces: kept.map(({ label, count }) => ({ ...about(label), volume: count * step ** 3, out: null, turn: -1, with: -1, lost: 0 })) };
}

/** Direções de teste: faces, arestas e quinas de um cubo, e o meio do caminho entre elas. */
const COMPASS: Vec[] = [];
for (let z = -2; z <= 2; z++) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) === 2) COMPASS.push([x, y, z].map((value) => value / Math.hypot(x, y, z)) as Vec);
/** Parte da mancha que pode ficar com a cor do vizinho para a peça conseguir sair. */
const YIELD = 0.12;
const YIELD_MOST = 0.3;
const SAMPLES = 500;

/**
 * Desmonta de fora para dentro: sai primeiro quem perde menos. O que trava a saída, escondido embaixo do
 * vizinho, passa para ele. Quem não sai inteiro tenta sair em duas metades, uma para cada lado.
 */
function order(grid: Grid, skin: Uint8Array, first: Uint16Array, start: Piece[], facings: Vec[]): Plan {
  const { size: [wide, deep, tall], inside } = grid;
  const total = inside.length;
  const stride = Math.max(1, Math.round(Math.max(wide, deep, tall) / 110));
  const [w, d, t] = [wide, deep, tall].map((side) => Math.ceil(side / stride));
  const small = new Uint16Array(w * d * t);
  const owner = first;
  const pieces = start;
  const gone = pieces.map(() => false);
  const spotOf = (cell: number): Vec => {
    const z = Math.floor(cell / (wide * deep));
    const y = Math.floor((cell - z * wide * deep) / wide);
    return [cell - wide * (y + deep * z), y, z];
  };
  const shrink = () => {
    const half = stride >> 1;
    for (let z = 0; z < t; z++) for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) small[x + w * (y + d * z)] = owner[Math.min(wide - 1, x * stride + half) + wide * (Math.min(deep - 1, y * stride + half) + deep * Math.min(tall - 1, z * stride + half))];
  };
  /** Os cubinhos de cada peça, para não varrer a grade toda a cada pergunta. */
  const cells: number[][] = pieces.map(() => []);
  for (let i = 0; i < total; i++) if (owner[i] !== NONE) cells[owner[i]].push(i);
  /** Amostra da peça: os pontos à vista e alguns de dentro. */
  const samples = (id: number, keep?: (spot: Vec) => boolean) => {
    const [seen, deepIn]: [number[], number[]] = [[], []];
    for (const i of cells[id]) {
      if (keep && !keep(spotOf(i))) continue;
      (skin[i] || skin[i + 1] || skin[i - 1] || skin[i + wide] || skin[i - wide] || skin[i + wide * deep] || skin[i - wide * deep] ? seen : deepIn).push(i);
    }
    const thin = (from: number[], most: number) => from.filter((_, i) => i % Math.max(1, Math.floor(from.length / most)) === 0).map(spotOf);
    return { seen: thin(seen, SAMPLES), deepIn: thin(deepIn, SAMPLES / 3) };
  };
  const hits = ([x0, y0, z0]: Vec, id: number, [vx, vy, vz]: Vec): boolean => {
    const [bx, by, bz] = [(x0 + 0.5) / stride - 0.5, (y0 + 0.5) / stride - 0.5, (z0 + 0.5) / stride - 0.5];
    for (let s = 1.6; ; s++) {
      const [x, y, z] = [Math.round(bx + vx * s), Math.round(by + vy * s), Math.round(bz + vz * s)];
      if (x < 0 || y < 0 || z < 0 || x >= w || y >= d || z >= t) return false;
      const other = small[x + w * (y + d * z)];
      if (other !== NONE && other !== id && !gone[other]) return true;
    }
  };
  type Exit = { out: Vec; cost: number };
  const exitOf = (id: number, ways: Vec[], keep?: (spot: Vec) => boolean): Exit | null => {
    const { seen, deepIn } = samples(id, keep);
    if (!seen.length && !deepIn.length) return null;
    let best: Exit | null = null;
    for (const out of ways) {
      const most = best?.cost ?? 1;
      const rate = (spots: Vec[], share: number) => {
        let count = 0;
        for (const spot of spots) if (hits(spot, id, out) && (++count / spots.length) * share >= most) break;
        return spots.length ? (count / spots.length) * share : 0;
      };
      const seenLost = rate(seen, 1);
      if (seenLost >= most) continue;
      const cost = seenLost + rate(deepIn, 0.12);
      if (cost < most) best = { out, cost };
      if (cost === 0) break;
    }
    return best;
  };
  /** O que bateria em outra no caminho passa para ela. */
  const carve = (id: number, [vx, vy, vz]: Vec) => {
    const give: [number, number][] = [];
    for (const cell of cells[id]) {
      const [x0, y0, z0] = spotOf(cell);
      for (let s = 1; ; s += 0.7) {
        const [x, y, z] = [Math.round(x0 + vx * s), Math.round(y0 + vy * s), Math.round(z0 + vz * s)];
        if (x < 0 || y < 0 || z < 0 || x >= wide || y >= deep || z >= tall) break;
        const other = owner[x + wide * (y + deep * z)];
        if (other === NONE || other === id || gone[other]) continue;
        give.push([cell, other]);
        break;
      }
    }
    for (const [cell, other] of give) {
      owner[cell] = other;
      cells[other].push(cell);
    }
    cells[id] = cells[id].filter((cell) => owner[cell] === id);
  };
  const main = pieces.reduce((best, piece, id) => (piece.way === "base" && (best < 0 || piece.volume > pieces[best].volume) ? id : best), -1);
  pieces.forEach((piece, id) => {
    if (piece.way === "base" && id !== main) piece.way = "chunk";
  });
  const waysOf = ({ way, patches: [patch] }: Piece) => (way === "inlay" && !last ? [facings[patch]] : [facings[patch], ...COMPASS]);
  /** Já tentou tudo: vale perder mais cor e sair torto. */
  let last = false;
  let turn = 0;
  const leave = (id: number, { out, cost }: Exit) => {
    if (cost > 0) carve(id, out);
    gone[id] = true;
    Object.assign(pieces[id], { out, turn: turn++, lost: cost });
    shrink();
  };
  shrink();
  const halved = new Set<number>();
  for (;;) {
    let best: { id: number; exit: Exit } | null = null;
    for (let id = 0; id < pieces.length; id++) {
      if (gone[id] || id === main) continue;
      const exit = exitOf(id, waysOf(pieces[id])) ?? null;
      if (!exit) continue;
      const rank = exit.cost + (pieces[id].way === "inlay" ? 0 : 0.004);
      if (!best || rank < best.exit.cost + (pieces[best.id].way === "inlay" ? 0 : 0.004)) best = { id, exit };
      if (exit.cost === 0 && pieces[id].way === "inlay") break;
    }
    if (!best) best = { id: -1, exit: { out: [0, 0, 1], cost: 1 } };
    if (best.exit.cost <= (last ? YIELD_MOST : YIELD)) {
      leave(best.id, best.exit);
      last = false;
      continue;
    }
    // Ninguém sai inteiro: a menor que ainda não foi partida tenta sair em duas.
    const id = pieces.map((_, i) => i).filter((i) => !gone[i] && i !== main && !halved.has(i)).sort((a, b) => pieces[a].volume - pieces[b].volume)[0];
    if (id === undefined) {
      if (last) break;
      last = true;
      continue;
    }
    halved.add(id);
    const middle: Vec = [0, 0, 0];
    for (const cell of cells[id]) spotOf(cell).forEach((value, k) => (middle[k] += value));
    middle.forEach((value, k) => (middle[k] = value / cells[id].length));
    let pick: { way: Vec; a: Exit; b: Exit; cost: number } | null = null;
    for (const way of COMPASS.filter(([x, y, z]) => x > 0 || (x === 0 && (y > 0 || (y === 0 && z > 0))))) {
      const side = ([x, y, z]: Vec) => (x - middle[0]) * way[0] + (y - middle[1]) * way[1] + (z - middle[2]) * way[2];
      const back = way.map((value) => -value) as Vec;
      const a = exitOf(id, [way], (spot) => side(spot) > 0);
      if (!a || a.cost > YIELD * 1.6) continue;
      const b = exitOf(id, [back], (spot) => side(spot) <= 0);
      if (!b || b.cost > YIELD * 1.6) continue;
      if (!pick || a.cost + b.cost < pick.cost) pick = { way, a, b, cost: a.cost + b.cost };
    }
    if (!pick) continue;
    const { way, a, b } = pick;
    const twin = pieces.length;
    pieces.push({ ...pieces[id] });
    gone.push(false);
    halved.add(twin);
    for (const cell of cells[id]) {
      const [x, y, z] = spotOf(cell);
      if ((x - middle[0]) * way[0] + (y - middle[1]) * way[1] + (z - middle[2]) * way[2] <= 0) owner[cell] = twin;
    }
    cells.push(cells[id].filter((cell) => owner[cell] === twin));
    cells[id] = cells[id].filter((cell) => owner[cell] === id);
    shrink();
    leave(id, a);
    leave(twin, b);
  }
  if (main >= 0) pieces[main].turn = turn;
  // O que foi cedido pode ter ficado solto: quem sobrou encosta de novo no vizinho.
  const done = blocksOf(grid, owner, CRUMB, (label) => pieces[label]);
  const biggest = new Map<number, number>();
  done.label.forEach((label, id) => {
    const old = biggest.get(label);
    if (old === undefined || done.pieces[id].volume > done.pieces[old].volume) biggest.set(label, id);
  });
  done.pieces.forEach((piece, id) => Object.assign(piece, { out: pieces[done.label[id]].out, turn: pieces[done.label[id]].turn, lost: pieces[done.label[id]].lost, way: biggest.get(done.label[id]) === id ? piece.way : piece.way === "base" ? "chunk" : piece.way }));
  return { owner: done.block, pieces: done.pieces };
}
