/**
 * Variações da letra grande (flores, luz, resina, material, brilho, dados do nascimento) e outras
 * peças de nome: letreiro de duas palavras, placa de linhas e marcador com o nome para fora.
 */
import { designColors, designRegion, formatOutline, newId, objectOutline, type Design, type DesignObject } from "./design";
import { area, boundsOf, bridges, intersect, offset, rect, subtract, transform, union, unite, type Bounds, type Poly } from "./geometry";
import {
  balanceWarnings,
  baseCutField,
  clean,
  colorFields,
  COLORS,
  cutBelow,
  EMPTY,
  field,
  fillHoles,
  fitText,
  handle,
  iconAt,
  lineArt,
  mirror,
  NO_SUPPORT,
  num,
  NUMBER_FONT,
  on,
  paint,
  PATTERN_DEFAULTS,
  patternGroup,
  patternHeightField,
  patternRegion,
  plural,
  SOCKET,
  socketPlate,
  stroke,
  textAt,
  type Built,
  type BuiltObject,
  type Field,
  type Params,
  type Slab,
  type StudioModel,
} from "./model-kit";
import { bigLetter, FOOD_NOTE } from "./models-tools";
import { roseLines } from "./art";

const threeColors = { ...COLORS, colorC: "#E3C9A0" };
const isText = (object: DesignObject) => object.kind === "text";

// ---- O que toda letra grande com nome tem ----

const LETTER = {
  formats: null,
  usesBorder: true,
  styled: true,
  keepsFirstFont: true,
  defaultDesign: bigLetter.defaultDesign,
  layouts: bigLetter.layouts,
  rename: bigLetter.rename,
  bottom: bigLetter.bottom,
} satisfies Partial<StudioModel>;

const LETTER_DEFAULTS = { depth: 22, baseCut: 1.5, nameDepth: 7, clearance: 0.2 };
const POCKET = 1.6;
const NAME_NOTE = "O nome sai à parte e encaixa num rebaixo. Uma gota de cola garante.";
const nameFields: Field[] = [field("nameDepth", "Espessura do nome", [2, 15, 0.5]), field("clearance", "Folga dos encaixes", [0.05, 0.6, 0.05], "De cada lado. Apertado, aumente.")];
const depthField = field("depth", "Espessura da letra", [12, 45, 1], "Com 15 mm ou mais fica em pé sozinha.");

interface Parts {
  letter: Poly[];
  /** O resto do desenho, sem a inicial. */
  front: Design;
  /** O nome já com a borda que o encorpa. */
  name: Poly[];
  line: number;
}

/** Separa a inicial do nome e apara os dois na linha da base. */
function letterParts(design: Design, params: Params): Parts | null {
  const [first, ...others] = design.objects;
  if (!first) return null;
  const whole = designRegion({ ...design, objects: [first] });
  const bounds = boundsOf(whole);
  if (!bounds) return null;
  const line = bounds.minY + num(params, "baseCut");
  const front = { ...design, objects: others };
  const drawn = designRegion(front);
  return { letter: cutBelow(whole, line), front, name: cutBelow(design.border.enabled ? offset(drawn, design.border.width) : drawn, line), line };
}

function letterWarnings({ letter, name, line }: Parts, holds: Poly[] = letter): string[] {
  const loose = name.filter((part) => area(intersect([part], holds)) < 1).length;
  return [
    ...balanceWarnings(letter, line),
    ...(name.length ? [] : ["Só há a letra. Acrescente o nome no editor, numa camada acima dela."]),
    ...(loose ? [`${plural(loose, "pedaço do nome não encosta", "pedaços do nome não encostam")} na letra. Mova o nome, troque a fonte ou aumente a borda.`] : []),
  ];
}

/** O nome como peça à parte, com o fundo na altura dada. */
const nameObject = (parts: Parts, params: Params, at: number): BuiltObject[] =>
  parts.name.length ? [{ name: "Nome", slabs: clean(paint("Nome", parts.name, 0, num(params, "nameDepth"), parts.front)), shiftZ: at }] : [];

/** A miniatura: a letra, o que ela mostra por dentro e o nome por cima. */
const letterFlat = (parts: Parts, inside: Slab[]): Slab[] => [{ part: "Letra", color: "a", region: parts.letter, z0: 0, z1: 1 }, ...inside, ...paint("Nome", parts.name, 3, 4, parts.front)];

const empty = (): Built => ({ objects: [], warnings: [EMPTY], ground: 0 });

// ---- Letra floral ----

export const floralLetter: StudioModel = {
  ...LETTER,
  label: "Letra floral",
  summary: "A inicial é uma moldura funda, com folhagem e flores em duas alturas por dentro e o nome na frente.",
  defaults: { ...LETTER_DEFAULTS, frameWidth: 4, sink: 6, ...threeColors, ...PATTERN_DEFAULTS, pattern: "flowers", patternScale: 0.9 },
  groups: [
    patternGroup(),
    {
      label: "Letra",
      open: true,
      fields: [depthField, field("frameWidth", "Largura do contorno", [2, 10, 0.5]), field("sink", "Fundura das flores", [3, 12, 0.5], "Do contorno até o fundo."), baseCutField],
    },
    { label: "Nome", fields: nameFields },
    {
      label: "Cores",
      open: true,
      fields: [...colorFields(["Cor da letra", "O contorno e a folhagem."], ["Cor do nome", "A peça da frente."]), { kind: "color", key: "colorC", label: "Cor do fundo", hint: "Atrás das flores." }],
    },
  ],
  opening: { colorA: "#3B8463", colorB: "#FFFFFF", colorC: "#17382B", colorP: "#F09AB4", pattern: "flowers" },
  printNotes: ["Folhas e flores são camadas do próprio fundo, em alturas diferentes: não há nada para colar além do nome.", NAME_NOTE, NO_SUPPORT],
  build(design, params) {
    const parts = letterParts(design, params);
    if (!parts) return empty();
    const { letter, name } = parts;
    const depth = num(params, "depth");
    const inside = offset(letter, -num(params, "frameWidth"));
    const floor = depth - num(params, "sink");
    const flowers = patternRegion(offset(inside, 1), params);
    const leaves = subtract(patternRegion(offset(inside, 1), { ...params, pattern: "leaves", patternScale: num(params, "patternScale") * 0.8, patternTile: "" }), offset(flowers, 0.7));
    const wall = subtract(letter, inside);
    const slabs: Slab[] = [
      { part: "Fundo", color: "c", region: offset(inside, 0.4), z0: 0, z1: floor },
      { part: "Folhas", color: "a", region: intersect(leaves, inside), z0: floor, z1: floor + 1.2 },
      { part: "Flores", color: "p", region: intersect(flowers, inside), z0: floor, z1: floor + 2.4 },
      { part: "Letra", color: "a", region: subtract(letter, offset(inside, 0.4)), z0: 0, z1: floor },
      { part: "Letra", color: "a", region: wall, z0: floor, z1: depth - POCKET },
      { part: "Letra", color: "a", region: subtract(wall, offset(name, num(params, "clearance"))), z0: depth - POCKET, z1: depth },
    ];
    return {
      objects: [{ name: "Letra", slabs: clean(slabs) }, ...nameObject(parts, params, depth - POCKET)],
      warnings: letterWarnings(parts, wall),
      flat: letterFlat(parts, [
        { part: "Fundo", color: "c", region: inside, z0: 1, z1: 1.4 },
        { part: "Folhas", color: "a", region: intersect(leaves, inside), z0: 1.4, z1: 1.8 },
        { part: "Flores", color: "p", region: intersect(flowers, inside), z0: 1.8, z1: 2.4 },
      ]),
      ground: parts.line,
    };
  },
};

