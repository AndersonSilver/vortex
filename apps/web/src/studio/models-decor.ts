/**
 * Conjuntos decorativos: bandeja com a palavra em pé, a segunda palavra em cursiva por cima e um
 * vasinho, cruz ou outra peça ao lado. E a gaveta discreta, da mesma família de acabamento.
 *
 * Cada cor é uma peça solta que imprime sozinha, sem suporte: a cursiva encaixa num rebaixo da
 * palavra e cada letra, vaso ou cruz entra num encaixe próprio no piso da bandeja, sem barra embaixo.
 */
import { fitted, moved, rr, sheet, soft } from "./bits";
import { bulge, EDGES, edged, FORMS, pot, SKINS, smoothly, solidPart, sprig, SPRIGS } from "./ceramics";
import { iconOutline, objectOutline, type Design, type DesignObject, type DesignPreset } from "./design";
import { area, boundsOf, bridges, intersect, normalize, offset, rect, subtract, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, EMPTY, field, moods, NO_SUPPORT, num, on, paint, textAt, type Built, type BuiltObject, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { ANTON, LOBSTER } from "./models-mug";
import { color, cutWarning, FREDOKA, LILITA, PACIFICO } from "./models-school";
import { grooves, noBorder, RAIL, slidingPlate, UPPER } from "./school-bits";
import { filled } from "./daily-bits";

type Face = { name: string; url: string };
const library = (name: string, file: string): Face => ({ name, url: `/fonts/biblioteca/${file}.ttf` });
export const MONT = library("Montserrat", "Montserrat-800");
export const PLAYFAIR = library("Playfair Display", "PlayfairDisplay-900");
export const SPARTAN = library("League Spartan", "LeagueSpartan-800");
const YELLOW = library("Yellowtail", "Yellowtail-400");
const SWASH = library("Sansita Swashed", "SansitaSwashed-800");

// ---- Frase ----

/** Palavra que apresenta a outra: fica pequena, em cursiva, e a seguinte é a grande. */
const LEADS = new Set(["família", "familia", "casa", "vovó", "vovô", "mamãe", "papai", "doce", "nossa", "nosso", "meu", "minha", "dr.", "dra.", "dr", "dra", "studio", "ateliê", "espaço", "prof.", "profª"]);
const leads = (phrase: string) => LEADS.has(phrase.split(" ")[0].toLocaleLowerCase("pt-BR"));
interface Pair { big: Face; small: Face; lower?: boolean; /** A cursiva encosta no alto da palavra, sem cruzar as letras: o nome continua legível de longe. */ above?: boolean }
/**
 * Reparte a frase: uma palavra em bloco e o resto em cursiva por cima. "Lar doce lar" vira duas linhas
 * com a do meio atravessada. A primeira peça do desenho é sempre a do bloco.
 */
function arrange(value: string, { big, small, lower, above }: Pair): DesignObject[] {
  const words = value.trim().split(/\s+/).filter(Boolean);
  const loud = (word: string) => (lower ? word : UPPER(word));
  const long = (word: string, size: number) => size * ([...word].length * 0.66 + 0.1);
  const size = (word: string, most = 44) => Math.min(most, 112 / ([...word].length * 0.66 + 0.1));
  const script = (phrase: string, wide: number, high: number) => Math.min(high, (wide * 1.04) / ([...phrase].length * 0.4 + 0.2));
  const last = words.length - 1;
  if (last < 1) return [textAt(big, loud(words[0] ?? ""), 0, 0, size(words[0] ?? ""))];
  if (last > 1 && words[0].toLocaleLowerCase("pt-BR") === words[last].toLocaleLowerCase("pt-BR")) {
    const k = size(words[0], 34);
    const middle = words.slice(1, -1).join(" ");
    return [textAt(big, loud(words[0]), 0, k * 0.47, k), textAt(big, loud(words[last]), 0, -k * 0.47, k), textAt(small, middle, 0, 0, script(middle, long(words[0], k), k * 1.05))];
  }
  const led = leads(words[0]);
  // "Casa da Vovó": o "da" vai junto de "Casa", e a palavra grande fica sozinha.
  const turn = led && last > 1 && /^(d[aeo]s?|e)$/i.test(words[1]) ? 2 : 1;
  const [main, rest] = led ? [words.slice(turn).join(" "), words.slice(0, turn).join(" ")] : [words[0], words.slice(1).join(" ")];
  const k = size(main);
  const wide = Math.max(long(main, k), 62);
  return led || above ? [textAt(big, loud(main), 0, 0, k), textAt(small, rest, 0, k * 0.42, script(rest, wide * 0.7, k * 0.62))] : [textAt(big, loud(main), 0, 0, k), textAt(small, rest, 0, -k * 0.34, script(rest, wide * 0.92, k * 0.66))];
}
const same = (one: DesignObject, first: DesignObject) => one === first || (one.kind === "text" && first.kind === "text" && one.fontUrl === first.fontUrl && Math.abs(one.size / first.size - 1) < 0.12);

const gentle = (word: string) => (word === UPPER(word) ? word.toLocaleLowerCase("pt-BR").replace(/(^|\s)(\S)/g, (_, gap: string, letter: string) => gap + UPPER(letter)) : word);
/** A frase de volta, na ordem em que foi digitada: o campo da bancada mostra ela inteira. */
function phraseOf({ objects }: Design): string | null {
  const texts = objects.flatMap((object) => (object.kind === "text" ? [object] : []));
  if (!texts.length) return null;
  const main = texts.filter((object) => same(object, texts[0]));
  const rest = texts.filter((object) => !main.includes(object)).map((object) => object.text).join(" ");
  const loud = gentle(main[0].text);
  if (!rest) return main.map((object) => gentle(object.text)).join(" ");
  if (main.length > 1) return `${loud} ${rest} ${main[1].text.toLocaleLowerCase("pt-BR")}`;
  return leads(rest) ? `${rest} ${loud}` : `${loud} ${rest}`;
}

/** Une as ilhas de uma palavra: acento, pingo e letra solta ficam presos por pontes. */
const joined = (polys: Poly[], width: number): Poly[] => { const whole = union(polys); return whole.length > 1 ? unite(whole, bridges(whole, width)) : whole; };

/** Quanto cada letra, vaso e cruz entra no piso da bandeja, em mm. */
export const DEEP = 2.2;
const wideOf = (polys: Poly[]) => polys.reduce((sum, poly) => { const box = boundsOf([poly])!; return sum + box.maxX - box.minX; }, 0);
/**
 * Prende só o que ficaria no ar: acento, pingo e a linha de cima da frase. Letra que pisa no chão
 * continua solta, com o encaixe dela.
 */
function grounded(polys: Poly[], width: number): Poly[] {
  let parts = union(polys);
  const stands = (poly: Poly) => wideOf(intersect([poly], [rect(-500, -DEEP, 500, 0)])) >= 3;
  for (let turn = 0; turn < 40 && parts.length > 1; turn++) {
    const loose = parts.find((poly) => !stands(poly));
    if (!loose) break;
    const own = boundsOf([loose])!;
    const away = (poly: Poly) => { const box = boundsOf([poly])!; return Math.hypot(Math.max(0, box.minX - own.maxX, own.minX - box.maxX), Math.max(0, box.minY - own.maxY, own.minY - box.maxY)); };
    const near = parts.filter((poly) => poly !== loose).sort((a, b) => away(a) - away(b)).slice(0, 4);
    const ties = near.map((poly) => bridges([poly, loose], width)).sort((a, b) => area(a) - area(b));
    parts = unite(parts, ties[0]);
  }
  return parts;
}

/** Cedilha desenhada solta se junta à letra de cima. */
function tied(polys: Poly[], base: number, high: number): Poly[] {
  let parts = union(polys);
  for (let turn = 0; turn < 12; turn++) {
    const tail = parts.find((poly) => boundsOf([poly])!.maxY < base + high * 0.2);
    if (!tail) break;
    const own = boundsOf([tail])!;
    const above = parts.filter((poly) => poly !== tail).sort((a, b) => { const [one, two] = [boundsOf([a])!, boundsOf([b])!]; const mid = (own.minX + own.maxX) / 2; return Math.abs((one.minX + one.maxX) / 2 - mid) - Math.abs((two.minX + two.maxX) / 2 - mid); })[0];
    if (!above) break;
    const next = unite(parts, bridges([above, tail], 2));
    if (next.length >= parts.length) break;
    parts = next;
  }
  return parts;
}
/**
 * Encolhe na altura a letra que passa da linha de escrita, com o alto no lugar: o Ç e o g pisam junto
 * das outras. Letra solta encolhe inteira; na cursiva emendada só o trecho dela, com passagem suave.
 */
function squared(polys: Poly[], base: number, high: number): Poly[] {
  const under = Math.max(1, high * 0.1);
  const apart = union(polys.map((poly) => {
    const box = boundsOf([poly])!;
    if (box.minY > base - under || box.maxX - box.minX > high * 1.5) return poly;
    const k = (box.maxY - base) / (box.maxY - box.minY);
    const ring = (points: Point[]): Point[] => points.map(([x, y]) => [x, box.maxY - (box.maxY - y) * k]);
    return { outer: ring(poly.outer), holes: poly.holes.map(ring) };
  }));
  const [pad, fade] = [high * 0.1, high * 0.22];
  const tails = intersect(apart, [rect(-500, -500, 500, base - under)]).map((poly) => {
    const box = boundsOf([poly])!;
    const [from, to] = [box.minX - pad, box.maxX + pad];
    const top = boundsOf(intersect(apart, [rect(from, base, to, 500)]))?.maxY ?? base + high;
    return { from, to, top, k: (top - base) / (top - box.minY) };
  });
  if (!tails.length) return apart;
  const warp = ([x, y]: Point): Point => {
    const pull = tails.map(({ from, to, top, k }) => {
      const near = Math.min(1, Math.max(0, 1 - Math.max(from - x, x - to, 0) / fade));
      return y < top ? (top - y) * (1 - k) * near * near * (3 - 2 * near) : 0;
    });
    return [x, y + Math.max(...pull)];
  };
  // Reta comprida ganha pontos no meio, para a passagem não sair quebrada.
  const ring = (points: Point[]): Point[] => points.flatMap(([x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length];
    const parts = Math.max(1, Math.ceil(Math.hypot(nx - x, ny - y) / 0.8));
    return Array.from({ length: parts }, (_, n) => warp([x + ((nx - x) * n) / parts, y + ((ny - y) * n) / parts]));
  });
  return union(apart.map((poly) => ({ outer: ring(poly.outer), holes: poly.holes.map(ring) })));
}
/** Linha de escrita: a altura mais baixa em que a palavra já tem metade da largura de traço. */
function baseline(polys: Poly[], high: number): number {
  const box = boundsOf(polys);
  if (!box) return 0;
  const step = high * 0.02;
  const dense = Array.from({ length: 30 }, (_, i) => area(intersect(polys, [rect(-500, box.minY + i * step, 500, box.minY + (i + 1) * step)])));
  const first = dense.findIndex((value) => value >= Math.max(...dense) * 0.5);
  const rough = box.minY + Math.max(0, first - 1) * step;
  // Letra solta diz melhor onde pisa: vale o pé da maioria.
  const feet = polys.map((poly) => boundsOf([poly])!.minY).filter((y) => Math.abs(y - rough) < high * 0.08).sort((a, b) => a - b);
  return feet[Math.floor(feet.length / 2)] ?? rough;
}

interface Words {
  main: Poly[];
  /** Só as letras, sem as pontes dos acentos. */
  letters: Poly[];
  over: Poly[];
  /** Um encaixe por letra: onde ela entra no piso, de -DEEP a 0. */
  feet: [from: number, to: number][];
  /** As duas partes do jeito que estão no editor, sem ajuste de tamanho: é o que a mesa dele mostra. */
  face: { main: Poly[]; over: Poly[] };
  design: Design;
}
/**
 * O desenho na escala certa, com as letras em pé direto no piso: cada uma entra `DEEP` mm num
 * encaixe só dela, sem barra embaixo. A cursiva aparece a partir de `show`.
 */
export function standingWords(design0: Design, wide: number, tall: number, show: number, bold: number): Words {
  const first = design0.objects[0];
  const split = ({ objects }: Design) => {
    const main = union(objects.filter((object) => same(object, objects[0])).flatMap(objectOutline));
    return { main, over: union(objects.filter((object) => !same(object, objects[0])).flatMap(objectOutline)) };
  };
  if (!first) return { main: [], letters: [], over: [], feet: [], face: { main: [], over: [] }, design: design0 };
  const sized = filled(design0, wide, tall + DEEP, 0, 0, 2.2);
  const plain = split(design0);
  const k = sized.objects[0].size / first.size || 1;
  const raw = split(sized);
  // A linha de escrita é onde a maioria das letras grandes se apoia: cedilha e perna de g passam dela.
  const boxes = raw.main.map((poly) => boundsOf([poly])!);
  const high = Math.max(...boxes.map((box) => box.maxY - box.minY), 1);
  const line = baseline(raw.main, high);
  const whole = boundsOf([...raw.main, ...raw.over]);
  const center = whole ? (whole.minX + whole.maxX) / 2 : 0;
  // Voltinha de maiúscula só afunda no piso; cedilha e perna de g precisam aparecer.
  const tailed = design0.objects.some((object) => object.kind === "text" && same(object, first) && /[gjpqyç]/i.test(object.text.replace(/[GJPQY]/g, "")));
  const up = -DEEP - line;
  const design: Design = { ...sized, objects: sized.objects.map((object) => ({ ...object, x: object.x - center, y: object.y + up })) };
  const at = split(design);
  const hang = boundsOf(at.over);
  // Perna de f, g ou p pode sumir atrás da borda: quem precisa aparecer é a linha de escrita.
  const legs = design.objects.some((object) => object.kind === "text" && !same(object, design.objects[0]) && /[fgjpqyç]/i.test(object.text));
  const low = hang && legs ? show - (hang.maxY - hang.minY) * 0.24 : show;
  if (hang && hang.minY < low) at.over = moved(at.over, 0, Math.min(high * 0.5, low - hang.minY));
  const inked = union(offset(tailed ? squared(tied(at.main, -DEEP, high), -DEEP, high) : at.main, bold * 0.3));
  const letters = intersect(inked, [rect(-500, -DEEP, 500, 500)]);
  const main = grounded(letters, 2.2);
  const feet = intersect(main, [rect(-500, -DEEP, 500, 0)]).map((poly): [number, number] => { const box = boundsOf([poly])!; return [box.minX, box.maxX]; });
  return { main, letters, over: joined(offset(at.over, bold), 1.8), feet, face: { main: offset(plain.main, (bold * 0.3) / k), over: offset(plain.over, bold / k) }, design };
}

// ---- Peça do lado ----

const SIDES = { vase: "Vasinho", cross: "Cruz", heart: "Coração", house: "Casinha", candle: "Porta-vela", pot: "Porta-canetas", none: "Nada" } as const;
const CROSSES = { plain: "Lisa", lined: "Com frisos", open: "Vazada", soft: "Pontas redondas" } as const;
const is = (...kinds: string[]) => (params: Params) => kinds.includes(String(params.side));
/** Contorno e riscos de cada peça que imprime deitada, com o pé em y = 0. */
function emblem(params: Params, h: number): { region: Poly[]; lines: Poly[]; foot: number } {
  if (params.side === "cross") {
    const [w, t] = [h * 0.56, h * 0.15];
    const at = h * 0.68;
    const beams = unite([rect(-t / 2, 0, t / 2, h)], [rect(-w / 2, at - t / 2, w / 2, at + t / 2)]);
    const kind = String(params.cross);
    if (kind === "soft") {
      const ends: Point[] = [[0, h - t * 0.5], [-w / 2 + t * 0.5, at], [w / 2 - t * 0.5, at]];
      return { region: soft(unite(beams, ends.flatMap(([x, y]) => circle(t * 1.22, x, y))), 0.5, 2), lines: [], foot: t };
    }
    const region = soft(beams, 1.2, 0.6);
    if (kind === "open") return { region: subtract(region, intersect(offset(beams, -2.6), [rect(-h, t, h, h)])), lines: [], foot: t };
    if (kind === "lined") return { region, lines: subtract(offset(beams, -t * 0.24), offset(beams, -t * 0.24 - 0.9)), foot: t };
    return { region, lines: [], foot: t };
  }
  if (params.side === "heart") {
    const heart = fitted(iconOutline("heart"), h * 0.84, h * 0.84, 0, h * 0.56);
    const low = boundsOf(heart)!.minY;
    const inner = offset(heart, -4.4);
    return { region: unite(subtract(heart, inner), normal([[-7, 0], [7, 0], [4, low + 7], [-4, low + 7]])), lines: [], foot: 14 };
  }
  const w = h * 0.62;
  const wall = h * 0.58;
  const body = unite([normalize([[-w / 2, 0], [w / 2, 0], [w / 2, wall], [0, h], [-w / 2, wall]])], [rect(w * 0.2, wall, w * 0.36, h * 0.93)]);
  const heart = fitted(iconOutline("heart"), w * 0.3, w * 0.3, 0, wall * 0.98);
  const door = unite([rect(-w * 0.13, 0, w * 0.13, wall * 0.4)], circle(w * 0.26, 0, wall * 0.4));
  return { region: subtract(soft(body, 1, 0), unite(heart, intersect(door, [rect(-w, 3.2, w, h)]))), lines: [], foot: w };
}
const normal = (points: Point[]): Poly[] => [normalize(points)];

export const slab = (part: string, color: Slab["color"], region: Poly[], z0: number, z1: number): Slab => ({ part, color, region, z0, z1 });
/** Peça deitada de quina quebrada, com riscos finos na face de cima. */
const cut = (part: string, tone: Slab["color"], region: Poly[], thick: number, lines: Poly[] = [], deep = 0.6): Slab[] =>
  lines.length ? [...sheet(part, tone, region, 0, thick - deep, { edge: 0 }), slab(part, tone, subtract(offset(region, -0.3), lines), thick - deep, thick)] : sheet(part, tone, region, 0, thick);

// ---- Bandeja ----

const TRAYS = { oval: "Oval", soft: "Retângulo macio", ellipse: "Elipse", bone: "Cintura" } as const;
export function trayShape(kind: string, long: number, wide: number): Poly[] {
  if (kind === "soft") return rr(long, wide, 9);
  if (kind === "ellipse") return normal(Array.from({ length: 160 }, (_, i): Point => { const a = (i / 160) * Math.PI * 2; const e = 0.72; return [(long / 2) * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** e, (wide / 2) * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** e]; }));
  if (kind === "bone") return normal(Array.from({ length: 200 }, (_, i): Point => { const a = (i / 200) * Math.PI * 2; const x = (long / 2) * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.62; return [x, (wide / 2) * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.62 * (0.86 + 0.14 * Math.cos((x / long) * Math.PI * 4 - Math.PI * 0.35))]; }));
  return rr(long, wide, wide / 2 - 0.01);
}

// ---- O conjunto ----

/** Bandeja, palavra, cursiva, peça do lado, ramo. */
const SETS: Record<string, string[]> = {
  "Mármore e dourado": ["#EDEBE6", "#EDEBE6", "#C48A36", "#EDEBE6", "#C48A36"], "Preto e dourado": ["#24262D", "#24262D", "#C9963F", "#24262D", "#C9963F"],
  "Dourado e branco": ["#F4F1EA", "#C48A36", "#F4F1EA", "#C48A36", "#F4F1EA"], "Branco e preto": ["#F1EEE7", "#24262D", "#C9963F", "#24262D", "#C9963F"], "Areia e terracota": ["#E6D7C0", "#E6D7C0", "#B8613C", "#B8613C", "#8A6A4A"], "Verde sálvia": ["#F3F0E8", "#8FA58A", "#F3F0E8", "#F3F0E8", "#5F7A5A"],
  "Rosa antigo": ["#F6EFEA", "#D9A5A0", "#F6EFEA", "#D9A5A0", "#9C6B5E"], "Madeira clara": ["#C9A06C", "#F7F4EC", "#C9A06C", "#F7F4EC", "#7C8F5E"], Uva: ["#EFEAF8", "#6B3FD1", "#EFEAF8", "#6B3FD1", "#B79BEA"],
};
const KEYS = ["colorA", "colorB", "colorC", "colorD", "colorE"] as const;
const PAIRS: [string, Pair][] = [
  ["Moderno", { big: MONT, small: PACIFICO }], ["Clássico", { big: PLAYFAIR, small: YELLOW }], ["Cartaz", { big: ANTON, small: PACIFICO }], ["Arredondado", { big: LILITA, small: PACIFICO }],
  ["Fofo", { big: FREDOKA, small: LOBSTER, lower: true }], ["Geométrico", { big: SPARTAN, small: SWASH }], ["Cursiva em bloco", { big: PACIFICO, small: PACIFICO, lower: true }],
];
interface SetSpec { label: string; summary: string; pair: Pair; mood: string; defaults: Params; notes?: string[] }
const REST: Params = { side: "vase", place: "left", form: "bottle", skin: "ribs", sprig: "wheat", stems: 3, cross: "plain", tray: "oval", edge: "flutes", plain: true, long: 176, wide: 54, rim: 5, tall: 42, thick: 12, high: 58, reach: 74, bold: 0.5, loose: 0.25, ghost: false };

function decor(spec: SetSpec): StudioModel {
  const own: DesignPreset[] = PAIRS.map(([name, pair]) => ({ key: name, label: name, objects: ({ text: value }) => arrange(value, { ...pair, above: spec.pair.above }) }));
  const [a, b, c, d, e] = SETS[spec.mood];
  const defaults: Params = { ...REST, ...spec.defaults, colorA: a, colorB: b, colorC: c, colorD: d, colorE: e };
  const look = (params: Params) => emblem({ ...defaults, ...params }, 60);
  return {
    label: spec.label,
    summary: spec.summary,
    formats: null,
    usesBorder: false,
    elevation: 0.16,
    azimuth: -0.16,
    canvas: 150,
    maxNames: 3,
    presets: { size: 110, keep: () => false, own },
    defaults,
    groups: [
      {
        label: "Peça do lado",
        open: true,
        fields: [
          choice("side", "O que fica ao lado", SIDES),
          choice("place", "De que lado", { left: "Esquerda", right: "Direita" }, { when: (params) => params.side !== "none" }),
          choice("form", "Formato do vaso", Object.fromEntries(Object.entries(FORMS).map(([key, [name]]) => [key, name])), { when: is("vase") }),
          choice("skin", "Textura", SKINS, { when: is("vase", "candle", "pot") }),
          choice("cross", "Cruz", Object.fromEntries(Object.entries(CROSSES).map(([key, name]) => [key, [name, () => { const one = look({ side: "cross", cross: key }); return subtract(one.region, one.lines); }]])) as Record<string, [string, () => Poly[]]>, { when: is("cross") }),
          choice("sprig", "Ramo", Object.fromEntries(Object.entries(SPRIGS).map(([key, name]) => [key, key === "none" ? name : [name, () => { const one = sprig(key, 70); return subtract(one.solid, one.veins); }]])) as Record<string, string | [string, () => Poly[]]>, { when: is("vase", "cross") }),
          field("stems", "Quantos ramos", [1, 5, 1], "Cada um imprime deitado e espeta no vaso.", { unit: "", when: (params) => params.side === "vase" && params.sprig !== "none" }),
        ],
      },
      { label: "Bandeja", open: true, fields: [choice("tray", "Formato", Object.fromEntries(Object.entries(TRAYS).map(([key, name]) => [key, [name, () => trayShape(key, 170, 54)]])) as Record<string, [string, () => Poly[]]>), choice("edge", "Borda", EDGES)] },
      { label: "Cores", open: true, fields: [moods([...KEYS], SETS), color("colorA", "Bandeja"), color("colorB", "Palavra"), color("colorC", "Cursiva"), color("colorD", "Peça do lado", "", (params) => params.side !== "none"), color("colorE", "Ramo", "", (params) => is("vase", "cross")(params) && params.sprig !== "none")] },
      {
        label: "Medidas",
        fields: [
          field("long", "Comprimento da bandeja", [110, 250, 2], "Até 176 mm cabe na mesa de 180 mm."), field("wide", "Largura da bandeja", [40, 90, 1]), field("rim", "Altura da borda", [3, 30, 1]),
          field("tall", "Altura da palavra", [20, 80, 1], "É o limite: palavra comprida encolhe para caber."), field("thick", "Espessura da palavra", [6, 20, 1]),
          field("high", "Altura da peça do lado", [35, 120, 1], undefined, { when: (params) => params.side !== "none" }), field("reach", "Altura do ramo", [40, 150, 2], undefined, { when: (params) => is("vase", "cross")(params) && params.sprig !== "none" }),
          field("bold", "Engrossar a cursiva", [0, 1.4, 0.1], "Letra muito fina quebra. Aumente se ela vier magra."), field("loose", "Folga dos encaixes", [0.1, 0.5, 0.05], "Não entrou? Aumente."),
        ],
      },
    ],
    defaultDesign: (_, value) => ({ format: { kind: "bar", size: 110 }, objects: arrange(value, spec.pair), border: noBorder }),
    phrase: phraseOf,
    rename: (design, name) => {
      const first = design.objects.find((object) => object.kind === "text");
      const other = design.objects.find((object) => object.kind === "text" && first && !same(object, first));
      const big = first?.kind === "text" ? { name: first.fontName, url: first.fontUrl } : spec.pair.big;
      const small = other?.kind === "text" ? { name: other.fontName, url: other.fontUrl } : spec.pair.small;
      const lower = first?.kind === "text" && first.text !== UPPER(first.text);
      return { ...design, objects: arrange(name, { big, small, lower, above: spec.pair.above }) };
    },
    build(design0, params): Built {
      const [L, D, rim, T, loose] = [num(params, "long"), num(params, "wide"), num(params, "rim"), num(params, "thick"), num(params, "loose")];
      const F = 3.2;
      const side = String(params.side);
      const H = num(params, "high");
      const wall = 2.2;
      const dir = params.place === "right" ? 1 : -1;
      // ---- O que fica do lado ----
      const round = side === "vase" || side === "candle" || side === "pot";
      const high = side === "candle" ? Math.min(H, 42) : H;
      const shape = smoothly(FORMS[side === "vase" ? String(params.form) : "tube"][1]);
      const most = D / 2 - wall - 3.4;
      const R = side === "vase" ? Math.min(most, high * 0.4) : side === "candle" ? Math.min(most, 23.5) : Math.min(most, high * 0.3);
      const flat = side === "none" || round ? null : emblem(params, H);
      const half = side === "none" ? 0 : round ? R * 1.06 : (boundsOf(flat!.region)!.maxX - boundsOf(flat!.region)!.minX) / 2;
      const sideX = dir * (L / 2 - Math.max(D / 2, half + wall + (round ? 5 : 9)) - (round ? 0 : 1));
      // ---- Palavra ----
      const [near, far] = side === "none" ? [-(L / 2 - 15), L / 2 - 15] : [dir * sideX - half - 4, L / 2 - 9];
      const room = side === "none" ? far - near : near + far;
      const midX = side === "none" ? 0 : -dir * (far - room / 2);
      const words = standingWords(design0, room, num(params, "tall"), rim * 0.6, num(params, "bold"));
      const { main, over } = words;
      // As pontes dos acentos ficam recuadas: de frente só se leem as letras.
      const front = words.letters;
      const back = T * 0.55;
      const held = over.length ? area(intersect(over, front)) / area(over) : 1;
      const sunk = over.length ? 1.2 : 0;
      const seat = offset(over, 0.22);
      // Lasca mais fina que o bico, entre o rebaixo e a beira da letra, some: ela imprimiria no ar.
      const sturdy = (region: Poly[]) => intersect(offset(offset(region, -0.45), 0.46), region);
      const rest = sunk ? sturdy(subtract(front, seat)) : front;
      const word: Slab[] = clean([
        ...sheet("Palavra", "b", main, 0, back, { edge: 0 }),
        slab("Palavra", "b", front, back, T - Math.max(sunk, 0.4)),
        ...(sunk ? [slab("Palavra", "b", rest, T - sunk, T - 0.4)] : []),
        slab("Palavra", "b", sunk ? sturdy(intersect(offset(front, -0.4), rest)) : offset(front, -0.4), T - 0.4, T),
      ]);
      const script = clean([slab("Cursiva", "c", offset(over, -0.25), 0, 0.4), slab("Cursiva", "c", over, 0.4, 2.6), slab("Cursiva", "c", offset(over, -0.3), 2.6, 3)]);
      // ---- Bandeja ----
      const swell = 2 * bulge(String(params.edge));
      const plan = trayShape(String(params.tray), L - swell, D - swell);
      const skirt = edged(plan, String(params.edge));
      const inner = offset(plan, -wall);
      const slots: Poly[] = [
        ...words.feet.map(([from, to]) => rect(midX + from - loose, -T / 2 - loose, midX + to + loose, T / 2 + loose)),
        ...(round ? circle((R * shape(0) + loose + 0.2) * 2, sideX, 0) : flat ? [rect(sideX - flat.foot / 2 - loose, -5 - loose, sideX + flat.foot / 2 + loose, 5 + loose)] : []),
      ];
      const pits = (region: Poly[]) => subtract(region, slots);
      const tray = clean([
        slab("Bandeja", "a", offset(skirt, -0.3), 0, 0.4), slab("Bandeja", "a", skirt, 0.4, F - DEEP), slab("Bandeja", "a", pits(skirt), F - DEEP, F),
        slab("Bandeja", "a", subtract(skirt, inner), F, F + rim - 0.5), slab("Bandeja", "a", subtract(offset(skirt, -0.4), offset(inner, 0.3)), F + rim - 0.5, F + rim),
      ]);
      // ---- Objetos ----
      const objects: BuiltObject[] = [{ name: "Palavra", slabs: word, shiftX: midX, shiftZ: -T / 2, tray: "b" }];
      if (script.length) objects.push({ name: "Cursiva", slabs: script, shiftX: midX, shiftZ: T / 2 - sunk, tray: "c", print: { brim: true } });
      objects.push({ name: "Bandeja", slabs: tray, lay: { y: -F, z: 0 }, tray: "a" });
      const warnings: string[] = [];
      const reach = num(params, "reach");
      const kind = String(params.sprig);
      if (round) {
        const shell = pot({ high, radius: (z) => R * shape(z / high), wall: side === "candle" ? 2.4 : 1.8, floor: 2, skin: String(params.skin), bold: 0.9 });
        objects.push({ name: SIDES[side as "vase"], slabs: [solidPart(SIDES[side as "vase"], "d", shell)], lay: { y: -DEEP, z: 0 }, shiftX: sideX, tray: "d" });
        if (side === "vase" && kind !== "none") {
          const count = num(params, "stems");
          const wide = kind === "palm" ? 1.35 : 1;
          // Da frente para trás: o do meio é o mais alto e os outros abrem para os lados.
          const spots = [[0, 1, 0, 0], [-1, 0.86, 4, -26], [1, 0.9, 2, 24], [-1.7, 0.7, -3, -40], [1.6, 0.74, -4, 42]].slice(0, count);
          const neck = R * Math.min(shape(0.84), shape(1)) - 3;
          spots.forEach(([lean, tall, deep, turn], i) => {
            const long = high * 0.9 + reach * tall * 0.78;
            const bend = lean * reach * 0.2 * wide + (count === 1 ? reach * 0.08 : 0);
            const one = sprig(kind, long, bend, Math.max(0.42, (high + 3) / long));
            objects.push({ name: `Ramo ${i + 1}`, slabs: clean(cut("Ramo", "e", one.solid, 2.4, one.veins)), turn: turn * 0.5, shiftX: sideX + Math.max(-neck, Math.min(neck, lean * 3)), shiftZ: deep - 1.2, tray: "e" });
          });
        }
      } else if (flat) {
        const foot = [rect(-flat.foot / 2, -DEEP, flat.foot / 2, 1)];
        objects.push({ name: SIDES[side as "cross"], slabs: clean(cut(SIDES[side as "cross"], "d", unite(flat.region, foot), 10, flat.lines, 0.8)), shiftX: sideX, shiftZ: -5, tray: "d" });
        if (side === "cross" && kind !== "none") {
          const one = sprig(kind, Math.min(reach, H * 0.9), H * 0.09, 0.3);
          objects.push({ name: "Ramo", slabs: clean(cut("Ramo", "e", one.solid, 2.4, one.veins)), shiftX: sideX - H * 0.03, shiftZ: 5, tray: "e" });
        }
      }
      if (!main.length) warnings.push(EMPTY);
      if (over.length && held < 0.22) warnings.push("A cursiva quase não encosta na palavra de trás. Aproxime as duas no editor, para ter onde colar.");
      if (boundsOf(skirt)!.maxX * 2 > 178) warnings.push("A bandeja passa da mesa de 180 mm. Use a de 256 mm ou diminua o comprimento.");
      const all = boundsOf([...main, ...over]) ?? { minX: -40, maxX: 40, minY: 0, maxY: 30 };
      const face = clean([slab("Palavra", "b", words.face.main, 0, T), slab("Cursiva", "c", words.face.over, T, T + 2)]);
      const top = Math.max(all.maxY, side === "none" ? 0 : side === "vase" && kind !== "none" ? high * 0.9 + reach * 0.78 : H);
      return {
        objects,
        warnings,
        notes: script.length ? ["A cursiva encaixa no rebaixo da palavra. Uma gota de cola instantânea em três ou quatro pontos segura."] : [],
        ground: -F,
        size: { width: L, height: top + F, depth: D },
        largest: { width: L, height: D },
        flat: face,
      };
    },
    printNotes: [
      "Cada cor sai numa placa só dela: não há troca de filamento no meio da peça.",
      "Palavra, cursiva, ramo e cruz imprimem deitados; bandeja e vasinho, em pé. " + NO_SUPPORT,
      "Cada letra entra direto no piso da bandeja, no encaixe do tamanho dela. Uma gota de cola em cada uma deixa firme.",
      "Preenchimento de 8% a 10% basta na palavra grossa: o que aparece é a parede.",
      "Filamento marmorizado (branco com pontinhos pretos) é o que dá a cara de pedra.",
      ...(spec.notes ?? []),
    ],
  };
}

const VASE_NOTE = "O vasinho é para ramo seco ou de plástico: não segura água.";
export const decorGratitude = decor({ label: "Conjunto decorativo Gratidão", summary: "Uma palavra só, grossa e em cursiva, com vasinho de losangos e folhagem numa bandeja oval canelada.", pair: { big: LOBSTER, small: PACIFICO, lower: true }, mood: "Mármore e dourado", defaults: { skin: "quilt", form: "ball", sprig: "eucalyptus", high: 54, place: "left", tall: 46 }, notes: [VASE_NOTE] });
export const decorGod = decor({ label: "Conjunto decorativo Deus é bom", summary: "A palavra em bloco, o resto da frase em cursiva dourada por cima e uma cruz com ramo de trigo.", pair: { big: MONT, small: PACIFICO }, mood: "Mármore e dourado", defaults: { side: "cross", cross: "soft", sprig: "wheat", high: 84, reach: 72 } });
export const decorFaith = decor({ label: "Conjunto decorativo Fé", summary: "Letras altas com a frase atravessada em dourado e cruz vazada ao lado.", pair: { big: ANTON, small: PACIFICO }, mood: "Dourado e branco", defaults: { side: "cross", cross: "lined", sprig: "olive", place: "right", high: 86, reach: 74, tall: 64, edge: "fine", tray: "soft" } });
export const decorHome = decor({ label: "Conjunto decorativo Lar doce lar", summary: "Duas linhas em bloco com a palavra do meio em cursiva, e um vasinho em espiral com trigo.", pair: { big: SPARTAN, small: PACIFICO }, mood: "Areia e terracota", defaults: { skin: "spiral", form: "ball", sprig: "wheat", high: 52, tall: 58 }, notes: [VASE_NOTE] });
export const decorLove = decor({ label: "Conjunto decorativo Amor", summary: "Letras redondas e gordinhas, com vaso de gomos e lavanda.", pair: { big: FREDOKA, small: LOBSTER, lower: true }, mood: "Rosa antigo", defaults: { skin: "waves", form: "bottle", sprig: "lavender", high: 62, tray: "ellipse", edge: "waves", place: "right" }, notes: [VASE_NOTE] });
export const decorPray = decor({ label: "Conjunto decorativo Ore e confie", summary: "Frase em dois tempos, com vaso facetado e ramo de oliveira.", pair: { big: MONT, small: YELLOW }, mood: "Verde sálvia", defaults: { skin: "facets", form: "tulip", sprig: "olive", high: 56, edge: "grooves", tray: "oval", bold: 0.7 }, notes: [VASE_NOTE] });
export const decorFamily = decor({ label: "Conjunto decorativo da família", summary: "O sobrenome em bloco, “família” em cursiva por cima e a casinha com coração na janela.", pair: { big: LILITA, small: PACIFICO }, mood: "Madeira clara", defaults: { side: "house", high: 62, edge: "pleats", tray: "soft", tall: 50 } });
export const decorDesk = decor({ label: "Conjunto de mesa com nome e profissão", summary: "O nome em pé, a profissão em cursiva e um porta-canetas canelado, para consultório, salão e recepção.", pair: { big: SPARTAN, small: PACIFICO, above: true }, mood: "Uva", defaults: { side: "pot", skin: "fine", high: 68, place: "right", edge: "fine", wide: 66, tall: 44 } });

// ---- Gaveta discreta ----

const PULLS = { tongue: "Lingueta", notch: "Recorte", both: "Os dois" } as const;
const BOXES: Record<string, string[]> = {
  "Osso e café": ["#EFE8DA", "#5B432C", "#EFE8DA", "#B58A5E"], "Branco e rosa": ["#F7F5F2", "#8C2F50", "#F7F5F2", "#F0B4C4"], "Sálvia e creme": ["#8FA58A", "#FFFFFF", "#8FA58A", "#F3EBDA"],
  "Carbono e uva": ["#2E313C", "#FFFFFF", "#2E313C", "#7A4FD0"], "Areia e terracota": ["#E6D7C0", "#7A3B22", "#E6D7C0", "#B8613C"], "Tudo branco": ["#F7F7F5", "#8A8F9C", "#F7F7F5", "#F7F7F5"],
};
export const discreetDrawer: StudioModel = {
  label: "Gaveta discreta com nome",
  summary: "Caixa canelada com gaveta que corre: guarda absorvente, remédio, maquiagem ou o que ninguém precisa ver. Com divisórias e o nome na frente.",
  formats: null,
  usesBorder: false,
  elevation: 0.42,
  azimuth: -0.5,
  canvas: 120,
  maxNames: 2,
  presets: { size: 90, keep: () => false, own: ([["Discreto", SPARTAN, 11], ["Cursiva", PACIFICO, 15], ["Redonda", FREDOKA, 14], ["Clássica", PLAYFAIR, 13]] as [string, Face, number][]).map(([name, font, size]) => ({ key: name, label: name, objects: ({ text: value }) => [textAt(font, value, 0, 0, size)] })) },
  defaults: { edge: "fine", pull: "tongue", cols: 2, rows: 1, wide: 116, high: 76, deep: 136, wall: 2, loose: 0.4, out: 62, relief: 0.8, ghost: true, pattern: "none", patternHeight: 0.4, patternTile: "", patternScale: 1, colorP: "#D9CDB8", colorA: "#EFE8DA", colorB: "#5B432C", colorC: "#EFE8DA", colorD: "#B58A5E" },
  groups: [
    { label: "Gaveta", open: true, fields: [{ kind: "toggle", key: "ghost", label: "Mostrar com coisas dentro", hint: "Só na tela." }, choice("pull", "Como puxa", PULLS), field("cols", "Divisões na largura", [1, 4, 1], undefined, { unit: "" }), field("rows", "Divisões no fundo", [1, 3, 1], undefined, { unit: "" }), field("out", "Mostrar aberta", [0, 100, 1], "Só na tela.")] },
    { label: "Acabamento", open: true, fields: [choice("edge", "Textura da caixa", EDGES)] },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorD"], BOXES), color("colorA", "Caixa"), color("colorC", "Frente"), color("colorB", "Nome"), color("colorD", "Gaveta")] },
    { label: "Medidas", fields: [field("wide", "Largura", [70, 240, 1], "Até 174 mm cabe na mesa de 180 mm."), field("high", "Altura", [40, 150, 1]), field("deep", "Fundo", [70, 240, 1]), field("wall", "Parede", [1.6, 3, 0.2]), field("loose", "Folga da gaveta", [0.2, 0.8, 0.05], "Prendeu? Aumente."), field("relief", "Altura do nome", [0.4, 1.6, 0.2])] },
  ],
  defaultDesign: (_, value) => ({ format: { kind: "bar", size: 90 }, objects: [textAt(SPARTAN, value, 0, 0, 11)], border: noBorder }),
  build(design0, params): Built {
    const [W, H, D, t, g] = [num(params, "wide"), num(params, "high"), num(params, "deep"), num(params, "wall"), num(params, "loose")];
    // ---- Caixa: imprime em pé sobre as costas, com a boca para cima ----
    const r = 7;
    const shape = rr(W, H, r, 0, H / 2);
    const skin = edged(shape, String(params.edge), (_, y) => (y < 1 ? 0 : 1));
    const hollow = rr(W - t * 2, H - t * 2, r - t, 0, H / 2);
    const vent = rr(Math.min(34, W * 0.3), 9, 4.5, 0, H / 2);
    const sleeve = clean([
      slab("Caixa", "a", subtract(offset(skin, -0.3), vent), 0, 0.4), slab("Caixa", "a", subtract(skin, vent), 0.4, t), slab("Caixa", "a", subtract(skin, hollow), t, D - 0.5), slab("Caixa", "a", subtract(offset(skin, -0.4), offset(hollow, 0.3)), D - 0.5, D),
    ]);
    // ---- Gaveta ----
    const [iw, ih] = [W - t * 2 - g * 2, H - t * 2 - g * 2];
    // A frente corre num trilho da gaveta: a placa tapa a boca da caixa.
    const plate = { w: iw - 9, h: ih - 1.2 };
    const long = D - t - RAIL.thick - 1.4;
    const frontY = -long / 2;
    const well = [num(params, "cols"), num(params, "rows")];
    const gap = 1.6;
    const [cw, cd] = [(iw - 2 * t - gap * (well[0] - 1)) / well[0], (long - 2 * t - gap * (well[1] - 1)) / well[1]];
    const cells = Array.from({ length: well[0] * well[1] }, (_, i) => { const [x, y] = [i % well[0], Math.floor(i / well[0])]; return rr(cw, cd, 2, -iw / 2 + t + cw / 2 + x * (cw + gap), -long / 2 + t + cd / 2 + y * (cd + gap)); }).flat();
    const body = rr(iw, long, 3);
    const pull = String(params.pull);
    const grip = pull === "notch" ? [] : soft(rr(Math.min(40, W * 0.34), 19, 4, 0, frontY - RAIL.thick - 5), 1);
    const dent = pull === "tongue" ? [] : rr(Math.min(36, W * 0.32), 22, 10.9, 0, plate.h);
    const back = dent.length ? [rect(-Math.min(36, W * 0.32) / 2, frontY - 1, Math.min(36, W * 0.32) / 2, frontY + t + 0.01)] : [];
    const sill = [rect(-plate.w / 2 - RAIL.loose - 2.2, frontY - RAIL.thick - RAIL.loose, plate.w / 2 + RAIL.loose + 2.2, frontY + 1)];
    const rails = grooves(plate.w, frontY);
    const floor = 2;
    const sole = unite(unite(body, sill), grip);
    const drawer = clean([
      slab("Gaveta", "d", offset(sole, -0.3), 0, 0.4), slab("Gaveta", "d", sole, 0.4, floor),
      slab("Gaveta", "d", unite(subtract(body, cells), rails), floor, ih - 11), slab("Gaveta", "d", unite(subtract(body, [...cells, ...back]), rails), ih - 11, ih - 0.4), slab("Gaveta", "d", offset(unite(subtract(body, [...cells, ...back]), rails), -0.25), ih - 0.4, ih),
    ]);
    // ---- Frente ----
    const face = subtract(rr(plate.w, plate.h, 2), moved(dent, 0, -plate.h / 2));
    const room = [plate.w - 16, Math.min(34, plate.h - (pull === "tongue" ? 14 : 30))] as const;
    const design = filled(design0, room[0], room[1], 0, pull === "tongue" ? 0 : -6, 1.6);
    const free = intersect(face, [rect(-plate.w / 2 + 3, -plate.h / 2 + 1, plate.w / 2 - 3, plate.h / 2 - 1)]);
    const drawn = union(design.objects.flatMap(objectOutline));
    const kept = intersect(drawn, free);
    const front = slidingPlate(plate.w, plate.h, design, [], [], params, "c").map((one) => ({ ...one, region: intersect(one.region, offset(face, -0.01)) }));
    const name = paint("Nome", kept, RAIL.thick, RAIL.thick + num(params, "relief"), design);
    const open = (Math.min(100, num(params, "out")) / 100) * (D - 24);
    const low = t + g;
    const spot = { y: low, z: t + 0.4 + long / 2 + open };
    // Pacotinhos em pé, só na tela: mostram que é uma gaveta e quanto cabe.
    const tall = ih - floor - 9;
    const deep = Math.min(11, cd - 4);
    const lines = Math.max(1, Math.floor((cd - 3) / (deep + 2.2)));
    const packs: Slab[] = Array.from({ length: well[0] * well[1] * lines }, (_, i) => {
      const [cell, line] = [Math.floor(i / lines), i % lines];
      const [col, row] = [cell % well[0], Math.floor(cell / well[0])];
      const x = -iw / 2 + t + cw / 2 + col * (cw + gap);
      const y = -long / 2 + t + row * (cd + gap) + (cd / lines) * (line + 0.5);
      const top = floor + tall * (0.84 + 0.16 * Math.abs(Math.sin(i * 2.4 + 1)));
      const tone = ["#E9C7CC", "#D3C6EA", "#F3E3D3", "#C4DCD3"][(line + col) % 4] as SlabColor;
      const [w, d] = [Math.max(6, cw - 7), Math.max(3, deep)];
      return [0, 1, 2, 3].map((n): Slab => ({ part: "Pacotinho", color: tone, region: rr(w - n * 1.1, d - n * 1.1, Math.min(4, d / 2 - 0.2) - n * 0.5, x, y), z0: n ? top - 2.4 + (n - 1) * 0.8 : floor, z1: n ? top - 2.4 + n * 0.8 : top - 2.4 }));
    }).flat();
    return {
      objects: [
        { name: "Caixa", slabs: sleeve, tray: "caixa" },
        { name: "Gaveta", slabs: drawer, lay: spot, tray: "gaveta" },
        { name: "Frente da gaveta", slabs: clean([...front, ...name].map((one) => ({ ...one, region: moved(one.region, 0, low + floor + plate.h / 2) }))), shiftZ: t + 0.4 + long + open + RAIL.loose * 0.5, tray: "frente" },
      ],
      ghosts: on(params, "ghost") ? [{ name: "Pacotinhos", slabs: clean(packs), lay: spot }] : [],
      warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(Math.max(W, D) > 174 ? ["Passa da mesa de 180 mm. Use a de 256 mm."] : [])],
      notes: [`Cada divisão tem ${Math.round(cw)} × ${Math.round(cd)} mm por ${Math.round(ih - floor)} mm de altura.`],
      ground: 0,
      size: { width: W, height: H, depth: D },
      largest: { width: Math.max(W, iw), height: Math.max(H, D) },
      flat: [slab("Frente", "c", face, 0, 1), ...paint("Nome", kept, 1, 2, design)],
    };
  },
  printNotes: [
    "A caixa imprime de pé sobre as costas, com a boca para cima; a gaveta, aberta para cima; a frente, deitada. " + NO_SUPPORT,
    "A frente desce no trilho da gaveta. Uma gota de cola por dentro trava de vez.",
    "Duas paredes e 10% de preenchimento: gasta pouco e fica firme.",
    "O rasgo atrás da caixa deixa o ar sair: a gaveta fecha sem prender.",
  ],
};
