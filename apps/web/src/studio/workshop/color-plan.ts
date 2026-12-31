/**
 * Em que partes a peça pintada se separa e em que ordem elas saem. A peça é descascada em camadas: sai
 * primeiro o que está por cima (o olho, depois o rosto, depois o véu), cada parte reta, para um lado só e
 * com o fundo plano. O lugar que ela deixa passa para as cores em volta, que saem em seguida.
 */
import { NONE, type Grid, type Labels, type Vec } from "./color-grid";

/** `base`: segura as outras. `inlay`: entra num rebaixo. `chunk`: aparece por todos os lados e pede pino. */
export type Way = "base" | "inlay" | "chunk";

export interface Piece {
  /** Mancha de onde ela veio. */
  patch: number;
  tint: number;
  way: Way;
  /** mm³, pelos cubinhos. */
  volume: number;
  /** Para onde sai da peça montada. Nulo na base. */
  out: Vec | null;
  /** Posição na desmontagem, a partir de zero. */
  turn: number;
  /** Peça em que esta vai pintada, impressa junto. -1: sai sozinha. */
  with: number;
}

export interface Plan {
  /** De que peça é cada cubinho. */
  owner: Uint16Array;
  pieces: Piece[];
  /** Manchas que nenhum lado deixa sair: ficam com a cor do vizinho. */
  stuck: number[];
}

/** Acima disto a mancha dá a volta na peça, e o rebaixo sozinho não segura. */
const TURNED = 0.06;
/** O que sobra de outra cor embaixo de um encaixe não pode ser mais fino que isto, em mm. */
const COVER = 0.9;
/** mm³ */
const CRUMB = 6;
/** O que fazer com uma mancha em vez de separar: imprimir junto, trocando de cor, ou esquecer a cor dela. */
export type Keep = "paint" | "drop";
/** Até onde a tinta desce na mancha impressa junto, em mm. */
const COAT = 1.2;

/** Direções de teste: faces, arestas e quinas de um cubo, e o meio do caminho entre elas. */
const COMPASS: Vec[] = [];
for (let z = -2; z <= 2; z++) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) === 2) COMPASS.push([x, y, z].map((value) => value / Math.hypot(x, y, z)) as Vec);
/** Com até esta parte da cor para trás, a mancha sai; quem perde mais espera o vizinho sair. */
const CLEAN = 0.05;
const MOST = 0.65;
const SAMPLES = 260;
/** O que sobrou de uma mancha vira outra parte só quando ainda é um bom tanto dela. */
const AGAIN = 0.2;
const TRIES = 3;

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * A grade cortada em colunas paralelas a `out`. Cada cubinho está em uma coluna só: numa fatia do eixo
 * principal, a coluna anda inteira junto com as outras.
 */
function columnsOf([wide, deep, tall]: Vec, out: Vec) {
  const size = [wide, deep, tall];
  const strides = [1, wide, wide * deep];
  const main = [0, 1, 2].reduce((a, b) => (Math.abs(out[b]) > Math.abs(out[a]) ? b : a), 0);
  const [u, v] = [0, 1, 2].filter((k) => k !== main);
  const many = size[main];
  const up = out[main] > 0;
  /** Quanto a coluna já andou em cada fatia. */
  const [du, dv] = [new Int32Array(many), new Int32Array(many)];
  for (let level = 0; level < many; level++) [du[level], dv[level]] = [Math.round((out[u] / out[main]) * level), Math.round((out[v] / out[main]) * level)];
  return {
    many,
    keyOf(cell: number): [number, number, number] {
      const z = Math.floor(cell / strides[2]);
      const y = Math.floor((cell - z * strides[2]) / wide);
      const spot = [cell - wide * (y + deep * z), y, z];
      const level = spot[main];
      return [spot[u] - du[level], spot[v] - dv[level], up ? many - 1 - level : level];
    },
    /** O cubinho da coluna, contando de fora para dentro. -1: a coluna passa fora da grade. */
    cellAt(a: number, b: number, down: number): number {
      const level = up ? many - 1 - down : down;
      const [x, y] = [a + du[level], b + dv[level]];
      return x < 0 || y < 0 || x >= size[u] || y >= size[v] ? -1 : x * strides[u] + y * strides[v] + level * strides[main];
    },
    /** mm que a coluna desce a cada passo. */
    drop: 1 / Math.abs(out[main]),
  };
}