// ---- Letra luminária ----

export const lampLetter: StudioModel = {
  ...LETTER,
  label: "Letra luminária com nome",
  summary: "Letra oca para uma fita de LED de 5 V, com a frente translúcida e o nome por cima.",
  defaults: { ...LETTER_DEFAULTS, depth: 34, wall: 3.4, faceDepth: 1.2, cable: 6, ...threeColors },
  groups: [
    {
      label: "Letra",
      open: true,
      fields: [
        { ...depthField, range: [22, 60, 1] } as Field,
        field("wall", "Espessura da parede", [2.8, 5, 0.2]),
        field("faceDepth", "Espessura da frente", [0.6, 2, 0.2], "Fina deixa passar mais luz. Grossa esconde melhor a fita."),
        field("cable", "Largura da saída do fio", [4, 14, 0.5]),
        baseCutField,
      ],
    },
    { label: "Nome", fields: nameFields },
    {
      label: "Cores",
      open: true,
      fields: [...colorFields(["Cor da letra", "Fundo e laterais."], ["Cor do nome", "Fica contra a luz."]), { kind: "color", key: "colorC", label: "Cor da frente", hint: "Translúcida: branco ou natural." }],
    },
  ],
  opening: { colorA: "#E58AA5", colorB: "#7A1F4B", colorC: "#FFF3CF" },
  printNotes: [
    "Cole a fita de LED (COB, 5 V, até 8 mm de largura) na parte de dentro da parede, em volta da letra toda. O fio sai pelo rasgo de trás, embaixo.",
    "A frente encaixa num degrau da parede. Não cole antes de testar a luz.",
    "Use só LED de 5 V ligado no USB: PLA amolece perto de 55 °C, então nada de lâmpada.",
    NO_SUPPORT,
  ],
  build(design, params) {
    const parts = letterParts(design, params);
    if (!parts) return empty();
    const { letter, line } = parts;
    const depth = num(params, "depth");
    const wall = num(params, "wall");
    const face = num(params, "faceDepth");
    const gap = num(params, "clearance");
    const back = 2;
    const inside = offset(letter, -wall);
    const foot = intersect(letter, [rect(-500, line, 500, line + 2)]).sort((a, b) => area([b]) - area([a]))[0];
    const at = foot ? (boundsOf([foot])!.minX + boundsOf([foot])!.maxX) / 2 : 0;
    const cable = num(params, "cable") / 2;
    const ring = subtract(letter, inside);
    const cover = offset(letter, -wall / 2 - gap);
    const slabs: Slab[] = [
      { part: "Letra", color: "a", region: letter, z0: 0, z1: back },
      { part: "Letra", color: "a", region: subtract(ring, [rect(at - cable, line - 1, at + cable, line + wall + 6)]), z0: back, z1: back + 5 },
      { part: "Letra", color: "a", region: ring, z0: back + 5, z1: depth - face },
      { part: "Letra", color: "a", region: subtract(letter, offset(letter, -wall / 2)), z0: depth - face, z1: depth },
    ];
    const tight = area(inside) < area(letter) * 0.35;
    return {
      objects: [
        { name: "Letra", slabs: clean(slabs) },
        { name: "Frente translúcida", slabs: clean([{ part: "Frente", color: "c", region: cover, z0: 0, z1: face }]), shiftZ: depth - face },
        ...nameObject(parts, params, depth),
      ],
      warnings: [...letterWarnings(parts), ...(tight ? ["A letra é estreita: sobra pouco vão para a fita de LED. Aumente a letra ou troque a fonte dela."] : [])],
      flat: letterFlat(parts, [{ part: "Frente", color: "c", region: cover, z0: 1, z1: 2 }]),
      ground: line,
    };
  },
};

// ---- Letra com nome rebaixado ----

export const sunkenLetter: StudioModel = {
  ...LETTER,
  label: "Letra com nome rebaixado",
  summary: "O nome fica afundado na letra, em outra cor, pronto para receber resina se quiser.",
  defaults: { depth: 22, baseCut: 1.5, sink: 3, margin: 3, ...COLORS, ...PATTERN_DEFAULTS },
  groups: [
    patternGroup([patternHeightField]),
    {
      label: "Letra e nome",
      open: true,
      fields: [depthField, field("sink", "Fundura do nome", [1, 10, 0.5]), field("margin", "Moldura em volta do nome", [1.6, 8, 0.2]), baseCutField],
    },
    { label: "Cores", open: true, fields: colorFields(["Cor da letra", "O corpo e a moldura do nome."], ["Cor do nome", "O fundo do rebaixo."]) },
  ],
  printNotes: ["Sai numa peça só. O nome troca de cor em poucas camadas, no fundo do rebaixo.", "Com resina: nivele a peça e encha devagar até a beira.", NO_SUPPORT],
  build(design, params) {
    const parts = letterParts(design, params);
    if (!parts) return empty();
    const { letter, name, line } = parts;
    const depth = num(params, "depth");
    const floor = depth - Math.min(num(params, "sink"), depth - 4);
    const body = unite(letter, cutBelow(fillHoles(offset(name, num(params, "margin"))), line));
    const print = patternRegion(offset(letter, -0.8), params, offset(name, num(params, "margin")));
    const slabs: Slab[] = [
      { part: "Letra", color: "a", region: body, z0: 0, z1: floor - 0.8 },
      ...paint("Nome", name, floor - 0.8, floor, parts.front),
      { part: "Letra", color: "a", region: subtract(body, name), z0: floor - 0.8, z1: depth },
      { part: "Estampa", color: "p", region: print, z0: depth, z1: depth + num(params, "patternHeight") },
    ];
    return {
      objects: [{ name: "Letra", slabs: clean(slabs) }],
      warnings: letterWarnings(parts),
      flat: [{ part: "Letra", color: "a", region: body, z0: 0, z1: 1 }, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.5 }, ...paint("Nome", name, 1, 2, parts.front)],
      ground: line,
    };
  },
};

