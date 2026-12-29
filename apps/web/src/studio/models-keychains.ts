/**
 * Chaveiros e peças pequenas: inicial com nome por cima, bichinhos, espelho, botton, pingente,
 * corrente da família, carretel, ímã, estojo e clipe de papel.
 */
import { designRegion, formatOutline } from "./design";
import { animalDetails, area, boundsOf, intersect, isAnimal, offset, rect, strokeLines, subtract, transform, union, unite, type Poly } from "./geometry";
import {
  circle,
  clean,
  colorFields,
  COLORS,
  EMPTY,
  field,
  fillHoles,
  fitText,
  iconAt,
  inlaidFace,
  NO_SUPPORT,
  num,
  on,
  paint,
  PATTERN_DEFAULTS,
  patternGroup,
  patternHeightField,
  patternRegion,
  plural,
  ringTab,
  samplePhoto,
  textAt,
  textDesign,
  topTab,
  type BuiltObject,
  type Slab,
  type StudioModel,
} from "./model-kit";

const RING_NOTE = "A argola não vem no arquivo: é de metal, comprada à parte.";
const holeField = field("holeDiameter", "Diâmetro do furo", [2.5, 8, 0.5]);
const threeColors = { colorA: "#7B3FE4", colorB: "#F4F4F2", colorC: "#1D1D21" };
const LETTER_FONT = { name: "Alfa Slab One", url: "/fonts/personalizados/AlfaSlabOne-Regular.ttf" };

const loosePieces = (region: Poly[], what: string) =>
  region.length > 1 ? [`${what} sai em ${region.length} pedaços. Aproxime as partes ou aumente a borda do desenho.`] : [];

// ---- Inicial com o nome por cima ----

export const overlayKeychain: StudioModel = {
  label: "Chaveiro com nome sobreposto",
  summary: "Uma inicial ou palavra grossa com o nome cursivo passando por cima, em três cores.",
  formats: null,
  usesBorder: true,
  keepsFirstFont: true,
  defaults: { plateDepth: 2.4, midDepth: 0.8, topDepth: 1, holeDiameter: 4, ...threeColors },
  groups: [
    {
      label: "Chaveiro",
      open: true,
      fields: [
        field("plateDepth", "Espessura da letra", [1.6, 5, 0.2]),
        field("midDepth", "Altura do contorno do nome", [0.4, 3, 0.2]),
        field("topDepth", "Altura do nome", [0.4, 3, 0.2]),
        holeField,
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        { kind: "color", key: "colorA", label: "Cor da letra", hint: "A peça de trás." },
        { kind: "color", key: "colorC", label: "Cor do contorno", hint: "Em volta do nome." },
        { kind: "color", key: "colorB", label: "Cor do nome", hint: "A camada de cima." },
      ],
    },
  ],
  defaultDesign: (font, text) => ({
    format: { kind: "square", size: 60 },
    objects: [
      textAt(LETTER_FONT, [...text.trim()][0]?.toUpperCase() ?? "M", 0, 0, 46),
      textAt(font, text, 0, -7, fitText(text, 64, 23)),
    ],
    border: { enabled: true, width: 1.4 },
  }),
  rename: (design, name) => {
    let seen = 0;
    return {
      ...design,
      objects: design.objects.map((object) => {
        if (object.kind !== "text") return object;
        seen += 1;
        // Primeiro texto: a inicial. Palavra inteira atrás (MÃE, PAI) fica como está.
        if (seen === 1) return [...object.text].length === 1 ? { ...object, text: [...name][0]?.toUpperCase() ?? object.text } : object;
        return seen === 2 ? { ...object, text: name } : object;
      }),
    };
  },
  printNotes: ["O primeiro texto é o de trás; os outros vão por cima. Serve letra só ou palavra curta, como MÃE.", RING_NOTE, NO_SUPPORT],
  build(design, params) {
    const [back, ...front] = design.objects;
    if (!back) return { objects: [], warnings: [EMPTY], ground: 0 };
    const letter = designRegion({ ...design, objects: [back] });
    const name = designRegion({ ...design, objects: front });
    if (!letter.length) return { objects: [], warnings: [EMPTY], ground: 0 };
    const contour = fillHoles(offset(name, design.border.enabled ? design.border.width : 1));
    const body = unite(letter, contour);
    const { tab, hole } = topTab(body, num(params, "holeDiameter"));
    const plate = subtract(unite(body, tab), hole);
    const z1 = num(params, "plateDepth");
    const z2 = z1 + num(params, "midDepth");
    const slabs: Slab[] = [
      { part: "Letra", color: "a", region: plate, z0: 0, z1 },
      { part: "Contorno", color: "c", region: subtract(contour, hole), z0: z1, z1: z2 },
      ...paint("Nome", subtract(name, hole), z2, z2 + num(params, "topDepth"), { ...design, objects: front }),
    ];
    return { objects: [{ name: "Chaveiro", slabs: clean(slabs) }], warnings: loosePieces(plate, "O chaveiro"), ground: boundsOf(plate)!.minY };
  },
};

// ---- Nome em três camadas ----

