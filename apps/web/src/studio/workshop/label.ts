/** Etiqueta de rolo: um desenho só, que vira prévia, folha em PDF e placa em 3D. */
import { boundsOf, intersect, offset, rect, subtract, toSvgPath, transform, unite, type Poly } from "../geometry";
import { qrRuns, qrToPolys } from "../design";
import { rr, sheet } from "../bits";
import { circle } from "../model-kit";
import type { PrintItem } from "../mesh";
import { inkOf, n, pdfOf } from "../pdf";
import { has, hexOr, inkOn, record, whole, words, writeLine } from "./kit";

export interface Label {
  id: string;
  material: string;
  color: string;
  hex: string;
  brand: string;
  /** Bico e mesa, como a pessoa escreve: "220", "230-250". */
  nozzle: string;
  bed: string;
  /** Peso do carretel vazio, em g. Vai no QR code. 0 = não sabe. */
  spool: number;
}

export const LABEL_SIZES = { small: ["Pequena", 70, 36], card: ["Cartão", 86, 46], big: ["Grande", 110, 58] } as const;
export type LabelSize = keyof typeof LABEL_SIZES;
/** O que o QR code abre. */
export type LabelCode = "rest" | "none";

/** Temperatura de partida de cada material, do perfil genérico do Bambu Studio para a A1. A da caixa do rolo vale mais. */
export const MATERIAL_HEAT: Record<string, [nozzle: string, bed: string]> = {
  PLA: ["220", "65"],
  PETG: ["255", "80"],
  ABS: ["270", "100"],
  ASA: ["260", "100"],
  TPU: ["240", "45"],
};

export const blankLabel = (id: string): Label => ({ id, material: "PLA", color: "Roxo", hex: "#7C5CFF", brand: "", nozzle: "220", bed: "65", spool: 0 });

/** O endereço que o QR code abre: "Quanto resta no rolo" já com este rolo. Curto, para o código sair com poucos quadradinhos. */
export function restLink(origin: string, { material, color, spool }: Label): string {
  const query = new URLSearchParams({ m: material, ...(color ? { c: color } : {}), ...(spool ? { v: String(spool) } : {}) });
  return `${origin}/rolo?${query}`;
}

export interface LabelArt {
  /** O que sai na cor do texto. */
  ink: Poly[];
  /** Os quadradinhos escuros do código. */
  code: Poly[];
  /** Faixa com a cor do rolo. */
  strip: Poly[];
  outline: Poly[];
  /** Lado do quadradinho do código, em mm. */
  dot: number;
}

/** O desenho com o canto de baixo à esquerda em (0, 0). */
export function labelArt(label: Label, [width, height]: readonly [number, number], link: string | null): LabelArt {
  const pad = height * 0.115;
  const strip = height * 0.14;
  const left = strip + pad;
  // Abaixo de 27 mm os quadradinhos ficam menores que o bico consegue fazer.
  const side = Math.min(height - pad * 1.4, Math.max(27, height * 0.62));
  const right = link ? width - pad - side - height * 0.09 : width - pad;
  const room = right - left;
  const heat = [label.nozzle && ["BICO", label.nozzle], label.bed && ["MESA", label.bed]].filter(Boolean) as [string, string][];
  // De cima para baixo: altura da letra e o espaço antes dela.
  const lines: [text: string, cap: number, gap: number][] = [
    [label.material, 0.2, 0],
    [label.color, 0.095, 0.08],
    [label.brand, 0.06, 0.062],
  ];
  const shown = lines.filter(([text]) => text);
  // Sem temperatura embaixo, o texto cresce e fica no meio da altura.
  const grow = heat.length ? 1 : 1.45;
  const tall = shown.reduce((sum, [, cap, gap], i) => sum + (cap + (i ? gap : 0)) * height * grow, 0);
  let y = heat.length ? height - pad : (height + tall) / 2;
  const ink: Poly[] = [];
  shown.forEach(([text, cap, gap], i) => {
    y -= (cap + (i ? gap : 0)) * height * grow;
    ink.push(...writeLine(text, left, y, cap * height * grow, room));
  });
  if (heat.length) {
    const [cap, small, gap] = [height * 0.1, height * 0.052, height * 0.1];
    const blocks = heat.map(([name, value]) => [...writeLine(`${value}°`, 0, 0, cap), ...writeLine(name, 0, cap + height * 0.045, small)]);
    const wide = blocks.map((block) => boundsOf(block)!.maxX);
    const scale = Math.min(1, room / (wide.reduce((sum, value) => sum + value, 0) + gap * (blocks.length - 1)));
    let x = left;
    blocks.forEach((block, i) => {
      ink.push(...transform(block, scale, 0, x, pad));
      x += (wide[i] + gap) * scale;
    });
  }
  let dot = 0;
  const code: Poly[] = [];
  if (link) {
    code.push(...transform(qrToPolys(link), side, 0, width - pad - side / 2, height / 2));
    dot = side / qrRuns(link).count;
  }
  return { ink, code, strip: [rect(0, 0, strip, height)], outline: rr(width, height, Math.min(4, height * 0.08), width / 2, height / 2), dot };
}

const PAPER = "#FFFFFF";
const DARK = "#15121D";

