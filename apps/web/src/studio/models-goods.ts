/**
 * Modelos de objeto pronto: potes, porta-canetas, bandeja, caixa que dobra, luminária,
 * quebra-cabeça, abridor, chaveiros de nome e de NFC, letreiro de três camadas e rolo.
 */
import { designColors, designRegion, formatOutline, newId, type Design } from "./design";
import { area, boundsOf, intersect, offset, rect, shape, strokeLines, subtract, transform, union, unite, type Bounds, type Point, type Poly } from "./geometry";
import {
  clean,
  colorFields,
  COLORS,
  fillHoles,
  fitText,
  inlaidFace,
  lineArt,
  mirror,
  num,
  on,
  paint,
  PATTERN_DEFAULTS,
  patternGroup,
  patternHeightField,
  patternRegion,
  ringTab,
  textDesign,
  type Slab,
  type StudioModel,
} from "./model-kit";

const EMPTY = "O desenho está vazio. Abra o editor e coloque um texto, uma forma ou uma imagem.";
const NO_SUPPORT = "Não precisa de suporte.";
const disc = (diameter: number): Poly[] => transform(shape("circle"), diameter, 0, 0, 0);

// ---- Letreiro de três camadas ----

export const layeredSign: StudioModel = {
  label: "Letreiro de três camadas",
  summary: "Fundo, contorno e letras em degraus, cada um numa cor.",
  formats: null,
  usesBorder: true,
  defaults: { backDepth: 4, midDepth: 2, topDepth: 2, backWidth: 3.5, colorA: "#7B3FE4", colorB: "#F4F4F2", colorC: "#1D1D21" },
  groups: [
    {
      label: "Camadas",
      open: true,
      fields: [
        { kind: "mm", key: "backDepth", label: "Espessura do fundo", range: [1.2, 20, 0.4] },
        { kind: "mm", key: "midDepth", label: "Espessura do contorno", range: [0.6, 8, 0.2] },
        { kind: "mm", key: "topDepth", label: "Espessura das letras", range: [0.6, 8, 0.2] },
        { kind: "mm", key: "backWidth", label: "Quanto o fundo passa do contorno", range: [1, 12, 0.5] },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        { kind: "color", key: "colorB", label: "Cor das letras", hint: "A camada de cima." },
        { kind: "color", key: "colorA", label: "Cor do contorno", hint: "A camada do meio. A largura é a da borda do desenho." },
        { kind: "color", key: "colorC", label: "Cor do fundo", hint: "A camada de baixo, sem furos." },
      ],
    },
  ],
  defaultDesign: textDesign("square", 165, 58, 0, 2.6),
  printNotes: ["Cada troca de cor acontece numa altura só: dá para fazer com pausa de troca de filamento.", NO_SUPPORT],
  build(design, params) {
    const drawn = designRegion(design);
    if (!drawn.length) return { objects: [], warnings: [EMPTY], ground: 0 };
    const middle = offset(drawn, design.border.enabled ? design.border.width : 1.6);
    const back = fillHoles(offset(middle, num(params, "backWidth")));
    const z1 = num(params, "backDepth");
    const z2 = z1 + num(params, "midDepth");
    const slabs: Slab[] = [
      { part: "Fundo", color: "c", region: back, z0: 0, z1 },
      { part: "Contorno", color: "a", region: middle, z0: z1, z1: z2 },
      ...paint("Letras", drawn, z2, z2 + num(params, "topDepth"), design),
    ];
    const warnings = back.length > 1 ? [`O letreiro sai em ${back.length} peças. Aproxime as partes ou aumente o fundo.`] : [];
    return { objects: [{ name: "Letreiro", slabs: clean(slabs) }], warnings, ground: boundsOf(back)!.minY };
  },
};

// ---- Chaveiro de nome ----

