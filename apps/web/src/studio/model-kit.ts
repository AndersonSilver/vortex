/**
 * O que todo modelo de peça do estúdio usa: os tipos, os campos da bancada e as partes comuns
 * (pé com base, pintura por cor, cabo). Os modelos em si ficam em models.ts e models-tools.ts.
 *
 * Cada modelo pega o desenho feito no editor e os ajustes da bancada
 * e devolve a peça em fatias: uma região vista de cima e o intervalo de altura que ela ocupa.
 * Quem transforma fatia em malha é o mesh.ts.
 *
 * Toda peça é pensada para imprimir deitada, de frente para cima: z é a altura a partir da mesa
 * de impressão. Na prévia ela aparece em pé, como vai ficar na estante.
 */
import { designColors, newId, objectOutline, type Design } from "./design";
import {
  intersect,
  mapPoints,
  normalize,
  offset,
  rect,
  shape,
  subtract,
  transform,
  type Bounds,
  type Poly,
  type ShapeKind,
} from "./geometry";

/**
 * De que cor é uma fatia: uma das duas cores da bancada ("a" e "b"), ou uma cor fixa em
 * hexadecimal, que vem das imagens importadas com cores próprias.
 */
export type SlabColor = "a" | "b" | `#${string}`;

/** A cor de verdade de uma fatia, dados os ajustes da bancada. */
export const hexOf = (color: SlabColor, params: Params): string =>
  color === "a" ? String(params.colorA) : color === "b" ? String(params.colorB) : color;
export type Params = Record<string, number | boolean | string>;

/** Uma fatia da peça: a região vista de cima e de que altura a que altura ela vai. */
export interface Slab {
  /** Nome da parte no fatiador. Fatias de mesmo nome formam uma parte só. */
  part: string;
  color: SlabColor;
  region: Poly[];
  z0: number;
  z1: number;
}

export interface BuiltObject {
  name: string;
  slabs: Slab[];
  /**
   * Só para a prévia: objeto impresso à parte que, montado, fica deitado sob a peça (a base).
   * `y` é a altura do fundo dele e `z` o centro, no sistema da peça em pé.
   */
  lay?: { y: number; z: number };
  /** Só para a prévia: quanto o objeto anda na profundidade quando a peça está montada. */
  shiftZ?: number;
}

export interface Built {
  /** O primeiro objeto é a peça principal. */
  objects: BuiltObject[];
  /** Avisos para a bancada: pedaço solto, desenho vazio. */
  warnings: string[];
  /** Altura do ponto mais baixo da peça montada, no sistema da peça em pé. */
  ground: number;
}

export type Field =
  | { kind: "mm"; key: string; label: string; hint?: string; range: [number, number, number]; when?: (params: Params) => boolean }
  | { kind: "toggle"; key: string; label: string; hint?: string }
  | { kind: "color"; key: "colorA" | "colorB"; label: string; hint: string };

export interface StudioModel {
  label: string;
  summary: string;
  /** O contorno escolhido em "Formato" faz parte da peça? */
  formats: ShapeKind[] | null;
  /** A "Borda do desenho" tem efeito neste modelo? */
  usesBorder: boolean;
  /** A peça sai espelhada, porque marca ou corta outra coisa. O editor a mostra do lado legível. */
  mirrored?: boolean;
  /** Ângulo inicial da câmera acima da peça, em radianos. Maior nas peças em que o fundo importa. */
  elevation?: number;
  defaults: Params;
  groups: { label: string; open?: boolean; fields: Field[] }[];
  defaultDesign: (font: { url: string; name: string }, text: string) => Design;
  build: (design: Design, params: Params) => Built | null;
  /** O que saber antes de fatiar. Só o que decorre da geometria da peça. */
  printNotes: string[];
}

export const num = (params: Params, key: string) => Number(params[key]);
export const on = (params: Params, key: string) => params[key] === true;
export const plural = (count: number, one: string, many: string) => (count === 1 ? `1 ${one}` : `${count} ${many}`);