export const color3Keychain: StudioModel = {
  label: "Chaveiro de nome em três cores",
  summary: "Nome com dois contornos em degraus, cada camada numa cor, e argola na ponta.",
  formats: null,
  usesBorder: true,
  defaults: { backDepth: 2, midDepth: 0.8, topDepth: 1, backWidth: 1.8, holeDiameter: 4, ...threeColors },
  groups: [
    {
      label: "Camadas",
      open: true,
      fields: [
        field("backDepth", "Espessura do fundo", [1.2, 5, 0.2]),
        field("midDepth", "Espessura do contorno", [0.4, 3, 0.2]),
        field("topDepth", "Altura das letras", [0.4, 3, 0.2]),
        field("backWidth", "Quanto o fundo passa do contorno", [0.8, 5, 0.2]),
        holeField,
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        { kind: "color", key: "colorB", label: "Cor das letras", hint: "A camada de cima." },
        { kind: "color", key: "colorA", label: "Cor do contorno", hint: "A camada do meio." },
        { kind: "color", key: "colorC", label: "Cor do fundo", hint: "A camada de baixo e a argola." },
      ],
    },
  ],
  defaultDesign: (font, text) => {
    const size = fitText(text, 56, 18);
    return {
      format: { kind: "square", size: 70 },
      objects: [textAt(font, text, 0, 0, size), iconAt("heart", 13, size * 0.42 + 1, 8, -12), iconAt("heart", 20.5, size * 0.28 + 1, 5.5, 14)],
      border: { enabled: true, width: 1.6 },
    };
  },
  printNotes: ["Para uma turma inteira, use “Vários nomes de uma vez”.", RING_NOTE, NO_SUPPORT],
  build(design, params) {
    const drawn = designRegion(design);
    if (!drawn.length) return { objects: [], warnings: [EMPTY], ground: 0 };
    const middle = offset(drawn, design.border.enabled ? design.border.width : 1.2);
    const back = fillHoles(offset(middle, num(params, "backWidth")));
    const diameter = num(params, "holeDiameter");
    const { tab, hole } = ringTab(back, diameter, true, diameter / 2 + 0.6);
    const plate = subtract(unite(back, tab), hole);
    const z1 = num(params, "backDepth");
    const z2 = z1 + num(params, "midDepth");
    const slabs: Slab[] = [
      { part: "Fundo", color: "c", region: plate, z0: 0, z1 },
      { part: "Contorno", color: "a", region: subtract(middle, tab), z0: z1, z1: z2 },
      ...paint("Letras", subtract(drawn, tab), z2, z2 + num(params, "topDepth"), design),
    ];
    return { objects: [{ name: "Chaveiro", slabs: clean(slabs) }], warnings: loosePieces(plate, "O chaveiro"), ground: boundsOf(plate)!.minY };
  },
};

// ---- Bichinho com nome ----

export const animalKeychain: StudioModel = {
  label: "Chaveiro de bichinho com nome",
  summary: "Coelho, urso ou gato com o nome atravessado na frente.",
  formats: ["bunny", "bear", "cat"],
  usesBorder: true,
  defaults: { plateDepth: 2.4, reliefHeight: 0.8, face: true, holeDiameter: 4, ...threeColors, colorP: "#F4AFC2" },
  groups: [
    {
      label: "Chaveiro",
      open: true,
      fields: [
        field("plateDepth", "Espessura do corpo", [1.6, 5, 0.2]),
        field("reliefHeight", "Altura do nome", [0.4, 2, 0.2]),
        { kind: "toggle", key: "face", label: "Olhos, focinho e orelhas" },
        holeField,
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        ...colorFields(["Cor do bichinho", "O corpo."], ["Cor do nome", "As letras."]),
        { kind: "color", key: "colorC", label: "Cor do rosto e do contorno", hint: "Olhos, focinho e a volta do nome." },
        { kind: "color", key: "colorP", label: "Cor das orelhas", hint: "O miolo.", when: (params) => on(params, "face") },
      ],
    },
  ],
  defaultDesign: (font, text) => ({
    format: { kind: "bunny", size: 42 },
    objects: [textAt(font, text, 0, -17, fitText(text, 62, 19))],
    border: { enabled: true, width: 1.4 },
  }),
  printNotes: ["O nome pode passar para os lados: o contorno segura a sobra.", RING_NOTE, NO_SUPPORT],
  build(design, params) {
    const outline = formatOutline(design);
    const drawn = designRegion(design);
    const contour = fillHoles(offset(drawn, design.border.enabled ? design.border.width : 1));
    const body = unite(outline, contour);
    const { tab, hole } = topTab(body, num(params, "holeDiameter"));
    const plate = subtract(unite(body, tab), hole);
    const z1 = num(params, "plateDepth");
    const z2 = z1 + 0.6;
    const slabs: Slab[] = [
      { part: "Corpo", color: "a", region: plate, z0: 0, z1 },
      { part: "Contorno", color: "c", region: contour, z0: z1, z1: z2 },
      ...paint("Nome", drawn, z2, z2 + num(params, "reliefHeight"), design),
    ];
    if (on(params, "face") && isAnimal(design.format.kind)) {
      const details = animalDetails(design.format.kind);
      const place = (polys: Poly[]) => subtract(transform(polys, design.format.size, 0, 0, 0), offset(contour, 0.6));
      slabs.push({ part: "Orelhas", color: "p", region: subtract(place(details.inner), offset(hole, 1)), z0: z1, z1: z2 });
      slabs.push({ part: "Rosto", color: "c", region: place(details.face), z0: z1, z1: z2 });
    }
    return { objects: [{ name: "Chaveiro", slabs: clean(slabs) }], warnings: loosePieces(plate, "O chaveiro"), ground: boundsOf(plate)!.minY };
  },
};