// ---- Letra com borda para resina ----

export const resinLetter: StudioModel = {
  ...LETTER,
  label: "Letra com borda para resina",
  summary: "Letra e nome com uma bordinha alta em volta, que segura a resina colorida.",
  defaults: { ...LETTER_DEFAULTS, rimWidth: 1.6, rimHeight: 2.4, ...threeColors, colorP: "#9FD3E8" },
  groups: [
    {
      label: "Borda",
      open: true,
      fields: [field("rimWidth", "Largura da borda", [0.8, 4, 0.2]), field("rimHeight", "Altura da borda", [1, 6, 0.2], "É a espessura da camada de resina.")],
    },
    { label: "Letra e nome", open: true, fields: [depthField, ...nameFields, baseCutField] },
    {
      label: "Cores",
      open: true,
      fields: [
        ...colorFields(["Cor da letra", "Corpo e borda."], ["Cor do nome", "Corpo e borda do nome."]),
        { kind: "color", key: "colorC", label: "Resina do nome", hint: "Só na tela: a resina não é impressa." },
        { kind: "color", key: "colorP", label: "Resina da letra", hint: "Só na tela: a resina não é impressa." },
      ],
    },
  ],
  opening: { colorA: "#6B7FD7", colorB: "#FFFFFF", colorC: "#F4AFC2", colorP: "#B9C6F5" },
  printNotes: ["Despeje a resina com as peças deitadas e niveladas, antes de encaixar o nome.", "Na resina entra purpurina, folha de ouro, flor seca. Ela não vem no arquivo.", NAME_NOTE, NO_SUPPORT],
  build(design, params) {
    const parts = letterParts(design, params);
    if (!parts) return empty();
    const { letter, name, line } = parts;
    const depth = num(params, "depth");
    const nameDepth = num(params, "nameDepth");
    const [width, height] = [num(params, "rimWidth"), num(params, "rimHeight")];
    const inner = offset(letter, -width);
    const nameInner = offset(name, -Math.min(width, 1.2));
    const pocket = offset(name, num(params, "clearance"));
    // Em volta do nome a letra também ganha borda: sem ela a resina escorreria para o encaixe.
    const seat = subtract(intersect(offset(pocket, width), letter), pocket);
    const pool = subtract(inner, offset(pocket, width));
    const slabs: Slab[] = [
      { part: "Letra", color: "a", region: letter, z0: 0, z1: depth },
      { part: "Letra", color: "a", region: unite(subtract(subtract(letter, inner), pocket), seat), z0: depth, z1: depth + height },
    ];
    const nameSlabs = [...paint("Nome", name, 0, nameDepth, parts.front), { part: "Nome", color: "b" as const, region: subtract(name, nameInner), z0: nameDepth, z1: nameDepth + height * 0.6 }];
    const objects: BuiltObject[] = [{ name: "Letra", slabs: clean(slabs) }];
    if (name.length) objects.push({ name: "Nome", slabs: clean(nameSlabs), shiftZ: depth });
    const resin: Slab[] = [
      { part: "Resina", color: "p", region: pool, z0: depth, z1: depth + height * 0.75 },
      { part: "Resina", color: "c", region: nameInner, z0: depth + nameDepth, z1: depth + nameDepth + height * 0.45 },
    ];
    return {
      objects,
      ghosts: [{ name: "Resina", slabs: resin }],
      warnings: letterWarnings(parts),
      flat: letterFlat(parts, []).concat([{ part: "Resina", color: "p", region: pool, z0: 1, z1: 2 }, { part: "Resina", color: "c", region: nameInner, z0: 4, z1: 5 }]),
      ground: line,
    };
  },
};

// ---- Letra com fundo de material ----

export const shellLetter: StudioModel = {
  ...LETTER,
  label: "Letra com fundo de EVA ou papel",
  summary: "Contorno fundo e aberto, com uma tampa atrás que prende EVA com glitter, papel ou tecido.",
  defaults: { ...LETTER_DEFAULTS, frameWidth: 4, material: 2, ...threeColors, colorP: "#D4AF37" },
  groups: [
    {
      label: "Letra",
      open: true,
      fields: [depthField, field("frameWidth", "Largura do contorno", [2.4, 10, 0.2]), field("material", "Espessura do material", [0.2, 5, 0.1], "EVA comum tem 2 mm; papel, 0,2 mm."), baseCutField],
    },
    { label: "Nome", fields: nameFields },
    {
      label: "Cores",
      open: true,
      fields: [
        ...colorFields(["Cor da letra", "Contorno e tampa de trás."], ["Cor do nome", "A peça da frente."]),
        { kind: "color", key: "colorC", label: "Cor do material", hint: "Só na tela: o EVA ou o papel não é impresso." },
        { kind: "color", key: "colorP", label: "Desenho do material", hint: "Só na tela." },
      ],
    },
  ],
  opening: { colorA: "#B8860B", colorB: "#5E3513", colorC: "#F3DFA8", colorP: "#D9B44A" },
  printNotes: ["Use a tampa de trás como molde para recortar o material: ele tem o tamanho da parte alta dela.", "Ordem: contorno, material, tampa. A tampa entra justa por trás.", NAME_NOTE, NO_SUPPORT],
  build(design, params) {
    const parts = letterParts(design, params);
    if (!parts) return empty();
    const { letter, name, line } = parts;
    const depth = num(params, "depth");
    const inside = offset(letter, -num(params, "frameWidth"));
    const wall = subtract(letter, inside);
    const plug = offset(inside, -num(params, "clearance"));
    const back = 1.6;
    const lift = Math.max(3, depth * 0.35);
    const top = back + lift + num(params, "material");
    const slabs: Slab[] = [
      { part: "Letra", color: "a", region: wall, z0: 0, z1: depth - back - POCKET },
      { part: "Letra", color: "a", region: subtract(wall, offset(name, num(params, "clearance"))), z0: depth - back - POCKET, z1: depth - back },
    ];
    const print = patternRegion(plug, { ...params, pattern: "flowers", patternScale: 1.1, patternTile: "" });
    return {
      objects: [
        { name: "Letra", slabs: clean(slabs), shiftZ: back },
        {
          name: "Tampa de trás",
          slabs: clean([
            { part: "Tampa", color: "a", region: letter, z0: 0, z1: back },
            { part: "Tampa", color: "a", region: plug, z0: back, z1: back + lift },
          ]),
        },
        ...nameObject(parts, params, depth - POCKET),
      ],
      ghosts: [{ name: "Material", slabs: [{ part: "Material", color: "c", region: plug, z0: back + lift, z1: top }, { part: "Material", color: "p", region: print, z0: top, z1: top + 0.1 }] }],
      warnings: [...letterWarnings(parts, wall), ...(wall.length > 1 ? [`O contorno sai em ${wall.length} pedaços. Aumente a largura dele.`] : [])],
      flat: letterFlat(parts, [{ part: "Material", color: "c", region: inside, z0: 1, z1: 1.5 }, { part: "Material", color: "p", region: print, z0: 1.5, z1: 2 }]),
      ground: line,
    };
  },
};

