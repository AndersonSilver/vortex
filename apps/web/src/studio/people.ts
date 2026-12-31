/**
 * Bonequinhos de frente, em camadas de cor: pele, cabelo, roupa e detalhe. Servem ao topo de bolo,
 * ao troféu de profissão e às placas de família. Um adulto tem 100 de altura, com os pés em y = 0.
 */
import { blob, dot, moved, twin } from "./bits";
import { intersect, normalize, offset, rect, strokeLines, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, type Field, type Slab, type SlabColor } from "./model-kit";

export const SKINS_TONE = { light: ["Clara", "#F2CDB0"], tan: ["Morena clara", "#D9A27A"], brown: ["Morena", "#A8704A"], dark: ["Negra", "#6E4530"], deep: ["Negra retinta", "#472A1C"] } as const;
export const HAIR_TONE = { black: ["Preto", "#1D1819"], brown: ["Castanho", "#4E2F1E"], honey: ["Mel", "#8C5A2B"], blond: ["Loiro", "#E2B85C"], red: ["Ruivo", "#B4481E"], gray: ["Grisalho", "#A9A9AE"], pink: ["Rosa", "#E26AA0"] } as const;
export const HAIRS = { short: "Curto", side: "De lado", curly: "Cacheado", afro: "Black", long: "Comprido", wavy: "Ondulado", bun: "Coque", tails: "Maria-chiquinha", pony: "Rabo de cavalo", bald: "Careca", cap: "Boné", helmet: "Capacete de obra", chef: "Chapéu de cozinha" } as const;
export const CLOTHES = { suit: "Terno", bride: "Vestido de noiva", gown: "Vestido longo", dress: "Vestido curto", casual: "Camiseta e calça", overall: "Jardineira", coat: "Jaleco", apron: "Avental", vest: "Colete de obra" } as const;
export type Hair = keyof typeof HAIRS;
export type Clothes = keyof typeof CLOTHES;

export interface Person {
  hair: Hair;
  hairTone: keyof typeof HAIR_TONE;
  skin: keyof typeof SKINS_TONE;
  clothes: Clothes;
  beard?: boolean;
  glasses?: boolean;
  /** Cor da roupa e do detalhe dela. */
  cloth: SlabColor;
  detail: SlabColor;
}
export interface Layer {
  part: string;
  color: SlabColor;
  region: Poly[];
  /** De que degrau a que degrau: 0 é o fundo, cada degrau é uma espessura de relevo. */
  step: number;
}

const HEAD = 79;
const R = 17.5;
const limb = (points: Point[], width: number) => strokeLines([points], width);
const oval = (x: number, y: number, w: number, h: number, turn = 0): Poly[] => transform(circle(1).map((poly) => normalize(poly.outer.map(([a, b]): Point => [a * w, b * h]))), 1, turn, x, y);

