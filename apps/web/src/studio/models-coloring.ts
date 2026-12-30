/**
 * Peças para pintar: jogos de figuras soltas, tabuleiro de encaixe, quebra-cabeça, mandala, nome
 * com texturas e as cenas prontas. As figuras vêm de figures.ts.
 */
import { formatOutline, letterOutlines, newId, solidOutline, solidRegion, type Design, type DesignObject, type TextObject } from "./design";
import { FIGURES, figureFit, type FigureTheme } from "./figures";
import { area, boundsOf, intersect, normalize, offset, rect, strokeLines, subtract, transform, union, unite, type Bounds, type Point, type Poly } from "./geometry";
import { circle, clean, colorFields, EMPTY, field, figureAt, fitText, iconAt, NO_SUPPORT, num, on, plural, stroke, textAt, topTab, visibleLines, type BuiltObject, type Field, type Params, type Slab, type StudioModel } from "./model-kit";
import { coloringSunken, coloringTwo } from "./models-gifts";
import { jigsawCuts } from "./models-goods";

type FontRef = { url: string; name: string };

const PAPER: Params = { colorA: "#FFFFFF", colorB: "#1D1D21" };
const INK_NOTE = "Caneta acrílica, canetinha e guache pegam bem no PLA claro. A linha em relevo segura a tinta.";
const noBorder = { enabled: false, width: 1.6 };
const colors = (a: [string, string] = ["Cor da peça", "O que se pinta. Use clara."]): StudioModel["groups"][number] => ({ label: "Cores", open: true, fields: colorFields(a, ["Cor da linha", "O contorno em relevo."]) });
const lineFields = [field("lineWidth", "Largura da linha", [0.8, 3, 0.1]), field("lineHeight", "Altura da linha", [0.4, 3, 0.2], "Segura a tinta dentro do espaço.")];

const isText = (object: DesignObject): object is TextObject => object.kind === "text";
/** Tapa só os furinhos: vão do tamanho de uma alça de cesta continua aberto. */
const fillSmall = (polys: Poly[], limit = 40): Poly[] => polys.map((poly) => ({ outer: poly.outer, holes: poly.holes.filter((hole) => area([normalize(hole)]) > limit) }));

/**
 * Texto que se pinta: só o contorno das letras quando elas são largas o bastante para sobrar
 * espaço dentro; senão, cheio.
 */
function textLines(object: TextObject, width: number): Poly[] {
  const own = solidOutline(object);
  const inside = offset(own, -width / 2);
  return area(inside) > area(own) * 0.5 ? stroke(own, width) : own;
}

/** As linhas do desenho todo, com as letras em contorno. */
function drawingLines(design: Design, within: Poly[], width: number): Poly[] {
  const texts = design.objects.filter(isText);
  const words = texts.flatMap((object) => solidOutline(object));
  const rest = visibleLines({ ...design, objects: design.objects.filter((object) => !isText(object)) }, within, width);
  const lines = texts.length ? subtract(rest, offset(words, width / 2)) : rest;
  return intersect(unite(lines, texts.flatMap((object) => textLines(object, width))), offset(within, width / 2));
}

const ball = (x: number, y: number, size: number): DesignObject => ({ id: newId(), kind: "shape", shape: "circle", x, y, rotation: 0, size });
/** A figura com o pé numa altura dada. */
function standing(key: string, x: number, bottom: number, w: number, h: number): DesignObject {
  const size = figureFit(key, w, h);
  const bounds = boundsOf(solidOutline(figureAt(key, 0, 0, size)))!;
  return figureAt(key, x, bottom - bounds.minY, size);
}

// ---- Jogos de figuras soltas ----

const SLOT_DEPTH = 4;

/** Distribui as figuras em fileiras iguais, com o nome (se houver) embaixo. */
function arrange(objects: DesignObject[], columns: number, width = 170, height = 172): DesignObject[] {
  const figures = objects.filter((object) => !isText(object));
  const text = objects.find(isText);
  const rows = Math.ceil(figures.length / columns) || 1;
  const label = text ? 34 : 0;
  const cell = { w: width / columns, h: (height - label) / rows };
  const placed = figures.map((object, i) => {
    const row = Math.floor(i / columns);
    const inRow = Math.min(columns, figures.length - row * columns);
    const x = (i % columns) * cell.w - ((inRow - 1) * cell.w) / 2;
    const y = height / 2 - cell.h * (row + 0.5);
    const size = object.kind === "figure" ? figureFit(object.figure, cell.w - 5, cell.h - 6) : Math.min(object.size, cell.w - 5);
    return { ...object, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, rotation: 0, size };
  });
  return text ? [...placed, { ...text, x: 0, y: -height / 2 + label / 2 - 1, rotation: 0, arc: undefined, size: fitText(text.text, width * 0.8, 19) }] : placed;
}

