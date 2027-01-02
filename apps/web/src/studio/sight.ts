/**
 * O que a mesa do editor já mostra de cada objeto. Quem aparece pintado na peça não precisa de
 * contorno por cima; só ganha linha o que a peça esconde ou corta fora.
 */
import { objectOutline, type Design } from "./design";
import { area, boundsOf, offset, subtract, union, type Point, type Poly } from "./geometry";
import { settle } from "./hand";
import type { Slab, Params, StudioModel } from "./model-kit";
import { buildPiece, flatSlabs, pieceWithFits } from "./models";

const CELL = 3;
const rings = (polys: Poly[]): Point[][] => polys.flatMap((poly) => [poly.outer, ...poly.holes]);
const lengthOf = (ring: Point[]) => ring.reduce((sum, [x, y], i) => { const [nx, ny] = ring[(i + 1) % ring.length]; return sum + Math.hypot(nx - x, ny - y); }, 0);
/** Pontos a cada `step` mm ao longo das bordas. */
const along = (polys: Poly[], step: number): Point[] =>
  rings(polys).flatMap((ring) => {
    const points: Point[] = [];
    let left = 0;
    ring.forEach(([x, y], i) => {
      const [nx, ny] = ring[(i + 1) % ring.length];
      const long = Math.hypot(nx - x, ny - y);
      for (; left < long; left += step) points.push([x + ((nx - x) * left) / long, y + ((ny - y) * left) / long]);
      left -= long;
    });
    return points;
  });

function edgesOf(painted: Poly[], fine = 0.6): Map<string, Point[]> {
  const edges = new Map<string, Point[]>();
  // Estampa miúda tem metros de borda: o passo cresce para a conta não pesar.
  const step = Math.max(fine, rings(painted).reduce((sum, ring) => sum + lengthOf(ring), 0) / 30000);
  for (const point of along(painted, step)) {
    const key = `${Math.round(point[0] / CELL)},${Math.round(point[1] / CELL)}`;
    const cell = edges.get(key);
    if (cell) cell.push(point);
    else edges.set(key, [point]);
  }
  return edges;
}

/** Distância do meio: metade do contorno está a menos que isto de alguma borda pintada. */
function gapTo(points: Point[], edges: Map<string, Point[]>): number {
  const gaps = points.map(([x, y]) => {
    let best = CELL;
    const [column, row] = [Math.round(x / CELL), Math.round(y / CELL)];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [ex, ey] of edges.get(`${column + i},${row + j}`) ?? []) best = Math.min(best, Math.hypot(ex - x, ey - y));
    return best;
  });
  return gaps.sort((a, b) => a - b)[gaps.length >> 1] ?? CELL;
}

/** `cut` é o pedaço que passou da beira; `gone`, o objeto que a peça não mostra em lugar nenhum. */
export interface Unseen {
  why: "cut" | "gone";
  outline: Poly[];
}
/** Contorno a mostrar por objeto, no sistema do desenho. Quem já aparece inteiro fica de fora. */
export function unseen(design: Design, flat: Slab[]): Map<string, Unseen> {
  const shown = new Map<string, Unseen>();
  if (!flat.length) return shown;
  const painted = flat.flatMap((slab) => slab.region);
  const edges = edgesOf(painted);
  const outlines = design.objects.map((object) => objectOutline(object));
  const whole = boundsOf(outlines.flat());
  if (!whole) return shown;
  // Há modelo que ajusta o desenho ao lugar dele: o mesmo desenho aparece maior, menor ou deslocado.
  const groups = new Map<string, Poly[]>();
  flat.forEach((slab, i) => { for (const key of [`n${i}`, `c${slab.color}`, `p${slab.part}`]) groups.set(key, [...(groups.get(key) ?? []), ...slab.region]); });
  const fits = [...groups.values()].flatMap((polys) => {
    const box = boundsOf(polys);
    if (!box) return [];
    const [kx, ky] = [(box.maxX - box.minX) / (whole.maxX - whole.minX || 1), (box.maxY - box.minY) / (whole.maxY - whole.minY || 1)];
    return Math.abs(kx / ky - 1) < 0.25 ? [{ k: (kx + ky) / 2, x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2 }] : [];
  });
  const [cx, cy] = [(whole.minX + whole.maxX) / 2, (whole.minY + whole.maxY) / 2];
  let silhouette: Poly[] | null = null;
  design.objects.forEach((object, i) => {
    const outline = outlines[i];
    const box = boundsOf(outline);
    if (!box) return;
    const total = rings(outline).reduce((sum, ring) => sum + lengthOf(ring), 0);
    const points = along(outline, Math.max(0.6, total / 240));
    const near = Math.max(0.7, Math.min(1.6, Math.min(box.maxX - box.minX, box.maxY - box.minY) * 0.1));
    const gap = gapTo(points, edges);
    if (gap < near) {
      // Fora do lugar por um fio, não dá para dizer o que foi cortado e o que só mudou de tamanho.
      if (gap > 0.4) return;
      silhouette ??= union(painted);
      const out = offset(offset(subtract(outline, silhouette), -0.5), 0.5);
      if (area(out) > area(outline) * 0.03) shown.set(object.id, { why: "cut", outline: out });
      return;
    }
    const moved = fits.some(({ k, x, y }) => gapTo(points.map(([px, py]): Point => [(px - cx) * k + x, (py - cy) * k + y]), edges) < near);
    if (moved) return;
    // Por cima da peça o contorno só atrapalha (a inicial no lugar do nome): vale para o que ficou fora dela.
    silhouette ??= union(painted);
    const outside = subtract(outline, silhouette);
    shown.set(object.id, { why: "gone", outline: area(outside) > area(outline) * 0.9 ? outline : [] });
  });
  return shown;
}