export const COLORS = { colorA: "#7B3FE4", colorB: "#F4F4F2" };

export const colorFields = (a: [string, string], b: [string, string]): Field[] => [
  { kind: "color", key: "colorA", label: a[0], hint: a[1] },
  { kind: "color", key: "colorB", label: b[0], hint: b[1] },
];

export const textDesign =
  (format: ShapeKind, formatSize: number, textSize: number, y = 0, border = 1.6): StudioModel["defaultDesign"] =>
  (font, text) => ({
    format: { kind: format, size: formatSize },
    objects: [
      { id: newId(), kind: "text", text, fontUrl: font.url, fontName: font.name, x: 0, y, rotation: 0, size: textSize },
    ],
    // Borda 0 = desligada, mas já com uma largura razoável para quando for ligada.
    border: { enabled: border > 0, width: border || 1.6 },
  });

// ---- Pé e base de encaixe, comuns a vários modelos ----

/** Quanto do pé entra na base. */
const TENON = 5;
const BASE_HEIGHT = 10;
const SLOT_CLEARANCE = 0.3;

interface Stand {
  /** Acrescentar à região da peça: é o pé, no mesmo plano dela. */
  foot: Poly[];
  base: BuiltObject;
  ground: number;
}

/**
 * Pé no plano da peça e base separada com rasgo. O pé termina num trecho reto, o espigão, que
 * entra no rasgo da base. `taper` faz o pé afunilar para cima e abraçar formatos pontudos, como
 * o coração; sem ele o pé é uma barra reta, boa para texto.
 */
export function stand(bounds: Bounds, pieceDepth: number, baseDepth: number, taper: boolean): Stand {
  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const half = width * (taper ? 0.3 : 0.42);
  const bottom = bounds.minY - TENON - 1;
  const top = taper ? bounds.minY + height * 0.2 : bounds.minY + Math.min(3, height * 0.15);
  const topHalf = taper ? half * 0.62 : half;
  const foot: Poly = {
    outer: [
      [centerX - half, bottom],
      [centerX + half, bottom],
      [centerX + half, bottom + TENON],
      [centerX + topHalf, top],
      [centerX - topHalf, top],
      [centerX - half, bottom + TENON],
    ],
    holes: [],
  };

  const baseHalf = half + 15;
  const plate = [rect(centerX - baseHalf, -baseDepth / 2, centerX + baseHalf, baseDepth / 2)];
  const slotHalf = (pieceDepth + SLOT_CLEARANCE) / 2;
  const slot = [rect(centerX - half - SLOT_CLEARANCE, -slotHalf, centerX + half + SLOT_CLEARANCE, slotHalf)];
  return {
    foot: [foot],
    base: {
      name: "Base",
      slabs: [
        { part: "Base", color: "a", region: plate, z0: 0, z1: BASE_HEIGHT - TENON },
        { part: "Base", color: "a", region: subtract(plate, slot), z0: BASE_HEIGHT - TENON, z1: BASE_HEIGHT },
      ],
      lay: { y: bottom + TENON - BASE_HEIGHT, z: pieceDepth / 2 },
    },
    ground: bottom + TENON - BASE_HEIGHT,
  };
}

export const baseFields: Field[] = [
  {
    kind: "toggle",
    key: "withBase",
    label: "Com base de apoio",
    hint: "A peça ganha um pé e o arquivo leva uma base separada, com um rasgo onde o pé encaixa.",
  },
  {
    kind: "mm",
    key: "baseDepth",
    label: "Profundidade da base",
    hint: "Da frente para trás.",
    range: [25, 70, 1],
    when: (params) => on(params, "withBase"),
  },
];