// ---- Espelho ----

export const mirrorKeychain: StudioModel = {
  label: "Chaveiro com espelho",
  summary: "Rebaixo para um espelhinho redondo, com a frase em arco em volta.",
  formats: ["circle", "scallop", "heart"],
  usesBorder: false,
  defaults: { mirror: 38, mirrorDepth: 1.8, floor: 1.2, clearance: 0.3, reliefHeight: 0.8, holeDiameter: 4, ...COLORS },
  groups: [
    {
      label: "Espelho",
      open: true,
      fields: [
        field("mirror", "Diâmetro do espelho", [20, 70, 0.5], "Meça o seu antes de imprimir."),
        field("mirrorDepth", "Espessura do espelho", [0.8, 4, 0.1]),
        field("clearance", "Folga em volta", [0.1, 0.8, 0.05]),
      ],
    },
    { label: "Chaveiro", fields: [field("floor", "Fundo atrás do espelho", [0.8, 3, 0.2]), field("reliefHeight", "Altura do relevo", [0.4, 2, 0.2]), holeField] },
    { label: "Cores", open: true, fields: colorFields(["Cor do chaveiro", "O corpo."], ["Cor da frase", "O desenho."]) },
  ],
  defaultDesign: (font, text) => {
    const radius = 25.5;
    return {
      format: { kind: "circle", size: 66 },
      objects: [
        textAt(font, text, 0, radius, fitText(text, 124, 8.2), { arc: radius }),
        iconAt("heart", -13, -22.5, 7.5, -30),
        iconAt("heart", 0, -26, 8.5),
        iconAt("heart", 13, -22.5, 7.5, 30),
      ],
      border: { enabled: false, width: 1.6 },
    };
  },
  printNotes: ["O espelho é comprado à parte e colado no rebaixo.", "Mudou o tamanho da peça? Ajuste também o arco do texto no editor.", RING_NOTE, NO_SUPPORT],
  build(design, params) {
    const outline = formatOutline(design);
    const diameter = num(params, "holeDiameter");
    const { tab, hole } = ringTab(outline, diameter, false, diameter / 2 + 0.8);
    const plate = subtract(unite(outline, tab), hole);
    const pocket = circle(num(params, "mirror") + num(params, "clearance") * 2);
    const floor = num(params, "floor");
    const top = floor + num(params, "mirrorDepth");
    const face = subtract(outline, offset(pocket, 0.6));
    const drawn = subtract(intersect(designRegion(design), face), tab);
    const slabs: Slab[] = [
      { part: "Chaveiro", color: "a", region: plate, z0: 0, z1: floor },
      { part: "Chaveiro", color: "a", region: subtract(plate, pocket), z0: floor, z1: top },
      ...paint("Frase", drawn, top, top + num(params, "reliefHeight"), design),
    ];
    const tight = area(subtract(pocket, offset(outline, -1.6))) > 0.5;
    return {
      objects: [{ name: "Chaveiro", slabs: clean(slabs) }],
      ghosts: [{ name: "Espelho", slabs: [{ part: "Espelho", color: "#DCE7EF", region: circle(num(params, "mirror")), z0: floor, z1: top - 0.1 }] }],
      warnings: tight ? ["O espelho não cabe com parede em volta. Aumente o formato no editor."] : [],
      ground: boundsOf(plate)!.minY,
    };
  },
};

// ---- Moldura para botton ----