// ---- Letra com brilho ----

export const glitterLetter: StudioModel = {
  ...LETTER,
  label: "Letra com brilho por dentro",
  summary: "Compartimento fechado para purpurina ou miçanga, com janela de acetato e o nome por cima.",
  defaults: { ...LETTER_DEFAULTS, wall: 4, window: 0.4, ...threeColors, colorP: "#D4AF37" },
  groups: [
    {
      label: "Letra",
      open: true,
      fields: [depthField, field("wall", "Largura do contorno", [3.2, 8, 0.2]), field("window", "Espessura do acetato", [0.1, 2, 0.1], "Capa de encadernação transparente tem 0,3 mm."), baseCutField],
    },
    { label: "Nome", fields: nameFields },
    {
      label: "Cores",
      open: true,
      fields: [
        ...colorFields(["Cor da letra", "Caixa e moldura."], ["Cor do nome", "A peça da frente."]),
        { kind: "color", key: "colorC", label: "Cor do brilho", hint: "Só na tela: a purpurina não é impressa." },
        { kind: "color", key: "colorP", label: "Segunda cor do brilho", hint: "Só na tela." },
      ],
    },
  ],
  opening: { colorA: "#22232B", colorB: "#FFFFFF", colorC: "#C9A227", colorP: "#FFE9A8" },
  printNotes: [
    "Recorte o acetato pela moldura da frente: ela serve de molde.",
    "Encha até dois terços, ponha o acetato no degrau e encaixe a moldura por cima, com cola.",
    NAME_NOTE,
    NO_SUPPORT,
  ],
  build(design, params) {
    const parts = letterParts(design, params);
    if (!parts) return empty();
    const { letter, name, line } = parts;
    const depth = num(params, "depth");
    const wall = num(params, "wall");
    const gap = num(params, "clearance");
    const back = 1.6;
    const bezel = 2.4;
    const seat = depth - bezel - num(params, "window");
    const inside = offset(letter, -wall);
    const edge = 1.6;
    const drop = offset(letter, -edge - gap);
    const frame = subtract(drop, offset(letter, -wall - 0.8));
    const slabs: Slab[] = [
      { part: "Letra", color: "a", region: letter, z0: 0, z1: back },
      { part: "Letra", color: "a", region: subtract(letter, inside), z0: back, z1: seat },
      { part: "Letra", color: "a", region: subtract(letter, offset(letter, -edge)), z0: seat, z1: depth },
    ];
    const sparkle = patternRegion(inside, { ...params, pattern: "confetti", patternScale: 0.5, patternTile: "" });
    return {
      objects: [
        { name: "Letra", slabs: clean(slabs) },
        { name: "Moldura da frente", slabs: clean([{ part: "Moldura", color: "a", region: frame, z0: 0, z1: bezel }]), shiftZ: depth - bezel },
        ...nameObject(parts, params, depth),
      ],
      ghosts: [{ name: "Brilho", slabs: [{ part: "Brilho", color: "c", region: inside, z0: back, z1: seat - 1 }, { part: "Brilho", color: "p", region: sparkle, z0: seat - 1, z1: seat - 0.6 }] }],
      warnings: letterWarnings(parts, frame),
      notes: frame.length > 1 ? [`Nesta letra a moldura da frente tem ${frame.length} partes. Cole uma de cada vez.`] : [],
      flat: letterFlat(parts, [{ part: "Brilho", color: "c", region: inside, z0: 1, z1: 1.5 }, { part: "Brilho", color: "p", region: sparkle, z0: 1.5, z1: 2 }]),
      ground: line,
    };
  },
};

// ---- Letra com dados do nascimento ----

interface Card {
  text: DesignObject;
  objects: DesignObject[];
  bounds: Bounds;
  outline: Poly[];
}

/** Cada texto depois do nome é um cartão; ícones e formas vão para o cartão mais próximo. */
function birthCards(design: Design): Card[] {
  const texts = design.objects.filter(isText).slice(2);
  const others = design.objects.slice(1).filter((object) => !isText(object));
  return texts.flatMap((text) => {
    const mine = others.filter((object) => texts.reduce((best, item) => (distance(item, object) < distance(best, object) ? item : best), texts[0]) === text);
    const objects = [text, ...mine];
    const bounds = boundsOf(objects.flatMap(objectOutline));
    if (!bounds) return [];
    const round = 3;
    return [{ text, objects, bounds, outline: offset([rect(bounds.minX - 0.4, bounds.minY + 0.4, bounds.maxX + 0.4, bounds.maxY - 0.4)], round) }];
  });
}
const distance = (a: DesignObject, b: DesignObject) => Math.hypot(a.x - b.x, a.y - b.y);

/** Leva cada cartão para onde mais dele cai sobre a letra, sem cobrir o nome nem outro cartão. */
function settleCards(design: Design): Design {
  const letter = designRegion({ ...design, objects: design.objects.slice(0, 1) });
  const bounds = boundsOf(letter);
  const texts = design.objects.filter(isText);
  if (!bounds || !texts[1]) return design;
  let taken = offset(objectOutline(texts[1]), 3);
  const moves = new Map<string, [number, number]>();
  for (const card of birthCards(design)) {
    const [cx, cy] = [(card.bounds.minX + card.bounds.maxX) / 2, (card.bounds.minY + card.bounds.maxY) / 2];
    let best = { score: -Infinity, dx: 0, dy: 0 };
    for (let y = bounds.maxY - 10; y > bounds.minY + 10; y -= 7) {
      for (let x = bounds.minX + 12; x < bounds.maxX - 12; x += 7) {
        const moved = transform(card.outline, 1, 0, x - cx, y - cy);
        const score = area(intersect(moved, letter)) - area(intersect(moved, taken)) * 6 - Math.hypot(x - cx, y - cy) * 0.6;
        if (score > best.score) best = { score, dx: x - cx, dy: y - cy };
      }
    }
    taken = union([...taken, ...offset(transform(card.outline, 1, 0, best.dx, best.dy), 2)]);
    for (const object of card.objects) moves.set(object.id, [best.dx, best.dy]);
  }
  return {
    ...design,
    objects: design.objects.map((object) => {
      const move = moves.get(object.id);
      return move ? { ...object, x: Math.round(object.x + move[0]), y: Math.round(object.y + move[1]) } : object;
    }),
  };
}

