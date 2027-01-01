/**
 * Kit caça aos ovos: placas de pista, molde de pegadas, fichas, ovos rendados e três peças com o nome da criança,
 * num arquivo só. O desenho do editor tem três lugares: o nome de ler, o nome em letra cursiva e uma figura.
 */
import { blob, fitted, moved, rr, soft, turned, twin } from "./bits";
import { currentFontVersion, designRegion, iconOutline, type Design, type DesignObject, type DesignPreset, type TextObject } from "./design";
import { boundsOf, intersect, lighten, normalize, offset, rect, shape, signedArea, strokeLines, subtract, transform, unite, type Point, type Poly } from "./geometry";
import { choice, circle, EMPTY, field, fillHoles, fitText, listed, NO_SUPPORT, num, patterned, patternGroup, PATTERN_DEFAULTS, textAt, type Built, type BuiltObject, type Field, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { printOn } from "./models-class";
import { color, FREDOKA, iconIn, SMALL } from "./models-school";
import { both, capsAt, column, flat, inkOf, line, move, put, raise, row, rows, sheet, single, some, sure, tidy, widthOf, within, type Item } from "./set-parts";
import { likely } from "./snug";

const SCRIPT = { name: "Pacifico", url: "/fonts/personalizados/Pacifico-Regular.ttf" };

// ---- Temas ----

interface Theme {
  label: string;
  figure: string;
  /** Peças, letras, detalhes, estampa. */
  colors: [string, string, string, string];
}
const THEMES: Theme[] = [
  { label: "Menta", figure: "egg", colors: ["#4DB8A4", "#FFFFFF", "#FFC2D4", "#7CCDBE"] },
  { label: "Algodão-doce", figure: "bunny", colors: ["#F58FB8", "#FFFFFF", "#FFD0E2", "#F9AECB"] },
  { label: "Lavanda", figure: "flower", colors: ["#9B7BE0", "#FFFFFF", "#FFC6E0", "#B49BEA"] },
  { label: "Chocolate", figure: "egg", colors: ["#6B4030", "#FFF0DA", "#F2A7B8", "#84584A"] },
  { label: "Cenoura", figure: "carrot", colors: ["#F2803A", "#FFFFFF", "#FFD98A", "#F79C61"] },
  { label: "Céu", figure: "chick", colors: ["#4A9BE6", "#FFFFFF", "#FFE07A", "#76B4EE"] },
  { label: "Pintinho", figure: "chick", colors: ["#F7C33C", "#4A3428", "#F2803A", "#FAD36C"] },
  { label: "Campo", figure: "tulip", colors: ["#5E9C5A", "#FFF7E2", "#F7B2C4", "#80B47C"] },
];
const styleOf = ({ colors }: Theme): Params => ({ colorA: colors[0], colorB: colors[1], colorC: colors[2], colorP: colors[3] });

const FIGURES: Record<string, string> = { egg: "Ovo", bunny: "Coelhinho", carrot: "Cenoura", chick: "Pintinho", flower: "Flor", tulip: "Tulipa", bow: "Laço", heart: "Coração", star: "Estrela", butterfly: "Borboleta" };
const HINTS = ["Por aqui", "Tá quente", "Tá frio", "Quase lá", "Olhe embaixo", "Olhe para cima", "Volte 3 passos", "Pule como coelho", "Você achou!"];
const LACES = { petals: "Pétalas", zigzag: "Zigue-zague", honey: "Colmeia", name: "Com o nome" } as const;

// ---- Contornos ----

const egg = (w: number, h: number): Poly[] => [twin([[0, h * 0.5], [w * 0.23, h * 0.435], [w * 0.41, h * 0.2], [w * 0.5, -h * 0.13], [w * 0.415, -h * 0.37], [w * 0.22, -h * 0.48], [0, -h * 0.5]], 12)];

interface Ears {
  outer: Poly[];
  inner: Poly[];
}
/** As duas orelhas, que nascem em `y`. Na dobrada, a da direita cai para o lado no meio do caminho. */
function ears(w: number, h: number, apart: number, y: number, folded: boolean): Ears {
  // Ponta redonda, mais larga a dois terços da altura e um pouco fechada na raiz.
  const ear = (long: number): Poly[] => {
    const half = Array.from({ length: 33 }, (_, i): Point => { const t = i < 12 ? (i / 12) * 0.6 : 0.6 + 0.4 * Math.sin(((i - 12) / 20) * (Math.PI / 2)); const up = (t - 0.6) / 0.4; const down = (0.6 - t) / 0.6; return [(w / 2) * (up > 0 ? Math.sqrt(Math.max(0, 1 - up * up)) : 1 - 0.34 * down * down), long * t]; });
    return [normalize([[0, -2], [w * 0.33, -2], ...half, ...half.reverse().map(([x, y]): Point => [-x, y]), [-w * 0.33, -2]])];
  };
  const inside = (long: number): Poly[] => {
    const [low, high] = [long * 0.2, long * 0.87];
    const ring = Array.from({ length: 48 }, (_, i): Point => { const a = (i / 48) * Math.PI * 2; const y = Math.sin(a); return [Math.cos(a) * w * 0.235 * (1 + 0.2 * y), (low + high) / 2 + (y * (high - low)) / 2]; });
    return [normalize(ring)];
  };
  const left = (polys: Poly[]) => turned(polys, 9, -apart, y);
  if (!folded) return { outer: [...left(ear(h)), ...turned(ear(h), -9, apart, y)], inner: [...left(inside(h)), ...turned(inside(h), -9, apart, y)] };
  // A dobra: um toco em pé e a ponta virada para fora, com um vinco entre os dois.
  const stub = intersect(ear(h), [rect(-w, -4, w, h * 0.58)]);
  const tip = moved(turned(ear(h * 0.52), -118), 0, h * 0.55);
  const right = (polys: Poly[]) => turned(polys, -9, apart, y);
  return { outer: [...left(ear(h)), ...right(soft(unite(stub, tip), w * 0.16, 0.8))], inner: [...left(inside(h)), ...right(moved(turned(inside(h * 0.52), -118), 0, h * 0.55)), ...right(intersect(inside(h), [rect(-w, 0, w, h * 0.4)]))] };
}
/** Rosto de coelho centrado em (x, y), com `w` de olho a olho. */
function bunnyFace(x: number, y: number, w: number, asleep: boolean): { ink: Poly[]; blush: Poly[] } {
  const k = w / 18;
  const arc = (cx: number, cy: number, r: number, from: number, to: number) => strokeLines([Array.from({ length: 13 }, (_, i): Point => { const a = ((from + ((to - from) * i) / 12) * Math.PI) / 180; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; })], Math.max(0.9, 1.1 * k));
  const eyes = [-1, 1].flatMap((side) => (asleep ? arc(side * 9 * k, 0.6 * k, 2.9 * k, 200, 340) : circle(1).map((poly) => ({ outer: poly.outer.map(([px, py]): Point => [side * 9 * k + px * 3.8 * k, py * 5 * k]), holes: [] }))));
  const nose = soft([normalize([[-2.1 * k, -2.6 * k], [2.1 * k, -2.6 * k], [0, -5.2 * k]])], 0.5 * k, 0);
  const mouth = [-1, 1].flatMap((side) => arc(side * 2.5 * k, -5.6 * k, 2.5 * k, side < 0 ? 200 : 180, side < 0 ? 360 : 340));
  return { ink: moved(unite(unite(eyes, nose), mouth), x, y), blush: [-1, 1].flatMap((side) => circle(1).map((poly) => ({ outer: poly.outer.map(([px, py]): Point => [x + side * 14 * k + px * 5.2 * k, y - 4.8 * k + py * 3.6 * k]), holes: [] }))) };
}
/** Pegada de coelho: a sola comprida e três dedos. */
const footprint = (x: number, y: number, k: number, turn: number): Poly[] => {
  const oval = (w: number, h: number, ox: number, oy: number) => circle(1).map((poly) => ({ outer: poly.outer.map(([px, py]): Point => [ox + px * w, oy + py * h]), holes: [] }));
  return turned(transform([...oval(24, 37, 0, -8), ...oval(8.4, 12, -11.4, 15.6), ...oval(9, 13, 0, 19.6), ...oval(8.4, 12, 11.4, 15.6)], k, 0, 0, 0), turn, x, y);
};
/** Placa de seta. `side` 1 aponta para a direita. */
/** Tamanho em que três placas, com a estaca, dividem a mesa da A1 mini com a torre de limpeza. */
const arrowPlate = (side: number): Poly[] => soft([normalize([[-43, 15], [25, 15], [43.5, 0], [25, -15], [-43, -15], [-37.5, 0]].map(([x, y]): Point => [x * side, y]))], 2.4, 1);

/** Renda de dentro do ovo. */
function lace(kind: string, w: number, h: number): Poly[] {
  if (kind === "zigzag") {
    const zig = (y: number, tall: number) => { const count = 8; return [Array.from({ length: count * 2 + 1 }, (_, i): Point => [-w / 2 - 1 + (i * (w + 2)) / (count * 2), y + (i % 2 ? tall : -tall)])]; };
    const flatLine = (y: number): Point[][] => [[[-w, y], [w, y]]];
    const dots = Array.from({ length: 9 }, (_, i) => circle(4.6, (i - 4) * 6.4, -h * 0.05)).flat();
    return unite(strokeLines([...zig(h * 0.24, 3), ...zig(h * 0.13, 3), ...flatLine(h * 0.045), ...flatLine(-h * 0.05), ...flatLine(-h * 0.145), ...zig(-h * 0.235, 3), ...zig(-h * 0.345, 3)], 1.5), unite(dots, strokeLines([[[0, h], [0, h * 0.24]], [[-w * 0.2, h], [-w * 0.2, h * 0.2]], [[w * 0.2, h], [w * 0.2, h * 0.2]], [[0, -h], [0, -h * 0.34]], [[-w * 0.2, -h], [-w * 0.2, -h * 0.3]], [[w * 0.2, -h], [w * 0.2, -h * 0.3]]], 1.5)));
  }
  if (kind === "honey") {
    const cell = 8.4;
    const hexes: Poly[] = [];
    for (let i = -5; i <= 5; i++) for (let j = -6; j <= 6; j++) hexes.push(...transform(shape("hexagon"), cell, 0, (i + (j % 2 ? 0.5 : 0)) * (cell + 0.4), j * (cell + 0.4) * 0.866));
    return subtract([rect(-w, -h, w, h)], offset(hexes, -0.55));
  }
  const r = 14;
  const rings: Poly[] = [];
  for (let j = -6; j <= 6; j++) for (let i = -5; i <= 5; i++) rings.push(...subtract(circle(r * 2 + 1.2, (i + (j % 2 ? 0.5 : 0)) * r, j * r * 0.866), circle(r * 2 - 1.2, (i + (j % 2 ? 0.5 : 0)) * r, j * r * 0.866)));
  return unite(rings, []);
}

// ---- Peças ----

const PIECES: Record<string, [label: string, art: () => Poly[]]> = {
  bunny: ["Coelho da cesta", () => { const { outer } = ears(15, 34, 9, 22, false); return subtract(unite(egg(50, 60), outer), bunnyFace(0, 6, 17, false).ink); }],
  name: ["Nome com orelhas", () => { const { outer } = ears(13, 26, 8, 6, false); return subtract(unite(soft([...circle(18, -18, 0), ...circle(20, -4, 1), ...circle(17, 10, 0), ...circle(16, 22, 1)], 1, 3), outer), [rect(-20, -2, 22, 1)]); }],
  picks: ["Palitos de doce", () => { const { outer } = ears(9, 20, 5.6, 14, false); return subtract(unite(unite(circle(24, 0, 9), outer), unite(rr(44, 12, 4, 0, -2), rr(4, 34, 1.4, 0, -22))), rr(28, 3.4, 1.4, 0, -2)); }],
  hunt: ["Placas de pista", () => subtract(unite(arrowPlate(1), rr(7, 40, 2, 0, -32)), rr(44, 5, 2, -4, 0))],
  steps: ["Molde de pegadas", () => { const feet = [...footprint(-17, 0, 0.8, 6), ...footprint(17, 0, 0.8, -6)]; return subtract(soft(offset(feet, 7), 2, 6), feet); }],
  eggs: ["Ovos rendados", () => unite(intersect(lace("petals", 50, 64), egg(50, 64)), subtract(egg(50, 64), offset(egg(50, 64), -3)))],
  tokens: ["Fichas da caça", () => subtract(transform(shape("scallop"), 40, 0, 0, 0), fitted(iconOutline("egg"), 20, 22))],
};

// ---- O desenho ----

const NAME = { width: 60, high: 14, y: 17 };
const CURSIVE = { width: 74, high: 24 };
const beside = (text: string, size: number) => likely(text, size) / 2 + 11;
const easterText = (text: string, main: string, fonts = { plain: FREDOKA, script: SCRIPT }): DesignObject[] => {
  const size = fitText(text, NAME.width, NAME.high);
  return [textAt(fonts.plain, text, 7, NAME.y, size), textAt(fonts.script, text, 0, -12, fitText(text, CURSIVE.width, CURSIVE.high)), iconIn(main, 7 - beside(text, size), NAME.y, 17)];
};
interface Roles {
  plain?: TextObject;
  script?: TextObject;
  figure?: DesignObject;
}
function rolesOf({ objects }: Design): Roles {
  const [plain, script] = objects.filter((object): object is TextObject => object.kind === "text" && object.text.trim() !== "");
  return { plain, script: script ?? plain, figure: objects.find((object) => object.kind !== "text") };
}

// ---- O modelo ----

const has = (piece: string) => (params: Params) => listed(params, "pieces").includes(piece);
const any = (...pieces: string[]) => (params: Params) => pieces.some((piece) => has(piece)(params));
const preset = (theme: Theme): DesignPreset => ({ key: theme.label, label: theme.label, style: styleOf(theme), objects: ({ text }) => easterText(text, theme.figure) });
const themeField: Field = { kind: "mood", key: "mood", label: "Temas prontos", hint: "Troca as cores de uma vez. Depois mude a que quiser.", options: THEMES.map((theme) => ({ key: theme.label, label: theme.label, set: styleOf(theme) })) };
const iconChoices = Object.entries(FIGURES).map(([key, label]) => ({ key, label, art: () => iconOutline(key) }));

export const easterSet: StudioModel = {
  label: "Kit caça aos ovos",
  summary: "Placas de pista, molde de pegadas, fichas, ovos rendados, palitos de doce e a plaquinha da cesta, tudo com o nome da criança.",
  formats: null,
  usesBorder: false,
  styled: true,
  patternOn: "a",
  elevation: 0.2,
  azimuth: -0.12,
  canvas: 110,
  maxNames: 4,
  lighter: { desk: { pieces: "" }, tile: { pieces: "bunny,name" } },
  presets: { size: 90, keep: () => false, own: THEMES.map(preset) },
  defaults: {
    pieces: "bunny,name,picks,hunt,steps,eggs,tokens", hunt: HINTS.slice(0, 4).join(","), marks: "egg,bunny,carrot,chick", laces: "petals,zigzag,name",
    ears: "up", face: "open", picks: 2, tokens: 6, foot: 1,
    depth: 2, relief: 0.4, ...PATTERN_DEFAULTS, patternHeight: 0.2,
    colorA: "#4DB8A4", colorB: "#FFFFFF", colorC: "#FFC2D4", colorP: "#7CCDBE",
  },
  groups: [
    { label: "Tema", open: true, fields: [themeField] },
    {
      label: "Peças do kit",
      open: true,
      fields: [
        { kind: "picks", key: "pieces", label: "O que entra", hint: "Ligue só o que vai usar: menos peças, menos filamento.", options: Object.entries(PIECES).map(([key, [label, draw]]) => ({ key, label, art: draw })), most: Object.keys(PIECES).length },
        { kind: "picks", key: "hunt", label: "Placas de pista", hint: "Sai uma para cada frase. As setas alternam o lado.", options: HINTS.map((key) => ({ key, label: key })), own: "Outra frase", most: 8, when: has("hunt") },
        { kind: "picks", key: "marks", label: "Figuras das fichas", hint: "Elas se revezam.", options: iconChoices, most: 8, when: has("tokens") },
        { kind: "picks", key: "laces", label: "Ovos rendados", options: Object.entries(LACES).map(([key, label]) => ({ key, label })), most: 4, when: has("eggs") },
        field("picks", "Quantos palitos", [1, 12, 1], "Para ovo de colher, cupcake ou vaso.", { unit: "", when: has("picks") }),
        field("tokens", "Quantas fichas", [2, 20, 1], "A criança troca cada uma por um chocolate.", { unit: "", when: has("tokens") }),
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [color("colorA", "Peças"), color("colorB", "Nome e desenhos"), color("colorC", "Orelhas e bochechas", "O lado de dentro das orelhas e um dos ovos rendados.")],
    },
    {
      label: "Coelhinho",
      open: true,
      fields: [
        choice("ears", "Orelhas", Object.fromEntries((["up", "folded"] as const).map((kind) => [kind, [kind === "up" ? "Em pé" : "Uma dobrada", () => unite(circle(26, 0, 0), ears(12, 27, 7, 8, kind === "folded").outer)]])) as Record<string, [string, () => Poly[]]>, { when: any("bunny", "name", "picks") }),
        choice("face", "Olhos", Object.fromEntries((["open", "sleep"] as const).map((kind) => [kind, [kind === "open" ? "Abertos" : "Dormindo", () => subtract(circle(34, 0, -1), bunnyFace(0, 1, 17, kind === "sleep").ink)]])) as Record<string, [string, () => Poly[]]>, { when: any("bunny", "picks") }),
      ],
    },
    {
      label: "Medidas",
      fields: [
        field("depth", "Espessura das peças", [1.6, 3, 0.2], "As placas de pista saem com 0,4 mm a mais, por causa da estaca."),
        field("relief", "Altura do relevo", [0.4, 1.2, 0.2]),
        field("foot", "Tamanho da pegada", [0.7, 1.3, 0.05], undefined, { unit: "×", when: has("steps") }),
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 90 }, objects: easterText(text, "egg"), border: { enabled: false, width: 1.6 } }),
  rename(design, name) {
    const { plain, script, figure } = rolesOf(design);
    const scale = (object: TextObject, { width, high }: { width: number; high: number }) => (object.size * fitText(name || "A", width, high)) / fitText(object.text || "A", width, high);
    const size = plain ? scale(plain, NAME) : 0;
    const by = plain ? (likely(name, size) - likely(plain.text, plain.size)) / 2 : 0;
    return {
      ...design,
      objects: design.objects.map((object) => {
        if (object === plain) return { ...plain, text: name, size };
        if (object === script) return { ...script, text: name, size: scale(script, CURSIVE) };
        return plain && object === figure && Math.abs(object.y - plain.y) < object.size / 2 ? { ...object, x: object.x + (object.x < plain.x ? -by : by) } : object;
      }),
    };
  },
  printNotes: [
    "Tudo imprime deitado, com a frente para cima. " + NO_SUPPORT,
    "O relevo de quase todas as peças fica na mesma altura: a impressora troca de cor poucas vezes e sobra menos filamento.",
    "Pegadas: apoie o molde no chão, peneire farinha, polvilho ou talco por cima e levante reto.",
    "As estacas entram em grama, vaso ou caixa de areia. Em terra dura, abra o furo antes.",
    "Palito em doce: só a haste encosta no alimento, e por pouco tempo. Embale a haste em filme.",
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
  const [T, rise] = [num(params, "depth"), num(params, "relief")];
  const plain = inkOf([roles.plain]);
  const script = inkOf([roles.script && { ...roles.script, rotation: 0 }]);
  const main = inkOf([roles.figure]);
  const [folded, asleep] = [params.ears === "folded", params.face === "sleep"];
  const wanted = listed(params, "pieces");
  const keep = (region: Poly[]) => lighten(region, 0.02);
  const print = (face: Poly[], kept: Poly[], z: number, others: Poly[] = []): Slab => ({ part: "Estampa", color: "p", region: patterned(params) ? offset(offset(printOn(face, params, kept, others), -0.3), 0.3) : [], z0: z, z1: z + num(params, "patternHeight") });
  const made: Record<string, Item[]> = {};
  const add = (key: string, name: string, slabs: Slab[]) => {
    const object: BuiltObject = { name, slabs: tidy(slabs) };
    if (object.slabs.length) (made[key] ??= []).push({ object });
  };
  const hole = 4.4;
  const tint = (part: string, tone: SlabColor, region: Poly[], z = T, high = rise): Slab => ({ part, color: tone, region, z0: z, z1: z + high });

  // ---- Coelho da cesta ----
  const bunny = ((): Slab[] => {
    const body = egg(60, 72);
    const pair = ears(18, 42, 11, 27, folded);
    const feet = [-1, 1].flatMap((side) => turned(circle(1).map((poly) => ({ outer: poly.outer.map(([x, y]): Point => [x * 21, y * 14.5]), holes: [] })), side * -12, side * 15, -33.5));
    const eye = circle(hole, 0, 30.4);
    const plate = keep(subtract(soft(unite(unite(body, pair.outer), feet), 0.4, 1.6), eye));
    const face = bunnyFace(0, 11, 20, asleep);
    const name = within(put(plain, 46, 11.5, 0, -13.5), offset(body, -2));
    const pads = [-1, 1].flatMap((side) => turned([...circle(6, 0, -1.8), ...[-1, 0, 1].flatMap((i) => circle(2.3, i * 3.6, i ? 2.7 : 3.9))], side * -12, side * 15, -33.5));
    const seam = subtract(offset(feet, -0.5), offset(feet, -1.4));
    return [
      ...sheet("Base", "a", plate, T),
      print(subtract(body, feet), [...name.region, ...face.ink, ...face.blush], T, circle(hole + 3, 0, 30.4)),
      tint("Detalhes", "c", [...subtract(intersect(pair.inner, offset(plate, -1)), offset(body, 0.6)), ...face.blush, ...pads]),
      tint("Rosto", "b", [...face.ink, ...seam]),
      ...raise("Nome", name, T, T + rise),
    ];
  })();
  if (wanted.includes("bunny")) add("bunny", "Coelho da cesta", bunny);

  // ---- Nome com orelhas ----
  if (wanted.includes("name") && script.region.length) {
    const text = put(script, 88, 25);
    const around = fillHoles(soft(offset(text.region, 2.6), 1, 2.4));
    const box = boundsOf(around)!;
    const at = (box.minX + box.maxX) / 2 - (box.maxX - box.minX) * 0.06;
    const apart = 7.6;
    const topAt = (x: number) => boundsOf(intersect(around, [rect(x - 2, box.minY, x + 2, box.maxY)]))?.maxY ?? 0;
    const pair = ears(15, 33, apart, Math.min(topAt(at - apart), topAt(at + apart)) - 3, folded);
    const placed = { outer: moved(pair.outer, at, 0), inner: moved(pair.inner, at, 0) };
    // Uma argola em cada ponta, na altura do meio da letra, para a fita da cesta.
    const loop = (side: number) => { const edge = side < 0 ? box.minX : box.maxX; const wall = boundsOf(intersect(around, [side < 0 ? rect(edge, box.minY, edge + 3, box.maxY) : rect(edge - 3, box.minY, edge, box.maxY)]))!; return { x: edge + side * 2.2, y: (wall.minY + wall.maxY) / 2 }; };
    const loops = [loop(-1), loop(1)];
    const plate = keep(subtract(soft(unite(unite(around, placed.outer), loops.flatMap(({ x, y }) => circle(hole + 5, x, y))), 0.4, 1.8), loops.flatMap(({ x, y }) => circle(hole, x, y))));
    add("name", "Nome com orelhas", [...sheet("Base", "a", plate, T), tint("Detalhes", "c", subtract(intersect(placed.inner, offset(plate, -1)), offset(text.region, 1.4))), ...raise("Nome", within(text, offset(plate, -0.5)), T, T + rise)]);
  }

  // ---- Palitos ----
  if (wanted.includes("picks")) {
    const text = put(plain, 38, 8.4, 0, 0);
    const wide = Math.max(34, widthOf(text.region) + 10);
    const board = rr(wide, 14, 5);
    const head = circle(1).map((poly) => ({ outer: poly.outer.map(([x, y]): Point => [x * 30, 13.4 + y * 27]), holes: [] }));
    const pair = ears(10.4, 25, 6.4, 23, folded);
    const stick = [normalize([[-2.3, -4], [2.3, -4], [2.3, -50], [0, -56], [-2.3, -50]])];
    const paws = [-1, 1].flatMap((side) => circle(1).map((poly) => ({ outer: poly.outer.map(([x, y]): Point => [side * 10.5 + x * 7, 7.2 + y * 5.4]), holes: [] })));
    const plate = keep(soft(unite(unite(unite(board, head), pair.outer), unite(stick, paws)), 0.3, 1.2));
    const face = bunnyFace(0, 16.6, 12.4, asleep);
    const seen = offset(unite(board, paws), 0.5);
    const edge = [...subtract(subtract(offset(board, -0.2), offset(board, -1)), offset(paws, 0.5)), ...subtract(offset(paws, -0.2), offset(paws, -1))];
    for (let i = 0; i < num(params, "picks"); i++)
      add("picks", `Palito ${i + 1}`, [...sheet("Base", "a", plate, T), tint("Detalhes", "c", subtract([...subtract(intersect(pair.inner, offset(plate, -0.8)), offset(head, 0.5)), ...face.blush], seen)), tint("Rosto", "b", [...subtract(face.ink, seen), ...edge]), ...raise("Nome", within(text, offset(board, -1.4)), T, T + rise)]);
  }

  // ---- Placas de pista ----
  if (wanted.includes("hunt")) {
    const thick = T + 0.4;
    listed(params, "hunt").forEach((phrase, index) => {
      const side = index % 2 ? -1 : 1;
      const board = arrowPlate(side);
      const stake = [normalize([[-3.8, -12], [3.8, -12], [3.8, -57], [0, -68.5], [-3.8, -57]])];
      const plate = keep(soft(unite(board, stake), 0.2, 2));
      const words = phrase.split(/\s+/);
      const two = words.length > 2 || [...phrase].length > 12;
      const half = Math.ceil(words.length / 2);
      const label = two ? both(capsAt(roles.plain, words.slice(0, half).join(" "), 42, 6, 0, 5), capsAt(roles.plain, words.slice(half).join(" "), 42, 6, 0, -5)) : capsAt(roles.plain, phrase, 43, 8);
      const icon = index % 2 || !main.region.length ? flat(iconOutline(listed(params, "marks")[index % Math.max(1, listed(params, "marks").length)] ?? "egg")) : main;
      const mark = put(icon, 15, 18);
      const ink = within(both(move(mark, 1, side * -26.5, 0), move(label, 1, side * 5, 0)), offset(board, -2.2));
      const edge = subtract(offset(board, -0.9), offset(board, -1.8));
      add("hunt", `Placa ${phrase}`, [...sheet("Base", "a", plate, thick), print(offset(board, -1.4), ink.region, thick), tint("Detalhes", "b", edge, thick), ...raise("Detalhes", ink, thick, thick + rise)]);
    });
  }

  // ---- Molde de pegadas ----
  if (wanted.includes("steps")) {
    const k = num(params, "foot");
    const feet = [...footprint(-20 * k, 2 * k, k, 7), ...footprint(20 * k, -2 * k, k, -7)];
    const rim = soft(offset(feet, 6.4), 3, 8);
    const low = boundsOf(rim)!.minY;
    const label = put(plain, 40 * k, 8.4, 0, low - 1.6);
    const handle = label.region.length ? rr(Math.max(34, widthOf(label.region) + 12), 14, 6, 0, low - 1.6) : [];
    const plate = keep(subtract(soft(unite(rim, handle), 1, 3), feet));
    const thin = Math.min(T, 1.4);
    add("steps", "Molde de pegadas", [...sheet("Base", "a", plate, thin), tint("Contorno", "b", subtract(soft(offset(feet, 2.4), 0, 1.4), soft(offset(feet, 1.5), 0, 2)), thin), ...raise("Nome", within(label, offset(subtract(plate, offset(feet, 3)), -0.6)), thin, thin + rise)]);
  }

  // ---- Ovos rendados ----
  if (wanted.includes("eggs")) {
    const [w, h] = [52, 66];
    const body = egg(w, h);
    const ring = { x: 0, y: h / 2 + 2 };
    listed(params, "laces").forEach((kind, index) => {
      const tone: SlabColor = index % 2 ? "c" : "a";
      const frame = subtract(unite(body, circle(hole + 5, ring.x, ring.y)), unite(offset(body, -2.6), circle(hole, ring.x, ring.y)));
      const mesh = intersect(lace(kind, w, h), offset(body, -1.3));
      const text = kind === "name" ? put(plain, 42, 11, 0, -3) : inkOf([]);
      const band = kind === "name" ? intersect(rr(w + 10, 17, 0.5, 0, -3), body) : [];
      // O miolo entre dois fios finos demais para o bico vira renda fechada, e o furo cortado pela borda também.
      const solid = lighten(soft(unite(unite(mesh, frame), band), 0, 0.35), 0.02).map(({ outer, holes }) => ({ outer, holes: holes.filter((ring) => Math.abs(signedArea(ring)) > 1.2) }));
      const thin = Math.min(T, 1.6);
      add("eggs", `Ovo ${LACES[kind as keyof typeof LACES]?.toLowerCase() ?? kind}`, [...sheet("Base", tone, subtract(solid, circle(hole, ring.x, ring.y)), thin), ...(band.length ? [tint("Filete", "b", intersect([...rr(w, 0.9, 0.44, 0, 3.6), ...rr(w, 0.9, 0.44, 0, -9.6)], offset(body, -1)), thin), ...raise("Nome", within(text, offset(band, -0.8)), thin, thin + rise)] : [])]);
    });
  }

  // ---- Fichas ----
  if (wanted.includes("tokens")) {
    const coin = transform(shape("scallop"), 34, 0, 0, 0);
    const marks = listed(params, "marks");
    const edge = subtract(circle(28.6), circle(26.8));
    const base = sure(sheet("Base", "a", keep(coin), T));
    for (let i = 0; i < num(params, "tokens"); i++) {
      const icon = put(marks.length ? flat(iconOutline(marks[i % marks.length])) : main, 18, 19);
      add("tokens", `Ficha ${i + 1}`, [...base.map((slab) => ({ ...slab })), tint("Detalhes", "b", edge), ...raise("Detalhes", icon, T, T + rise)]);
    }
  }

  // ---- Na tela ----
  const at = (key: string) => (made[key] ?? []).map((item) => single(item));
  const gap = 6;
  const tokens = at("tokens");
  const upper = line([...at("bunny"), column([...at("name"), ...at("steps")], 9), ...(at("picks").length ? [rows(at("picks"), 6, gap)] : [])], 14);
  const hunt = at("hunt");
  const lower = line([rows(hunt, hunt.length > 4 ? 3 : 2, gap), column([line(at("eggs"), gap), rows(tokens, Math.min(5, Math.max(3, Math.ceil(tokens.length / 2))), 5)], 9)], 12);
  const sheetOf = column(some([upper, lower]), 11);
  sheetOf?.place(0, 0);

  const objects = Object.values(made).flat().map((item) => item.object);
  const boxes = objects.map((object) => boundsOf(object.slabs.flatMap((slab) => slab.region))!);
  const names = row(main, plain, 74, 16, 16);
  return {
    objects,
    warnings: [
      ...(objects.length ? [] : ["Ligue ao menos uma peça do kit."]),
      ...(designRegion(design).length ? [] : [EMPTY]),
      ...(wanted.includes("hunt") && !listed(params, "hunt").length ? ["Escolha ao menos uma frase para as placas de pista."] : []),
    ],
    ground: Math.min(0, ...boxes.map((box) => box.minY)),
    size: { width: sheetOf?.w ?? 0, height: sheetOf?.h ?? 0, depth: T + 0.4 + rise },
    largest: { width: Math.max(1, ...boxes.map((box) => box.maxX - box.minX)), height: Math.max(1, ...boxes.map((box) => box.maxY - box.minY)) },
    flat: [{ part: "Fundo", color: "a", region: fillHoles(soft(offset(names.region, 2), 0.8, 2.4)), z0: 0, z1: 1 }, ...raise("Nome", names, 1, 2)],
  };
}
