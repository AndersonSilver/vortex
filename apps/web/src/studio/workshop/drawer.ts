/**
 * Organizador de gaveta no padrão Gridfinity: base em malha de 42 mm e caixinhas que encaixam nela.
 * O padrão é aberto, criado por Zack Freedman, e as medidas daqui são as dele, para servir com peças
 * de outras pessoas.
 */
import type { Point } from "../geometry";
import type { SlabColor } from "../model-kit";
import type { PrintItem } from "../mesh";
import { stitch, type Shell } from "../mug";
import { cap } from "./mesh-cut";

/** Lado de uma casa e altura de um andar. */
export const CELL = 42;
export const UNIT = 7;
/** Folga total da caixinha dentro da casa. */
const PLAY = 0.5;
const FOOT = 4.75;
const WALL = 1.2;
const FLOOR = 6.2;
/** Altura da base: baixa de propósito, para sobrar uma crista que o bico consegue fazer. */
export const PLATE = 4.2;

export interface Bin {
  id: string;
  /** Canto de cima à esquerda, em casas. */
  x: number;
  y: number;
  w: number;
  d: number;
  /** Altura em andares de 7 mm. */
  h: number;
  /** Divisões de lado a lado e de frente a fundo. */
  cols: number;
  rows: number;
  /** Rampa na frente, para puxar parafuso com o dedo. */
  scoop: boolean;
  /** Aba atrás, para colar etiqueta. */
  tab: boolean;
}

export interface Plan {
  /** Medida de dentro da gaveta, em mm. */
  width: number;
  depth: number;
  height: number;
  bins: Bin[];
  /** Borda que encosta na gaveta, para a base não andar. */
  fill: boolean;
  /** Encaixe em cima, para empilhar uma caixinha na outra. */
  stack: boolean;
  base: boolean;
  bed: number;
  colorA: string;
  colorB: string;
}

export const LIMITS = { side: [60, 900], height: [20, 300], cells: 260 } as const;
export const cellsOf = ({ width, depth }: Pick<Plan, "width" | "depth">): [number, number] => [Math.floor((width + 0.01) / CELL), Math.floor((depth + 0.01) / CELL)];
/** Quantos andares cabem com a gaveta fechada. */
export const tallest = ({ height, stack, base }: Pick<Plan, "height" | "stack" | "base">) => Math.max(2, Math.min(20, Math.floor((height - 1 - (stack ? 4 : 0) - (base ? 0.5 : 0)) / UNIT)));

type P3 = [number, number, number];
const ARC = 6;

/** Retângulo de cantos redondos em pontos, sempre na mesma ordem e quantidade: é o que deixa costurar um no outro. */
function ring(w: number, d: number, r: number, z: number, cx = 0, cy = 0): P3[] {
  const out: P3[] = [];
  const round = Math.max(0.05, Math.min(r, w / 2 - 0.01, d / 2 - 0.01));
  for (const [sx, sy, from] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) {
    for (let i = 0; i <= ARC; i++) {
      const angle = ((from + (i * 90) / ARC) * Math.PI) / 180;
      out.push([cx + sx * (w / 2 - round) + Math.cos(angle) * round, cy + sy * (d / 2 - round) + Math.sin(angle) * round, z]);
    }
  }
  return out;
}

/** Barra de perfil constante, de x0 a x1. O perfil é dado em (y, z). */
function bar(profile: [number, number][], x0: number, x1: number): Shell {
  return stitch([x0, x1].map((x) => profile.map(([y, z]): P3 => [x, y, z])), false);
}
const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => bar([[y0, z0], [y1, z0], [y1, z1], [y0, z1]], x0, x1);