const birthCard = (icon: string, text: string, x: number, y: number): DesignObject[] => [
  iconAt(icon, x - 15.5, y, icon === "ruler" ? 4.4 : 8.4),
  textAt(NUMBER_FONT, text, x + 5.5, y, 6),
];

export const birthLetter: StudioModel = {
  ...LETTER,
  label: "Letra com dados do nascimento",
  summary: "A inicial, o nome e quatro cartões de encaixe: data, hora, peso e altura.",
  defaults: { ...LETTER_DEFAULTS, cardDepth: 4, reliefHeight: 0.8, ...threeColors, ...PATTERN_DEFAULTS },
  groups: [
    patternGroup([patternHeightField]),
    { label: "Letra e nome", open: true, fields: [depthField, ...nameFields, baseCutField] },
    { label: "Cartões", open: true, fields: [field("cardDepth", "Espessura do cartão", [2.4, 8, 0.2]), field("reliefHeight", "Altura do relevo", [0.4, 2, 0.2])] },
    {
      label: "Cores",
      open: true,
      fields: [...colorFields(["Cor da letra", "O corpo."], ["Cor do nome e dos cartões", "As peças da frente."]), { kind: "color", key: "colorC", label: "Cor dos dados", hint: "Ícones e números dos cartões." }],
    },
  ],
  defaultDesign: (font, text) => {
    const design = bigLetter.defaultDesign(font, text);
    return {
      ...design,
      objects: [
        ...design.objects,
        ...birthCard("calendar", "12/05/26", -28, 45),
        ...birthCard("clock", "10h42", 28, 45),
        ...birthCard("babyscale", "3,2 kg", -28, 24),
        ...birthCard("ruler", "49 cm", 28, 24),
      ],
    };
  },
  layouts: [{ label: "Arrumar cartões na letra", apply: settleCards }],
  rename: (design, name) => {
    let seen = 0;
    return {
      ...design,
      objects: design.objects.map((object) => {
        if (object.kind !== "text") return object;
        seen += 1;
        return seen === 1 ? { ...object, text: [...name][0].toUpperCase() } : seen === 2 ? { ...object, text: object.text === object.text.toLowerCase() ? name.toLowerCase() : name } : object;
      }),
    };
  },
  opening: { colorA: "#8E6FD0", colorC: "#5B3FA6", colorP: "#B7A0E8" },
  printNotes: ["Cada texto depois do nome vira um cartão, com o ícone mais perto dele. Troque a letra e clique em Arrumar cartões na letra.", "Nome e cartões saem à parte e encaixam em rebaixos.", NO_SUPPORT],
  build(design, params) {
    const cards = birthCards(design);
    const inCards = new Set(cards.flatMap((card) => card.objects.map((object) => object.id)));
    const parts = letterParts({ ...design, objects: design.objects.filter((object) => !inCards.has(object.id)) }, params);
    if (!parts) return empty();
    const { letter, name, line } = parts;
    const depth = num(params, "depth");
    const cardDepth = num(params, "cardDepth");
    const relief = num(params, "reliefHeight");
    const plates = cards.flatMap((card) => card.outline);
    const pocket = offset(unite(name, plates), num(params, "clearance"));
    const print = patternRegion(offset(letter, -0.8), params, [...name, ...plates]);
    const slabs: Slab[] = [
      { part: "Letra", color: "a", region: letter, z0: 0, z1: depth - POCKET },
      { part: "Letra", color: "a", region: subtract(letter, pocket), z0: depth - POCKET, z1: depth },
      { part: "Estampa", color: "p", region: print, z0: depth, z1: depth + num(params, "patternHeight") },
    ];
    const cardObjects = cards.map((card, i): BuiltObject => {
      const marks = intersect(card.objects.flatMap(objectOutline), offset(card.outline, -0.6));
      const plate = subtract(card.outline, offset(name, num(params, "clearance")));
      return {
        name: card.text.kind === "text" ? card.text.text.replace(/[/\\]/g, "-") : `Cartão ${i + 1}`,
        slabs: clean([{ part: "Cartão", color: "b", region: plate, z0: 0, z1: cardDepth }, { part: "Dados", color: "c", region: subtract(marks, offset(name, 0.6)), z0: cardDepth, z1: cardDepth + relief }]),
        shiftZ: depth - POCKET,
      };
    });
    const loose = cards.filter((card) => area(intersect(card.outline, letter)) < area(card.outline) * 0.25).length;
    const crossed = cards.some((card, i) => cards.slice(i + 1).some((other) => area(intersect(card.outline, other.outline)) > 0.5));
    return {
      objects: [{ name: "Letra", slabs: clean(slabs) }, ...nameObject(parts, params, depth - POCKET), ...cardObjects],
      warnings: [
        ...letterWarnings(parts),
        ...(loose ? [`${plural(loose, "cartão quase não encosta", "cartões quase não encostam")} na letra. No editor, clique em Arrumar cartões na letra.`] : []),
        ...(crossed ? ["Há cartões um em cima do outro. Afaste-os no editor."] : []),
      ],
      flat: [
        ...letterFlat(parts, [{ part: "Estampa", color: "p", region: print, z0: 1, z1: 1.5 }]),
        { part: "Cartão", color: "b", region: plates, z0: 1.5, z1: 2.4 },
        { part: "Dados", color: "c", region: cards.flatMap((card) => card.objects.flatMap(objectOutline)), z0: 2.4, z1: 2.8 },
      ],
      ground: line,
    };
  },
};

// ---- Letreiro de duas palavras ----

