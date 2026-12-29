/**
 * Modelos de peça do estúdio. Cada modelo pega o desenho feito no editor e os ajustes da bancada
 * e devolve a peça em fatias: uma região vista de cima e o intervalo de altura que ela ocupa.
 * Quem transforma fatia em malha é o mesh.ts.
 *
 * Toda peça é pensada para imprimir deitada, de frente para cima: z é a altura a partir da mesa
 * de impressão. Na prévia ela aparece em pé, como vai ficar na estante.
 */
import type { PreviewTemplate } from "@vortex/shared";
import { currentFontVersion, designColors, designRegion, formatOutline, newId, type Design } from "./design";
import {
  area,
  boundsOf,
  intersect,
  offset,
  rect,
  shape,
  subtract,
  transform,
  union,
  unite,
  type Bounds,
  type Poly,
  type ShapeKind,
} from "./geometry";

/**
 * De que cor é uma fatia: uma das duas cores da bancada ("a" e "b"), ou uma cor fixa em
 * hexadecimal, que vem das imagens importadas com cores próprias.
 */
export type SlabColor = "a" | "b" | `#${string}`;

/** A cor de verdade de uma fatia, dados os ajustes da bancada. */
export const hexOf = (color: SlabColor, params: Params): string =>
  color === "a" ? String(params.colorA) : color === "b" ? String(params.colorB) : color;
export type Params = Record<string, number | boolean | string>;

/** Uma fatia da peça: a região vista de cima e de que altura a que altura ela vai. */
export interface Slab {
  /** Nome da parte no fatiador. Fatias de mesmo nome formam uma parte só. */
  part: string;
  color: SlabColor;
  region: Poly[];
  z0: number;
  z1: number;
}

export interface BuiltObject {
  name: string;
  slabs: Slab[];
  /**
   * Só para a prévia: objeto impresso à parte que, montado, fica deitado sob a peça (a base).
   * `y` é a altura do fundo dele e `z` o centro, no sistema da peça em pé.
   */
  lay?: { y: number; z: number };
}

export interface Built {
  /** O primeiro objeto é a peça principal. */
  objects: BuiltObject[];
  /** Avisos para a bancada: pedaço solto, desenho vazio. */
  warnings: string[];
  /** Altura do ponto mais baixo da peça montada, no sistema da peça em pé. */
  ground: number;
}

export type Field =
  | { kind: "mm"; key: string; label: string; hint?: string; range: [number, number, number]; when?: (params: Params) => boolean }
  | { kind: "toggle"; key: string; label: string; hint?: string }
  | { kind: "color"; key: "colorA" | "colorB"; label: string; hint: string };

export interface StudioModel {
  label: string;
  summary: string;
  /** O contorno escolhido em "Formato" faz parte da peça? */
  formats: ShapeKind[] | null;
  /** A "Borda do desenho" tem efeito neste modelo? */
  usesBorder: boolean;
  defaults: Params;
  groups: { label: string; open?: boolean; fields: Field[] }[];
  defaultDesign: (font: { url: string; name: string }, text: string) => Design;
  build: (design: Design, params: Params) => Built | null;
  /** O que saber antes de fatiar. Só o que decorre da geometria da peça. */
  printNotes: string[];
}

const num = (params: Params, key: string) => Number(params[key]);
const on = (params: Params, key: string) => params[key] === true;
const plural = (count: number, one: string, many: string) => (count === 1 ? `1 ${one}` : `${count} ${many}`);

const COLORS = { colorA: "#7B3FE4", colorB: "#F4F4F2" };

const colorFields = (a: [string, string], b: [string, string]): Field[] => [
  { kind: "color", key: "colorA", label: a[0], hint: a[1] },
  { kind: "color", key: "colorB", label: b[0], hint: b[1] },
];