export const nameKeychain: StudioModel = {
  label: "Chaveiro de nome",
  summary: "O próprio nome vira o chaveiro, com contorno em outra cor e argola na ponta.",
  formats: null,
  usesBorder: true,
  defaults: { plateDepth: 2.4, reliefHeight: 1, holeDiameter: 4, ...COLORS },
  groups: [
    {
      label: "Chaveiro",
      open: true,
      fields: [
        { kind: "mm", key: "plateDepth", label: "Espessura do contorno", range: [1.2, 5, 0.2] },
        { kind: "mm", key: "reliefHeight", label: "Altura das letras", range: [0.4, 3, 0.2] },
        { kind: "mm", key: "holeDiameter", label: "Diâmetro do furo", range: [2.5, 8, 0.5] },
      ],
    },
    { label: "Cores", open: true, fields: colorFields(["Cor do contorno", "O corpo do chaveiro."], ["Cor das letras", "O nome."]) },
  ],
  defaultDesign: textDesign("square", 70, 20, 0, 2.4),
  printNotes: ["Para uma turma inteira, use “Vários nomes de uma vez”.", "A argola de metal é comprada à parte.", NO_SUPPORT],
  build(design, params) {
    const drawn = designRegion(design);
    if (!drawn.length) return { objects: [], warnings: [EMPTY], ground: 0 };
    const body = offset(drawn, design.border.enabled ? design.border.width : 1.6);
    // Aba quase toda para fora: encosta no contorno sem chegar na primeira letra.
    const { tab, hole } = ringTab(body, num(params, "holeDiameter"), true, num(params, "holeDiameter") / 2 + 0.6);
    const plate = subtract(unite(body, tab), hole);
    const depth = num(params, "plateDepth");
    const slabs: Slab[] = [
      { part: "Contorno", color: "a", region: plate, z0: 0, z1: depth },
      ...paint("Letras", subtract(drawn, tab), depth, depth + num(params, "reliefHeight"), design),
    ];
    const warnings = plate.length > 1 ? [`O chaveiro sai em ${plate.length} pedaços. Aumente a borda do desenho ou troque a fonte.`] : [];
    return { objects: [{ name: "Chaveiro", slabs: clean(slabs) }], warnings, ground: boundsOf(plate)!.minY };
  },
};

// ---- Chaveiro com NFC ----

export const nfcKeychain: StudioModel = {
  label: "Chaveiro com NFC",
  summary: "Chaveiro com um vão fechado por dentro, onde vai a etiqueta NFC durante a impressão.",
  formats: ["scallop", "circle", "cloud", "square", "heart", "hexagon", "rectangle"],
  usesBorder: false,
  defaults: { tagDiameter: 25, tagDepth: 0.6, coverDepth: 1, reliefHeight: 0.8, holeDiameter: 4, ...COLORS },
  groups: [
    {
      label: "Etiqueta NFC",
      open: true,
      fields: [
        { kind: "mm", key: "tagDiameter", label: "Diâmetro da etiqueta", hint: "Meça a sua. A comum tem 25 mm. O vão sai 0,5 mm maior.", range: [10, 40, 0.5] },
        { kind: "mm", key: "tagDepth", label: "Altura do vão", range: [0.4, 2, 0.1] },
        { kind: "mm", key: "coverDepth", label: "Parede acima e abaixo", hint: "Mais fina lê melhor.", range: [0.6, 2, 0.2] },
      ],
    },
    {
      label: "Chaveiro",
      fields: [
        { kind: "mm", key: "reliefHeight", label: "Altura do relevo", range: [0.4, 2, 0.2] },
        { kind: "mm", key: "holeDiameter", label: "Diâmetro do furo", range: [2.5, 8, 0.5] },
      ],
    },
    { label: "Cores", open: true, fields: colorFields(["Cor do chaveiro", "O corpo."], ["Cor do relevo", "O desenho."]) },
  ],
  defaultDesign: textDesign("scallop", 44, 15, 0, 0),
  printNotes: ["A etiqueta tem que ficar abaixo da borda do vão, senão o bico bate nela.", "Não use filamento com metal ou carbono: atrapalha a leitura.", "Grave e teste a etiqueta antes de fechar a peça."],
  build(design, params) {
    const outline = formatOutline(design);
    const pocket = disc(num(params, "tagDiameter") + 0.5);
    const { tab, hole } = ringTab(outline, num(params, "holeDiameter"), false);
    const plate = subtract(unite(outline, tab), hole);
    const cover = num(params, "coverDepth");
    const roof = cover + num(params, "tagDepth");
    const top = roof + cover;
    const relief = subtract(intersect(designRegion(design), outline), tab);
    const slabs: Slab[] = [
      { part: "Chaveiro", color: "a", region: plate, z0: 0, z1: cover },
      { part: "Chaveiro", color: "a", region: subtract(plate, pocket), z0: cover, z1: roof },
      { part: "Chaveiro", color: "a", region: plate, z0: roof, z1: top },
      ...paint("Relevo", relief, top, top + num(params, "reliefHeight"), design),
    ];
    const outside = area(subtract(pocket, offset(plate, -1.2)));
    return {
      objects: [{ name: "Chaveiro", slabs: clean(slabs) }],
      warnings: outside > 0.5 ? ["A etiqueta não cabe com parede em volta. Aumente o formato no editor ou use uma etiqueta menor."] : [],
      notes: [`No fatiador, coloque uma pausa na altura de ${roof.toFixed(1).replace(".", ",")} mm: ponha a etiqueta no vão e continue.`],
      ground: boundsOf(plate)!.minY,
    };
  },
};

// ---- Pote com tampa ----