const disc = (ring: number) => {
  const spots: [number, number][] = [];
  for (let x = -ring; x <= ring; x++) for (let y = -ring; y <= ring; y++) if (Math.hypot(x, y) < ring + 0.3) spots.push([x, y]);
  return spots;
};
const grown = (spots: Set<string>, ring: number) => {
  const near = disc(ring);
  const out = new Set<string>();
  for (const key of spots) {
    const [a, b] = key.split(",").map(Number);
    for (const [x, y] of near) out.add(`${a + x},${b + y}`);
  }
  return out;
};
const worn = (spots: Set<string>, ring: number) => {
  const near = disc(ring);
  return new Set([...spots].filter((key) => {
    const [a, b] = key.split(",").map(Number);
    return near.every(([x, y]) => spots.has(`${a + x},${b + y}`));
  }));
};
/** Tira do contorno o que é estreito demais, sem mexer no resto. Mancha toda fina fica como está. */
function wideOf(spots: Set<string>): Set<string> {
  // Coluna solta que falhou no meio não conta como borda.
  const full = worn(grown(spots, 2), 2);
  for (const ring of [2, 1]) {
    const open = grown(worn(full, ring), ring);
    const kept = new Set([...spots].filter((key) => open.has(key)));
    if (kept.size > spots.size * 0.72) return kept;
  }
  return spots;
}