/** Moldura com o vão do botton no centro. Serve de chaveiro e de enfeite, conforme o formato. */
const buttonFrame = (label: string, summary: string, formats: StudioModel["formats"], design: StudioModel["defaultDesign"]): StudioModel => ({
  label,
  summary,
  formats,
  usesBorder: false,
  defaults: { button: 44, buttonDepth: 4, clearance: 0.2, reliefHeight: 0.8, holeDiameter: 4, ...COLORS },
  groups: [
    {
      label: "Botton",
      open: true,
      fields: [
        field("button", "Diâmetro do botton", [25, 80, 0.5], "Meça o seu. Os comuns têm 25, 32, 44, 50 e 58 mm."),
        field("buttonDepth", "Fundura do encaixe", [2, 8, 0.2]),
        field("clearance", "Folga em volta", [0, 0.8, 0.05], "Apertado, aumente. Frouxo, diminua ou cole."),
      ],
    },
    { label: "Moldura", fields: [field("reliefHeight", "Altura do relevo", [0.4, 2, 0.2]), holeField] },
    { label: "Cores", open: true, fields: colorFields(["Cor da moldura", "O corpo."], ["Cor do relevo", "O filete e o desenho."]) },
  ],
  defaultDesign: design,
  printNotes: ["O botton entra pela frente e apoia numa borda atrás. Teste a folga em uma peça antes de fazer a remessa.", RING_NOTE, NO_SUPPORT],
  build(current, params) {
    const button = num(params, "button");
    const pocket = circle(button + num(params, "clearance") * 2);
    // O anel em volta do botton garante parede mesmo onde o formato é estreito.
    const outline = unite(formatOutline(current), circle(button + 7));
    const { tab, hole } = topTab(outline, num(params, "holeDiameter"));
    const plate = subtract(unite(outline, tab), hole);
    const back = 1.2;
    const top = back + num(params, "buttonDepth");
    const face = subtract(outline, unite(offset(pocket, 0.4), offset(hole, 1)));
    const slabs: Slab[] = [
      { part: "Moldura", color: "a", region: subtract(plate, circle(button - 5)), z0: 0, z1: back },
      { part: "Moldura", color: "a", region: subtract(plate, pocket), z0: back, z1: top },
      ...paint("Relevo", intersect(designRegion(current), face), top, top + num(params, "reliefHeight"), current),
    ];
    const picture = samplePhoto(circle(button), top + 0.4);
    const body: BuiltObject = { name: "Botton", slabs: [{ part: "Botton", color: "#E9E9EC", region: circle(button), z0: back, z1: top + 0.4 }] };
    return { objects: [{ name: "Moldura", slabs: clean(slabs) }], ghosts: [body, picture], warnings: [], ground: boundsOf(plate)!.minY };
  },
});

export const buttonKeychain = buttonFrame(
  "Chaveiro para botton",
  "Moldura em volta do seu botton, com argola.",
  ["scallop", "heart", "circle", "star", "hexagon", "cloud", "square"],
  () => ({ format: { kind: "scallop", size: 72 }, objects: [], border: { enabled: false, width: 1.6 } }),
);

export const xmasButton = buttonFrame(
  "Enfeite de Natal para botton",
  "Casinha, estrela, boneco de gengibre ou bola com o seu botton no centro.",
  ["house", "gingerbread", "star", "heart", "scallop", "bauble", "bell", "tree"],
  () => ({
    format: { kind: "house", size: 82 },
    objects: [iconAt("heart", 0, 31, 9), iconAt("candy", -33, -27, 9), iconAt("candy", 33, -27, 9)],
    border: { enabled: false, width: 1.6 },
  }),
);

// ---- Pingente ----

export const charm: StudioModel = {
  label: "Pingente",
  summary: "O próprio desenho vira o pingente, com contorno e furo. Para pulseira, zíper ou chaveiro.",
  formats: null,
  usesBorder: true,
  defaults: { baseDepth: 1.6, reliefHeight: 0.8, holeDiameter: 2.5, ...COLORS },
  groups: [
    {
      label: "Pingente",
      open: true,
      fields: [field("baseDepth", "Espessura da base", [0.8, 4, 0.2]), field("reliefHeight", "Altura do desenho", [0.4, 3, 0.2]), field("holeDiameter", "Diâmetro do furo", [1.5, 6, 0.5])],
    },
    { label: "Cores", open: true, fields: colorFields(["Cor da base", "O contorno."], ["Cor do desenho", "O relevo."]) },
  ],
  defaultDesign: () => ({ format: { kind: "square", size: 40 }, objects: [iconAt("rocket", 0, 0, 21)], border: { enabled: true, width: 1.6 } }),
  printNotes: ["Troque o ícone por um SVG ou uma imagem sua no editor.", "Imprima vários de uma vez: peça pequena sozinha não dá tempo de esfriar entre camadas.", NO_SUPPORT],
  build(design, params) {
    const drawn = designRegion(design);
    if (!drawn.length) return { objects: [], warnings: [EMPTY], ground: 0 };
    const base = offset(drawn, design.border.enabled ? design.border.width : 0.8);
    const { tab, hole } = topTab(base, num(params, "holeDiameter"));
    const plate = subtract(unite(base, tab), hole);
    const depth = num(params, "baseDepth");
    const slabs: Slab[] = [
      { part: "Base", color: "a", region: plate, z0: 0, z1: depth },
      ...paint("Desenho", subtract(drawn, offset(hole, 0.8)), depth, depth + num(params, "reliefHeight"), design),
    ];
    return { objects: [{ name: "Pingente", slabs: clean(slabs) }], warnings: loosePieces(plate, "O pingente"), ground: boundsOf(plate)!.minY };
  },
};

// ---- Pingente da família ----