function hairOf(kind: Hair): { back: Poly[]; front: Poly[]; extra?: Poly[] } {
  const head = oval(0, HEAD, R * 2, R * 2.06);
  const cap = (fringe: Poly[]) => subtract(offset(head, 1.7), fringe);
  const face = [twin([[0, HEAD + 9], [8, HEAD + 8.4], [13.6, HEAD + 3], [15.4, HEAD - 5], [17, HEAD - 24], [0, HEAD - 30]])];
  const rows = (count: number, reach: number, r: number, from: number, to: number) => Array.from({ length: count }, (_, i) => { const t = from + ((to - from) * i) / (count - 1); return dot(r, Math.sin(t) * reach, HEAD + Math.cos(t) * reach, 22); });
  switch (kind) {
    case "bald":
      return { back: [], front: [] };
    case "side":
      return { back: [], front: cap([blob([[-9, HEAD + 11.6], [-1, HEAD + 6.6], [10, HEAD + 6], [15, HEAD + 1], [17, HEAD - 8], [20, HEAD - 26], [-20, HEAD - 26], [-17.2, HEAD - 6], [-14.6, HEAD + 4]])]) };
    case "curly":
      return { back: [], front: subtract(union([...cap(face), ...rows(11, R + 0.6, 5.2, -1.75, 1.75), ...rows(6, R - 5, 4.6, -0.95, 0.95)]), [twin([[0, HEAD + 5.5], [8, HEAD + 5], [12.6, HEAD - 1], [13.4, HEAD - 10], [16, HEAD - 26], [0, HEAD - 30]])]) };
    case "afro":
      return { back: union([...rows(17, R + 5.5, 7, -2.1, 2.1), ...circle((R + 7) * 2, 0, HEAD + 2)]), front: cap([twin([[0, HEAD + 8], [9, HEAD + 7], [14, HEAD + 1], [17, HEAD - 8], [22, HEAD - 26], [0, HEAD - 30]])]) };
    case "long":
      return { back: [twin([[0, HEAD + 19.6], [13, HEAD + 16], [19.6, HEAD + 4], [20.4, HEAD - 14], [21.6, HEAD - 34], [14, HEAD - 38], [0, HEAD - 34]])], front: cap([blob([[-2, HEAD + 12], [6, HEAD + 8.6], [13, HEAD + 2], [15.6, HEAD - 8], [17, HEAD - 26], [-17, HEAD - 26], [-15.6, HEAD - 8], [-13, HEAD + 3], [-7, HEAD + 9.4]])]) };
    case "wavy":
      return { back: [twin([[0, HEAD + 20], [14, HEAD + 16], [20, HEAD + 5], [19, HEAD - 5], [23, HEAD - 14], [21, HEAD - 23], [25, HEAD - 32], [18, HEAD - 41], [10, HEAD - 37], [0, HEAD - 36]])], front: cap([blob([[4, HEAD + 12.4], [-4, HEAD + 8], [-12, HEAD + 2], [-15.6, HEAD - 9], [-17, HEAD - 26], [17, HEAD - 26], [15.6, HEAD - 6], [13.4, HEAD + 4], [9, HEAD + 9]])]) };
    case "bun":
      return { back: union([...circle(15, 0, HEAD + 22)]), front: cap(face), extra: subtract(circle(15, 0, HEAD + 22), circle(8, 1.6, HEAD + 22.6)) };
    case "tails":
      return { back: [-1, 1].flatMap((side) => [blob([[side * 15, HEAD + 11], [side * 23, HEAD + 13], [side * 29, HEAD + 4], [side * 27, HEAD - 8], [side * 23, HEAD - 14], [side * 19, HEAD - 4], [side * 15, HEAD + 4]])]), front: cap(face) };
    case "pony":
      return { back: [blob([[8, HEAD + 17], [20, HEAD + 17], [28, HEAD + 5], [27, HEAD - 12], [22, HEAD - 25], [19, HEAD - 12], [17, HEAD + 1], [8, HEAD + 8]])], front: cap(face) };
    case "cap":
      return { back: [], front: union([...intersect(offset(head, 2), [rect(-30, HEAD + 5, 30, HEAD + 40)]), ...oval(9, HEAD + 5.6, 34, 6.4, -4)]) };
    case "helmet":
      return { back: [], front: union([...intersect(offset(head, 3), [rect(-30, HEAD + 6, 30, HEAD + 40)]), ...oval(0, HEAD + 6.4, 46, 6)]), extra: [] };
    case "chef":
      return { back: [], front: union([rect(-14.4, HEAD + 8, 14.4, HEAD + 21), ...circle(17, -11, HEAD + 24), ...circle(17, 11, HEAD + 24), ...circle(20, 0, HEAD + 27)]) };
    default:
      return { back: [], front: cap([twin([[0, HEAD + 8.6], [6, HEAD + 10], [11.6, HEAD + 7], [14.6, HEAD + 2], [16.4, HEAD - 3], [18.4, HEAD - 4], [21, HEAD - 26], [0, HEAD - 30]])]) };
  }
}