/** A etiqueta de papel como SVG, para a tela. */
export function labelSvg(art: LabelArt, hex: string): { d: string; fill: string }[] {
  return [
    { d: toSvgPath(art.outline), fill: PAPER },
    { d: toSvgPath(intersect(art.strip, art.outline)), fill: hex },
    { d: toSvgPath([...art.ink, ...art.code]), fill: DARK },
  ];
}

const pathOf = (polys: Poly[]) =>
  polys.flatMap((poly) => [poly.outer, ...poly.holes].map((ring) => `${ring.map(([x, y], i) => `${n(x)} ${n(y)} ${i ? "l" : "m"}`).join(" ")} h`)).join("\n");

const A4 = [210, 297] as const;
/** Quantas etiquetas cabem numa folha A4, com margem para a impressora. */
export function labelsPerPage([width, height]: readonly [number, number]): { columns: number; rows: number } {
  return { columns: Math.floor((A4[0] - 14) / width), rows: Math.floor((A4[1] - 14) / height) };
}

/** Folhas A4 com todas as etiquetas, em tamanho real, com linha de corte. */
export function labelsPdf(labels: { art: LabelArt; hex: string }[], size: readonly [number, number]): Blob {
  const { columns, rows } = labelsPerPage(size);
  const [x0, y0] = [(A4[0] - columns * size[0]) / 2, (A4[1] - rows * size[1]) / 2];
  const pages: string[] = [];
  for (let from = 0; from < labels.length; from += columns * rows) {
    const here = labels.slice(from, from + columns * rows).map(({ art, hex }, i) => {
      const [x, y] = [x0 + (i % columns) * size[0], A4[1] - y0 - (Math.floor(i / columns) + 1) * size[1]];
      return [`q 1 0 0 1 ${n(x)} ${n(y)} cm`, `${inkOf(hex)} rg`, pathOf(art.strip), "f", `${inkOf(DARK)} rg`, pathOf([...art.ink, ...art.code]), "f*", "0.72 G 0.1 w [1.5 1.5] 0 d", `0 0 ${n(size[0])} ${n(size[1])} re S`, "Q"].join("\n");
    });
    pages.push(here.join("\n"));
  }
  return pdfOf(A4, pages, pages.map((_, i) => i));
}

// ---- Placa em 3D ----

export interface LabelRecipe {
  label: Label;
  size: LabelSize;
  link: string | null;
  /** A placa sai na cor do rolo; senão, na cor escolhida. */
  plate: string;
}

export function readLabel(raw: unknown): Label {
  const from = record(raw);
  return {
    id: words(from.id, 20) || "1",
    material: words(from.material, 16) || "PLA",
    color: words(from.color, 24),
    hex: hexOr(from.hex, "#7C5CFF"),
    brand: words(from.brand, 24),
    nozzle: words(from.nozzle, 9),
    bed: words(from.bed, 9),
    spool: whole(from.spool, 0, 2000, 0),
  };
}

export function readLabelRecipe(raw: unknown): LabelRecipe {
  const from = record(raw);
  const label = readLabel(from.label);
  return { label, size: has(LABEL_SIZES, from.size) ? (from.size as LabelSize) : "card", link: words(from.link, 200) || null, plate: hexOr(from.plate, label.hex) };
}

const isLight = (hex: string) => parseInt(hex.slice(1, 3), 16) > 127;

/** O fundo do código, com a margem livre que o leitor precisa em volta. */
function codePanel({ code, dot }: LabelArt, height: number): Poly[] {
  const { minX, maxX, minY, maxY } = boundsOf(code)!;
  const quiet = Math.min(height * 0.115 - 1, dot * 3);
  return rr(maxX - minX + quiet * 2, maxY - minY + quiet * 2, 1.6, (minX + maxX) / 2, (minY + maxY) / 2);
}

/** Placa de 2 mm com o texto em relevo e um furo para pendurar no rolo. */
export function labelItems({ label, size, link, plate }: LabelRecipe): PrintItem[] {
  const [, width, height] = LABEL_SIZES[size];
  const art = labelArt(label, [width, height], link);
  const hole = circle(4.4, 4.6, height - 4.6);
  const body = subtract(art.outline, hole);
  const title = `Etiqueta ${label.material} ${label.color}`.trim();
  const [THICK, RAISE] = [2, 0.6];
  const color = inkOn(plate) as `#${string}`;
  // Leitor de celular espera quadradinho escuro em fundo claro. Com o texto claro, o relevo é o fundo do código.
  const code = art.code.length && isLight(color) ? subtract(codePanel(art, height), art.code) : art.code;
  // Um fio de tinta a mais fecha os quadradinhos do código; o texto fica fora do furo.
  const ink = subtract(offset([...art.ink, ...code], 0.02), offset(hole, 1));
  return [
    {
      title,
      params: {},
      built: {
        objects: [{ name: title, slabs: [...sheet("Placa", plate as `#${string}`, transform(body, 1, 0, -width / 2, -height / 2), 0, THICK, { edge: 0 }), { part: "Texto", color, region: transform(ink, 1, 0, -width / 2, -height / 2), z0: THICK, z1: THICK + RAISE }] }],
        warnings: [],
        ground: -height / 2,
      },
    },
  ];
}