const textDesign =
  (format: ShapeKind, formatSize: number, textSize: number, y = 0, border = 1.6): StudioModel["defaultDesign"] =>
  (font, text) => ({
    format: { kind: format, size: formatSize },
    objects: [
      { id: newId(), kind: "text", text, fontUrl: font.url, fontName: font.name, x: 0, y, rotation: 0, size: textSize },
    ],
    // Borda 0 = desligada, mas já com uma largura razoável para quando for ligada.
    border: { enabled: border > 0, width: border || 1.6 },
  });

// ---- Pé e base de encaixe, comuns a vários modelos ----

/** Quanto do pé entra na base. */
const TENON = 5;
const BASE_HEIGHT = 10;
const SLOT_CLEARANCE = 0.3;

interface Stand {
  /** Acrescentar à região da peça: é o pé, no mesmo plano dela. */
  foot: Poly[];
  base: BuiltObject;
  ground: number;
}

/**
 * Pé no plano da peça e base separada com rasgo. O pé termina num trecho reto, o espigão, que
 * entra no rasgo da base. `taper` faz o pé afunilar para cima e abraçar formatos pontudos, como
 * o coração; sem ele o pé é uma barra reta, boa para texto.
 */
function stand(bounds: Bounds, pieceDepth: number, baseDepth: number, taper: boolean): Stand {
  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const half = width * (taper ? 0.3 : 0.42);
  const bottom = bounds.minY - TENON - 1;
  const top = taper ? bounds.minY + height * 0.2 : bounds.minY + Math.min(3, height * 0.15);
  const topHalf = taper ? half * 0.62 : half;
  const foot: Poly = {
    outer: [
      [centerX - half, bottom],
      [centerX + half, bottom],
      [centerX + half, bottom + TENON],
      [centerX + topHalf, top],
      [centerX - topHalf, top],
      [centerX - half, bottom + TENON],
    ],
    holes: [],
  };

  const baseHalf = half + 15;
  const plate = [rect(centerX - baseHalf, -baseDepth / 2, centerX + baseHalf, baseDepth / 2)];
  const slotHalf = (pieceDepth + SLOT_CLEARANCE) / 2;
  const slot = [rect(centerX - half - SLOT_CLEARANCE, -slotHalf, centerX + half + SLOT_CLEARANCE, slotHalf)];
  return {
    foot: [foot],
    base: {
      name: "Base",
      slabs: [
        { part: "Base", color: "a", region: plate, z0: 0, z1: BASE_HEIGHT - TENON },
        { part: "Base", color: "a", region: subtract(plate, slot), z0: BASE_HEIGHT - TENON, z1: BASE_HEIGHT },
      ],
      lay: { y: bottom + TENON - BASE_HEIGHT, z: pieceDepth / 2 },
    },
    ground: bottom + TENON - BASE_HEIGHT,
  };
}

const baseFields: Field[] = [
  {
    kind: "toggle",
    key: "withBase",
    label: "Com base de apoio",
    hint: "A peça ganha um pé e o arquivo leva uma base separada, com um rasgo onde o pé encaixa.",
  },
  {
    kind: "mm",
    key: "baseDepth",
    label: "Profundidade da base",
    hint: "Da frente para trás.",
    range: [25, 70, 1],
    when: (params) => on(params, "withBase"),
  },
];

/**
 * Prepara as fatias para virar malha: afina e engorda cada região em um centésimo de milímetro.
 * Na peça não muda nada que se veja, mas desfaz os lugares em que uma região encosta nela mesma
 * por um ponto só (comum depois de recortar uma cor de outra). Esse toque de ponta viraria uma
 * aresta dividida por quatro faces, que o fatiador acusa como malha com defeito.
 */
const clean = (slabs: Slab[]) =>
  slabs
    .filter((slab) => slab.z1 - slab.z0 > 0.01)
    .map((slab) => ({ ...slab, region: offset(offset(slab.region, -0.01), 0.01) }))
    .filter((slab) => slab.region.length > 0);