export const familyPendant: StudioModel = {
  label: "Pingente da família",
  summary: "Uma plaquinha por nome, ligadas por elos impressos. Cada texto do editor vira uma peça.",
  formats: ["heart", "cloud", "circle", "scallop", "hexagon", "bone", "pill"],
  usesBorder: false,
  styled: true,
  defaults: { depth: 2.4, reliefHeight: 0.8, holeDiameter: 3.5, ...COLORS, ...PATTERN_DEFAULTS },
  groups: [
    { label: "Plaquinhas", open: true, fields: [field("depth", "Espessura", [1.6, 5, 0.2]), field("reliefHeight", "Altura do relevo", [0.4, 2, 0.2]), field("holeDiameter", "Diâmetro dos furos", [2.5, 6, 0.5])] },
    patternGroup([patternHeightField]),
    { label: "Cores", open: true, fields: colorFields(["Cor das plaquinhas", "Peças e elos."], ["Cor dos nomes", "O relevo."]) },
  ],
  defaultDesign: (font, text) => ({
    format: { kind: "heart", size: 42 },
    objects: [textAt(font, text, 0, 68, fitText(text, 40, 11)), textAt(font, "Ana", 0, 20, 12), textAt(font, "Leo", 0, -22, 12), textAt(font, "Bia", 0, -64, 12)],
    border: { enabled: false, width: 1.6 },
  }),
  rename: (design) => design,
  printNotes: ["Duplique um texto no editor para acrescentar um nome, e mantenha uns 40 mm entre eles.", "Abra o elo pela fenda, passe pelos dois furos e feche. Em PLA o elo pode quebrar: prefira PETG.", NO_SUPPORT],
  build(design, params) {
    const texts = design.objects.filter((object) => object.kind === "text").sort((a, b) => b.y - a.y);
    if (!texts.length) return { objects: [], warnings: ["Ponha pelo menos um texto: cada um vira uma plaquinha."], ground: 0 };
    const depth = num(params, "depth");
    const diameter = num(params, "holeDiameter");
    const objects: BuiltObject[] = [];
    const links: BuiltObject[] = [];
    let low: number | null = null;
    texts.forEach((text, index) => {
      const kind = index === 0 ? ("house" as const) : design.format.kind;
      const outline = transform(formatOutline({ ...design, format: { kind, size: design.format.size } }), 1, 0, text.x, text.y);
      const edge = boundsOf(intersect(outline, [rect(text.x - 0.5, -500, text.x + 0.5, 500)]))!;
      const inset = diameter / 2 + 2;
      const top = edge.maxY - inset;
      const bottom = edge.minY + inset;
      const holes = [...circle(diameter, text.x, top), ...(index < texts.length - 1 ? circle(diameter, text.x, bottom) : [])];
      const plate = subtract(outline, holes);
      const others = design.objects.filter((object) => object.kind !== "text");
      const drawn = subtract(intersect(designRegion({ ...design, objects: [text, ...others] }), offset(outline, -0.6)), offset(holes, 0.8));
      objects.push({
        name: text.kind === "text" ? text.text : "Plaquinha",
        slabs: clean([
          { part: "Plaquinha", color: "a", region: plate, z0: 0, z1: depth },
          { part: "Estampa", color: "p", region: patternRegion(offset(plate, -0.8), params, drawn), z0: depth, z1: depth + num(params, "patternHeight") },
          ...paint("Nome", drawn, depth, depth + num(params, "reliefHeight"), design),
        ]),
      });
      if (low !== null) {
        const [from, to] = [Math.max(low, top) + 1, Math.min(low, top) - 1];
        const ring = subtract(strokeLines([[[0, from], [0, to]]], diameter + 1.6), strokeLines([[[0, from], [0, to]]], diameter - 1.4));
        const middle = (from + to) / 2;
        links.push({
          name: "Elo",
          slabs: clean([{ part: "Elo", color: "a", region: subtract(ring, [rect(0, middle - 0.3, 20, middle + 0.3)]), z0: 0, z1: 1.6 }]),
          turn: 90,
          shiftZ: depth / 2,
        });
      }
      low = bottom;
    });
    const all = [...objects, ...links];
    return {
      objects: all,
      warnings: objects.length < 2 ? ["Só há um nome. Duplique o texto no editor para acrescentar plaquinhas."] : [],
      flat: objects.flatMap((object) => object.slabs),
      ground: Math.min(...objects.map((object) => boundsOf(object.slabs[0].region)!.minY)),
    };
  },
};

// ---- Flor com nome ----