const figureObjects = (keys: string[]): DesignObject[] => keys.map((key) => figureAt(key, 0, 0, 40));

/** Pé no plano da figura e a base com o rasgo em que ele entra. */
function footOf(piece: Poly[], thickness: number): { foot: Poly[]; base: BuiltObject } {
  const bounds = boundsOf(piece)!;
  const touch = boundsOf(intersect(piece, [rect(bounds.minX, bounds.minY, bounds.maxX, bounds.minY + 4)]))!;
  const x = (touch.minX + touch.maxX) / 2;
  const half = Math.min(18, Math.max(8, (bounds.maxX - bounds.minX) * 0.24));
  const plate = offset([rect(x - half - 3, -9, x + half + 3, 9)], 4);
  const slot = [rect(x - half - 0.25, -(thickness + 0.3) / 2, x + half + 0.25, (thickness + 0.3) / 2)];
  return {
    foot: [rect(x - half, bounds.minY - SLOT_DEPTH, x + half, bounds.minY + 4)],
    base: {
      name: "Pezinho",
      slabs: clean([
        { part: "Pezinho", color: "a", region: plate, z0: 0, z1: 1.2 },
        { part: "Pezinho", color: "a", region: subtract(plate, slot), z0: 1.2, z1: 1.2 + SLOT_DEPTH },
      ]),
      lay: { y: bounds.minY - SLOT_DEPTH - 1.2, z: thickness / 2 },
    },
  };
}

function figureSet(theme: FigureTheme, line: string, label: string, summary: string): StudioModel {
  const keys = FIGURES.filter((item) => item.theme === theme).map((item) => item.key);
  return {
    label,
    summary,
    formats: null,
    usesBorder: false,
    elevation: 0.35,
    defaults: { depth: 2.4, lineWidth: 1.2, lineHeight: 1.2, margin: 0.4, withStand: false, withHole: false, holeDiameter: 4, ...PAPER },
    opening: { ...PAPER, colorB: line },
    groups: [
      {
        label: "Figuras",
        open: true,
        fields: [
          field("depth", "Espessura", [1.6, 6, 0.2]),
          ...lineFields,
          field("margin", "Beirada clara em volta", [0, 4, 0.2], "Zero deixa a linha rente ao corte."),
          { kind: "toggle", key: "withStand", label: "Com pezinho para ficar em pé", hint: "Cada figura ganha um encaixe e uma base: pinta e depois brinca." },
          { kind: "toggle", key: "withHole", label: "Com furo para argola", hint: "Vira chaveiro ou enfeite de mochila." },
          field("holeDiameter", "Diâmetro do furo", [2.5, 8, 0.5], undefined, { when: (params) => on(params, "withHole") }),
        ],
      },
      colors(),
    ],
    defaultDesign: (font, text) => ({ format: { kind: "square", size: 170 }, objects: arrange([...figureObjects(keys), textAt(font, text, 0, 0, 20)], 3), border: noBorder }),
    printNotes: ["Cada figura vai solta no arquivo: apague no fatiador as que não quiser.", "No editor, em Figuras, há figuras de todos os temas para trocar ou misturar.", INK_NOTE, NO_SUPPORT],
    layouts: [
      { label: "Três por fileira", apply: (design) => ({ ...design, objects: arrange(design.objects, 3) }) },
      { label: "Duas por fileira", apply: (design) => ({ ...design, objects: arrange(design.objects, 2) }) },
      { label: "Só a primeira, grande", apply: (design) => ({ ...design, objects: arrange([design.objects.find((object) => !isText(object)), design.objects.find(isText)].filter((object) => object !== undefined), 1, 130, 160) }) },
      { label: "Sem o nome", apply: (design) => ({ ...design, objects: arrange(design.objects.filter((object) => !isText(object)), 3) }) },
    ],
    build(design, params) {
      const width = num(params, "lineWidth");
      const depth = num(params, "depth");
      const top = depth + num(params, "lineHeight");
      const margin = width / 2 + num(params, "margin");
      const solid = solidRegion(design);
      if (!solid.length) return { objects: [], warnings: [EMPTY], ground: 0 };
      // Letra vizinha de letra fica solta sem um fundo que junte as duas.
      const words = design.objects.filter(isText).flatMap(solidOutline);
      const whole = fillSmall(unite(offset(solid, margin), offset(offset(words, margin + 4), -2)));
      const lines = drawingLines(design, solid, width);
      const pieces = [...whole].sort((a, b) => area([b]) - area([a]));
      const objects: BuiltObject[] = [];
      const bases: BuiltObject[] = [];
      for (const piece of pieces) {
        let body: Poly[] = [piece];
        const drawn = intersect(lines, body);
        if (on(params, "withStand")) {
          const { foot, base } = footOf(body, depth);
          body = unite(body, foot);
          bases.push(base);
        }
        let hole: Poly[] = [];
        if (on(params, "withHole")) {
          const ring = topTab([piece], num(params, "holeDiameter"));
          hole = ring.hole;
          body = unite(body, ring.tab);
        }
        objects.push({
          name: "Figura",
          slabs: clean([
            { part: "Figura", color: "a", region: subtract(body, hole), z0: 0, z1: depth },
            { part: "Linhas", color: "b", region: subtract(drawn, hole.length ? offset(hole, 0.8) : []), z0: depth, z1: top },
          ]),
        });
      }
      const flat = objects.flatMap((object) => object.slabs);
      const bounds = boundsOf(union(flat.flatMap((slab) => slab.region)))!;
      const tiny = pieces.filter((piece) => area([piece]) < 60).length;
      return {
        objects: [...objects, ...bases],
        warnings: tiny ? [`${plural(tiny, "pedaço ficou solto e pequeno", "pedaços ficaram soltos e pequenos")} demais. Aproxime do resto do desenho.`] : [],
        flat,
        size: { width: bounds.maxX - bounds.minX, height: bounds.maxY - bounds.minY, depth: top },
        ground: bounds.minY - (bases.length ? 1.2 : 0),
      };
    },
  };
}