/** `depth`: quanto o encaixe entra, em mm. `spare`: mm² de cor que valem mais uma parte da mesma mancha. */
export function planOf(grid: Grid, labels: Labels, depth: number, base: number, kept: Map<number, Keep>, spare: number): Plan {
  const { patches } = labels;
  const host = hostsOf(grid, labels, kept);
  const near = labels.near.map((label) => (label === NONE ? NONE : host[label]));
  const { size, step, inside } = grid;
  const [wide, deep] = size;
  const total = inside.length;
  const sides = [1, -1, wide, -wide, wide * deep, -wide * deep];
  const around: number[] = [];
  for (let z = -1; z <= 1; z++) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (x || y || z) around.push(x + wide * (y + deep * z));
  /** O que ainda não saiu. */
  const left = inside.slice();
  const owner = new Uint16Array(total).fill(NONE);
  const bare = (cell: number) => sides.some((side) => !left[cell + side]);
  /** Cor à vista de cada mancha, e o fundo dos lugares que as outras deixaram para ela. */
  const seen: number[][] = patches.map(() => []);
  const under: number[][] = patches.map(() => []);
  for (let i = 0; i < total; i++) if (left[i] && bare(i)) seen[near[i]].push(i);
  const whole = seen.map((cells) => cells.length);
  const height = (cell: number, out: Vec) => {
    const z = Math.floor(cell / (wide * deep));
    const y = Math.floor((cell - z * wide * deep) / wide);
    return (out[0] * (cell - wide * (y + deep * z)) + out[1] * y + out[2] * z) * step;
  };

  /** Parte da cor à vista que ficaria para trás saindo por ali. */
  const lossOf = (id: number, out: Vec, spots: number[], most: number): number => {
    const columns = columnsOf(size, out);
    let lost = 0;
    for (const spot of spots) {
      const [a, b, stop] = columns.keyOf(spot);
      let solid = false;
      let last = -1;
      for (let down = 0; down <= stop; down++) {
        const cell = columns.cellAt(a, b, down);
        const full = cell >= 0 && left[cell] === 1;
        // Toda superfície no caminho tem de ser da própria mancha.
        if (full !== solid && near[full ? cell : last] !== id) {
          lost++;
          break;
        }
        solid = full;
        if (full) last = cell;
      }
      if (lost / spots.length >= most) return 1;
    }
    return lost / spots.length;
  };
  type Exit = { out: Vec; loss: number; rank: number };
  const exits = new Map<number, Exit | null>();
  const exitOf = (id: number): Exit | null => {
    const cells = seen[id];
    const spots = cells.filter((_, i) => i % Math.max(1, Math.floor(cells.length / SAMPLES)) === 0);
    const { facing } = patches[id];
    let best: Exit | null = null;
    // A frente da mancha e os eixos vêm primeiro: no empate, a parte sai reto.
    for (const out of [facing, ...COMPASS]) {
      const bias = 0.03 * (1 - dot(out, facing));
      const most = Math.min(1, (best?.rank ?? 1) - bias);
      if (most <= 0) continue;
      const loss = lossOf(id, out, spots, most);
      if (loss < 1 && loss + bias < (best?.rank ?? 1)) best = { out, loss, rank: loss + bias };
    }
    return best;
  };

  /** Os cubinhos que saem por ali. `thick` limita a grossura em mm, para não partir o que está atrás. */
  const plug = (id: number, out: Vec, thick: number): number[] => {
    const columns = columnsOf(size, out);
    const doors = new Map<string, [number, number]>();
    for (const cell of [...seen[id], ...under[id]]) {
      const [a, b] = columns.keyOf(cell);
      doors.set(`${a},${b}`, [a, b]);
    }
    const cover = Math.max(1, Math.round(COVER / step / columns.drop));
    const reach = thick / step / columns.drop;
    /** Cada trecho cheio que é dela: de cima até onde dá para descer. */
    const runs: { a: number; b: number; from: number; to: number; top: number }[] = [];
    for (const [a, b] of doors.values()) {
      for (let down = 0; down < columns.many; ) {
        let cell = columns.cellAt(a, b, down);
        if (cell < 0 || !left[cell]) {
          down++;
          continue;
        }
        if (near[cell] !== id) break;
        const from = down;
        const top = height(cell, out);
        let last = cell;
        while (down < columns.many && (cell = columns.cellAt(a, b, down)) >= 0 && left[cell]) [last, down] = [cell, down + 1];
        // Atrás é de outra cor: deixa a casca dela.
        const through = near[last] === id;
        runs.push({ a, b, from, to: through ? down : down - cover, top });
        if (!through) break;
      }
    }
    if (!runs.length) return [];
    // Fio mais fino que o bico não imprime e quebra na mão: a coluna fica com o vizinho.
    const kept = wideOf(new Set(runs.map(({ a, b }) => `${a},${b}`)));
    for (let i = runs.length; i--; ) if (!kept.has(`${runs[i].a},${runs[i].b}`)) runs.splice(i, 1);
    const tops = runs.map(({ top }) => top).sort((x, y) => x - y);
    const floor = tops[Math.floor(tops.length * 0.01)] - depth;
    const cells: number[] = [];
    for (const { a, b, from, to } of runs) {
      for (let down = from; down < Math.min(to, from + reach); down++) {
        const cell = columns.cellAt(a, b, down);
        if (height(cell, out) < floor) break;
        cells.push(cell);
      }
    }
    return cells;
  };

  const queue = new Int32Array(total);
  /** Em que passada cada cubinho foi visto: não precisa limpar entre uma e outra. */
  const mark = new Uint16Array(total);
  let pass = 0;
  /** Chama `see` para cada bloco solto do que `has` diz que existe. A fila só vale dentro da chamada. */
  const flood = (starts: Iterable<number>, has: Uint8Array, see: (block: Int32Array) => void) => {
    pass++;
    const [ahead, behind, right, back, above, below] = sides;
    for (const start of starts) {
      if (!has[start] || mark[start] === pass) continue;
      let [head, tail] = [0, 1];
      const reach = (next: number) => {
        if (!has[next] || mark[next] === pass) return;
        mark[next] = pass;
        queue[tail++] = next;
      };
      queue[0] = start;
      mark[start] = pass;
      while (head < tail) {
        const here = queue[head++];
        reach(here + ahead);
        reach(here + behind);
        reach(here + right);
        reach(here + back);
        reach(here + above);
        reach(here + below);
      }
      see(queue.subarray(0, tail));
    }
  };
  const blocks = (starts: Iterable<number>, has: Uint8Array): number[][] => {
    const found: number[][] = [];
    flood(starts, has, (block) => found.push(Array.from(block)));
    return found.sort((a, b) => b.length - a.length);
  };
  const crumb = CRUMB / step ** 3;
  /** Quantos pedaços de verdade sobram se `cells` sair. Só importa quem encosta neles. */
  const splits = (cells: number[]): number => {
    for (const cell of cells) left[cell] = 0;
    const rim = new Set<number>();
    for (const cell of cells) for (const side of sides) if (left[cell + side]) rim.add(cell + side);
    let many = 0;
    flood(rim, left, ({ length }) => (many += length > crumb * 4 ? 1 : 0));
    for (const cell of cells) left[cell] = 1;
    return many;
  };

  const pieces: Piece[] = [{ patch: base, tint: patches[base].tint, way: "base", volume: 0, out: null, turn: 0, with: -1 }];
  const waiting = new Set(patches.map((_, id) => id).filter((id) => id !== base && seen[id].length));
  const stuck: number[] = [];
  const tries = new Map<number, number>();
  /** Quanto de cor à vista, em cubinhos, vale mais uma parte da mesma mancha. */
  const worth = (id: number) => Math.max(spare / step ** 2, whole[id] * 0.09);
  const shown = (block: number[], id: number) => {
    const own = new Set(seen[id]);
    return block.reduce((sum, cell) => sum + (own.has(cell) ? 1 : 0), 0);
  };
  let turn = 0;

  /** A mancha saiu, ou desistiu: o que está nu e era dela passa para as cores em volta. */
  const hand = (id: number, fresh: Set<number>) => {
    const open = new Set(fresh);
    for (const cell of [...seen[id], ...under[id]]) if (left[cell]) open.add(cell);
    under[id] = [];
    const rest = seen[id].filter((cell) => left[cell]);
    const stays = waiting.has(id);
    if (stays) for (const cell of rest) open.delete(cell);
    seen[id] = stays ? rest : [];
    let edge: number[] = [];
    for (const cell of open) {
      for (const side of around) {
        const next = cell + side;
        if (left[next] && !open.has(next) && near[next] !== id && bare(next)) edge.push(next);
      }
    }
    while (edge.length) {
      const ahead: number[] = [];
      for (const cell of edge) {
        for (const side of around) {
          const next = cell + side;
          if (!open.delete(next)) continue;
          near[next] = near[cell];
          under[near[cell]].push(next);
          ahead.push(next);
        }
      }
      edge = ahead;
    }
    for (const cell of open) near[cell] = base;
  };

  while (waiting.size) {
    let pick: { id: number; exit: Exit } | null = null;
    for (const id of waiting) {
      if (!exits.has(id)) exits.set(id, exitOf(id));
      const exit = exits.get(id);
      if (!exit) continue;
      const [clean, was] = [exit.loss <= CLEAN, pick && pick.exit.loss <= CLEAN];
      // Entre as que saem inteiras, a menor vai primeiro: é ela que está em cima da outra.
      if (!pick || (clean && !was) || (clean && was && seen[id].length < seen[pick.id].length) || (!clean && !was && exit.loss < pick.exit.loss)) pick = { id, exit };
    }
    const done = (id: number, fresh: Set<number>) => {
      hand(id, fresh);
      // Quem já sai sem perder nada continua saindo.
      for (const [other, exit] of exits) if (other === id || !exit || exit.loss > 0) exits.delete(other);
    };
    if (!pick || pick.exit.loss > MOST) {
      for (const id of [...waiting]) {
        waiting.delete(id);
        if (!pieces.some(({ patch }) => patch === id)) stuck.push(id);
        done(id, new Set());
      }
      break;
    }
    const { id, exit: { out } } = pick;
    let cells = plug(id, out, Infinity);
    // Fundo plano sempre que der; se ele parte o que fica atrás, a parte vira casca grossa.
    for (const thick of [depth * 3, depth * 1.5]) {
      if (!cells.length || splits(cells) < 2) break;
      cells = plug(id, out, thick);
    }
    const has = new Uint8Array(total);
    for (const cell of cells) has[cell] = 1;
    // Lasca do lado da parte principal não vale uma peça: fica com o vizinho.
    const good = blocks(cells, has).filter((block, _, [largest]) => block.length > crumb && (block.length > largest.length * AGAIN || shown(block, id) > worth(id)));
    const fresh = new Set<number>();
    tries.set(id, (tries.get(id) ?? 0) + 1);
    for (const block of good) {
      const slot = pieces.length;
      pieces.push({ patch: id, tint: patches[id].tint, way: patches[id].behind < TURNED ? "inlay" : "chunk", volume: 0, out, turn: turn++, with: -1 });
      for (const cell of block) [owner[cell], left[cell]] = [slot, 0];
    }
    for (const block of good) for (const cell of block) for (const side of sides) if (left[cell + side]) fresh.add(cell + side);
    const rest = seen[id].reduce((sum, cell) => sum + left[cell], 0);
    if (!good.length || tries.get(id)! >= TRIES || (rest < whole[id] * AGAIN && rest < worth(id))) waiting.delete(id);
    if (!good.length && !pieces.some(({ patch }) => patch === id)) stuck.push(id);
    done(id, fresh);
  }

  // O que sobrou é a base. Pedaço solto grande vira parte dela à parte; migalha passa para quem encosta.
  const rest = blocks(
    left.keys(),
    left,
  );
  rest.forEach((block, index) => {
    let slot = 0;
    if (index && block.length <= crumb * 4) {
      const votes = new Map<number, number>();
      for (const cell of block) for (const side of sides) if (inside[cell + side] && owner[cell + side] !== NONE) votes.set(owner[cell + side], (votes.get(owner[cell + side]) ?? 0) + 1);
      slot = [...votes].reduce((a, b) => (b[1] > a[1] ? b : a), [0, 0])[0];
    } else if (index) {
      slot = pieces.length;
      pieces.push({ patch: base, tint: patches[base].tint, way: "chunk", volume: 0, out: null, turn: turn++, with: -1 });
    }
    for (const cell of block) owner[cell] = slot;
  });
  pieces[0].turn = turn;
  for (const slot of owner) if (slot !== NONE) pieces[slot].volume += step ** 3;
  const plan: Plan = { owner, pieces, stuck };
  return kept.size ? coated(grid, labels, plan, kept, host) : plan;
}