export const overlapSign: StudioModel = {
  label: "Letreiro de duas palavras",
  summary: "Uma palavra grande em pé e outra encaixada na frente, cada uma na sua cor.",
  formats: null,
  usesBorder: true,
  styled: true,
  defaults: { depth: 18, faceDepth: 3, frontDepth: 8, clearance: 0.2, baseCut: 0, ...threeColors, ...PATTERN_DEFAULTS },
  groups: [
    patternGroup([patternHeightField]),
    {
      label: "Palavra de trás",
      open: true,
      fields: [field("depth", "Espessura total", [10, 40, 1], "Com 15 mm ou mais fica em pé sozinha."), field("faceDepth", "Altura da segunda cor", [0.6, 8, 0.2]), baseCutField],
    },
    { label: "Palavra da frente", open: true, fields: [field("frontDepth", "Espessura", [3, 20, 0.5]), field("clearance", "Folga do encaixe", [0.05, 0.6, 0.05])] },
    {
      label: "Cores",
      open: true,
      fields: [...colorFields(["Cor do contorno", "O corpo da palavra de trás."], ["Cor da palavra grande", "A face dela."]), { kind: "color", key: "colorC", label: "Cor da palavra da frente", hint: "A peça que encaixa." }],
    },
  ],
  defaultDesign: (font, text) => ({
    format: { kind: "square", size: 150 },
    objects: [textAt(font, text, 0, 16, fitText(text, 180, 78)), textAt(font, "com amor", 14, -17, 36)],
    border: { enabled: true, width: 3 },
  }),
  opening: { colorA: "#FFF1E6", colorB: "#EC6A8E", colorC: "#6B1838", pattern: "none" },
  printNotes: ["O segundo texto do editor é a palavra da frente. Ela sai à parte e encaixa num rebaixo.", "Se a base ficar pontuda, aumente o corte da base até assentar reta.", NO_SUPPORT],
  bottom: (design) => {
    const bounds = boundsOf(designRegion(design));
    return bounds ? bounds.minY - design.border.width : null;
  },
  build(design, params) {
    const second = design.objects.filter(isText)[1];
    const back = { ...design, objects: design.objects.filter((object) => object !== second) };
    const margin = design.border.enabled ? design.border.width : 1.2;
    const word = designRegion(back);
    const bounds = boundsOf(word);
    if (!bounds) return empty();
    const whole = second ? offset(objectOutline(second), 0.5) : [];
    const line = Math.min(bounds.minY, boundsOf(whole)?.minY ?? Infinity) - margin + num(params, "baseCut");
    const front = cutBelow(whole, line);
    // O corpo contorna as duas palavras e desce até a mesa: é ele que para em pé.
    const contour = cutBelow(fillHoles(offset([...word, ...whole], margin)), line);
    const face = cutBelow(word, line);
    const depth = num(params, "depth");
    const seat = depth - num(params, "faceDepth");
    const pocket = offset(front, num(params, "clearance"));
    const print = patternRegion(offset(face, -0.8), params, front);
    const slabs: Slab[] = [
      { part: "Contorno", color: "a", region: contour, z0: 0, z1: seat - POCKET },
      { part: "Contorno", color: "a", region: subtract(contour, pocket), z0: seat - POCKET, z1: seat },
      ...paint("Palavra", subtract(face, pocket), seat, depth, back),
      { part: "Estampa", color: "p", region: print, z0: depth, z1: depth + num(params, "patternHeight") },
    ];
    const objects: BuiltObject[] = [{ name: "Palavra de trás", slabs: clean(slabs) }];
    if (front.length) objects.push({ name: "Palavra da frente", slabs: clean([{ part: "Palavra da frente", color: "c", region: front, z0: 0, z1: num(params, "faceDepth") + POCKET + num(params, "frontDepth") }]), shiftZ: seat - POCKET });
    const loose = front.filter((part) => area(intersect([part], contour)) < 1).length;
    return {
      objects,
      warnings: [
        ...(second ? [] : ["Só há uma palavra. Acrescente outro texto no editor: ele vira a palavra da frente."]),
        ...(contour.length > 1 ? [`A palavra de trás sai em ${contour.length} pedaços. Aumente a borda do desenho ou aproxime as letras.`] : []),
        ...(loose ? [`${plural(loose, "pedaço da palavra da frente não encosta", "pedaços da palavra da frente não encostam")} na de trás. Mova-a no editor.`] : []),
        ...(second?.kind === "text" && front.length > second.text.trim().split(/\s+/).length ? [`A palavra da frente sai em ${front.length} pedaços. Letra cursiva emendada sai numa peça só.`] : []),
        ...balanceWarnings(contour, line),
      ],
      flat: [
        { part: "Contorno", color: "a", region: contour, z0: 0, z1: 1 },
        ...paint("Palavra", face, 1, 2, back),
        { part: "Estampa", color: "p", region: print, z0: 2, z1: 2.5 },
        { part: "Palavra da frente", color: "c", region: front, z0: 3, z1: 4 },
      ],
      ground: line,
    };
  },
};

// ---- Placa de linhas ----

