/**
 * A receita de um arquivo: o desenho e os ajustes, comprimidos para viajar e conferidos campo a campo
 * na chegada. O que chega por link, ou no servidor, veio de fora.
 */
import type { Crest } from "./crests";
import { FORMAT_KINDS, newId, type Design, type DesignObject, type ImageLayer } from "./design";
import type { Poly, Point } from "./geometry";
import { SHAPE_LABELS } from "./geometry";
import { NUMBER_FONT, type Params, type StudioModel } from "./model-kit";

/** Desenho descomprimido maior que isto não é de uso normal. */
const MAX_BYTES = 12_000_000;

export async function squeeze(value: unknown): Promise<string> {
  // Três casas bastam: é um milésimo de milímetro.
  const text = JSON.stringify(value, (_, item: unknown) => (typeof item === "number" ? Math.round(item * 1000) / 1000 : item));
  const bytes = new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());
  let raw = "";
  for (let i = 0; i < bytes.length; i += 0x8000) raw += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(raw).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function expand(data: string): Promise<unknown> {
  const raw = atob(data.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = Uint8Array.from(raw, (char) => char.charCodeAt(0));
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_BYTES) throw new Error("desenho grande demais");
    parts.push(value);
  }
  return JSON.parse(await new Blob(parts as BlobPart[]).text());
}

// ---- Conferência do que chega ----

type Loose = Record<string, unknown>;
const isObject = (value: unknown): value is Loose => typeof value === "object" && value !== null && !Array.isArray(value);
const number = (value: unknown, low: number, high: number, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : fallback);
const words = (value: unknown, limit: number) => (typeof value === "string" ? value.slice(0, limit) : "");

function polysOf(value: unknown): Poly[] {
  if (!Array.isArray(value)) return [];
  const ring = (points: unknown): Point[] => (Array.isArray(points) ? points.flatMap((point) => (Array.isArray(point) && Number.isFinite(point[0]) && Number.isFinite(point[1]) ? [[point[0], point[1]] as Point] : [])) : []);
  return value.flatMap((poly) => {
    if (!isObject(poly)) return [];
    const outer = ring(poly.outer);
    return outer.length < 3 ? [] : [{ outer, holes: Array.isArray(poly.holes) ? poly.holes.map(ring).filter((hole) => hole.length > 2) : [] }];
  });
}

