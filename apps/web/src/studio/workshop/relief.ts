/** Logo vira peça: cada cor do desenho sobe até a sua altura, com ou sem uma base embaixo. */
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { Color } from "three";
import { rr, sheet, soft } from "../bits";
import { area, boundsOf, intersect, normalize, offset, rect, subtract, thinParts, transform, union, unite, type Point, type Poly, type Ring } from "../geometry";
import type { PrintItem } from "../mesh";
import { circle, type Slab } from "../model-kit";
import { has, hexOr, record, size, words } from "./kit";

/** Contornos em números inteiros, para a receita ficar pequena: 10000 é a largura do desenho. */
type Packed = number[][][];
const STEP = 10_000;

export interface ReliefLayer {
  hex: string;
  shape: Packed;
  /** Quanto sobe, em mm: acima da base ou, sem base, a partir da mesa. */
  height: number;
}
export const RELIEF_STYLES = { raised: "Em relevo", flush: "Embutido", loose: "Só o desenho" } as const;
export type ReliefStyle = keyof typeof RELIEF_STYLES;
export const BASE_SHAPES = { contour: "Contorno", rect: "Retângulo", round: "Círculo" } as const;
export type BaseShape = keyof typeof BASE_SHAPES;

export interface Relief {
  name: string;
  /** Largura do desenho, em mm. */
  width: number;
  layers: ReliefLayer[];
  style: ReliefStyle;
  base: BaseShape;
  baseHex: string;
  margin: number;
  thick: number;
  /** Argola em cima, para chaveiro. */
  ring: boolean;
}

export const RELIEF_RANGE = { width: [15, 250], margin: [0, 20], thick: [0.8, 8], height: [0.2, 20] } as const;

export const pack = (polys: Poly[]): Packed => polys.map((poly) => [poly.outer, ...poly.holes].map((ring) => ring.flatMap(([x, y]) => [Math.round(x * STEP), Math.round(y * STEP)])));
const unpack = (shape: Packed): Poly[] =>
  shape.map((rings) => {
    const [outer, ...holes] = rings.map((flat): Ring => Array.from({ length: flat.length / 2 }, (_, i): Point => [flat[i * 2] / STEP, flat[i * 2 + 1] / STEP]));
    return normalize(outer, holes);
  });

/**
 * As cores de um SVG, cada uma com a área que se vê: o que está por baixo de outra forma sai. Traço
 * vira forma também, na largura que tem.
 */
export function layersOfSvg(text: string): { hex: string; polys: Poly[] }[] {
  const data = new SVGLoader().parse(text);
  const found: { hex: string; polys: Poly[] }[] = [];
  for (const path of data.paths) {
    const style = (path.userData as { style?: { fill?: string; fillOpacity?: number; opacity?: number; stroke?: string; strokeWidth?: number; strokeOpacity?: number } } | undefined)?.style ?? {};
    const shown = (style.opacity ?? 1) > 0.05;
    const add = (hex: string, polys: Poly[]) => {
      const region = union(polys);
      if (!region.length) return;
      for (const layer of found) layer.polys = subtract(layer.polys, region);
      const same = found.find((layer) => layer.hex === hex);
      if (same) same.polys = unite(same.polys, region);
      else found.push({ hex, polys: region });
    };
    if (shown && style.fill !== "none" && (style.fillOpacity ?? 1) > 0.05) {
      const polys = SVGLoader.createShapes(path).flatMap((item) => {
        // Forma de poucas curvas (um círculo é uma só) ganha mais pontos por curva, para não sair facetada.
        const curves = item.curves.length + item.holes.reduce((sum, hole) => sum + hole.curves.length, 0);
        const { shape, holes } = item.extractPoints(Math.min(48, Math.max(14, Math.round(400 / curves))));
        const flip = (points: { x: number; y: number }[]): Ring => points.map(({ x, y }) => [x, -y]);
        return shape.length >= 3 ? [normalize(flip(shape), holes.filter((hole) => hole.length >= 3).map(flip))] : [];
      });
      if (polys.length) add(`#${path.color.getHexString()}`.toUpperCase(), polys);
    }
    if (shown && style.stroke && style.stroke !== "none" && (style.strokeOpacity ?? 1) > 0.05 && (style.strokeWidth ?? 1) > 0) {
      const ribbon = path.subPaths.flatMap((line) => {
        const geometry = SVGLoader.pointsToStroke(line.getPoints(14), SVGLoader.getStrokeStyle(style.strokeWidth ?? 1), 12);
        const at = geometry?.getAttribute("position");
        return at ? Array.from({ length: at.count / 3 }, (_, i): Poly => normalize([0, 1, 2].map((k): Point => [at.getX(i * 3 + k), -at.getY(i * 3 + k)]))) : [];
      });
      if (ribbon.length) add(`#${new Color().setStyle(style.stroke).getHexString()}`.toUpperCase(), ribbon);
    }
  }
  const kept = found.filter((layer) => area(layer.polys) > 0);
  if (!kept.length) throw new Error("Não achei nenhuma forma neste SVG. Se for texto, converta em curvas antes de salvar.");
  return level(kept);
}

