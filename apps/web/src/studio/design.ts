/**
 * O desenho que o editor produz e a bancada transforma em peça: um formato (o contorno da
 * moldura), os objetos soltos por cima (texto, formas, ícones, SVG importado) e a borda que
 * engorda o desenho para ele não ficar solto entre os fios.
 */
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import type { Font } from "three/examples/jsm/loaders/FontLoader.js";
import { cleanRing, loadFont } from "../components/personalizer/engine";
import { ICONS } from "./icons";
import {
  boundsOf,
  fitWidth,
  normalize,
  shape,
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

export interface TextObject extends BaseObject {
  kind: "text";
  text: string;
  fontUrl: string;
  fontName: string;
}

export interface ShapeObject extends BaseObject {
  kind: "shape";
  shape: ShapeKind;
}

export interface IconObject extends BaseObject {
  kind: "icon";
  icon: string;
}

/** Desenho vetorial enviado pelo usuário, já convertido para polígonos de largura 1. */
export interface SvgObject extends BaseObject {
  kind: "svg";
  name: string;
  polys: Poly[];
}

export type DesignObject = TextObject | ShapeObject | IconObject | SvgObject;

export const FORMAT_KINDS: ShapeKind[] = ["heart", "circle", "diamond", "square", "hexagon"];

export interface Design {
  format: { kind: ShapeKind; /** Largura externa da moldura, em mm. */ size: number };
  objects: DesignObject[];
  border: { enabled: boolean; /** Quanto a borda passa do desenho, em mm. */ width: number };
}

export const newId = () => Math.random().toString(36).slice(2, 10);

// ---- Contornos de cada objeto ----

const fonts = new Map<string, Font>();
const pendingFonts = new Map<string, Promise<void>>();

/** Baixa a fonte se ainda não estiver na memória. Os contornos de texto dependem dela. */
export function ensureFont(url: string): Promise<void> {
  if (fonts.has(url)) return Promise.resolve();
  let pending = pendingFonts.get(url);
  if (!pending) {
    pending = loadFont(url)
      .then((font) => {
        fonts.set(url, font);
      })
      .finally(() => pendingFonts.delete(url));
    pendingFonts.set(url, pending);
  }
  return pending;
}

export const fontReady = (url: string) => fonts.has(url);

const textCache = new Map<string, Poly[]>();

/** Contornos do texto com a letra maiúscula medindo 1 e o bloco centrado em (0, 0). */
function textOutline(text: string, fontUrl: string): Poly[] {
  const font = fonts.get(fontUrl);
  if (!font || text.trim() === "") return [];
  const key = `${fontUrl}\n${text}`;
  const cached = textCache.get(key);
  if (cached) return cached;

  const data = font.data as unknown as { resolution: number; ascender: number; glyphs: Record<string, unknown> };
  // Caractere que a fonte não tem sairia como "?"; melhor não sair.
  const drawable = [...text].filter((char) => char === " " || char in data.glyphs).join("");
  const polys: Poly[] = [];
  for (const glyph of font.generateShapes(drawable, data.resolution / data.ascender)) {
    const { shape: outer, holes } = glyph.extractPoints(8);
    const ring = cleanRing(outer);
    if (ring.length < 3) continue;
    polys.push(
      normalize(
        ring.map((point) => [point.x, point.y]),
        holes
          .map((hole) => cleanRing(hole))
          .filter((hole) => hole.length >= 3)
          .map((hole) => hole.map((point) => [point.x, point.y] as [number, number])),
      ),
    );
  }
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

const iconCache = new Map<string, Poly[]>();

function iconOutline(key: string): Poly[] {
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
    case "text":
      return textOutline(object.text, object.fontUrl);
    case "shape":
      return shape(object.shape);
    case "icon":
      return iconOutline(object.icon);
    case "svg":
      return object.polys;
  }
}

/** Contorno do objeto na mesa, em mm. Texto cuja fonte ainda não chegou devolve vazio. */
export function objectOutline(object: DesignObject): Poly[] {
  return transform(localOutline(object), object.size, object.rotation, object.x, object.y);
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
  return union(design.objects.flatMap(objectOutline));
}

export function describeObject(object: DesignObject): string {
  switch (object.kind) {
    case "text":
      return object.text || "Texto";
    case "shape":
      return "Forma";
    case "icon":
      return ICONS.find((icon) => icon.key === object.icon)?.label ?? "Ícone";
    case "svg":
      return object.name;
  }
}

// ---- Modelos prontos e o que fica guardado no navegador ----

export interface DesignPreset {
  key: string;
  label: string;
  build: (font: { url: string; name: string }) => Design;
}

const nameOn = (kind: ShapeKind, size: number, textSize: number, y = 0): DesignPreset["build"] => (font) => ({
  format: { kind, size },
  objects: [
    { id: newId(), kind: "text", text: "Maria", fontUrl: font.url, fontName: font.name, x: 0, y, rotation: 0, size: textSize },
  ],
  border: { enabled: true, width: 1.6 },
});

export const PRESETS: DesignPreset[] = [
  { key: "heart-name", label: "Coração com nome", build: nameOn("heart", 150, 26, 6) },
  { key: "circle-name", label: "Círculo com nome", build: nameOn("circle", 140, 26) },
  { key: "diamond-name", label: "Losango com nome", build: nameOn("diamond", 130, 20) },
  {
    key: "heart-hearts",
    label: "Nome com corações",
    build: (font) => ({
      format: { kind: "heart", size: 150 },
      objects: [
        { id: newId(), kind: "text", text: "Maria", fontUrl: font.url, fontName: font.name, x: 0, y: 4, rotation: 0, size: 24 },
        { id: newId(), kind: "icon", icon: "heart", x: -34, y: 32, rotation: 15, size: 14 },
        { id: newId(), kind: "icon", icon: "heart", x: 36, y: 30, rotation: -12, size: 11 },
        { id: newId(), kind: "icon", icon: "heart", x: 2, y: -28, rotation: 0, size: 12 },
      ],
      border: { enabled: true, width: 1.6 },
    }),
  },
  {
    key: "square-star",
    label: "Quadro com estrela",
    build: (font) => ({
      format: { kind: "square", size: 130 },
      objects: [
        { id: newId(), kind: "icon", icon: "star", x: 0, y: 22, rotation: 0, size: 34 },
        { id: newId(), kind: "text", text: "Davi", fontUrl: font.url, fontName: font.name, x: 0, y: -22, rotation: 0, size: 22 },
      ],
      border: { enabled: true, width: 1.6 },
    }),
  },
];

export interface SavedDesign {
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