/** As malhas de uma caixinha, com o meio dela em (0, 0) e a sola em z = 0. */
export function binShells({ w, d, h, cols, rows, scoop, tab }: Omit<Bin, "id" | "x" | "y">, stack: boolean): Shell[] {
  const [wide, deep] = [w * CELL - PLAY, d * CELL - PLAY];
  const top = h * UNIT;
  const at = (inset: number, z: number) => ring(wide - inset * 2, deep - inset * 2, 3.75 - inset, z);
  const out: Shell[] = [];
  for (let i = 0; i < w; i++) {
    for (let j = 0; j < d; j++) {
      const [cx, cy] = [(i - (w - 1) / 2) * CELL, (j - (d - 1) / 2) * CELL];
      const side = CELL - PLAY;
      // Entra um fio no corpo, para os dois virarem uma peça só no fatiador.
      out.push(stitch([ring(side - 5.9, side - 5.9, 0.8, 0, cx, cy), ring(side - 4.3, side - 4.3, 1.6, 0.8, cx, cy), ring(side - 4.3, side - 4.3, 1.6, 2.6, cx, cy), ring(side, side, 3.75, FOOT, cx, cy), ring(side, side, 3.75, FOOT + 0.6, cx, cy)], false));
    }
  }
  // Por fora sobe, por dentro desce até o fundo.
  const rim = stack
    ? [at(0, top + 4), at(0.4, top + 4), at(1.9, top + 2.5), at(1.9, top + 0.7), at(2.6, top), at(WALL, Math.max(FLOOR + 1.5, top - 1.4))]
    : [at(0, top - 0.4), at(0.4, top), at(WALL - 0.3, top), at(WALL, top - 0.3)];
  out.push(stitch([at(0, FOOT), ...rim, at(WALL, FLOOR + 1), at(WALL + 1, FLOOR)], false));

  const [left, right, front, back] = [-wide / 2 + WALL - 0.2, wide / 2 - WALL + 0.2, -deep / 2 + WALL - 0.2, deep / 2 - WALL + 0.2];
  // Divisória e aba param abaixo do encaixe, para outra caixinha assentar em cima.
  const high = stack ? top - 0.2 : top - 0.4;
  for (let i = 1; i < cols; i++) {
    const x = left + ((right - left) * i) / cols;
    out.push(box(x - WALL / 2, x + WALL / 2, front, back, FLOOR - 0.4, high));
  }
  for (let j = 1; j < rows; j++) {
    const y = front + ((back - front) * j) / rows;
    out.push(box(left, right, y - WALL / 2, y + WALL / 2, FLOOR - 0.4, high));
  }
  const room = (back - front) / rows;
  for (let j = 0; j < rows; j++) {
    const [near, far] = [front + room * j, front + room * (j + 1)];
    if (scoop) {
      // Na fileira da frente a rampa nasce da beirada do encaixe; senão o dedo esbarra nela.
      const start = near + (j === 0 ? (stack ? 1.6 : 0.2) : WALL / 2 - 0.2);
      const radius = Math.min(high - FLOOR - 1, room * 0.42, 22);
      if (radius > 3) out.push(bar([[near, FLOOR - 0.4], [start + radius, FLOOR - 0.4], ...Array.from({ length: 13 }, (_, i): [number, number] => [start + radius - radius * Math.sin(((i / 12) * Math.PI) / 2), FLOOR + radius - radius * Math.cos(((i / 12) * Math.PI) / 2)]), [near, FLOOR + radius]], left, right));
    }
    if (tab) {
      const reach = Math.min(12, room * 0.45, high - FLOOR - 2);
      if (reach > 4) out.push(bar([[far, high - 1.2 - reach], [far, high], [far - reach, high], [far - reach, high - 1.2]], left, right));
    }
  }
  return out;
}

/** Um pedaço da base: as casas de `from` a `to` e quanto de borda ele leva em cada lado. */
interface Tile {
  x: number;
  y: number;
  w: number;
  d: number;
  pad: { left: number; right: number; front: number; back: number };
}