/** Cada mancha que não se separa passa para a vizinha com quem tem mais divisa. */
function hostsOf({ size: [wide, deep] }: Grid, { patches, near, skin }: Labels, kept: Map<number, Keep>): number[] {
  if (!kept.size) return patches.map((_, id) => id);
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
  return host;
}

/** A tinta das manchas impressas junto: uma casca fina em cima da peça que as leva. */
function coated(grid: Grid, { patches, near, away }: Labels, { owner, pieces, stuck }: Plan, kept: Map<number, Keep>, host: number[]): Plan {
  const out = owner.slice();
  const all = [...pieces];
  const slots = new Map<number, number>();
  for (let i = 0; i < owner.length; i++) {
    if (owner[i] === NONE || kept.get(near[i]) !== "paint" || away[i] * grid.step > COAT) continue;
    const { tint } = patches[near[i]];
    const { patch, way, tint: under } = pieces[owner[i]];
    // Só tinge a peça que leva a mancha: a vizinha que passa por baixo dela não aparece.
    if (under === tint || (patch !== host[near[i]] && way !== "base")) continue;
    const key = near[i] * NONE + owner[i];
    let slot = slots.get(key);
    if (slot === undefined) {
      slot = all.length;
      slots.set(key, slot);
      const host = pieces[owner[i]];
      all.push({ ...host, patch: near[i], tint, way: "inlay", volume: 0, with: owner[i], turn: -2 });
    }
    out[i] = slot;
    all[slot].volume += grid.step ** 3;
  }
  return { owner: out, pieces: all, stuck };
}