export const coloringSafari = figureSet("safari", "#5A3920", "Safári para colorir", "Leão, elefante, girafa, macaco, zebra e hipopótamo soltos, com o nome da criança.");
export const coloringDinos = figureSet("dino", "#1F5C3F", "Dinossauros para colorir", "Seis dinossauros soltos para pintar, um deles saindo do ovo, e o nome da criança.");
export const coloringFarm = figureSet("farm", "#7A2E1D", "Fazendinha para colorir", "Vaca, porco, ovelha, galinha, pato e celeiro soltos para pintar.");
export const coloringSea = figureSet("sea", "#173B7A", "Fundo do mar para colorir", "Peixe, polvo, baleia, tartaruga, caranguejo e estrela soltos para pintar.");
export const coloringFruits = figureSet("fruit", "#B3202C", "Frutinhas para colorir", "Seis frutas sorridentes, soltas, para pintar e brincar de feira.");
export const coloringSpace = figureSet("space", "#2C2F5B", "Espaço para colorir", "Foguete, astronauta, planeta, disco voador, estrela e lua soltos para pintar.");
export const coloringVehicles = figureSet("wheels", "#1D1D21", "Veículos para colorir", "Carro, ônibus, avião, trem, barco e trator soltos para pintar.");
export const coloringKingdom = figureSet("realm", "#6B49D6", "Reino encantado para colorir", "Castelo, princesa, cavaleiro, dragão, unicórnio e coroa soltos para pintar.");

// ---- Tabuleiro de encaixe ----

export const coloringBoard: StudioModel = {
  label: "Tabuleiro de encaixe para pintar",
  summary: "As figuras saem do tabuleiro para pintar e voltam cada uma para o seu lugar.",
  formats: ["square", "rectangle", "cloud", "circle"],
  usesBorder: false,
  elevation: 0.25,
  defaults: { floor: 1.6, wellDepth: 2.4, pieceDepth: 4, clearance: 0.4, lineWidth: 1.2, lineHeight: 1, colorA: "#FFFFFF", colorB: "#1D1D21", colorC: "#7FC8F0" },
  opening: { colorA: "#FFFFFF", colorB: "#173B7A", colorC: "#7FC8F0" },
  groups: [
    {
      label: "Tabuleiro",
      open: true,
      fields: [
        field("floor", "Fundo do tabuleiro", [0.8, 4, 0.2]),
        field("wellDepth", "Fundura do encaixe", [1, 5, 0.2]),
        field("pieceDepth", "Espessura das figuras", [2, 10, 0.2], "Mais que a fundura, para dar pega."),
        field("clearance", "Folga do encaixe", [0.2, 1, 0.05], "Presa, aumente."),
        ...lineFields,
      ],
    },
    { label: "Cores", open: true, fields: [...colorFields(["Cor das figuras", "O que se pinta. Use clara."], ["Cor da linha", "O contorno e o nome."]), { kind: "color", key: "colorC", label: "Cor do tabuleiro", hint: "A base." } as Field] },
  ],
  defaultDesign: (font, text) => ({
    format: { kind: "square", size: 170 },
    objects: [
      ...["lion", "octopus", "trex", "duck"].map((key, i) => figureAt(key, i % 2 ? 40 : -40, i < 2 ? 45 : -21, figureFit(key, 66, 56))),
      textAt(font, text, 0, -67, fitText(text, 130, 17)),
    ],
    border: noBorder,
  }),
  printNotes: ["O texto fica em relevo no tabuleiro; todo o resto vira figura solta com o seu encaixe.", INK_NOTE, "Figura pequena é risco para criança com menos de 3 anos.", NO_SUPPORT],
  build(design, params) {
    const outline = formatOutline(design);
    const width = num(params, "lineWidth");
    const floor = num(params, "floor");
    const deep = floor + num(params, "wellDepth");
    const thick = num(params, "pieceDepth");
    const line = num(params, "lineHeight");
    const drawing = { ...design, objects: design.objects.filter((object) => !isText(object)) };
    const words = design.objects.filter(isText).flatMap(solidOutline);
    const solid = solidRegion(drawing);
    const pieces = fillSmall(offset(solid, width / 2));
    const wells = offset(pieces, num(params, "clearance"));
    const lines = visibleLines(drawing, solid, width);
    const outside = area(subtract(offset(wells, 1.6), outline)) > 1;
    const board: Slab[] = [
      { part: "Tabuleiro", color: "c", region: outline, z0: 0, z1: floor },
      { part: "Tabuleiro", color: "c", region: subtract(outline, wells), z0: floor, z1: deep },
      { part: "Nome", color: "b", region: subtract(intersect(words, outline), offset(wells, 0.6)), z0: deep, z1: deep + line },
    ];
    const loose: BuiltObject[] = pieces.map((piece) => ({
      name: "Figura",
      shiftZ: floor,
      slabs: clean([
        { part: "Figura", color: "a", region: [piece], z0: 0, z1: thick },
        { part: "Linhas", color: "b", region: intersect(lines, [piece]), z0: thick, z1: thick + line },
      ]),
    }));
    const lifted = loose.flatMap((object) => object.slabs.map((slab) => ({ ...slab, z0: slab.z0 + floor, z1: slab.z1 + floor })));
    return {
      objects: [{ name: "Tabuleiro", slabs: clean(board) }, ...loose],
      warnings: [...(pieces.length ? [] : [EMPTY]), ...(outside ? ["Uma figura encosta na beira do tabuleiro ou passa dela. Traga para dentro."] : [])],
      flat: [...clean(board), ...lifted],
      ground: boundsOf(outline)!.minY,
    };
  },
};

