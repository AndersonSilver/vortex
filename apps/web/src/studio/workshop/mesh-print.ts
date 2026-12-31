/**
 * O que uma placa pede da impressora, cor por cor: peça, suporte, purga na troca de filamento e torre de
 * limpeza. As cores de cada camada saem da pintura; a ordem das trocas é a que gasta menos purga, como o
 * fatiador faz.
 */
import { seamsOf } from "./mesh-seams";
import { skinOf, type Deep } from "./thin";
import type { Paint, Solid } from "./mesh-file";
import type { Filament, Recipe } from "./recipe";

/** O que uma peça leva para a placa, antes de saber com quem divide a mesa. Volumes em mm³. */
export interface Load {
  height: number;
  /** Casca e miolo cheio (sem a porcentagem) de cada cor. */
  shell: Float64Array;
  core: Float64Array;
  /** Que cores aparecem em cada camada, um bit por filamento. */
  layers: Uint32Array;
  /** Vão a sustentar em cada camada. */
  held: Float64Array;
  /** Paredes, contando a divisa entre cores, e sombra na mesa, em mm². */
  sides: number;
  shadow: number;
  /** Regiões de cor somadas nas camadas: cada uma é um deslocamento a mais. */
  visits: number;
  /** mm² */
  overhang: number;
  contact: number;
}

const identity = (count: number) => Uint32Array.from({ length: count }, (_, i) => i);

export function loadOf(solid: Solid, paint: Paint | null, tint: number, recipe: Recipe, tints: number): Load {
  const { layer } = recipe;
  const wall = recipe.walls > 0 ? 0.42 + 0.45 * (recipe.walls - 1) : 0;
  const skin = { side: wall, up: recipe.tops * layer, down: recipe.bottoms * layer };
  let height = 0;
  for (let i = 2; i < solid.points.length; i += 3) height = Math.max(height, solid.points[i]);
  const steps = Math.max(1, Math.round(height / layer));
  const load: Load = { height, shell: new Float64Array(tints), core: new Float64Array(tints), layers: new Uint32Array(steps), held: new Float64Array(steps), sides: 0, shadow: 0, visits: 0, overhang: 0, contact: 0 };
  // Vão e contato são da peça inteira; casca e miolo, de cada parte.
  const deep: Deep = { gaps: [], sides: 0, shadow: 0 };
  const { gaps } = deep;
  const whole = skinOf(solid.points, solid.faces, skin, deep);
  load.sides = deep.sides;
  load.shadow = deep.shadow;
  load.overhang = whole.overhang;
  load.contact = whole.contact;
  for (let i = 0; i < gaps.length; i += 3) {
    const [from, to] = [Math.max(0, Math.round(gaps[i] / layer)), Math.min(steps, Math.round(gaps[i + 1] / layer))];
    for (let step = from; step < to; step++) load.held[step] += gaps[i + 2] * layer;
  }
  if (!paint) {
    load.shell[tint] = whole.shell;
    load.core[tint] = whole.volume - whole.shell;
    load.layers.fill((1 << tint) >>> 0);
    load.visits = steps;
    return load;
  }

  // Área de cada cor em cada camada: mancha menor que um fio não vira troca.
  const area = Array.from({ length: tints }, () => new Float64Array(steps));
  const shells = new Map<number, { points: number; from: number; share: Map<number, number> }>();
  for (const { shell, tint: color, from, count } of paint.runs) {
    const group = shells.get(shell) ?? { points: 0, from, share: new Map<number, number>() };
    shells.set(shell, group);
    group.points += count;
    let total = 0;
    for (let i = from * 9; i < (from + count) * 9; i += 9) {
      const p = paint.points;
      const [ux, uy, uz, vx, vy, vz] = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2], p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]];
      const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      const double = Math.hypot(nx, ny, nz);
      if (!double) continue;
      total += double / 2;
      const [low, high] = [Math.min(p[i + 2], p[i + 5], p[i + 8]), Math.max(p[i + 2], p[i + 5], p[i + 8])];
      let first = Math.min(steps - 1, Math.max(0, Math.floor(low / layer + 0.5 - 1e-6)));
      let last = Math.min(steps - 1, Math.max(first, Math.ceil(high / layer - 0.5) - 1));
      const spread = double / 2 / (last - first + 1);
      // A cor de um topo desce algumas camadas para dentro da peça; a de um fundo sobe.
      if (nz > double * 0.5) first = Math.max(0, first - recipe.soakTop + 1);
      else if (nz < -double * 0.5) last = Math.min(steps - 1, last + recipe.soakBottom - 1);
      for (let step = first; step <= last; step++) area[color][step] += spread;
    }
    group.share.set(color, (group.share.get(color) ?? 0) + total);
  }
  let sum = 0;
  for (const [shell, { points, from, share }] of shells) {
    const own = paint.points.subarray(from * 9, (from + points) * 9);
    const { volume, shell: crust } = skinOf(own, identity(points * 3), skin);
    sum += volume;
    let [part, extra] = [share, 0];
    if (share.size > 1) {
      const tintOf = new Uint8Array(points);
      for (const run of paint.runs) if (run.shell === shell) tintOf.fill(run.tint, run.from - from, run.from - from + run.count);
      const seams = seamsOf(own, tintOf, wall);
      if (seams) {
        part = seams.share;
        extra = Math.min(volume - crust, seams.walls * volume);
        if (wall) load.sides += extra / wall;
      }
    }
    const all = [...share.values()].reduce((total, value) => total + value, 0) || 1;
    const room = [...part.values()].reduce((total, value) => total + value, 0) || 1;
    // A casca segue a pintura de fora; o miolo, a área que cada cor ocupa por dentro.
    for (const [color, painted] of share) {
      load.shell[color] += (crust * painted) / all + (extra * (part.get(color) ?? 0)) / room;
      load.core[color] += ((volume - crust - extra) * (part.get(color) ?? 0)) / room;
    }
  }
  // Partes que se atravessam: o pedaço comum é impresso uma vez só.
  if (sum > whole.volume * 1.02) {
    const spare = [...load.core].reduce((total, value) => total + value, 0);
    const ratio = spare > 0 ? Math.max(0, 1 - (sum - whole.volume) / spare) : 1;
    load.core.forEach((value, color) => (load.core[color] = value * ratio));
  }
  for (let step = 0; step < steps; step++) {
    for (let color = 0; color < tints; color++) {
      if (area[color][step] < SPECK * layer) continue;
      load.layers[step] |= 1 << color;
      load.visits++;
    }
    load.layers[step] >>>= 0;
    // Camada em que a peça só tem miolo segue com a cor de baixo.
    if (!load.layers[step] && step) load.layers[step] = load.layers[step - 1];
  }
  return load;
}
/** Contorno mínimo, em mm, para uma cor contar na camada. */
const SPECK = 1;

