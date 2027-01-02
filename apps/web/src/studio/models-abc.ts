/** Volta às aulas, jogos de aprender: nome de encaixar, alfabeto, números para contar e barras de 1 a 10. */
import { fitted, moved, rr, soft } from "./bits";
import { designRegion, iconOutline, letterOutlines, objectOutline, type DesignObject } from "./design";
import { area, boundsOf, intersect, offset, rect, subtract, transform, union, unite, type Poly } from "./geometry";
import { choice, circle, clean, EMPTY, field, fillHoles, fitText, iconAt, NO_SUPPORT, num, on, paint, patternGroup, PATTERN_DEFAULTS, textAt, type Built, type BuiltObject, type Slab, type StudioModel } from "./model-kit";
import { named, printOn } from "./models-class";
import { art, band, color, cutWarning, EDGES, LILITA, pair, SMALL } from "./models-school";
import { BASE, byTray, hueOf, huesField, LAY, magnetField, magnetHole, noBorder, seated, token, tray, UPPER, wrapOutline, write, type Mark } from "./school-bits";
import { likely, renameBeside } from "./snug";

const TRAYS = "As peças de cada cor vão em placas separadas: imprima uma cor de cada vez, sem AMS.";

// ---- Quebra-cabeça do nome ----

const BOARDS = { contour: "Contorno do nome", ...EDGES } as const;
const puzzleText = (text: string, icon: string): DesignObject[] => {
  const size = fitText(text, icon ? 122 : 150, 40);
  if (!icon) return [textAt(LILITA, UPPER(text), 0, 0, size)];
  const side = Math.min(34, size * 0.95);
  const long = Math.min(122, likely(text, size) * 1.06);
  return [textAt(LILITA, UPPER(text), -(side + 4) / 2, 0, size), iconAt(icon, (long + 4) / 2, 0, side)];
};