/** Todas as cores na mesma escala: o desenho inteiro com largura 1 e o meio em (0, 0). */
export function level(layers: { hex: string; polys: Poly[] }[]): { hex: string; polys: Poly[] }[] {
  const box = boundsOf(layers.flatMap((layer) => layer.polys))!;
  const scale = 1 / Math.max(1e-9, box.maxX - box.minX);
  return layers.map(({ hex, polys }) => ({ hex, polys: transform(polys, scale, 0, (-(box.minX + box.maxX) / 2) * scale, (-(box.minY + box.maxY) / 2) * scale) }));
}

interface Drawn {
  layers: { hex: string; height: number; region: Poly[] }[];
  silhouette: Poly[];
  base: Poly[];
}
function draw(relief: Relief): Drawn {
  // Afina e engorda um fio: tira a poeira que sobra do recorte entre as cores.
  const layers = relief.layers.map(({ hex, height, shape }) => ({ hex, height, region: offset(offset(transform(unpack(shape), relief.width, 0, 0, 0), -0.02), 0.02) })).filter(({ region }) => region.length);
  const silhouette = offset(offset(union(layers.flatMap(({ region }) => region)), 0.05), -0.05);
  const box = boundsOf(silhouette);
  if (!box || relief.style === "loose") return { layers, silhouette, base: [] };
  const [wide, tall] = [box.maxX - box.minX, box.maxY - box.minY];
  const solid = silhouette.map((poly) => normalize(poly.outer));
  let base =
    relief.base === "rect"
      ? rr(wide + relief.margin * 2, tall + relief.margin * 2, Math.max(1, Math.min(6, relief.margin + 1)))
      : relief.base === "round"
        ? circle(Math.max(...silhouette.flatMap((poly) => poly.outer.map(([x, y]) => Math.hypot(x, y)))) * 2 + relief.margin * 2)
        : relief.margin > 0
          ? soft(offset(solid, relief.margin), 0.8, Math.min(4, relief.margin))
          : solid;
  base = base.map((poly) => normalize(poly.outer));
  if (relief.ring) {
    // No ponto mais alto da base, perto do meio: a argola fica em pé quando pendura.
    const top = (x: number) => boundsOf(intersect(base, [rect(x - 0.6, -9999, x + 0.6, 9999)]))?.maxY ?? -Infinity;
    const reach = Math.max(wide, tall) * 0.2;
    const x = Array.from({ length: 21 }, (_, i) => ((i - 10) / 10) * reach).sort((a, b) => top(b) - Math.abs(b) * 0.15 - (top(a) - Math.abs(a) * 0.15))[0];
    const y = top(x) + 2.6;
    const hole = circle(4.4, x, y);
    base = subtract(unite(base, unite(circle(9.6, x, y), [rect(x - 4.8, top(x) - 2, x + 4.8, y)])), hole);
  }
  return { layers, silhouette, base };
}