const bits = (mask: number) => {
  const out: number[] = [];
  for (let i = 0; i < 32; i++) if ((mask >>> i) & 1) out.push(i);
  return out;
};

/** A ordem mais barata de passar por todas as cores da camada, para cada cor de entrada e de saída. */
function routes(colors: number[], flush: number[][]): { cost: number; order: number[] }[][] {
  const many = colors.length;
  const best = colors.map(() => colors.map(() => ({ cost: Infinity, order: [] as number[] })));
  // Com muita cor na mesma camada, a vizinha mais barata já serve.
  if (many > 7) {
    colors.forEach((_, start) => {
      const left = new Set(colors.keys());
      const order = [start];
      left.delete(start);
      let cost = 0;
      while (left.size) {
        const here = order[order.length - 1];
        const next = [...left].reduce((a, b) => (flush[colors[here]][colors[b]] < flush[colors[here]][colors[a]] ? b : a));
        cost += flush[colors[here]][colors[next]];
        order.push(next);
        left.delete(next);
      }
      best[start][order[many - 1]] = { cost, order: order.map((i) => colors[i]) };
    });
    return best;
  }
  const walk = (start: number, order: number[], cost: number) => {
    const here = order[order.length - 1];
    if (order.length === many) {
      if (cost < best[start][here].cost) best[start][here] = { cost, order: order.map((i) => colors[i]) };
      return;
    }
    for (let next = 0; next < many; next++) if (!order.includes(next)) walk(start, [...order, next], cost + flush[colors[here]][colors[next]]);
  };
  colors.forEach((_, start) => walk(start, [start], 0));
  return best;
}