export const lineArtPlaque: StudioModel = {
  label: "Desenho de linhas em pé",
  summary: "Um desenho só de traços, com os pedaços soltos ligados sozinhos, em pé numa base com o nome.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.3,
  defaults: { depth: 4, lineWidth: 2.4, outlines: true, thicken: 0, baseDepth: 42, baseHeight: 12, reliefHeight: 1, ...threeColors },
  groups: [
    {
      label: "Traço",
      open: true,
      fields: [
        field("depth", "Espessura", [2, 10, 0.5]),
        field("lineWidth", "Largura da linha", [1.2, 6, 0.2], "Vale para ícones, formas e para as pontes."),
        { kind: "toggle", key: "outlines", label: "Ícones e formas só no contorno", hint: "Imagem e SVG entram como estão: use um desenho de linhas." },
        field("thicken", "Engrossar imagem e SVG", [0, 3, 0.1]),
      ],
    },
    { label: "Base", open: true, fields: [field("baseDepth", "Profundidade", [30, 70, 1]), field("baseHeight", "Altura", [8, 25, 1]), field("reliefHeight", "Altura do nome", [0.4, 2, 0.2])] },
    {
      label: "Cores",
      open: true,
      fields: [...colorFields(["Cor da base", "O pé."], ["Cor do nome", "Em cima da base."]), { kind: "color", key: "colorC", label: "Cor do desenho", hint: "As linhas." }],
    },
  ],
  defaultDesign: (font, text) => ({
    format: { kind: "square", size: 130 },
    objects: [{ id: newId(), kind: "svg", name: "Rosa", polys: roseLines(), x: 0, y: 14, rotation: 0, size: 66 }, textAt(font, text, 0, -78, fitText(text, 96, 15))],
    border: { enabled: false, width: 1.6 },
  }),
  opening: { colorC: "#1D1D21" },
  printNotes: ["Pedaço solto do desenho ganha uma ponte até a parte mais próxima. Se não gostar de onde ela caiu, mova o pedaço no editor.", "Os textos vão para cima da base; todo o resto é o desenho em pé.", NO_SUPPORT],
  build(design, params) {
    const texts = design.objects.filter(isText);
    const art = { ...design, objects: design.objects.filter((object) => !isText(object)) };
    const width = num(params, "lineWidth");
    const outlined: DesignObject[] = on(params, "outlines") ? art.objects.filter((object) => object.kind === "icon" || object.kind === "shape") : [];
    const solid = art.objects.filter((object) => !outlined.includes(object));
    const lines = union([
      ...offset(designRegion({ ...design, objects: solid }), num(params, "thicken")),
      ...(outlined.length ? lineArt({ ...design, objects: outlined }, designRegion({ ...design, objects: outlined }), width) : []),
    ]);
    const bounds = boundsOf(lines);
    if (!bounds) return { objects: [], warnings: ["Falta o desenho. Abra o editor e coloque uma imagem, um SVG ou um ícone."], ground: 0 };
    const [cx, wide] = [(bounds.minX + bounds.maxX) / 2, bounds.maxX - bounds.minX];
    const height = num(params, "baseHeight");
    const tenon = height - 4;
    const words = designRegion({ ...design, objects: texts });
    const wordBounds = boundsOf(words);
    // O que desce até o pé: a parte de baixo do desenho, com uma régua que a segura inteira.
    const low = intersect(lines, [rect(bounds.minX, bounds.minY, bounds.maxX, bounds.minY + Math.max(6, width * 2))]);
    const lowBounds = boundsOf(low)!;
    const middle = (lowBounds.minX + lowBounds.maxX) / 2;
    const footHalf = Math.max((lowBounds.maxX - lowBounds.minX) / 2 + 2, Math.min(24, wide * 0.3));
    const foot = rect(middle - footHalf, bounds.minY - tenon, middle + footHalf, bounds.minY + width * 0.6);
    const drawing = unite(lines, [foot]);
    const links = bridges(drawing, width);
    const whole = unite(drawing, links);
    const depth = num(params, "depth");
    const half = Math.max(footHalf + 10, (wordBounds ? (wordBounds.maxX - wordBounds.minX) / 2 : 0) + 7, wide * 0.36);
    const deep = num(params, "baseDepth");
    const slotY = deep * 0.2;
    const plate = offset([rect(cx - half + 6, -deep / 2 + 6, cx + half - 6, deep / 2 - 6)], 6);
    const slot = rect(middle - footHalf - 0.3, slotY - depth / 2 - 0.15, middle + footHalf + 0.3, slotY + depth / 2 + 0.15);
    const room = [rect(cx - half + 3, -deep / 2 + 3, cx + half - 3, slotY - depth / 2 - 2)];
    // O nome é desenhado embaixo da figura; aqui vai para o meio do espaço da frente.
    const lift = wordBounds ? (room[0].outer[0][1] + room[0].outer[2][1]) / 2 - (wordBounds.minY + wordBounds.maxY) / 2 : 0;
    const name = intersect(transform(words, 1, 0, 0, lift), room);
    const ground = bounds.minY - tenon - 4;
    const base: BuiltObject = {
      name: "Base",
      slabs: clean([
        { part: "Base", color: "a", region: plate, z0: 0, z1: 4 },
        { part: "Base", color: "a", region: subtract(plate, [slot]), z0: 4, z1: height },
        { part: "Nome", color: "b", region: name, z0: height, z1: height + num(params, "reliefHeight") },
      ]),
      lay: { y: ground, z: depth / 2 + slotY },
    };
    const colored = designColors(art).length > 0;
    return {
      objects: [{ name: "Desenho", slabs: clean(colored ? [{ part: "Desenho", color: "c", region: whole, z0: 0, z1: depth - 0.6 }, { part: "Desenho", color: "c", region: subtract(whole, lines), z0: depth - 0.6, z1: depth }, ...paint("Desenho", lines, depth - 0.6, depth, art)] : [{ part: "Desenho", color: "c", region: whole, z0: 0, z1: depth }]) }, base],
      warnings: area(subtract(transform(words, 1, 0, 0, lift), name)) > 0.5 ? ["O nome é mais alto que o espaço da frente da base e foi cortado. Diminua o texto ou aumente a base."] : [],
      notes: links.length ? [`${plural(links.length, "ponte foi criada", "pontes foram criadas")} para o desenho ficar numa peça só.`] : [],
      flat: [
        { part: "Desenho", color: "c", region: unite(lines, links), z0: 0, z1: 1 },
        { part: "Base", color: "a", region: wordBounds ? offset([rect(cx - half + 3, wordBounds.minY - 1, cx + half - 3, wordBounds.maxY + 1)], 3) : [foot], z0: 0, z1: 1 },
        { part: "Nome", color: "b", region: words, z0: 1, z1: 2 },
      ],
      ground,
    };
  },
};

// ---- Marcador com o nome para fora ----