export const pot: StudioModel = {
  styled: true,
  label: "Pote com tampa",
  summary: "Pote no formato escolhido e tampa de encaixe com o desenho embutido, lisa.",
  formats: ["circle", "scallop", "heart", "oval", "cloud", "square", "hexagon", "rectangle"],
  usesBorder: false,
  elevation: 0.75,
  defaults: { height: 45, wall: 2, floor: 2, lidDepth: 2.4, clearance: 0.25, ...COLORS, ...PATTERN_DEFAULTS },
  groups: [
    {
      label: "Pote",
      open: true,
      fields: [
        { kind: "mm", key: "height", label: "Altura", range: [10, 150, 1] },
        { kind: "mm", key: "wall", label: "Espessura da parede", range: [1.2, 4, 0.2] },
        { kind: "mm", key: "floor", label: "Espessura do fundo", range: [1, 4, 0.2] },
      ],
    },
    {
      label: "Tampa",
      open: true,
      fields: [
        { kind: "mm", key: "lidDepth", label: "Espessura da tampa", range: [1.6, 5, 0.2] },
        { kind: "mm", key: "clearance", label: "Folga do encaixe", hint: "De cada lado. Apertada, aumente.", range: [0.1, 0.8, 0.05] },
      ],
    },
    patternGroup(),
    { label: "Cores", open: true, fields: colorFields(["Cor do pote", "Pote e tampa."], ["Cor do desenho", "Embutido na face da tampa."]) },
  ],
  defaultDesign: textDesign("scallop", 85, 28, 0, 0),
  printNotes: ["A tampa sai com a face contra a mesa: o desenho fica liso e no mesmo nível.", NO_SUPPORT],
  build(design, params) {
    const outline = formatOutline(design);
    const wall = num(params, "wall");
    const inner = offset(outline, -wall);
    const height = num(params, "height");
    const floor = num(params, "floor");
    const lidDepth = num(params, "lidDepth");
    const drawn = intersect(designRegion(design), offset(outline, -1));
    const print = patternRegion(offset(outline, -1), params, drawn);
    const lipOuter = mirror(offset(inner, -num(params, "clearance")));
    const lid: Slab[] = [
      ...inlaidFace("Tampa", outline, drawn, lidDepth, design, print),
      { part: "Tampa", color: "a", region: subtract(lipOuter, offset(lipOuter, -1.6)), z0: lidDepth, z1: lidDepth + 5 },
    ];
    return {
      objects: [
        {
          name: "Pote",
          slabs: clean([
            { part: "Pote", color: "a", region: outline, z0: 0, z1: floor },
            { part: "Pote", color: "a", region: subtract(outline, inner), z0: floor, z1: height },
          ]),
          lay: { y: 0, z: 0 },
        },
        { name: "Tampa", slabs: clean(lid), lid: { y: height + lidDepth } },
      ],
      warnings: inner.length ? [] : ["A parede é grossa demais para esse tamanho."],
      flat: [{ part: "Tampa", color: "a", region: outline, z0: 0, z1: 1 }, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.5 }, ...paint("Desenho", drawn, 1, 2, design)],
      ground: 0,
    };
  },
};

// ---- Bandeja ----

export const tray: StudioModel = {
  label: "Bandeja",
  summary: "Bandeja rasa no formato escolhido, com o desenho em relevo no fundo.",
  formats: ["oval", "scallop", "cloud", "rectangle", "pill", "circle", "heart", "square", "hexagon", "star"],
  usesBorder: false,
  elevation: 0.95,
  defaults: { height: 14, wall: 2.4, floor: 2, reliefHeight: 0.8, ...COLORS },
  groups: [
    {
      label: "Bandeja",
      open: true,
      fields: [
        { kind: "mm", key: "height", label: "Altura da borda", range: [5, 60, 1] },
        { kind: "mm", key: "wall", label: "Espessura da borda", range: [1.2, 6, 0.2] },
        { kind: "mm", key: "floor", label: "Espessura do fundo", range: [1.2, 5, 0.2] },
        { kind: "mm", key: "reliefHeight", label: "Altura do relevo", range: [0.4, 3, 0.2] },
      ],
    },
    { label: "Cores", open: true, fields: colorFields(["Cor da bandeja", "Fundo e borda."], ["Cor do relevo", "O desenho."]) },
  ],
  defaultDesign: textDesign("oval", 165, 48, 0, 0),
  printNotes: [NO_SUPPORT],
  build(design, params) {
    const outline = formatOutline(design);
    const inner = offset(outline, -num(params, "wall"));
    const floor = num(params, "floor");
    const slabs: Slab[] = [
      { part: "Bandeja", color: "a", region: outline, z0: 0, z1: floor },
      { part: "Bandeja", color: "a", region: subtract(outline, inner), z0: floor, z1: num(params, "height") },
      ...paint("Relevo", intersect(designRegion(design), offset(inner, -0.5)), floor, floor + num(params, "reliefHeight"), design),
    ];
    return { objects: [{ name: "Bandeja", slabs: clean(slabs), lay: { y: 0, z: 0 } }], warnings: [], ground: 0 };
  },
};

// ---- Peças redondas com o desenho enrolado ----

/** O relevo entra este tanto na parede do cilindro, para não haver fresta entre os dois. */
const WRAP_SINK = 0.2;