const layersOf = (value: unknown): ImageLayer[] | undefined =>
  Array.isArray(value)
    ? value.flatMap((layer) => (isObject(layer) ? [{ hex: typeof layer.hex === "string" && /^#[0-9a-f]{6}$/i.test(layer.hex) ? layer.hex : null, polys: polysOf(layer.polys) }] : []))
    : undefined;

/** Um escudo que a pessoa enviou e que foi junto com a receita. */
export const crestOf = (value: unknown): Crest | null => (isObject(value) ? { name: words(value.name, 120), polys: polysOf(value.polys), layers: layersOf(value.layers) ?? [] } : null);

function objectOf(value: unknown, fontUrls: Set<string>): DesignObject[] {
  if (!isObject(value)) return [];
  const base = { id: newId(), x: number(value.x, -500, 500, 0), y: number(value.y, -500, 500, 0), rotation: number(value.rotation, -3600, 3600, 0), size: number(value.size, 0.5, 600, 20) };
  switch (value.kind) {
    case "text": {
      // Fonte só do próprio site ou do cadastro: um link não pode mandar o navegador buscar arquivo em outro lugar.
      const url = words(value.fontUrl, 400);
      const known = /^\/fonts\/[\w./-]+$/.test(url) || fontUrls.has(url);
      return [{ ...base, kind: "text", text: words(value.text, 200), fontUrl: known ? url : NUMBER_FONT.url, fontName: known ? words(value.fontName, 80) : NUMBER_FONT.name, ...(typeof value.arc === "number" ? { arc: number(value.arc, -500, 500, 0) } : {}) }];
    }
    case "shape":
      return typeof value.shape === "string" && value.shape in SHAPE_LABELS ? [{ ...base, kind: "shape", shape: value.shape as keyof typeof SHAPE_LABELS }] : [];
    case "icon":
      return [{ ...base, kind: "icon", icon: words(value.icon, 60) }];
    case "figure":
      return [{ ...base, kind: "figure", figure: words(value.figure, 60) }];
    case "svg":
      return [{ ...base, kind: "svg", name: words(value.name, 120), polys: polysOf(value.polys) }];
    case "fill":
      return [{ ...base, kind: "fill", polys: polysOf(value.polys) }];
    case "qr":
      return [{ ...base, kind: "qr", text: words(value.text, 600), polys: polysOf(value.polys) }];
    case "image": {
      const layers = layersOf(value.layers);
      return [{ ...base, kind: "image", name: words(value.name, 120), polys: polysOf(value.polys), ...(layers ? { layers } : {}) }];
    }
    default:
      return [];
  }
}

function designOf(value: unknown, fontUrls: Set<string>): Design | null {
  if (!isObject(value) || !isObject(value.format) || !Array.isArray(value.objects)) return null;
  const kind = String(value.format.kind);
  const border = isObject(value.border) ? value.border : {};
  const hand = isObject(value.hand) ? value.hand : null;
  const from = hand && Array.isArray(hand.from) ? hand.from : null;
  return {
    ...(value.bed === 256 ? { bed: 256 } : {}),
    format: { kind: (kind in SHAPE_LABELS ? kind : FORMAT_KINDS[0]) as Design["format"]["kind"], size: number(value.format.size, 5, 400, 80) },
    objects: value.objects.slice(0, 200).flatMap((item) => objectOf(item, fontUrls)),
    border: { enabled: border.enabled === true, width: number(border.width, 0, 20, 1.6) },
    ...(hand && from
      ? { hand: { w: number(hand.w, 0.5, 2000, 80), h: number(hand.h, 0.5, 2000, 20), x: number(hand.x, -1000, 1000, 0), y: number(hand.y, -1000, 1000, 0), cap: number(hand.cap, 0, 1000, 1), tight: number(hand.tight, 0.05, 20, 1), from: [number(from[0], 0.001, 1000, 1), number(from[1], -5000, 5000, 0), number(from[2], -5000, 5000, 0), number(from[3], -360, 360, 0)] } }
      : {}),
  };
}

/** Só ajustes que o modelo tem, do mesmo tipo que ele usa e dentro do que a bancada oferece. */
function paramsOf(value: unknown, { defaults, groups }: StudioModel): Params {
  const fields = groups.flatMap((group) => group.fields);
  const out: Params = { ...defaults };
  if (!isObject(value)) return out;
  for (const key of Object.keys(defaults)) {
    const next = value[key];
    if (typeof next !== typeof defaults[key]) continue;
    if (typeof next === "number" && !Number.isFinite(next)) continue;
    if (key.startsWith("color") && !/^#[0-9a-f]{6}$/i.test(String(next))) continue;
    if (key === "photo") {
      const [width, height, data] = String(next).split("|");
      if (next !== "" && !(Number(width) > 0 && Number(height) > 0 && Number(width) * Number(height) <= 1_000_000 && /^[A-Za-z0-9+/]+=*$/.test(data ?? "") && Math.floor((data.replace(/=+$/, "").length * 3) / 4) === Number(width) * Number(height))) continue;
    }
    const field = fields.find((item) => item.key === key);
    if (field?.kind === "mm" && (Number(next) < field.range[0] || Number(next) > field.range[1])) continue;
    if (field && (field.kind === "choice" || field.kind === "skin") && !field.options.some((option) => option.key === next)) continue;
    if (field?.kind === "picks") {
      const items = String(next).split(",").map((item) => item.trim().slice(0, 40)).filter((item) => item && (field.own !== undefined || field.options.some((option) => option.key === item)));
      out[key] = [...new Set(items)].slice(0, field.most).join(",");
      continue;
    }
    if (field?.kind === "text") {
      out[key] = String(next).slice(0, field.most);
      continue;
    }
    out[key] = next as Params[string];
  }
  return out;
}

export interface SharedProject {
  design: Design;
  params: Params;
  /** Lista de nomes. Só vem dos downloads da própria pessoa. */
  names?: string;
}

export function projectOf(value: unknown, model: StudioModel, fontUrls: string[]): SharedProject | null {
  if (!isObject(value)) return null;
  const design = designOf(value.design, new Set(fontUrls));
  return design && { design, params: paramsOf(value.params, model), ...(value.names ? { names: words(value.names, 20_000) } : {}) };
}
