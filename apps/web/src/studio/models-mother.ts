/**
 * Kit Dia das Mães: chaveiro com uma plaquinha por filho, marcador de livro vazado, palito de vaso, tag de presente,
 * topo, porta-copo e os vales, num arquivo só. O desenho do editor tem três lugares: o nome dela, como ela é chamada
 * (Mãe, Vovó, Dinda) e uma flor.
 */
import { fitted, moved, rr, soft, turned } from "./bits";
import { currentFontVersion, designRegion, iconOutline, type Design, type DesignObject, type DesignPreset, type TextObject } from "./design";
import { boundsOf, intersect, lighten, normalize, offset, rect, shape, strokeLines, subtract, transform, unite, type Point, type Poly } from "./geometry";
import { circle, EMPTY, field, fillHoles, fitText, listed, NO_SUPPORT, num, patterned, patternGroup, PATTERN_DEFAULTS, textAt, type Built, type BuiltObject, type Field, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { printOn } from "./models-class";
import { color, FREDOKA, iconIn, SMALL } from "./models-school";
import { both, capsAt, column, flat, inkOf, line, move, put, raise, row, rows, sheet, single, some, tidy, widthOf, within, type Ink, type Item } from "./set-parts";
import { likely } from "./snug";

const SCRIPT = { name: "Pacifico", url: "/fonts/personalizados/Pacifico-Regular.ttf" };

// ---- Temas ----

interface Theme {
  label: string;
  figure: string;
  /** Peças, letras, flores e folhas, estampa. */
  colors: [string, string, string, string];
}
const THEMES: Theme[] = [
  { label: "Rosê", figure: "daisy", colors: ["#E88FA2", "#FFFFFF", "#FFD3DB", "#EDA5B4"] },
  { label: "Jardim", figure: "daisy", colors: ["#5C8F6B", "#FFFFFF", "#FFD98A", "#7AA787"] },
  { label: "Lavanda", figure: "tulip", colors: ["#8E7CC3", "#FFFFFF", "#DCCFF5", "#A595D1"] },
  { label: "Terracota", figure: "rose", colors: ["#C4694A", "#FFF3E4", "#F2C29B", "#D1836A"] },
  { label: "Marsala", figure: "rose", colors: ["#8C2F45", "#FFF3E8", "#E8A5B1", "#A1485C"] },
  { label: "Girassol", figure: "daisy", colors: ["#F0B429", "#4A3320", "#8A5A2B", "#F4C450"] },
  { label: "Azul sereno", figure: "butterfly", colors: ["#4F86B8", "#FFFFFF", "#CFE4F5", "#6D9CC7"] },
  { label: "Clássico", figure: "rose", colors: ["#26262C", "#F6E3B8", "#C9A45C", "#3D3D46"] },
];
const styleOf = ({ colors }: Theme): Params => ({ colorA: colors[0], colorB: colors[1], colorC: colors[2], colorP: colors[3] });

const VOUCHERS: [text: string, icon: string][] = [["Um abraço", "heart"], ["Café na cama", "coffee"], ["Um passeio", "sun"], ["Louça lavada", "sparkle"], ["Uma massagem", "flower"], ["Uma soneca", "moon"], ["Um filme juntos", "star"], ["Um jantar", "chefhat"]];

// ---- Contornos ----

const oval = (w: number, h: number, x = 0, y = 0): Poly[] => circle(1).map((poly) => ({ outer: poly.outer.map(([px, py]): Point => [x + px * w, y + py * h]), holes: [] }));
/** Folha de ponta fina: nasce em (x, y) e aponta para `turn` graus. */
const leaf = (long: number, wide: number, x: number, y: number, turn: number): Poly[] => {
  const side = (sign: number) => Array.from({ length: 11 }, (_, i): Point => [(i / 10) * long, Math.sin((i / 10) * Math.PI) ** 0.85 * (wide / 2) * sign]);
  return turned([normalize([...side(1), ...side(-1).reverse().slice(1, -1)])], turn, x, y);
};
const heart = (w: number, h = w * 0.92): Poly[] => fitted(shape("heart"), w, h);
/** Bilhete: recortes redondos no lugar onde ele seria destacado. */
const ticket = (w: number, h: number, at: number): Poly[] => subtract(rr(w, h, 3), [...circle(6, at, h / 2), ...circle(6, at, -h / 2)]);
/** Etiqueta de cantos cortados do lado do furo. */
const label = (w: number, h: number): Poly[] => soft([normalize([[-w / 2 + 11, h / 2], [w / 2, h / 2], [w / 2, -h / 2], [-w / 2 + 11, -h / 2], [-w / 2, -h / 2 + 12], [-w / 2, h / 2 - 12]])], 2, 0.5);

/** Ramo em arco de `from` a `to` graus, com folhas dos dois lados, mais longas no meio. */
function branch(r: number, from: number, to: number, count: number, size: number): { stem: Poly[]; leaves: Poly[] } {
  const at = (t: number): [Point, number] => { const a = ((from + (to - from) * t) * Math.PI) / 180; return [[Math.cos(a) * r, Math.sin(a) * r], (a * 180) / Math.PI + (to > from ? 90 : -90)]; };
  const turn = to > from ? 1 : -1;
  const leaves = Array.from({ length: count }, (_, i) => {
    const t = (i + 0.7) / count;
    const [[x, y], way] = at(t);
    const long = size * (0.72 + 0.28 * Math.sin(t * Math.PI));
    return [...leaf(long, long * 0.42, x, y, way + 38 * turn), ...leaf(long, long * 0.42, x, y, way - 38 * turn)];
  }).flat();
  const [end, way] = at(1);
  return { stem: strokeLines([Array.from({ length: 25 }, (_, i) => at(i / 24)[0])], 1), leaves: soft(unite(leaves, leaf(size * 0.8, size * 0.34, end[0], end[1], way)), 0, 0.2) };
}

/** Trepadeira vazada do marcador: caule em onda, folhas que tocam a moldura e uma flor em cada curva. */
function vine(w: number, low: number, high: number, flower: Ink): { solid: Poly[]; flowers: Ink } {
  const tall = high - low;
  const swing = w * 0.24;
  const waves = Math.max(1, Math.round(tall / 62));
  const at = (t: number): Point => [Math.sin(t * Math.PI * 2 * waves) * swing, low + t * tall];
  const stem = strokeLines([Array.from({ length: 49 }, (_, i) => at(i / 48))], 1.8);
  const parts: Poly[] = [];
  const flowers: Ink[] = [];
  const curves = waves * 2;
  for (let i = 0; i < curves; i++) {
    const [x, y] = at((i + 0.5) / curves);
    const side = Math.sign(x) || 1;
    // A flor encosta na moldura, e a folha comprida do outro lado também: são elas que prendem o caule.
    const open = put(flower, w * 0.66, w * 0.66, side * w * 0.2, y);
    flowers.push(open);
    // Flor de pétalas soltas precisa de um fundo inteiro, ou cada pétala cairia da peça.
    parts.push(...fillHoles(soft(offset(open.region, 1), 0.4, 0.8)), ...leaf(w * 0.72, w * 0.24, x, y, side > 0 ? 158 : 22));
    for (const t of [0.12, 0.88]) {
      const [lx, ly] = at((i + t) / curves);
      const up = side > 0 ? 62 : 118;
      parts.push(...leaf(w * 0.4, w * 0.17, lx, ly, up + (t < 0.5 ? 62 : -62) * side), ...leaf(w * 0.4, w * 0.17, lx, ly, up + (t < 0.5 ? -58 : 58) * side));
    }
  }
  return { solid: unite(stem, parts), flowers: both(...flowers) };
}

// ---- Peças ----

const PIECES: Record<string, [label: string, art: () => Poly[]]> = {
  heart: ["Chaveiro dos filhos", () => unite(subtract(moved(heart(34), 0, 6), circle(4, 0, 15)), [...subtract(rr(30, 7, 3.4, 0, -14), circle(2.6, -11, -14)), ...subtract(rr(30, 7, 3.4, 0, -23), circle(2.6, -11, -23))])],
  mark: ["Marcador de livro", () => subtract(rr(20, 54, 4), subtract(rr(15, 32, 2, 0, 8), vine(15, -8, 24, flat(iconOutline("daisy"))).solid))],
  stick: ["Palito de vaso", () => subtract(unite(unite(rr(44, 15, 5, 0, 4), rr(4, 36, 1.4, 0, -16)), fitted(iconOutline("daisy"), 17, 17, 0, 15)), rr(28, 3.6, 1.4, 0, 3))],
  tag: ["Tag de presente", () => subtract(label(46, 26), [...circle(4.4, -17, 0), ...rr(20, 3, 1.4, 4, 4), ...rr(24, 4, 1.8, 4, -4)])],
  topper: ["Topo de bolo", () => unite(soft([...circle(15, -12, 8), ...circle(13, 0, 6), ...circle(14, 12, 8)], 1, 3), [...rr(2.4, 30, 1, -9, -10), ...rr(2.4, 30, 1, 9, -10)])],
  coaster: ["Porta-copo", () => subtract(circle(42), [...branch(15, -70, 60, 4, 6).leaves, ...branch(15, 250, 120, 4, 6).leaves, ...rr(15, 4, 1.8)])],
  vouchers: ["Vales", () => subtract(ticket(46, 24, -9), [...heart(8).flatMap((poly) => moved([poly], -16, 0)), ...rr(20, 3, 1.4, 7, 4), ...rr(22, 3.4, 1.6, 7, -3.4)])],
};

// ---- O desenho ----

const NAME = { width: 58, high: 14, y: -18 };
const CALL = { width: 78, high: 30 };
const beside = (text: string, size: number) => likely(text, size) / 2 + 11;
const motherText = (text: string, main: string, call = "Mãe"): DesignObject[] => {
  const size = fitText(text, NAME.width, NAME.high);
  return [textAt(FREDOKA, text, 7, NAME.y, size), textAt(SCRIPT, call, 0, 11, fitText(call, CALL.width, CALL.high)), iconIn(main, 7 - beside(text, size), NAME.y, 17)];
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
const preset = (theme: Theme, call = "Mãe"): DesignPreset => ({ key: `${theme.label} ${call}`, label: call === "Mãe" ? theme.label : call, style: styleOf(theme), objects: ({ text }) => motherText(text, theme.figure, call) });
const themeField: Field = { kind: "mood", key: "mood", label: "Temas prontos", hint: "Troca as cores de uma vez. Depois mude a que quiser.", options: THEMES.map((theme) => ({ key: theme.label, label: theme.label, set: styleOf(theme) })) };

export const motherSet: StudioModel = {
  label: "Kit Dia das Mães",
  summary: "Chaveiro com o nome de cada filho, marcador de livro vazado, palito de vaso, tag, topo, porta-copo e vales de presente.",
  formats: null,
  usesBorder: false,
  styled: true,
  patternOn: "a",
  elevation: 0.2,
  azimuth: -0.12,
  canvas: 110,
  maxNames: 4,
  lighter: { desk: { pieces: "" }, tile: { pieces: "heart,tag" } },
  presets: { size: 90, keep: () => false, own: [...THEMES.map((theme) => preset(theme)), preset(THEMES[1], "Vovó"), preset(THEMES[2], "Dinda")] },
  defaults: {
    pieces: "heart,mark,stick,tag,topper,coaster,vouchers", children: "Davi, Lia", garden: "Jardim da", wish: "Feliz Dia das Mães", vouchers: VOUCHERS.slice(0, 4).map(([text]) => text).join(","),
    depth: 2, relief: 0.4, sticks: 70, ...PATTERN_DEFAULTS, patternHeight: 0.2,
    colorA: "#E88FA2", colorB: "#FFFFFF", colorC: "#FFD3DB", colorP: "#EDA5B4",
  },
  groups: [
    { label: "Tema", open: true, fields: [themeField] },
    {
      label: "Peças do kit",
      open: true,
      fields: [
        { kind: "picks", key: "pieces", label: "O que entra", hint: "Ligue só o que vai usar: menos peças, menos filamento.", options: Object.entries(PIECES).map(([key, [name, draw]]) => ({ key, label: name, art: draw })), most: Object.keys(PIECES).length },
        { kind: "text", key: "children", label: "Nomes dos filhos", hint: "Separe por vírgula. Sai uma plaquinha para cada um, até 6.", placeholder: "Davi, Lia", most: 80, when: has("heart") },
        { kind: "picks", key: "vouchers", label: "Vales", hint: "Sai um bilhete para cada vale.", options: VOUCHERS.map(([key]) => ({ key, label: key })), own: "Outro vale", most: 10, when: has("vouchers") },
        { kind: "text", key: "garden", label: "Frase do palito de vaso", hint: "O nome entra embaixo dela.", placeholder: "Jardim da", most: 22, when: has("stick") },
        { kind: "text", key: "wish", label: "Frase da tag", placeholder: "Feliz Dia das Mães", most: 28, when: has("tag") },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [color("colorA", "Peças"), color("colorB", "Nome e frases"), color("colorC", "Flores e folhas")],
    },
    {
      label: "Medidas",
      fields: [
        field("depth", "Espessura das peças", [1.6, 3, 0.2]),
        field("relief", "Altura do relevo", [0.4, 1.2, 0.2]),
        field("sticks", "Comprimento das hastes", [40, 100, 5], "As do topo de bolo e a do palito de vaso.", { when: (params) => has("stick")(params) || has("topper")(params) }),
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 90 }, objects: motherText(text, "daisy"), border: { enabled: false, width: 1.6 } }),
  rename(design, name) {
    const { plain, figure } = rolesOf(design);
    if (!plain) return design;
    const size = (plain.size * fitText(name || "A", NAME.width, NAME.high)) / fitText(plain.text || "A", NAME.width, NAME.high);
    const by = (likely(name, size) - likely(plain.text, plain.size)) / 2;
    return {
      ...design,
      objects: design.objects.map((object) => {
        if (object === plain) return { ...plain, text: name, size };
        return object === figure && Math.abs(object.y - plain.y) < object.size / 2 ? { ...object, x: object.x + (object.x < plain.x ? -by : by) } : object;
      }),
    };
  },
  printNotes: [
    "Tudo imprime deitado, com a frente para cima. " + NO_SUPPORT,
    "O relevo de todas as peças, menos o do porta-copo, fica na mesma altura: a impressora troca de cor poucas vezes.",
    "Chaveiro: o coração e as plaquinhas vão na mesma argola, de 20 mm ou maior.",
    "Porta-copo: use PETG se a caneca for muito quente. O PLA amolece perto de 60 °C.",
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
  const plain = inkOf([roles.plain]);
  const call = inkOf([roles.script && { ...roles.script, rotation: 0 }]);
  // O nome dela na letra cursiva do kit.
  const script = (text: string, y = 0) => inkOf([roles.script && { ...roles.script, text, x: 0, y, size: 20, rotation: 0, arc: undefined }]);
  const words = (roles.plain?.text.trim() ?? "").split(/\s+/).filter(Boolean);
  const half = Math.ceil(words.length / 2);
  const oneLine = script(words.join(" "));
  const twoLines = words.length > 1 ? both(script(words.slice(0, half).join(" "), 10), script(words.slice(half).join(" "), -11)) : oneLine;
  /** Nome comprido vai em duas linhas quando assim a letra fica maior. */
  const sign = (w: number, h: number, x = 0, y = 0): Ink => {
    const scale = (ink: Ink) => { const box = boundsOf(ink.region); return box ? Math.min(w / (box.maxX - box.minX), h / (box.maxY - box.minY)) : 0; };
    return put(scale(twoLines) > scale(oneLine) * 1.15 ? twoLines : oneLine, w, h, x, y);
  };
  const main = roles.figure ? inkOf([roles.figure]) : inkOf([]);
  const bloom: Ink = main.region.length ? main : flat(iconOutline("daisy"));
  const wanted = listed(params, "pieces");
  const keep = (region: Poly[]) => lighten(region, 0.02);
  const print = (face: Poly[], kept: Poly[], z: number): Slab => ({ part: "Estampa", color: "p", region: patterned(params) ? offset(offset(printOn(face, params, kept), -0.3), 0.3) : [], z0: z, z1: z + num(params, "patternHeight") });
  const made: Record<string, Item[]> = {};
  const add = (key: string, name: string, slabs: Slab[]) => {
    const object: BuiltObject = { name, slabs: tidy(slabs) };
    if (object.slabs.length) (made[key] ??= []).push({ object });
  };
  const tint = (part: string, tone: SlabColor, region: Poly[], z = T): Slab => ({ part, color: tone, region, z0: z, z1: z + rise });
  /** A flor toma a cor das flores, menos nas partes em que a pessoa pôs cor própria. */
  const petals = (ink: Ink, z = T): Slab[] => ink.tints.map(({ tone, region }) => tint(tone === "b" ? "Flores" : `Flores ${tone}`, tone === "b" ? "c" : tone, region, z));
  const hole = 4.4;

  // ---- Chaveiro: coração e uma plaquinha por filho ----
  if (wanted.includes("heart")) {
    const body = heart(54, 48);
    // A argola nasce no vão do coração e deixa a frente inteira para a palavra.
    const top = boundsOf(intersect(body, [rect(-0.5, -40, 0.5, 40)]))!.maxY + 2.6;
    const plate = keep(subtract(soft(unite(body, circle(hole + 5.4, 0, top)), 0.4, 1), circle(hole, 0, top)));
    const text = put(call, 37, 18, 0, 5.2);
    const flowers = put(bloom, 11, 11, 0, -10.4);
    const edge = subtract(offset(body, -1.1), offset(body, -2));
    add("heart", "Coração", [...sheet("Base", "a", plate, T), print(offset(body, -1.6), [...text.region, ...flowers.region], T), tint("Filete", "c", subtract(edge, offset(text.region, 0.8))), ...raise("Nome", text, T, T + rise), ...petals(within(flowers, subtract(offset(body, -2.4), offset(text.region, 0.6))))]);
    for (const name of listed(params, "children").slice(0, 6)) {
      const letters = roles.plain ? put(inkOf([{ ...roles.plain, text: name, rotation: 0, arc: undefined }]), 42, 7.6) : inkOf([]);
      const long = Math.max(26, widthOf(letters.region) + 17);
      const pill = rr(long, 13, 6.4);
      const at = -long / 2 + 6.4;
      add("heart", `Plaquinha ${name}`, [...sheet("Base", "a", keep(subtract(pill, circle(hole, at, 0))), T), ...raise("Nome", within(move(letters, 1, 3.8, 0), offset(pill, -1)), T, T + rise)]);
    }
  }

  // ---- Marcador de livro ----
  if (wanted.includes("mark")) {
    const [w, h, foot, thin] = [32, 134, 46, Math.min(T, 1.2)];
    const outer = rr(w, h, 6);
    const [low, high] = [-h / 2 + foot, h / 2 - 9];
    const window = soft([rect(-w / 2 + 3, low, w / 2 - 3, high)], 3, 0);
    const twine = vine(w - 5, low - 1, high + 1, bloom);
    const openwork = intersect(twine.solid, offset(window, 0.6));
    const plate = lighten(soft(unite(subtract(subtract(outer, window), circle(hole, 0, h / 2 - 4.9)), openwork), 0, 0.3), 0.02);
    // O nome sobe na vertical: assim ele fica grande mesmo num marcador estreito.
    const upright = (ink: Ink): Ink => ({ region: turned(ink.region, 90), tints: ink.tints.map((one) => ({ ...one, region: turned(one.region, 90) })) });
    const text = move(upright(sign(foot - 9, 23)), 1, 0, -h / 2 + foot / 2);
    add("mark", "Marcador de livro", [...sheet("Base", "a", plate, thin), ...petals(within(twine.flowers, offset(intersect(plate, offset(outer, -1)), -0.4)), thin), ...raise("Nome", within(text, offset(outer, -1.6)), thin, thin + rise)]);
  }

  // ---- Palito de vaso ----
  if (wanted.includes("stick")) {
    const name = sign(60, 16, 0, -3.2);
    const phrase = capsAt(roles.plain, String(params.garden ?? ""), 52, 4, 0, 9.6);
    const wide = Math.max(50, widthOf(name.region) + 13, widthOf(phrase.region) + 16);
    const board = rr(wide, 30, 9);
    const flower = put(bloom, 24, 24, 0, 23.4);
    const side = [...leaf(15, 6.4, 7, 15, 24), ...leaf(15, 6.4, -7, 15, 156)];
    const stake = [normalize([[-3, -12], [3, -12], [3, -15 - haft + 9], [0, -15 - haft], [-3, -15 - haft + 9]])];
    const plate = keep(soft(unite(unite(board, stake), [...soft(fillHoles(offset(flower.region, 1.8)), 0.6, 1.5), ...offset(side, 1.4)]), 0.2, 1.4));
    const shown = (region: Poly[]) => subtract(region, offset(board, 0.4));
    add("stick", "Palito de vaso", [
      ...sheet("Base", "a", plate, T),
      print(offset(board, -1.6), [...name.region, ...phrase.region], T),
      tint("Filete", "c", subtract(subtract(offset(board, -1.1), offset(board, -2)), offset(name.region, 0.6))),
      tint("Folhas", "b", subtract(shown(side), offset(flower.region, 0.8))),
      ...petals({ region: shown(flower.region), tints: flower.tints.map((one) => ({ ...one, region: shown(one.region) })) }),
      ...raise("Nome", within(both(name, phrase), offset(board, -0.8)), T, T + rise),
    ]);
  }

  // ---- Tag de presente ----
  if (wanted.includes("tag")) {
    const [w, h] = [84, 44];
    const board = label(w, h);
    const eye = { x: -w / 2 + 7.4, y: 0 };
    const plate = keep(subtract(board, circle(hole + 0.6, eye.x, eye.y)));
    const phrase = capsAt(roles.plain, String(params.wish ?? ""), 56, 3.8, 5, 12.4);
    const name = sign(48, 23, 1.5, -5);
    const corner = put(bloom, 11, 11, w / 2 - 10.5, -h / 2 + 9.4);
    const text = within(both(name, phrase), offset(board, -2.6));
    // Folha que esbarra no nome sai inteira: cortada, ela vira lasca.
    const twig = [leaf(11, 4.6, w / 2 - 15, -h / 2 + 7.6, 172), leaf(9, 4, w / 2 - 8.6, -h / 2 + 14, 84)].filter((one) => !intersect(one, offset(text.region, 0.8)).length).flat();
    const free = (region: Poly[]) => subtract(region, offset(text.region, 0.8));
    add("tag", "Tag de presente", [
      ...sheet("Base", "a", plate, T),
      print(offset(board, -1.6), [...text.region, ...corner.region, ...twig, ...circle(hole + 4, eye.x, eye.y)], T),
      tint("Filete", "c", free(subtract(subtract(subtract(offset(board, -1.1), offset(board, -2)), offset(corner.region, 0.8)), offset(twig, 0.6)))),
      tint("Folhas", "b", free(subtract(twig, offset(corner.region, 0.8)))),
      ...petals({ region: free(corner.region), tints: corner.tints.map((one) => ({ ...one, region: free(one.region) })) }),
      ...raise("Nome", text, T, T + rise),
    ]);
  }

  // ---- Topo de bolo ----
  if (wanted.includes("topper") && call.region.length) {
    const text = put(call, 108, 48);
    const around = fillHoles(soft(offset(text.region, 2.8), 1, 3));
    const box = boundsOf(around)!;
    const reach = (box.maxX - box.minX) * 0.27;
    const mid = (box.minX + box.maxX) / 2;
    // A haste desce de onde a letra chega mais baixo, perto do lugar pedido: nunca do vão entre duas pernas.
    const foot = (x: number) => boundsOf(intersect(around, [rect(x - 1.9, box.minY, x + 1.9, box.maxY)]))?.minY ?? box.maxY;
    const stick = (wish: number): Poly[] => {
      const x = Array.from({ length: 13 }, (_, i) => wish + (i - 6) * 1.5).sort((a, b) => foot(a) + Math.abs(a - wish) * 0.06 - foot(b) - Math.abs(b - wish) * 0.06)[0];
      const top = foot(x) + 5;
      return [normalize([[x - 1.9, top], [x + 1.9, top], [x + 1.9, box.minY - haft + 6], [x, box.minY - haft], [x - 1.9, box.minY - haft + 6]])];
    };
    const plate = keep(soft(unite(around, [...stick(mid - reach), ...stick(mid + reach)]), 0.2, 1.4));
    add("topper", "Topo de bolo", [...sheet("Base", "a", plate, T), ...raise("Nome", within(text, offset(plate, -0.5)), T, T + rise)]);
  }

  // ---- Porta-copo ----
  if (wanted.includes("coaster")) {
    const [d, floor] = [90, 1.8];
    const plate = circle(d).map((poly) => poly);
    const rim = subtract(circle(d), circle(d - 3.6));
    const [right, left] = [branch(31.5, -64, 58, 6, 12.5), branch(31.5, 244, 122, 6, 12.5)];
    const big = put(bloom, 15, 15, 0, -31);
    const small = [move(put(bloom, 8, 8), 1, 12.6, -29), move(put(bloom, 8, 8), 1, -12.6, -29)];
    const flowers = both(big, ...small);
    const green = subtract(unite([...right.stem, ...right.leaves], [...left.stem, ...left.leaves]), offset(flowers.region, 0.8));
    const name = sign(40, 26, 0, 1);
    // O desenho fica abaixo da beira: a caneca apoia no aro e não balança.
    add("coaster", "Porta-copo", [...sheet("Base", "a", plate, floor), { part: "Aro", color: "a", region: rim, z0: floor, z1: floor + 1.2 }, print(circle(d - 5), [...name.region, ...green, ...flowers.region], floor), tint("Folhas", "b", intersect(green, circle(d - 6)), floor), ...petals(within(flowers, circle(d - 6)), floor), ...raise("Nome", within(name, circle(54)), floor, floor + rise)]);
  }

  // ---- Vales ----
  if (wanted.includes("vouchers")) {
    const [w, h, at, thin] = [70, 34, -14, Math.min(T, 1.6)];
    const body = ticket(w, h, at);
    const plate = keep(body);
    listed(params, "vouchers").forEach((text) => {
      const icon = VOUCHERS.find(([key]) => key === text)?.[1];
      const mark = put(icon ? flat(iconOutline(icon)) : bloom, 12, 13.5, (-w / 2 + at) / 2 + 0.3, 0);
      const words = text.split(/\s+/);
      const half = Math.ceil(words.length / 2);
      const two = [...text].length > 10 && words.length > 1;
      const head = capsAt(roles.plain, "Vale", 20, 3.8, 10.4, two ? 9 : 6.6);
      const label = two ? both(capsAt(roles.plain, words.slice(0, half).join(" "), 39, 5.4, 10.4, 0), capsAt(roles.plain, words.slice(half).join(" "), 39, 5.4, 10.4, -8.6)) : capsAt(roles.plain, text, 39, 6.6, 10.4, -3.6);
      const dashes = Array.from({ length: 6 }, (_, i) => rr(0.9, 2.4, 0.4, at, (i - 2.5) * 4.1)).flat();
      const ink = within(both(head, label), offset(body, -1.6));
      add("vouchers", `Vale ${text}`, [...sheet("Base", "a", plate, thin), print(offset(body, -1.6), [...ink.region, ...mark.region, ...dashes], thin), tint("Filete", "c", [...subtract(offset(body, -1.1), offset(body, -2)), ...dashes], thin), ...petals(within(mark, offset(body, -2.4)), thin), ...raise("Nome", ink, thin, thin + rise)]);
    });
  }

  // ---- Na tela ----
  const at = (key: string) => (made[key] ?? []).map((item) => single(item));
  const [charm, ...pills] = at("heart");
  const gap = 6;
  const vouchers = at("vouchers");
  const upper = line([...at("topper"), ...at("stick"), column([charm ?? null, rows(pills, pills.length > 3 ? 2 : 1, 4)], gap)], 10);
  const lower = line([...at("mark"), column([...at("tag"), ...at("coaster")], 8), rows(vouchers, vouchers.length > 4 ? 2 : 1, gap)], 10);
  const sheetOf = column(some([upper, lower]), 10);
  sheetOf?.place(0, 0);

  const objects = Object.values(made).flat().map((item) => item.object);
  const boxes = objects.map((object) => boundsOf(object.slabs.flatMap((slab) => slab.region))!);
  const names = both(put(call, 70, 24, 0, 11), row(bloom, plain, 66, 13, 15, 0, -13));
  return {
    objects,
    warnings: [
      ...(objects.length ? [] : ["Ligue ao menos uma peça do kit."]),
      ...(designRegion(design).length ? [] : [EMPTY]),
      ...(wanted.includes("heart") && !listed(params, "children").length ? ["Escreva o nome de ao menos um filho, ou o chaveiro sai só com o coração."] : []),
    ],
    ground: Math.min(0, ...boxes.map((box) => box.minY)),
    size: { width: sheetOf?.w ?? 0, height: sheetOf?.h ?? 0, depth: Math.max(T + rise, wanted.includes("coaster") ? 3 : 0) },
    largest: { width: Math.max(1, ...boxes.map((box) => box.maxX - box.minX)), height: Math.max(1, ...boxes.map((box) => box.maxY - box.minY)) },
    flat: [{ part: "Fundo", color: "a", region: fillHoles(soft(offset(names.region, 2), 0.8, 2.4)), z0: 0, z1: 1 }, ...raise("Nome", names, 1, 2)],
  };
}