export const roseName: StudioModel = {
  label: "Flor com nome",
  summary: "Lembrancinha: uma tulipa e o nome presos na mesma haste.",
  formats: null,
  usesBorder: true,
  styled: true,
  defaults: { depth: 2, reliefHeight: 1, stem: true, ...COLORS },
  groups: [
    {
      label: "Peça",
      open: true,
      fields: [
        field("depth", "Espessura do contorno", [1.2, 5, 0.2]),
        field("reliefHeight", "Altura do desenho", [0.4, 3, 0.2]),
        { kind: "toggle", key: "stem", label: "Haste embaixo", hint: "Um traço que atravessa a peça e segura letras soltas." },
      ],
    },
    { label: "Cores", open: true, fields: colorFields(["Cor do contorno", "A peça de trás."], ["Cor da flor e do nome", "O relevo."]) },
  ],
  defaultDesign: (font, text) => {
    const size = fitText(text, 74, 20);
    return { format: { kind: "square", size: 110 }, objects: [textAt(font, text, 20, 2, size), iconAt("tulip", -33, -3, 24, 90)], border: { enabled: true, width: 1.2 } };
  },
  printNotes: ["Troque a tulipa por qualquer ícone. Boa para mesa de convidados: use “Vários nomes de uma vez”.", NO_SUPPORT],
  build(design, params) {
    let drawn = designRegion(design);
    const bounds = boundsOf(drawn);
    if (!bounds) return { objects: [], warnings: [EMPTY], ground: 0 };
    if (on(params, "stem")) {
      // Corre na linha de base do nome: é nela que toda letra encosta.
      const name = boundsOf(designRegion({ ...design, objects: design.objects.filter((object) => object.kind === "text") })) ?? bounds;
      const y = name.minY + (name.maxY - name.minY) * 0.1;
      const width = bounds.maxX - bounds.minX;
      const line = Array.from({ length: 25 }, (_, i) => {
        const t = i / 24;
        return [bounds.minX + width * (0.2 + 0.86 * t), y - Math.sin(t * Math.PI) * 0.8] as [number, number];
      });
      drawn = unite(drawn, strokeLines([line], 1.6));
    }
    const base = fillHoles(offset(drawn, design.border.enabled ? design.border.width : 0.6));
    const depth = num(params, "depth");
    const slabs: Slab[] = [{ part: "Contorno", color: "a", region: base, z0: 0, z1: depth }, ...paint("Desenho", drawn, depth, depth + num(params, "reliefHeight"), design)];
    return { objects: [{ name: "Lembrancinha", slabs: clean(slabs) }], warnings: loosePieces(base, "A peça"), ground: boundsOf(base)!.minY };
  },
};

// ---- Carretel ----

export const spoolKeychain: StudioModel = {
  label: "Chaveiro de carretel",
  summary: "Um carretel de filamento em miniatura, com o desenho embutido na tampa.",
  formats: ["circle"],
  usesBorder: false,
  styled: true,
  elevation: 0.3,
  azimuth: 0.75,
  defaults: { flange: 2, winding: 10, clearance: 0.15, holeDiameter: 5, ...threeColors, ...PATTERN_DEFAULTS },
  groups: [
    {
      label: "Carretel",
      open: true,
      fields: [field("flange", "Espessura das tampas", [1.2, 4, 0.2]), field("winding", "Largura do filamento", [5, 24, 1]), field("holeDiameter", "Furo do meio", [3, 8, 0.5], "É por ele que passa a argola."), field("clearance", "Folga do encaixe", [0.05, 0.5, 0.05])],
    },
    patternGroup(),
    {
      label: "Cores",
      open: true,
      fields: [
        ...colorFields(["Cor das tampas", "O carretel."], ["Cor do desenho", "Embutido na tampa."]),
        { kind: "color", key: "colorC", label: "Cor do filamento", hint: "O miolo enrolado." },
      ],
    },
  ],
  defaultDesign: (font, text) => ({
    format: { kind: "circle", size: 42 },
    objects: [textAt(font, text, 0, 13, fitText(text, 34, 6.5), { arc: 13 }), iconAt("star", 0, -13.5, 7), iconAt("star", -9, -10, 5), iconAt("star", 9, -10, 5)],
    border: { enabled: false, width: 1.6 },
  }),
  opening: { colorC: "#FF7A45" },
  printNotes: ["As duas partes encaixam pelo miolo. Uma gota de cola fecha de vez.", RING_NOTE, NO_SUPPORT],
  build(design, params) {
    const outline = formatOutline(design);
    const radius = design.format.size / 2;
    const hole = circle(num(params, "holeDiameter"));
    const flange = num(params, "flange");
    const winding = num(params, "winding");
    const face = subtract(outline, hole);
    const drawn = subtract(intersect(designRegion(design), offset(outline, -1)), offset(hole, 1));
    const print = patternRegion(offset(face, -1), params, drawn);
    const peg = num(params, "holeDiameter") + 5;
    const socket = circle(peg + num(params, "clearance") * 2);
    // As voltas do filamento: anéis alternando um pouco o diâmetro a cada meio milímetro.
    const turns: Slab[] = Array.from({ length: Math.round(winding / 0.5) }, (_, i) => ({
      part: "Filamento",
      color: "c",
      region: subtract(circle(radius * 1.56 + (i % 2 ? 0.9 : 0)), socket),
      z0: flange + i * 0.5,
      z1: flange + (i + 1) * 0.5,
    }));
    const lid = [...inlaidFace("Tampa", face, drawn, flange, design, print), { part: "Tampa", color: "a" as const, region: subtract(circle(peg), hole), z0: flange, z1: flange + winding - 0.6 }];
    return {
      objects: [
        { name: "Tampa", slabs: clean(lid), faceDown: true, shiftZ: flange },
        { name: "Carretel", slabs: clean([...inlaidFace("Carretel", face, drawn, flange, design, print), ...turns]), shiftZ: -winding - flange },
      ],
      warnings: [],
      flat: [{ part: "Tampa", color: "a", region: face, z0: 0, z1: 1 }, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.5 }, ...paint("Desenho", drawn, 1, 2, design)],
      ground: -radius,
    };
  },
};