export const penHolder: StudioModel = {
  styled: true,
  label: "Porta-canetas",
  summary: "Cilindro com o desenho em relevo em volta. No editor a parede aparece aberta; o centro é a frente.",
  formats: null,
  usesBorder: false,
  elevation: 0.35,
  defaults: { diameter: 80, height: 100, wall: 2.4, floor: 3, reliefHeight: 1.2, ...COLORS, ...PATTERN_DEFAULTS },
  groups: [
    {
      label: "Porta-canetas",
      open: true,
      fields: [
        { kind: "mm", key: "diameter", label: "Diâmetro", range: [40, 140, 1] },
        { kind: "mm", key: "height", label: "Altura", range: [30, 170, 1] },
        { kind: "mm", key: "wall", label: "Espessura da parede", range: [1.6, 5, 0.2] },
        { kind: "mm", key: "floor", label: "Espessura do fundo", range: [1.6, 6, 0.2] },
        { kind: "mm", key: "reliefHeight", label: "Altura do relevo", hint: "Acima de 1,6 mm a parte de baixo das letras começa a cair.", range: [0.4, 2.4, 0.2] },
      ],
    },
    patternGroup([patternHeightField]),
    { label: "Cores", open: true, fields: colorFields(["Cor do corpo", "O cilindro."], ["Cor do relevo", "O desenho."]) },
  ],
  defaultDesign: textDesign("rectangle", 105, 40, 0, 0),
  printNotes: ["Imprime em pé. Relevo em outra cor troca de filamento em toda camada: demora e gasta mais.", NO_SUPPORT],
  build(design, params) {
    const radius = num(params, "diameter") / 2;
    const height = num(params, "height");
    const floor = num(params, "floor");
    const around = Math.PI * radius;
    const wallArea = [rect(-around, -height / 2, around, height / 2)];
    const drawn = intersect(designRegion(design), [rect(-around + 1, -height / 2 + 2, around - 1, height / 2 - 2)]);
    // A costura atrás fica sem estampa por 1 mm de cada lado: os motivos não emendam ali.
    const print = patternRegion([rect(-around + 1, -height / 2 + 2, around - 1, height / 2 - 2)], params, drawn);
    const body = disc(radius * 2);
    const relief = paint("Relevo", transform(drawn, 1, 0, 0, height / 2), -WRAP_SINK, num(params, "reliefHeight"), {
      ...design,
      objects: design.objects.map((object) => ({ ...object, y: object.y + height / 2 })),
    }).map((slab): Slab => ({ ...slab, wrap: { radius } }));
    return {
      objects: [
        {
          name: "Porta-canetas",
          slabs: clean([
            { part: "Corpo", color: "a", region: body, z0: 0, z1: floor },
            { part: "Corpo", color: "a", region: subtract(body, disc((radius - num(params, "wall")) * 2)), z0: floor, z1: height },
            {
              part: "Estampa",
              color: "p",
              region: transform(print, 1, 0, 0, height / 2),
              z0: -WRAP_SINK,
              z1: num(params, "patternHeight"),
              wrap: { radius },
            },
            ...relief,
          ]),
          lay: { y: 0, z: 0 },
        },
      ],
      warnings: area(subtract(designRegion(design), drawn)) > 0.5 ? ["Parte do desenho passa da parede e foi cortada."] : [],
      flat: [{ part: "Corpo", color: "a", region: wallArea, z0: 0, z1: 1 }, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.5 }, ...paint("Relevo", drawn, 1, 2, design)],
      ground: 0,
    };
  },
};

