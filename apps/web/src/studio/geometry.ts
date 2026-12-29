/**
 * Geometria 2D do estúdio: polígonos em milímetros e as operações entre eles (unir, cortar,
 * engordar, afinar). É a base tanto do desenho na tela do editor quanto da peça 3D.
 *
 * Convenção: x cresce para a direita e y para cima, como na peça em pé. O editor inverte o y só
 * na hora de desenhar em SVG.
 */
import * as ClipperNamespace from "clipper-lib";

// O pacote é CommonJS; conforme o empacotador, o conteúdo chega direto ou dentro de `default`.
const ClipperLib =
  (ClipperNamespace as unknown as { default?: typeof ClipperNamespace }).default ?? ClipperNamespace;

export type Point = [number, number];
/** Contorno fechado, sem repetir o primeiro ponto no fim. */
export type Ring = Point[];
/** Região com furos. O contorno de fora gira no sentido anti-horário; os furos, no horário. */
export interface Poly {
  outer: Ring;
  holes: Ring[];
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** A biblioteca trabalha com inteiros; 1 unidade dela = 1 milésimo de milímetro. */
const SCALE = 1000;

export function signedArea(ring: Ring): number {
  let area = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    area += x1 * y2 - x2 * y1;
  }
  return area / 2;
}

/** Garante o sentido de giro da convenção, qualquer que seja o de origem. */
export function normalize(outer: Ring, holes: Ring[] = []): Poly {
  return {
    outer: signedArea(outer) < 0 ? [...outer].reverse() : outer,
    holes: holes.map((hole) => (signedArea(hole) > 0 ? [...hole].reverse() : hole)),
  };
}

export function area(polys: Poly[]): number {
  return polys.reduce(
    (total, poly) => total + signedArea(poly.outer) + poly.holes.reduce((sum, hole) => sum + signedArea(hole), 0),
    0,
  );
}

export function boundsOf(polys: Poly[]): Bounds | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const poly of polys) {
    for (const [x, y] of poly.outer) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  return Number.isFinite(minX) ? { minX, minY, maxX, maxY } : null;
}

export function mapPoints(polys: Poly[], fn: (point: Point) => Point): Poly[] {
  return polys.map((poly) => ({ outer: poly.outer.map(fn), holes: poly.holes.map((hole) => hole.map(fn)) }));
}

/** Escala, gira (graus, anti-horário) e desloca, nessa ordem. Escala negativa espelharia; não é usada. */
export function transform(polys: Poly[], scale: number, rotationDeg: number, dx: number, dy: number): Poly[] {
  const angle = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(angle) * scale;
  const sin = Math.sin(angle) * scale;
  return mapPoints(polys, ([x, y]) => [x * cos - y * sin + dx, x * sin + y * cos + dy]);
}

/** Centraliza no ponto (0, 0) e ajusta para a largura pedida. */
export function fitWidth(polys: Poly[], width: number): Poly[] {
  const bounds = boundsOf(polys);
  if (!bounds) return polys;
  const scale = width / (bounds.maxX - bounds.minX || 1);
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;
  return mapPoints(polys, ([x, y]) => [(x - cx) * scale, (y - cy) * scale]);
}

// ---- Ponte com a biblioteca ----

type IntPath = { X: number; Y: number }[];

const toPath = (ring: Ring): IntPath => ring.map(([x, y]) => ({ X: Math.round(x * SCALE), Y: Math.round(y * SCALE) }));
const toRing = (path: IntPath): Ring => path.map((point) => [point.X / SCALE, point.Y / SCALE]);

function toPaths(polys: Poly[]): IntPath[] {
  const paths: IntPath[] = [];
  for (const poly of polys) {
    if (poly.outer.length >= 3) paths.push(toPath(poly.outer));
    for (const hole of poly.holes) if (hole.length >= 3) paths.push(toPath(hole));
  }
  return paths;
}

function fromTree(tree: ClipperNamespace.PolyTree): Poly[] {
  return ClipperLib.JS.PolyTreeToExPolygons(tree)
    .map((item) => normalize(toRing(item.outer), item.holes.map(toRing)))
    .filter((poly) => poly.outer.length >= 3);
}

function run(type: ClipperNamespace.ClipType, subject: Poly[], clip: Poly[]): Poly[] {
  const clipper = new ClipperLib.Clipper();
  clipper.AddPaths(toPaths(subject), ClipperLib.PolyType.ptSubject, true);
  if (clip.length) clipper.AddPaths(toPaths(clip), ClipperLib.PolyType.ptClip, true);
  const tree = new ClipperLib.PolyTree();
  // Não-zero: contornos que se sobrepõem (letras cursivas, formas empilhadas) viram uma região só.
  clipper.Execute(type, tree, ClipperLib.PolyFillType.pftNonZero, ClipperLib.PolyFillType.pftNonZero);
  return fromTree(tree);
}

