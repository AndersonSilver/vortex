/**
 * Kit escolar com nome: marcadores de matéria, réguas, chaveiros, tag de mochila, clipes e protetores
 * de lápis num arquivo só. O desenho do editor tem cinco lugares: o nome de ler, o nome em letra cursiva,
 * a inicial e duas figuras. Cada peça pega dali o que precisa e ajusta ao tamanho dela.
 */
import { fitted, moved, rr, soft } from "./bits";
import { currentFontVersion, designColors, designRegion, iconOutline, letterOutlines, type Design, type DesignObject, type DesignPreset, type TextObject } from "./design";
import { boundsOf, intersect, lighten, offset, rect, strokeLines, subtract, transform, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, EMPTY, field, fillHoles, fitText, listed, NO_SUPPORT, num, on, patterned, patternGroup, PATTERN_DEFAULTS, textAt, type Built, type BuiltObject, type Field, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { printOn, stencilHole, STENCILS } from "./models-class";
import { art, band, bored, color, EDGES, figure, FREDOKA, iconIn, pencilGhost, SMALL } from "./models-school";
import { likely } from "./snug";

const SCRIPT = { name: "Pacifico", url: "/fonts/personalizados/Pacifico-Regular.ttf" };
const SLAB = { name: "Alfa Slab One", url: "/fonts/personalizados/AlfaSlabOne-Regular.ttf" };

// ---- Temas ----

interface Theme {
  label: string;
  figure: string;
  second: string;
  clips: string[];
  /** Peças, letras, segunda cor das peças, estampa. */
  colors: [string, string, string, string];
}
const THEMES: Theme[] = [
  { label: "Jardim", figure: "butterfly", second: "rose", clips: ["daisy", "tulip", "butterfly", "cat"], colors: ["#EC4284", "#FFFFFF", "#F98BB6", "#F56FA3"] },
  { label: "Dinossauros", figure: "dino", second: "car", clips: ["ball", "car", "rocket", "dino"], colors: ["#1F4FD0", "#FFFFFF", "#5E92F2", "#3F6DE2"] },
  { label: "Espaço", figure: "astronaut", second: "planet", clips: ["rocket", "planet", "moon", "astronaut"], colors: ["#2A2E6E", "#FFFFFF", "#7C6CF0", "#434894"] },
  { label: "Bichinhos", figure: "cat", second: "bunny", clips: ["cat", "dog", "bunny", "bear"], colors: ["#FF8A3D", "#FFFFFF", "#FFC15E", "#FFA466"] },
  { label: "Fundo do mar", figure: "whale", second: "mermaid", clips: ["whale", "mermaid", "star", "drop"], colors: ["#14989A", "#FFFFFF", "#6CCBC6", "#37ADAE"] },
  { label: "Esportes", figure: "ball", second: "basketball", clips: ["ball", "basketball", "trophy", "medal"], colors: ["#1E8A4C", "#FFFFFF", "#F2B632", "#3DA267"] },
  { label: "Música", figure: "guitar", second: "headset", clips: ["guitar", "note", "headset", "bolt"], colors: ["#23242E", "#FFFFFF", "#E0455E", "#3B3D4B"] },
  { label: "Games", figure: "gamepad", second: "robot", clips: ["gamepad", "robot", "ghost", "bolt"], colors: ["#6C3BF0", "#FFFFFF", "#A98BFF", "#865CF5"] },
  { label: "Docinhos", figure: "icecream", second: "strawberry", clips: ["icecream", "strawberry", "heart", "bow"], colors: ["#B48AF0", "#FFFFFF", "#FF9FC2", "#C5A4F5"] },
  { label: "Realeza", figure: "crown", second: "bow", clips: ["crown", "heart", "gem", "bow"], colors: ["#8450CC", "#FFF1C2", "#C6A3EE", "#9A6CDA"] },
  { label: "Transportes", figure: "car", second: "plane", clips: ["car", "plane", "truck", "rocket"], colors: ["#DE3A36", "#FFFFFF", "#FFB72E", "#EA5B57"] },
  { label: "Natural", figure: "bear", second: "leaf", clips: ["bear", "leaf", "moon", "star"], colors: ["#E4CFAF", "#26262C", "#C9A679", "#D6BC96"] },
];
const styleOf = ({ figure: main, second, clips, colors }: Theme): Params => ({ figure: main, second, clips: clips.join(","), colorA: colors[0], colorB: colors[1], colorC: colors[2], colorP: colors[3] });

const FIGURES: Record<string, string> = {
  butterfly: "Borboleta", rose: "Rosa", daisy: "Margarida", tulip: "Tulipa", flower: "Flor", leaf: "Folha", cat: "Gatinho", dog: "Cachorrinho", bunny: "Coelhinho", bear: "Ursinho", paw: "Patinha", dino: "Dinossauro",
  whale: "Baleia", mermaid: "Sereia", ball: "Futebol", basketball: "Basquete", trophy: "Troféu", medal: "Medalha", car: "Carro", truck: "Caminhão", plane: "Avião", rocket: "Foguete", astronaut: "Astronauta", planet: "Planeta",
  moon: "Lua", star: "Estrela", bolt: "Raio", robot: "Robô", gamepad: "Controle", ghost: "Fantasma", guitar: "Guitarra", note: "Nota", headset: "Headset", crown: "Coroa", bow: "Laço", heart: "Coração", gem: "Diamante",
  icecream: "Sorvete", strawberry: "Morango", drop: "Gota",
};
const figures = Object.fromEntries(Object.entries(FIGURES).map(([key, label]) => [key, [label, () => iconOutline(key)]])) as Record<string, [string, () => Poly[]]>;

// ---- Peças ----

const PIECES: Record<string, [label: string, art: () => Poly[]]> = {
  markers: ["Matérias", () => markerShape("bar", 10).solid],
  window: ["Régua janela", () => subtract(rr(44, 15, 2), rr(38, 3, 0.8, 0, 2))],
  shapes: ["Régua formas", () => subtract(rr(44, 15, 2), [...circle(7, -3, -1.5), ...fitted([rect(0, 0, 1, 1)], 6, 6, 6.5, -1.5), ...stencilHole("#star", 7.4, 15.5, -1.5)])],
  initial: ["Inicial", () => subtract(unite(unite([rect(-3, -14, 3, 12)], [rect(-10, 8, 10, 14), rect(-10, -16, 10, -10)]), unite(rr(30, 9, 4.4), circle(8, -11, 15))), circle(3.6, -11, 15))],
  name: ["Nome", () => subtract(unite(soft([...circle(13, -8, 2), ...circle(11, 1, 0), ...circle(12, 10, 1), rect(-10, -6, 12, 3)], 1, 3), circle(8, -18, 2)), circle(3.6, -18, 2))],
  backpack: ["Mochila", () => subtract(packShape().plate, rr(25, 11, 3, 0, -15))],
  clips: ["Clipes", () => unite(clipWire(), circle(15, 0, 8))],
  cover: ["Protetor", () => subtract(rr(38, 12, 2.6), rr(26, 3, 1))],
  letters: ["Nome no lápis", () => [rect(-16, -6, -12, 6), rect(-12, 2, -4, 6), rect(-12, -2, -6, 1), rect(-1, -6, 3, 6), rect(3, -6, 9, -2), rect(12, -6, 16, 6)]],
  charms: ["Mini chaveiros", () => subtract(unite(unite(circle(17), rr(9, 20, 4.4, 0, -8)), rr(8, 14, 3.9, 0, 11)), circle(3.6, 0, 14.4))],
  pill: ["Plaquinha", () => subtract(rr(44, 12, 5.9), circle(4, -16.4, 0))],
  strap: ["Passador", () => subtract(rr(46, 16, 3), [...rr(3, 11, 1.4, -18.6, 0), ...rr(3, 11, 1.4, 18.6, 0)])],
};
const SUBJECTS: Record<string, string> = {
  Arte: "palette", Biologia: "leaf", "Educação Física": "ball", "Ensino Religioso": "heart", Física: "bolt", Geografia: "planet", História: "clock", Inglês: "star", Matemática: "ruler", Português: "book", Química: "drop",
  Ciências: "butterfly", Redação: "note", Literatura: "book", Filosofia: "moon", Sociologia: "house", Espanhol: "sun", Música: "guitar", Informática: "laptop", Robótica: "robot",
};
const FIRST_SUBJECTS = Object.keys(SUBJECTS).slice(0, 11);

// ---- O desenho ----

/** A inicial sai sem acento: na letra grande o acento ficaria solto do chaveiro. */
const firstOf = (text: string) => ([...text.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "")][0] ?? "").toLocaleUpperCase("pt-BR");
const NAME = { width: 58, high: 13, y: 24 };
const CURSIVE = { width: 47, high: 17 };
const beside = (text: string, size: number) => likely(text, size) / 2 + 12;
const kitText = (text: string, main: string, second: string, fonts = { plain: FREDOKA, script: SCRIPT, initial: SLAB }): DesignObject[] => {
  const size = fitText(text, NAME.width, NAME.high);
  return [
    textAt(fonts.plain, text, 0, NAME.y, size),
    textAt(fonts.script, text, 0, -16, fitText(text, CURSIVE.width, CURSIVE.high), { rotation: 6 }),
    textAt(fonts.initial, firstOf(text), 0, -16, 38),
    iconIn(main, -beside(text, size), NAME.y, 16),
    iconIn(second, beside(text, size), NAME.y, 16),
  ];
};