export const roller: StudioModel = {
  label: "Rolo de textura",
  summary: "Rolo com o desenho repetido em volta, para marcar massa ou argila.",
  formats: null,
  usesBorder: false,
  elevation: 0.35,
  defaults: { diameter: 45, length: 90, repeats: 3, reliefHeight: 1.6, axle: 10, ...COLORS },
  groups: [
    {
      label: "Rolo",
      open: true,
      fields: [
        { kind: "mm", key: "diameter", label: "Diâmetro", range: [25, 90, 1] },
        { kind: "mm", key: "length", label: "Comprimento", range: [30, 170, 1] },
        { kind: "mm", key: "axle", label: "Furo do eixo", hint: "Para uma haste ou cabo de madeira.", range: [4, 25, 0.5] },
      ],
    },
    {
      label: "Textura",
      open: true,
      fields: [
        { kind: "mm", key: "repeats", label: "Repetições em volta", range: [1, 12, 1], unit: "" },
        { kind: "mm", key: "reliefHeight", label: "Altura da textura", range: [0.6, 3, 0.2] },
      ],
    },
    { label: "Cores", fields: colorFields(["Cor do rolo", "O corpo."], ["Cor da textura", "O desenho."]) },
  ],
  defaultDesign: () => ({
    format: { kind: "square", size: 45 },
    objects: [
      { id: newId(), kind: "icon", icon: "flower", x: 0, y: 24, rotation: 0, size: 28 },
      { id: newId(), kind: "icon", icon: "heart", x: 0, y: -6, rotation: 0, size: 18 },
      { id: newId(), kind: "icon", icon: "star", x: 0, y: -32, rotation: 0, size: 18 },
    ],
    border: { enabled: false, width: 1.6 },
  }),
  printNotes: [
    "O desenho sai espelhado de propósito: na massa fica do lado certo.",
    "Imprime em pé. Se for usar com alimento, confira se o filamento é próprio e lave bem.",
  ],
  build(design, params) {
    const radius = num(params, "diameter") / 2;
    const length = num(params, "length");
    const repeats = Math.round(num(params, "repeats"));
    const cell = (Math.PI * 2 * radius) / repeats;
    const cellArea = [rect(-cell / 2, -length / 2, cell / 2, length / 2)];
    const whole = designRegion(design);
    const marks = designColors(design).length > 1 ? lineArt(design, whole, 1) : whole;
    const drawn = intersect(marks, [rect(-cell / 2 + 0.3, -length / 2, cell / 2 - 0.3, length / 2)]);
    const copies = Array.from({ length: repeats }, (_, i) => transform(mirror(drawn), 1, 0, (i - (repeats - 1) / 2) * cell, length / 2)).flat();
    return {
      objects: [
        {
          name: "Rolo",
          slabs: clean([
            { part: "Rolo", color: "a", region: subtract(disc(radius * 2), disc(num(params, "axle"))), z0: 0, z1: length },
            { part: "Textura", color: "b", region: copies, z0: -WRAP_SINK, z1: num(params, "reliefHeight"), wrap: { radius } },
          ]),
          lay: { y: 0, z: 0 },
        },
      ],
      warnings: area(subtract(marks, drawn)) > 0.5 ? ["O desenho é maior que uma repetição e foi cortado. Diminua o desenho ou as repetições."] : [],
      flat: [
        { part: "Rolo", color: "a", region: cellArea, z0: 0, z1: 1 },
        { part: "Textura", color: "b", region: drawn, z0: 1, z1: 2 },
      ],
      ground: 0,
    };
  },
};

// ---- Luminária ----

export const lamp: StudioModel = {
  label: "Luminária de LED",
  summary: "Caixa de luz: frente fina que deixa a luz passar, com o desenho escuro embutido, e fundo de encaixe.",
  formats: ["cloud", "rectangle", "pill", "circle", "scallop", "heart", "square", "hexagon"],
  usesBorder: false,
  defaults: { depth: 32, face: 1.2, wall: 2.4, cable: 8, clearance: 0.3, colorA: "#F4F4F2", colorB: "#7B3FE4" },
  groups: [
    {
      label: "Caixa",
      open: true,
      fields: [
        { kind: "mm", key: "depth", label: "Profundidade", hint: "Mais funda espalha melhor a luz.", range: [18, 70, 1] },
        { kind: "mm", key: "face", label: "Espessura da frente", hint: "Mais fina, mais luz. O desenho ocupa os primeiros 0,6 mm.", range: [0.8, 2.4, 0.2] },
        { kind: "mm", key: "wall", label: "Espessura da lateral", range: [2.4, 5, 0.2] },
        { kind: "mm", key: "cable", label: "Passagem do cabo", range: [3, 16, 0.5] },
        { kind: "mm", key: "clearance", label: "Folga do fundo", range: [0.1, 0.8, 0.05] },
      ],
    },
    { label: "Cores", open: true, fields: colorFields(["Cor da caixa", "Use branco ou translúcido: é por onde a luz sai."], ["Cor do desenho", "Fica contra a luz. Use uma cor fechada."]) },
  ],
  defaultDesign: textDesign("cloud", 170, 44, -4, 0),
  printNotes: [
    "Use só LED de baixa tensão (fita de 5 V ou 12 V). Lâmpada comum esquenta e deforma a peça.",
    "Frente e laterais saem juntas, com a frente na mesa. O fundo encaixa atrás.",
    NO_SUPPORT,
  ],
  build(design, params) {
    const outline = formatOutline(design);
    const bounds = boundsOf(outline)!;
    const depth = num(params, "depth");
    const face = num(params, "face");
    const cable = num(params, "cable");
    const drawn = intersect(designRegion(design), offset(outline, -num(params, "wall")));
    const back = 2.4;
    const cut = (region: Poly[]) => subtract(region, [rect(-cable / 2, bounds.minY - 1, cable / 2, bounds.minY + 25)]);
    const shell = mirror(subtract(outline, offset(outline, -num(params, "wall"))));
    // Nos últimos milímetros a parede afina e deixa um degrau onde o fundo apoia.
    const rim = mirror(subtract(outline, offset(outline, -1.2)));
    const box: Slab[] = [
      ...inlaidFace("Caixa", outline, drawn, face, design),
      { part: "Caixa", color: "a", region: shell, z0: face, z1: depth - back - cable },
      { part: "Caixa", color: "a", region: cut(shell), z0: depth - back - cable, z1: depth - back },
      { part: "Caixa", color: "a", region: rim, z0: depth - back, z1: depth },
    ];
    const cover = offset(outline, -1.2 - num(params, "clearance"));
    return {
      objects: [
        { name: "Luminária", slabs: clean(box), faceDown: true },
        { name: "Fundo", slabs: clean([{ part: "Fundo", color: "a", region: cover, z0: 0, z1: back - 0.2 }]), shiftZ: -depth },
      ],
      warnings: drawn.length ? [] : [EMPTY],
      flat: [{ part: "Caixa", color: "a", region: outline, z0: 0, z1: 1 }, ...paint("Desenho", drawn, 1, 2, design)],
      ground: bounds.minY,
    };
  },
};