/**
 * A fatia de cima do desenho, a que aparece. O que tem cor própria (imagem importada em várias
 * cores) sai numa fatia por cor; o resto sai na cor "b" da bancada. Todas na mesma altura.
 */
function paint(part: string, drawn: Poly[], z0: number, z1: number, design: Design): Slab[] {
  const colored = designColors(design)
    .map((entry) => ({ hex: entry.hex, region: intersect(entry.region, drawn) }))
    .filter((entry) => entry.region.length > 0);
  // O que sobra pode trazer lascas de milésimo de milímetro nas emendas; `clean` some com elas.
  const plain = colored.length ? subtract(drawn, colored.flatMap((entry) => entry.region)) : drawn;
  return [
    { part, color: "b", region: plain, z0, z1 },
    ...colored.map((entry) => ({ part: `${part} ${entry.hex}`, color: entry.hex as SlabColor, region: entry.region, z0, z1 })),
  ];
}

// ---- Moldura com fios ----

/** Quanto os fios e a borda do desenho entram na moldura para ficarem presos nela. */
const ANCHOR = 1.5;

const stringArt: StudioModel = {
  label: "Moldura com fios e base",
  summary: "O formato vira moldura, fios verticais atravessam o vão e o desenho fica apoiado neles.",
  formats: ["heart", "circle", "diamond", "square", "hexagon"],
  usesBorder: true,
  defaults: {
    frameWidth: 8,
    frameDepth: 8,
    designDepth: 8,
    topColorDepth: 2,
    stringSpacing: 5,
    stringWidth: 0.8,
    stringHeight: 1,
    withBase: true,
    baseDepth: 40,
    ...COLORS,
  },
  groups: [
    {
      label: "Moldura",
      open: true,
      fields: [
        { kind: "mm", key: "frameWidth", label: "Largura da moldura", hint: "Vista de frente.", range: [4, 16, 0.5] },
        {
          kind: "mm",
          key: "frameDepth",
          label: "Profundidade da moldura",
          hint: "Espessura da moldura, da mesa de impressão para cima.",
          range: [4, 20, 0.5],
        },
      ],
    },
    {
      label: "Desenho",
      open: true,
      fields: [
        {
          kind: "mm",
          key: "designDepth",
          label: "Profundidade total do desenho",
          hint: "Da mesa até o topo das letras.",
          range: [2, 20, 0.5],
        },
        {
          kind: "mm",
          key: "topColorDepth",
          label: "Profundidade da cor de cima",
          hint: "Quanto do topo sai na cor do fio. O resto, por baixo, sai na cor da moldura.",
          range: [0.2, 5, 0.2],
        },
      ],
    },
    {
      label: "Fios",
      open: true,
      fields: [
        { kind: "mm", key: "stringSpacing", label: "Espaçamento entre os fios", range: [3, 10, 0.5] },
        { kind: "mm", key: "stringWidth", label: "Largura do fio", hint: "Com bico 0,4, dois filetes dão 0,8.", range: [0.4, 1.6, 0.1] },
        { kind: "mm", key: "stringHeight", label: "Altura do fio", hint: "Os fios são as primeiras camadas da peça.", range: [0.4, 2, 0.2] },
      ],
    },
    { label: "Base", fields: baseFields },
    {
      label: "Cores",
      open: true,
      fields: colorFields(
        ["Cor da moldura", "Moldura, base e a borda do desenho."],
        ["Cor do fio", "Os fios e o topo do desenho."],
      ),
    },
  ],
  defaultDesign: textDesign("heart", 150, 26, 6),
  printNotes: [
    "Os fios são as primeiras camadas, direto na mesa: não há ponte nem suporte.",
    "Duas cores: a moldura com a borda, e os fios com o topo do desenho.",
    "Fio de 0,8 mm sai com dois filetes de bico 0,4. Ligue a detecção de paredes finas no fatiador.",
  ],
  build(design, params) {
    const outline = formatOutline(design);
    const bounds = boundsOf(outline);
    if (!bounds) return null;
    const frameWidth = Math.min(num(params, "frameWidth"), (bounds.maxX - bounds.minX) / 4);
    const sh = num(params, "stringHeight");
    const frameDepth = Math.max(num(params, "frameDepth"), sh + 0.4);
    const inner = offset(outline, -frameWidth);
    let frame = subtract(outline, inner);

    const objects: BuiltObject[] = [];
    let ground = bounds.minY;
    if (on(params, "withBase")) {
      const support = stand(bounds, frameDepth, num(params, "baseDepth"), true);
      frame = unite(frame, subtract(support.foot, inner));
      objects.push(support.base);
      ground = support.ground;
    }

    // Fios: faixas verticais, com uma passando pelo centro, cortadas no vão e entrando um pouco
    // na moldura para ancorar.
    const anchor = Math.min(ANCHOR, frameWidth / 2);
    const stringArea = offset(inner, anchor);
    const innerBounds = boundsOf(inner);
    const stripes: Poly[] = [];
    if (innerBounds) {
      const half = num(params, "stringWidth") / 2;
      const spacing = num(params, "stringSpacing");
      const reach = Math.floor((innerBounds.maxX - half) / spacing);
      for (let k = -reach; k <= reach; k++) {
        stripes.push(rect(k * spacing - half, innerBounds.minY - ANCHOR - 1, k * spacing + half, innerBounds.maxY + ANCHOR + 1));
      }
    }
    const strings = intersect(stripes, stringArea);

    // Desenho: só o que cabe no vão. A borda engorda o desenho e pode entrar na moldura, onde
    // funde com ela (mesma cor).
    const drawn = intersect(designRegion(design), inner);
    const bordered =
      design.border.enabled && design.border.width > 0 ? intersect(offset(drawn, design.border.width), stringArea) : drawn;
    const designDepth = Math.max(num(params, "designDepth"), sh + 0.4);
    const colorFloor = Math.max(sh, designDepth - num(params, "topColorDepth"));

    const slabs: Slab[] = [
      { part: "Fios", color: "b", region: strings, z0: 0, z1: sh },
      // Na altura dos fios a moldura abre caminho para eles; acima, é inteira.
      { part: "Moldura", color: "a", region: subtract(frame, strings), z0: 0, z1: sh },
      { part: "Moldura", color: "a", region: frame, z0: sh, z1: frameDepth },
      { part: "Borda do desenho", color: "a", region: bordered, z0: sh, z1: colorFloor },
      ...paint("Desenho", drawn, colorFloor, designDepth, design),
    ];

    const warnings: string[] = [];
    if (drawn.length === 0) {
      warnings.push("Não há desenho dentro da moldura. Abra o editor e coloque um texto ou uma forma no vão.");
    }
    // Cada pedaço do desenho (já com a borda) precisa de pelo menos um fio por baixo.
    const loose = bordered.filter((part) => area(intersect([part], strings)) < 0.05).length;
    if (loose > 0) {
      warnings.push(
        `${plural(loose, "pedaço do desenho não cruza", "pedaços do desenho não cruzam")} nenhum fio e ${
          loose === 1 ? "sairia solto" : "sairiam soltos"
        } da impressão. Aumente a borda do desenho, aproxime os fios ou mova o pedaço.`,
      );
    }
    return { objects: [{ name: "Moldura", slabs: clean(slabs) }, ...objects], warnings, ground };
  },
};

