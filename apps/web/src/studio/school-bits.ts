/** O que os jogos e as peças de sala de aula dividem: ficha com desenho rente, bandeja, ímã e nome em placa de encaixe. */
import { moved, rr, soft } from "./bits";
import { designRegion, type Design } from "./design";
import { area, boundsOf, intersect, normalize, offset, rect, subtract, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, paint, type BuiltObject, type Field, type Params, type Slab, type SlabColor } from "./model-kit";
import { RAINBOW } from "./models-learn";
import { figure } from "./models-school";

export const noBorder = { enabled: false, width: 1.6 };
export const LAY = { y: 0, z: 0 };
export const BASE = { formats: null, usesBorder: false, styled: true, patternOn: "a" } as const;
export const UPPER = (text: string) => text.toLocaleUpperCase("pt-BR");

/** Palavra que o próprio modelo escreve, na letra que está sempre carregada, sem passar da caixa. */
export function write(text: string, w: number, h: number, x = 0, y = 0): Poly[] {
  const drawn = figure(text, h, 0, 0);
  const box = boundsOf(drawn);
  if (!box) return [];
  const k = Math.min(1, w / (box.maxX - box.minX), (h * 1.3) / (box.maxY - box.minY));
  const [cx, cy] = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
  return figure(text, h * k, x - cx * k, y - cy * k);
}