const FIT = 0.3;
const pointsOf = (design: Design, ids: Set<string>): Point[] => {
  const outline = design.objects.filter(({ id }) => ids.has(id)).flatMap((object) => objectOutline(object));
  return along(outline, Math.max(0.6, rings(outline).reduce((sum, ring) => sum + lengthOf(ring), 0) / 400));
};
const size = (polys: Poly[]) => { const box = boundsOf(polys); return box ? [box.minX, box.minY, box.maxX, box.maxY] : []; };
/** A peça é a mesma nas duas montagens? */
const same = (one: Slab[], other: Slab[]) =>
  one.length === other.length &&
  one.every((slab, i) => {
    const [a, b] = [size(slab.region), size(other[i].region)];
    return a.length === b.length && a.every((value, j) => Math.abs(value - b[j]) < 0.15) && Math.abs(area(slab.region) - area(other[i].region)) <= 0.5 + area(slab.region) * 0.01;
  });

/**
 * O desenho no lugar em que a mesa o pinta, quando o modelo o ajusta a uma área; o mesmo, se já está
 * lá. Nulo se não há como levar sem mudar a peça.
 */
export function aligned(model: StudioModel, design: Design, params: Params, flat: Slab[]): Design | null {
  const all = new Set(design.objects.map(({ id }) => id));
  const points = pointsOf(design, all);
  if (!flat.length || !points.length) return null;
  const edges = edgesOf(flat.flatMap((slab) => slab.region), 0.25);
  const now = gapTo(points, edges);
  if (now < 0.1) return design;
  const groups = new Map<string, Poly[]>();
  flat.forEach((slab, i) => { for (const key of [`n${i}`, `c${slab.color}`, `p${slab.part}`]) groups.set(key, [...(groups.get(key) ?? []), ...slab.region]); });
  const centers = [...groups.values()].flatMap((polys) => { const box = boundsOf(polys); return box ? [[(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2]] : []; });
  let best: { gap: number; design: Design } | null = null;
  // A ordem importa: entre ajustes iguais vale o último, que é o que o modelo usou.
  const { fits } = pieceWithFits(model, design, params);
  for (const one of [...fits].reverse()) {
    const ids = new Set(one.design.objects.map(({ id }) => id));
    const there = settle(one, design, 0, 0);
    const drawn = pointsOf(there, ids);
    const box = boundsOf(there.objects.filter(({ id }) => ids.has(id)).flatMap((object) => objectOutline(object)));
    if (!box || !drawn.length) continue;
    const [cx, cy] = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
    for (const [dx, dy] of [[0, 0], ...centers.map(([x, y]) => [x - cx, y - cy])]) {
      const gap = gapTo(drawn.map(([x, y]): Point => [x + dx, y + dy]), edges);
      if (gap < (best ? best.gap - 0.02 : Math.min(FIT, now - 0.05))) best = { gap, design: settle(one, design, dx, dy) };
    }
  }
  // Peça que engrossa ou funde as letras não tem borda igual à do desenho: vale o ajuste, sem desvio.
  const last = fits[fits.length - 1];
  if (!best && last && now > 0.4) best = { gap: FIT, design: settle(last, design, 0, 0) };
  return best && same(flat, flatSlabs(buildPiece(model, best.design, params))) ? best.design : null;
}
