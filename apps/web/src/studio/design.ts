/**
 * O desenho que o editor produz e a bancada transforma em peça: um formato (o contorno da
 * moldura), os objetos soltos por cima (texto, formas, ícones, SVG importado) e a borda que
 * engorda o desenho para ele não ficar solto entre os fios.
 */
import qrcode from "qrcode-generator";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import type { Font } from "three/examples/jsm/loaders/FontLoader.js";
import { cleanRing, loadFont } from "./font-file";
import { Refusal } from "./refusal";
import { figureCarved, figureLabel, figureSilhouette } from "./figures";
import { ICONS } from "./icons";
import {
  boundsOf,
  fitWidth,
  mapPoints,
  normalize,
  offset,
  rect,
  shape,
  subtract,
  transform,
  union,
  type Bounds,
  type Poly,
  type Ring,
  type ShapeKind,
} from "./geometry";

interface BaseObject {
  id: string;
  /** Centro do objeto, em mm, com (0, 0) no centro da mesa. */
  x: number;
  y: number;
  /** Graus, sentido anti-horário. */
  rotation: number;
  /** Texto: altura da letra maiúscula. Demais: largura do objeto. Sempre em mm. */
  size: number;
}

/** Tamanhos de mesa oferecidos, em mm de lado. */
export const BED_SIZES = [180, 256] as const;
export const DEFAULT_BED = 180;

export interface TextObject extends BaseObject {
  kind: "text";
  text: string;
  fontUrl: string;
  fontName: string;
  /**
   * Raio do arco, em mm. Positivo curva para cima (texto no alto de um círculo), negativo para
   * baixo (no pé dele). Ausente ou 0: reto. O (x, y) do objeto é o ponto do arco no meio do texto.
   */
  arc?: number;
}

export interface ShapeObject extends BaseObject {
  kind: "shape";
  shape: ShapeKind;
}

export interface IconObject extends BaseObject {
  kind: "icon";
  icon: string;
}

/** Figura do estúdio (figures.ts). Nos modelos de colorir sai em linhas; nos outros, cheia e com as linhas vazadas. */
export interface FigureObject extends BaseObject {
  kind: "figure";
  figure: string;
}

/** Desenho vetorial enviado pelo usuário, já convertido para polígonos de largura 1. */
export interface SvgObject extends BaseObject {
  kind: "svg";
  name: string;
  polys: Poly[];
}

/** QR code: cada quadradinho escuro vira área preenchida. */
export interface QrObject extends BaseObject {
  kind: "qr";
  text: string;
  polys: Poly[];
}

/** Uma cor da imagem importada. */
export interface ImageLayer {
  /** Cor própria da camada. `null` = segue a cor do desenho escolhida na bancada. */
  hex: string | null;
  polys: Poly[];
}

/**
 * Foto ou desenho em PNG/JPG, separado em áreas de cor chapada na tela de importação. `polys` é
 * a silhueta inteira (serve de contorno e de área de clique); `layers`, cada cor.
 */
export interface ImageObject extends BaseObject {
  kind: "image";
  name: string;
  polys: Poly[];
  /** Ausente em imagem importada antes de existir separação por cor: vale a silhueta numa cor só. */
  layers?: ImageLayer[];
}

/** Área fechada do desenho preenchida com o balde. */
export interface FillObject extends BaseObject {
  kind: "fill";
  polys: Poly[];
}

export type DesignObject = TextObject | ShapeObject | IconObject | FigureObject | SvgObject | QrObject | ImageObject | FillObject;

export const FORMAT_KINDS: ShapeKind[] = ["heart", "circle", "diamond", "square", "hexagon"];

export interface Design {
  /** Lado da mesa de impressão, em mm. Ausente em desenho antigo: vale DEFAULT_BED. */
  bed?: number;
  format: { kind: ShapeKind; /** Largura externa da moldura, em mm. */ size: number };
  objects: DesignObject[];
  border: { enabled: boolean; /** Quanto a borda passa do desenho, em mm. */ width: number };
  /** O desenho já está no lugar e no tamanho que tem na peça (hand.ts). */
  hand?: Hand;
}