// ---- Quebra-cabeça para colorir ----

export const coloringPuzzle: StudioModel = {
  label: "Quebra-cabeça para colorir",
  summary: "Pinte a cena, separe as peças e monte de novo na bandeja.",
  formats: ["rectangle", "square"],
  usesBorder: false,
  defaults: { columns: 4, rows: 3, depth: 3, lineWidth: 1.2, lineHeight: 0.8, gap: 0.3, withTray: true, ...PAPER, colorC: "#F2B632" },
  opening: { ...PAPER, colorC: "#F2B632" },
  groups: [
    {
      label: "Peças",
      open: true,
      fields: [
        field("columns", "Colunas", [2, 8, 1], undefined, { unit: "" }),
        field("rows", "Linhas", [2, 8, 1], undefined, { unit: "" }),
        field("depth", "Espessura", [2, 8, 0.2]),
        ...lineFields,
        field("gap", "Folga entre as peças", [0.15, 0.8, 0.05], "Presas, aumente."),
        { kind: "toggle", key: "withTray", label: "Incluir bandeja" },
      ],
    },
    { label: "Cores", open: true, fields: [...colorFields(["Cor das peças", "O que se pinta. Use clara."], ["Cor da linha", "O desenho."]), { kind: "color", key: "colorC", label: "Cor da bandeja", hint: "A moldura onde se monta.", when: (params) => on(params, "withTray") } as Field] },
  ],
  defaultDesign: (font, text) => {
    return {
      format: { kind: "rectangle", size: 164 },
      objects: [
        iconAt("sun", 62, 32, 24),
        iconAt("cloud", -58, 34, 30),
        ball(-38, -126, 190),
        ball(52, -128, 180),
        standing("tree", -62, -34, 36, 56),
        standing("giraffe", 6, -38, 62, 76),
        standing("elephant", -28, -46, 52, 50),
        standing("lion", 53, -46, 48, 56),
        textAt(font, text, -10, 37, fitText(text, 46, 12)),
      ],
      border: noBorder,
    };
  },
  printNotes: ["As peças saem montadas, separadas só pela folga. Pé de elefante cola umas nas outras: ligue a compensação no fatiador.", INK_NOTE, "Peça pequena é risco para criança com menos de 3 anos."],
  build(design, params) {
    const outline = formatOutline(design);
    const bounds = boundsOf(outline)!;
    const [columns, rows] = [Math.round(num(params, "columns")), Math.round(num(params, "rows"))];
    const width = num(params, "lineWidth");
    const depth = num(params, "depth");
    const cuts = jigsawCuts(bounds, columns, rows, num(params, "gap"));
    const drawn = intersect(solidRegion(design), outline);
    const frame = subtract(outline, offset(outline, -width * 1.2));
    const lines = subtract(unite(intersect(drawingLines(design, drawn, width), outline), frame), cuts);
    const objects: BuiltObject[] = [
      {
        name: "Quebra-cabeça",
        shiftZ: 0,
        slabs: clean([
          { part: "Peças", color: "a", region: subtract(outline, cuts), z0: 0, z1: depth },
          { part: "Linhas", color: "b", region: lines, z0: depth, z1: depth + num(params, "lineHeight") },
        ]),
      },
    ];
    if (on(params, "withTray")) {
      const inside = offset(outline, 0.6);
      const rim = offset(inside, 3.4);
      objects.push({
        name: "Bandeja",
        shiftZ: -1.6,
        slabs: clean([
          { part: "Bandeja", color: "c", region: rim, z0: 0, z1: 1.6 },
          { part: "Bandeja", color: "c", region: subtract(rim, inside), z0: 1.6, z1: 1.6 + depth },
        ]),
      });
    }
    const small = Math.min((bounds.maxX - bounds.minX) / columns, (bounds.maxY - bounds.minY) / rows) < 15;
    return { objects, warnings: [...(drawn.length ? [] : [EMPTY]), ...(small ? ["As peças ficaram pequenas demais para o encaixe segurar. Diminua as linhas e colunas."] : [])], ground: bounds.minY - 4 };
  },
};

