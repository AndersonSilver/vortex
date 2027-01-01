/**
 * Kit Dia dos Namorados: coração de encaixe, calendário do dia do casal com dois pés, par de porta-copos que se
 * completam, topo, carta de presente, flor de coração e os vales, num arquivo só. O desenho do editor tem três
 * lugares: o nome de quem encomenda, uma frase curta e a figura. O segundo nome é um campo da bancada.
 */
import { fitted, moved, rr, soft, turned } from "./bits";
import { currentFontVersion, designRegion, iconOutline, letterOutlines, type Design, type DesignObject, type DesignPreset, type TextObject } from "./design";
import { boundsOf, intersect, lighten, normalize, offset, rect, shape, strokeLines, subtract, unite, type Point, type Poly } from "./geometry";
import { circle, EMPTY, field, fillHoles, fitText, listed, NO_SUPPORT, num, patterned, patternGroup, PATTERN_DEFAULTS, textAt, type Built, type BuiltObject, type Field, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { printOn } from "./models-class";
import { color, FREDOKA, iconIn, PACIFICO, SMALL } from "./models-school";
import { both, capsAt, column, flat, group, inkOf, line, move, put, raise, rows, sheet, single, some, tidy, widthOf, within, type Ink, type Item } from "./set-parts";

// ---- Temas ----

interface Theme {
  label: string;
  figure: string;
  /** Peças, nomes e frases, corações, estampa. */
  colors: [string, string, string, string];
}
const THEMES: Theme[] = [
  { label: "Vermelho", figure: "heart", colors: ["#C8102E", "#FFFFFF", "#FFB3BF", "#D63A52"] },
  { label: "Noite", figure: "heart", colors: ["#26262C", "#FFFFFF", "#E0344C", "#3D3D46"] },
  { label: "Vinho e ouro", figure: "rose", colors: ["#6E1A2E", "#F8EBD2", "#D2A457", "#842F44"] },
  { label: "Rosê", figure: "heart", colors: ["#F3C6CC", "#8C2F45", "#E0607A", "#EBB2BB"] },
  { label: "Creme", figure: "rose", colors: ["#F4E8D4", "#5A3A2C", "#C8102E", "#E8D8BE"] },
  { label: "Lilás", figure: "heart", colors: ["#7A63B8", "#FFFFFF", "#F2B8D6", "#9180C6"] },
  { label: "Azul noite", figure: "moon", colors: ["#24365F", "#FFFFFF", "#F2C14E", "#3A4D7A"] },
  { label: "Verde", figure: "leaf", colors: ["#2F5D4A", "#FFF6E6", "#F0A6A0", "#467461"] },
];
const styleOf = ({ colors }: Theme): Params => ({ colorA: colors[0], colorB: colors[1], colorC: colors[2], colorP: colors[3] });

const VOUCHERS: [text: string, icon: string][] = [["Um jantar", "chefhat"], ["Café na cama", "coffee"], ["Um beijo", "heart"], ["Ganhar a discussão", "crown"], ["Uma massagem", "flower"], ["Uma viagem", "plane"], ["Noite de jogos", "gamepad"], ["Escolher o filme", "star"], ["Louça lavada", "sparkle"], ["Dormir até tarde", "moon"]];
const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

/** "12/06/2024" → o dia, o mês (de 0 a 11), o ano, quantos dias o mês tem e em que dia da semana começa. */
export function dayOf(text: string): { day: number; month: number; year: number; days: number; first: number } | null {
  const found = /^\s*(\d{1,2})\s*[/.\- ]\s*(\d{1,2})\s*[/.\- ]\s*(\d{4}|\d{2})\s*$/.exec(text);
  if (!found) return null;
  const [day, month, short] = [Number(found[1]), Number(found[2]) - 1, Number(found[3])];
  const year = found[3].length === 2 ? (short > 69 ? 1900 : 2000) + short : short;
  if (month < 0 || month > 11 || year < 1900) return null;
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return day < 1 || day > days ? null : { day, month, year, days, first: new Date(Date.UTC(year, month, 1)).getUTCDay() };
}

// ---- Contornos ----

const heart = (w: number, h = w * 0.9, x = 0, y = 0): Poly[] => fitted(shape("heart"), w, h, x, y);
/** Folha de ponta fina: nasce em (x, y) e aponta para `turn` graus. */
const leaf = (long: number, wide: number, x: number, y: number, turn: number): Poly[] => {
  const side = (sign: number) => Array.from({ length: 11 }, (_, i): Point => [(i / 10) * long, Math.sin((i / 10) * Math.PI) ** 0.85 * (wide / 2) * sign]);
  return turned([normalize([...side(1), ...side(-1).reverse().slice(1, -1)])], turn, x, y);
};
/** Onde quebrar a frase em duas linhas: no lugar em que a linha mais comprida fica menor. */
const halves = (words: string[]): number => {
  const longest = (cut: number) => Math.max(words.slice(0, cut).join(" ").length, words.slice(cut).join(" ").length);
  return words.slice(1).map((_, i) => i + 1).reduce((best, cut) => (longest(cut) < longest(best) ? cut : best), 1);
};
/** Moldura fina por dentro do contorno. */
const frame = (region: Poly[], from = 1.1, wide = 0.9): Poly[] => subtract(offset(region, -from), offset(region, -from - wide));
/** O lado esquerdo do coração de encaixe: meia mesa com um botão que entra no outro lado. */
const KNOB = { y: -15, r: 4.5, out: 4.1 };
const half = (): Poly[] => soft(unite([rect(-80, -80, 0, 80)], circle(KNOB.r * 2, KNOB.out, KNOB.y)), 0.5, 1);
/** Ingresso: as pontas têm a borda picotada. */
const pass = (w: number, h: number): Poly[] => {
  const bites = Math.round(h / 5);
  const dots = Array.from({ length: bites }, (_, i) => (i - (bites - 1) / 2) * (h / bites));
  return soft(subtract([rect(-w / 2, -h / 2, w / 2, h / 2)], dots.flatMap((y) => [...circle(2.6, -w / 2, y), ...circle(2.6, w / 2, y)])), 0.4, 0);
};
/** Selo: retângulo de borda picotada. */
const stamp = (w: number, h: number): Poly[] => {
  const along = (long: number) => { const count = Math.round(long / 2.9); return Array.from({ length: count + 1 }, (_, i) => -long / 2 + (i / count) * long); };
  const bites = [...along(w).flatMap((x) => [...circle(1.5, x, h / 2), ...circle(1.5, x, -h / 2)]), ...along(h).flatMap((y) => [...circle(1.5, w / 2, y), ...circle(1.5, -w / 2, y)])];
  return subtract([rect(-w / 2, -h / 2, w / 2, h / 2)], bites);
};
/** O pé do calendário, de lado: fenda inclinada na frente e o corpo que segura atrás. */
const foot = (slot: number): Poly[] => {
  const body = soft([normalize([[-17, 0], [27, 0], [27, 3.4], [8, 13], [-9, 13], [-17, 4]])], 1.6, 1.6);
  return soft(subtract(body, turned([rect(-slot / 2, 0, slot / 2, 30)], 12, 0.5, 3.6)), 0.25, 0);
};

// ---- Peças ----

const PIECES: Record<string, [label: string, art: () => Poly[]]> = {
  puzzle: ["Coração de encaixe", () => { const body = heart(44); const knob = circle(8, 3.4, -7); const left = unite(intersect(body, [rect(-40, -40, 0, 40)]), knob); return [...subtract(left, circle(3.4, -11, 12)), ...subtract(subtract(intersect(body, [rect(1.6, -40, 40, 40)]), circle(11, 3.4, -7)), circle(3.4, 11, 12))]; }],
  calendar: ["Calendário do dia", () => subtract(rr(40, 46, 4), [rect(-15, 13, 15, 17), ...Array.from({ length: 20 }, (_, i) => (i === 12 ? heart(7.5, 7, (i % 5) * 7 - 14, 7 - Math.floor(i / 5) * 7.4) : rr(3.4, 3.4, 0.8, (i % 5) * 7 - 14, 7 - Math.floor(i / 5) * 7.4))).flat()])],
  coasters: ["Par de porta-copos", () => subtract([...rr(25, 27, 5, -13.4), ...rr(25, 27, 5, 13.4)], heart(23))],
  topper: ["Topo de bolo", () => unite(soft([...circle(17, -13, 8), ...circle(17, 13, 8), ...heart(15, 13, 0, 8)], 1, 3), [...rr(2.4, 30, 1, -11, -10), ...rr(2.4, 30, 1, 11, -10)])],
  letter: ["Carta de presente", () => subtract(rr(48, 32, 3), [...subtract(stamp(11, 13), heart(6)).map((poly) => moved([poly], 15, 7)[0]), ...rr(22, 4, 1.8, -7, -2), ...rr(14, 2.6, 1.2, -11, 8)])],
  bloom: ["Flor de coração", () => unite(heart(28, 25, 0, 13), [...rr(2.6, 40, 1.2, 0, -12), ...leaf(13, 6, 0, -14, 38), ...leaf(13, 6, 0, -14, 142)])],
  vouchers: ["Vales", () => subtract(pass(46, 24), [...heart(8, 7.2, -15, 0), ...rr(20, 3, 1.4, 6, 4), ...rr(22, 3.4, 1.6, 6, -3.4)])],
};

/** Nesta ordem o kit sai em quatro placas na mesa menor, com folga até a beira dela. */
const ORDER = ["letter", "bloom", "vouchers", "feet", "calendar", "coasters", "puzzle", "topper"];

// ---- O desenho ----

const NAME = { width: 80, high: 26, y: 13 };
const LINE = { width: 58, high: 12, y: -17 };
const FIGURE_AT = -36;
const coupleText = (text: string, main: string): DesignObject[] => [
  textAt(PACIFICO, text, 0, NAME.y, fitText(text, NAME.width, NAME.high)),
  textAt(FREDOKA, "Te amo", 0, LINE.y, fitText("Te amo", LINE.width, LINE.high)),
  iconIn(main, 0, FIGURE_AT, 15),
];
interface Roles {
  name?: TextObject;
  phrase?: TextObject;
  figure?: DesignObject;
}
function rolesOf({ objects }: Design): Roles {
  const [name, phrase] = objects.filter((object): object is TextObject => object.kind === "text" && object.text.trim() !== "");
  return { name, phrase, figure: objects.find((object) => object.kind !== "text") };
}

// ---- O modelo ----

const has = (...pieces: string[]) => (params: Params) => pieces.some((piece) => listed(params, "pieces").includes(piece));
const preset = (theme: Theme): DesignPreset => ({ key: theme.label, label: theme.label, style: styleOf(theme), objects: ({ text }) => coupleText(text, theme.figure) });
const themeField: Field = { kind: "mood", key: "mood", label: "Temas prontos", hint: "Troca as cores de uma vez. Depois mude a que quiser.", options: THEMES.map((theme) => ({ key: theme.label, label: theme.label, set: styleOf(theme) })) };

export const coupleSet: StudioModel = {
  label: "Kit Dia dos Namorados",
  summary: "Coração de encaixe, calendário do dia do casal, par de porta-copos, topo, carta de presente, flor e vales, com os dois nomes.",
  formats: null,
  usesBorder: false,
  styled: true,
  patternOn: "a",
  elevation: 0.2,
  azimuth: -0.12,
  canvas: 110,
  maxNames: 4,
  lighter: { desk: { pieces: "" }, tile: { pieces: "puzzle,bloom" } },
  presets: { size: 90, keep: () => false, own: THEMES.map(preset) },
  defaults: {
    pieces: "puzzle,calendar,coasters,topper,letter,bloom,vouchers", other: "Leo", date: "12/06/2024", vouchers: VOUCHERS.slice(0, 4).map(([text]) => text).join(","),
    depth: 2, relief: 0.4, sticks: 70, ...PATTERN_DEFAULTS, patternHeight: 0.2,
    colorA: "#C8102E", colorB: "#FFFFFF", colorC: "#FFB3BF", colorP: "#D63A52",
  },
  groups: [
    {
      label: "O casal",
      open: true,
      fields: [
        { kind: "text", key: "other", label: "O outro nome", hint: "O primeiro é o do campo Nome, lá em cima.", placeholder: "Leo", most: 24 },
        { kind: "text", key: "date", label: "O dia do casal", hint: "Dia, mês e ano. O calendário sai com o mês certo e um coração nesse dia.", placeholder: "12/06/2024", most: 10, when: has("calendar") },
      ],
    },
    { label: "Tema", open: true, fields: [themeField] },
    {
      label: "Peças do kit",
      open: true,
      fields: [
        { kind: "picks", key: "pieces", label: "O que entra", hint: "Ligue só o que vai usar: menos peças, menos filamento.", options: Object.entries(PIECES).map(([key, [name, draw]]) => ({ key, label: name, art: draw })), most: Object.keys(PIECES).length },
        { kind: "picks", key: "vouchers", label: "Vales", hint: "Sai um ingresso para cada vale.", options: VOUCHERS.map(([key]) => ({ key, label: key })), own: "Outro vale", most: 10, when: has("vouchers") },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [color("colorA", "Peças"), color("colorB", "Nomes e frases"), color("colorC", "Corações e detalhes")],
    },
    {
      label: "Medidas",
      fields: [
        field("depth", "Espessura das peças", [1.6, 3, 0.2]),
        field("relief", "Altura do relevo", [0.4, 1.2, 0.2]),
        field("sticks", "Comprimento das hastes", [40, 100, 5], "As do topo de bolo e a da flor.", { when: has("bloom", "topper") }),
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 90 }, objects: coupleText(text, "heart"), border: { enabled: false, width: 1.6 } }),
  rename(design, name) {
    const { name: first } = rolesOf(design);
    if (!first) return design;
    const size = (first.size * fitText(name || "A", NAME.width, NAME.high)) / fitText(first.text || "A", NAME.width, NAME.high);
    return { ...design, objects: design.objects.map((object) => (object === first ? { ...first, text: name, size } : object)) };
  },
  printNotes: [
    "Tudo imprime deitado, com a frente para cima. " + NO_SUPPORT,
    "Coração de encaixe: a folga é de 0,15 mm de cada lado. Se sair apertado, passe uma lixa fina no botão.",
    "Calendário: encaixe a beira de baixo na fenda dos dois pés. Não precisa de cola.",
    "Porta-copos: os desenhos ficam no mesmo nível da peça, e o copo não balança. Use PETG se a caneca for muito quente.",
    "Topo de bolo: só a haste encosta no bolo, e por pouco tempo. Embale a haste em filme.",
    SMALL,
  ],
  build(design, params): Built {
    const key = JSON.stringify([currentFontVersion(), design.objects, Object.entries(params).filter(([name]) => !/^color[A-Z]$|^mood$/.test(name))]);
    if (latest?.key !== key) latest = { key, built: buildSet(design, params) };
    return latest.built;
  },
};

let latest: { key: string; built: Built } | null = null;

function buildSet(design: Design, params: Params): Built {
  const roles = rolesOf(design);
  const [T, rise, haft] = [num(params, "depth"), num(params, "relief"), num(params, "sticks")];
  const names = [roles.name?.text.trim() ?? "", String(params.other ?? "").trim()].map((name) => name.replace(/\s+/g, " "));
  const script = (text: string): Ink => (text ? inkOf([roles.name && { ...roles.name, text, x: 0, y: 0, size: 20, rotation: 0, arc: undefined }]) : flat([]));
  const [one, two] = names.map(script);
  /** Nome comprido vai em duas linhas quando assim a letra fica maior. */
  const tiers = names.map((name, i) => {
    const words = name.split(" ");
    if (words.length < 2) return [[one, two][i]];
    const cut = halves(words);
    return [[one, two][i], both(move(script(words.slice(0, cut).join(" ")), 1, 0, 11), move(script(words.slice(cut).join(" ")), 1, 0, -11))];
  });
  const sizeIn = (ink: Ink, w: number, h: number) => { const box = boundsOf(ink.region); return box ? Math.min(w / (box.maxX - box.minX), h / (box.maxY - box.minY)) : 0; };
  const bestOf = (i: number, w: number, h: number) => { const [line, pile] = tiers[i]; return pile && sizeIn(pile, w, h) > sizeIn(line, w, h) * 1.15 ? pile : line; };
  const sign = (i: number, w: number, h: number, x = 0, y = 0): Ink => put(bestOf(i, w, h), w, h, x, y);
  /** Os dois nomes em caixas iguais. O curto não passa de uma vez e meia a letra do comprido. */
  const equal = (w: number, h: number): [(x: number, y: number) => Ink, (x: number, y: number) => Ink] => {
    const sizes = [0, 1].map((i) => sizeIn(bestOf(i, w, h), w, h));
    const top = Math.min(...sizes.filter((size) => size > 0)) * 1.5;
    const draw = (i: number) => (x: number, y: number) => sign(i, (w * Math.min(sizes[i], top)) / (sizes[i] || 1), (h * Math.min(sizes[i], top)) / (sizes[i] || 1), x, y);
    return [draw(0), draw(1)];
  };
  const main = roles.figure ? inkOf([roles.figure]) : flat([]);
  const mark: Ink = main.region.length ? main : flat(iconOutline("heart"));
  const caps = roles.phrase ?? roles.name;
  const wanted = listed(params, "pieces");
  const keep = (region: Poly[]) => lighten(region, 0.02);
  const print = (face: Poly[], kept: Poly[], z: number): Slab => ({ part: "Estampa", color: "p", region: patterned(params) ? offset(offset(printOn(face, params, kept), -0.3), 0.3) : [], z0: z, z1: z + num(params, "patternHeight") });
  const made: Record<string, Item[]> = {};
  const add = (key: string, name: string, slabs: Slab[]) => {
    const object: BuiltObject = { name, slabs: tidy(slabs) };
    if (object.slabs.length) (made[key] ??= []).push({ object });
  };
  const tint = (part: string, tone: SlabColor, region: Poly[], z = T): Slab => ({ part, color: tone, region, z0: z, z1: z + rise });
  /** A figura toma a cor dos corações, menos nas partes em que a pessoa pôs cor própria. */
  const petals = (ink: Ink, z = T): Slab[] => ink.tints.map(({ tone, region }) => tint(tone === "b" ? "Corações" : `Corações ${tone}`, tone === "b" ? "c" : tone, region, z));
  const without = (ink: Ink, away: Poly[]): Ink => ({ region: subtract(ink.region, away), tints: ink.tints.map((tone) => ({ ...tone, region: subtract(tone.region, away) })) });
  const hole = 4.4;

  /** Os dois nomes na mesma linha, com a figura no vão entre eles. */
  const side = (() => {
    // Sem a fonte carregada, ou com um nome só de símbolos que ela não tem, não há contorno para medir.
    if (!roles.name || !one.region.length || !two.region.length) return { text: one.region.length ? one : two, mark: flat([]) };
    const glyphs = letterOutlines({ ...roles.name, text: `${names[0]}      ${names[1]}`, x: 0, y: 0, size: 20, rotation: 0, arc: undefined });
    const count = letterOutlines({ ...roles.name, text: names[0] }).length;
    const [before, after] = [glyphs.slice(0, count), glyphs.slice(count)].map((part) => part.flatMap((glyph) => glyph.polys));
    const [left, right] = [boundsOf(before)!, boundsOf(after)!];
    // A figura fica na altura da linha das minúsculas, e os nomes se aproximam dela.
    const size = 11;
    const pull = right.minX - left.maxX - size - 7;
    const low = boundsOf(letterOutlines({ ...roles.name, text: `${names[0]}      ${names[1]}x`, x: 0, y: 0, size: 20, rotation: 0, arc: undefined }).slice(-1)[0].polys)!;
    return { text: flat(unite(before, moved(after, -pull, 0))), mark: put(mark, size, size, left.maxX + 3.5 + size / 2, (low.minY + low.maxY) / 2 + 1) };
  })();
  /** Um nome em cima do outro, com a figura antes do segundo. */
  const stack = (() => {
    if (!one.region.length || !two.region.length) return side;
    const [top, low] = [boundsOf(one.region)!, boundsOf(two.region)!];
    const size = 13;
    const wide = low.maxX - low.minX + size + 4;
    return { text: both(move(one, 1, 0, 2 - top.minY), move(two, 1, wide / 2 - low.maxX, -4 - low.maxY)), mark: put(mark, size, size, -wide / 2 + size / 2, -4 - low.maxY) };
  })();
  /** Os dois nomes na arrumação em que a letra fica maior dentro da caixa. */
  const couple = (w: number, h: number, x = 0, y = 0, prefer = 1.2): { text: Ink; mark: Ink } => {
    const scaleOf = (way: typeof side) => { const box = boundsOf([...way.text.region, ...way.mark.region]); return box ? Math.min(w / (box.maxX - box.minX), h / (box.maxY - box.minY)) : 0; };
    const way = scaleOf(stack) > scaleOf(side) * prefer ? stack : side;
    const box = boundsOf([...way.text.region, ...way.mark.region]);
    if (!box) return { text: flat([]), mark: flat([]) };
    const scale = scaleOf(way);
    const at = (ink: Ink) => move(ink, scale, x - ((box.minX + box.maxX) / 2) * scale, y - ((box.minY + box.maxY) / 2) * scale);
    return { text: at(way.text), mark: at(way.mark) };
  };

  // ---- Coração de encaixe ----
  if (wanted.includes("puzzle")) {
    const body = soft(heart(78, 70), 0.6, 0.4);
    const joint = half();
    const words = (roles.phrase?.text.trim() ?? "").split(/\s+/).filter(Boolean);
    const cut = Math.ceil(words.length / 2);
    const draw = equal(27, 15);
    const parts: [name: string, ink: (x: number, y: number) => Ink, word: string, sign: number, area: Poly[]][] = [
      [names[0], draw[0], words.slice(0, cut).join(" "), -1, intersect(body, offset(joint, -0.15))],
      [names[1], draw[1], words.slice(cut).join(" "), 1, subtract(body, offset(joint, 0.15))],
    ];
    for (const [name, ink, word, sign, area] of parts) {
      const plate = keep(subtract(area, circle(hole, sign * 19.5, 27)));
      const text = ink(sign * 18.6, 11);
      const low = word ? capsAt(caps, word, 17, 4.4, sign * 16, -4.5) : flat([]);
      const small = word ? flat([]) : put(mark, 9, 9, sign * 15, -5);
      const kept = [...text.region, ...low.region];
      const inside = offset(area, -1);
      add("puzzle", `Metade ${name || (sign < 0 ? "esquerda" : "direita")}`, [
        ...sheet("Base", "a", plate, T),
        print(offset(area, -1.6), [...kept, ...small.region, ...circle(hole + 3, sign * 19.5, 27)], T),
        tint("Filete", "c", subtract(intersect(frame(body), offset(area, -0.6)), [...offset(kept, 0.7), ...circle(KNOB.r * 2 + 3.6, KNOB.out, KNOB.y)])),
        ...petals(within(without(small, offset(kept, 0.6)), inside)),
        ...raise("Nome", within(both(text, low), inside), T, T + rise),
      ]);
    }
  }

  // ---- Calendário ----
  const when = dayOf(String(params.date ?? ""));
  if (wanted.includes("calendar") && when) {
    const [w, h, thin] = [84, 94, Math.min(T, 1.6)];
    const plate = rr(w, h, 7);
    const [top, low] = [h / 2, -h / 2];
    const head = intersect(offset(plate, -1.4), [rect(-w, top - 17, w, top)]);
    const title = capsAt(caps, `${MONTHS[when.month]} ${when.year}`, 66, 6.8, 0, top - 9.4);
    const pitch = 11.1;
    const at = (column: number) => (column - 3) * pitch;
    const days = [..."DSTQQSS"].map((letter, i) => capsAt(caps, letter, 5, 3.2, at(i), top - 23));
    const weeks = Math.ceil((when.first + when.days) / 7);
    const [from, to] = [top - 28, low + 21.5];
    const step = Math.min(10.4, (from - to) / weeks);
    const start = (from + to) / 2 + (step * (weeks - 1)) / 2;
    const numbers = Array.from({ length: when.days }, (_, i) => { const cell = when.first + i; return { day: i + 1, x: at(cell % 7), y: start - Math.floor(cell / 7) * step }; });
    const chosen = numbers[when.day - 1];
    const tall = Math.min(11.6, step * 2 - 6.4);
    const love = heart(tall * 1.12, tall, chosen.x, chosen.y - 0.5);
    const digits = numbers.map(({ day, x, y }) => capsAt(caps, String(day), 7.4, day === when.day ? 3.9 : 4.4, x, y));
    const sign = couple(66, 12, 0, low + 12, 9);
    const line = [rect(-pitch * 3 - 4, low + 20, pitch * 3 + 4, low + 20.8)];
    // O dia escolhido é vazado no coração: aparece na cor da peça, e não some numa cor clara.
    const ink = both(...digits.filter((_, i) => i !== when.day - 1), sign.text);
    add("calendar", "Calendário", [
      ...sheet("Base", "a", plate, thin),
      print(offset(plate, -1.6), [...head, ...ink.region, ...love, ...sign.mark.region, ...line, ...days.flatMap((one) => one.region)], thin),
      tint("Faixa do mês", "c", subtract(head, title.region), thin),
      // O título é a própria peça, um degrau acima: a cor dela aparece na faixa.
      tint("Mês", "a", title.region, thin),
      tint("Semana", "c", [...days.flatMap((one) => one.region), ...line], thin),
      tint("Dia do casal", "c", subtract(love, digits[when.day - 1].region), thin),
      ...petals(without(sign.mark, offset(sign.text.region, 0.4)), thin),
      ...raise("Números e nomes", ink, thin, thin + rise),
    ]);
    const slot = thin + 0.3;
    for (const number of [1, 2]) add("feet", `Pé ${number}`, sheet("Pé", "a", foot(slot), 4));
  }

  // ---- Porta-copos ----
  if (wanted.includes("coasters")) {
    const [side, floor] = [78, Math.min(T, 1.6)];
    const draw = equal(41, 26);
    const whole = soft([rect(-side - 0.5, -side / 2, side + 0.5, side / 2)], 11, 0);
    const love = heart(52, 47, 0, 0);
    const big = soft(love, 0.5, 0.5);
    const sides: [string, (x: number, y: number) => Ink, number][] = [[names[0], draw[0], -1], [names[1], draw[1], 1]];
    for (const [name, ink, sign] of sides) {
      const area = intersect(whole, [sign < 0 ? rect(-200, -100, -0.5, 100) : rect(0.5, -100, 200, 100)]);
      const text = within(ink(sign * 51, 0), offset(area, -2.4));
      const inner = offset(area, -0.4);
      const red = subtract(intersect(big, inner), offset(text.region, 0.8));
      const edge = subtract(intersect(frame(whole, 2.6, 1), inner), offset(text.region, 0.8));
      const shown = print(offset(area, -3.6), [...text.region, ...red], floor);
      const inked = [...text.region, ...red, ...edge];
      // Tudo no mesmo nível: a última camada é um mosaico das cores.
      add("coasters", `Porta-copo ${name || (sign < 0 ? "esquerdo" : "direito")}`, [
        ...sheet("Base", "a", area, floor),
        { part: "Face", color: "a", region: subtract(area, [...inked, ...shown.region]), z0: floor, z1: floor + rise },
        { ...shown, z1: floor + rise },
        tint("Coração", "c", red, floor),
        tint("Filete", "c", edge, floor),
        ...raise("Nome", text, floor, floor + rise),
      ]);
    }
  }

  // ---- Topo de bolo ----
  if (wanted.includes("topper") && (one.region.length || two.region.length)) {
    const sign = couple(138, 52, 0, 0, 1.35);
    const drawn = [...sign.text.region, ...sign.mark.region];
    const around = fillHoles(soft(offset(drawn, 2.8), 1, 3));
    const box = boundsOf(around)!;
    const reach = (box.maxX - box.minX) * 0.27;
    const mid = (box.minX + box.maxX) / 2;
    // A haste desce de onde a letra chega mais baixo, perto do lugar pedido: nunca do vão entre duas pernas.
    const base = (x: number) => boundsOf(intersect(around, [rect(x - 1.9, box.minY, x + 1.9, box.maxY)]))?.minY ?? box.maxY;
    const stick = (wish: number): Poly[] => {
      const x = Array.from({ length: 13 }, (_, i) => wish + (i - 6) * 1.5).sort((a, b) => base(a) + Math.abs(a - wish) * 0.06 - base(b) - Math.abs(b - wish) * 0.06)[0];
      const top = base(x) + 5;
      return [normalize([[x - 1.9, top], [x + 1.9, top], [x + 1.9, box.minY - haft + 6], [x, box.minY - haft], [x - 1.9, box.minY - haft + 6]])];
    };
    const bar = around.length > 1 ? [rect(box.minX + 6, (box.minY + box.maxY) / 2 - 2, box.maxX - 6, (box.minY + box.maxY) / 2 + 2)] : [];
    const plate = keep(soft(unite(around, [...bar, ...stick(mid - reach), ...stick(mid + reach)]), 0.2, 1.4));
    add("topper", "Topo de bolo", [...sheet("Base", "a", plate, T), ...petals(within(without(sign.mark, offset(sign.text.region, 0.6)), offset(plate, -0.5))), ...raise("Nome", within(sign.text, offset(plate, -0.5)), T, T + rise)]);
  }

  // ---- Carta de presente ----
  if (wanted.includes("letter")) {
    const [w, h, thin] = [84, 56, Math.min(T, 1.6)];
    const board = rr(w, h, 4);
    const eye = { x: -w / 2 + 9, y: h / 2 - 9 };
    // As listras do envelope de via aérea, em volta da carta inteira.
    const band = subtract(offset(board, -1), offset(board, -3.8));
    const stripes = Array.from({ length: 26 }, (_, i) => normalize([[-78 + i * 6.4 - 40, -50], [-75.2 + i * 6.4 - 40, -50], [-75.2 + i * 6.4 + 40, 50], [-78 + i * 6.4 + 40, 50]]));
    const slanted = intersect(band, stripes);
    const other = intersect(band, stripes.map((poly) => moved([poly], 3.2, 0)[0]));
    const seal = moved(stamp(15.4, 18.4), w / 2 - 14.4, h / 2 - 15.6);
    const inner = put(mark, 9, 9, w / 2 - 14.4, h / 2 - 15.6);
    const waves = [0, 1, 2].map((i): Point[] => Array.from({ length: 21 }, (_, k) => [w / 2 - 41 + k * 0.84, h / 2 - 11.6 - i * 3.6 + Math.sin((k / 20) * Math.PI * 4) * 0.9]));
    const post = strokeLines(waves, 0.8);
    const to = capsAt(caps, "Para", 20, 3.2, 0, 0);
    const by = capsAt(caps, "De", 20, 3.2, 0, 0);
    const room = 68 - widthOf(to.region) - 3;
    const text = sign(0, room, 16, 0, -3.6);
    const box = boundsOf(text.region) ?? { minX: -20, maxX: 20, minY: -12, maxY: 0 };
    const sender = put(two, 30, 7, 0, 0);
    const line = names[1] ? both(move(by, 1, w / 2 - 8 - widthOf(sender.region) - 2.4 - widthOf(by.region) / 2, -h / 2 + 8.4), move(sender, 1, w / 2 - 8 - widthOf(sender.region) / 2, -h / 2 + 8.8)) : flat([]);
    // "Para" e o nome ficam juntos no meio da carta.
    const whole = widthOf(to.region) + 3 + box.maxX - box.minX;
    const ink = within(both(move(to, 1, -whole / 2 + widthOf(to.region) / 2, -4.6), move(text, 1, whole / 2 - box.maxX, 0), line), offset(board, -4.6));
    const free = (region: Poly[]) => subtract(region, [...offset(ink.region, 0.8), ...circle(hole + 4.4, eye.x, eye.y)]);
    add("letter", "Carta de presente", [
      ...sheet("Base", "a", keep(subtract(board, circle(hole + 0.6, eye.x, eye.y))), thin),
      print(offset(board, -4.4), [...ink.region, ...seal, ...post, ...circle(hole + 4, eye.x, eye.y)], thin),
      tint("Listras", "c", free(slanted), thin),
      tint("Listras claras", "b", free(other), thin),
      tint("Carimbo", "b", free(subtract(post, offset(seal, 0.8))), thin),
      tint("Selo", "b", free(subtract(seal, inner.region)), thin),
      ...petals({ region: free(inner.region), tints: inner.tints.map((tone) => ({ ...tone, region: free(tone.region) })) }, thin),
      ...raise("Nome", ink, thin, thin + rise),
    ]);
  }

  // ---- Flor de coração ----
  if (wanted.includes("bloom")) {
    const bud = soft(heart(50, 44), 0.5, 0.4);
    const end = -20 - haft - 14;
    const stem = [normalize([[-2, -12], [2, -12], [2, end + 7], [0, end], [-2, end + 7]])];
    const leaves = [...leaf(21, 9, 0, -38, 36), ...leaf(21, 9, 0, -46, 144)];
    const plate = keep(soft(unite(bud, [...stem, ...offset(leaves, 1.2)]), 0.2, 1.4));
    const letters = names.map((name) => script([...name][0]?.toLocaleUpperCase("pt-BR") ?? ""));
    const text = both(put(letters[0], 13, 12, -9.6, 6.4), put(letters[1], 13, 12, 9.6, 6.4));
    const small = put(mark, 7.4, 7.4, 0, names[0] && names[1] ? -6.6 : 0);
    const veins = strokeLines([[[3, -35.8], [13.6, -28.1]], [[-3, -43.8], [-13.6, -36.1]]], 0.8);
    add("bloom", "Flor de coração", [
      ...sheet("Base", "a", plate, T),
      print(offset(bud, -1.6), [...text.region, ...small.region], T),
      tint("Filete", "c", subtract(frame(bud, 1.2), offset(text.region, 0.6))),
      tint("Folhas", "c", subtract(subtract(leaves, veins), offset(stem, 0.5))),
      ...petals(without(small, offset(text.region, 0.6))),
      ...raise("Iniciais", within(text, offset(bud, -2.4)), T, T + rise),
    ]);
  }

  // ---- Vales ----
  if (wanted.includes("vouchers")) {
    const [w, h, at, thin] = [72, 32, 17.5, Math.min(T, 1.6)];
    const body = pass(w, h);
    listed(params, "vouchers").forEach((text) => {
      const icon = VOUCHERS.find(([key]) => key === text)?.[1];
      const image = put(icon ? flat(iconOutline(icon)) : mark, 10, 12, (w / 2 - 3.2 + at) / 2, 0);
      const words = text.split(/\s+/);
      const cut = halves(words);
      const pair = [...text].length > 10 && words.length > 1;
      const x = (at - w / 2) / 2 + 0.7;
      const head = capsAt(caps, "Vale", 20, 3.4, x, pair ? 8.8 : 6.2);
      const label = pair ? both(capsAt(caps, words.slice(0, cut).join(" "), 42, 5.2, x, 0.4), capsAt(caps, words.slice(cut).join(" "), 42, 5.2, x, -7.8)) : capsAt(caps, text, 42, 6.6, x, -3.6);
      const dashes = Array.from({ length: 6 }, (_, i) => rr(0.9, 2.4, 0.4, at, (i - 2.5) * 4.1)).flat();
      const ink = within(both(head, label), offset(body, -1.8));
      const edge = subtract(rr(w - 5.4, h - 3.6, 2.4), rr(w - 7.2, h - 5.4, 1.5));
      add("vouchers", `Vale ${text}`, [
        ...sheet("Base", "a", keep(body), thin),
        print(offset(body, -1.6), [...ink.region, ...image.region, ...dashes], thin),
        tint("Filete", "c", [...edge, ...dashes], thin),
        ...petals(image, thin),
        ...raise("Nome", ink, thin, thin + rise),
      ]);
    });
  }

  // ---- Na tela ----
  const at = (key: string) => (made[key] ?? []).map((item) => single(item));
  const set = (key: string) => (made[key]?.length ? group(made[key]) : null);
  const gap = 7;
  const vouchers = at("vouchers");
  const upper = line([...at("topper"), ...at("bloom"), column([...at("calendar"), line(at("feet"), 6)], gap)], 9);
  const lower = line([column([set("puzzle"), ...at("letter")], gap), column([set("coasters"), rows(vouchers, 2, gap)], gap)], 12);
  const sheetOf = column(some([upper, lower]), 9);
  sheetOf?.place(0, 0);

  const objects = ORDER.flatMap((key) => made[key] ?? []).map((item) => item.object);
  const boxes = objects.map((object) => boundsOf(object.slabs.flatMap((slab) => slab.region))!);
  const shown = couple(84, 40, 0, 0, 1);
  const drawn = [...shown.text.region, ...shown.mark.region];
  return {
    objects,
    warnings: [
      ...(wanted.length ? [] : ["Ligue ao menos uma peça do kit."]),
      ...(designRegion(design).length ? [] : [EMPTY]),
      ...(names[1] ? [] : ["Escreva o outro nome: as peças de dois estão só com um."]),
      ...(wanted.includes("calendar") && !when ? ["O calendário ficou de fora: escreva o dia do casal com dia, mês e ano, como 12/06/2024."] : []),
    ],
    ground: Math.min(0, ...boxes.map((box) => box.minY)),
    size: { width: sheetOf?.w ?? 0, height: sheetOf?.h ?? 0, depth: Math.max(T + rise, made.feet ? 4 : 0) },
    largest: { width: Math.max(1, ...boxes.map((box) => box.maxX - box.minX)), height: Math.max(1, ...boxes.map((box) => box.maxY - box.minY)) },
    flat: [{ part: "Fundo", color: "a", region: fillHoles(soft(offset(drawn, 2.4), 0.8, 2.4)), z0: 0, z1: 1 }, ...petals(shown.mark, 1).map((slab) => ({ ...slab, z1: 2 })), ...raise("Nome", shown.text, 1, 2)],
  };
}