/** A área da peça em que o desenho foi ajustado. */
export interface Hand {
  w: number;
  h: number;
  x: number;
  y: number;
  /** Até quantas vezes o desenho pode crescer para encher a área. */
  cap: number;
  /** A folga que o modelo deu para o canto caber. */
  tight: number;
  /** Como voltar às medidas de origem: vezes, mais o deslocamento, e quanto girou. */
  from: [k: number, x: number, y: number, spin: number];
}

export const newId = () => Math.random().toString(36).slice(2, 10);

// ---- Contornos de cada objeto ----

const fonts = new Map<string, Font>();
/** Sobe a cada fonte que termina de chegar. Quem guarda resultado calculado usa para saber se envelheceu. */
let fontVersion = 0;
export const currentFontVersion = () => fontVersion;
// O desenho nunca é alterado no lugar (cada mudança cria outro objeto), então o próprio objeto
// serve de chave para não refazer a mesma conta nas várias telas que a pedem.
let regionCache = new WeakMap<Design, Poly[]>();
let colorCache = new WeakMap<Design, { hex: string; region: Poly[] }[]>();
const pendingFonts = new Map<string, Promise<void>>();

/** Baixa a fonte se ainda não estiver na memória. Os contornos de texto dependem dela. */
export function ensureFont(url: string): Promise<void> {
  if (fonts.has(url)) return Promise.resolve();
  let pending = pendingFonts.get(url);
  if (!pending) {
    pending = loadFont(url)
      .then((font) => {
        fonts.set(url, font);
        // Texto que antes não tinha contorno passa a ter: o que foi calculado sem ele não vale mais.
        regionCache = new WeakMap();
        colorCache = new WeakMap();
        fontVersion++;
      })
      .finally(() => pendingFonts.delete(url));
    pendingFonts.set(url, pending);
  }
  return pending;
}

export const fontReady = (url: string) => fonts.has(url);

/** Barra o arquivo enquanto falta a fonte de algum texto: a peça sairia sem ele, e sem aviso. */
export function requireFonts(design: Design) {
  if (design.objects.every((object) => object.kind !== "text" || fontReady(object.fontUrl))) return;
  throw new Refusal("A letra do texto não carregou. Espere um instante e baixe de novo, ou escolha outra letra.");
}

const textCache = new Map<string, Poly[]>();

/** Os contornos de cada caractere, na posição que têm na linha e com a maiúscula medindo 1. */
function glyphPolys(font: Font, text: string): Poly[][] {
  const data = font.data as unknown as { resolution: number; ascender: number; glyphs: Record<string, { ha: number }> };
  const size = data.resolution / data.ascender;
  const scale = size / data.resolution;
  let x = 0;
  return [...text].map((char) => {
    // Caractere que a fonte não tem sairia como "?"; melhor não sair.
    const glyph = data.glyphs[char];
    if (!glyph) return [];
    const at = x;
    x += glyph.ha * scale;
    const polys: Poly[] = [];
    if (char === " ") return polys;
    for (const drawn of font.generateShapes(char, size)) {
      const { shape: outer, holes } = drawn.extractPoints(8);
      const ring = cleanRing(outer);
      if (ring.length < 3) continue;
      const place = (points: { x: number; y: number }[]) => points.map((point) => [point.x + at, point.y] as [number, number]);
      polys.push(
        normalize(
          place(ring),
          holes
            .map((hole) => cleanRing(hole))
            .filter((hole) => hole.length >= 3)
            .map(place),
        ),
      );
    }
    return polys;
  });
}

/**
 * Cada letra de um texto reto em separado, na mesa, em mm: letra e contorno. `spacing` afasta
 * uma da outra. Espaços não entram.
 */
export function letterOutlines(object: TextObject, spacing = 0): { char: string; polys: Poly[] }[] {
  const font = fonts.get(object.fontUrl);
  if (!font) return [];
  const glyphs = glyphPolys(font, object.text).map((polys, i) => mapPoints(polys, ([x, y]) => [x + (i * spacing) / object.size, y]));
  const bounds = boundsOf(glyphs.flat());
  if (!bounds) return [];
  const [cx, cy] = [(bounds.minX + bounds.maxX) / 2, (bounds.minY + bounds.maxY) / 2];
  const chars = [...object.text];
  return glyphs
    .map((polys, i) => ({
      char: chars[i],
      polys: transform(union(mapPoints(polys, ([x, y]) => [x - cx, y - cy])), object.size, object.rotation, object.x, object.y),
    }))
    .filter((letter) => letter.polys.length > 0);
}