// ---- Mandala ----

type Petal = "leaf" | "round" | "drop" | "arch" | "ball";
/** Uma volta de pétalas: de que raio a que raio, em fração da mandala. */
interface Turn { petal: Petal; from: number; to: number; /** Largura, em fração do espaço de cada pétala. */ wide: number; half?: boolean; inner?: number; bead?: number }

/** Da volta de fora para a de dentro: cada uma cobre a base da anterior. */
const MANDALAS: Turn[][] = [
  [
    { petal: "leaf", from: 0.5, to: 1, wide: 1.02, half: true, inner: 0.62 },
    { petal: "round", from: 0.44, to: 0.86, wide: 1, inner: 0.6, bead: 0.07 },
    { petal: "leaf", from: 0.28, to: 0.66, wide: 1.06, half: true, inner: 0.56 },
    { petal: "drop", from: 0.16, to: 0.48, wide: 1.1 },
  ],
  [
    { petal: "ball", from: 0.86, to: 1, wide: 0.72, half: true },
    { petal: "arch", from: 0.5, to: 0.92, wide: 1.02, inner: 0.66, bead: 0.06 },
    { petal: "leaf", from: 0.34, to: 0.74, wide: 0.8, half: true },
    { petal: "round", from: 0.2, to: 0.56, wide: 1.04, inner: 0.55 },
  ],
  [
    { petal: "drop", from: 0.55, to: 1, wide: 1.04, inner: 0.64, bead: 0.05 },
    { petal: "drop", from: 0.42, to: 0.82, wide: 0.92, half: true, inner: 0.55 },
    { petal: "ball", from: 0.44, to: 0.6, wide: 0.92 },
    { petal: "leaf", from: 0.16, to: 0.5, wide: 1.1, half: true },
  ],
  [
    { petal: "round", from: 0.6, to: 1, wide: 1.06, inner: 0.7 },
    { petal: "leaf", from: 0.46, to: 0.94, wide: 0.56 },
    { petal: "arch", from: 0.36, to: 0.72, wide: 1.02, half: true, inner: 0.58 },
    { petal: "round", from: 0.18, to: 0.5, wide: 1.06, inner: 0.5 },
  ],
];

/** Pétala em pé, com a base e a ponta sobre o eixo y. */
function petalShape(kind: Petal, from: number, to: number, half: number): Poly[] {
  if (kind === "ball") return circle(Math.min(to - from, half * 2), 0, (from + to) / 2);
  const steps = 48;
  const side: Point[] = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const wide =
      kind === "leaf" ? Math.sin(Math.PI * t) ** 1.15 : kind === "drop" ? Math.sin(Math.PI * t ** 1.8) ** 0.85 : kind === "round" ? Math.sin(Math.PI * t ** 1.5) ** 0.6 : t < 0.62 ? 0.75 + t * 0.4 : Math.sqrt(1 - ((t - 0.62) / 0.38) ** 2) ** 0.8;
    return [Math.max(0, wide) * half, from + (to - from) * t];
  });
  const back = side.map(([x, y]) => [-x, y] as Point).reverse();
  // Base e ponta que terminam em bico repetem o ponto: fica um só.
  const ringPoints = [...side, ...back].filter(([x, y], i, all) => i === 0 || Math.hypot(x - all[i - 1][0], y - all[i - 1][1]) > 0.01);
  return union([normalize(ringPoints)]);
}