/** Em que ordem as cores entram, camada por camada, gastando o mínimo de purga na placa toda. */
export function sequence(layers: ArrayLike<number>, flush: number[][]): number[][] {
  const known = new Map<number, { colors: number[]; table: ReturnType<typeof routes> }>();
  type State = { cost: number; order: number[]; before: number };
  const story: Map<number, State>[] = [];
  let last = new Map<number, { cost: number }>();
  for (let i = 0; i < layers.length; i++) {
    const mask = layers[i];
    if (!known.has(mask)) {
      const colors = bits(mask);
      known.set(mask, { colors, table: routes(colors, flush) });
    }
    const { colors, table } = known.get(mask)!;
    const now = new Map<number, State>();
    colors.forEach((start, s) => {
      let [enter, before] = [last.size ? Infinity : 0, -1];
      for (const [from, { cost }] of last) {
        const total = cost + (from === start ? 0 : flush[from][start] + 1e-3);
        if (total < enter) [enter, before] = [total, from];
      }
      colors.forEach((end, e) => {
        const { cost, order } = table[s][e];
        if (enter + cost < (now.get(end)?.cost ?? Infinity)) now.set(end, { cost: enter + cost, order, before });
      });
    });
    story.push(now);
    last = now;
  }
  const out: number[][] = [];
  let at = -1;
  for (let i = story.length - 1; i >= 0; i--) {
    if (at < 0) at = [...story[i]].reduce((a, b) => (b[1].cost < a[1].cost ? b : a))[0];
    const { order, before } = story[i].get(at)!;
    out[i] = order;
    at = before;
  }
  return out;
}

export interface Share {
  tint: number;
  /** Gramas. */
  piece: number;
  support: number;
  purge: number;
  tower: number;
}
export interface PlateCost {
  shares: Share[];
  grams: number;
  hours: number;
  /** Do total, o que se gasta trocando de filamento. */
  changing: number;
  changes: number;
  layers: number;
  /** A última cor de cada camada da torre, de baixo para cima; vazio quando não há torre. */
  bands: number[];
}

/** mm³ que saem do bico por mm³ calculado, com vazão 1. */
const FILL = { shell: 1.06, core: 1.13 };
/** mm³ que o fatiador desconta de cada purga: o pedaço cortado que ainda está no bico. */
const GRAB = 43.3;
/** Quanto do vão embaixo da peça vira suporte, quanto cada mm² apoiado pede de encosto, a base por camada e quanto dele aceita purga. */
const HOLD = { gap: 0.15, face: 1.07, raft: 0.4, room: 0.35 };
/** Da torre, o que cada camada leva só para ela ficar em pé, em purgas de uma troca. */
const STAND = 0.85;
const STAND_MOST = 26;
/**
 * Segundos por mm de parede de fora, de casca por dentro e de miolo, mm² de suporte, mm³ de purga, camada,
 * mancha de cor, mm² no ar e placa. Saiu de comparar com placas já fatiadas no Bambu Studio.
 */
const PACE = { wall: 0.00182, crust: 0.01256, core: 0.00573, support: 0.114, waste: 0.134, layer: 4.75, visit: 1.76, steep: 0.978, plate: 361 };
const SLOWER: Record<string, number> = { PETG: 1.12, TPU: 2.4 };

/** Uma peça da placa, com o ajuste dela, e quantas iguais há. */
export interface Seat {
  load: Load;
  count: number;
  recipe: Recipe;
}

