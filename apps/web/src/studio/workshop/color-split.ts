/**
 * Separar por cor, do começo ao fim: acha as manchas, decide os encaixes, corta, deita cada parte na mesa
 * e compara o gasto com o da peça impressa inteira. Cada etapa guarda o que fez: mexer na folga não
 * refaz as manchas.
 */
import type { ManifoldToplevel } from "manifold-3d/manifold";
import type { MaterialKey } from "../../lib/bambu-project";
import { gridOf, labelsOf, zonesOf, type Grid, type Labels, type Vec } from "./color-grid";
import { cutColors, type Cut } from "./color-cut";
import { planOf, type Keep, type Plan, type Way } from "./color-plan";
import { pinSheet } from "./mesh-cut";
import { extent, type Paint, type Solid } from "./mesh-file";
import { loadOf, plateCost, type Load, type PlateCost } from "./mesh-print";
import { packSheets, writeSheets, type Sheet, type Written } from "./mesh-write";
import type { Filament, Recipe } from "./recipe";

export interface SplitRule {
  /** Mancha menor que isto, em mm², fica com a cor em volta. */
  least: number;
  /** Quanto o encaixe entra na peça, em mm. */
  depth: number;
  gap: number;
  /** Diâmetro do pino; zero, sem pino. */
  pin: number;
  /** Manchas que não se separam. */
  keep: [number, Keep][];
  /** Só estas manchas se separam, e o resto fica como `rest`. Nulo: separa todas. */
  only: number[] | null;
  rest: Keep;
}
export interface SplitPart {
  solid: Solid;
  tint: number;
  way: Way;
  patch: number;
  /** Para onde sai; nulo na base. */
  out: Vec | null;
  /** Ordem de montar: zero é a base. */
  turn: number;
  /** Parte em que esta vai pintada; -1 quando sai sozinha. */
  with: number;
  /** mm */
  size: Vec;
}
export interface SplitView {
  parts: SplitPart[];
  /** Manchas que a pessoa mandou não separar. */
  kept: { patch: number; tint: number; how: Keep; area: number }[];
  /** Manchas que não têm por onde sair e ficaram sem a cor. */
  stuck: { patch: number; tint: number; area: number }[];
  pegs: number;
  /** Todas as manchas da peça, para escolher à mão. */
  areas: { tint: number; area: number }[];
  base: number;
  /** A mancha de cada triângulo da pintura. */
  zones: Uint16Array;
}
export interface Bill {
  grams: number;
  /** Purga e torre. */
  waste: number;
  hours: number;
  changes: number;
  plates: number;
}

interface Work {
  key: string;
  grid: Grid;
  labels: Labels;
  least: number;
  base: number;
  plan?: { key: string; plan: Plan };
  cut?: { key: string; cut: Cut };
}
let work: Work | null = null;
let laid: { of: Cut; sheets: Sheet[]; loads: Map<string, Load> } | null = null;
export const forgetSplit = () => void (work = laid = null);

const pegRule = ({ pin }: SplitRule) => (pin > 0 ? { diameter: pin, depth: Math.max(3, Math.round(pin * 1.3)), gap: 0.2 } : null);

/** A ordem de montar de cada parte, sem pular número: zero é a base, -1 é a que ficou presa. */
function turnsOf({ pieces }: Plan, { solids }: Cut): number[] {
  const steps = [...new Set(pieces.flatMap(({ turn, with: host }, id) => (turn >= 0 && host < 0 && solids[id] ? [turn] : [])))].sort((a, b) => b - a);
  return pieces.map((piece) => (piece.turn < 0 ? -1 : steps.indexOf(piece.with >= 0 ? pieces[piece.with].turn : piece.turn)));
}

/** `key` diz de que peça e em que posição se trata. */
export function split(kit: ManifoldToplevel, key: string, solid: Solid, paint: Paint, rule: SplitRule): SplitView {
  if (work?.key !== key || work.least !== rule.least) {
    const grid = work?.key === key ? work.grid : gridOf(solid);
    const labels = labelsOf(paint, grid, rule.least);
    const room = labels.patches.map(() => 0);
    for (let i = 0; i < grid.inside.length; i++) if (grid.inside[i]) room[labels.near[i]]++;
    work = { key, grid, labels, least: rule.least, base: room.indexOf(Math.max(...room)) };
  }
  const { grid, labels, base } = work;
  const { patches } = labels;
  const { only } = rule;
  const asked: [number, Keep][] = only ? patches.flatMap((_, id) => (only.includes(id) ? [] : [[id, rule.rest]])) : rule.keep;
  const keep = new Map(asked.filter(([patch]) => patch !== base && patch < patches.length));
  const wanted = `${rule.depth}|${[...keep].join(";")}`;
  if (work.plan?.key !== wanted) work.plan = { key: wanted, plan: planOf(grid, labels, rule.depth, base, keep, rule.least * 5) };
  const { plan } = work.plan;
  const shape = `${wanted}|${rule.gap}|${rule.pin}`;
  if (work.cut?.key !== shape) work.cut = { key: shape, cut: cutColors(kit, solid, grid, plan, rule.gap, pegRule(rule)) };
  const { cut } = work.cut;
  const turns = turnsOf(plan, cut);
  return {
    parts: plan.pieces.flatMap((piece, id) => {
      const body = cut.solids[id];
      if (!body) return [];
      const { min, max } = extent(body.points);
      return {
        solid: { points: body.points.slice(), faces: body.faces.slice() },
        tint: piece.tint,
        way: piece.way,
        patch: piece.patch,
        out: piece.out,
        turn: turns[id],
        with: piece.with,
        size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]],
      };
    }),
    kept: [...keep].map(([patch, how]) => ({ patch, how, tint: patches[patch].tint, area: patches[patch].area })),
    stuck: plan.stuck.map((patch) => ({ patch, tint: patches[patch].tint, area: patches[patch].area })),
    pegs: cut.pegs.length,
    areas: patches.map(({ tint, area }) => ({ tint, area })),
    base,
    zones: zonesOf(paint, grid, labels),
  };
}