/** Funde tudo numa região só, resolvendo sobreposições. */
export const union = (polys: Poly[]): Poly[] => run(ClipperLib.ClipType.ctUnion, polys, []);
export const unite = (a: Poly[], b: Poly[]): Poly[] => run(ClipperLib.ClipType.ctUnion, [...a, ...b], []);
export const subtract = (a: Poly[], b: Poly[]): Poly[] => (a.length ? run(ClipperLib.ClipType.ctDifference, a, b) : []);
export const intersect = (a: Poly[], b: Poly[]): Poly[] =>
  a.length && b.length ? run(ClipperLib.ClipType.ctIntersection, a, b) : [];

/** Engorda (delta positivo) ou afina (negativo) a região, em milímetros, com cantos arredondados. */
export function offset(polys: Poly[], delta: number): Poly[] {
  if (polys.length === 0) return [];
  if (delta === 0) return union(polys);
  const offsetter = new ClipperLib.ClipperOffset(2, 0.02 * SCALE);
  offsetter.AddPaths(toPaths(union(polys)), ClipperLib.JoinType.jtRound, ClipperLib.EndType.etClosedPolygon);
  const tree = new ClipperLib.PolyTree();
  offsetter.Execute(tree, delta * SCALE);
  return fromTree(tree);
}

/**
 * Partes do desenho mais finas que `minWidth`. Afinar e engordar de volta apaga o que era
 * estreito demais; o que sumiu é a linha fina. Sobra um contorno de fração de milímetro em
 * volta de tudo por arredondamento, por isso o resultado é afinado um fio antes de voltar.
 */
export function thinParts(polys: Poly[], minWidth: number): Poly[] {
  const region = union(polys);
  const opened = offset(offset(region, -minWidth / 2), minWidth / 2 + 0.05);
  return offset(subtract(region, opened), -0.02);
}

// ---- Formas prontas (largura 1, centradas) ----

function regular(sides: number, rotation = 0): Ring {
  return Array.from({ length: sides }, (_, i) => {
    const angle = rotation + (i / sides) * Math.PI * 2;
    return [Math.cos(angle) / 2, Math.sin(angle) / 2] as Point;
  });
}

/** Arredonda os cantos: afina e engorda pelo mesmo raio. */
const rounded = (ring: Ring, radius: number): Poly[] => offset(offset([normalize(ring)], -radius), radius);

export const SHAPES = {
  circle: () => [normalize(regular(96))],
  heart: () => {
    const ring: Ring = Array.from({ length: 120 }, (_, i) => {
      const t = (i / 120) * Math.PI * 2;
      return [
        16 * Math.sin(t) ** 3,
        13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t),
      ] as Point;
    });
    return fitWidth([normalize(ring)], 1);
  },
  diamond: () => fitWidth(rounded([[0, 0.62], [0.5, 0], [0, -0.62], [-0.5, 0]], 0.04), 1),
  square: () => fitWidth(rounded([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]], 0.08), 1),
  rectangle: () => fitWidth(rounded([[-0.5, -0.3], [0.5, -0.3], [0.5, 0.3], [-0.5, 0.3]], 0.06), 1),
  hexagon: () => fitWidth(rounded(regular(6, Math.PI / 6), 0.03), 1),
  triangle: () => fitWidth(rounded(regular(3, Math.PI / 2), 0.03), 1),
  star: () => {
    const ring: Ring = Array.from({ length: 10 }, (_, i) => {
      const radius = i % 2 === 0 ? 0.5 : 0.21;
      const angle = Math.PI / 2 + (i / 10) * Math.PI * 2;
      return [Math.cos(angle) * radius, Math.sin(angle) * radius] as Point;
    });
    return fitWidth(rounded(ring, 0.015), 1);
  },
} satisfies Record<string, () => Poly[]>;

export type ShapeKind = keyof typeof SHAPES;

export const SHAPE_LABELS: Record<ShapeKind, string> = {
  heart: "Coração",
  circle: "Círculo",
  diamond: "Losango",
  square: "Quadrado",
  rectangle: "Retângulo",
  hexagon: "Hexágono",
  triangle: "Triângulo",
  star: "Estrela",
};

const shapeCache = new Map<ShapeKind, Poly[]>();

export function shape(kind: ShapeKind): Poly[] {
  let polys = shapeCache.get(kind);
  if (!polys) {
    polys = SHAPES[kind]();
    shapeCache.set(kind, polys);
  }
  return polys;
}

/** Retângulo de lados retos, de canto a canto. */
export const rect = (minX: number, minY: number, maxX: number, maxY: number): Poly =>
  normalize([[minX, minY], [maxX, minY], [maxX, maxY], [minX, maxY]]);

/** Caminho SVG da região. Use com fill-rule="evenodd" para os furos aparecerem. */
export function toSvgPath(polys: Poly[]): string {
  const ring = (points: Ring) =>
    points.length ? `M${points.map(([x, y]) => `${x.toFixed(3)} ${y.toFixed(3)}`).join("L")}Z` : "";
  return polys.map((poly) => ring(poly.outer) + poly.holes.map(ring).join("")).join("");
}