// ---- Ímã ----

export const magnet: StudioModel = {
  label: "Ímã de geladeira",
  summary: "Plaquinha com o desenho em relevo e o encaixe do ímã atrás.",
  formats: ["cloud", "scallop", "heart", "ticket", "circle", "pill", "star", "house"],
  usesBorder: false,
  defaults: { plateDepth: 4, reliefHeight: 1, magnetDiameter: 10, magnetDepth: 2, clearance: 0.15, twoMagnets: true, ...COLORS },
  groups: [
    { label: "Plaquinha", open: true, fields: [field("plateDepth", "Espessura", [2.4, 8, 0.2]), field("reliefHeight", "Altura do relevo", [0.4, 2, 0.2])] },
    {
      label: "Ímã",
      open: true,
      fields: [
        field("magnetDiameter", "Diâmetro do ímã", [4, 20, 0.5]),
        field("magnetDepth", "Altura do ímã", [1, 5, 0.1]),
        field("clearance", "Folga em volta", [0, 0.5, 0.05]),
        { kind: "toggle", key: "twoMagnets", label: "Dois ímãs", hint: "Desligado, um só no centro." },
      ],
    },
    { label: "Cores", open: true, fields: colorFields(["Cor da plaquinha", "O corpo."], ["Cor do relevo", "O desenho."]) },
  ],
  defaultDesign: textDesign("cloud", 70, 19, -3, 0),
  printNotes: ["Cole o ímã no rebaixo e confira o lado antes de a cola secar.", "Ímã solto é perigoso se engolido: não venda como brinquedo.", NO_SUPPORT],
  build(design, params) {
    const outline = formatOutline(design);
    const bounds = boundsOf(outline)!;
    const depth = num(params, "plateDepth");
    const pocketDepth = Math.min(num(params, "magnetDepth") + 0.2, depth - 0.8);
    const diameter = num(params, "magnetDiameter") + num(params, "clearance") * 2;
    const spread = (bounds.maxX - bounds.minX) * 0.24;
    const pockets = (on(params, "twoMagnets") ? [-spread, spread] : [0]).flatMap((x) => circle(diameter, x, (bounds.minY + bounds.maxY) / 2 - 2));
    const slabs: Slab[] = [
      { part: "Plaquinha", color: "a", region: subtract(outline, pockets), z0: 0, z1: pocketDepth },
      { part: "Plaquinha", color: "a", region: outline, z0: pocketDepth, z1: depth },
      ...paint("Relevo", intersect(designRegion(design), outline), depth, depth + num(params, "reliefHeight"), design),
    ];
    return {
      objects: [{ name: "Ímã", slabs: clean(slabs) }],
      warnings: area(subtract(pockets, offset(outline, -1.2))) > 0.5 ? ["O encaixe do ímã sai da peça. Aumente o formato ou use um ímã menor."] : [],
      ground: bounds.minY,
    };
  },
};

// ---- Estojo ----