export const namePuzzle: StudioModel = {
  ...BASE,
  label: "Quebra-cabeça do nome",
  summary: "Cada letra é uma peça que encaixa no lugar dela. A criança monta o próprio nome.",
  elevation: 0.86,
  azimuth: -0.2,
  canvas: 180,
  maxNames: 6,
  presets: { size: 150, keep: () => false, own: named(puzzleText) },
  defaults: {
    body: "contour", tones: "Quatro cores", magnet: "none", hint: true, out: true, width: 172, gap: 5, tall: 7, deep: 3, loose: 0.35, margin: 8, ...PATTERN_DEFAULTS,
    colorA: "#F6F4EE", colorB: "#2B2350", colorC: "#F0558C", colorP: "#E2DDCF",
  },
  groups: [
    {
      label: "Quebra-cabeça",
      open: true,
      fields: [
        choice("body", "Tabuleiro", art(BOARDS, (kind) => (kind === "contour" ? offset(write("ANA", 40, 15), 3) : band(kind, 44, 20, 4).plate))),
        { kind: "toggle", key: "hint", label: "Cor no fundo do encaixe", hint: "O lugar de cada letra já mostra a cor dela: ajuda quem está começando." },
        magnetField("Com ímã, as letras também viram letras de geladeira."),
        { kind: "toggle", key: "out", label: "Mostrar uma letra fora", hint: "Só na tela." },
      ],
    },
    { label: "Cores", open: true, fields: [huesField("Cores das letras"), color("colorC", "Letras", "", (params) => params.tones === "one"), color("colorA", "Tabuleiro")] },
    {
      label: "Medidas",
      open: true,
      fields: [
        field("width", "Largura máxima", [100, 250, 2], "Até 174 mm cabe na A1 mini."),
        field("gap", "Espaço entre as letras", [1, 16, 0.5], "Letra cursiva ou muito junta pede mais."),
        field("margin", "Borda em volta", [5, 20, 1]),
        field("tall", "Altura das letras", [5, 14, 0.5]),
        field("deep", "Fundo do encaixe", [2, 5, 0.5]),
        field("loose", "Folga", [0.15, 0.8, 0.05], "Letra presa? Aumente."),
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 150 }, objects: puzzleText(text, "star"), border: noBorder }),
  rename: (design, name) => ({ ...design, objects: puzzleText(name, design.objects.find((object) => object.kind === "icon")?.icon ?? "").map((object, i) => (object.kind === "text" && design.objects[0]?.kind === "text" ? { ...object, fontUrl: design.objects[0].fontUrl, fontName: design.objects[0].fontName } : { ...object, id: design.objects[i]?.id ?? object.id })) }),
  printNotes: [TRAYS, "Figura ou imagem no desenho também vira peça. Letra de traço grosso é mais fácil de segurar.", "Para menores de 3 anos, não use ímã e confira se nenhuma peça passa no tubo de um rolo de papel higiênico.", NO_SUPPORT],
  build(wanted, params): Built {
    const [gap, tall, deep, loose] = [num(params, "gap"), num(params, "tall"), num(params, "deep"), num(params, "loose")];
    const texts = wanted.objects.filter((object) => object.kind === "text" && !object.arc);
    const made = wanted.objects.flatMap((object): { char: string; polys: Poly[] }[] => {
      if (object.kind === "text" && !object.arc) return letterOutlines(object, gap);
      const polys = objectOutline(object);
      const mark = boundsOf(polys);
      // O nome cresce para os lados com o espaço entre as letras: a figura vizinha sai da frente.
      const beside = texts.find((text) => Math.abs(text.y - object.y) < text.size / 2);
      const word = beside?.kind === "text" ? boundsOf(letterOutlines(beside, gap).flatMap((one) => one.polys)) : null;
      const push = !mark || !word || !beside ? 0 : object.x > beside.x ? Math.max(0, word.maxX + gap - mark.minX) : Math.min(0, word.minX - gap - mark.maxX);
      return [{ char: "Figura", polys: moved(polys, push, 0) }];
    });
    const whole = boundsOf(made.flatMap((one) => one.polys));
    if (!whole) return { objects: [], warnings: [EMPTY], ground: 0 };
    const margin = num(params, "margin");
    const k = Math.min(1, (num(params, "width") - margin * 2 - 1) / (whole.maxX - whole.minX));
    const [cx, cy] = [(whole.minX + whole.maxX) / 2, (whole.minY + whole.maxY) / 2];
    // Acento e pingo ficam presos à letra por uma ponte: peça solta se perde.
    const pieces = made.map(({ char, polys }) => {
      const placedOne = transform(polys, k, 0, -cx * k, -cy * k);
      const joined = placedOne.length > 1 ? soft(unite(placedOne, joinParts(placedOne)), 0.2, 0.6) : placedOne;
      return { char, region: joined.map((poly) => ({ outer: poly.outer, holes: poly.holes.filter((hole) => Math.abs(area([{ outer: hole, holes: [] }])) > 4) })) };
    });
    const wells = pieces.map(({ region }) => offset(fillHoles(region), loose));
    const all = unite(wells.flat(), []);
    const box = boundsOf(all)!;
    const [w, h] = [box.maxX - box.minX, box.maxY - box.minY];
    const kind = String(params.body);
    const one = kind === "contour" ? { plate: wrapOutline(all, margin, 9), trim: [] as Poly[] } : band(kind, w + margin * 2, h + margin * 2, 7);
    const plate = one.plate;
    const floor = 1.8;
    const high = floor + deep;
    const tone = pieces.map((_, i) => hueOf(params, i));
    const hints: Mark[] = on(params, "hint") ? [...new Set(tone)].map((hue, i) => ({ part: `Fundo ${i + 1}`, color: hue, region: pieces.flatMap(({ region }, n) => (tone[n] === hue ? offset(region, -0.6) : [])) })) : [];
    const face = subtract(plate, all);
    const print = printOn(face, params, all);
    const board = clean([...tray("Tabuleiro", "a", plate, all, floor, high, hints), { part: "Estampa", color: "p", region: print, z0: high, z1: high + num(params, "patternHeight") }]);
    const real = boundsOf(plate)!;
    const shown = on(params, "out") && pieces.length > 1 ? Math.min(pieces.length - 1, 1) : -1;
    const objects: BuiltObject[] = pieces.map(({ char, region }, i) => {
      const { hole, deep: inside } = magnetHole(params, region);
      return { name: `${char} ${i + 1}`, slabs: clean(token("Letra", tone[i], region, [], tall, { hole, deep: inside })), lay: i === shown ? { y: 0, z: real.maxY - real.minY + 8 } : { y: floor, z: 0 }, tray: String(tone[i]) };
    });
    const crowded = pieces.some(({ region }, i) => i > 0 && intersect(offset(region, loose + 0.5), offset(pieces[i - 1].region, loose + 0.5)).length > 0);
    return {
      objects: [{ name: "Tabuleiro", slabs: board, lay: LAY, tray: "tabuleiro" }, ...byTray(objects)],
      warnings: [...(crowded ? ["Há letras encostadas: o encaixe de uma abre no da outra. Aumente o espaço entre as letras."] : []), ...(h * k < 16 && k < 0.7 ? ["Nome comprido: as letras ficaram pequenas. Aumente a largura ou divida em duas linhas no editor."] : []), ...(real.maxX - real.minX > 177 ? ["Passa da mesa de 180 mm. Use a de 256 mm."] : [])],
      ground: 0,
      size: { width: real.maxX - real.minX, height: real.maxY - real.minY, depth: floor + tall },
      flat: [{ part: "Tabuleiro", color: "a", region: transform(plate, 1 / k, 0, cx, cy), z0: 0, z1: 1 }, { part: "Estampa", color: "p", region: transform(print, 1 / k, 0, cx, cy), z0: 1, z1: 1.2 }, ...pieces.map(({ region }, i): Slab => ({ part: `Letra ${i}`, color: tone[i], region: transform(region, 1 / k, 0, cx, cy), z0: 1, z1: 2 }))],
    };
  },
};
/** Pontes curtas entre os pedaços de uma letra: o til, o acento, o pingo. */
function joinParts(polys: Poly[]): Poly[] {
  const box = polys.map((poly) => boundsOf([poly])!);
  const main = box.reduce((best, one, i) => ((one.maxX - one.minX) * (one.maxY - one.minY) > (box[best].maxX - box[best].minX) * (box[best].maxY - box[best].minY) ? i : best), 0);
  return polys.flatMap((_, i) => {
    if (i === main) return [];
    const x = Math.max(box[main].minX + 2, Math.min(box[main].maxX - 2, (box[i].minX + box[i].maxX) / 2));
    const upper = box[i].minY > box[main].minY;
    const strip = rect(x - 1.8, upper ? (box[main].maxY + box[main].minY) / 2 : box[i].minY + 0.6, x + 1.8, upper ? box[i].maxY - 0.6 : (box[main].maxY + box[main].minY) / 2);
    const inside = intersect([strip], polys[main] ? [polys[main]] : []);
    const edge = boundsOf(inside);
    // Só o trecho entre a letra e o pedaço: a ponte não tapa o miolo.
    return edge ? [upper ? rect(x - 1.8, edge.maxY - 1, x + 1.8, box[i].maxY - 0.6) : rect(x - 1.8, box[i].minY + 0.6, x + 1.8, edge.minY + 1)] : [strip];
  });
}