// ---- Letreiro: o desenho recortado, em pé pela própria espessura ----

const sign: StudioModel = {
  label: "Letreiro recortado",
  summary: "O desenho vira a própria peça, grossa o bastante para ficar em pé.",
  formats: null,
  usesBorder: true,
  defaults: { depth: 15, topColorDepth: 2, joinBar: false, joinBarHeight: 5, ...COLORS },
  groups: [
    {
      label: "Peça",
      open: true,
      fields: [
        { kind: "mm", key: "depth", label: "Espessura", hint: "Com 15 mm ou mais o letreiro fica em pé sozinho.", range: [3, 40, 0.5] },
        {
          kind: "mm",
          key: "topColorDepth",
          label: "Profundidade da cor de cima",
          hint: "Só vale com a borda do desenho ligada: as letras saem numa cor e o contorno em outra.",
          range: [0.2, 6, 0.2],
        },
      ],
    },
    {
      label: "Barra de ligação",
      fields: [
        { kind: "toggle", key: "joinBar", label: "Ligar as letras por uma barra", hint: "Para fonte de letras soltas virar uma peça só." },
        { kind: "mm", key: "joinBarHeight", label: "Altura da barra", range: [2, 15, 0.5], when: (params) => on(params, "joinBar") },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: colorFields(["Cor do contorno", "A borda em volta das letras e a barra."], ["Cor das letras", "O topo do desenho."]),
    },
  ],
  defaultDesign: textDesign("heart", 150, 40, 0, 2),
  printNotes: ["Sem borda, o arquivo sai numa cor só.", "Não precisa de suporte."],
  build(design, params) {
    const drawn = designRegion(design);
    const bounds = boundsOf(drawn);
    if (!bounds) {
      return { objects: [], warnings: ["O desenho está vazio. Abra o editor e coloque um texto ou uma forma."], ground: 0 };
    }
    const depth = num(params, "depth");
    const bordered = design.border.enabled && design.border.width > 0;
    let body = bordered ? offset(drawn, design.border.width) : drawn;
    if (on(params, "joinBar")) {
      body = unite(body, [rect(bounds.minX, bounds.minY, bounds.maxX, bounds.minY + num(params, "joinBarHeight"))]);
    }
    const floor = bordered ? Math.max(0.6, depth - num(params, "topColorDepth")) : 0;
    const slabs: Slab[] = bordered
      ? [
          { part: "Contorno", color: "a", region: body, z0: 0, z1: floor },
          ...paint("Letras", drawn, floor, depth, design),
        ]
      : [
          ...paint("Letras", drawn, 0, depth, design),
          // A barra é da cor do contorno, e só o trecho dela que não é letra.
          { part: "Barra", color: "a", region: subtract(body, drawn), z0: 0, z1: depth },
        ];
    const warnings =
      body.length > 1
        ? [`O desenho sai em ${body.length} peças separadas. Ligue a barra ou a borda do desenho para virar uma só.`]
        : [];
    return { objects: [{ name: "Letreiro", slabs: clean(slabs) }], warnings, ground: boundsOf(body)!.minY };
  },
};

// ---- Em pé com base: o desenho recortado sobre uma base de encaixe ----

const standing: StudioModel = {
  label: "Recorte em pé sobre base",
  summary: "O desenho recortado ganha um pé e encaixa numa base. Bom para número de mesa.",
  formats: null,
  usesBorder: true,
  defaults: { depth: 8, topColorDepth: 2, baseDepth: 35, ...COLORS },
  groups: [
    {
      label: "Peça",
      open: true,
      fields: [
        { kind: "mm", key: "depth", label: "Espessura", range: [3, 20, 0.5] },
        {
          kind: "mm",
          key: "topColorDepth",
          label: "Profundidade da cor de cima",
          hint: "Só vale com a borda do desenho ligada.",
          range: [0.2, 6, 0.2],
        },
      ],
    },
    { label: "Base", fields: [{ kind: "mm", key: "baseDepth", label: "Profundidade da base", hint: "Da frente para trás.", range: [25, 70, 1] }] },
    {
      label: "Cores",
      open: true,
      fields: colorFields(["Cor da base", "A base, o pé e o contorno."], ["Cor do desenho", "O topo do desenho."]),
    },
  ],
  defaultDesign: textDesign("heart", 150, 60, 0, 0),
  printNotes: ["O pé entra no rasgo da base com 0,3 mm de folga.", "Não precisa de suporte."],
  build(design, params) {
    const drawn = designRegion(design);
    const bounds = boundsOf(drawn);
    if (!bounds) {
      return { objects: [], warnings: ["O desenho está vazio. Abra o editor e coloque um texto ou uma forma."], ground: 0 };
    }
    const depth = num(params, "depth");
    const bordered = design.border.enabled && design.border.width > 0;
    const support = stand(bounds, depth, num(params, "baseDepth"), false);
    const body = unite(bordered ? offset(drawn, design.border.width) : drawn, support.foot);
    const floor = bordered ? Math.max(0.6, depth - num(params, "topColorDepth")) : 0;
    const slabs: Slab[] = bordered
      ? [
          { part: "Contorno", color: "a", region: body, z0: 0, z1: floor },
          { part: "Contorno", color: "a", region: subtract(body, drawn), z0: floor, z1: depth },
          ...paint("Desenho", drawn, floor, depth, design),
        ]
      : [
          ...paint("Desenho", drawn, 0, depth, design),
          { part: "Pé", color: "a", region: subtract(body, drawn), z0: 0, z1: depth },
        ];
    const warnings =
      body.length > 1
        ? [`${plural(body.length - 1, "pedaço do desenho não toca", "pedaços do desenho não tocam")} o pé e ${body.length === 2 ? "sairia solto" : "sairiam soltos"}. Ligue a borda do desenho ou desça o pedaço.`]
        : [];
    return { objects: [{ name: "Recorte", slabs: clean(slabs) }, support.base], warnings, ground: support.ground };
  },
};

// ---- Placa com relevo ----

const plaque: StudioModel = {
  label: "Placa com relevo",
  summary: "O formato vira uma placa cheia e o desenho sai em relevo sobre ela.",
  formats: ["rectangle", "square", "circle", "heart", "hexagon", "diamond"],
  usesBorder: false,
  defaults: { plateDepth: 3, reliefHeight: 1.2, withBase: true, baseDepth: 35, ...COLORS },
  groups: [
    {
      label: "Placa",
      open: true,
      fields: [
        { kind: "mm", key: "plateDepth", label: "Espessura da placa", range: [1.6, 8, 0.2] },
        { kind: "mm", key: "reliefHeight", label: "Altura do relevo", hint: "Quanto o desenho sobe da placa.", range: [0.4, 4, 0.2] },
      ],
    },
    { label: "Base", fields: baseFields },
    {
      label: "Cores",
      open: true,
      fields: colorFields(["Cor da placa", "A placa, o pé e a base."], ["Cor do relevo", "O desenho."]),
    },
  ],
  defaultDesign: textDesign("rectangle", 140, 22, 0, 0),
  printNotes: ["A troca de cor acontece numa altura só: dá para fazer com pausa de troca de filamento.", "Não precisa de suporte."],
  build(design, params) {
    const outline = formatOutline(design);
    const bounds = boundsOf(outline);
    if (!bounds) return null;
    const plateDepth = num(params, "plateDepth");
    let plate = outline;
    const objects: BuiltObject[] = [];
    let ground = bounds.minY;
    if (on(params, "withBase")) {
      const support = stand(bounds, plateDepth, num(params, "baseDepth"), design.format.kind === "heart" || design.format.kind === "diamond");
      plate = unite(plate, support.foot);
      objects.push(support.base);
      ground = support.ground;
    }
    const relief = intersect(designRegion(design), outline);
    const slabs: Slab[] = [
      { part: "Placa", color: "a", region: plate, z0: 0, z1: plateDepth },
      ...paint("Relevo", relief, plateDepth, plateDepth + num(params, "reliefHeight"), design),
    ];
    const warnings = relief.length === 0 ? ["Não há desenho sobre a placa. Abra o editor e coloque um texto ou uma forma."] : [];
    return { objects: [{ name: "Placa", slabs: clean(slabs) }, ...objects], warnings, ground };
  },
};

// ---- Chaveiro ----

const keychain: StudioModel = {
  label: "Chaveiro com relevo",
  summary: "Plaquinha com furo para a argola e o desenho em relevo.",
  formats: ["rectangle", "circle", "heart", "square", "hexagon", "diamond"],
  usesBorder: false,
  defaults: { plateDepth: 2.4, reliefHeight: 1, holeDiameter: 4, holeLeft: true, ...COLORS },
  groups: [
    {
      label: "Plaquinha",
      open: true,
      fields: [
        { kind: "mm", key: "plateDepth", label: "Espessura da plaquinha", range: [1.2, 5, 0.2] },
        { kind: "mm", key: "reliefHeight", label: "Altura do relevo", range: [0.4, 3, 0.2] },
      ],
    },
    {
      label: "Furo da argola",
      open: true,
      fields: [
        { kind: "mm", key: "holeDiameter", label: "Diâmetro do furo", range: [2.5, 8, 0.5] },
        { kind: "toggle", key: "holeLeft", label: "Furo na lateral esquerda", hint: "Desligado, o furo fica no topo." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: colorFields(["Cor da plaquinha", "O fundo do chaveiro."], ["Cor do relevo", "O desenho."]),
    },
  ],
  defaultDesign: textDesign("rectangle", 60, 11, 0, 0),
  printNotes: ["A argola não vem no arquivo: é de metal, comprada à parte.", "Não precisa de suporte."],
  build(design, params) {
    const outline = formatOutline(design);
    const bounds = boundsOf(outline);
    if (!bounds) return null;
    const hole = num(params, "holeDiameter");
    const tabRadius = hole / 2 + 2.6;
    // A aba do furo encosta na borda e sai um pouco para fora, para o furo não comer o desenho.
    const [cx, cy] = on(params, "holeLeft")
      ? [bounds.minX - hole * 0.15, (bounds.minY + bounds.maxY) / 2]
      : [(bounds.minX + bounds.maxX) / 2, bounds.maxY + hole * 0.15];
    const circle = (radius: number) => transform(shape("circle"), radius * 2, 0, cx, cy);
    const plate = subtract(unite(outline, circle(tabRadius)), circle(hole / 2));
    const plateDepth = num(params, "plateDepth");
    const relief = subtract(intersect(designRegion(design), outline), circle(tabRadius));
    const slabs: Slab[] = [
      { part: "Plaquinha", color: "a", region: plate, z0: 0, z1: plateDepth },
      ...paint("Relevo", relief, plateDepth, plateDepth + num(params, "reliefHeight"), design),
    ];
    const warnings = relief.length === 0 ? ["Não há desenho sobre a plaquinha. Abra o editor e coloque um texto ou uma forma."] : [];
    return { objects: [{ name: "Chaveiro", slabs: clean(slabs) }], warnings, ground: boundsOf(plate)!.minY };
  },
};

// ---- Topo de bolo ----

const topper: StudioModel = {
  label: "Topo de bolo",
  summary: "O desenho recortado, fino, com hastes para espetar.",
  formats: null,
  usesBorder: true,
  defaults: { depth: 2, topColorDepth: 0.6, stickLength: 80, stickWidth: 3.5, twoSticks: true, ...COLORS },
  groups: [
    {
      label: "Peça",
      open: true,
      fields: [
        { kind: "mm", key: "depth", label: "Espessura", range: [1.2, 5, 0.2] },
        {
          kind: "mm",
          key: "topColorDepth",
          label: "Altura da cor de cima",
          hint: "Só vale com a borda do desenho ligada: as letras sobem numa segunda cor.",
          range: [0.2, 2, 0.2],
        },
      ],
    },
    {
      label: "Hastes",
      open: true,
      fields: [
        { kind: "mm", key: "stickLength", label: "Comprimento da haste", hint: "Abaixo do desenho.", range: [30, 140, 5] },
        { kind: "mm", key: "stickWidth", label: "Largura da haste", range: [2, 6, 0.5] },
        { kind: "toggle", key: "twoSticks", label: "Duas hastes", hint: "Desligado, uma haste só, no centro." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: colorFields(["Cor do topo", "O corpo e as hastes."], ["Cor das letras", "O relevo, quando a borda está ligada."]),
    },
  ],
  defaultDesign: textDesign("heart", 150, 28, 0, 2.4),
  printNotes: ["Confira o comprimento: o desenho mais a haste precisam caber na mesa da impressora.", "Não precisa de suporte."],
  build(design, params) {
    const drawn = designRegion(design);
    const bounds = boundsOf(drawn);
    if (!bounds) {
      return { objects: [], warnings: ["O desenho está vazio. Abra o editor e coloque um texto ou uma forma."], ground: 0 };
    }
    const bordered = design.border.enabled && design.border.width > 0;
    const width = bounds.maxX - bounds.minX;
    const height = bounds.maxY - bounds.minY;
    const centerX = (bounds.minX + bounds.maxX) / 2;
    const half = num(params, "stickWidth") / 2;
    const bottom = bounds.minY - num(params, "stickLength");
    const spread = Math.min(width * 0.28, 45);
    const sticks = (on(params, "twoSticks") ? [-spread, spread] : [0]).map((dx) =>
      rect(centerX + dx - half, bottom, centerX + dx + half, bounds.minY + height * 0.45),
    );
    const body = unite(bordered ? offset(drawn, design.border.width) : drawn, sticks);
    const depth = num(params, "depth");
    const slabs: Slab[] = [{ part: "Topo", color: "a", region: body, z0: 0, z1: depth }];
    if (bordered) slabs.push(...paint("Letras", drawn, depth, depth + num(params, "topColorDepth"), design));
    const warnings =
      body.length > 1
        ? [`${plural(body.length - 1, "pedaço do desenho não está preso", "pedaços do desenho não estão presos")} a nenhuma haste. Ligue a borda do desenho ou aproxime o pedaço.`]
        : [];
    return { objects: [{ name: "Topo de bolo", slabs: clean(slabs) }], warnings, ground: bottom };
  },
};

/** Qual modelo de peça cada produto usa. A caixinha vira placa: é a tampa com o desenho em relevo. */
export const MODELS: Record<PreviewTemplate, StudioModel> = {
  string_art: stringArt,
  text: sign,
  text_base: standing,
  plaque,
  box: plaque,
  keychain,
  cake_topper: topper,
};

/** Tamanho da peça principal deitada na mesa, em mm. */
export function pieceSize(built: Built): { width: number; height: number; depth: number } | null {
  const main = built.objects[0];
  if (!main) return null;
  const bounds = boundsOf(union(main.slabs.flatMap((slab) => slab.region)));
  if (!bounds) return null;
  return {
    width: bounds.maxX - bounds.minX,
    height: bounds.maxY - bounds.minY,
    depth: Math.max(...main.slabs.map((slab) => slab.z1)),
  };
}

const builtCache = new WeakMap<Design, WeakMap<Params, { model: StudioModel; fonts: number; built: Built | null }>>();

/**
 * O mesmo que `model.build`, sem refazer a conta para o mesmo desenho e os mesmos ajustes. A
 * bancada, a miniatura e a mesa do editor pedem a mesma peça; com imagem de muitas cores, cada
 * conta dessas custa caro.
 */
export function buildPiece(model: StudioModel, design: Design, params: Params): Built | null {
  let byParams = builtCache.get(design);
  if (!byParams) {
    byParams = new WeakMap();
    builtCache.set(design, byParams);
  }
  const cached = byParams.get(params);
  if (cached && cached.model === model && cached.fonts === currentFontVersion()) return cached.built;
  const built = model.build(design, params);
  byParams.set(params, { model, fonts: currentFontVersion(), built });
  return built;
}