// ---- Na mesa ----

const DIRECTIONS: Vec[] = [];
for (let z = -2; z <= 2; z++) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) === 2) DIRECTIONS.push([x, y, z].map((value) => value / Math.hypot(x, y, z)) as Vec);

/** Que lado fica para cima: o que deixa menos área no ar e mais área na mesa. A face de fora prefere ficar à vista. */
function topOf({ points: p, faces: f }: Solid, out: Vec | null): Vec {
  const many = f.length / 3;
  const facets = new Float32Array(many * 7);
  for (let i = 0; i < many; i++) {
    const [a, b, c] = [f[i * 3] * 3, f[i * 3 + 1] * 3, f[i * 3 + 2] * 3];
    const [ux, uy, uz, vx, vy, vz] = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2], p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const long = Math.hypot(nx, ny, nz) || 1;
    facets.set([nx / long, ny / long, nz / long, long / 2, (p[a] + p[b] + p[c]) / 3, (p[a + 1] + p[b + 1] + p[c + 1]) / 3, (p[a + 2] + p[b + 2] + p[c + 2]) / 3], i * 7);
  }
  let [best, least]: [Vec, number] = [[0, 0, 1], Infinity];
  for (const up of [...(out ? [out] : []), ...DIRECTIONS]) {
    let low = Infinity;
    for (let i = 0; i < p.length; i += 3) low = Math.min(low, p[i] * up[0] + p[i + 1] * up[1] + p[i + 2] * up[2]);
    let [air, floor] = [0, 0];
    for (let i = 0; i < facets.length; i += 7) {
      const lean = facets[i] * up[0] + facets[i + 1] * up[1] + facets[i + 2] * up[2];
      if (lean > -0.7) continue;
      if (facets[i + 4] * up[0] + facets[i + 5] * up[1] + facets[i + 6] * up[2] < low + 0.3) floor += facets[i + 3] * (lean < -0.94 ? 1 : 0.3);
      else air += facets[i + 3];
    }
    const cost = air - floor * 1.5 + (floor < 3 ? 60 : 0) - (out ? (up[0] * out[0] + up[1] * out[1] + up[2] * out[2]) * (air + floor) * 0.15 : 0);
    if (cost < least) [best, least] = [up, cost];
  }
  return best;
}

/** Gira para `up` virar o eixo z. */
function stand({ points, faces }: Solid, up: Vec): Solid {
  const side: Vec = Math.abs(up[2]) < 0.99 ? [-up[1], up[0], 0] : [1, 0, 0];
  const long = Math.hypot(...side);
  const u = side.map((value) => value / long) as Vec;
  const v: Vec = [up[1] * u[2] - up[2] * u[1], up[2] * u[0] - up[0] * u[2], up[0] * u[1] - up[1] * u[0]];
  const out = new Float32Array(points.length);
  for (let i = 0; i < points.length; i += 3) [u, v, up].forEach((axis, k) => (out[i + k] = points[i] * axis[0] + points[i + 1] * axis[1] + points[i + 2] * axis[2]));
  return { points: out, faces };
}
const settle = (bodies: Sheet["bodies"]): Sheet["bodies"] => {
  const boxes = bodies.map(({ solid }) => extent(solid.points));
  const low = [0, 1, 2].map((k) => Math.min(...boxes.map(({ min }) => min[k])));
  return bodies.map(({ solid: { points, faces }, tint }) => ({ tint, solid: { points: points.map((value, i) => value - low[i % 3]), faces } }));
};

