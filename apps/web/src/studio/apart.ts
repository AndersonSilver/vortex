/**
 * Peça que não troca de cor a cada camada. A parte grande imprime numa cor só, ou muda de cor por
 * altura, e o que tem outra cor sai deitado: uma etiqueta fina, impressa em poucas camadas, que se
 * cola num encaixe do tamanho dela. Numa caneca isso tira centenas de trocas, e cada troca joga
 * filamento fora.
 */
import { area, boundsOf, normalize, offset, transform, type Point, type Poly } from "./geometry";
import { choice, fillHoles, hexOf, type BuiltObject, type Field, type Params, type Slab, type SlabColor } from "./model-kit";

/** Espessura do fundo da etiqueta e da tinta por cima dele, e quanto o encaixe afunda na parede. */
const BASE = 0.4;
const INK = 0.8;
const DEPTH = 0.4;
/** Folga em volta da etiqueta. */
const LOOSE = 0.18;
/** Quanto o fundo passa das letras, e o vão entre elas que ele fecha para sair num pedaço só. */
const RIM = 1.3;
const BRIDGE = 3;

export const isApart = (params: Params) => params.build !== "together";
export const together = (params: Params) => !isApart(params);
const BUILD = (hint: string): Field => choice("build", "Cores", { apart: "Peças coladas", together: "Tudo numa impressão" }, { hint });
const CORE: Field = { kind: "toggle", key: "firm", label: "Miolo reforçado", hint: "Para uso pesado. Gasta uns 17 g a mais." };
export const SAVINGS = { label: "Economia de filamento", open: true, fields: [BUILD("Coladas: o desenho sai numa etiqueta fina, que você cola num encaixe. A peça quase não troca de cor e gasta menos da metade."), CORE] };
export const GLUE = "Cole com cola instantânea, do meio para as pontas, e segure uns segundos. A peça é fina e acompanha a curva.";
export const coreOf = (params: Params) : "light" | "firm" => (params.firm === true ? "firm" : "light");

/** Quanto duas cores da bancada se afastam no claro e escuro, de 0 a 1. */
export const contrast = (params: Params, one: SlabColor, other: SlabColor) => {
  const light = (color: SlabColor) => [1, 3, 5].reduce((sum, at, i) => sum + (parseInt(hexOf(color, params).slice(at, at + 2), 16) / 255) * [0.3, 0.59, 0.11][i], 0);
  return Math.abs(light(one) - light(other));
};

export interface Tone {
  color: SlabColor;
  region: Poly[];
}
/** Uma faixa de altura inteira de outra cor, em mm do desenho. Sem `to`, vai até o topo. */
export type Band = [from: number, to: number | null, color: SlabColor];
export interface Layered {
  low: number;
  /** 0 = até o topo. */
  high: number;
  color: SlabColor;
  name?: string;
}

/** Divide a altura em faixas de uma cor, na altura exata de uma camada. As últimas da lista mandam. */
export function bandsOf(bands: Band[], params: Params, grow: number, main: SlabColor = "a"): Layered[] {
  const level = (z: number) => Math.round((Math.round((z * grow) / 0.2) * 0.2) * 100) / 100;
  const cuts = [...new Set([0, ...bands.flatMap(([from, to]) => (to === null ? [level(from)] : [level(from), level(to)]))])].sort((one, other) => one - other);
  const list: Layered[] = [];
  cuts.forEach((low, i) => {
    const high = cuts[i + 1] ?? 0;
    const color = bands.reduce<SlabColor>((now, [from, to, own]) => (low >= level(from) - 0.01 && (to === null || (high > 0 && high <= level(to) + 0.01)) ? own : now), main);
    const last = list[list.length - 1];
    if (last && hexOf(last.color, params).toUpperCase() === hexOf(color, params).toUpperCase()) last.high = high;
    else list.push({ low, high, color });
  });
  return list;
}

export interface Glued {
  /** Na mesa: deitada, com o desenho para cima. */
  flat: BuiltObject;
  /** O encaixe na parede. */
  socket: Slab;
  /** No lugar, só para a tela. `quiet`: o fundo é da cor da parede e não aparece. */
  worn: BuiltObject;
  outline: Poly[];
}

/** O contorno da etiqueta: as letras com uma beirada, juntas num pedaço só sempre que dá. */
export const labelOutline = (drawn: Poly[]) => fillHoles(offset(offset(fillHoles(offset(drawn, RIM + BRIDGE)), -BRIDGE - 1), 1)).filter((poly) => area([poly]) > 4);

/**
 * Uma peça fina colada na parede redonda. `drawn` é o desenho, com x na volta (0 no meio da frente ou
 * das costas) e y na altura da mesa. `wall` é o raio da parede em cada altura.
 */
export function glued({ name, base, drawn = [], outline = labelOutline(drawn), inks, wall, back, quiet, floor = -DEPTH, top = 0 }: { name: string; base: SlabColor; drawn?: Poly[]; outline?: Poly[]; inks: Tone[]; wall: (z: number) => number; back: boolean; quiet?: boolean; /** Fundo do encaixe e ponto mais alto do tecido, contados da parede lisa. */ floor?: number; top?: number }): Glued {
  const box = boundsOf(outline)!;
  // A volta é medida onde a etiqueta assenta: enrolada, ela fica do tamanho exato do encaixe.
  const radius = wall((box.minY + box.maxY) / 2) + floor + BASE / 2;
  const turn = back ? Math.PI * radius : 0;
  const round = (region: Poly[], part: string, color: SlabColor, z0: number, z1: number): Slab => ({ part, color, region: transform(region, 1, 0, turn, 0), z0, z1, wrap: { radius, profile: wall } });
  const colored = inks.filter(({ region }) => area(region) > 0.3);
  const single = colored.length === 0;
  const [cx, cy] = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
  const lying = (region: Poly[]) => region.map(({ outer, holes }) => normalize(outer.map(([x, y]): Point => [x - cx, y - cy]), holes.map((hole) => hole.map(([x, y]): Point => [x - cx, y - cy]))));
  const thick = single ? BASE + INK : BASE;
  return {
    outline,
    flat: {
      name,
      hidden: true,
      slabs: [
        { part: name, color: base, region: lying(outline), z0: 0, z1: thick },
        ...colored.map(({ color, region }, i): Slab => ({ part: `${name} ${i + 2}`, color, region: lying(region), z0: BASE, z1: BASE + INK })),
      ],
    },
    socket: { ...round(offset(outline, LOOSE), `Encaixe: ${name}`, "a", floor, 4), hole: true },
    // Na tela não há encaixe: o fundo sobe até cobrir o fio do tecido, para o pano não aparecer por cima dele.
    worn: { name, printed: true, lay: { y: 0, z: 0 }, slabs: [round(outline, name, base, -0.6, top + (single ? INK : quiet && !top ? -0.1 : 0.04)), ...colored.map(({ color, region }, i) => round(region, `${name} ${i + 2}`, color, 0, top + INK))] },
  };
}