export function reliefItems(relief: Relief): PrintItem[] {
  const { layers, silhouette, base } = draw(relief);
  const { style, thick } = relief;
  const INLAY = Math.min(0.6, thick - 0.4);
  const hex = (value: string) => value as `#${string}`;
  const slabs: Slab[] = [];
  if (style === "loose") for (const [i, layer] of layers.entries()) slabs.push(...sheet(`Cor ${i + 1}`, hex(layer.hex), layer.region, 0, layer.height, { edge: 0, foot: layer.height > 1 }));
  if (style === "raised") {
    slabs.push(...sheet("Base", hex(relief.baseHex), base, 0, thick, { edge: 0 }));
    for (const [i, layer] of layers.entries()) slabs.push({ part: `Cor ${i + 1}`, color: hex(layer.hex), region: intersect(layer.region, base), z0: thick, z1: thick + layer.height });
  }
  if (style === "flush") {
    slabs.push(...sheet("Base", hex(relief.baseHex), base, 0, thick - INLAY, { edge: 0 }), { part: "Base", color: hex(relief.baseHex), region: subtract(base, silhouette), z0: thick - INLAY, z1: thick });
    for (const [i, layer] of layers.entries()) slabs.push({ part: `Cor ${i + 1}`, color: hex(layer.hex), region: intersect(layer.region, base), z0: thick - INLAY, z1: thick });
  }
  const shown = slabs.filter((slab) => slab.region.length);
  const box = boundsOf(shown.flatMap((slab) => slab.region));
  return [{ title: relief.name, params: {}, built: { objects: [{ name: relief.name, slabs: shown }], warnings: [], ground: box?.minY ?? 0 } }];
}

/** O que a pessoa precisa saber do desenho nesta medida. */
export function reliefNotes(relief: Relief, bed: number): string[] {
  const { layers, base, silhouette } = draw(relief);
  const box = boundsOf(base.length ? base : silhouette);
  const notes: string[] = [];
  if (box && Math.max(box.maxX - box.minX, box.maxY - box.minY) > bed) notes.push(`A peça passa da mesa de ${bed} mm. Diminua a largura.`);
  // Ponta de triângulo também afina até zero, mas imprime bem: só conta o traço que tem comprimento.
  if (layers.some(({ region }) => thinParts(region, 0.8).some((part) => area([part]) > 0.9))) notes.push("Há traço mais fino que 0,8 mm, que pode falhar na impressão. Aumente a largura ou engrosse o desenho.");
  if (relief.style === "loose" && silhouette.length > 1) notes.push(`Sem base, o desenho sai em ${silhouette.length} pedaços soltos.`);
  return notes;
}
export const reliefSize = (relief: Relief): [number, number] => {
  const { base, silhouette } = draw(relief);
  const box = boundsOf(base.length ? base : silhouette);
  return box ? [box.maxX - box.minX, box.maxY - box.minY] : [0, 0];
};

export function readRelief(raw: unknown): Relief | null {
  const from = record(raw);
  const rings = (value: unknown): Packed =>
    Array.isArray(value)
      ? value
          .filter(Array.isArray)
          .map((poly) => (poly as unknown[]).filter((ring): ring is number[] => Array.isArray(ring) && ring.length >= 6 && ring.length % 2 === 0 && ring.every((at) => Number.isInteger(at) && Math.abs(at) <= STEP * 40)))
          .filter((poly) => poly.length)
      : [];
  const layers = (Array.isArray(from.layers) ? from.layers.slice(0, 16) : []).map(record).map((layer): ReliefLayer => ({ hex: hexOr(layer.hex, "#7C5CFF"), height: size(layer.height, ...RELIEF_RANGE.height, 1), shape: rings(layer.shape) }));
  const drawn = layers.filter((layer) => layer.shape.length);
  if (!drawn.length) return null;
  const one = <T extends string>(options: Record<T, string>, value: unknown, usual: T) => (has(options, value) ? (value as T) : usual);
  return {
    name: words(from.name, 60) || "Desenho",
    width: size(from.width, ...RELIEF_RANGE.width, 80),
    layers: drawn,
    style: one<ReliefStyle>(RELIEF_STYLES, from.style, "raised"),
    base: one<BaseShape>(BASE_SHAPES, from.base, "contour"),
    baseHex: hexOr(from.baseHex, "#1B1726"),
    margin: size(from.margin, ...RELIEF_RANGE.margin, 3),
    thick: size(from.thick, ...RELIEF_RANGE.thick, 2),
    ring: from.ring === true,
  };
}