/** As partes deitadas, uma folha para cada peça que sai da mesa. */
function sheetsOf(title: string, rule: SplitRule): Sheet[] {
  const { plan, cut } = { plan: work!.plan!.plan, cut: work!.cut!.cut };
  if (laid?.of === cut) return laid.sheets;
  const turns = turnsOf(plan, cut);
  const sheets = plan.pieces.flatMap((piece, id): Sheet[] => {
    const own = cut.solids[id];
    if (piece.with >= 0 || !own) return [];
    const up = piece.way === "base" ? ([0, 0, 1] as Vec) : topOf(own, piece.out);
    const coat = plan.pieces.flatMap((other, k) => (other.with === id && cut.solids[k] ? [{ solid: cut.solids[k]!, tint: other.tint }] : []));
    const bodies = settle([{ solid: own, tint: piece.tint }, ...coat].map(({ solid, tint }) => ({ solid: stand(solid, up), tint })));
    return [{ name: `${turns[id] < 0 ? "presa" : turns[id] + 1} ${title}`, bodies, tray: coat.length ? `${id}` : `cor ${piece.tint}` }];
  });
  const pegs = pegRule(rule);
  if (pegs && cut.pegs.length) {
    const tint = plan.pieces.find(({ way }) => way === "base")!.tint;
    sheets.push({ name: "Pinos", bodies: [{ solid: pinSheet(cut.pegs.length, pegs), tint }], tray: `cor ${tint}` });
  }
  laid = { of: cut, sheets, loads: new Map() };
  return sheets;
}

const sumBill = (costs: PlateCost[]): Bill => ({
  grams: costs.reduce((sum, { grams }) => sum + grams, 0),
  waste: costs.reduce((sum, { shares }) => sum + shares.reduce((all, { purge, tower }) => all + purge + tower, 0), 0),
  hours: costs.reduce((sum, { hours }) => sum + hours, 0),
  changes: costs.reduce((sum, { changes }) => sum + changes, 0),
  plates: costs.length,
});

function loadOfSheet({ bodies }: Sheet, recipe: Recipe, tints: number): Load {
  if (bodies.length === 1) return loadOf(bodies[0].solid, null, bodies[0].tint, recipe, tints);
  const soups = bodies.map(({ solid: { points, faces } }) => {
    const soup = new Float32Array(faces.length * 3);
    faces.forEach((at, i) => soup.set(points.subarray(at * 3, at * 3 + 3), i * 3));
    return soup;
  });
  const points = new Float32Array(soups.reduce((sum, { length }) => sum + length, 0));
  let at = 0;
  const runs = soups.map((soup, shell) => {
    points.set(soup, at);
    const run = { shell, tint: bodies[shell].tint, from: at / 9, count: soup.length / 9 };
    at += soup.length;
    return run;
  });
  return loadOf({ points, faces: Uint32Array.from({ length: points.length / 3 }, (_, i) => i) }, { points, runs }, bodies[0].tint, recipe, tints);
}

/** O que as partes gastam, em quantas placas precisarem. */
export function splitBill(title: string, rule: SplitRule, copies: number, recipe: Recipe, filaments: Filament[], bed: number): Bill {
  const sheets = sheetsOf(title, rule);
  const { loads } = laid!;
  const many = Array.from({ length: copies }, () => sheets).flat();
  const { order, packing } = packSheets(many, filaments.map(({ hex }) => hex), bed);
  return sumBill(
    packing.plates.map(({ placements }) =>
      plateCost(
        placements.map(({ item }) => {
          const slot = order[item] % sheets.length;
          const key = [slot, recipe.layer, recipe.walls, recipe.tops, recipe.bottoms].join();
          if (!loads.has(key)) loads.set(key, loadOfSheet(sheets[slot], recipe, filaments.length));
          return { load: loads.get(key)!, count: 1, recipe };
        }),
        recipe,
        filaments,
      ),
    ),
  );
}
export const wholeBill = (cost: PlateCost): Bill => sumBill([cost]);

export function writeSplit(title: string, rule: SplitRule, copies: number, recipe: Recipe, filaments: Filament[], bed: number, material: MaterialKey): Written {
  const sheets = sheetsOf(title, rule);
  // Só entram no projeto os filamentos que alguma parte usa.
  const used = [...new Set(sheets.flatMap(({ bodies }) => bodies.map(({ tint }) => tint)))].sort((a, b) => a - b);
  const slim = sheets.map((sheet) => ({ ...sheet, bodies: sheet.bodies.map(({ solid, tint }) => ({ solid, tint: used.indexOf(tint) })) }));
  const process: Record<string, string> = {
    ...(Math.abs(recipe.layer - 0.2) > 1e-3 ? { layer_height: String(recipe.layer) } : {}),
    ...(Math.abs(recipe.infill - 0.15) > 1e-3 ? { sparse_infill_density: `${Math.round(recipe.infill * 100)}%` } : {}),
    ...(recipe.support ? { enable_support: "1", support_type: "tree(auto)" } : {}),
  };
  return writeSheets(title, Array.from({ length: copies }, () => slim).flat(), used.map((tint) => filaments[tint].hex), bed, material, process);
}