/** Onde três linhas se encontram sobra um vão que o bico não abre nem a caneta alcança: fecha, e tira lasca solta. */
const tidy = (lines: Poly[], width: number): Poly[] =>
  union(lines)
    .filter((poly) => area([poly]) > width * width)
    .map((poly) => ({ outer: poly.outer, holes: poly.holes.filter((hole) => area([normalize(hole)]) > 2.5 * width * width) }));

/** As linhas de uma pilha de áreas, da de trás para a da frente: a de cima esconde a de baixo. */
function stackLines(stack: Poly[][], width: number): Poly[] {
  let covered: Poly[] = [];
  const lines: Poly[] = [];
  for (const region of [...stack].reverse()) {
    lines.push(...subtract(stroke(region, width), covered));
    covered = unite(covered, offset(region, -width / 2));
  }
  return tidy(lines, width);
}

export const coloringMandala: StudioModel = {
  label: "Mandala para colorir",
  summary: "Mandala de pétalas com a inicial ou um desenho no centro. Troque o modelo e o número de pétalas.",
  formats: null,
  usesBorder: false,
  elevation: 0.35,
  defaults: { diameter: 150, style: 1, petals: 10, depth: 2, lineWidth: 1.2, lineHeight: 1, trimmed: true, ...PAPER },
  groups: [
    {
      label: "Mandala",
      open: true,
      fields: [
        field("style", "Modelo", [1, MANDALAS.length, 1], "São quatro desenhos diferentes.", { unit: "" }),
        field("petals", "Pétalas", [6, 16, 1], undefined, { unit: "" }),
        field("diameter", "Diâmetro", [70, 240, 5]),
        field("depth", "Espessura da placa", [1.2, 5, 0.2]),
        ...lineFields,
        { kind: "toggle", key: "trimmed", label: "Recortar no contorno das pétalas", hint: "Desligado, a placa fica redonda." },
      ],
    },
    colors(["Cor da placa", "O que se pinta. Use clara."]),
  ],
  defaultDesign: (_font, text) => ({
    format: { kind: "circle", size: 150 },
    objects: [textAt({ name: "Titan One", url: "/fonts/personalizados/TitanOne-Regular.ttf" }, [...text.trim()][0]?.toUpperCase() ?? "M", 0, 0, 24)],
    border: noBorder,
  }),
  rename: (design, name) => ({ ...design, objects: design.objects.map((object) => (isText(object) && [...object.text].length === 1 ? { ...object, text: [...name][0]?.toUpperCase() ?? object.text } : object)) }),
  opening: { ...PAPER, colorB: "#4E3390" },
  printNotes: ["O que estiver no centro abre espaço para si: inicial, nome curto, ícone ou figura.", INK_NOTE, NO_SUPPORT],
  build(design, params) {
    const radius = num(params, "diameter") / 2;
    const width = num(params, "lineWidth");
    const depth = num(params, "depth");
    const count = Math.round(num(params, "petals"));
    const turns = MANDALAS[Math.min(MANDALAS.length, Math.max(1, Math.round(num(params, "style")))) - 1];
    const stack: Poly[][] = [];
    let last: Poly[][] = [];
    for (const turn of turns) {
      const half = Math.min(turn.to - turn.from, Math.tan(Math.PI / count) * (turn.from + (turn.to - turn.from) * 0.62) * turn.wide) * radius;
      const petal = petalShape(turn.petal, turn.from * radius, turn.to * radius, half);
      const bounds = boundsOf(petal)!;
      const middle = bounds.minY + (bounds.maxY - bounds.minY) * 0.6;
      const inner = turn.inner && half * turn.inner > width * 1.6 ? transform(transform(petal, 1, 0, 0, -middle), turn.inner, 0, 0, middle) : [];
      const bead = turn.bead && half * 2 * turn.inner! > turn.bead * radius * 2 + width * 3 ? circle(turn.bead * radius * 2, 0, middle + (bounds.maxY - bounds.minY) * 0.06) : [];
      const spin = (polys: Poly[], i: number) => transform(polys, 1, ((i + (turn.half ? 0.5 : 0)) * 360) / count, 0, 0);
      // Pétalas vizinhas se encontram no meio do caminho; sem o corte, a última cobriria a primeira.
      const slice = Math.PI / count;
      const wedge: Poly[] = [{ outer: [[0, 0], [Math.sin(slice) * radius * 2, Math.cos(slice) * radius * 2], [-Math.sin(slice) * radius * 2, Math.cos(slice) * radius * 2]], holes: [] }];
      const own = intersect(petal, wedge);
      const petals = Array.from({ length: count }, (_, i) => spin(own, i));
      stack.push(...petals);
      if (inner.length) stack.push(Array.from({ length: count }, (_, i) => spin(inner, i)).flat());
      if (bead.length) stack.push(Array.from({ length: count }, (_, i) => spin(bead, i)).flat());
      last = petals;
    }
    const solid = solidRegion(design);
    const heart = boundsOf(solid);
    const reach = heart ? Math.max(...solid.flatMap((poly) => poly.outer.map(([x, y]) => Math.hypot(x, y)))) + 3 + width : 0;
    const hub = Math.max(radius * 0.2, Math.min(reach, radius * 0.8));
    stack.push(circle(hub * 2 + width * 2 + 5), circle(hub * 2));
    const edge = last.length ? union(stack.flat()) : [];
    const plate = on(params, "trimmed") ? fillSmall(offset(edge, width / 2), Infinity) : circle(radius * 2 + 8);
    const rim = on(params, "trimmed") ? [] : subtract(plate, offset(plate, -width * 1.4));
    const lines = intersect(union([...stackLines(stack, width), ...drawingLines(design, solid, width), ...rim]), plate);
    return {
      objects: [{ name: "Mandala", slabs: clean([{ part: "Placa", color: "a", region: plate, z0: 0, z1: depth }, { part: "Linhas", color: "b", region: lines, z0: depth, z1: depth + num(params, "lineHeight") }]) }],
      warnings: reach > radius * 0.8 ? ["O desenho do centro ficou grande demais para a mandala. Diminua no editor."] : [],
      ground: boundsOf(plate)!.minY,
    };
  },
};