/** As camadas de uma pessoa em pé. `kid` encurta o corpo e deixa a cabeça grande. */
export function person(who: Person, kid = false): Layer[] {
  const skin = SKINS_TONE[who.skin][1] as SlabColor;
  const tone = (who.hair === "cap" ? who.detail : who.hair === "helmet" ? "#F4B81F" : who.hair === "chef" ? "#FFFFFF" : HAIR_TONE[who.hairTone][1]) as SlabColor;
  const out: Layer[] = [];
  const add = (part: string, color: SlabColor, region: Poly[], step: number) => region.length && out.push({ part, color, region, step });
  const { back, front, extra } = hairOf(who.hair);
  add("Cabelo", tone, back, 1);
  // ---- Corpo ----
  const long = who.clothes === "bride" || who.clothes === "gown";
  const skirt = long || who.clothes === "dress";
  const arms = [-1, 1].flatMap((side) => limb([[side * 11.4, 54], [side * 18.4, 45], [side * 21.5, 34]], 7.4));
  const hands = [...circle(7.6, -22, 31.6), ...circle(7.6, 22, 31.6)];
  const neck = [rect(-4.4, 55, 4.4, 66)];
  if (!long) add("Pele", skin, skirt ? [rect(-9.5, 5, -3, 24), rect(3, 5, 9.5, 24)] : [], 1);
  if (who.clothes === "bride") add("Véu", "#FFFFFF", [twin([[0, HEAD + 21], [11, HEAD + 18], [20.6, HEAD + 4], [24, HEAD - 22], [29, 26], [34, 6], [0, 3]])], 0);
  if (skirt) {
    const hem = long ? 0 : 19;
    const wide = long ? (who.clothes === "bride" ? 29 : 23) : 19;
    const folds = Array.from({ length: 9 }, (_, i) => dot(wide / 7.4, (-1 + i / 4) * (wide - wide / 9), hem + wide / 12, 18));
    const body = union([twin([[0, 57.6], [6, 59], [10.6, 58.6], [10.6, 58.6], [11.6, 51], [8.4, 42.4], [8.4, 42.4], [12.6, hem + (42 - hem) * 0.6], [wide, hem + 1.6], [wide, hem + 1.6], [0, hem + 1]]), ...folds]);
    const cut = subtract(body, [rect(-60, -9, 60, long ? 0 : hem - 4)]);
    add("Pele", skin, union([...arms, ...hands, ...neck, twin([[0, 63], [7.6, 60], [11, 58], [8, 54], [0, 52]])]), 1);
    add("Roupa", who.cloth, subtract(cut, [twin([[0, 63], [6.6, 61], [5.4, 55.6], [0, 53.4]])]), 2);
    // Cinto e babados.
    add("Detalhe", who.detail, intersect(cut, [normalize([[-20, 40.8], [20, 40.8], [20, 44], [-20, 44]])]), 3);
    if (long) add("Detalhe", who.detail, subtract(folds.flatMap((fold) => offset([fold], -0.7)), [rect(-60, -9, 60, 0.6)]), 3);
    else add("Sapato", who.detail, [...oval(-6.6, 3, 9.6, 6), ...oval(6.6, 3, 9.6, 6)].flatMap((poly) => intersect([poly], [rect(-60, 0, 60, 9)])), 2);
    if (who.clothes === "bride") add("Buquê", "#E77C9B", [...circle(5.4, -2.6, 36), ...circle(5.4, 2.6, 36.4), ...circle(5.4, 0, 32.6), ...circle(5, 0, 39)].reduce<Poly[]>((all, poly) => unite(all, [poly]), []), 4);
    if (who.clothes === "bride") add("Pele", skin, [...limb([[-20, 42], [-9, 33.4]], 6.6), ...limb([[20, 42], [9, 33.4]], 6.6)], 3);
  } else {
    const legs = who.clothes === "suit" ? who.cloth : who.clothes === "overall" ? who.cloth : ("#2F3B57" as SlabColor);
    const trunk = [twin([[0, 60.4], [6, 61], [13.6, 57.6], [15, 50], [12.4, 40], [12.8, 27], [12.8, 27], [0, 26]])];
    add("Calça", legs, union([normalize([[-12.6, 30], [12.6, 30], [12.2, 5], [1.4, 5], [0, 24], [-1.4, 5], [-12.2, 5]])]), 1);
    add("Sapato", "#1B1719", intersect([...oval(-7.4, 3.2, 13, 7), ...oval(7.4, 3.2, 13, 7)], [rect(-60, 0, 60, 9)]), 2);
    add("Pele", skin, union([...hands, ...neck, ...(who.clothes === "suit" ? [] : arms)]), 1);
    const top = who.clothes === "overall" ? who.detail : who.cloth;
    const sleeves = who.clothes === "suit" ? arms : intersect(arms, [rect(-60, 45, 60, 70)]);
    add("Roupa", top, union([...trunk, ...sleeves]), 2);
    if (who.clothes === "suit") {
      add("Camisa", "#FFFFFF", [normalize([[-5.4, 60.4], [0, 39], [5.4, 60.4]])], 3);
      add("Detalhe", who.detail, union([normalize([[-6, 60], [0, 57.4], [-6, 54.4]]), normalize([[6, 60], [0, 57.4], [6, 54.4]]), ...circle(2.8, 0, 57.2)]), 4);
      add("Detalhe", who.detail, circle(3.4, -8.6, 51.4), 4);
      add("Lapela", "#FFFFFF", [...circle(1.5, 0, 35), ...circle(1.5, 0, 30.6)], 3);
    } else if (who.clothes === "overall") {
      add("Jardineira", who.cloth, union([twin([[0, 50], [8, 50], [8, 50], [9.6, 40], [12.8, 34], [12.8, 26], [12.8, 26], [0, 26]]), ...limb([[-7, 48], [-9.6, 60]], 3), ...limb([[7, 48], [9.6, 60]], 3)]), 3);
      add("Botão", "#FFD34E", [...circle(2.6, -6.4, 48), ...circle(2.6, 6.4, 48)], 4);
    } else if (who.clothes === "coat") {
      const white = "#FFFFFF" as SlabColor;
      add("Jaleco", white, union([...subtract([twin([[0, 60.6], [6, 61.2], [14.4, 57.8], [16, 50], [14, 40], [16.6, 18], [16.6, 18], [0, 17.4]])], [normalize([[-5.6, 63], [5.6, 63], [1.3, 38], [2.2, 10], [-2.2, 10], [-1.3, 38]])]), ...arms]), 3);
      add("Bolso", "#C9D3DF", [rect(-12.6, 29, -5.8, 29.9), rect(5.8, 29, 12.6, 29.9), rect(5.6, 45.4, 11.4, 46.2)], 4);
      add("Estetoscópio", "#2B3140", union([...limb([[-5.6, 61], [-7.4, 54], [-5, 46]], 1.8), ...limb([[5.6, 61], [7.6, 53], [6.4, 41]], 1.8), ...circle(5, -4.6, 43.6)]), 5);
    } else if (who.clothes === "apron") {
      add("Avental", who.detail, union([twin([[0, 52], [7.6, 52], [7.6, 52], [8.8, 43], [13.4, 40], [14, 18], [14, 18], [0, 17]]), ...limb([[-6.6, 51], [-5.2, 61]], 2.2), ...limb([[6.6, 51], [5.2, 61]], 2.2)]), 3);
      add("Bolso", who.cloth, subtract([rect(-7.4, 22.4, 7.4, 32)], [rect(-6.4, 23.4, 6.4, 31), rect(-0.5, 23, 0.5, 24)]), 4);
    } else if (who.clothes === "vest") {
      add("Colete", "#F07A1E", subtract([twin([[0, 60.6], [6, 61.2], [13.4, 58], [13, 50], [13.6, 40], [13.4, 26], [13.4, 26], [0, 25]])], [normalize([[-5, 63], [5, 63], [0.7, 48], [0.7, 10], [-0.7, 10], [-0.7, 48]])]), 3);
      add("Faixa", "#F7E463", [rect(-13.4, 36, -0.8, 39), rect(0.8, 36, 13.4, 39), rect(-10.6, 39, -7.8, 58.4), rect(7.8, 39, 10.6, 58.4)].flatMap((poly) => intersect([poly], [twin([[0, 60.6], [6, 61.2], [13.4, 58], [13, 50], [13.6, 40], [13.4, 26], [13.4, 26], [0, 25]])])), 4);
    } else add("Detalhe", who.detail, subtract([twin([[0, 57], [5.4, 60.6], [7.6, 60.6], [0, 53.4]])], [rect(-0.01, 0, 0.01, 1)]), 3);
  }
  // ---- Cabeça ----
  add("Pele", skin, union([...oval(0, HEAD, R * 2, R * 2.06), ...circle(6.6, -R, HEAD - 2), ...circle(6.6, R, HEAD - 2)]), 3);
  if (who.beard) add("Barba", HAIR_TONE[who.hairTone][1] as SlabColor, subtract(intersect(offset(oval(0, HEAD, R * 2, R * 2.06), 0.9), [twin([[0, HEAD - 5], [6, HEAD - 5.4], [12, HEAD - 3], [18, HEAD + 2], [22, HEAD - 2], [19, HEAD - 26], [0, HEAD - 28]])]), oval(0, HEAD - 9.6, 9, 3.8)), 4);
  add("Cabelo", tone, front, 4);
  if (extra) add("Cabelo", tone, extra, 2);
  add("Rosto", "#251A1C", union([...oval(-6.4, HEAD - 0.6, 3.6, 4.6), ...oval(6.4, HEAD - 0.6, 3.6, 4.6), ...limb(who.beard ? [[-3, HEAD - 9.4], [0, HEAD - 10.4], [3, HEAD - 9.4]] : [[-5, HEAD - 8], [-2.6, HEAD - 10], [0, HEAD - 10.6], [2.6, HEAD - 10], [5, HEAD - 8]], 1.5)]), 4.6);
  if (!who.beard) add("Bochecha", "#EE8F86", [...oval(-10.8, HEAD - 6, 5, 3.4), ...oval(10.8, HEAD - 6, 5, 3.4)], 4);
  if (who.glasses) add("Óculos", "#251A1C", union([...[-1, 1].flatMap((side) => subtract(circle(10.4, side * 6.6, HEAD - 0.6), circle(7.6, side * 6.6, HEAD - 0.6))), rect(-1.6, HEAD - 0.9, 1.6, HEAD + 0.7), rect(-17, HEAD - 0.6, -11.4, HEAD + 0.9), rect(11.4, HEAD - 0.6, 17, HEAD + 0.9)]), 5.2);
  if (who.clothes === "bride") add("Tiara", "#FFFFFF", Array.from({ length: 7 }, (_, i) => dot(2.1, Math.sin((i - 3) * 0.24) * (R + 0.6), HEAD + Math.cos((i - 3) * 0.24) * (R + 0.6), 16)), 5);
  if (!kid) return out;
  // Criança: corpo a 62%, cabeça a 80%, com o pescoço no mesmo lugar.
  const face = new Set(["Cabelo", "Rosto", "Bochecha", "Óculos", "Barba", "Tiara"]);
  const down = (polys: Poly[]) => transform(polys, 0.6, 0, 0, 0);
  const crown = (polys: Poly[]) => transform(polys, 0.78, 0, 0, 60 * 0.6 - 60 * 0.78 - 1);
  return out.map((layer) => {
    const isHead = face.has(layer.part) || (layer.part === "Pele" && layer.step === 3 && who.clothes !== "bride");
    return { ...layer, region: isHead ? crown(layer.region) : down(layer.region) };
  });
}