/** Contornos do texto com a letra maiúscula medindo 1 e o bloco centrado em (0, 0). */
function textOutline(text: string, fontUrl: string): Poly[] {
  const font = fonts.get(fontUrl);
  if (!font || text.trim() === "") return [];
  const key = `${fontUrl}\n${text}`;
  const cached = textCache.get(key);
  if (cached) return cached;

  const polys = glyphPolys(font, text).flat();
  const bounds = boundsOf(polys);
  if (!bounds) return [];
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;
  const centered = union(polys).map((poly) => ({
    outer: poly.outer.map(([x, y]) => [x - cx, y - cy] as [number, number]),
    holes: poly.holes.map((hole) => hole.map(([x, y]) => [x - cx, y - cy] as [number, number])),
  }));
  textCache.set(key, centered);
  return centered;
}

const arcCache = new Map<string, Poly[]>();

/** Dobra o texto em arco. `radius` na escala do texto de altura 1. */
function bend(key: string, polys: Poly[], radius: number): Poly[] {
  const cached = arcCache.get(key);
  if (cached) return cached;
  // Reta comprida precisa de pontos no meio para virar curva.
  const divide = (ring: Ring): Ring =>
    ring.flatMap(([x, y], i) => {
      const [nx, ny] = ring[(i + 1) % ring.length];
      const steps = Math.max(1, Math.ceil(Math.abs(nx - x) / 0.12));
      return Array.from({ length: steps }, (_, k) => [x + ((nx - x) * k) / steps, y + ((ny - y) * k) / steps] as [number, number]);
    });
  const curve = (ring: Ring): Ring =>
    divide(ring).map(([x, y]) => {
      const angle = x / radius;
      return [(radius + y) * Math.sin(angle), (radius + y) * Math.cos(angle) - radius];
    });
  const bent = union(polys.map((poly) => normalize(curve(poly.outer), poly.holes.map(curve))));
  if (arcCache.size > 200) arcCache.clear();
  arcCache.set(key, bent);
  return bent;
}

/**
 * Converte SVG em polígonos de largura 1. Só o que tem preenchimento entra: traço sem
 * preenchimento não tem área. Lança erro se não sobrar nada.
 */
export function svgToPolys(svgText: string): Poly[] {
  const data = new SVGLoader().parse(svgText);
  const polys: Poly[] = [];
  for (const path of data.paths) {
    const style = (path.userData as { style?: { fill?: string } } | undefined)?.style;
    if (style?.fill === "none") continue;
    for (const item of SVGLoader.createShapes(path)) {
      const { shape: outer, holes } = item.extractPoints(12);
      // O y do SVG cresce para baixo; o do estúdio, para cima.
      const flip = (points: { x: number; y: number }[]): Ring => points.map((point) => [point.x, -point.y]);
      const ring = flip(cleanRing(outer));
      if (ring.length < 3) continue;
      polys.push(
        normalize(
          ring,
          holes.map((hole) => flip(cleanRing(hole))).filter((hole) => hole.length >= 3),
        ),
      );
    }
  }
  if (polys.length === 0) {
    throw new Error("Não achei nenhuma forma preenchida nesse SVG. Desenho feito só de traço não serve.");
  }
  return fitWidth(union(polys), 1);
}

/** O código em faixas: uma por sequência de quadradinhos escuros de cada linha. A linha 0 fica no topo. */
export function qrRuns(text: string): { count: number; runs: { row: number; from: number; to: number }[] } {
  // Tipo 0 = o menor tamanho que couber; nível M aguenta uns 15% de dano na leitura.
  const code = qrcode(0, "M");
  code.addData(text);
  code.make();
  const count = code.getModuleCount();
  const runs = [];
  for (let row = 0; row < count; row++) {
    let start = -1;
    for (let col = 0; col <= count; col++) {
      const dark = col < count && code.isDark(row, col);
      if (dark && start < 0) start = col;
      if (!dark && start >= 0) {
        runs.push({ row, from: start, to: col });
        start = -1;
      }
    }
  }
  return { count, runs };
}