/** Junta as peças que dividem a mesa e soma o que elas gastam juntas. */
export function plateCost(loads: Seat[], recipe: Recipe, filaments: Filament[]): PlateCost {
  const tints = filaments.length;
  const volumes = filaments.map((_, tint) => ({ tint, piece: 0, support: 0, purge: 0, tower: 0 }));
  let [seconds, changes, changing, tallest] = [PACE.plate, 0, 0, 0];
  let bands: number[] = [];
  /** Peças impressas juntas, camada por camada. */
  const together = (group: Seat[]) => {
    const steps = Math.max(...group.map(({ load }) => load.layers.length));
    const masks = new Uint32Array(steps);
    const [held, open, core] = [new Float64Array(steps), new Float64Array(steps), new Float64Array(steps)];
    for (const { load, count, recipe: own } of group) {
      const { layer } = own;
      const propped = own.support ?? (load.overhang > load.contact * 0.25 && load.overhang > 150);
      const inside = load.core.reduce((sum, value) => sum + value, 0) * own.infill * count;
      let gap = 0;
      load.layers.forEach((mask, step) => {
        masks[step] = (masks[step] | mask) >>> 0;
        core[step] += inside / load.layers.length;
        gap += load.held[step];
      });
      if (propped && gap > 0) {
        const total = (gap * HOLD.gap + load.overhang * HOLD.face + own.raft * load.shadow * HOLD.raft) * count;
        seconds += (total / layer) * PACE.support;
        load.held.forEach((value, step) => {
          held[step] += (value / gap) * total;
          open[step] += (value / gap) * total * HOLD.room;
        });
      }
      for (let tint = 0; tint < tints; tint++) {
        volumes[tint].piece += (load.shell[tint] * FILL.shell + load.core[tint] * own.infill * FILL.core) * filaments[tint].flow * count;
        seconds += ((load.core[tint] * own.infill) / (0.45 * layer)) * PACE.core * count;
      }
      const crust = Math.max(0, load.shell.reduce((sum, value) => sum + value, 0) - load.sides * 0.42);
      seconds += ((load.sides / layer) * PACE.wall + (crust / (0.45 * layer)) * PACE.crust + load.visits * PACE.visit + load.overhang * PACE.steep) * count;
    }
    const order = sequence(masks, recipe.flush);
    // A torre acaba junto com a última troca.
    let top = -1;
    order.forEach((colors, step) => {
      if (colors.length > 1 || (step && colors[0] !== order[step - 1][order[step - 1].length - 1])) top = step;
    });
    let nozzle = order[0][0];
    order.forEach((colors, step) => {
      volumes[nozzle].support += held[step];
      seconds += PACE.layer;
      // O que o arquivo manda purgar dentro do miolo e do suporte não vai para o lixo.
      let room = (recipe.hide.infill ? core[step] * (1 - 1 / Math.max(2, colors.length)) : 0) + (recipe.hide.support ? open[step] : 0);
      let swaps = 0;
      for (const color of colors) {
        if (color === nozzle) continue;
        let waste = Math.max(0, recipe.flush[nozzle][color] - GRAB);
        const hidden = Math.min(room, waste);
        room -= hidden;
        waste -= hidden;
        swaps++;
        volumes[color].purge += waste;
        if (recipe.tower) volumes[color].tower += recipe.prime;
        const spent = recipe.swap + (waste + 14 + (recipe.tower ? recipe.prime : 0)) * PACE.waste;
        seconds += spent;
        changing += spent;
        nozzle = color;
      }
      changes += swaps;
      if (recipe.tower && step <= top) {
        const stand = Math.min(STAND_MOST, STAND * recipe.prime);
        volumes[nozzle].tower += stand;
        seconds += stand * PACE.waste;
      }
    });
    tallest = Math.max(tallest, steps);
    if (recipe.tower && top >= 0) bands = order.slice(0, top + 1).map((colors) => colors[colors.length - 1]);
  };
  if (recipe.apart) for (const { count, ...one } of loads) for (let i = 0; i < count; i++) together([{ ...one, count: 1 }]);
  else together(loads);
  const shares = volumes
    .map(({ tint, ...rest }): Share => {
      const each = filaments[tint].density / 1000;
      return { tint, piece: rest.piece * each, support: rest.support * each, purge: rest.purge * each, tower: rest.tower * each };
    })
    .filter(({ piece, support, purge, tower }) => piece + support + purge + tower > 0.005);
  const slower = Math.max(...shares.map(({ tint }) => SLOWER[filaments[tint].kind.toUpperCase()] ?? 1), 1);
  return {
    shares,
    grams: shares.reduce((sum, { piece, support, purge, tower }) => sum + piece + support + purge + tower, 0),
    hours: ((seconds - changing) * slower + changing) / 3600,
    changing: changing / 3600,
    changes,
    layers: tallest,
    bands,
  };
}