/**
 * Prepara as fatias para virar malha: afina e engorda cada região em um centésimo de milímetro.
 * Na peça não muda nada que se veja, mas desfaz os lugares em que uma região encosta nela mesma
 * por um ponto só (comum depois de recortar uma cor de outra). Esse toque de ponta viraria uma
 * aresta dividida por quatro faces, que o fatiador acusa como malha com defeito.
 */
export const clean = (slabs: Slab[]) =>
  slabs
    .filter((slab) => slab.z1 - slab.z0 > 0.01)
    .map((slab) => ({ ...slab, region: offset(offset(slab.region, -0.01), 0.01) }))
    .filter((slab) => slab.region.length > 0);

/**
 * A fatia de cima do desenho, a que aparece. O que tem cor própria (imagem importada em várias
 * cores) sai numa fatia por cor; o resto sai na cor "b" da bancada. Todas na mesma altura.
 */
export function paint(part: string, drawn: Poly[], z0: number, z1: number, design: Design): Slab[] {
  const colored = designColors(design)
    .map((entry) => ({ hex: entry.hex, region: intersect(entry.region, drawn) }))
    .filter((entry) => entry.region.length > 0);
  // O que sobra pode trazer lascas de milésimo de milímetro nas emendas; `clean` some com elas.
  const plain = colored.length ? subtract(drawn, colored.flatMap((entry) => entry.region)) : drawn;
  return [
    { part, color: "b", region: plain, z0, z1 },
    ...colored.map((entry) => ({ part: `${part} ${entry.hex}`, color: entry.hex as SlabColor, region: entry.region, z0, z1 })),
  ];
}

/** Espelha na horizontal, em torno do centro da mesa. */
export const mirror = (polys: Poly[]): Poly[] =>
  mapPoints(polys, ([x, y]) => [-x, y]).map((poly) => normalize(poly.outer, poly.holes));

/** Só o contorno de fora: os furos são tapados. */
export const fillHoles = (polys: Poly[]): Poly[] => polys.map((poly) => ({ outer: poly.outer, holes: [] }));

/** O traço em volta de uma região: uma faixa de `width` mm centrada na borda dela. */
export const stroke = (polys: Poly[], width: number): Poly[] =>
  subtract(offset(polys, width / 2), offset(polys, -width / 2));

/**
 * O desenho em linhas: o contorno de cada objeto, inclusive onde um passa sobre o outro, mais a
 * divisa entre as cores de uma imagem importada.
 */
export function lineArt(design: Design, drawn: Poly[], width: number): Poly[] {
  const lines = design.objects.flatMap((object) => stroke(intersect(objectOutline(object), drawn), width));
  for (const { region } of designColors(design)) lines.push(...stroke(intersect(region, drawn), width));
  return offset(lines, 0);
}

// ---- Cabo de encaixe, comum a carimbo e ejetor ----

const PEG_RADIUS = 4;
const PEG_CLEARANCE = 0.15;
/** Profundidade do furo em que o pino do cabo entra. */
export const SOCKET = 4;

const disc = (radius: number): Poly[] => transform(shape("circle"), radius * 2, 0, 0, 0);

/** Placa com o furo do cabo por baixo, no centro. */
export const socketPlate = (part: string, region: Poly[], depth: number): Slab[] => [
  { part, color: "a", region: subtract(region, disc(PEG_RADIUS + PEG_CLEARANCE)), z0: 0, z1: SOCKET },
  { part, color: "a", region, z0: SOCKET, z1: depth },
];

/** Cabo cilíndrico impresso em pé, com o pino para cima. `at` é a altura da placa na prévia. */
export const handle = (radius: number, length: number, at = 0): BuiltObject => ({
  name: "Cabo",
  slabs: [
    { part: "Cabo", color: "a", region: disc(radius), z0: 0, z1: length },
    { part: "Cabo", color: "a", region: disc(PEG_RADIUS), z0: length, z1: length + SOCKET - 0.4 },
  ],
  shiftZ: at - length,
});