/**
 * Polígonos do QR code do texto dado, com largura 1. Quadradinhos vizinhos são fundidos, então
 * o resultado são poucas ilhas, não centenas de quadrados soltos.
 */
export function qrToPolys(text: string): Poly[] {
  const { count, runs } = qrRuns(text);
  const cells = runs.map(({ row, from, to }) => rect(from, count - row - 1, to, count - row));
  // Quadradinhos em diagonal se tocam só pela ponta, e ponta com ponta não é sólido nem vazio:
  // a malha sai com defeito ali. Engordar um fio de cada lado transforma o toque numa ponte
  // mínima e separa os vazios que se tocavam do mesmo jeito.
  return fitWidth(offset(cells, 0.04, true), 1);
}

const iconCache = new Map<string, Poly[]>();

export function iconOutline(key: string): Poly[] {
  let polys = iconCache.get(key);
  if (!polys) {
    const icon = ICONS.find((item) => item.key === key);
    polys = icon ? svgToPolys(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${icon.svg}</svg>`) : [];
    iconCache.set(key, polys);
  }
  return polys;
}

/** Contorno do objeto no tamanho 1, antes de escalar, girar e posicionar. */
export function localOutline(object: DesignObject): Poly[] {
  switch (object.kind) {
    case "text": {
      const straight = textOutline(object.text, object.fontUrl);
      if (!object.arc || !straight.length) return straight;
      const radius = object.arc / object.size;
      return bend(`${object.fontUrl}\n${object.text}\n${radius.toFixed(4)}`, straight, radius);
    }
    case "shape":
      return shape(object.shape);
    case "icon":
      return iconOutline(object.icon);
    case "figure":
      return figureCarved(object.figure);
    case "svg":
    case "qr":
    case "image":
    case "fill":
      return object.polys;
  }
}

/** Contorno do objeto na mesa, em mm. Texto cuja fonte ainda não chegou devolve vazio. */
export function objectOutline(object: DesignObject): Poly[] {
  return transform(localOutline(object), object.size, object.rotation, object.x, object.y);
}

/** O mesmo contorno, mas com a figura cheia, sem as linhas vazadas: é a área que se pinta. */
export function solidOutline(object: DesignObject): Poly[] {
  return object.kind === "figure" ? transform(figureSilhouette(object.figure), object.size, object.rotation, object.x, object.y) : objectOutline(object);
}

/** Caixa do objeto antes de girar, já no tamanho final: é a moldura de seleção do editor. */
export function localBounds(object: DesignObject): Bounds | null {
  const bounds = boundsOf(localOutline(object));
  if (!bounds) return null;
  return {
    minX: bounds.minX * object.size,
    minY: bounds.minY * object.size,
    maxX: bounds.maxX * object.size,
    maxY: bounds.maxY * object.size,
  };
}

/** Contorno externo do formato, em mm, centrado na mesa. */
export function formatOutline(design: Design): Poly[] {
  return transform(shape(design.format.kind), design.format.size, 0, 0, 0);
}

/** Todos os objetos fundidos numa região só. */
export function designRegion(design: Design): Poly[] {
  let region = regionCache.get(design);
  if (!region) {
    region = union(design.objects.flatMap(objectOutline));
    regionCache.set(design, region);
  }
  return region;
}

/** Todos os objetos fundidos numa região só, com as figuras cheias. */
export const solidRegion = (design: Design): Poly[] => (design.objects.some((object) => object.kind === "figure") ? union(design.objects.flatMap(solidOutline)) : designRegion(design));

/**
 * Áreas do desenho que têm cor própria (as camadas das imagens importadas), em mm, uma entrada
 * por cor. Objeto de cima esconde o que está embaixo, então nenhuma área se sobrepõe a outra.
 */
export function designColors(design: Design): { hex: string; region: Poly[] }[] {
  const cached = colorCache.get(design);
  if (cached) return cached;
  const byColor = new Map<string, Poly[]>();
  let covered: Poly[] = [];
  for (const object of [...design.objects].reverse()) {
    if (object.kind === "image") {
      for (const layer of object.layers ?? []) {
        if (!layer.hex) continue;
        const placed = transform(layer.polys, object.size, object.rotation, object.x, object.y);
        const visible = covered.length ? subtract(placed, covered) : union(placed);
        if (visible.length) byColor.set(layer.hex, [...(byColor.get(layer.hex) ?? []), ...visible]);
      }
    }
    covered = union([...covered, ...objectOutline(object)]);
  }
  const result = [...byColor].map(([hex, region]) => ({ hex, region: union(region) }));
  colorCache.set(design, result);
  return result;
}

/** O mesmo desenho com outro nome: troca o conteúdo do primeiro texto. */
export function renameFirstText(design: Design, name: string): Design {
  const index = design.objects.findIndex((object) => object.kind === "text");
  if (index < 0) return design;
  return { ...design, objects: design.objects.map((object, i) => (i === index && object.kind === "text" ? { ...object, text: name } : object)) };
}

export function describeObject(object: DesignObject): string {
  switch (object.kind) {
    case "text":
      return object.text || "Texto";
    case "shape":
      return "Forma";
    case "icon":
      return ICONS.find((icon) => icon.key === object.icon)?.label ?? "Ícone";
    case "figure":
      return figureLabel(object.figure);
    case "svg":
    case "image":
      return object.name;
    case "qr":
      return "QR code";
    case "fill":
      return "Preenchimento";
  }
}

// ---- Modelos prontos e o que fica guardado no navegador ----

/**
 * Arranjo pronto de objetos. As medidas saem proporcionais ao tamanho de referência da peça em
 * uso, então o mesmo arranjo serve num chaveiro de 60 mm e numa moldura de 150 mm.
 */
export interface DesignPreset {
  key: string;
  label: string;
  /** Cores e ajustes que vêm com o arranjo. */
  style?: Record<string, number | boolean | string>;
  objects: (context: { font: { url: string; name: string }; text: string; s: number }) => DesignObject[];
}

const at = (x: number, y: number, size: number, rotation = 0) => ({ id: newId(), x, y, size, rotation });

export const PRESETS: DesignPreset[] = [
  {
    key: "name",
    label: "Só o nome",
    objects: ({ font, text, s }) => [{ kind: "text", text, fontUrl: font.url, fontName: font.name, ...at(0, 0, s * 0.17) }],
  },
  {
    key: "name-hearts",
    label: "Nome com corações",
    objects: ({ font, text, s }) => [
      { kind: "text", text, fontUrl: font.url, fontName: font.name, ...at(0, s * 0.02, s * 0.16) },
      { kind: "icon", icon: "heart", ...at(-s * 0.22, s * 0.2, s * 0.09, 15) },
      { kind: "icon", icon: "heart", ...at(s * 0.23, s * 0.19, s * 0.07, -12) },
      { kind: "icon", icon: "heart", ...at(0, -s * 0.17, s * 0.08) },
    ],
  },
  {
    key: "star-name",
    label: "Estrela e nome",
    objects: ({ font, text, s }) => [
      { kind: "icon", icon: "star", ...at(0, s * 0.15, s * 0.2) },
      { kind: "text", text, fontUrl: font.url, fontName: font.name, ...at(0, -s * 0.13, s * 0.14) },
    ],
  },
  {
    key: "two-lines",
    label: "Duas linhas",
    objects: ({ font, text, s }) => [
      { kind: "text", text: "Sr. & Sra.", fontUrl: font.url, fontName: font.name, ...at(0, s * 0.11, s * 0.11) },
      { kind: "text", text, fontUrl: font.url, fontName: font.name, ...at(0, -s * 0.1, s * 0.15) },
    ],
  },
  {
    key: "paw-name",
    label: "Patinha e nome",
    objects: ({ font, text, s }) => [
      { kind: "icon", icon: "paw", ...at(-s * 0.24, 0, s * 0.16, 12) },
      { kind: "text", text, fontUrl: font.url, fontName: font.name, ...at(s * 0.1, 0, s * 0.13) },
    ],
  },
];

export interface SavedDesign {
  /** Cores e estampa com que foi salvo. Ausente em desenho antigo. */
  style?: Record<string, string | number | boolean>;
  id: string;
  name: string;
  design: Design;
}

const SAVED_KEY = "vortex-studio:designs";

export function loadSavedDesigns(): SavedDesign[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(SAVED_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function storeSavedDesigns(designs: SavedDesign[]): void {
  localStorage.setItem(SAVED_KEY, JSON.stringify(designs));
}