/** Divide `count` casas em trechos que cabem na mesa, contando a borda das pontas. */
function runs(count: number, pad: number, bed: number): { from: number; count: number }[] {
  const room = bed - 3;
  const fits = (own: number, ends: number) => own * CELL + pad * ends <= room;
  for (let parts = 1; parts <= count; parts++) {
    const each = Array.from({ length: parts }, (_, i) => Math.floor(count / parts) + (i < count % parts ? 1 : 0));
    // As pontas levam a borda: o trecho maior fica no meio.
    each.sort((a, b) => a - b);
    const order = each.length > 2 ? [each[0], ...each.slice(2), each[1]] : each;
    if (order.every((own, i) => fits(own, (i === 0 ? 1 : 0) + (i === order.length - 1 ? 1 : 0)))) {
      let from = 0;
      return order.map((own) => {
        const run = { from, count: own };
        from += own;
        return run;
      });
    }
  }
  return Array.from({ length: count }, (_, from) => ({ from, count: 1 }));
}

/** A borda cresce até isto; a mais, sobra vão na gaveta em vez de gastar plástico. */
const MAX_PAD = 40;

export function tilesOf(plan: Plan): Tile[] {
  const [nx, ny] = cellsOf(plan);
  // Meio milímetro de cada lado, para a base entrar na gaveta.
  const spare = (size: number, count: number) => (plan.fill ? Math.min(MAX_PAD, Math.max(0, (size - count * CELL) / 2 - 0.5)) : 0);
  const [px, py] = [spare(plan.width, nx), spare(plan.depth, ny)].map((pad) => (pad < 1 ? 0 : pad));
  return runs(ny, py, plan.bed).flatMap((row) =>
    runs(nx, px, plan.bed).map((column) => ({
      x: column.from,
      y: row.from,
      w: column.count,
      d: row.count,
      pad: { left: column.from === 0 ? px : 0, right: column.from + column.count === nx ? px : 0, back: row.from === 0 ? py : 0, front: row.from + row.count === ny ? py : 0 },
    })),
  );
}

/** A base de `tile`, com o meio das casas em (0, 0). Um furo por casa, com o perfil do pé da caixinha. */
function plateShell({ w, d, pad }: Tile): Shell {
  const [x0, x1, y0, y1] = [(-w * CELL) / 2 - pad.left, (w * CELL) / 2 + pad.right, (-d * CELL) / 2 - pad.front, (d * CELL) / 2 + pad.back];
  const outside = (z: number) => ring(x1 - x0, y1 - y0, 3.75, z, (x0 + x1) / 2, (y0 + y1) / 2);
  const cells = Array.from({ length: w * d }, (_, i): [number, number] => [((i % w) - (w - 1) / 2) * CELL, (Math.floor(i / w) - (d - 1) / 2) * CELL]);
  /** Abertura em cada altura: lado e raio do canto. */
  const steps: [number, number, number][] = [[0, 36.3, 1.15], [0.7, 37.7, 1.85], [2.5, 37.7, 1.85], [PLATE, 37.7 + (PLATE - 2.5) * 2, 1.85 + PLATE - 2.5]];
  const points: number[] = [];
  const faces: number[] = [];
  const add = (loop: P3[]) => {
    const first = points.length / 3;
    points.push(...loop.flat());
    return loop.map((_, i) => first + i);
  };
  const wall = (low: number[], high: number[], out: boolean) =>
    low.forEach((a, i) => {
      const k = (i + 1) % low.length;
      const [b, c, e] = [low[k], high[k], high[i]];
      faces.push(...(out ? [a, b, c, a, c, e] : [a, c, b, a, e, c]));
    });
  const [low, high] = [add(outside(0)), add(outside(PLATE))];
  wall(low, high, true);
  const holes = cells.map(([cx, cy]) => {
    const loops = steps.map(([z, side, r]) => add(ring(side, side, r, z, cx, cy)));
    for (let i = 1; i < loops.length; i++) wall(loops[i - 1], loops[i], false);
    return [loops[0], loops[loops.length - 1]];
  });
  const flat = (at: number): Point => [points[at * 3], points[at * 3 + 1]];
  for (const [side, rim] of [[0, low], [1, high]] as const) {
    const lid = cap(
      rim,
      holes.map((hole) => [...hole[side]].reverse()),
      flat,
    );
    // A tampa vem virada para cima; a de baixo troca de lado.
    for (let i = 0; i < lid.length; i += 3) faces.push(...(side === 1 ? [lid[i], lid[i + 1], lid[i + 2]] : [lid[i], lid[i + 2], lid[i + 1]]));
  }
  return { points, faces };
}