// ---- Quebra-cabeça ----

/** Um lado de peça: linha reta com um botão no meio, para o lado `side`. Vai de (0,0) a (length,0). */
function knobLine(length: number, radius: number, side: 1 | -1): Point[] {
  const neck = radius * 0.6;
  const low = radius * 0.25;
  const center = low + Math.sqrt(radius * radius - neck * neck);
  // Dá a volta por cima: do lado esquerdo do pescoço, no sentido horário, até o direito.
  const start = Math.atan2(low - center, -neck) + Math.PI * 2;
  const turn = start - Math.atan2(low - center, neck);
  const arc: Point[] = Array.from({ length: 25 }, (_, i) => {
    const angle = start - (turn * i) / 24;
    return [length / 2 + Math.cos(angle) * radius, center + Math.sin(angle) * radius];
  });
  const points: Point[] = [[0, 0], [length / 2 - neck, 0], ...arc, [length / 2 + neck, 0], [length, 0]];
  return points.map(([x, y]) => [x, y * side]);
}

/** Os cortes entre as peças de um quebra-cabeça. */
export function jigsawCuts(bounds: Bounds, columns: number, rows: number, gap: number): Poly[] {
  const width = (bounds.maxX - bounds.minX) / columns;
  const height = (bounds.maxY - bounds.minY) / rows;
  const radius = Math.min(width, height) * 0.14;
  const lines: Point[][] = [];
  for (let i = 1; i < columns; i++) {
    for (let j = 0; j < rows; j++) {
      const x = bounds.minX + i * width;
      lines.push(knobLine(height, radius, (i + j) % 2 ? 1 : -1).map(([along, out]) => [x + out, bounds.minY + j * height + along]));
    }
  }
  for (let j = 1; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const y = bounds.minY + j * height;
      lines.push(knobLine(width, radius, (i + j) % 2 ? 1 : -1).map(([along, out]) => [bounds.minX + i * width + along, y + out]));
    }
  }
  return strokeLines(lines, gap);
}

export const puzzle: StudioModel = {
  label: "Quebra-cabeça",
  summary: "Placa com o desenho, cortada em peças de encaixe, com bandeja para montar.",
  formats: ["rectangle", "square"],
  usesBorder: false,
  defaults: { columns: 4, rows: 3, depth: 3, reliefHeight: 0.8, gap: 0.3, withTray: true, ...COLORS },
  groups: [
    {
      label: "Peças",
      open: true,
      fields: [
        { kind: "mm", key: "columns", label: "Colunas", range: [2, 10, 1], unit: "" },
        { kind: "mm", key: "rows", label: "Linhas", range: [2, 10, 1], unit: "" },
        { kind: "mm", key: "depth", label: "Espessura", range: [2, 8, 0.2] },
        { kind: "mm", key: "reliefHeight", label: "Altura do relevo", range: [0.4, 2, 0.2] },
        { kind: "mm", key: "gap", label: "Folga entre as peças", hint: "Presas, aumente.", range: [0.15, 0.8, 0.05] },
        { kind: "toggle", key: "withTray", label: "Incluir bandeja" },
      ],
    },
    { label: "Cores", open: true, fields: colorFields(["Cor das peças", "Peças e bandeja."], ["Cor do relevo", "O desenho."]) },
  ],
  defaultDesign: (font, text) => ({
    format: { kind: "rectangle", size: 150 },
    objects: [
      { id: newId(), kind: "text", text, fontUrl: font.url, fontName: font.name, x: 0, y: -14, rotation: 0, size: fitText(text, 120, 42) },
      { id: newId(), kind: "icon", icon: "star", x: 0, y: 24, rotation: 0, size: 26 },
    ],
    border: { enabled: false, width: 1.6 },
  }),
  printNotes: [
    "As peças saem montadas, separadas só pela folga. Pé de elefante cola umas nas outras: ligue a compensação no fatiador.",
    "Peça pequena é risco para criança com menos de 3 anos.",
  ],
  build(design, params) {
    const outline = formatOutline(design);
    const bounds = boundsOf(outline)!;
    const columns = Math.round(num(params, "columns"));
    const rows = Math.round(num(params, "rows"));
    const width = (bounds.maxX - bounds.minX) / columns;
    const height = (bounds.maxY - bounds.minY) / rows;
    const radius = Math.min(width, height) * 0.14;
    const cuts = jigsawCuts(bounds, columns, rows, num(params, "gap"));
    const pieces = subtract(outline, cuts);
    const depth = num(params, "depth");
    const relief = subtract(intersect(designRegion(design), outline), cuts);
    const objects = [
      {
        name: "Quebra-cabeça",
        slabs: clean([
          { part: "Peças", color: "a" as const, region: pieces, z0: 0, z1: depth },
          ...paint("Relevo", relief, depth, depth + num(params, "reliefHeight"), design),
        ]),
        shiftZ: 0,
      },
    ];
    if (on(params, "withTray")) {
      const inside = offset(outline, 0.6);
      const rim = offset(inside, 3);
      objects.push({
        name: "Bandeja",
        slabs: clean([
          { part: "Bandeja", color: "a", region: rim, z0: 0, z1: 1.6 },
          { part: "Bandeja", color: "a", region: subtract(rim, inside), z0: 1.6, z1: 1.6 + depth },
        ]),
        shiftZ: -1.6,
      });
    }
    const warnings = radius < 2 ? ["As peças ficaram pequenas demais para o encaixe segurar. Diminua as linhas e colunas."] : [];
    return { objects, warnings, ground: bounds.minY - 3.6 };
  },
};