export const tubeCase: StudioModel = {
  label: "Estojo com tampa",
  summary: "Tubo com tampa de encaixe e o nome em relevo na vertical. Para batom, pincel, agulha ou remédio.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.3,
  defaults: { inner: 24, height: 72, wall: 2.6, capHeight: 20, clearance: 0.2, reliefHeight: 0.8, ...COLORS, ...PATTERN_DEFAULTS },
  groups: [
    {
      label: "Medidas",
      open: true,
      fields: [
        field("inner", "Diâmetro por dentro", [10, 60, 0.5], "Meça o que vai guardar e some 1 mm."),
        field("height", "Altura por dentro", [30, 160, 1], "Já com a tampa."),
        field("capHeight", "Altura da tampa", [10, 50, 1]),
      ],
    },
    { label: "Encaixe e parede", fields: [field("wall", "Espessura da parede", [2.2, 4, 0.2]), field("clearance", "Folga da tampa", [0.05, 0.6, 0.05]), field("reliefHeight", "Altura do relevo", [0.4, 1.6, 0.2])] },
    patternGroup([patternHeightField]),
    { label: "Cores", open: true, fields: colorFields(["Cor do estojo", "Tubo e tampa."], ["Cor do nome", "O relevo."]) },
  ],
  defaultDesign: (font, text) => ({ format: { kind: "square", size: 50 }, objects: [textAt(font, text, 0, 0, fitText(text, 44, 16), { rotation: 90 })], border: { enabled: false, width: 1.6 } }),
  printNotes: ["No editor a parede aparece aberta; o centro é a frente.", "Tampa de encaixe, sem rosca. Frouxa ou apertada, mude a folga.", NO_SUPPORT],
  build(design, params) {
    const inner = num(params, "inner") / 2;
    const radius = inner + num(params, "wall");
    const lip = radius - num(params, "wall") / 2;
    const floor = 2;
    const cap = num(params, "capHeight");
    const body = Math.max(18, floor + num(params, "height") - cap);
    const lipHeight = Math.min(9, cap - 4);
    const around = Math.PI * radius;
    const wall = [rect(-around + 0.8, -body / 2 + 1.5, around - 0.8, body / 2 - 1.5)];
    const drawn = intersect(designRegion(design), wall);
    const print = patternRegion(wall, params, drawn);
    const raise = (polys: Poly[], by: number) => transform(polys, 1, 0, 0, by);
    const capWall = [rect(-around + 0.8, 1.5, around - 0.8, cap - 0.5)];
    const capPrint = patternRegion(capWall, params);
    const moved = { ...design, objects: design.objects.map((object) => ({ ...object, y: object.y + body / 2 })) };
    const relief = paint("Nome", raise(drawn, body / 2), -0.2, num(params, "reliefHeight"), moved).map((slab): Slab => ({ ...slab, wrap: { radius } }));
    const height = num(params, "patternHeight");
    return {
      objects: [
        {
          name: "Tubo",
          slabs: clean([
            { part: "Tubo", color: "a", region: circle(radius * 2), z0: 0, z1: floor },
            { part: "Tubo", color: "a", region: subtract(circle(radius * 2), circle(inner * 2)), z0: floor, z1: body },
            { part: "Tubo", color: "a", region: subtract(circle(lip * 2), circle(inner * 2)), z0: body, z1: body + lipHeight },
            { part: "Estampa", color: "p", region: raise(print, body / 2), z0: -0.2, z1: height, wrap: { radius } },
            ...relief,
          ]),
          lay: { y: 0, z: 0 },
        },
        {
          name: "Tampa",
          slabs: clean([
            { part: "Tampa", color: "a", region: circle(radius * 2), z0: 0, z1: floor },
            { part: "Tampa", color: "a", region: subtract(circle(radius * 2), circle(inner * 2)), z0: floor, z1: cap - lipHeight - 0.4 },
            { part: "Tampa", color: "a", region: subtract(circle(radius * 2), circle((lip + num(params, "clearance")) * 2)), z0: Math.max(floor, cap - lipHeight - 0.4), z1: cap },
            { part: "Estampa", color: "p", region: capPrint, z0: -0.2, z1: height, wrap: { radius } },
          ]),
          lid: { y: body + cap },
        },
      ],
      warnings: area(subtract(designRegion(design), drawn)) > 0.5 ? ["Parte do desenho passa da parede e foi cortada."] : [],
      flat: [{ part: "Tubo", color: "a", region: [rect(-around, -body / 2, around, body / 2)], z0: 0, z1: 1 }, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.5 }, ...paint("Nome", drawn, 1, 2, design)],
      ground: 0,
    };
  },
};

// ---- Clipe de papel ----

export const paperClip: StudioModel = {
  label: "Clipe de papel",
  summary: "Clipe fino com o desenho na ponta. Serve também de marcador de página.",
  formats: null,
  usesBorder: true,
  defaults: { depth: 1.4, reliefHeight: 0.8, clipLength: 44, clipWidth: 13, ...COLORS },
  groups: [
    {
      label: "Clipe",
      open: true,
      fields: [field("depth", "Espessura", [0.8, 2.4, 0.2]), field("clipLength", "Comprimento", [25, 80, 1]), field("clipWidth", "Largura", [10, 24, 0.5]), field("reliefHeight", "Altura do desenho", [0.4, 2, 0.2])],
    },
    { label: "Cores", open: true, fields: colorFields(["Cor do clipe", "O clipe e o contorno."], ["Cor do desenho", "O relevo."]) },
  ],
  defaultDesign: (font, text) => ({
    format: { kind: "square", size: 50 },
    objects: [textAt(font, text, 0, 22, fitText(text, 36, 13)), iconAt("star", 0, 32, 13)],
    border: { enabled: true, width: 1.6 },
  }),
  printNotes: ["PETG aguenta mais dobras que PLA.", NO_SUPPORT],
  build(design, params) {
    const drawn = designRegion(design);
    const bounds = boundsOf(drawn);
    if (!bounds) return { objects: [], warnings: [EMPTY], ground: 0 };
    const badge = fillHoles(offset(drawn, design.border.enabled ? design.border.width : 1));
    const half = num(params, "clipWidth") / 2;
    const top = bounds.minY + 3;
    const low = top - num(params, "clipLength");
    const outer = strokeLines([[[0, top], [0, low + half]]], half * 2);
    const loop = subtract(outer, strokeLines([[[0, top], [0, low + half]]], half * 2 - 4));
    // A lingueta do meio desce do desenho e é o que aperta a folha.
    const tongue = strokeLines([[[0, top + 1], [0, low + half + 6]]], Math.max(3, half * 2 - 9));
    const body = union([...badge, ...loop, ...tongue]);
    const depth = num(params, "depth");
    const slabs: Slab[] = [{ part: "Clipe", color: "a", region: body, z0: 0, z1: depth }, ...paint("Desenho", drawn, depth, depth + num(params, "reliefHeight"), design)];
    return { objects: [{ name: "Clipe", slabs: clean(slabs) }], warnings: body.length > 1 ? [`${plural(body.length - 1, "pedaço não está preso", "pedaços não estão presos")} ao clipe. Aproxime ou aumente a borda.`] : [], ground: low };
  },
};