export const sideBookmark: StudioModel = {
  label: "Marcador com nome para fora do livro",
  summary: "Cartão estampado que fica entre as páginas, com o nome recortado aparecendo na beira.",
  formats: ["rectangle", "ticket", "square"],
  usesBorder: false,
  styled: true,
  defaults: { plateDepth: 1, nameDepth: 2.4, edge: 5, ...COLORS, ...PATTERN_DEFAULTS, patternHeight: 0.4 },
  groups: [
    {
      label: "Marcador",
      open: true,
      fields: [field("plateDepth", "Espessura do cartão", [0.6, 2, 0.1], "A parte que fica no livro."), field("nameDepth", "Espessura do nome", [1.2, 5, 0.2]), field("edge", "Largura da lombada", [3, 12, 0.5], "A faixa que segura as letras.")],
    },
    patternGroup([patternHeightField]),
    { label: "Cores", open: true, fields: colorFields(["Cor do marcador", "O cartão."], ["Cor do nome", "As letras e o filete."]) },
  ],
  defaultDesign: (font, text) => {
    const size = fitText(text, 112, 27);
    return { format: { kind: "rectangle", size: 116 }, objects: [textAt(font, text, 0, -34.8 - size * 0.36, size)], border: { enabled: false, width: 1.6 } };
  },
  printNotes: ["O primeiro texto fica para fora: deixe-o encostado na beira de baixo do cartão. Outros desenhos vão sobre o cartão.", "Peça fina: solte da mesa só depois de esfriar.", NO_SUPPORT],
  build(design, params) {
    const outline = formatOutline(design);
    const bounds = boundsOf(outline)!;
    const nameObject = design.objects.find(isText);
    const edge = num(params, "edge");
    const depth = num(params, "plateDepth");
    const top = num(params, "nameDepth");
    const spine = intersect(outline, [rect(bounds.minX, bounds.minY, bounds.maxX, bounds.minY + edge)]);
    const drawnName = nameObject ? objectOutline(nameObject) : [];
    // Pingo do i e acento ficam presos por pontes à letra mais próxima ou à lombada.
    const outside = offset(drawnName, 0.5);
    const held = unite(outside, spine);
    const name = subtract(unite(outside, bridges(held, 2)), spine);
    const others = { ...design, objects: design.objects.filter((object) => object !== nameObject) };
    const inner = offset(subtract(outline, spine), -0.8);
    const relief = intersect(designRegion(others), inner);
    const frame = subtract(offset(outline, -2), offset(outline, -3));
    const face = subtract(offset(outline, -3), [rect(bounds.minX, bounds.minY - 1, bounds.maxX, bounds.minY + edge + 1.6)]);
    const print = patternRegion(face, params, relief);
    const nameOverSpine = intersect(outside, spine);
    const slabs: Slab[] = [
      { part: "Marcador", color: "a", region: outline, z0: 0, z1: depth },
      { part: "Marcador", color: "a", region: subtract(spine, nameOverSpine), z0: depth, z1: Math.max(depth + 0.4, top - 0.6) },
      { part: "Nome", color: "b", region: name, z0: 0, z1: top },
      { part: "Nome", color: "b", region: nameOverSpine, z0: depth, z1: top },
      { part: "Filete", color: "b", region: subtract(frame, spine), z0: depth, z1: depth + 0.4 },
      { part: "Estampa", color: "p", region: print, z0: depth, z1: depth + num(params, "patternHeight") },
      ...paint("Desenho", relief, depth, depth + 0.6, others),
    ];
    const loose = drawnName.length > 0 && area(intersect(outside, spine)) < 2;
    return {
      objects: [{ name: "Marcador", slabs: clean(slabs) }],
      warnings: [...(drawnName.length ? [] : ["Falta o texto que fica para fora do livro."]), ...(loose ? ["O nome não encosta na beira do cartão. Suba-o no editor até as letras entrarem na faixa de baixo."] : [])],
      ground: boundsOf(unite(outline, name))!.minY,
    };
  },
};

// ---- Ejetor arredondado ----

export const domeEjector: StudioModel = {
  label: "Ejetor de doce arredondado",
  summary: "Tubo no formato do doce e um êmbolo côncavo: o doce sai abaulado em cima, com o desenho marcado.",
  formats: ["circle", "heart", "scallop", "square", "hexagon", "star"],
  usesBorder: false,
  elevation: 0.75,
  defaults: { tubeHeight: 42, wall: 1.6, clearance: 0.4, cup: 9, reliefHeight: 1.6, ...COLORS },
  groups: [
    { label: "Tubo", open: true, fields: [field("tubeHeight", "Altura do tubo", [25, 70, 1]), field("wall", "Espessura da parede", [1.2, 3, 0.2])] },
    {
      label: "Êmbolo",
      open: true,
      fields: [field("cup", "Altura da cúpula", [3, 18, 0.5], "Quanto o doce fica abaulado."), field("clearance", "Folga no tubo", [0.2, 1, 0.05], "De cada lado. Preso, aumente."), field("reliefHeight", "Altura da marca", [0.6, 4, 0.2])],
    },
    { label: "Cores", open: true, fields: colorFields(["Cor do ejetor", "Tubo, êmbolo e cabo."], ["Cor da marca", "O desenho."]) },
  ],
  defaultDesign: () => ({ format: { kind: "circle", size: 38 }, objects: [iconAt("heart", 0, 0, 13)], border: { enabled: false, width: 1.6 } }),
  printNotes: [
    "A largura do formato, no editor, é a medida de dentro do tubo: o tamanho do doce.",
    "O desenho marca o alto da cúpula: mantenha-o no miolo, até uns 40% da largura.",
    "São três peças: tubo, êmbolo e cabo. O cabo encaixa atrás do êmbolo.",
    FOOD_NOTE,
  ],
  build(design, params) {
    const cavity = mirror(formatOutline(design));
    const bounds = boundsOf(cavity)!;
    const wall = num(params, "wall");
    const tubeHeight = num(params, "tubeHeight");
    const head = offset(cavity, -num(params, "clearance"));
    const rim = offset(head, -0.8);
    const cup = num(params, "cup");
    const floor = SOCKET + 2;
    const steps = 14;
    const flatFloor = 0.5;
    const at = (i: number) => {
      const angle = (i / steps) * (Math.PI / 2);
      return { scale: flatFloor + (1 - flatFloor) * Math.sin(angle), z: floor + cup * (1 - Math.cos(angle)) };
    };
    const bowl = Array.from({ length: steps }, (_, i): Slab => {
      const [from, to] = [at(i), at(i + 1)];
      return { part: "Êmbolo", color: "a", region: subtract(head, transform(rim, from.scale, 0, 0, 0)), z0: from.z, z1: to.z, taper: 1, taperHoles: to.scale / from.scale };
    });
    const drawn = designRegion(design);
    const marks = designColors(design).length > 1 ? lineArt(design, drawn, 0.8) : drawn;
    const center = transform(rim, flatFloor * 0.96, 0, 0, 0);
    const relief = intersect(mirror(marks), center);
    const lift = tubeHeight * 0.55;
    const radius = Math.max(5.5, Math.min(8, (bounds.maxX - bounds.minX) * 0.25));
    return {
      objects: [
        { name: "Tubo", slabs: clean([{ part: "Tubo", color: "a", region: subtract(offset(cavity, wall), cavity), z0: 0, z1: tubeHeight }]) },
        { name: "Êmbolo", slabs: clean([...socketPlate("Êmbolo", head, floor), ...bowl, { part: "Marca", color: "b", region: relief, z0: floor, z1: floor + num(params, "reliefHeight") }]), shiftZ: lift },
        handle(radius, tubeHeight + 15, lift),
      ],
      warnings: [...(relief.length ? [] : ["Não há desenho no êmbolo: o doce sai liso."]), ...(area(subtract(mirror(marks), center)) > 0.5 ? ["O desenho passa do alto da cúpula e foi cortado. Diminua-o ou leve-o para o centro."] : [])],
      flat: [
        { part: "Êmbolo", color: "a", region: mirror(cavity), z0: 0, z1: 1 },
        { part: "Marca", color: "b", region: unite(mirror(relief), stroke(mirror(center), 0.4)), z0: 1, z1: 2 },
      ],
      ground: bounds.minY - wall,
    };
  },
};