// ---- Nome com texturas ----

/** Uma textura de riscos que enche a letra inteira. `s` é o passo dela, em mm. */
type Texture = (bounds: Bounds, s: number) => Point[][];

const range = (from: number, to: number, step: number) => Array.from({ length: Math.max(0, Math.ceil((to - from) / step) + 1) }, (_, i) => from + i * step);
const arc = (x: number, y: number, radius: number, from = 0, to = Math.PI * 2): Point[] =>
  Array.from({ length: 29 }, (_, i) => [x + Math.cos(from + ((to - from) * i) / 28) * radius, y + Math.sin(from + ((to - from) * i) / 28) * radius]);

const TEXTURES: Texture[] = [
  // Ondas
  (b, s) => range(b.minY - s, b.maxY + s, s).map((y) => range(b.minX, b.maxX, s / 6).map((x) => [x, y + Math.sin((x / s) * Math.PI) * s * 0.3] as Point)),
  // Tijolinhos
  (b, s) =>
    range(b.minY, b.maxY, s * 0.8).flatMap((y, row) => [
      [[b.minX, y], [b.maxX, y]] as Point[],
      ...range(b.minX + (row % 2 ? s * 0.8 : 0), b.maxX, s * 1.6).map((x) => [[x, y], [x, y + s * 0.8]] as Point[]),
    ]),
  // Bolinhas
  (b, s) => range(b.minY, b.maxY, s * 1.05).flatMap((y, row) => range(b.minX + (row % 2 ? s * 0.6 : 0), b.maxX, s * 1.2).map((x) => arc(x, y, s * 0.4))),
  // Escamas
  (b, s) => range(b.minY - s, b.maxY + s, s * 0.6).flatMap((y, row) => range(b.minX - s + (row % 2 ? s * 0.6 : 0), b.maxX + s, s * 1.2).map((x) => arc(x, y, s * 0.6, 0, Math.PI))),
  // Zigue-zague
  (b, s) => range(b.minY - s, b.maxY + s, s).map((y) => range(b.minX, b.maxX + s, s * 0.6).map((x, i) => [x, y + (i % 2 ? s * 0.32 : -s * 0.32)] as Point)),
  // Pétalas
  (b, s) => range(b.minY - s, b.maxY + s, s * 0.9).flatMap((y, row) => range(b.minX - s + (row % 2 ? s * 0.9 : 0), b.maxX + s, s * 1.8).map((x) => arc(x, y, s * 0.9))),
  // Losangos
  (b, s) => {
    const tall = b.maxY - b.minY;
    return range(b.minX - tall, b.maxX + tall, s * 1.2).flatMap((x) => [[[x, b.minY], [x + tall, b.maxY]], [[x, b.maxY], [x + tall, b.minY]]] as Point[][]);
  },
  // Arco-íris
  (b, s) => range(s, Math.hypot(b.maxX - b.minX, b.maxY - b.minY) + s, s * 0.8).map((radius) => arc(b.minX, b.minY, radius, 0, Math.PI / 2)),
];

