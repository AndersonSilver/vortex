/**
 * O que os kits de muitas peças num arquivo só usam: uma parte do desenho levada a qualquer tamanho, chapas que
 * imprimem bem e a arrumação das peças na tela. Cada kit decide as suas peças; aqui não há nenhuma.
 */
import { clean, type BuiltObject, type Slab, type SlabColor } from "./model-kit";
import { designColors, designRegion, letterOutlines, type Design, type DesignObject, type TextObject } from "./design";
import { boundsOf, intersect, lighten, offset, subtract, transform, type Poly } from "./geometry";
import { moved } from "./bits";

/** Uma parte do desenho com as cores que ela tem, pronta para ir a qualquer tamanho. */
export interface Ink {
  region: Poly[];
  tints: { tone: SlabColor; region: Poly[] }[];
}
export function inkOf(objects: (DesignObject | undefined)[]): Ink {
  const design: Design = { format: { kind: "bar", size: 80 }, border: { enabled: false, width: 1.6 }, objects: objects.filter((object): object is DesignObject => !!object) };
  const region = designRegion(design);
  const own = designColors(design).map(({ hex, region: part }) => ({ tone: hex as SlabColor, region: intersect(part, region) }));
  const rest = own.length ? subtract(region, own.flatMap((one) => one.region)) : region;
  return { region, tints: [{ tone: "b" as SlabColor, region: rest }, ...own].filter((one) => one.region.length > 0) };
}
export const flat = (region: Poly[]): Ink => ({ region, tints: region.length ? [{ tone: "b", region }] : [] });
export const move = (ink: Ink, scale: number, x: number, y: number): Ink => ({ region: transform(ink.region, scale, 0, x, y), tints: ink.tints.map((one) => ({ ...one, region: transform(one.region, scale, 0, x, y) })) });
/** Letra de poucos milímetros não precisa de tantos pontos quanto um letreiro. O corte é de milésimos: não se vê. */
export const fine = (region: Poly[]) => lighten(region, 0.005);
/** A tinta ajustada à caixa, centrada em (x, y). */
export function put(ink: Ink, w: number, h: number, x = 0, y = 0): Ink {
  const box = boundsOf(ink.region);
  if (!box) return ink;
  const scale = Math.min(w / (box.maxX - box.minX), h / (box.maxY - box.minY));
  const at = move(ink, scale, x - ((box.minX + box.maxX) / 2) * scale, y - ((box.minY + box.maxY) / 2) * scale);
  return { region: fine(at.region), tints: at.tints.map((tint) => ({ ...tint, region: fine(tint.region) })) };
}
/**
 * Palavras na fonte do nome, em maiúsculas, com a letra medindo `h` e centrada em `y`. Acento e
 * cedilha passam da altura: assim FÍSICA e ARTE saem do mesmo tamanho e na mesma linha.
 */