// ---- Abridor de latas ----

export const canOpener: StudioModel = {
  label: "Abridor de latinha",
  summary: "Chaveiro com uma língua fina que entra embaixo do anel da lata e faz alavanca.",
  formats: ["rectangle", "circle", "heart", "bone", "hexagon"],
  usesBorder: false,
  defaults: { plateDepth: 4, reliefHeight: 0.8, tongueWidth: 14, tongueLength: 16, tongueDepth: 1.6, holeDiameter: 5, ...COLORS },
  groups: [
    {
      label: "Corpo",
      open: true,
      fields: [
        { kind: "mm", key: "plateDepth", label: "Espessura", hint: "É a alavanca: não afine demais.", range: [3, 7, 0.2] },
        { kind: "mm", key: "reliefHeight", label: "Altura do relevo", range: [0.4, 2, 0.2] },
        { kind: "mm", key: "holeDiameter", label: "Furo da argola", range: [3, 8, 0.5] },
      ],
    },
    {
      label: "Língua",
      open: true,
      fields: [
        { kind: "mm", key: "tongueWidth", label: "Largura", range: [10, 18, 0.5] },
        { kind: "mm", key: "tongueLength", label: "Comprimento", range: [10, 24, 0.5] },
        { kind: "mm", key: "tongueDepth", label: "Espessura na ponta", hint: "Precisa entrar embaixo do anel.", range: [1, 3, 0.2] },
      ],
    },
    { label: "Cores", open: true, fields: colorFields(["Cor do abridor", "Corpo e língua."], ["Cor do relevo", "O desenho."]) },
  ],
  defaultDesign: textDesign("rectangle", 54, 15, 0, 0),
  printNotes: ["Imprima deitado e com preenchimento de 100%: é peça de esforço.", "PETG aguenta mais que PLA. Teste em algumas latas antes de vender.", NO_SUPPORT],
  build(design, params) {
    const outline = formatOutline(design);
    const bounds = boundsOf(outline)!;
    const { tab, hole } = ringTab(outline, num(params, "holeDiameter"), true);
    const body = subtract(unite(outline, tab), hole);
    const depth = num(params, "plateDepth");
    const tip = Math.min(num(params, "tongueDepth"), depth - 0.4);
    const half = num(params, "tongueWidth") / 2;
    const midY = (bounds.minY + bounds.maxY) / 2;
    // A língua nasce de dentro do corpo, medida na borda do ponto em que sai.
    const edge = boundsOf(intersect(outline, [rect(0, midY - 1, bounds.maxX, midY + 1)])) ?? bounds;
    const tongue = (length: number) => offset(offset([rect(edge.maxX - 8, midY - half, edge.maxX + length, midY + half)], -3), 3);
    const length = num(params, "tongueLength");
    const slabs: Slab[] = [{ part: "Abridor", color: "a", region: unite(body, subtract(tongue(length), hole)), z0: 0, z1: tip }];
    // Rampa em degraus de 0,4 mm entre a ponta fina e o corpo, onde a força se concentra.
    const steps = Math.max(1, Math.round((depth - tip) / 0.4));
    for (let i = 0; i < steps; i++) {
      const reach = length * 0.45 * (1 - (i + 1) / (steps + 1));
      slabs.push({ part: "Abridor", color: "a", region: unite(body, tongue(reach)), z0: tip + ((depth - tip) * i) / steps, z1: tip + ((depth - tip) * (i + 1)) / steps });
    }
    slabs.push(...paint("Relevo", subtract(intersect(designRegion(design), outline), tab), depth, depth + num(params, "reliefHeight"), design));
    return { objects: [{ name: "Abridor", slabs: clean(slabs) }], warnings: [], ground: bounds.minY };
  },
};