/** Frase em duas linhas, partida onde elas ficam mais parecidas. */
export function halves(text: string): [string, string] {
  const words = text.split(" ");
  const cuts = words.slice(1).map((_, i): [string, string] => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
  return cuts.reduce((best, one) => (Math.max(one[0].length, one[1].length) < Math.max(best[0].length, best[1].length) ? one : best), cuts[0] ?? [text, ""]);
}

/** O desenho em outro lugar e outro tamanho: objetos e região andam juntos, e as cores das imagens também. */
export const placed = (design: Design, k: number, x = 0, y = 0): Design => ({ ...design, objects: design.objects.map((object) => ({ ...object, x: object.x * k + x, y: object.y * k + y, size: object.size * k })) });
/** Encolhe o desenho até caber na caixa e põe o centro dele em (x, y). */
export function seated(design: Design, w: number, h: number, x = 0, y = 0): Design {
  const box = boundsOf(designRegion(design));
  if (!box) return design;
  const k = Math.min(1, w / (box.maxX - box.minX), h / (box.maxY - box.minY));
  return placed(design, k, x - ((box.minX + box.maxX) / 2) * k, y - ((box.minY + box.maxY) / 2) * k);
}

/** Onde a região é mais larga: é ali que o ímã, o furo ou a sigla cabem. `r` é quanto cabe em volta. */
export function deepest(polys: Poly[]): { x: number; y: number; r: number } {
  let [last, r] = [polys, 0];
  for (let d = 0.5; d < 60; d += 0.5) {
    const next = offset(polys, -d);
    if (!next.length) break;
    [last, r] = [next, d];
  }
  const box = boundsOf([...last].sort((a, b) => area([b]) - area([a])).slice(0, 1))!;
  return { x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2, r };
}

// ---- Ímã ----

const MAGNETS: Record<string, [string, number, number]> = { none: ["Sem ímã", 0, 0], "6x2": ["6 × 2 mm", 6, 2], "8x2": ["8 × 2 mm", 8, 2], "10x2": ["10 × 2 mm", 10, 2] };
export const magnetField = (hint: string): Field => choice("magnet", "Furo para ímã atrás", Object.fromEntries(Object.entries(MAGNETS).map(([key, [name]]) => [key, name])), { hint });
/** O furo do ímã no fundo da peça, ou nada, se ele não couber. */
export function magnetHole(params: Params, region: Poly[]): { hole: Poly[]; deep: number } {
  const [, d, h] = MAGNETS[String(params.magnet)] ?? MAGNETS.none;
  if (!d) return { hole: [], deep: 0 };
  const at = deepest(region);
  return at.r >= d / 2 + 0.8 ? { hole: circle(d + 0.3, at.x, at.y), deep: h + 0.2 } : { hole: [], deep: 0 };
}

// ---- Ficha: uma cor, com o desenho rente na face ----

export interface Mark { part: string; color: SlabColor; region: Poly[] }
/** Chapa de `thick` mm com o que estiver em `marks` embutido na face de cima. */
export function token(part: string, color: SlabColor, region: Poly[], marks: Mark[], thick: number, more: { hole?: Poly[]; deep?: number; raised?: number } = {}): Slab[] {
  const ink = marks.flatMap((mark) => mark.region);
  const [hole, deep, raised] = [more.hole ?? [], more.deep ?? 0, more.raised ?? 0];
  const top = raised ? thick : thick - 0.6;
  const low = hole.length ? Math.max(0.4, deep) : 0.4;
  return [
    { part, color, region: subtract(offset(region, -0.3), hole), z0: 0, z1: 0.4 },
    { part, color, region: subtract(region, hole), z0: 0.4, z1: low },
    { part, color, region, z0: low, z1: raised ? thick - 0.3 : top },
    ...(raised
      ? [{ part, color, region: offset(region, -0.3), z0: thick - 0.3, z1: thick }]
      : [
          { part, color, region: subtract(region, ink), z0: top, z1: thick - 0.3 },
          { part, color, region: subtract(offset(region, -0.3), ink), z0: thick - 0.3, z1: thick },
        ]),
    ...marks.map((mark): Slab => ({ part: mark.part, color: mark.color, region: intersect(mark.region, offset(region, -0.6)), z0: top, z1: raised ? thick + raised : thick })),
  ];
}

/** Bandeja: chapa com os encaixes cavados até `floor`. `hints` vai pintado no fundo de cada um. */
export function tray(part: string, color: SlabColor, outline: Poly[], wells: Poly[], floor: number, high: number, hints: Mark[] = []): Slab[] {
  const ink = hints.flatMap((hint) => hint.region);
  const face = subtract(outline, wells);
  return [
    { part, color, region: offset(outline, -0.3), z0: 0, z1: 0.4 },
    { part, color, region: outline, z0: 0.4, z1: ink.length ? floor - 0.4 : floor },
    ...(ink.length ? [{ part, color, region: subtract(outline, ink), z0: floor - 0.4, z1: floor } as Slab, ...hints.map((hint): Slab => ({ part: hint.part, color: hint.color, region: hint.region, z0: floor - 0.4, z1: floor }))] : []),
    { part, color, region: face, z0: floor, z1: high - 0.4 },
    { part, color, region: subtract(offset(outline, -0.4), wells), z0: high - 0.4, z1: high },
  ];
}

// ---- Cores das peças ----

/** Quatro cores cabem num AMS e pedem só quatro placas. */
const HUES: Record<string, string[]> = { "Quatro cores": ["#E5483D", "#FFC93C", "#2FA36B", "#3E7BE0"], ...RAINBOW };
/** As cores das peças: uma sequência pronta, ou uma só, à escolha. */
export const huesField = (label: string, one = "one"): Field => choice("tones", label, { ...Object.fromEntries(Object.keys(HUES).map((key) => [key, key])), [one]: "Uma cor só" });
export const hueOf = (params: Params, index: number, single: SlabColor = "c"): SlabColor => {
  const list = HUES[String(params.tones)];
  return list ? (list[index % list.length] as SlabColor) : single;
};

/** Peças da mesma cor juntas, na ordem em que cada cor aparece: cada uma enche a placa dela. */
export function byTray(objects: BuiltObject[]): BuiltObject[] {
  const order = [...new Set(objects.map(({ tray: key }) => key))];
  return [...objects].sort((one, other) => order.indexOf(one.tray) - order.indexOf(other.tray));
}

// ---- Nome numa placa que desce num trilho ----

/** Placa com rabo de andorinha nas duas laterais. Imprime deitada; entra de cima no trilho de `groove`. */
export const RAIL = { thick: 3, lip: 1.6, loose: 0.25 } as const;
export function slidingPlate(w: number, h: number, design: Design, kept: Poly[], print: Poly[], params: Params, color: SlabColor = "c"): Slab[] {
  const steps = 6;
  const at = (i: number) => intersect(rr(w, h, 2), [rect(-w / 2 + (RAIL.lip * i) / steps, -h, w / 2 - (RAIL.lip * i) / steps, h)]);
  return clean([
    { part: "Placa", color, region: offset(at(0), -0.25), z0: 0, z1: 0.4 },
    ...Array.from({ length: steps }, (_, i): Slab => ({ part: "Placa", color, region: at(i + 1), z0: 0.4 + (i * (RAIL.thick - 0.4)) / steps, z1: 0.4 + ((i + 1) * (RAIL.thick - 0.4)) / steps })),
    { part: "Estampa", color: "p", region: print, z0: RAIL.thick, z1: RAIL.thick + Number(params.patternHeight) },
    ...paint("Nome", kept, RAIL.thick, RAIL.thick + 0.8, design),
  ] as Slab[]);
}
/** Os dois trilhos vistos de cima, com a parede de trás em y = `front` e a placa saindo para a frente (y menor). */
export function grooves(w: number, front: number, x = 0): Poly[] {
  const { thick, lip, loose } = RAIL;
  const side = (s: 1 | -1): Poly => normalize([[w / 2 + loose, 0.01], [w / 2 + loose, -loose - 0.2], [w / 2 + loose - lip, -thick - loose], [w / 2 + loose + 2.2, -thick - loose], [w / 2 + loose + 2.2, 0.01]].map(([px, py]): Point => [x + s * px, front + py]));
  return unite([side(1)], [side(-1)]);
}

/** Contorno macio de várias ilhas: fecha os vãos estreitos entre elas. */
export const wrapOutline = (polys: Poly[], out: number, close: number): Poly[] => soft(offset(polys, out).map((poly) => ({ outer: poly.outer, holes: [] })), 1.2, close);
export { moved };