export function capsAt(from: TextObject | undefined, text: string, w: number, h: number, x = 0, y = 0): Ink {
  // O "H" do fim só mede onde a letra começa e termina.
  const glyphs = from && text.trim() ? letterOutlines({ ...from, text: `${text.trim().toLocaleUpperCase("pt-BR")}H`, size: 20, rotation: 0, arc: undefined, x: 0, y: 0 }) : [];
  const rule = glyphs.length ? boundsOf(glyphs[glyphs.length - 1].polys) : null;
  const region = glyphs.slice(0, -1).flatMap((glyph) => glyph.polys);
  const box = boundsOf(region);
  if (!box || !rule) return { region: [], tints: [] };
  const scale = Math.min(w / (box.maxX - box.minX), h / (rule.maxY - rule.minY));
  return flat(fine(transform(region, scale, 0, x - ((box.minX + box.maxX) / 2) * scale, y - ((rule.minY + rule.maxY) / 2) * scale)));
}
export const both = (...inks: Ink[]): Ink => ({ region: inks.flatMap((ink) => ink.region), tints: inks.flatMap((ink) => ink.tints) });
export const widthOf = (polys: Poly[]) => { const box = boundsOf(polys); return box ? box.maxX - box.minX : 0; };
/** Figura e nome lado a lado, juntos no meio da caixa. */
export function row(icon: Ink, name: Ink, w: number, h: number, side: number, x = 0, y = 0): Ink {
  if (!icon.region.length) return put(name, w, h, x, y);
  const mark = put(icon, side, side);
  if (!name.region.length) return move(mark, 1, x, y);
  const [one, gap] = [widthOf(mark.region), side * 0.24];
  const text = put(name, w - one - gap, h);
  const from = -(one + gap + widthOf(text.region)) / 2;
  return both(move(mark, 1, x + from + one / 2, y), move(text, 1, x + from + one + gap + widthOf(text.region) / 2, y));
}
export const raise = (part: string, ink: Ink, z0: number, z1: number): Slab[] => ink.tints.map(({ tone, region }) => ({ part: tone === "b" ? part : `${part} ${tone}`, color: tone, region, z0, z1 }));
export const within = (ink: Ink, area: Poly[]): Ink => ({ region: intersect(ink.region, area), tints: ink.tints.map((one) => ({ ...one, region: intersect(one.region, area) })) });
/** Fatias de contorno simples, sem lasca a tirar: pular a limpeza delas corta um terço da espera. */
const sound = new WeakSet<Slab>();
export const sure = (slabs: Slab[]): Slab[] => { for (const slab of slabs) sound.add(slab); return slabs; };
export const tidy = (slabs: Slab[]): Slab[] => slabs.flatMap((slab) => (sound.has(slab) ? [slab] : clean([slab])));
/** Chapa com a primeira camada um pouco menor, para o pé de elefante não estragar a beira. */
export const sheet = (part: string, tone: SlabColor, region: Poly[], top: number, from = 0, first = offset(region, -0.2)): Slab[] => sure([{ part, color: tone, region: first, z0: from, z1: from + 0.2 }, { part, color: tone, region, z0: from + 0.2, z1: top }]);

// ---- Arrumação na tela ----

export interface Item {
  object: BuiltObject;
  ghost?: BuiltObject;
}
/** Uma ou várias peças que andam juntas. */
export interface Block {
  w: number;
  h: number;
  place: (x: number, y: number) => void;
}
const shift = (slab: Slab, x: number, y: number): Slab => {
  if (!slab.shell) return { ...slab, region: moved(slab.region, x, y) };
  const shell = slab.shell;
  return { ...slab, shell: (fine) => { const made = shell(fine); return { ...made, points: Array.from(made.points, (value, i) => value + [x, y, 0][i % 3]) }; } };
};
/** Peças que se encaixam ficam no lugar uma da outra: andam juntas, sem perder a folga entre elas. */
export function group(items: Item[], reach = 0): Block {
  const box = boundsOf(items.flatMap((item) => item.object.slabs.flatMap((slab) => slab.region)))!;
  const [w, h] = [box.maxX - box.minX + reach, box.maxY - box.minY];
  return {
    w,
    h,
    place: (x, y) => {
      const [dx, dy] = [x - w / 2 - box.minX, y - (box.minY + box.maxY) / 2];
      for (const { object, ghost } of items) for (const one of [object, ghost]) if (one) one.slabs = one.slabs.map((slab) => shift(slab, dx, dy));
    },
  };
}
export const single = (item: Item, reach = 0): Block => group([item], reach);
export const some = (blocks: (Block | null)[]) => blocks.filter((block): block is Block => block !== null);
/** Lado a lado, centrados na altura ou, com `low`, apoiados na mesma linha. */
export function line(given: (Block | null)[], gap: number, low = false): Block | null {
  const blocks = some(given);
  if (!blocks.length) return null;
  const w = blocks.reduce((sum, block) => sum + block.w, 0) + gap * (blocks.length - 1);
  const h = Math.max(...blocks.map((block) => block.h));
  return { w, h, place: (x, y) => { let at = x - w / 2; for (const block of blocks) { block.place(at + block.w / 2, low ? y - (h - block.h) / 2 : y); at += block.w + gap; } } };
}
export function column(given: (Block | null)[], gap: number): Block | null {
  const blocks = some(given);
  if (!blocks.length) return null;
  const h = blocks.reduce((sum, block) => sum + block.h, 0) + gap * (blocks.length - 1);
  return { w: Math.max(...blocks.map((block) => block.w)), h, place: (x, y) => { let at = y + h / 2; for (const block of blocks) { block.place(x, at - block.h / 2); at -= block.h + gap; } } };
}
export const rows = (blocks: Block[], each: number, gap: number, low = false) => column(Array.from({ length: Math.ceil(blocks.length / each) }, (_, i) => line(blocks.slice(i * each, (i + 1) * each), gap, low)), gap);