/** As camadas no lugar, viradas em fatias de relevo sobre uma chapa de `base` mm. */
export const standing = (layers: Layer[], x: number, y: number, scale: number): Layer[] => layers.map((layer) => ({ ...layer, region: moved(transform(layer.region, scale, 0, 0, 0), x, y) }));

/** Empilha as camadas: a de cima cobre a de baixo, e cada degrau sobe `rise` mm a partir de `z`. Nada fica no ar. */
export function reliefOf(layers: Layer[], z: number, rise: number): Slab[] {
  const levels = [...new Set(layers.map((layer) => layer.step))].sort((a, b) => a - b);
  // Quem está por cima manda na cor, do degrau 0 até o dela.
  const seen: { layer: Layer; region: Poly[] }[] = [];
  let covered: Poly[] = [];
  for (const layer of [...layers].reverse().sort((a, b) => b.step - a.step)) {
    const region = subtract(layer.region, covered);
    if (region.length) seen.push({ layer, region });
    covered = unite(covered, layer.region);
  }
  return seen.map(({ layer, region }) => ({ part: layer.part, color: layer.color, region: offset(offset(region, -0.05), 0.06), z0: z, z1: z + (levels.indexOf(layer.step) + 1) * rise }));
}
export const outlineOf = (layers: Layer[], margin: number): Poly[] => offset(offset(union(layers.flatMap((layer) => layer.region)), margin + 1.2), -1.2);