const once = (make: () => Shell) => {
  let made: Shell | undefined;
  return () => (made ??= make());
};
const slabOf = (part: string, color: SlabColor, shell: () => Shell) => ({ part, color, region: [], z0: 0, z1: 0, shell });

/** O lugar de cada peça na gaveta montada: x para a direita, y para o fundo. */
const middle = (plan: Plan, x: number, y: number, w: number, d: number): [number, number] => {
  const [nx, ny] = cellsOf(plan);
  return [(x + w / 2 - nx / 2) * CELL, (ny / 2 - y - d / 2) * CELL];
};

/** Tudo o que se imprime: as bases primeiro e depois as caixinhas, das maiores para as menores. */
export function drawerItems(plan: Plan): PrintItem[] {
  const params = { colorA: plan.colorA, colorB: plan.colorB };
  const tiles = plan.base ? tilesOf(plan) : [];
  const plates = tiles.map((tile, i): PrintItem => {
    const [x, y] = middle(plan, tile.x, tile.y, tile.w, tile.d);
    return {
      title: tiles.length > 1 ? `Base ${i + 1} de ${tiles.length}` : "Base",
      params,
      built: { objects: [{ name: "Base", tray: "base", lay: { y: 0, z: -y }, shiftX: x, slabs: [slabOf("Base", "a", once(() => plateShell(tile)))] }], warnings: [], ground: 0 },
    };
  });
  const same = new Map<string, (() => Shell)[]>();
  const bins = [...plan.bins]
    .sort((a, b) => b.d - a.d || b.w - a.w || b.h - a.h)
    .map((bin): PrintItem => {
      const { id: _, x: bx, y: by, ...shape } = bin;
      const key = JSON.stringify(shape);
      // Caixinhas iguais usam a mesma malha.
      const shells = same.get(key) ?? binShells(shape, plan.stack).map((shell) => () => shell);
      same.set(key, shells);
      const [x, y] = middle(plan, bx, by, bin.w, bin.d);
      return {
        title: `Caixinha ${bin.w}x${bin.d}, ${bin.h * UNIT} mm`,
        params,
        built: { objects: [{ name: "Caixinha", tray: "caixinhas", lay: { y: plan.base ? 0.05 : 0, z: -y }, shiftX: x, slabs: shells.map((shell) => slabOf("Caixinha", "b", shell)) }], warnings: [], ground: 0 },
      };
    });
  return [...plates, ...bins];
}

/** Que casas já têm caixinha. */
export function taken(plan: Plan, except?: string): (string | null)[][] {
  const [nx, ny] = cellsOf(plan);
  const map = Array.from({ length: ny }, () => Array<string | null>(nx).fill(null));
  for (const bin of plan.bins) if (bin.id !== except) for (let j = 0; j < bin.d; j++) for (let i = 0; i < bin.w; i++) if (map[bin.y + j]?.[bin.x + i] === null) map[bin.y + j][bin.x + i] = bin.id;
  return map;
}
export const free = (map: (string | null)[][], x: number, y: number, w: number, d: number) => x >= 0 && y >= 0 && y + d <= map.length && x + w <= map[0].length && map.slice(y, y + d).every((row) => row.slice(x, x + w).every((cell) => cell === null));