export const coloringName: StudioModel = {
  label: "Nome para colorir",
  summary: "Cada letra do nome traz uma textura diferente por dentro, para pintar com calma.",
  formats: null,
  usesBorder: false,
  elevation: 0.35,
  defaults: { depth: 2.4, lineWidth: 1, lineHeight: 1, textureStep: 7, spacing: 2, firstTexture: 1, ...PAPER },
  groups: [
    {
      label: "Nome",
      open: true,
      fields: [
        field("spacing", "Espaço entre as letras", [0, 10, 0.5]),
        field("textureStep", "Tamanho dos desenhos", [4, 14, 0.5], "Maior, mais fácil de pintar."),
        field("firstTexture", "Textura da primeira letra", [1, TEXTURES.length, 1], "As outras seguem na ordem: ondas, tijolinhos, bolinhas, escamas, zigue-zague, pétalas, losangos e arco-íris.", { unit: "" }),
        field("depth", "Espessura", [1.6, 6, 0.2]),
        ...lineFields,
      ],
    },
    colors(),
  ],
  defaultDesign: (_font, text) => {
    const font = { name: "Titan One", url: "/fonts/personalizados/TitanOne-Regular.ttf" };
    const size = Math.min(60, 158 / ([...text].length * 0.66 + 0.2));
    return { format: { kind: "rectangle", size: 170 }, objects: [textAt(font, text.toUpperCase(), 0, 0, Math.round(size))], border: noBorder };
  },
  rename: (design, name) => ({ ...design, objects: design.objects.map((object, i) => (i === design.objects.findIndex(isText) && isText(object) ? { ...object, text: name.toUpperCase() } : object)) }),
  printNotes: ["Letra gorda, como a que já vem, deixa mais espaço para pintar.", INK_NOTE, NO_SUPPORT],
  build(design, params) {
    const width = num(params, "lineWidth");
    const depth = num(params, "depth");
    const step = num(params, "textureStep");
    const first = Math.round(num(params, "firstTexture")) - 1;
    const letters = design.objects.filter(isText).flatMap((object) => letterOutlines(object, num(params, "spacing")).map(({ polys }) => polys));
    const others = { ...design, objects: design.objects.filter((object) => !isText(object)) };
    const extra = solidRegion(others);
    const solid = unite(letters.flat(), extra);
    if (!solid.length) return { objects: [], warnings: [EMPTY], ground: 0 };
    const lines: Poly[] = [];
    letters.forEach((letter, i) => {
      const bounds = boundsOf(letter) as Bounds;
      const inside = intersect(strokeLines(TEXTURES[(first + i) % TEXTURES.length](bounds, step), width * 0.8), letter);
      lines.push(...subtract(tidy([...stroke(letter, width), ...inside], width), extra));
    });
    lines.push(...visibleLines(others, extra, width));
    // Um fundo só segura todas as letras juntas.
    const plate = fillSmall(offset(offset(solid, 6), -3.4), 60);
    return {
      objects: [{ name: "Nome", slabs: clean([{ part: "Placa", color: "a", region: plate, z0: 0, z1: depth }, { part: "Linhas", color: "b", region: intersect(union(lines), plate), z0: depth, z1: depth + num(params, "lineHeight") }]) }],
      warnings: plate.length > 1 ? [`O nome sai em ${plate.length} pedaços. Diminua o espaço entre as letras.`] : [],
      ground: boundsOf(plate)!.minY,
    };
  },
};

// ---- Cenas prontas ----

const village = (font: FontRef, text: string): DesignObject[] => [
  ...[[-60, 56, 13], [-42, 62, 10], [-16, 59, 14], [6, 63, 10], [22, 56, 12]].map(([x, y, size]) => iconAt("star", x, y, size)),
  figureAt("crescent", 51, 55, 25),
  ball(-36, -78, 150),
  standing("pine", -62, -8, 26, 42),
  standing("pine", 9, -8, 24, 38),
  ball(46, -92, 150),
  standing("tower", -34, -12, 38, 58),
  standing("pine", 66, -18, 22, 40),
  standing("house", 34, -22, 50, 46),
  ball(-10, -140, 190),
  textAt(font, text, 0, -57, fitText(text, 104, 17)),
];

export const coloringVillage: StudioModel = {
  ...coloringTwo,
  label: "Vila à noite para colorir",
  summary: "Casinhas, pinheiros e lua em duas peças: pinta-se a base e as linhas entram por cima.",
  defaultDesign: (font, text) => ({ format: { kind: "square", size: 160 }, objects: village(font, text), border: noBorder }),
  opening: { colorA: "#FFFFFF", colorB: "#26336B" },
};

export const coloringEaster: StudioModel = {
  ...coloringSunken,
  label: "Cesta de Páscoa para colorir",
  summary: "Coelho, pintinho e cesta de ovos com os espaços rebaixados e o nome da criança.",
  defaultDesign: (font, text) => ({
    format: { kind: "scallop", size: 168 },
    objects: [standing("basket", 0, -18, 82, 76), standing("bunny", -42, -36, 44, 66), standing("chick", 42, -35, 38, 44), figureAt("egg", -7, -26, 23, 12), figureAt("egg", 14, -27, 21, -12), textAt(font, text, 0, -55, fitText(text, 74, 15))],
    border: noBorder,
  }),
  opening: { ...coloringSunken.opening, colorA: "#F4AFC2" },
};