const toned = (tones: Record<string, readonly [string, string]>) => Object.fromEntries(Object.entries(tones).map(([key, [label]]) => [key, label]));
/** Os ajustes de uma pessoa na bancada. `at` é o começo do nome de cada ajuste. */
export const personFields = (at: string, name: string, when?: (params: Record<string, number | boolean | string>) => boolean): Field[] => [
  choice(`${at}Clothes`, `${name}: roupa`, CLOTHES, { when }),
  choice(`${at}Hair`, `${name}: cabelo`, HAIRS, { when }),
  choice(`${at}Tone`, `${name}: cor do cabelo`, toned(HAIR_TONE), { when }),
  choice(`${at}Skin`, `${name}: pele`, toned(SKINS_TONE), { when }),
  { kind: "toggle", key: `${at}Beard`, label: "Barba", when },
  { kind: "toggle", key: `${at}Glasses`, label: "Óculos", when },
];
export const personOf = (params: Record<string, number | boolean | string>, at: string, cloth: SlabColor, detail: SlabColor): Person => ({
  hair: String(params[`${at}Hair`]) as Hair,
  hairTone: String(params[`${at}Tone`]) as Person["hairTone"],
  skin: String(params[`${at}Skin`]) as Person["skin"],
  clothes: String(params[`${at}Clothes`]) as Clothes,
  beard: params[`${at}Beard`] === true,
  glasses: params[`${at}Glasses`] === true,
  cloth,
  detail,
});