/** Tira as caixinhas que ficaram fora ou em cima de outra quando a gaveta mudou de tamanho, e baixa as que passaram da altura. */
export function fitPlan(plan: Plan): Plan {
  const kept: Bin[] = [];
  const top = tallest(plan);
  for (const bin of plan.bins) if (free(taken({ ...plan, bins: kept }), bin.x, bin.y, bin.w, bin.d)) kept.push(bin.h > top ? { ...bin, h: top } : bin);
  return { ...plan, bins: kept };
}

/** Preenche o que está vago com uma mistura de tamanhos: comprida para ferramenta, pequenas para miudeza. */
export function autoFill(plan: Plan, newId: () => string): Bin[] {
  const map = taken(plan);
  const [nx, ny] = cellsOf(plan);
  const h = Math.min(6, tallest(plan));
  const added: Bin[] = [];
  const SIZES: [number, number][] = [[1, 4], [2, 3], [2, 2], [3, 1], [1, 2], [2, 1], [1, 1]];
  const used = new Map<string, number>();
  const cap = Math.max(1, Math.round((nx * ny) / 22));
  for (let y = 0; y < ny; y++) {
    for (let x = 0; x < nx; x++) {
      if (map[y][x] !== null) continue;
      const fits = SIZES.filter(([w, d]) => free(map, x, y, w, d));
      const [w, d] = fits.filter(([a, b]) => a * b === 1 || (used.get(`${a}x${b}`) ?? 0) < cap).sort((one, other) => (used.get(one.join("x")) ?? 0) - (used.get(other.join("x")) ?? 0) || other[0] * other[1] - one[0] * one[1])[0] ?? fits[0];
      used.set(`${w}x${d}`, (used.get(`${w}x${d}`) ?? 0) + 1);
      const id = newId();
      added.push({ id, x, y, w, d, h, cols: w === 3 ? 3 : 1, rows: 1, scoop: d <= 2, tab: false });
      for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) map[y + j][x + i] = id;
    }
  }
  return added;
}

const whole = (value: unknown, low: number, high: number) => Math.min(high, Math.max(low, Math.round(Number(value)) || low));
const hex = (value: unknown, usual: string) => (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : usual);

/** Lê o que veio de fora (navegador ou pedido de arquivo) e devolve só o que faz sentido. */
export function readPlan(raw: unknown): Plan | null {
  if (typeof raw !== "object" || raw === null) return null;
  const from = raw as Record<string, unknown>;
  const [low, high] = LIMITS.side;
  const plan: Plan = {
    width: whole(from.width, low, high),
    depth: whole(from.depth, low, high),
    height: whole(from.height, ...LIMITS.height),
    fill: from.fill !== false,
    stack: from.stack !== false,
    base: from.base !== false,
    bed: from.bed === 256 ? 256 : 180,
    colorA: hex(from.colorA, "#4B3F72"),
    colorB: hex(from.colorB, "#A88BFF"),
    bins: [],
  };
  const [nx, ny] = cellsOf(plan);
  if (nx * ny > LIMITS.cells) return null;
  const most = Math.floor((plan.bed - 2) / CELL);
  const bins = Array.isArray(from.bins) ? from.bins.slice(0, LIMITS.cells) : [];
  return fitPlan({
    ...plan,
    bins: bins.map((item, i): Bin => {
      const bin = (item ?? {}) as Record<string, unknown>;
      return { id: String(bin.id ?? i).slice(0, 20), x: whole(bin.x, 0, nx - 1), y: whole(bin.y, 0, ny - 1), w: whole(bin.w, 1, most), d: whole(bin.d, 1, most), h: whole(bin.h, 2, 20), cols: whole(bin.cols, 1, 8), rows: whole(bin.rows, 1, 8), scoop: bin.scoop === true, tab: bin.tab === true };
    }),
  });
}