// ---- Alfabeto, vogais e números de encaixe ----

const SETS: Record<string, [string, string[], number]> = {
  letters: ["Alfabeto", [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"], 6],
  vowels: ["Vogais", [..."AEIOU"], 5],
  digits: ["Números", [..."0123456789"], 5],
  sums: ["Números e sinais", [..."0123456789+−×÷="], 5],
};
const headText = (text: string, icon: string) => pair(text, icon, 0, 120, 13, 14);
/** O sinal de menos e os outros que a letra não tem, desenhados. */
function glyph(char: string, w: number, h: number): Poly[] {
  const t = h * 0.2;
  const bar = rr(h * 0.72, t, t * 0.3);
  if (char === "−") return bar;
  if (char === "+") return unite(bar, rr(t, h * 0.72, t * 0.3));
  if (char === "×") return transform(unite(bar, rr(t, h * 0.72, t * 0.3)), 1, 45, 0, 0);
  if (char === "÷") return unite(bar, [...circle(t * 1.15, 0, h * 0.27), ...circle(t * 1.15, 0, -h * 0.27)]);
  if (char === "=") return unite(moved(bar, 0, h * 0.17), moved(bar, 0, -h * 0.17));
  return write(char, w, h);
}

export const letterTray: StudioModel = {
  ...BASE,
  label: "Alfabeto de encaixe",
  summary: "Alfabeto, vogais ou números soltos numa bandeja com o nome. Com ímã, formam palavras na geladeira.",
  elevation: 0.92,
  azimuth: -0.16,
  canvas: 150,
  maxNames: 3,
  presets: { size: 130, keep: () => false, own: named(headText) },
  defaults: {
    set: "letters", kind: "loose", lower: false, board: true, tones: "Quatro cores", vowels: false, magnet: "none", hint: false, cell: 27, tall: 6, loose: 0.35, ...PATTERN_DEFAULTS,
    colorA: "#FFFFFF", colorB: "#2B2350", colorC: "#3E9BE0", colorD: "#E5483D", colorP: "#E2DDCF",
  },
  groups: [
    {
      label: "Jogo",
      open: true,
      fields: [
        choice("set", "O que vem", Object.fromEntries(Object.entries(SETS).map(([key, [label]]) => [key, label]))),
        choice("kind", "Peças", { loose: ["Letra solta", () => write("A", 30, 30)], tile: ["Ficha", () => subtract(rr(30, 30, 5), write("A", 18, 18))] }),
        { kind: "toggle", key: "lower", label: "Minúsculas", when: (params) => params.set === "letters" || params.set === "vowels" },
        { kind: "toggle", key: "board", label: "Com bandeja", hint: "Desligada, saem só as peças." },
        { kind: "toggle", key: "hint", label: "Cor no fundo do encaixe", when: (params) => on(params, "board") },
        magnetField("Onde a letra é fina demais para o ímã, o furo não sai. Na ficha ele sempre cabe."),
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        huesField("Cores das peças"), color("colorC", "Peças", "", (params) => params.tones === "one"),
        { kind: "toggle", key: "vowels", label: "Vogais em outra cor", hint: "Como nos alfabetos móveis da alfabetização.", when: (params) => params.set === "letters" },
        color("colorD", "Vogais", "", (params) => params.set === "letters" && on(params, "vowels")),
        color("colorA", "Bandeja", "Também a letra dentro da ficha."), color("colorB", "Nome"),
      ],
    },
    { label: "Medidas", fields: [field("cell", "Espaço de cada peça", [20, 40, 1], "27 mm faz o alfabeto caber na mesa de 180 mm."), field("tall", "Altura das peças", [4, 12, 0.5]), field("loose", "Folga", [0.15, 0.8, 0.05])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 130 }, objects: headText(text, "star"), border: noBorder }),
  rename: renameBeside(102, 13),
  printNotes: [TRAYS, "Letra solta de 27 mm é peça pequena: não é indicada para menores de 3 anos.", "Camada de 0,2 mm basta. " + NO_SUPPORT],
  build(design0, params): Built {
    const [, list, cols] = SETS[String(params.set)] ?? SETS.letters;
    const [cell, tall, loose] = [num(params, "cell"), num(params, "tall"), num(params, "loose")];
    const rows = Math.ceil(list.length / cols);
    const tiles = params.kind === "tile";
    const lower = on(params, "lower") && (params.set === "letters" || params.set === "vowels");
    const inner = cell - 5;
    const headH = 20;
    const [W, H] = [cols * cell + 8, rows * cell + 8 + headH];
    const spot = (i: number): [number, number] => {
      const row = Math.floor(i / cols);
      // A última fileira, incompleta, fica no meio.
      const count = Math.min(cols, list.length - row * cols);
      return [((i % cols) - (count - 1) / 2) * cell, H / 2 - headH - 4 - (row + 0.5) * cell];
    };
    const pieces = list.map((char, i) => {
      const at = spot(i);
      const shown = lower ? char.toLocaleLowerCase("pt-BR") : char;
      const vowel = params.set === "letters" && on(params, "vowels") && "AEIOU".includes(char);
      const tone = vowel ? ("d" as const) : hueOf(params, i);
      // Dividir e igual são pedaços soltos: vão sempre numa ficha.
      const tile = tiles || char === "÷" || char === "=";
      const raw = glyph(shown, tile ? inner * 0.66 : inner, tile ? inner * 0.62 : inner);
      const drawn = raw.length > 1 && !tile ? soft(unite(raw, joinParts(raw)), 0.2, 0.5) : raw;
      const body = tile ? rr(inner, inner, 3.4) : drawn.map((poly) => ({ outer: poly.outer, holes: poly.holes.filter((hole) => Math.abs(area([{ outer: hole, holes: [] }])) > 3) }));
      return { char: shown, tone, region: moved(body, ...at), ink: tile ? moved(drawn, ...at) : [] };
    });
    const floor = 1.6;
    const high = floor + Math.min(3, tall - 2);
    const wells = union(pieces.flatMap(({ region }) => offset(fillHoles(region), loose)));
    const outline = rr(W, H, 7);
    const design = seated(design0, W - 16, headH - 5, 0, H / 2 - headH / 2 - 2);
    const kept = intersect(designRegion(design), offset(outline, -2));
    const print = printOn(subtract(outline, wells), params, kept, wells);
    const shownTones = [...new Set(pieces.map(({ tone }) => tone))];
    const hints: Mark[] = on(params, "hint") ? shownTones.map((tone, i) => ({ part: `Fundo ${i + 1}`, color: tone, region: pieces.flatMap((one) => (one.tone === tone ? offset(one.region, -0.6) : [])) })) : [];
    const board = on(params, "board");
    const boardSlabs = clean([
      ...tray("Bandeja", "a", outline, wells, floor, high, hints),
      { part: "Estampa", color: "p", region: print, z0: high, z1: high + num(params, "patternHeight") },
      ...paint("Nome", kept, high, high + 0.8, design),
    ] as Slab[]);
    const objects = pieces.map(({ char, tone, region, ink }, i): BuiltObject => {
      const { hole, deep } = magnetHole(params, region);
      return { name: `${char} ${i + 1}`, slabs: clean(token("Peça", tone, region, ink.length ? [{ part: "Letra", color: "a", region: ink }] : [], tall, { hole, deep })), lay: { y: board ? floor : 0, z: 0 }, tray: String(tone) };
    });
    return {
      objects: board ? [{ name: "Bandeja", slabs: boardSlabs, lay: LAY, tray: "bandeja" }, ...byTray(objects)] : byTray(objects),
      warnings: [...(board && !kept.length ? [EMPTY] : []), ...(board && (W > 177 || H > 177) ? ["A bandeja passa da mesa de 180 mm. Diminua o espaço de cada peça ou use a de 256 mm."] : [])],
      ground: 0,
      size: { width: W, height: H, depth: floor + tall },
      flat: [...(board ? [{ part: "Bandeja", color: "a", region: outline, z0: 0, z1: 1 } as Slab, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.2 } as Slab, ...paint("Nome", kept, 1, 2, design)] : []), ...pieces.flatMap(({ region, ink, tone }, i): Slab[] => [{ part: `Peça ${i}`, color: tone, region, z0: 1, z1: 1.6 }, { part: `Letra ${i}`, color: "a", region: ink, z0: 1.6, z1: 2 }])].map((slab) => ({ ...slab, region: moved(slab.region, 0, -(H / 2 - headH / 2 - 2)) })),
    };
  },
};

// ---- Cartões de contar, com pinos ----

const CARDS = { round: "Reto", clouds: "Nuvem", dino: "Dino", apple: "Maçã" } as const;
const PEGS = { circle: "Bolinha", star: "Estrela", heart: "Coração", flower: "Flor" } as const;
const pegHead = (kind: string, side: number, x = 0, y = 0) => (kind === "circle" ? circle(side, x, y) : fitted(iconOutline(kind), side, side, x, y));
function cardShape(kind: string, W: number, H: number): Poly[] {
  if (kind === "clouds" || kind === "dino") return band(kind, W, H, 6).plate;
  if (kind === "apple") {
    const leaf = transform(intersect(circle(12, -3.6, 0), circle(12, 3.6, 0)), 1, -48, 6.5, H / 2 + 5);
    return soft(unite(unite(rr(W, H, 15), leaf), [rect(-1.6, H / 2 - 3, 1.6, H / 2 + 7)]), 0.8, 2.4);
  }
  return rr(W, H, 6);
}
const cardText = (text: string, icon: string) => pair(text, icon, 0, 40, 7.5, 8);

export const countCards: StudioModel = {
  ...BASE,
  label: "Números de contar com pinos",
  summary: "Cartões com o número e os furos certos. A criança conta colocando um pino em cada furo.",
  elevation: 0.9,
  azimuth: -0.16,
  canvas: 70,
  maxNames: 3,
  presets: { size: 44, keep: () => false, own: named(cardText) },
  defaults: {
    body: "round", last: "10", peg: "circle", ring: false, tones: "Quatro cores", filled: true, loose: 0.3, depth: 3, ...PATTERN_DEFAULTS,
    colorA: "#3E9BE0", colorB: "#FFFFFF", colorC: "#FFFFFF", colorP: "#7FC1F0",
  },
  groups: [
    {
      label: "Cartões",
      open: true,
      fields: [
        choice("body", "Formato", art(CARDS, (kind) => cardShape(kind, 30, 38))),
        choice("last", "Até que número", { "5": "1 a 5", "10": "1 a 10" }),
        choice("peg", "Cabeça dos pinos", art(PEGS, (kind) => pegHead(kind, 24))),
        { kind: "toggle", key: "ring", label: "Furo para argola", hint: "Junta os cartões num molho." },
        { kind: "toggle", key: "filled", label: "Mostrar os pinos no lugar", hint: "Só na tela." },
      ],
    },
    { label: "Cores", open: true, fields: [huesField("Cores dos cartões"), color("colorA", "Cartões", "", (params) => params.tones === "one"), color("colorB", "Números e nome"), color("colorC", "Pinos")] },
    { label: "Medidas", fields: [field("depth", "Espessura do cartão", [3, 6, 0.5]), field("loose", "Folga do pino", [0.1, 0.7, 0.05], "Pino duro de tirar? Aumente.")] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 44 }, objects: cardText(text, ""), border: noBorder }),
  rename: renameBeside(32, 7.5),
  printNotes: ["Saem dez pinos, o bastante para o maior cartão. Eles imprimem de cabeça para baixo, com a cabeça na mesa.", "Pino e furo lisos dependem da impressora: imprima um cartão e um pino antes de fazer todos.", SMALL, NO_SUPPORT],
  build(design0, params): Built {
    const last = Number(params.last) || 10;
    const T = num(params, "depth");
    const [W, H] = [50, 70];
    const cols = last > 5 ? 5 : 5;
    const post = 6;
    const design = seated(design0, W - 8, 8, 0, -H / 2 + 7.5);
    const drawn = designRegion(design);
    const outline = cardShape(String(params.body), W, H);
    const ring = on(params, "ring") ? circle(5, -W / 2 + 6, H / 2 - 6) : [];
    // Dez-quadro: duas fileiras de cinco, como se ensina a contar.
    const dots = (n: number) => Array.from({ length: n }, (_, i): [number, number] => { const row = Math.floor(i / 5); const count = n <= 5 ? n : row ? n - 5 : 5; return [(i % 5 - (count - 1) / 2) * 9.2, -11.5 - (n > 5 ? row * 9.6 - 4.8 : 0)]; });
    const objects: BuiltObject[] = [];
    const ghosts: BuiltObject[] = [];
    const flat: Slab[] = [];
    const head = (at: [number, number]) => pegHead(String(params.peg), params.peg === "circle" ? 8 : 9, ...at);
    for (let n = 1; n <= last; n++) {
      const spots = dots(n);
      const holes = spots.flatMap((at) => circle(post + num(params, "loose") * 2, ...at));
      const open = [...holes, ...ring];
      const numeral = write(String(n), 40, 27, ring.length ? 2 : 0, 14.5);
      const tone = params.tones === "one" ? ("a" as const) : hueOf(params, n - 1);
      const region = subtract(outline, open);
      const kept = intersect(drawn, offset(region, -1));
      const print = printOn(region, params, kept, [...numeral, ...open]);
      const slabs = clean([
        ...token("Cartão", tone, region, [], T, { raised: 0.01 }).filter((slab) => slab.z1 - slab.z0 > 0.02),
        { part: "Número", color: "b", region: intersect(numeral, offset(region, -0.6)), z0: T, z1: T + 0.8 },
        { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
        ...paint("Nome", kept, T, T + 0.6, design),
      ] as Slab[]);
      const [x, z] = [((n - 1) % cols - (cols - 1) / 2) * (W + 7), (Math.floor((n - 1) / cols) - (Math.ceil(last / cols) - 1) / 2) * (H + 14)];
      objects.push({ name: `Cartão ${n}`, slabs, lay: { y: 0, z }, shiftX: x, tray: String(tone) });
      if (on(params, "filled")) for (const at of spots) ghosts.push({ name: "Pino no lugar", printed: true, lay: { y: T, z }, shiftX: x, slabs: clean([{ part: "Pino", color: "c", region: head(at), z0: 0, z1: 3 }]) });
      if (n === Math.min(last, 5)) flat.push({ part: "Cartão", color: tone, region: outline, z0: 0, z1: 1 }, { part: "Furos", color: "c", region: holes, z0: 1, z1: 1.2 }, { part: "Número", color: "b", region: numeral, z0: 1, z1: 2 }, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.2 }, ...paint("Nome", kept, 1, 2, design));
    }
    const wide = cols * (W + 7);
    for (let i = 0; i < last; i++) {
      const at: [number, number] = [0, 0];
      objects.push({ name: `Pino ${i + 1}`, tray: "pinos", hidden: on(params, "filled"), lay: { y: 0, z: 0 }, shiftX: wide / 2 + 8 + (i % 2) * 12, shiftZ: (Math.floor(i / 2) - 2) * 14, slabs: clean([{ part: "Pino", color: "c", region: offset(head(at), -0.3), z0: 0, z1: 0.4 }, { part: "Pino", color: "c", region: head(at), z0: 0.4, z1: 3 }, { part: "Pino", color: "c", region: circle(post), z0: 3, z1: 3 + T - 0.8 }, { part: "Pino", color: "c", region: circle(post - 0.8), z0: 3 + T - 0.8, z1: 3 + T - 0.3 }] as Slab[]) });
    }
    return {
      objects: byTray(objects),
      ghosts,
      warnings: cutWarning(drawn, intersect(drawn, outline)),
      ground: 0,
      size: { width: W, height: boundsOf(outline)!.maxY + H / 2, depth: T + 0.8 },
      flat: flat.map((slab) => ({ ...slab, region: moved(slab.region, 0, H / 2 - 7.5) })),
    };
  },
};

