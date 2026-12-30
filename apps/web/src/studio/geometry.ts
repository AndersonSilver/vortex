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

/** O ponto está dentro do contorno? Conta cruzamentos de uma semirreta horizontal. */
export function insideRing([px, py]: Point, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** O ponto está na área da região (dentro do contorno e fora dos furos)? */
export const insidePoly = (point: Point, poly: Poly): boolean =>
  insideRing(point, poly.outer) && !poly.holes.some((hole) => insideRing(point, hole));

export function area(polys: Poly[]): number {
  return polys.reduce(
    (total, poly) => total + signedArea(poly.outer) + poly.holes.reduce((sum, hole) => sum + signedArea(hole), 0),
    0,
  );
}

/** Posição horizontal do centro de massa da região. */
export function centerOfMassX(polys: Poly[]): number {
  let [moment, total] = [0, 0];
  for (const ring of polys.flatMap((poly) => [poly.outer, ...poly.holes])) {
    for (let i = 0; i < ring.length; i++) {
      const [x1, y1] = ring[i];
      const [x2, y2] = ring[(i + 1) % ring.length];
      const cross = x1 * y2 - x2 * y1;
      moment += ((x1 + x2) * cross) / 6;
      total += cross / 2;
    }
  }
  return total ? moment / total : 0;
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
  // A opção StrictlySimple da biblioteca fica desligada de propósito. Ela separaria contornos
  // que se tocam num ponto, mas custa tempo quadrático: recortar as cores de uma imagem de 12
  // cores levava quase meio minuto com ela e leva milésimos sem. O toque de ponta é evitado na
  // origem (QR code e imagem traçada são engordados um fio) e tolerado na malha (cada ilha é
  // soldada em separado).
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

/**
 * Engorda (delta positivo) ou afina (negativo) a região, em milímetros. Os cantos saem
 * arredondados, ou vivos com `sharp` (para o que é feito de quadradinhos, como QR code).
 */
export function offset(polys: Poly[], delta: number, sharp = false): Poly[] {
  if (polys.length === 0) return [];
  if (delta === 0) return union(polys);
  const offsetter = new ClipperLib.ClipperOffset(2, 0.02 * SCALE);
  const join = sharp ? ClipperLib.JoinType.jtMiter : ClipperLib.JoinType.jtRound;
  offsetter.AddPaths(toPaths(union(polys)), join, ClipperLib.EndType.etClosedPolygon);
  const tree = new ClipperLib.PolyTree();
  offsetter.Execute(tree, delta * SCALE);
  return fromTree(tree);
}

/** Tira pontos que não mudam a forma mais que `tolerance` mm. Para motivo pequeno repetido. */
export function lighten(polys: Poly[], tolerance: number): Poly[] {
  const clean = (ring: Ring) => toRing(ClipperLib.Clipper.CleanPolygon(toPath(ring), tolerance * SCALE));
  return polys
    .map((poly) => ({ outer: clean(poly.outer), holes: poly.holes.map(clean).filter((hole) => hole.length >= 3) }))
    .filter((poly) => poly.outer.length >= 3);
}

/** Traços abertos com espessura: cada linha vira uma faixa de `width` mm com pontas redondas. */
export function strokeLines(lines: Point[][], width: number): Poly[] {
  const offsetter = new ClipperLib.ClipperOffset(2, 0.02 * SCALE);
  offsetter.AddPaths(lines.map(toPath), ClipperLib.JoinType.jtRound, ClipperLib.EndType.etOpenRound);
  const tree = new ClipperLib.PolyTree();
  offsetter.Execute(tree, (width / 2) * SCALE);
  return fromTree(tree);
}

/**
 * Liga com pontes de `width` mm os pedaços soltos de uma região, sempre pelo caminho mais curto
 * até o que já está preso. Devolve só as pontes.
 */
export function bridges(polys: Poly[], width: number): Poly[] {
  // Pontos a espaços iguais: reta comprida só tem vértice nas pontas e a ponte sairia torta. As
  // bordas de dentro contam, senão o que está num vão se liga ao que está longe, do lado de fora.
  const even = (ring: Ring): Point[] => {
    const length = ring.reduce((sum, [x, y], i) => sum + Math.hypot(ring[(i + 1) % ring.length][0] - x, ring[(i + 1) % ring.length][1] - y), 0);
    const step = Math.max(1.2, length / 250);
    return ring.flatMap(([x, y], i) => {
      const [nx, ny] = ring[(i + 1) % ring.length];
      const parts = Math.max(1, Math.round(Math.hypot(nx - x, ny - y) / step));
      return Array.from({ length: parts }, (_, k) => [x + ((nx - x) * k) / parts, y + ((ny - y) * k) / parts] as Point);
    });
  };
  // Curva fina tem muito mais vértice do que precisa: fica um a cada tanto.
  const thin = (points: Point[]) => points.filter((_, i) => i % Math.max(1, Math.floor(points.length / 260)) === 0);
  const rest = [...polys].sort((a, b) => area([b]) - area([a])).map((poly) => [poly.outer, ...poly.holes].flatMap((ring) => thin(even(ring))));
  const held = [...(rest.shift() ?? [])];
  const nearest = rest.map(() => ({ gap: Infinity, from: [0, 0] as Point, to: [0, 0] as Point }));
  const compare = (points: Point[]) =>
    rest.forEach((ring, i) => {
      for (const to of ring) {
        for (const from of points) {
          const gap = Math.hypot(from[0] - to[0], from[1] - to[1]);
          if (gap < nearest[i].gap) nearest[i] = { gap, from, to };
        }
      }
    });
  compare(held);
  const lines: Point[][] = [];
  while (rest.length) {
    const next = nearest.reduce((best, item, i) => (item.gap < nearest[best].gap ? i : best), 0);
    const { gap, from, to } = nearest[next];
    // Entra um pouco nos dois lados, para a emenda ter a largura inteira.
    const [ux, uy] = gap > 0.001 ? [(to[0] - from[0]) / gap, (to[1] - from[1]) / gap] : [0, 0];
    const sink = width * 0.6;
    lines.push([[from[0] - ux * sink, from[1] - uy * sink], [to[0] + ux * sink, to[1] + uy * sink + (gap > 0.001 ? 0 : 0.01)]]);
    const [added] = rest.splice(next, 1);
    nearest.splice(next, 1);
    compare(added);
  }
  return lines.length ? strokeLines(lines, width) : [];
}

/**
 * Partes do desenho mais finas que `minWidth`. Afinar e engordar de volta apaga o que era
 * estreito demais; o que sumiu é a linha fina. Todo canto vivo também perde uma lasquinha nesse
 * vaivém, sem ser linha fina de verdade; por isso só conta o que tem área que se enxerga.
 */
export function thinParts(polys: Poly[], minWidth: number): Poly[] {
  const region = union(polys);
  const opened = offset(offset(region, -minWidth / 2), minWidth / 2 + 0.02);
  return subtract(region, opened).filter((part) => area([part]) > 0.12);
}

// ---- Formas prontas (largura 1, centradas) ----

function regular(sides: number, rotation = 0): Ring {
  return Array.from({ length: sides }, (_, i) => {
    const angle = rotation + (i / sides) * Math.PI * 2;
    return [Math.cos(angle) / 2, Math.sin(angle) / 2] as Point;
  });
}

/**
 * Arredonda os cantos: afina e engorda pelo mesmo raio. A conta é feita com a forma ampliada 100
 * vezes, porque o arredondamento tem precisão fixa em milímetros e, numa forma de largura 1, o
 * canto sairia chanfrado em vez de curvo.
 */
function rounded(ring: Ring, radius: number): Poly[] {
  const big = mapPoints([normalize(ring)], ([x, y]) => [x * 100, y * 100]);
  return mapPoints(offset(offset(big, -radius * 100), radius * 100), ([x, y]) => [x / 100, y / 100]);
}

const ball = (x: number, y: number, diameter: number): Poly[] => transform([normalize(regular(64))], diameter, 0, x, y);

/** Suaviza cantos para fora e para dentro. Trabalha com a forma em torno de 100 de largura. */
const soften = (polys: Poly[], radius: number): Poly[] =>
  offset(offset(offset(offset(polys, -radius), radius), radius), -radius);

/** Metade direita de um contorno, de cima para baixo; a esquerda é o espelho. */
const mirrored = (half: Point[]): Poly => normalize([...half, ...half.map(([x, y]) => [-x, y] as Point).reverse()]);

/** Bichinhos: o corpo e os detalhes que vão por cima dele, no mesmo sistema de medida. */
const ANIMALS = {
  bunny: () => ({
    body: soften(union([...ball(0, -14, 76), ...strokeLines([[[-17, 14], [-20, 58]], [[17, 14], [20, 58]]], 25)]), 3),
    inner: strokeLines([[[-18, 26], [-20, 56]], [[18, 26], [20, 56]]], 10),
  }),
  bear: () => ({
    body: soften(union([...ball(0, -8, 84), ...ball(-32, 27, 36), ...ball(32, 27, 36)]), 3),
    inner: [...ball(-33, 28, 17), ...ball(33, 28, 17)],
  }),
  cat: () => ({
    body: soften(union([...ball(0, -8, 84), normalize([[-41, 0], [-39, 45], [-8, 29]]), normalize([[41, 0], [8, 29], [39, 45]])]), 4),
    inner: soften([normalize([[-34, 17], [-34, 36], [-19, 28]]), normalize([[34, 17], [19, 28], [34, 36]])], 1),
  }),
};
export type AnimalKind = keyof typeof ANIMALS;
export const isAnimal = (kind: string): kind is AnimalKind => kind in ANIMALS;

/** Miolo das orelhas, olhos e focinho, na escala da forma de largura 1. */
export function animalDetails(kind: AnimalKind): { inner: Poly[]; face: Poly[] } {
  const { body, inner } = ANIMALS[kind]();
  const bounds = boundsOf(body)!;
  const scale = 1 / (bounds.maxX - bounds.minX);
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;
  const fit = (polys: Poly[]) => mapPoints(polys, ([x, y]) => [(x - cx) * scale, (y - cy) * scale]);
  const nose = mapPoints(ball(0, -7, 1), ([x, y]) => [x * 11, (y + 7) * 7 - 7]);
  return { inner: fit(inner), face: fit([...ball(-17, 4, 9), ...ball(17, 4, 9), ...nose]) };
}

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
  pill: () => fitWidth(rounded([[-0.5, -0.21], [0.5, -0.21], [0.5, 0.21], [-0.5, 0.21]], 0.205), 1),
  oval: () => mapPoints([normalize(regular(96))], ([x, y]) => [x, y * 0.68]),
  /** Retângulo com os quatro cantos escavados, como plaquinha antiga. */
  ticket: () => {
    const bites = [[-50, -28], [50, -28], [50, 28], [-50, 28]].flatMap(([x, y]) => transform([normalize(regular(48))], 20, 0, x, y));
    return fitWidth(subtract([rect(-50, -28, 50, 28)], bites), 1);
  },
  arch: () => {
    const top = transform([normalize(regular(96))], 100, 0, 0, 8);
    return fitWidth(offset(offset(union([...intersect(top, [rect(-50, 8, 50, 60)]), rect(-50, -42, 50, 9)]), -4), 4), 1);
  },
  /** Círculo de borda ondulada, como biscoito. */
  scallop: () => {
    const waves = Array.from({ length: 12 }, (_, i) => {
      const angle = (i / 12) * Math.PI * 2;
      return transform([normalize(regular(40))], 24, 0, Math.cos(angle) * 40, Math.sin(angle) * 40);
    }).flat();
    return fitWidth(union([...waves, ...transform([normalize(regular(96))], 84, 0, 0, 0)]), 1);
  },
  cloud: () => {
    const puffs = [[-28, -4, 40], [-8, 12, 50], [20, 6, 44], [36, -10, 28]].flatMap(([x, y, size]) => transform([normalize(regular(64))], size, 0, x, y));
    return fitWidth(offset(offset(union([...puffs, rect(-28, -24, 36, 0)]), 3), -3), 1);
  },
  /** Tira em pé, três vezes e meia mais alta que larga. */
  strip: () => fitWidth(rounded([[-0.5, -1.75], [0.5, -1.75], [0.5, 1.75], [-0.5, 1.75]], 0.15), 1),
  bone: () => {
    const knob = (x: number, y: number) => mapPoints([normalize(regular(48))], ([px, py]) => [(px * 0.32 + x) * 100, (py * 0.32 + y) * 100]);
    const big = [rect(-34, -15, 34, 15), ...knob(-0.34, 0.12), ...knob(-0.34, -0.12), ...knob(0.34, 0.12), ...knob(0.34, -0.12)];
    return fitWidth(union(big), 1);
  },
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
  bunny: () => fitWidth(ANIMALS.bunny().body, 1),
  bear: () => fitWidth(ANIMALS.bear().body, 1),
  cat: () => fitWidth(ANIMALS.cat().body, 1),
  /** Faixa deitada, quatro vezes mais larga que alta. */
  bar: () => fitWidth(soften([rect(-50, -13, 50, 13)], 6), 1),
  /** Retângulo em pé. */
  portrait: () => fitWidth(soften([rect(-50, -64, 50, 64)], 6), 1),
  /** Etiqueta de presente: retângulo em pé com os cantos de cima chanfrados. */
  tag: () => fitWidth(soften([mirrored([[17, 78], [50, 48], [50, -78]])], 4), 1),
  /** Bandeirinha com a ponta de baixo em V. */
  pennant: () => fitWidth(soften([mirrored([[50, 58], [50, -58], [0, -30]])], 2), 1),
  /** Plaquinha de maçaneta, com a boca aberta para o lado. */
  hanger: () => {
    const plate = soften([rect(-50, -110, 50, 110)], 10);
    return fitWidth(soften(subtract(plate, [...ball(0, 56, 75), ...transform([rect(0, -5, 90, 5)], 1, 32, 0, 56)]), 1.5), 1);
  },
  /** Bola de Natal com a tampinha. */
  bauble: () => fitWidth(soften(union([...ball(0, 0, 100), rect(-15, 40, 15, 60)]), 2), 1),
  tree: () =>
    fitWidth(
      soften([mirrored([[0, 74], [27, 34], [15, 34], [39, 0], [23, 0], [50, -42], [10, -42], [10, -60]])], 3),
      1,
    ),
  bell: () => {
    const dome = Array.from({ length: 13 }, (_, i) => [Math.sin((i / 12) * (Math.PI / 2)) * 28, 22 + Math.cos((i / 12) * (Math.PI / 2)) * 28] as Point);
    return fitWidth(soften(union([mirrored([...dome, [31, 0], [37, -18], [50, -32], [50, -40]]), ...ball(0, -42, 22), ...ball(0, 51, 12)]), 2.5), 1);
  },
  gingerbread: () =>
    fitWidth(
      soften(union([...ball(0, 38, 52), ...strokeLines([[[-36, 4], [36, 4]]], 25), ...strokeLines([[[0, 0], [-19, -44]], [[0, 0], [19, -44]]], 28), ...ball(0, -8, 44)]), 4),
      1,
    ),
  stocking: () =>
    fitWidth(soften(union([...strokeLines([[[-12, 46], [-12, -14], [-4, -28], [24, -34]]], 42), rect(-39, 36, 15, 66)]), 4), 1),
  house: () => fitWidth(soften(union([mirrored([[0, 56], [50, 14], [42, 14], [42, -44]]), rect(20, 20, 33, 52)]), 3), 1),
} satisfies Record<string, () => Poly[]>;

export type ShapeKind = keyof typeof SHAPES;

export const SHAPE_LABELS: Record<ShapeKind, string> = {
  heart: "Coração",
  circle: "Círculo",
  diamond: "Losango",
  square: "Quadrado",
  rectangle: "Retângulo",
  pill: "Pílula",
  oval: "Oval",
  ticket: "Plaquinha",
  arch: "Arco",
  scallop: "Ondulado",
  cloud: "Nuvem",
  strip: "Tira",
  bone: "Osso",
  hexagon: "Hexágono",
  triangle: "Triângulo",
  star: "Estrela",
  bunny: "Coelho",
  bear: "Urso",
  cat: "Gato",
  bar: "Faixa",
  portrait: "Retângulo em pé",
  tag: "Etiqueta",
  pennant: "Bandeirinha",
  hanger: "Maçaneta",
  bauble: "Bola de Natal",
  tree: "Pinheiro",
  bell: "Sino",
  gingerbread: "Biscoito de gengibre",
  stocking: "Meia de Natal",
  house: "Casinha",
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