// ---- Caixa que dobra ----

export const foldingBox: StudioModel = {
  styled: true,
  label: "Caixa que dobra",
  summary: "Sai plana, em uma peça, e dobra nos vincos finos. O desenho fica embutido na tampa.",
  formats: null,
  usesBorder: false,
  defaults: { width: 50, depth: 50, height: 25, panel: 1.2, hinge: 0.4, ...COLORS, ...PATTERN_DEFAULTS },
  groups: [
    {
      label: "Caixa pronta",
      open: true,
      fields: [
        { kind: "mm", key: "width", label: "Largura", range: [25, 110, 1] },
        { kind: "mm", key: "depth", label: "Profundidade", range: [25, 90, 1] },
        { kind: "mm", key: "height", label: "Altura", range: [12, 60, 1] },
      ],
    },
    {
      label: "Material",
      open: true,
      fields: [
        { kind: "mm", key: "panel", label: "Espessura dos painéis", range: [0.8, 2.4, 0.2] },
        { kind: "mm", key: "hinge", label: "Espessura do vinco", hint: "Duas camadas de 0,2 mm.", range: [0.2, 0.6, 0.1] },
      ],
    },
    patternGroup(),
    { label: "Cores", open: true, fields: colorFields(["Cor da caixa", "Todos os painéis."], ["Cor do desenho", "Embutido na tampa."]) },
  ],
  defaultDesign: textDesign("square", 50, 17, 0, 0),
  printNotes: [
    "Vinco de PLA quebra depois de poucas dobras. PETG, PP ou TPU duram muito mais.",
    "Dobre com a face lisa para fora. As quatro abinhas dos cantos entram por dentro das laterais e são coladas.",
    NO_SUPPORT,
  ],
  build(design, params) {
    const [w, d, h] = [num(params, "width") / 2, num(params, "depth"), num(params, "height")];
    const [panel, hinge] = [num(params, "panel"), Math.min(num(params, "hinge"), num(params, "panel") - 0.2)];
    const lidLow = -d / 2;
    const back = lidLow - h;
    const base = back - d;
    const front = base - h;
    const tabWidth = Math.min(14, d / 3);
    // Da aba de cima para a parede da frente, com a tampa centrada na mesa do editor.
    const lid = rect(-w, lidLow, w, d / 2);
    const panels: Poly[] = [
      rect(-w + 3, d / 2, w - 3, d / 2 + Math.min(14, h - 2)),
      lid,
      rect(-w, back, w, lidLow),
      rect(-w, base, w, back),
      rect(-w, front, w, base),
      rect(-w - h, base + 0.4, -w, back - 0.4),
      rect(w, base + 0.4, w + h, back - 0.4),
      ...[back, front].flatMap((y) => [rect(-w - tabWidth, y + 1, -w, y + h - 1), rect(w, y + 1, w + tabWidth, y + h - 1)]),
    ];
    const sheet = union(panels);
    // Entre dois painéis fica um vão com a largura das duas espessuras, para dobrarem a 90 graus
    // sem um bater no outro.
    const raised = panels.flatMap((item) => offset([item], -(panel - hinge) - 0.1, true));
    const drawn = intersect(designRegion(design), offset([lid], -2));
    // A estampa fica dentro dos painéis: no vinco, a troca de cor enfraquece a dobra.
    const print = patternRegion(raised, params, drawn);
    const face = mirror(sheet);
    const slabs: Slab[] = [
      { part: "Caixa", color: "a", region: subtract(face, mirror([...drawn, ...print])), z0: 0, z1: hinge },
      { part: "Estampa", color: "p", region: mirror(print), z0: 0, z1: hinge },
      ...paint("Desenho", drawn, 0, hinge, design).map((slab) => ({ ...slab, region: mirror(slab.region) })),
      { part: "Caixa", color: "a", region: mirror(raised), z0: hinge, z1: panel },
    ];
    return {
      objects: [{ name: "Caixa", slabs: clean(slabs), faceDown: true }],
      warnings: [],
      flat: [
        { part: "Caixa", color: "a", region: sheet, z0: 0, z1: 1 },
        { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.5 },
        ...paint("Desenho", drawn, 1, 2, design),
      ],
      ground: front,
    };
  },
};

/** Só para os modelos de placa com QR code: o tipo de conteúdo esperado e o aviso quando falta. */
export const qrMissing = (design: Design, matches: (text: string) => boolean, message: string): string[] =>
  design.objects.some((object) => object.kind === "qr" && matches(object.text)) ? [] : [message];