// ---- Barras de 1 a 10 ----

const barText = (text: string, icon: string): DesignObject[] => pair(text, icon, 0, 66, 15, 16);

export const numberBars: StudioModel = {
  ...BASE,
  label: "Barras de números de 1 a 10",
  summary: "Cada barra tem o comprimento do número. Juntou o 3 com o 4, deu o tamanho do 7.",
  elevation: 0.92,
  azimuth: -0.16,
  canvas: 100,
  maxNames: 4,
  presets: { size: 70, keep: () => false, own: named(barText) },
  defaults: {
    face: "number", tones: "Arco-íris", lines: true, board: true, unit: 15, tall: 8, loose: 0.35, ...PATTERN_DEFAULTS,
    colorA: "#F6F4EE", colorB: "#2B2350", colorC: "#3E9BE0", colorD: "#FFFFFF", colorP: "#E2DDCF",
  },
  groups: [
    {
      label: "Barras",
      open: true,
      fields: [
        choice("face", "Em cima", { number: "Número", dots: "Bolinhas", both: "Os dois", plain: "Lisa" }),
        { kind: "toggle", key: "lines", label: "Riscos de unidade", hint: "Um sulco separa cada unidade, para contar com o dedo." },
        { kind: "toggle", key: "board", label: "Com bandeja em escada" },
      ],
    },
    { label: "Cores", open: true, fields: [huesField("Cores das barras"), color("colorC", "Barras", "", (params) => params.tones === "one"), color("colorD", "Números das barras"), color("colorA", "Bandeja"), color("colorB", "Nome", "E a figura da bandeja.")] },
    { label: "Medidas", fields: [field("unit", "Tamanho da unidade", [10, 22, 0.5], "15 mm cabe na mesa de 180 mm."), field("tall", "Altura das barras", [5, 14, 0.5]), field("loose", "Folga", [0.15, 0.8, 0.05])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 70 }, objects: barText(text, "star"), border: noBorder }),
  rename: renameBeside(46, 15),
  printNotes: [TRAYS, "Duas barras encostadas medem o mesmo que a barra da soma: confira as primeiras antes de imprimir o resto.", SMALL, NO_SUPPORT],
  build(design0, params): Built {
    const [u, tall, loose] = [num(params, "unit"), num(params, "tall"), num(params, "loose")];
    const side = u - 0.6;
    const pitch = u + 1;
    const [W, H] = [u * 10 + 8, pitch * 10 + 8];
    const floor = 1.6;
    const high = floor + Math.min(3.4, tall - 2);
    const left = -W / 2 + 4;
    const face = String(params.face);
    const bars = Array.from({ length: 10 }, (_, i) => {
      const n = i + 1;
      const y = H / 2 - 4 - (i + 0.5) * pitch;
      const region = rr(n * u - 0.6, side, 1.8, left + (n * u) / 2, y);
      const cx = (j: number) => left + (j + 0.5) * u;
      const numberAt = n - 1;
      const marks: Poly[] = [
        ...(face === "number" || face === "both" ? write(String(n), side * 0.74, side * 0.62, cx(numberAt), y) : []),
        ...(face === "dots" || face === "both" ? Array.from({ length: n }, (_, j) => (face === "both" && j === numberAt ? [] : circle(side * 0.34, cx(j), y))).flat() : []),
      ];
      const cuts = on(params, "lines") ? Array.from({ length: n - 1 }, (_, j) => rect(left + (j + 1) * u - 0.5, y - side, left + (j + 1) * u + 0.5, y + side)) : [];
      return { n, region, marks, cuts, tone: hueOf(params, i) };
    });
    const wells = union(bars.flatMap(({ region }) => offset(region, loose)));
    const outline = rr(W, H, 6);
    // A escada deixa um canto livre em cima, à direita: é onde o nome mora.
    const room = { x: left + 7.05 * u, y: H / 2 - 4 - 2 * pitch, w: 5.2 * u, h: 3.2 * pitch };
    const design = seated(design0, room.w, room.h, room.x, room.y);
    const drawn = designRegion(design);
    const kept = subtract(intersect(drawn, offset(outline, -2)), offset(wells, 1));
    const print = printOn(subtract(outline, wells), params, kept, wells);
    const boardSlabs = clean([...tray("Bandeja", "a", outline, wells, floor, high), { part: "Estampa", color: "p", region: print, z0: high, z1: high + num(params, "patternHeight") }, ...paint("Nome", kept, high, high + 0.8, design)] as Slab[]);
    const board = on(params, "board");
    const objects = bars.map(({ n, region, marks, cuts, tone }): BuiltObject => {
      const slabs = token("Barra", tone, region, marks.length ? [{ part: "Número", color: "d", region: marks }] : [], tall);
      return { name: `Barra ${n}`, slabs: clean(slabs.map((slab) => (slab.part === "Barra" && slab.z1 > tall - 0.65 ? { ...slab, region: subtract(slab.region, cuts) } : slab))), lay: { y: board ? floor : 0, z: 0 }, tray: String(tone) };
    });
    return {
      objects: board ? [{ name: "Bandeja", slabs: boardSlabs, lay: LAY, tray: "bandeja" }, ...byTray(objects)] : byTray(objects),
      warnings: [...(board ? cutWarning(drawn, kept) : []), ...(H > 177 || W > 177 ? ["Passa da mesa de 180 mm. Diminua a unidade ou use a de 256 mm."] : [])],
      ground: 0,
      size: { width: W, height: H, depth: floor + tall },
      flat: [...(board ? [{ part: "Bandeja", color: "a", region: outline, z0: 0, z1: 1 } as Slab, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.2 } as Slab, ...paint("Nome", kept, 1, 2, design)] : []), ...bars.flatMap(({ region, marks, tone, n }): Slab[] => [{ part: `Barra ${n}`, color: tone, region, z0: 1, z1: 1.6 }, { part: `Número ${n}`, color: "d", region: marks, z0: 1.6, z1: 2 }])].map((slab) => ({ ...slab, region: moved(slab.region, -room.x, -room.y) })),
    };
  },
};