interface Roles {
  plain?: TextObject;
  script?: TextObject;
  initial?: TextObject;
  figures: DesignObject[];
}
/** Quem é quem no desenho. A inicial é o último texto de uma letra só; os outros são o nome, na ordem. */
function rolesOf({ objects }: Design): Roles {
  const texts = objects.filter((object): object is TextObject => object.kind === "text" && object.text.trim() !== "");
  const last = texts[texts.length - 1];
  const initial = texts.length > 1 && [...last.text.trim()].length === 1 ? last : undefined;
  const [plain, script] = texts.filter((text) => text !== initial);
  return { plain, script: script ?? plain, initial: initial ?? (plain && { ...plain, text: firstOf(plain.text), size: 38 }), figures: objects.filter((object) => object.kind !== "text") };
}

/** Uma parte do desenho com as cores que ela tem, pronta para ir a qualquer tamanho. */
interface Ink {
  region: Poly[];
  tints: { tone: SlabColor; region: Poly[] }[];
}
function inkOf(objects: (DesignObject | undefined)[]): Ink {
  const design: Design = { format: { kind: "bar", size: 80 }, border: { enabled: false, width: 1.6 }, objects: objects.filter((object): object is DesignObject => !!object) };
  const region = designRegion(design);
  const own = designColors(design).map(({ hex, region: part }) => ({ tone: hex as SlabColor, region: intersect(part, region) }));
  const rest = own.length ? subtract(region, own.flatMap((one) => one.region)) : region;
  return { region, tints: [{ tone: "b" as SlabColor, region: rest }, ...own].filter((one) => one.region.length > 0) };
}
const flat = (region: Poly[]): Ink => ({ region, tints: region.length ? [{ tone: "b", region }] : [] });
const move = (ink: Ink, scale: number, x: number, y: number): Ink => ({ region: transform(ink.region, scale, 0, x, y), tints: ink.tints.map((one) => ({ ...one, region: transform(one.region, scale, 0, x, y) })) });
/** Letra de poucos milímetros não precisa de tantos pontos quanto um letreiro. O corte é de milésimos: não se vê. */
const fine = (region: Poly[]) => lighten(region, 0.005);
/** A tinta ajustada à caixa, centrada em (x, y). */
function put(ink: Ink, w: number, h: number, x = 0, y = 0): Ink {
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
function capsAt(from: TextObject | undefined, text: string, w: number, h: number, x = 0, y = 0): Ink {
  // O "H" do fim só mede onde a letra começa e termina.
  const glyphs = from && text.trim() ? letterOutlines({ ...from, text: `${text.trim().toLocaleUpperCase("pt-BR")}H`, size: 20, rotation: 0, arc: undefined, x: 0, y: 0 }) : [];
  const rule = glyphs.length ? boundsOf(glyphs[glyphs.length - 1].polys) : null;
  const region = glyphs.slice(0, -1).flatMap((glyph) => glyph.polys);
  const box = boundsOf(region);
  if (!box || !rule) return { region: [], tints: [] };
  const scale = Math.min(w / (box.maxX - box.minX), h / (rule.maxY - rule.minY));
  return flat(fine(transform(region, scale, 0, x - ((box.minX + box.maxX) / 2) * scale, y - ((rule.minY + rule.maxY) / 2) * scale)));
}
const both = (...inks: Ink[]): Ink => ({ region: inks.flatMap((ink) => ink.region), tints: inks.flatMap((ink) => ink.tints) });
const widthOf = (polys: Poly[]) => { const box = boundsOf(polys); return box ? box.maxX - box.minX : 0; };
/** Figura e nome lado a lado, juntos no meio da caixa. */
function row(icon: Ink, name: Ink, w: number, h: number, side: number, x = 0, y = 0): Ink {
  if (!icon.region.length) return put(name, w, h, x, y);
  const mark = put(icon, side, side);
  if (!name.region.length) return move(mark, 1, x, y);
  const [one, gap] = [widthOf(mark.region), side * 0.24];
  const text = put(name, w - one - gap, h);
  const from = -(one + gap + widthOf(text.region)) / 2;
  return both(move(mark, 1, x + from + one / 2, y), move(text, 1, x + from + one + gap + widthOf(text.region) / 2, y));
}
const raise = (part: string, ink: Ink, z0: number, z1: number): Slab[] => ink.tints.map(({ tone, region }) => ({ part: tone === "b" ? part : `${part} ${tone}`, color: tone, region, z0, z1 }));
const within = (ink: Ink, area: Poly[]): Ink => ({ region: intersect(ink.region, area), tints: ink.tints.map((one) => ({ ...one, region: intersect(one.region, area) })) });
/** Fatias de contorno simples, sem lasca a tirar: pular a limpeza delas corta um terço da espera. */
const sound = new WeakSet<Slab>();
const sure = (slabs: Slab[]): Slab[] => { for (const slab of slabs) sound.add(slab); return slabs; };
const tidy = (slabs: Slab[]): Slab[] => slabs.flatMap((slab) => (sound.has(slab) ? [slab] : clean([slab])));
/** Chapa com a primeira camada um pouco menor, para o pé de elefante não estragar a beira. */
const sheet = (part: string, tone: SlabColor, region: Poly[], top: number, from = 0, first = offset(region, -0.2)): Slab[] => sure([{ part, color: tone, region: first, z0: from, z1: from + 0.2 }, { part, color: tone, region, z0: from + 0.2, z1: top }]);

/** Acento solto cairia da mesa: um pescoço curto prende cada parte à maior da letra. */
function joinedGlyph(polys: Poly[]): Poly[] {
  if (polys.length < 2) return polys;
  const tall = (poly: Poly) => { const box = boundsOf([poly])!; return (box.maxX - box.minX) * (box.maxY - box.minY); };
  const main = polys.reduce((best, poly) => (tall(poly) > tall(best) ? poly : best));
  const mid = boundsOf([main])!;
  const edgeAt = (x: number, above: boolean) => { const box = boundsOf(intersect([main], [rect(x - 0.5, mid.minY - 1, x + 0.5, mid.maxY + 1)])); return box && (above ? box.maxY - 1 : box.minY + 1); };
  const necks = polys.filter((poly) => poly !== main).flatMap((poly) => {
    const box = boundsOf([poly])!;
    const [x, y] = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
    const above = y > (mid.minY + mid.maxY) / 2;
    // O ponto mais perto da letra: o alto do A fica no meio, mas no U é a ponta de uma das hastes.
    let near: Point = [x, above ? mid.maxY : mid.minY];
    let best = Infinity;
    for (let i = 1; i < 24; i++) {
      const at = mid.minX + ((mid.maxX - mid.minX) * i) / 24;
      const edge = edgeAt(at, above);
      const far = edge === null ? Infinity : Math.hypot(at - x, edge - y);
      if (edge !== null && far < best) [best, near] = [far, [at, edge]];
    }
    return strokeLines([[[x, y], near]], 2);
  });
  return unite(polys, necks);
}

// ---- Contornos ----

const MARK = { w: 36, h: 43 };
/** Cartão que prende na folha: a lingueta do meio fica presa em cima e a página passa por trás dela. */
function markerShape(edge: string, head: number): { solid: Poly[]; trim: Poly[]; tongue: { y: number; h: number; w: number } } {
  // A beira é a de uma faixa baixa, com os motivos do tamanho certo, encostada no alto do cartão.
  const rim = edge === "bar" ? null : band(edge, MARK.w, 20, 3.4);
  const card = rr(MARK.w, MARK.h, 3.4);
  const plate = rim ? unite(card, moved(rim.plate, 0, MARK.h / 2 - 10)) : card;
  const trim = rim ? moved(rim.trim, 0, MARK.h / 2 - 10) : [];
  const [top, foot] = [MARK.h / 2 - head, -MARK.h / 2 + 4.6];
  const frame = intersect(rr(24, top - foot + 12, 3.4, 0, (top + foot + 12) / 2), [rect(-20, -40, 20, top)]);
  const inner = intersect(rr(19.2, top - foot + 9.6, 2.2, 0, (top + foot + 2.4 + 12) / 2), [rect(-20, -40, 20, top + 1)]);
  const slot = unite(subtract(frame, inner), [-1, 1].flatMap((side) => circle(2.4, side * 10.8, top)));
  return { solid: subtract(plate, slot), trim, tongue: { y: (top + foot + 2.4) / 2, h: top - foot - 2.4, w: 19.2 } };
}

/** O arame do clipe, numa linha só: desce, dá a volta, sobe, cruza por cima e faz a alça de dentro. */
function clipWire(): Poly[] {
  const [A, B, long, wire] = [5.7, 2.7, 31, 1.9];
  const bend = (r: number, from: number, to: number) => Array.from({ length: 25 }, (_, i): Point => { const a = ((from + ((to - from) * i) / 24) * Math.PI) / 180; return [Math.cos(a) * r, -long + A + Math.sin(a) * r]; });
  return strokeLines([[[-A, -3.6], ...bend(A, 180, 360), [A, 0], [-B, 0], ...bend(B, 180, 360), [B, -3.6]]], wire);
}

function packShape() {
  const body = soft(unite(rr(42, 36, 7.5, 0, -9), transform(intersect(circle(42), [rect(-30, -3, 30, 30)]), 1, 0, 0, 3)), 2);
  const pockets = [-1, 1].flatMap((side) => rr(9.4, 18, 2.8, side * 22.2, -13));
  const straps = [-1, 1].flatMap((side) => strokeLines([[[side * 8, 17], [side * 13.4, 24.4]]], 9.4));
  const ring = { x: 0, y: 27.4 };
  const plate = subtract(soft(unite(unite(body, pockets), unite(straps, circle(10.4, ring.x, ring.y))), 0, 0.6), circle(4.8, ring.x, ring.y));
  return { body, pockets, straps, ring, plate };
}

// ---- Arrumação na tela ----

interface Item {
  object: BuiltObject;
  ghost?: BuiltObject;
}
/** Uma ou várias peças que andam juntas. */
interface Block {
  w: number;
  h: number;
  place: (x: number, y: number) => void;
}
const shift = (slab: Slab, x: number, y: number): Slab => {
  if (!slab.shell) return { ...slab, region: moved(slab.region, x, y) };
  const shell = slab.shell;
  return { ...slab, shell: (fine) => { const made = shell(fine); return { ...made, points: Array.from(made.points, (value, i) => value + [x, y, 0][i % 3]) }; } };
};
function single(item: Item, reach = 0): Block {
  const box = boundsOf(item.object.slabs.flatMap((slab) => slab.region))!;
  const [w, h] = [box.maxX - box.minX + reach, box.maxY - box.minY];
  return {
    w,
    h,
    place: (x, y) => {
      const [dx, dy] = [x - w / 2 - box.minX, y - (box.minY + box.maxY) / 2];
      for (const object of [item.object, item.ghost]) if (object) object.slabs = object.slabs.map((slab) => shift(slab, dx, dy));
    },
  };
}
const some = (blocks: (Block | null)[]) => blocks.filter((block): block is Block => block !== null);
/** Lado a lado, centrados na altura ou, com `low`, apoiados na mesma linha. */
function line(given: (Block | null)[], gap: number, low = false): Block | null {
  const blocks = some(given);
  if (!blocks.length) return null;
  const w = blocks.reduce((sum, block) => sum + block.w, 0) + gap * (blocks.length - 1);
  const h = Math.max(...blocks.map((block) => block.h));
  return { w, h, place: (x, y) => { let at = x - w / 2; for (const block of blocks) { block.place(at + block.w / 2, low ? y - (h - block.h) / 2 : y); at += block.w + gap; } } };
}
function column(given: (Block | null)[], gap: number): Block | null {
  const blocks = some(given);
  if (!blocks.length) return null;
  const h = blocks.reduce((sum, block) => sum + block.h, 0) + gap * (blocks.length - 1);
  return { w: Math.max(...blocks.map((block) => block.w)), h, place: (x, y) => { let at = y + h / 2; for (const block of blocks) { block.place(x, at - block.h / 2); at -= block.h + gap; } } };
}
const rows = (blocks: Block[], each: number, gap: number, low = false) => column(Array.from({ length: Math.ceil(blocks.length / each) }, (_, i) => line(blocks.slice(i * each, (i + 1) * each), gap, low)), gap);

// ---- O modelo ----

const has = (piece: string) => (params: Params) => listed(params, "pieces").includes(piece);
const any = (...pieces: string[]) => (params: Params) => pieces.some((piece) => has(piece)(params));
const preset = (theme: Theme, fonts?: Parameters<typeof kitText>[3]): DesignPreset => ({ key: theme.label, label: theme.label, style: styleOf(theme), objects: ({ text }) => kitText(text, theme.figure, theme.second, fonts) });
const themeField: Field = { kind: "mood", key: "mood", label: "Temas prontos", hint: "Troca as figuras, os clipes e as cores de uma vez. Depois mude o que quiser.", options: THEMES.map((theme) => ({ key: theme.label, label: theme.label, set: styleOf(theme) })) };

export const schoolSet: StudioModel = {
  label: "Kit escolar com nome",
  summary: "Marcadores de matéria, réguas, chaveiros, tag de mochila, clipes e protetores de lápis, tudo com o mesmo nome e o mesmo tema.",
  formats: null,
  usesBorder: false,
  styled: true,
  patternOn: "a",
  elevation: 0.2,
  azimuth: -0.12,
  canvas: 110,
  maxNames: 4,
  keepsFonts: [0, 2],
  lighter: { desk: { pieces: "" }, tile: { pieces: "name,backpack,initial" } },
  presets: { size: 90, keep: () => false, own: THEMES.map((theme) => preset(theme)) },
  defaults: {
    figure: "butterfly", second: "rose", pieces: "markers,window,shapes,initial,name,backpack,clips,cover,letters", clips: "daisy,tulip,butterfly,cat", subjects: FIRST_SUBJECTS.join(","),
    edge: "bar", mark: "none", length: "15", cutouts: "shapes", letter: "outline", tag: "initial", phone: "", nfc: false, clip: "relief", covers: 2, face: true, blend: false, ghost: true,
    depth: 2, thin: 0.8, relief: 0.4, pencil: 7.4, loose: 0.3, ...PATTERN_DEFAULTS, patternHeight: 0.2,
    colorA: "#EC4284", colorB: "#FFFFFF", colorC: "#F98BB6", colorP: "#F56FA3",
  },
  groups: [
    {
      label: "Tema",
      open: true,
      fields: [themeField, choice("figure", "Figura principal", figures, { hint: "Para usar um desenho seu, abra “Criar seu design” e troque a figura." }), choice("second", "Segunda figura", figures)],
    },
    {
      label: "Peças do kit",
      open: true,
      fields: [
        { kind: "picks", key: "pieces", label: "O que entra", hint: "Ligue só o que vai usar: menos peças, menos filamento.", options: Object.entries(PIECES).map(([key, [label, draw]]) => ({ key, label, art: draw })), most: Object.keys(PIECES).length },
        { kind: "picks", key: "subjects", label: "Matérias", hint: "Sai um marcador para cada uma.", options: Object.keys(SUBJECTS).map((key) => ({ key, label: key })), own: "Outra matéria", most: 20, when: has("markers") },
        { kind: "picks", key: "clips", label: "Figuras dos clipes", hint: "Sai um clipe para cada uma.", options: Object.entries(figures).map(([key, [label, draw]]) => ({ key, label, art: draw })), most: 8, when: has("clips") },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        color("colorA", "Peças"),
        color("colorB", "Nome e figuras", "Também a escala das réguas."),
        { kind: "toggle", key: "blend", label: "Alternar duas cores de peça", hint: "Uma peça sai na primeira cor, a seguinte na segunda." },
        color("colorC", "Segunda cor de peça", "", (params) => on(params, "blend") || (params.edge === "dino" && has("markers")(params))),
      ],
    },
    {
      label: "Estilo de cada peça",
      open: true,
      fields: [
        choice("edge", "Beira do marcador", art(EDGES, (kind) => band(kind, 36, 30, 3).plate), { when: has("markers") }),
        choice("mark", "No meio do marcador", { none: "Nada", subject: "Figura da matéria", figure: "Figura principal", initial: "Inicial", name: "Nome" }, { when: has("markers") }),
        choice("length", "Comprimento da régua", { "10": "10 cm", "15": "15 cm", "20": "20 cm" }, { hint: "A de 20 cm pede mesa de 256 mm.", when: any("window", "shapes") }),
        choice("cutouts", "Formas da régua", Object.fromEntries(Object.entries(STENCILS).map(([key, [label, items]]) => [key, [label, () => items.slice(0, 4).flatMap((item, i) => stencilHole(item, 17, (i % 2) * 21, -Math.floor(i / 2) * 21))]])) as Record<string, [string, () => Poly[]]>, { when: has("shapes") }),
        choice("letter", "Inicial do chaveiro", { outline: "Com filete", full: "Cheia", plain: "Lisa" }, { when: has("initial") }),
        choice("tag", "Na tag de mochila", { initial: "Inicial", figure: "Figura", contact: "Contato de emergência" }, { when: has("backpack") }),
        { kind: "text", key: "phone", label: "Telefone na tag", placeholder: "(11) 90000-0000", hint: "Sem telefone, entra o símbolo de aproximar o celular.", most: 20, when: (params) => has("backpack")(params) && params.tag === "contact" },
        { kind: "toggle", key: "nfc", label: "Vão para etiqueta NFC na tag", hint: "Recebe a etiqueta redonda de 25 mm, posta durante a impressão.", when: has("backpack") },
        choice("clip", "Figura do clipe", { relief: "Em duas cores", open: "Vazada, uma cor" }, { when: has("clips") }),
        field("covers", "Protetores de lápis", [1, 4, 1], "Um leva figura e nome, o seguinte só o nome.", { unit: "", when: has("cover") }),
        { kind: "toggle", key: "face", label: "Frente colorida no nome do lápis", when: has("letters") },
        { kind: "toggle", key: "ghost", label: "Mostrar os lápis", hint: "Só na tela.", when: any("cover", "letters") },
      ],
    },
    {
      label: "Medidas",
      fields: [
        field("pencil", "Grossura do lápis", [6, 12, 0.1], "Comum: 7,4 mm. Triangular grosso, de criança pequena: 10 mm.", { when: any("cover", "letters") }),
        field("loose", "Folga do lápis", [0, 0.8, 0.05], "Caiu? Diminua. Não entrou? Aumente.", { when: any("cover", "letters") }),
        field("depth", "Espessura das peças", [1.6, 3, 0.2], "Réguas, chaveiros, tag e clipes."),
        field("thin", "Espessura do marcador", [0.8, 1.6, 0.2], "Fino dobra melhor na folha.", { when: has("markers") }),
        field("relief", "Altura do relevo", [0.4, 1.2, 0.2]),
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 90 }, objects: kitText(text, "butterfly", "rose"), border: { enabled: false, width: 1.6 } }),
  redraw(design, before, after) {
    let changed = design;
    (["figure", "second"] as const).forEach((key, place) => {
      if (before[key] === after[key]) return;
      const old = rolesOf(changed).figures[place];
      const name = rolesOf(changed).plain;
      const fresh = iconIn(String(after[key]), old?.x ?? (place ? 1 : -1) * beside(name?.text ?? "", name?.size ?? 12), old?.y ?? NAME.y, old ? Math.max(8, old.kind === "icon" ? 16 : old.size) : 16);
      changed = { ...changed, objects: old ? changed.objects.map((object) => (object === old ? { ...fresh, id: old.id } : object)) : [...changed.objects, fresh] };
    });
    return changed;
  },
  rename(design, name) {
    const { plain, script, initial, figures: marks } = rolesOf(design);
    const scale = (object: TextObject, { width, high }: { width: number; high: number }) => (object.size * fitText(name || "A", width, high)) / fitText(object.text || "A", width, high);
    const size = plain ? scale(plain, NAME) : 0;
    const by = plain ? (likely(name, size) - likely(plain.text, plain.size)) / 2 : 0;
    return {
      ...design,
      objects: design.objects.map((object) => {
        if (object === plain) return { ...plain, text: name, size };
        if (object === script) return { ...script, text: name, size: scale(script, CURSIVE) };
        if (object === initial) return { ...initial, text: firstOf(name) || initial.text };
        return plain && marks.includes(object) && Math.abs(object.y - plain.y) < object.size / 2 ? { ...object, x: object.x + (object.x < plain.x ? -by : by) } : object;
      }),
    };
  },
  printNotes: [
    "O relevo de quase todas as peças fica na mesma altura: a impressora troca de cor poucas vezes e sobra menos filamento.",
    "Tudo imprime deitado, com a frente para cima. " + NO_SUPPORT,
    "No marcador, a folha entra por trás da lingueta do meio. PETG dobra sem marcar; PLA serve para poucas folhas.",
    "Antes de fazer vários kits, prove o protetor no lápis e acerte a folga.",
    "Plástico encolhe um pouco ao esfriar: confira a régua com uma comum antes de vender.",
    SMALL,
  ],
  build(design, params): Built {
    // Cor não muda contorno: trocar a cor da peça devolve a mesma conta, na hora.
    const key = JSON.stringify([currentFontVersion(), design.objects, Object.entries(params).filter(([name]) => !/^color[A-Z]$|^mood$/.test(name))]);
    if (latest?.key !== key) latest = { key, built: buildSet(design, params) };
    return latest.built;
  },
};

let latest: { key: string; built: Built } | null = null;
/** Os marcadores só mudam com a matéria e o estilo deles: escrever outro nome não refaz nenhum. */
const markerShelf = new Map<string, Slab[]>();

function buildSet(design: Design, params: Params): Built {
  const roles = rolesOf(design);
  const [T, thin, rise] = [num(params, "depth"), num(params, "thin"), num(params, "relief")];
  const plain = inkOf([roles.plain]);
  const script = inkOf([roles.script]);
  const caps = (text: string, w: number, h: number, x = 0, y = 0) => capsAt(roles.plain, text, w, h, x, y);
  const initial = inkOf([roles.initial]);
  const main = inkOf([roles.figures[0]]);
  const second = roles.figures[1] ? inkOf([roles.figures[1]]) : main;
  const wanted = listed(params, "pieces");
  const blend = on(params, "blend");
  const tone = (index: number): SlabColor => (blend && index % 2 ? "c" : "a");
  const print = (face: Poly[], kept: Poly[], z: number, others: Poly[] = []): Slab => ({ part: "Estampa", color: "p", region: patterned(params) ? offset(offset(printOn(face, params, kept, others), -0.3), 0.3) : [], z0: z, z1: z + num(params, "patternHeight") });
  const made: Record<string, Item[]> = {};
  const add = (key: string, name: string, slabs: Slab[], more: { ghost?: BuiltObject; brim?: boolean } = {}) => {
    const object: BuiltObject = { name, slabs: tidy(slabs), ...(more.brim === false ? { print: { brim: false } } : {}) };
    if (object.slabs.length) (made[key] ??= []).push({ object, ghost: more.ghost });
  };

  if (wanted.includes("markers")) {
    const shapes = new Map<number, ReturnType<typeof markerShape> & { base: Poly[]; safe: Poly[] }>();
    const shapeOf = (head: number) => {
      let shape = shapes.get(head);
      if (!shape) {
        const fresh = markerShape(String(params.edge), head);
        shapes.set(head, (shape = { ...fresh, base: offset(fresh.solid, -0.2), safe: offset(fresh.solid, -0.5) }));
      }
      return shape;
    };
    const mark = String(params.mark);
    const style = JSON.stringify([currentFontVersion(), roles.plain?.fontUrl, params.edge, thin, rise, mark, Object.entries(params).filter(([name]) => name.startsWith("pattern")), mark === "none" || mark === "subject" ? 0 : design.objects]);
    const markerOf = (subject: string, body: SlabColor): Slab[] => {
      // Nome comprido em duas linhas sai com letra maior do que espremido numa só.
      const words = subject.split(/\s+/);
      const half = words.length > 1 && [...subject].length > 11 ? Math.ceil(words.length / 2) : 0;
      const head = half ? 13.4 : 10.4;
      const { solid, trim, tongue, base, safe } = shapeOf(head);
      const top = MARK.h / 2;
      const label = half ? both(caps(words.slice(0, half).join(" "), 31, 3.4, 0, top - 4.5), caps(words.slice(half).join(" "), 31, 3.4, 0, top - 9.9)) : caps(subject, 31, 4.8, 0, top - 5.6);
      const inside = mark === "none" ? inkOf([]) : put(mark === "subject" ? flat(iconOutline(SUBJECTS[subject] ?? "star")) : mark === "figure" ? main : mark === "initial" ? initial : plain, 14.4, mark === "name" ? 8 : 15, 0, tongue.y);
      const ink = within(both(label, inside), safe);
      return sure(tidy([...sheet("Base", body, solid, thin, 0, base), { part: "Espinhos", color: "c", region: trim.length ? subtract(trim, offset(ink.region, 0.5)) : [], z0: thin, z1: thin + rise }, print(solid, ink.region, thin, trim), ...raise("Detalhes", ink, thin, thin + rise)]));
    };
    listed(params, "subjects").forEach((subject, index) => {
      const known = [style, subject, tone(index)].join("|");
      const slabs = markerShelf.get(known) ?? markerOf(subject, tone(index));
      if (markerShelf.size > 120) markerShelf.clear();
      markerShelf.set(known, slabs);
      add("markers", `Marcador ${subject}`, slabs);
    });
  }

  // ---- Réguas ----
  const cm = Number(params.length);
  const long = cm * 10;
  const [W, H] = [long + 14, 38];
  const ruler = (() => {
    if (!wanted.includes("window") && !wanted.includes("shapes")) return { plate: [], scale: [] };
    const plate = rr(W, H, 3.4);
    const top = H / 2;
    const ticks = Array.from({ length: long + 1 }, (_, mm) => { const [big, mid] = [mm % 10 === 0, mm % 5 === 0]; const w = big ? 0.6 : 0.44; return rect(-long / 2 + mm - w / 2, top - (big ? 6 : mid ? 4.8 : 3.4), -long / 2 + mm + w / 2, top - 0.5); });
    const digits = Array.from({ length: cm + 1 }, (_, i) => fitted(figure(String(i), 3.6, 0, 0), 6, 3.5, -long / 2 + i * 10, top - 8.7)).flat();
    return { plate, scale: [...ticks, ...digits] };
  })();
  const finish = (key: string, name: string, body: SlabColor, solid: Poly[], scale: Poly[], ink: Ink, lines: Poly[]) =>
    add(key, name, [...sheet("Base", body, solid, T), print(intersect(solid, [rect(-W, -H, W, H / 2 - 11)]), [...ink.region, ...lines], T), ...sure([{ part: "Escala", color: "b", region: [...scale, ...lines], z0: T, z1: T + rise }]), ...raise("Detalhes", ink, T, T + rise)], { brim: false });
  if (wanted.includes("window")) {
    const { plate, scale } = ruler;
    const slot = rr(long + 1, 6.6, 1, 0, H / 2 - 14.6);
    const solid = subtract(plate, slot);
    const ink = within(row(second, plain, long * 0.74, 10.5, 15.5, 0, -H / 2 + (H - 18.4) / 2), offset(solid, -0.6));
    finish("window", "Régua com janela", tone(0), solid, scale, ink, []);
  }
  if (wanted.includes("shapes")) {
    const { plate, scale } = ruler;
    const mid = -H / 2 + (H - 10.6) / 2;
    // As formas ficam à direita; o nome, entre dois filetes, com a figura do lado.
    const from = -long / 2 + (cm === 10 ? 58 : 62);
    const items = STENCILS[String(params.cutouts)]?.[1] ?? STENCILS.shapes[1];
    const count = Math.min(items.length, Math.max(2, Math.floor((long / 2 - from + 4) / 17)));
    const each = (long / 2 + 3 - from) / count;
    const holes = items.slice(0, count).flatMap((item, i) => stencilHole(item, Math.min(15.4, each - 2.4), from + each * (i + 0.5), mid));
    const solid = subtract(plate, holes);
    const left = -W / 2 + 4.5;
    const icon = put(main, 16.5, 17.5);
    const side = widthOf(icon.region);
    const start = left + (side ? side + 2.6 : 0);
    const room = from - 2.4 - start;
    const ink = within(both(...(side ? [move(icon, 1, left + side / 2, mid)] : []), put(plain, room - 1, 9.4, start + room / 2, mid)), offset(solid, -0.6));
    const lines = plain.region.length ? [-1, 1].flatMap((way) => rr(room, 0.9, 0.44, start + room / 2, mid + way * 8.6)) : [];
    finish("shapes", "Régua com formas", tone(1), solid, scale, ink, lines);
  }

  // ---- Chaveiros ----
  const lift = rise + 0.2;
  const hole = 4.4;
  const keep = (region: Poly[]) => lighten(region, 0.02);
  /** O chaveiro da inicial usa a posição em que o nome e a letra estão no editor. */
  const initialTag = ((): Slab[] => {
    const letter = initial.region;
    if (!letter.length) return [];
    const around = keep(soft(fillHoles(offset(script.region, 1.7)), 0.6, 1.2));
    const box = boundsOf(letter)!;
    // A argola vai no ponto alto da letra que fica mais à esquerda, longe do nome.
    let spot = { x: 0, y: 0, score: -Infinity };
    for (let i = 1; i < 24; i++) {
      const x = box.minX + ((box.maxX - box.minX) * i) / 24;
      const y = boundsOf(intersect(letter, [rect(x - 1, box.minY - 1, x + 1, box.maxY + 1)]))?.maxY;
      if (y === undefined) continue;
      const score = y - Math.abs(x - box.minX - (box.maxX - box.minX) * 0.2) * 0.3;
      if (score > spot.score) spot = { x, y, score };
    }
    const [cx, cy] = [spot.x, spot.y + 1.6];
    const eye = circle(hole, cx, cy);
    const tab = circle(hole + 5, cx, cy);
    const body = keep(subtract(unite(offset(letter, 0.3), unite(around, tab)), eye));
    const clear = [...offset(around, 0.3), ...tab];
    const kind = String(params.letter);
    const deco = kind === "plain" ? [] : subtract(kind === "full" ? offset(letter, -0.7) : subtract(offset(letter, -0.2), offset(letter, -1.1)), clear);
    return [
      ...sheet("Base", tone(0), body, T),
      { part: "Base", color: tone(0), region: subtract(around, eye), z0: T, z1: T + rise + 0.4 },
      { part: "Filete", color: "b", region: deco, z0: T, z1: T + rise },
      ...raise("Nome", within(script, subtract(around, eye)), T + rise + 0.4, T + rise + 0.4 + lift),
    ];
  })();
  if (wanted.includes("initial")) add("initial", "Chaveiro da inicial", initialTag);
  if (wanted.includes("name") && script.region.length) {
    const text = put(inkOf([roles.script && { ...roles.script, rotation: 0 }]), 62, 15);
    const around = soft(fillHoles(offset(text.region, 2.1)), 0.8, 1.8);
    const box = boundsOf(around)!;
    // A altura da argola é a do meio da primeira letra, onde há parede para ela.
    const first = boundsOf(intersect(around, [rect(box.minX, box.minY, box.minX + 3, box.maxY)]))!;
    const [cx, cy] = [box.minX - 2.2, (first.minY + first.maxY) / 2];
    const body = keep(subtract(soft(unite(around, circle(hole + 5, cx, cy)), 0, 1), circle(hole, cx, cy)));
    add("name", "Chaveiro do nome", [...sheet("Base", tone(1), body, T), ...raise("Nome", within(text, offset(body, -0.5)), T, T + lift)]);
  }
  if (wanted.includes("charms")) {
    [main, second].forEach((ink, index) => {
      const icon = put(ink, 17, 15.5, 0, 0);
      const box = boundsOf(icon.region) ?? { minX: -6, maxX: 6, minY: -6, maxY: 6 };
      const letter = put(initial, 7, 6.4, 0, box.minY - 5.6);
      const eye = { y: box.maxY + 5 };
      const plate = soft(unite(unite(fillHoles(offset(icon.region, 1.7)), rr(10.4, 13.4, 5, 0, box.minY - 4)), rr(hole + 5, 11.6, 4.6, 0, eye.y - 1.6)), 0.8, 2.4);
      const body = keep(subtract(plate, circle(hole, 0, eye.y)));
      add("charms", `Mini chaveiro ${index + 1}`, [...sheet("Base", tone(index), body, T), ...raise("Detalhes", within(both(icon, letter), offset(body, -0.5)), T, T + rise)]);
    });
  }
  if (wanted.includes("pill") && plain.region.length) {
    const text = put(plain, 40, 7.4);
    const wide = widthOf(text.region);
    const plate = subtract(rr(wide + 17, 12.6, 6.2, -3.6, 0), circle(hole, -wide / 2 - 6.6, 0));
    add("pill", "Plaquinha", [...sheet("Base", tone(0), plate, T), ...raise("Nome", text, T, T + rise)]);
  }
  if (wanted.includes("strap")) {
    const slots = [-1, 1].flatMap((side) => rr(3.4, 13, 1.6, side * 25.6, 0));
    const plate = subtract(rr(60, 20, 4), slots);
    const ink = within(row(main, caps(roles.plain?.text ?? "", 44, 6), 44, 8.4, 9.4), offset(plate, -0.6));
    const lines = [-1, 1].flatMap((side) => rr(42, 0.9, 0.44, 0, side * 7.4));
    add("strap", "Passador de alça", [...sheet("Base", tone(1), plate, T), print(plate, [...ink.region, ...lines], T), { part: "Detalhes", color: "b", region: lines, z0: T, z1: T + rise }, ...raise("Detalhes", ink, T, T + rise)]);
  }

  // ---- Tag de mochila ----
  const nfc = on(params, "nfc");
  const tagT = nfc ? Math.max(T, 2.4) : T;
  if (wanted.includes("backpack")) {
    const { body, pockets, straps, ring, plate } = packShape();
    const stroke = (shape: Poly[]) => subtract(offset(shape, -0.5), offset(shape, -1.4));
    const pouch = rr(30, 18.6, 4, 0, -15.2);
    const flap = -10.6;
    const zip = intersect(subtract(offset(body, -3.1), offset(body, -3.9)), [rect(-30, -4, 30, 40)]);
    const drawing = [
      ...stroke(body),
      ...subtract(stroke(pockets), body),
      ...subtract([-1, 1].flatMap((side) => rr(9.4, 0.9, 0.44, side * 22.2, -8.4)), unite(body, subtract([rect(-60, -60, 60, 60)], offset(pockets, -0.9)))),
      ...subtract(stroke(straps), unite(body, circle(11.4, ring.x, ring.y))),
      ...subtract(subtract(circle(9.4, ring.x, ring.y), circle(7.6, ring.x, ring.y)), body),
      ...zip,
      ...subtract(offset(pouch, 0), offset(pouch, -0.9)),
      ...rr(29.4, 0.9, 0.44, 0, flap),
    ];
    const kind = String(params.tag);
    const phone = String(params.phone).trim();
    const wave = circle(9.6, 0, 1);
    const content =
      kind === "contact"
        ? both(caps("Contato de", 20, 2.9, 0, 14.4), caps("Emergência", 27, 3.4, 0, 9), phone ? caps(phone, 28, 4.2, 0, 2.6) : flat([...subtract(wave, circle(8, 0, 1)), ...fitted(transform(iconOutline("wifi"), 1, 0, 0, 0), 5.4, 5, 0, 1)]))
        : put(kind === "figure" ? main : initial, 21, 16.5, 0, 7.6);
    const name = put(plain, 24, 6.4, 0, -17.2);
    const ink = within(both(content, name), offset(plate, -0.6));
    const pocket = nfc ? circle(25.6, 0, -2) : [];
    const level = tagT - 0.8;
    add("backpack", "Tag de mochila", [
      ...(nfc ? [...sheet("Base", tone(1), plate, level - 0.7), { part: "Base", color: tone(1), region: subtract(plate, pocket), z0: level - 0.7, z1: level } as Slab, { part: "Base", color: tone(1), region: plate, z0: level, z1: tagT } as Slab] : sheet("Base", tone(1), plate, tagT)),
      print(offset(body, -3.6), [...ink.region, ...pouch], tagT),
      { part: "Desenho", color: "b", region: intersect(unite(drawing, []), offset(plate, -0.3)), z0: tagT, z1: tagT + rise },
      ...raise("Detalhes", ink, tagT, tagT + rise),
    ]);
  }

  // ---- Clipes ----
  if (wanted.includes("clips")) {
    const wire = clipWire();
    listed(params, "clips").forEach((key, index) => {
      const raw = iconOutline(key);
      if (!raw.length) return;
      const fit = fitted(raw, 15.4, 15);
      const low = boundsOf(fit)!.minY;
      const icon = moved(fit, 0, -low + 2.3);
      // O pescoço liga a figura ao arame mesmo quando ela termina em ponta ou tem o meio aberto.
      const reach = boundsOf(intersect(icon, [rect(-1.4, -2, 1.4, 40)]))?.minY ?? 6;
      const neck = [rect(-1.8, -0.4, 1.8, reach + 1.2)];
      const open = params.clip === "open";
      const silhouette = fillHoles(offset(offset(icon, 1.5), -0.2));
      const badge = open ? unite(subtract(silhouette, offset(silhouette, -1.5)), offset(icon, 0.1)) : soft(silhouette, 0.5, 0.6);
      const joined = unite(wire, unite(badge, neck));
      // Na vazada, o que não encosta em nada (o miolo de uma flor) sairia solto na mesa.
      const body = keep(joined.reduce((best, poly) => (widthOf([poly]) * 1 > widthOf(best) ? [poly] : best), [] as Poly[]));
      const label = FIGURES[key] ?? key;
      add("clips", `Clipe ${label}`, [...sheet("Base", tone(index), body, T), ...(open ? [] : [{ part: "Detalhes", color: "b", region: intersect(icon, offset(body, -0.4)), z0: T, z1: T + rise } as Slab])]);
    });
  }

  // ---- No lápis ----
  const r = (num(params, "pencil") + num(params, "loose")) / 2;
  const ghost = on(params, "ghost");
  const reach = 62;
  const showPencil = (box: { minX: number; maxX: number }, z: number) => (ghost ? pencilGhost(box.minX - 1.4, box.maxX + reach, num(params, "pencil") / 2, z, false) : undefined);
  if (wanted.includes("cover")) {
    const top = r * 2 + 2.4;
    const plate = lighten(rr(40, r * 2 + 4.2, 2.6), 0.03);
    const bore = { r, z: r + 1.2, from: -40, to: 40 };
    for (let i = 0; i < num(params, "covers"); i++) {
      const ink = within(i % 2 ? put(plain, 33, 7.2) : row(main, plain, 34, 6.8, 8.4), offset(plate, -0.9));
      add("cover", `Protetor de lápis ${i + 1}`, [
        { part: "Base", color: tone(i), region: offset(plate, -0.25), z0: 0, z1: 0.4 },
        ...sure(bored("Base", tone(i), plate, 0.4, top - 0.4, bore)),
        { part: "Base", color: tone(i), region: offset(plate, -0.35), z0: top - 0.4, z1: top },
        ...raise("Nome", ink, top, top + lift),
      ], { ghost: showPencil({ minX: -20, maxX: 20 }, bore.z) });
    }
  }
  if (wanted.includes("letters") && roles.plain?.text.trim()) {
    const text = roles.plain.text.toLocaleUpperCase("pt-BR").trim();
    const high = r * 2 + 4.8;
    // O "H" do fim só mede onde a letra começa e termina: acento e cedilha não entram na conta.
    const glyphs = letterOutlines({ ...roles.plain, text: `${text}H`, size: high, rotation: 0, arc: undefined, x: 0, y: 0 }, 0.5);
    const ruleBox = glyphs.length ? boundsOf(glyphs[glyphs.length - 1].polys)! : { minY: -high / 2, maxY: high / 2 };
    const raw = glyphs.slice(0, -1).flatMap((glyph) => joinedGlyph(glyph.polys));
    const all = boundsOf(raw);
    if (all) {
      const scale = high / (ruleBox.maxY - ruleBox.minY);
      const letters = lighten(soft(offset(transform(raw, scale, 0, -((all.minX + all.maxX) / 2) * scale, -((ruleBox.minY + ruleBox.maxY) / 2) * scale), 0.15), 0.3, 0), 0.03);
      const box = boundsOf(letters)!;
      const [back, front] = [1.2, 1.4];
      const top = back + r * 2 + front;
      // Uma espinha baixa, escondida atrás do lápis, segura as letras na distância certa.
      // Ela para dentro da primeira e da última letra, para não aparecer do lado de um A ou de um L.
      const spans = [-3.3, 0, 3.3].map((y) => boundsOf(intersect(letters, [rect(box.minX - 1, y - 0.2, box.maxX + 1, y + 0.2)]))).filter((span) => span !== null);
      const [start, end] = [Math.max(...spans.map((span) => span.minX)) + 0.4, Math.min(...spans.map((span) => span.maxX)) - 0.4];
      const spine = spans.length && end > start ? [rect(start, -3.5, end, 3.5)] : [];
      const painted = on(params, "face") ? 0.6 : 0;
      add("letters", "Nome no lápis", [
        ...sheet("Base", tone(1), unite(letters, spine), back),
        ...bored("Base", tone(1), letters, back, top - painted, { r, z: back + r, from: box.minX - 1, to: box.maxX + 1 }),
        { part: "Frente", color: "b", region: letters, z0: top - painted, z1: top },
      ], { ghost: showPencil(box, back + r) });
    }
  }

  // ---- Na tela ----
  const at = (key: string, extra = 0) => (made[key] ?? []).map((item) => single(item, extra));
  const gap = 5;
  const onPencil = ghost ? reach : 0;
  const pencils = column([...at("cover", onPencil), ...at("letters", onPencil)], 4);
  const clips = at("clips");
  const wide = at("window").length || at("shapes").length ? W : 0;
  const tags = line([column([...at("name"), ...at("pill")], gap), ...at("backpack"), ...at("initial"), line(at("charms"), gap)], 9);
  const rulers = column([...at("window"), ...at("shapes")], gap);
  const stack = some([pencils, rows(clips, Math.max(4, Math.ceil(clips.length / 2)), gap, true), ...at("strap")]);
  const markers = at("markers");
  const left = column([tags, rulers], 8);
  // A coluna da direita se espalha até a altura da esquerda, para não sobrar um buraco embaixo.
  const spare = ((left?.h ?? 0) - stack.reduce((sum, block) => sum + block.h, 0)) / Math.max(1, stack.length);
  const upperPart = line([left, column(stack, Math.min(26, Math.max(8, spare)))], 12);
  const across = Math.max(1, Math.floor(((upperPart?.w ?? Math.max(wide, 210)) + gap) / (MARK.w + gap)));
  const sheetOf = column([upperPart, markers.length ? rows(markers, Math.min(across, Math.max(1, Math.ceil(markers.length / Math.ceil(markers.length / across)))), gap) : null], 9);
  sheetOf?.place(0, 0);

  const items = Object.values(made).flat();
  const objects = items.map((item) => item.object);
  const ghosts = items.flatMap((item) => (item.ghost ? [item.ghost] : []));
  const boxes = objects.map((object) => boundsOf(object.slabs.flatMap((slab) => slab.region))!);
  const sample = tidy(initialTag);
  const tall = Math.max(T, ...objects.map((object) => Math.max(...object.slabs.map((slab) => slab.z1))));
  const names = both(plain, ...roles.figures.slice(0, 2).map((one) => inkOf([one])));
  return {
    objects,
    ghosts,
    warnings: [
      ...(objects.length ? [] : ["Ligue ao menos uma peça do kit."]),
      ...(designRegion(design).length ? [] : [EMPTY]),
      ...(wanted.includes("markers") && !listed(params, "subjects").length ? ["Escolha ao menos uma matéria para os marcadores."] : []),
    ],
    notes: nfc && wanted.includes("backpack") ? [`Para a etiqueta NFC, coloque uma pausa no fatiador na altura de ${(tagT - 0.8).toFixed(1).replace(".", ",")} mm: ponha a etiqueta no vão da tag de mochila e continue.`] : [],
    ground: Math.min(0, ...boxes.map((box) => box.minY)),
    size: { width: sheetOf?.w ?? 0, height: sheetOf?.h ?? 0, depth: tall },
    largest: { width: Math.max(1, ...boxes.map((box) => box.maxX - box.minX)), height: Math.max(1, ...boxes.map((box) => box.maxY - box.minY)) },
    flat: [{ part: "Fundo", color: "a", region: fillHoles(soft(offset(names.region, 2), 0.8, 2.4)), z0: 0, z1: 1 }, ...raise("Nome", names, 1, 2), ...sample],
    // A miniatura dispensa as fatias do furo do lápis: são dezenas, e o contorno delas borra o nome.
    thumb: objects.flatMap(({ slabs }) => (slabs.length > 12 ? [slabs[0], ...slabs.slice(-3)] : slabs)),
  };
}
