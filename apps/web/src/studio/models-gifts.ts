/**
 * Presentes, quadros e papelaria: peças com tule, vitral, camadas, arte com fios, colorir em duas
 * partes, imagem em peças de encaixe, letreiros de parede e chaveiros de rosa.
 */
import { designRegion, formatOutline, letterOutlines, newId, objectOutline, qrToPolys, solidRegion, type Design, type DesignObject } from "./design";
import { area, boundsOf, bridges, intersect, normalize, offset, rect, shape, strokeLines, subtract, transform, union, unite, type Bounds, type Point, type Poly } from "./geometry";
import {
  balanceWarnings,
  circle,
  clean,
  colorFields,
  COLORS,
  EMPTY,
  field,
  fillHoles,
  fitText,
  iconAt,
  INLAY,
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
  railBase,
  stand,
  stroke,
  textAt,
  topTab,
  type BuiltObject,
  type Field,
  type Params,
  type Slab,
  type SlabColor,
  type StudioModel,
  visibleLines,
} from "./model-kit";
import { cane, railWidth } from "./models-more";
import { animalFace, leaf, rose } from "./art";

const threeColors = { ...COLORS, colorC: "#E3C9A0" };
const noBorder = { enabled: false, width: 1.6 };
const RING_NOTE = "A argola não vem no arquivo: é de metal, comprada à parte.";
const isText = (object: DesignObject) => object.kind === "text";
const only = (design: Design, keep: (object: DesignObject) => boolean): Design => ({ ...design, objects: design.objects.filter(keep) });
const shapeAt = (kind: Parameters<typeof shape>[0], x: number, y: number, size: number, rotation = 0): DesignObject => ({ id: newId(), kind: "shape", shape: kind, x, y, rotation, size });
const faceAt = (kind: Parameters<typeof animalFace>[0], x: number, y: number, size: number): DesignObject => ({ id: newId(), kind: "svg", name: "Bichinho", polys: animalFace(kind), x, y, rotation: 0, size });
const colorC = (label: string, hint: string): Field => ({ kind: "color", key: "colorC", label, hint });
const middleOf = (bounds: Bounds): Point => [(bounds.minX + bounds.maxX) / 2, (bounds.minY + bounds.maxY) / 2];

// ---- Peças com tule ----

/** Trama fina, só para a tela. */
function tulle(region: Poly[]): Poly[] {
  const bounds = boundsOf(region)!;
  const lines: Point[][] = [];
  for (let x = Math.ceil(bounds.minX / 2.2) * 2.2; x < bounds.maxX; x += 2.2) lines.push([[x, bounds.minY], [x, bounds.maxY]]);
  for (let y = Math.ceil(bounds.minY / 2.2) * 2.2; y < bounds.maxY; y += 2.2) lines.push([[bounds.minX, y], [bounds.maxX, y]]);
  return intersect(strokeLines(lines, 0.3), region);
}

/** Em que camada parar, com camada de 0,2 mm. */
const pauseNote = (height: number) =>
  `Acrescente uma pausa no fatiador na altura de ${height.toFixed(1).replace(".", ",")} mm (camada ${Math.round(height / 0.2) + 1}, com camada de 0,2 mm). Na pausa, estique o tule sobre a peça, prenda com fita nas beiras da mesa e continue.`;

interface FabricOptions {
  label: string;
  summary: string;
  formats: StudioModel["formats"];
  depth: number;
  pause: number;
  border: number;
  /** Quadro: ganha capa e base. */
  stands: boolean;
  /** Furo para fita. */
  hole: boolean;
  design: StudioModel["defaultDesign"];
  opening?: Params;
  notes?: string[];
}

const fabricPiece = (options: FabricOptions): StudioModel => ({
  label: options.label,
  summary: options.summary,
  formats: options.formats,
  usesBorder: false,
  styled: true,
  defaults: { depth: options.depth, pauseAt: options.pause, frameWidth: options.border, thicken: 0.2, ...(options.stands ? { coverDepth: 5, withBase: true, clearance: 0.25 } : {}), ...threeColors },
  groups: [
    {
      label: "Peça",
      open: true,
      fields: [
        field("depth", "Espessura", [1, 6, 0.2]),
        field("pauseAt", "Altura da pausa", [0.4, 2, 0.2], "Onde o tule entra. Mais baixo segura melhor o desenho."),
        field("frameWidth", "Largura da moldura", [2, 16, 0.5]),
        field("thicken", "Engrossar o desenho", [0, 1.5, 0.1], "Traço fino não segura no tule."),
      ],
    },
    ...(options.stands ? [{ label: "Capa e base", fields: [field("coverDepth", "Espessura da capa", [3, 12, 0.5]), field("clearance", "Folga da capa", [0.1, 0.6, 0.05]), { kind: "toggle", key: "withBase", label: "Com base de apoio" } as Field] }] : []),
    { label: "Cores", open: true, fields: [...colorFields(["Cor da moldura", options.stands ? "Moldura, capa e base." : "A borda."], ["Cor do desenho", "O que fica preso no tule."]), colorC("Cor do tule", "Só na tela: o tecido não é impresso.")] },
  ],
  defaultDesign: options.design,
  opening: options.opening,
  printNotes: [...(options.notes ?? []), "Use tule ou organza de furo aberto: o plástico precisa atravessar para colar uma camada na outra.", "Depois de pronta, corte a sobra do tecido rente à moldura.", NO_SUPPORT],
  build(design, params) {
    const outline = formatOutline(design);
    const width = num(params, "frameWidth");
    const inside = offset(outline, -width);
    const pause = num(params, "pauseAt");
    const depth = Math.max(num(params, "depth"), pause + 0.4);
    const bounds = boundsOf(outline)!;
    const eyelet = options.hole ? circle(5, 0, bounds.maxY - width / 2 - 5.5) : [];
    const collar = options.hole ? subtract(circle(10.5, 0, bounds.maxY - width / 2 - 5.5), eyelet) : [];
    const frame = unite(subtract(subtract(outline, inside), eyelet), collar);
    const drawn = subtract(intersect(offset(designRegion(design), num(params, "thicken")), offset(inside, 0.4)), unite(eyelet, collar));
    const own = subtract(drawn, frame);
    const slabs: Slab[] = [{ part: "Moldura", color: "a", region: frame, z0: 0, z1: depth }, ...paint("Desenho", own, 0, depth, design)];
    const objects: BuiltObject[] = [{ name: "Quadro", slabs: clean(slabs), shiftZ: 0 }];
    let ground = bounds.minY;
    if (options.stands) {
      const cover = num(params, "coverDepth");
      const outer = offset(outline, 2);
      const lip = 1.6;
      objects.push({
        name: "Capa",
        slabs: clean([
          { part: "Capa", color: "a", region: subtract(outer, offset(outline, -width + 1)), z0: 0, z1: lip },
          { part: "Capa", color: "a", region: subtract(outer, offset(outline, num(params, "clearance"))), z0: lip, z1: lip + cover },
        ]),
        faceDown: true,
        shiftZ: depth + lip,
      });
      ground = boundsOf(outer)!.minY;
      if (on(params, "withBase")) {
        const base = railBase(railWidth(outer, ground), lip + cover, ground, "a", 46);
        base.lay!.z = depth + lip - (lip + cover) / 2;
        objects.push(base);
        ground = base.lay!.y;
      }
    }
    const cloth: Slab = { part: "Tule", color: "c", region: tulle(subtract(options.stands ? inside : outline, eyelet)), z0: pause, z1: pause + 0.1 };
    const thin = own.filter((part) => area([part]) < 1.2).length;
    return {
      objects,
      ghosts: [{ name: "Tule", slabs: [cloth] }],
      warnings: [...(drawn.length ? [] : [EMPTY]), ...(thin > 0 ? [`${plural(thin, "pedacinho do desenho é", "pedacinhos do desenho são")} pequeno demais para segurar no tule. Engrosse o desenho.`] : [])],
      notes: [pauseNote(pause)],
      flat: [{ ...cloth, z0: -1, z1: 0 }, ...slabs],
      ground,
    };
  },
});

export const fabricFrame = fabricPiece({
  label: "Quadro de tule",
  summary: "O desenho parece flutuar: é impresso direto sobre o tule, com capa na frente e base de apoio.",
  formats: ["portrait", "arch", "square", "circle", "heart"],
  depth: 3,
  pause: 0.8,
  border: 7,
  stands: true,
  hole: false,
  design: (font, text) => ({
    format: { kind: "portrait", size: 120 },
    objects: [
      faceAt("bear", 0, 24, 50),
      ...[["heart", -38, 48, 9], ["heart", 38, 48, 9], ["star", -40, 18, 8], ["star", 40, 18, 8]].map(([icon, x, y, size]) => iconAt(icon as string, x as number, y as number, size as number)),
      textAt(font, text, 0, -26, fitText(text, 92, 28)),
      textAt(font, "12.05.2026", 0, -52, 9.5),
    ],
    border: noBorder,
  }),
  opening: { colorA: "#E9B7BF", colorB: "#FFFFFF", colorC: "#C9A2AB" },
  notes: ["Deixe o quadro contra uma parede clara ou uma luz: o tule some e sobra o desenho."],
});

export const fabricCard = fabricPiece({
  label: "Cartão de visita com tule",
  summary: "Cartão com janela de tecido: as letras ficam presas no tule. Aceita QR code.",
  formats: ["rectangle", "ticket", "pill"],
  depth: 1,
  pause: 0.4,
  border: 2.4,
  stands: false,
  hole: false,
  design: (font, text) => ({
    format: { kind: "rectangle", size: 88 },
    objects: [textAt(font, text, 0, 7, fitText(text, 74, 16)), textAt(NUMBER_FONT, "@suamarca", 0, -11, 6.6), iconAt("heart", -29, -11, 6), iconAt("heart", 29, -11, 6)],
    border: noBorder,
  }),
  opening: { colorA: "#A92F55", colorB: "#FFFFFF", colorC: "#8A4A63" },
});

export const fabricBookmark = fabricPiece({
  label: "Marcador de página com tule",
  summary: "Tira de tule com o desenho preso nela, moldura fina e furo para fita.",
  formats: ["strip"],
  depth: 1,
  pause: 0.4,
  border: 2.2,
  stands: false,
  hole: true,
  design: (font, text) => ({
    format: { kind: "strip", size: 44 },
    objects: [
      iconAt("moon", 0, 41, 22, 14),
      iconAt("star", 11, 28, 6),
      iconAt("star", -13, 27, 5),
      textAt(font, text, 0, -10, fitText(text, 62, 21), { rotation: 90 }),
      iconAt("butterfly", 0, -56, 26),
    ],
    border: noBorder,
  }),
  opening: { colorA: "#1D1D21", colorC: "#8C8C97" },
});

// ---- Marcador vitral ----

export const stainedBookmark: StudioModel = {
  label: "Marcador vitral",
  summary: "Base translúcida fina com contornos pretos, como vitral. A luz da página passa pelas cores.",
  formats: ["strip"],
  usesBorder: false,
  styled: true,
  defaults: { baseDepth: 0.4, glassDepth: 0.4, leadWidth: 1.2, leadHeight: 0.6, rays: 9, hole: true, ...threeColors, colorP: "#F2C94C" },
  groups: [
    {
      label: "Vitral",
      open: true,
      fields: [
        field("leadWidth", "Largura do contorno", [0.8, 3, 0.1]),
        field("leadHeight", "Altura do contorno", [0.4, 1.6, 0.2]),
        field("rays", "Raios no fundo", [0, 20, 1], "Dividem o fundo em gomos. Zero tira.", { unit: "" }),
        field("baseDepth", "Espessura da base translúcida", [0.2, 1, 0.1]),
        field("glassDepth", "Espessura das cores", [0.2, 0.8, 0.2]),
        { kind: "toggle", key: "hole", label: "Furo para fita" },
      ],
    },
    { label: "Cores", open: true, fields: [...colorFields(["Cor do contorno", "O chumbo do vitral."], ["Cor das figuras", "Prefira filamento translúcido."]), colorC("Cor do fundo", "A base. Translúcida ou natural."), { kind: "color", key: "colorP", label: "Cor dos gomos", hint: "Um gomo sim, outro não." }] },
  ],
  defaultDesign: () => ({
    format: { kind: "strip", size: 50 },
    objects: [iconAt("sun", 0, 46, 34), iconAt("butterfly", 0, 6, 31, 12), iconAt("tulip", -11, -44, 24, 8), iconAt("tulip", 11, -56, 24, -8), iconAt("leaf", 13, -28, 12, 20)],
    border: noBorder,
  }),
  opening: { colorA: "#1D1D21", colorB: "#D8436E", colorC: "#BFE3F2", colorP: "#F6D365" },
  printNotes: ["Fica mais bonito com filamento translúcido (PETG ou PLA transparente colorido).", "Imagem importada em várias cores entra com as cores dela.", "Peça fina: solte da mesa só depois de esfriar.", NO_SUPPORT],
  build(design, params) {
    const outline = formatOutline(design);
    const bounds = boundsOf(outline)!;
    const width = num(params, "leadWidth");
    const eye = on(params, "hole") ? circle(5, 0, bounds.maxY - 7) : [];
    const plate = subtract(outline, eye);
    const drawn = intersect(designRegion(design), offset(outline, -1));
    const rays = Math.round(num(params, "rays"));
    // Os raios partem do primeiro objeto, que costuma ser o sol ou a flor de cima.
    const first = design.objects[0];
    const [cx, cy] = first ? [first.x, first.y] : [0, bounds.maxY * 0.5];
    const tip = (angle: number): Point => [cx + Math.cos(angle) * 400, cy + Math.sin(angle) * 400];
    const angles = Array.from({ length: rays * 2 }, (_, i) => (i / (rays * 2)) * Math.PI * 2 + 0.12);
    const wedges = rays ? angles.filter((_, i) => i % 2 === 0).map((angle, i): Poly => ({ outer: [[cx, cy], tip(angle), tip(angles[i * 2 + 1])], holes: [] })) : [];
    const lines = rays ? intersect(strokeLines(angles.map((angle) => [[cx, cy], tip(angle)]), width * 0.8), subtract(outline, drawn)) : [];
    const lead = subtract(union([...subtract(outline, offset(outline, -width * 1.3)), ...(eye.length ? offset(eye, width * 1.2) : []), ...visibleLines(design, drawn, width), ...lines]), eye);
    const glass = subtract(intersect(wedges, plate), drawn);
    const base = num(params, "baseDepth");
    const top = base + num(params, "glassDepth");
    const lit = subtract(drawn, eye);
    const slabs: Slab[] = [
      { part: "Base", color: "c", region: plate, z0: 0, z1: base },
      { part: "Fundo", color: "c", region: subtract(plate, [...glass, ...lit]), z0: base, z1: top },
      { part: "Gomos", color: "p", region: glass, z0: base, z1: top },
      ...paint("Figuras", lit, base, top, design),
      { part: "Contorno", color: "a", region: intersect(lead, outline), z0: top, z1: top + num(params, "leadHeight") },
    ];
    return { objects: [{ name: "Marcador", slabs: clean(slabs) }], warnings: drawn.length ? [] : ["Não há desenho sobre o marcador."], ground: bounds.minY };
  },
};

// ---- Marcador dupla face ----

export const doubleBookmark: StudioModel = {
  label: "Marcador dupla face",
  summary: "O desenho e a estampa aparecem dos dois lados, embutidos: sai liso na frente e no verso.",
  formats: ["strip"],
  usesBorder: false,
  styled: true,
  defaults: { core: 0.4, inlay: 0.4, hole: true, holeDiameter: 5, ...COLORS, ...PATTERN_DEFAULTS },
  groups: [
    {
      label: "Marcador",
      open: true,
      fields: [
        field("inlay", "Espessura de cada face", [0.2, 0.8, 0.1], "Duas camadas de 0,2 mm já dão cor cheia."),
        field("core", "Miolo entre as faces", [0.2, 1.2, 0.1], "Impede que a cor de um lado apareça no outro."),
        { kind: "toggle", key: "hole", label: "Furo para fita" },
        field("holeDiameter", "Diâmetro do furo", [3, 10, 0.5], undefined, { when: (params) => on(params, "hole") }),
      ],
    },
    patternGroup(),
    { label: "Cores", open: true, fields: colorFields(["Cor do marcador", "O fundo das duas faces."], ["Cor do desenho", "O nome e o filete."]) },
  ],
  defaultDesign: (font, text) => ({
    format: { kind: "strip", size: 40 },
    objects: [textAt(font, text, 0, -10, fitText(text, 88, 24), { rotation: 90 }), iconAt("flower", 0, 41, 15)],
    border: noBorder,
  }),
  printNotes: ["A primeira camada já tem o desenho do verso: limpe bem a mesa.", "O verso sai com a textura da mesa; a frente, com a do bico.", NO_SUPPORT],
  build(design, params) {
    const outline = formatOutline(design);
    const bounds = boundsOf(outline)!;
    const diameter = num(params, "holeDiameter");
    const hole = on(params, "hole") ? circle(diameter, 0, bounds.maxY - diameter / 2 - 4.5) : [];
    const plate = subtract(outline, hole);
    const drawn = subtract(intersect(designRegion(design), offset(outline, -3)), offset(hole, 1.4));
    const frame = subtract(subtract(offset(outline, -1.2), offset(outline, -2.2)), offset(hole, 1));
    const marks = unite(drawn, frame);
    const print = patternRegion(subtract(offset(outline, -2.8), offset(hole, 1.4)), params, drawn);
    const [inlay, core] = [num(params, "inlay"), num(params, "core")];
    const top = inlay + core;
    const body = subtract(plate, [...marks, ...print]);
    const slabs: Slab[] = [
      { part: "Marcador", color: "a", region: mirror(body), z0: 0, z1: inlay },
      { part: "Estampa", color: "p", region: mirror(print), z0: 0, z1: inlay },
      ...paint("Desenho", marks, 0, inlay, design).map((slab): Slab => ({ ...slab, region: mirror(slab.region) })),
      { part: "Marcador", color: "a", region: plate, z0: inlay, z1: top },
      { part: "Marcador", color: "a", region: body, z0: top, z1: top + inlay },
      { part: "Estampa", color: "p", region: print, z0: top, z1: top + inlay },
      ...paint("Desenho", marks, top, top + inlay, design),
    ];
    return { objects: [{ name: "Marcador", slabs: clean(slabs) }], warnings: drawn.length ? [] : ["Não há desenho sobre o marcador."], flat: slabs.slice(4), ground: bounds.minY };
  },
};

// ---- Topo de bolo com brilho ----

export const glitterTopper: StudioModel = {
  label: "Topo de bolo com brilho",
  summary: "Globo redondo com janela de acetato e purpurina atrás, o nome atravessado e a idade no alto.",
  formats: ["circle", "scallop", "heart", "star"],
  usesBorder: true,
  styled: true,
  defaults: { rim: 6, chamber: 3, window: 0.4, reliefHeight: 1.2, stickLength: 70, ...threeColors, colorP: "#D4AF37" },
  groups: [
    {
      label: "Globo",
      open: true,
      fields: [
        field("rim", "Largura do aro", [4, 14, 0.5]),
        field("chamber", "Espaço da purpurina", [1.6, 8, 0.2], "Da tampa de trás até o acetato."),
        field("window", "Espessura do acetato", [0.1, 1, 0.1]),
        field("reliefHeight", "Altura das letras", [0.6, 3, 0.2]),
        field("stickLength", "Comprimento das hastes", [30, 120, 5]),
      ],
    },
    { label: "Cores", open: true, fields: [...colorFields(["Cor do aro", "O globo, as hastes e o contorno das letras."], ["Cor das letras", "O nome e a idade."]), colorC("Cor do brilho", "Só na tela: a purpurina não é impressa."), { kind: "color", key: "colorP", label: "Segunda cor do brilho", hint: "Só na tela." }] },
  ],
  defaultDesign: (font, text) => ({ format: { kind: "circle", size: 108 }, objects: [textAt(font, text, 0, -14, fitText(text, 172, 62)), textAt(font, "3", 35, 42, 40)], border: { enabled: true, width: 3 } }),
  opening: { colorC: "#F3C6D6", colorP: "#FFFFFF" },
  printNotes: ["Recorte o acetato pelo rebaixo de trás da frente. Ponha a purpurina, feche com a tampa das hastes e cole.", "Purpurina comum não vai no alimento: a peça fica fechada e só a haste encosta no bolo.", NO_SUPPORT],
  build(design, params) {
    const outline = formatOutline(design);
    const rim = num(params, "rim");
    const inside = offset(outline, -rim);
    const drawn = designRegion(design);
    const contour = fillHoles(offset(drawn, design.border.enabled ? design.border.width : 1.6));
    const reach = unite(outline, contour);
    const chamber = num(params, "chamber");
    const film = num(params, "window");
    const plate = 1.6;
    const back = 1.6;
    // A frente imprime virada para cima; o aro de trás desce em volta do acetato e da purpurina.
    const front = unite(subtract(outline, inside), contour);
    const bounds = boundsOf(outline)!;
    const spread = (bounds.maxX - bounds.minX) * 0.2;
    const stick = 4;
    const bottom = bounds.minY - num(params, "stickLength");
    const sticks = [-spread, spread].map((x) => ({ outer: [[x - stick / 2, 0], [x - stick / 2, bottom + 5], [x, bottom], [x + stick / 2, bottom + 5], [x + stick / 2, 0]] as Point[], holes: [] }));
    const wall = subtract(outline, offset(outline, -2.4));
    const tray: Slab[] = [
      { part: "Trás", color: "a", region: unite(outline, sticks), z0: 0, z1: back },
      { part: "Trás", color: "a", region: wall, z0: back, z1: back + chamber + film },
      { part: "Trás", color: "a", region: subtract(offset(outline, -2.3), inside), z0: back, z1: back + chamber },
    ];
    const face: Slab[] = [{ part: "Frente", color: "a", region: front, z0: 0, z1: plate }, ...paint("Letras", drawn, plate, plate + num(params, "reliefHeight"), design)];
    const at = back + chamber + film;
    const sparkle = patternRegion(inside, { pattern: "confetti", patternScale: 0.55, patternTile: "" });
    const floating = front.length > 1 ? [`A frente sai em ${front.length} pedaços. O nome precisa alcançar o aro: aumente-o ou engrosse a borda.`] : [];
    return {
      objects: [{ name: "Frente", slabs: clean(face), shiftZ: at }, { name: "Trás com hastes", slabs: clean(tray) }],
      ghosts: [{ name: "Brilho", slabs: [{ part: "Brilho", color: "c", region: inside, z0: back, z1: at - 0.5 }, { part: "Brilho", color: "p", region: sparkle, z0: at - 0.5, z1: at - 0.2 }] }],
      warnings: floating,
      flat: [
        { part: "Trás", color: "a", region: sticks, z0: -3, z1: -2 },
        { part: "Brilho", color: "c", region: inside, z0: -2, z1: -1 },
        { part: "Brilho", color: "p", region: sparkle, z0: -1, z1: 0 },
        ...face,
      ],
      ground: Math.min(bottom, boundsOf(reach)!.minY),
    };
  },
};

// ---- Enfeite de biscoito ----

export const cookieOrnament: StudioModel = {
  label: "Enfeite com cara de biscoito",
  summary: "Qualquer desenho vira biscoito decorado: massa de borda arredondada e glacê por cima.",
  formats: null,
  usesBorder: true,
  styled: true,
  defaults: { depth: 4, icing: 1.8, icingHeight: 1.2, holeDiameter: 3.5, ...COLORS },
  groups: [
    { label: "Biscoito", open: true, fields: [field("depth", "Espessura da massa", [2.4, 8, 0.2]), field("icing", "Largura do glacê", [0.8, 4, 0.2]), field("icingHeight", "Altura do glacê", [0.4, 2.4, 0.2]), field("holeDiameter", "Furo do cordão", [2, 6, 0.5])] },
    { label: "Cores", open: true, fields: colorFields(["Cor da massa", "O biscoito."], ["Cor do glacê", "As linhas."]) },
  ],
  defaultDesign: () => ({
    format: { kind: "square", size: 90 },
    objects: [
      shapeAt("gingerbread", 0, 0, 62),
      shapeAt("circle", -6, 25, 3.4),
      shapeAt("circle", 6, 25, 3.4),
      iconAt("heart", 0, 4, 9),
      shapeAt("circle", 0, -8, 4),
      shapeAt("circle", 0, -16, 4),
    ],
    border: { enabled: true, width: 3 },
  }),
  opening: { colorA: "#B06A34", colorB: "#FFFFFF" },
  printNotes: ["Peça pequena sai só no contorno; figura miúda, com até 6 mm, sai cheia, como pingo de glacê.", "Marrom fosco deixa mais parecido com biscoito.", NO_SUPPORT],
  build(design, params) {
    const drawn = designRegion(design);
    if (!drawn.length) return { objects: [], warnings: [EMPTY], ground: 0 };
    const dough = fillHoles(offset(offset(drawn, (design.border.enabled ? design.border.width : 2) + 1.5), -1.5));
    const { tab, hole } = topTab(dough, num(params, "holeDiameter"));
    const body = subtract(unite(dough, tab), hole);
    const depth = num(params, "depth");
    const width = num(params, "icing");
    const small = design.objects.filter((object) => object.kind !== "text" && object.size <= 9);
    const lines = lineArt(only(design, (object) => !small.includes(object)), drawn, width);
    const icing = subtract(union([...lines, ...small.flatMap(objectOutline)]), offset(hole, 0.8));
    const height = num(params, "icingHeight");
    // Cantos arredondados em cima e embaixo, em degraus da altura da camada.
    const rounded = (region: Poly[], z0: number, z1: number, part: string, color: SlabColor, edges: number[]): Slab[] => {
      const step = 0.2;
      return [
        ...edges.map((inset, i): Slab => ({ part, color, region: offset(region, -inset), z0: z1 - (i + 1) * step, z1: z1 - i * step })),
        { part, color, region, z0, z1: z1 - edges.length * step },
      ];
    };
    const slabs: Slab[] = [
      { part: "Biscoito", color: "a", region: offset(body, -0.5), z0: 0, z1: 0.2 },
      { part: "Biscoito", color: "a", region: offset(body, -0.2), z0: 0.2, z1: 0.4 },
      ...rounded(body, 0.4, depth, "Biscoito", "a", [1.1, 0.65, 0.38, 0.2, 0.08]),
      ...(design.objects.some((object) => object.kind === "image" && object.layers?.some((layer) => layer.hex)) ? paint("Cores", subtract(intersect(drawn, offset(body, -1.2)), icing), depth, depth + 0.4, design).slice(1) : []),
      ...rounded(intersect(icing, offset(body, -1.1)), depth - 0.1, depth + height, "Glacê", "b", width >= 1.6 ? [0.45, 0.2] : [0.2]),
    ];
    return { objects: [{ name: "Enfeite", slabs: clean(slabs) }], warnings: body.length > 1 ? [`O enfeite sai em ${body.length} pedaços. Aproxime as partes ou aumente a borda do desenho.`] : [], ground: boundsOf(body)!.minY };
  },
};

// ---- Caixa de figurinhas ----

export const stickerBox: StudioModel = {
  label: "Caixa de figurinhas",
  summary: "Caixa, suporte que levanta a pilha e tampa com o seu desenho. Na medida da figurinha.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.55,
  azimuth: -0.4,
  defaults: { cardWidth: 50, cardHeight: 66, stack: 36, wall: 2, clearance: 0.3, ...threeColors, ...PATTERN_DEFAULTS },
  groups: [
    {
      label: "Medida da figurinha",
      open: true,
      fields: [field("cardWidth", "Largura", [30, 120, 0.5]), field("cardHeight", "Comprimento", [30, 150, 0.5]), field("stack", "Altura da pilha", [10, 90, 1], "Cem figurinhas dão uns 20 mm.")],
    },
    { label: "Caixa", fields: [field("wall", "Espessura da parede", [1.6, 4, 0.2]), field("clearance", "Folga da tampa", [0.1, 0.8, 0.05])] },
    patternGroup(),
    { label: "Cores", open: true, fields: [...colorFields(["Cor da tampa", "A peça de cima."], ["Cor do desenho", "Embutido na tampa, liso."]), colorC("Cor da caixa e do suporte", "As peças de baixo.")] },
  ],
  defaultDesign: (font, text) => ({ format: { kind: "square", size: 80 }, objects: [textAt(font, text, 0, -8, fitText(text, 46, 18)), iconAt("ball", 0, 14, 19)], border: noBorder }),
  printNotes: ["O suporte entra na caixa e deixa as figurinhas passarem da beira, para pegar com o dedo. Ele sai quando quiser a caixa funda.", "O recorte dos lados é para o polegar.", NO_SUPPORT],
  build(design, params) {
    const wall = num(params, "wall");
    const [w, h] = [num(params, "cardWidth") + 1.5, num(params, "cardHeight") + 1.5];
    const box = (grow: number, radius: number) => offset([rect(-w / 2 - grow + radius, -h / 2 - grow + radius, w / 2 + grow - radius, h / 2 + grow - radius)], radius);
    const hollow = box(0, 0.6);
    const outer = box(wall, wall);
    const stack = num(params, "stack");
    const floor = 1.6;
    const lift = Math.min(10, stack * 0.3);
    const height = floor + lift + stack * 0.62;
    const lidWall = 1.6;
    const gap = num(params, "clearance");
    const lidIn = box(wall + gap, wall);
    const lidOut = box(wall + gap + lidWall, wall + lidWall);
    const top = 2;
    // A tampa desce 8 mm abaixo da beira da caixa e deixa a pilha inteira caber em cima.
    const tall = floor + lift + stack + 1.5;
    const skirtDepth = tall - (height - 8);
    const thumb = circle(18, w / 2 + wall, 0).concat(circle(18, -w / 2 - wall, 0));
    const drawn = intersect(designRegion(design), offset(lidOut, -3));
    const frame = subtract(offset(lidOut, -1.4), offset(lidOut, -2.4));
    const print = patternRegion(offset(lidOut, -3), params, drawn);
    const marks = unite(drawn, frame);
    const support = box(-0.4, 0.6);
    const raised = 24;
    // Nervuras a cada 11 mm: o tampo do suporte passa de uma para a outra sem cair.
    const ribs = Array.from({ length: 21 }, (_, i) => (i - 10) * 11).flatMap((at) => [rect(at - 0.6, -500, at + 0.6, 500), rect(-500, at - 0.6, 500, at + 0.6)]);
    const cross = intersect(union(ribs), support);
    const lidFace: Slab[] = [{ part: "Tampa", color: "a", region: lidOut, z0: 0, z1: 1 }, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.5 }, ...paint("Desenho", marks, 1, 2, design)];
    return {
      objects: [
        {
          name: "Tampa",
          slabs: clean([
            { part: "Tampa", color: "a", region: subtract(lidOut, mirror([...marks, ...print])), z0: 0, z1: INLAY },
            { part: "Estampa", color: "p", region: mirror(print), z0: 0, z1: INLAY },
            ...paint("Desenho", marks, 0, INLAY, design).map((slab): Slab => ({ ...slab, region: mirror(slab.region) })),
            { part: "Tampa", color: "a", region: lidOut, z0: INLAY, z1: top },
            { part: "Tampa", color: "a", region: subtract(lidOut, lidIn), z0: top, z1: top + skirtDepth },
          ]),
          lid: { y: tall + top + raised },
        },
        {
          name: "Caixa",
          slabs: clean([
            { part: "Caixa", color: "c", region: outer, z0: 0, z1: floor },
            { part: "Caixa", color: "c", region: subtract(outer, hollow), z0: floor, z1: height - 12 },
            { part: "Caixa", color: "c", region: subtract(subtract(outer, hollow), thumb), z0: height - 12, z1: height },
          ]),
          lay: { y: 0, z: 0 },
        },
        {
          name: "Suporte",
          slabs: clean([
            { part: "Suporte", color: "c", region: unite(subtract(support, offset(support, -1.6)), cross), z0: 0, z1: lift - 1.2 },
            { part: "Suporte", color: "c", region: support, z0: lift - 1.2, z1: lift },
          ]),
          lay: { y: floor, z: 0 },
        },
      ],
      ghosts: [{ name: "Figurinhas", slabs: [{ part: "Figurinhas", color: "#F4F1E6", region: box(-1, 1), z0: floor + lift, z1: floor + lift + stack * 0.95 }], lay: { y: 0, z: 0 } }],
      warnings: area(subtract(designRegion(design), drawn)) > 0.5 ? ["Parte do desenho passa da tampa e foi cortada."] : [],
      flat: lidFace,
      thumb: lidFace,
      ground: 0,
    };
  },
};

// ---- Colorir em duas partes ----

/** Jardim que enche a placa: cada figura cobre um pedaço da de trás, sem deixar fundo vazio. */
const flowerScene = (font: { url: string; name: string }, text: string, size: number): DesignObject[] => [
  iconAt("sun", size * 0.3, size * 0.31, size * 0.42),
  iconAt("cloud", -size * 0.27, size * 0.33, size * 0.44),
  shapeAt("circle", size * 0.32, -size * 0.52, size),
  shapeAt("circle", -size * 0.3, -size * 0.56, size),
  iconAt("leaf", -size * 0.03, -size * 0.14, size * 0.17, 20),
  iconAt("flower", -size * 0.21, -size * 0.02, size * 0.38),
  shapeAt("circle", -size * 0.21, -size * 0.02, size * 0.13),
  iconAt("flower", size * 0.25, -size * 0.08, size * 0.31, 20),
  shapeAt("circle", size * 0.25, -size * 0.08, size * 0.1),
  iconAt("butterfly", size * 0.03, size * 0.13, size * 0.2, -14),
  textAt(font, text, 0, -size * 0.33, fitText(text, size * 0.62, size * 0.2)),
];

export const coloringTwo: StudioModel = {
  label: "Colorir em duas partes",
  summary: "Pinte a base sem medo de borrar: as linhas são outra peça e entram por cima no final.",
  formats: ["square", "arch", "circle", "scallop", "heart", "cloud", "rectangle"],
  usesBorder: false,
  defaults: { plateDepth: 2, lineWidth: 1.6, lineDepth: 1.6, frame: 4, rim: 2, clearance: 0.25, colorA: "#F4F4F2", colorB: "#1D1D21" },
  groups: [
    { label: "Base", open: true, fields: [field("plateDepth", "Espessura da base", [1.2, 5, 0.2]), field("rim", "Beirada em volta", [1.2, 5, 0.2], "Guarda o lugar certo das linhas.")] },
    {
      label: "Linhas",
      open: true,
      fields: [field("lineWidth", "Largura da linha", [1.2, 4, 0.2]), field("lineDepth", "Espessura das linhas", [0.8, 4, 0.2]), field("frame", "Moldura das linhas", [2, 10, 0.5]), field("clearance", "Folga na beirada", [0.1, 0.8, 0.05])],
    },
    { label: "Cores", open: true, fields: colorFields(["Cor da base", "O que se pinta. Use clara."], ["Cor das linhas", "A peça de cima."]) },
  ],
  defaultDesign: (font, text) => ({ format: { kind: "square", size: 120 }, objects: flowerScene(font, text, 112), border: noBorder }),
  printNotes: ["Caneta acrílica cobre bem o PLA. Pinte, espere secar e encaixe as linhas.", "Pedaço solto das linhas ganha uma ponte até o mais próximo, para sair numa peça só.", NO_SUPPORT],
  build(design, params) {
    const outline = formatOutline(design);
    const width = num(params, "lineWidth");
    const depth = num(params, "plateDepth");
    const line = num(params, "lineDepth");
    const rim = num(params, "rim");
    const seat = offset(outline, -rim - num(params, "clearance"));
    const drawn = intersect(solidRegion(design), seat);
    const frame = subtract(seat, offset(seat, -num(params, "frame")));
    const lines = unite(intersect(visibleLines(design, drawn, width), seat), frame);
    const links = intersect(bridges(lines, width), seat);
    const whole = unite(lines, links);
    const base: Slab[] = [
      { part: "Base", color: "a", region: outline, z0: 0, z1: depth },
      { part: "Base", color: "a", region: subtract(outline, offset(outline, -rim)), z0: depth, z1: depth + line * 0.75 },
    ];
    return {
      objects: [{ name: "Linhas", slabs: clean([{ part: "Linhas", color: "b", region: whole, z0: 0, z1: line }]), shiftZ: depth }, { name: "Base", slabs: clean(base) }],
      warnings: drawn.length ? [] : [EMPTY],
      flat: [{ part: "Base", color: "a", region: outline, z0: 0, z1: 1 }, { part: "Linhas", color: "b", region: whole, z0: 1, z1: 2 }],
      ground: boundsOf(outline)!.minY,
    };
  },
};

export const coloringSunken: StudioModel = {
  label: "Colorir com desenho afundado",
  summary: "Os espaços do desenho ficam rebaixados: a tinta não escorre e a linha já vem pronta.",
  formats: ["circle", "scallop", "square", "arch", "heart", "cloud"],
  usesBorder: false,
  styled: true,
  defaults: { floor: 1.6, sink: 1, lineWidth: 1.4, ring: true, ...COLORS },
  groups: [
    {
      label: "Peça",
      open: true,
      fields: [field("sink", "Fundura dos espaços", [0.6, 3, 0.2]), field("lineWidth", "Largura da linha", [0.8, 4, 0.2]), field("floor", "Espessura do fundo", [0.8, 4, 0.2]), { kind: "toggle", key: "ring", label: "Filete na borda" }],
    },
    { label: "Cores", open: true, fields: colorFields(["Cor da placa", "A face e as linhas."], ["Cor do fundo", "O que se pinta. Use clara."]) },
  ],
  defaultDesign: (font, text) => ({ format: { kind: "circle", size: 124 }, objects: flowerScene(font, text, 104), border: noBorder }),
  opening: { colorA: "#D9B98A", colorB: "#FFFFFF" },
  printNotes: ["Uma troca de cor só, numa altura só: dá para fazer com pausa, sem AMS.", NO_SUPPORT],
  build(design, params) {
    const outline = formatOutline(design);
    const width = num(params, "lineWidth");
    const drawn = intersect(solidRegion(design), offset(outline, -3));
    // Texto sobre um desenho fica em relevo no meio do rebaixo; sozinho na placa, é ele que afunda.
    const shapes = solidRegion({ ...design, objects: design.objects.filter((object) => !isText(object)) });
    const words = subtract(designRegion(only(design, isText)), offset(shapes, 0.4));
    const wells = unite(subtract(drawn, visibleLines(design, drawn, width)), intersect(words, drawn));
    const ringWell = on(params, "ring") ? subtract(offset(outline, -1.8), offset(outline, -2.8)) : [];
    const floor = num(params, "floor");
    const top = floor + num(params, "sink");
    const slabs: Slab[] = [
      { part: "Fundo", color: "b", region: outline, z0: 0, z1: floor },
      { part: "Placa", color: "a", region: subtract(outline, [...wells, ...subtract(ringWell, drawn)]), z0: floor, z1: top },
    ];
    return { objects: [{ name: "Colorir", slabs: clean(slabs) }], warnings: drawn.length ? [] : [EMPTY], ground: boundsOf(outline)!.minY };
  },
};

// ---- Arte com fios em raio ----

export const radialArt: StudioModel = {
  label: "Moldura com fios em raio",
  summary: "Os fios saem da borda e se encontram no centro, atrás do desenho, com base de apoio.",
  formats: ["circle", "heart", "diamond", "square", "hexagon", "portrait"],
  usesBorder: true,
  styled: true,
  defaults: { frameWidth: 6, frameDepth: 9, designDepth: 8, topColorDepth: 2, threads: 48, stringWidth: 0.8, stringHeight: 1, withBase: true, baseDepth: 42, ...COLORS },
  groups: [
    { label: "Moldura", open: true, fields: [field("frameWidth", "Largura", [4, 16, 0.5]), field("frameDepth", "Profundidade", [4, 20, 0.5]), { kind: "toggle", key: "withBase", label: "Com base de apoio" }, field("baseDepth", "Profundidade da base", [25, 70, 1], undefined, { when: (params) => on(params, "withBase") })] },
    { label: "Fios", open: true, fields: [field("threads", "Quantos fios", [16, 90, 2], undefined, { unit: "" }), field("stringWidth", "Largura do fio", [0.4, 1.6, 0.1], "Com bico 0,4, dois filetes dão 0,8."), field("stringHeight", "Altura do fio", [0.4, 2, 0.2])] },
    { label: "Desenho", fields: [field("designDepth", "Profundidade do desenho", [2, 20, 0.5]), field("topColorDepth", "Altura da cor de cima", [0.2, 5, 0.2])] },
    { label: "Cores", open: true, fields: colorFields(["Cor da moldura", "Moldura, base e a borda do desenho."], ["Cor do fio", "Os fios e o topo do desenho."]) },
  ],
  defaultDesign: () => ({ format: { kind: "circle", size: 140 }, objects: [faceAt("cat", 0, 0, 62)], border: { enabled: true, width: 2.4 } }),
  printNotes: ["Os fios são as primeiras camadas, direto na mesa: não há ponte nem suporte.", "O desenho precisa cobrir o meio, onde os fios se juntam.", "Ligue a detecção de paredes finas no fatiador."],
  build(design, params) {
    const outline = formatOutline(design);
    const bounds = boundsOf(outline)!;
    const inner = offset(outline, -num(params, "frameWidth"));
    const depth = num(params, "frameDepth");
    const sh = num(params, "stringHeight");
    let frame = subtract(outline, inner);
    const objects: BuiltObject[] = [];
    let ground = bounds.minY;
    if (on(params, "withBase")) {
      const support = stand(bounds, depth, num(params, "baseDepth"), !["square", "portrait"].includes(design.format.kind));
      frame = unite(frame, subtract(support.foot, inner));
      objects.push(support.base);
      ground = support.ground;
    }
    const reach = offset(inner, 1.5);
    const drawn = intersect(designRegion(design), inner);
    const drawnBounds = boundsOf(drawn);
    const [cx, cy] = drawnBounds ? middleOf(drawnBounds) : [0, 0];
    const count = Math.round(num(params, "threads"));
    const lines = Array.from({ length: count }, (_, i): Point[] => {
      const angle = (i / count) * Math.PI * 2;
      return [[cx + Math.cos(angle) * 4, cy + Math.sin(angle) * 4], [cx + Math.cos(angle) * 400, cy + Math.sin(angle) * 400]];
    });
    const strings = intersect(union([...strokeLines(lines, num(params, "stringWidth")), ...circle(9, cx, cy)]), reach);
    const bordered = design.border.enabled ? intersect(offset(drawn, design.border.width), reach) : drawn;
    const top = Math.max(num(params, "designDepth"), sh + 0.4);
    const change = Math.max(sh, top - num(params, "topColorDepth"));
    const slabs: Slab[] = [
      { part: "Fios", color: "b", region: strings, z0: 0, z1: sh },
      { part: "Moldura", color: "a", region: subtract(frame, strings), z0: 0, z1: sh },
      { part: "Moldura", color: "a", region: frame, z0: sh, z1: depth },
      { part: "Borda do desenho", color: "a", region: bordered, z0: sh, z1: change },
      ...paint("Desenho", drawn, change, top, design),
    ];
    const hub = area(subtract(circle(8, cx, cy), fillHoles(bordered)));
    return {
      objects: [{ name: "Moldura", slabs: clean(slabs) }, ...objects],
      warnings: [...(drawn.length ? [] : ["Não há desenho dentro da moldura."]), ...(drawn.length && hub > 5 ? ["O desenho não cobre o encontro dos fios no centro. Aumente a borda ou centralize a figura."] : [])],
      ground,
    };
  },
};

// ---- Placa em camadas ----

interface LayeredOptions {
  label: string;
  summary: string;
  qr?: boolean;
  design: StudioModel["defaultDesign"];
}

const layered = (options: LayeredOptions): StudioModel => ({
  label: options.label,
  summary: options.summary,
  formats: ["arch", "portrait", "rectangle", "square", "ticket"],
  usesBorder: false,
  styled: true,
  defaults: { frontDepth: 3, reliefHeight: 1, backDepth: 3, slide: 16, rise: 9, slatWidth: 5, slatGap: 2.4, rattan: false, frame: true, baseDepth: 46, ...threeColors, ...PATTERN_DEFAULTS, pattern: "none" },
  groups: [
    { label: "Placa da frente", open: true, fields: [field("frontDepth", "Espessura", [2, 6, 0.2]), field("reliefHeight", "Altura do relevo", [0.4, 2.4, 0.2]), { kind: "toggle", key: "frame", label: "Filete na borda" }] },
    {
      label: "Placa de trás",
      open: true,
      fields: [
        { kind: "toggle", key: "rattan", label: "Fundo de palhinha", hint: "Desligado, o fundo é de ripas." },
        field("slide", "Quanto aparece do lado", [0, 40, 1]),
        field("rise", "Quanto aparece em cima", [0, 40, 1]),
        field("backDepth", "Espessura", [2, 6, 0.2]),
        field("slatWidth", "Largura da ripa", [2, 12, 0.5], undefined, { when: (params) => !on(params, "rattan") }),
        field("slatGap", "Vão entre as ripas", [1, 8, 0.2], undefined, { when: (params) => !on(params, "rattan") }),
      ],
    },
    { label: "Base", fields: [field("baseDepth", "Profundidade", [34, 80, 1])] },
    patternGroup([patternHeightField]),
    { label: "Cores", open: true, fields: [...colorFields(["Cor da placa da frente", "O fundo do desenho."], ["Cor do desenho", "Texto, filete e o fundo entre as ripas."]), colorC("Cor de trás e da base", "Ripas ou palhinha.")] },
  ],
  defaultDesign: options.design,
  opening: { colorA: "#FFFDF7", colorB: "#4A3021", colorC: "#C99B62", colorP: "#EBD9BE", pattern: "none" },
  printNotes: ["As duas placas entram juntas no mesmo rasgo da base. Uma gota de cola entre elas evita que balancem.", "Teste a leitura do QR code na peça pronta, com dois celulares.", NO_SUPPORT].filter((_, i) => i !== 1 || options.qr),
  build(design, params) {
    const outline = formatOutline(design);
    const bounds = boundsOf(outline)!;
    const front = num(params, "frontDepth");
    const back = num(params, "backDepth");
    const [slide, rise] = [num(params, "slide"), num(params, "rise")];
    // A de trás é a mesma forma, mais alta e deslocada para o lado, com o pé na mesma linha.
    const tall = (bounds.maxY - bounds.minY + rise) / (bounds.maxY - bounds.minY);
    const behind = transform(outline, 1, 0, -slide, 0).map((poly) => ({ ...poly, outer: poly.outer.map(([x, y]) => [x, y > bounds.minY + (bounds.maxY - bounds.minY) * 0.3 ? y + (bounds.maxY - bounds.minY) * (tall - 1) : y] as Point) }));
    const drawn = intersect(designRegion(design), offset(outline, -1));
    const ring = on(params, "frame") ? subtract(offset(outline, -2), offset(outline, -3)) : [];
    const print = patternRegion(offset(outline, -3.6), params, drawn);
    const face: Slab[] = [
      { part: "Placa", color: "a", region: outline, z0: 0, z1: front },
      { part: "Filete", color: "b", region: subtract(ring, offset(drawn, 0.8)), z0: front, z1: front + num(params, "reliefHeight") },
      { part: "Estampa", color: "p", region: print, z0: front, z1: front + num(params, "patternHeight") },
      ...paint("Desenho", drawn, front, front + num(params, "reliefHeight"), design),
    ];
    const edge = 4;
    const inside = offset(behind, -edge);
    const wide = boundsOf(behind)!;
    let wall: Slab[];
    if (on(params, "rattan")) {
      wall = [
        { part: "Trás", color: "c", region: subtract(behind, inside), z0: 0, z1: back },
        { part: "Trás", color: "c", region: cane(offset(inside, 0.3), 10, 1), z0: 0, z1: back * 0.6 },
      ];
    } else {
      const pitch = num(params, "slatWidth") + num(params, "slatGap");
      const slats: Poly[] = [];
      for (let x = wide.minX; x < wide.maxX; x += pitch) slats.push(rect(x, wide.minY - 1, x + num(params, "slatWidth"), wide.maxY + 1));
      wall = [
        { part: "Fundo das ripas", color: "b", region: behind, z0: 0, z1: back * 0.45 },
        { part: "Trás", color: "c", region: intersect(slats, behind), z0: back * 0.45, z1: back },
      ];
    }
    const both = unite(outline, behind);
    const low = boundsOf(both)!;
    const base = railBase(railWidth(both, low.minY), front + back, low.minY, "c", num(params, "baseDepth"));
    const shift = (low.minX + low.maxX) / 2;
    base.shiftX = shift;
    const covered = area(intersect(drawn, [rect(-500, bounds.minY, 500, bounds.minY + 5)])) > 0.5;
    return {
      objects: [{ name: "Placa da frente", slabs: clean(face), shiftZ: back }, { name: "Placa de trás", slabs: clean(wall) }, base],
      warnings: [...(covered ? ["O desenho desce até o rasgo da base e vai travar no encaixe. Suba o desenho."] : []), ...(options.qr && !design.objects.some((object) => object.kind === "qr") ? ["Falta o QR code. No editor, use Desenhar, QR code."] : [])],
      thumb: [...clean(wall).map((slab) => ({ ...slab, z0: -2, z1: -1 })), ...face],
      ground: base.lay!.y,
    };
  },
});

export const layeredPlaque = layered({
  label: "Placa em camadas",
  summary: "Placa lisa na frente e outra de ripas ou palhinha aparecendo atrás, na mesma base.",
  design: (font, text) => ({ format: { kind: "arch", size: 124 }, objects: [iconAt("heart", 0, 34, 20), textAt(font, text, 0, 4, fitText(text, 102, 32)), textAt(NUMBER_FONT, "seja bem-vindo", 0, -24, 9)], border: noBorder }),
});

const SITE = "https://vortex3d.com.br";
export const layeredQr = layered({
  label: "Placa em camadas com QR codes",
  summary: "Lista vertical de QR codes na placa da frente, com ripas ou palhinha atrás.",
  qr: true,
  design: (font, text) => ({
    format: { kind: "portrait", size: 128 },
    objects: [
      textAt(font, text, 0, 62, fitText(text, 106, 19)),
      ...(
        [
          [28, "wifi", "Wi-Fi"],
          [-13, "phone", "Cardápio"],
          [-54, "star", "Avalie"],
        ] as const
      ).flatMap(([y, icon, label], i) => {
        const side = i % 2 ? -1 : 1;
        return [
          { id: newId(), kind: "qr" as const, text: SITE, polys: qrToPolys(SITE), x: 34 * side, y, rotation: 0, size: 37 },
          iconAt(icon, -24 * side, y + 6, icon === "phone" ? 9 : 14),
          textAt(NUMBER_FONT, label, -24 * side, y - 11, 7.2),
        ];
      }),
    ],
    border: noBorder,
  }),
});

// ---- Camadas e peças por cor ----

interface ColorLayer {
  name: string;
  color: SlabColor;
  region: Poly[];
}

/**
 * O desenho separado em cores. Imagem importada vem com as dela; no resto, cada objeto do editor
 * é uma camada, e as cores da bancada se revezam. A ordem é a do editor: a de cima cobre.
 */
function colorLayers(design: Design, within: Poly[]): ColorLayer[] {
  const cycle: SlabColor[] = ["b", "c", "p"];
  let covered: Poly[] = [];
  const layers: ColorLayer[] = [];
  let index = design.objects.filter((object) => object.kind !== "image" || !object.layers?.some((layer) => layer.hex)).length;
  for (const object of [...design.objects].reverse()) {
    if (object.kind === "image" && object.layers?.some((layer) => layer.hex)) {
      for (const layer of [...object.layers].sort((a, b) => area(a.polys) - area(b.polys))) {
        const region = subtract(intersect(transform(layer.polys, object.size, object.rotation, object.x, object.y), within), covered);
        if (region.length) layers.push({ name: `Cor ${layer.hex ?? "principal"}`, color: (layer.hex as SlabColor | null) ?? "b", region });
      }
    } else {
      index -= 1;
      const region = subtract(intersect(objectOutline(object), within), covered);
      if (region.length) layers.push({ name: object.kind === "text" ? object.text : `Camada ${index + 1}`, color: cycle[index % 3], region });
    }
    covered = union([...covered, ...intersect(objectOutline(object), within)]);
  }
  return layers.reverse();
}

const layerColors = (a: [string, string]): Field[] => [
  ...colorFields(a, ["Cor 1", "1º, 4º, 7º objeto do editor."]),
  colorC("Cor 2", "2º, 5º, 8º objeto."),
  { kind: "color", key: "colorP", label: "Cor 3", hint: "3º, 6º, 9º objeto. Imagem usa as cores dela." },
];

export const layeredArt: StudioModel = {
  label: "Quadro em camadas",
  summary: "Cada cor é uma folha recortada, empilhada sobre a anterior: quadro com profundidade, sem troca de filamento.",
  formats: ["portrait", "square", "rectangle", "circle", "arch"],
  usesBorder: false,
  styled: true,
  azimuth: -0.35,
  defaults: { sheet: 1.6, frameWidth: 6, frameDepth: 3, withBase: true, ...threeColors, colorP: "#2F6D50" },
  groups: [
    { label: "Camadas", open: true, fields: [field("sheet", "Espessura de cada folha", [0.8, 4, 0.2]), field("frameWidth", "Largura da moldura", [3, 16, 0.5]), field("frameDepth", "Altura da moldura", [1.2, 10, 0.2]), { kind: "toggle", key: "withBase", label: "Com base de apoio" }] },
    { label: "Cores", open: true, fields: layerColors(["Cor da moldura e do fundo", "A folha de trás, a moldura e a base."]) },
  ],
  defaultDesign: (font, text) => ({
    format: { kind: "portrait", size: 116 },
    objects: [
      shapeAt("circle", 20, 30, 38),
      shapeAt("circle", -44, -46, 110),
      shapeAt("circle", 52, -76, 126),
      iconAt("cloud", -24, 48, 32),
      shapeAt("tree", 30, -14, 30),
      shapeAt("circle", -18, -112, 130),
      textAt(font, text, 0, -58, fitText(text, 88, 18)),
    ],
    border: noBorder,
  }),
  opening: { colorA: "#24324F", colorB: "#F6C667", colorC: "#E98A6D", colorP: "#6FA98B" },
  printNotes: ["Cada folha é um objeto de uma cor só: imprima uma de cada vez, trocando o filamento entre elas.", "Cole de trás para a frente. A numeração das peças segue essa ordem.", "Com imagem: importe em 4 a 6 cores. As menores ficam na frente.", NO_SUPPORT],
  build(design, params) {
    const outline = formatOutline(design);
    const frameWidth = num(params, "frameWidth");
    const inside = offset(outline, -frameWidth);
    const sheet = num(params, "sheet");
    const layers = colorLayers(design, offset(inside, 0.6));
    const objects: BuiltObject[] = [{ name: "1 Fundo", slabs: clean([{ part: "Fundo", color: "a", region: outline, z0: 0, z1: sheet }]) }];
    const flat: Slab[] = [{ part: "Fundo", color: "a", region: outline, z0: 0, z1: 1 }];
    // Cada folha vai também por baixo das que ficam sobre ela: nada fica apoiado no vazio.
    layers.forEach((layer, i) => {
      const region = union(layers.slice(i).flatMap((item) => item.region));
      objects.push({ name: `${i + 2} ${layer.name}`, slabs: clean([{ part: layer.name, color: layer.color, region, z0: 0, z1: sheet }]), shiftZ: sheet * (i + 1) });
      flat.push({ part: layer.name, color: layer.color, region: layer.region, z0: i + 1, z1: i + 2 });
    });
    const total = sheet * (layers.length + 1);
    const depth = sheet * layers.length + num(params, "frameDepth");
    const frame = subtract(outline, offset(inside, 0.75));
    objects.push({ name: `${layers.length + 2} Moldura`, slabs: clean([{ part: "Moldura", color: "a", region: frame, z0: 0, z1: depth }]), shiftZ: sheet });
    flat.push({ part: "Moldura", color: "a", region: frame, z0: 50, z1: 51 });
    let ground = boundsOf(outline)!.minY;
    if (on(params, "withBase")) {
      const base = railBase(railWidth(outline, ground), sheet + depth, ground, "a", 48);
      objects.push(base);
      ground = base.lay!.y;
    }
    return { objects, warnings: layers.length ? [] : [EMPTY], notes: [`${layers.length + 1} folhas empilhadas dão ${total.toFixed(1).replace(".", ",")} mm.`], flat, ground };
  },
};

export const multipartImage: StudioModel = {
  label: "Imagem em peças de encaixe",
  summary: "Cada cor da imagem vira peças separadas que se encaixam numa base com beirada, como quebra-cabeça.",
  formats: null,
  usesBorder: true,
  styled: true,
  defaults: { baseDepth: 2, rimHeight: 2, pieceDepth: 4, clearance: 0.15, ...threeColors, colorP: "#2F6D50" },
  groups: [
    { label: "Base", open: true, fields: [field("baseDepth", "Espessura do fundo", [1.2, 5, 0.2]), field("rimHeight", "Altura da beirada", [0.8, 5, 0.2])] },
    { label: "Peças", open: true, fields: [field("pieceDepth", "Espessura das peças", [1.6, 10, 0.2]), field("clearance", "Folga entre as peças", [0.05, 0.5, 0.05], "Tirada de cada lado.")] },
    { label: "Cores", open: true, fields: layerColors(["Cor da base", "O contorno."]) },
  ],
  defaultDesign: () => ({
    format: { kind: "square", size: 130 },
    objects: [iconAt("leaf", -36, -38, 34, 30), iconAt("leaf", 36, -38, 34, -60), shapeAt("scallop", 0, 6, 92), shapeAt("circle", 0, 6, 62), shapeAt("heart", 0, 4, 38)],
    border: { enabled: true, width: 3 },
  }),
  opening: { colorA: "#1D1D21", colorB: "#F6C667", colorC: "#5B9A78", colorP: "#E8637F" },
  printNotes: ["Imprima cada cor de uma vez, sem troca de filamento, e monte na base.", "Peça miúda demais some na folga: simplifique a imagem na importação.", NO_SUPPORT],
  build(design, params) {
    const drawn = designRegion(design);
    if (!drawn.length) return { objects: [], warnings: [EMPTY], ground: 0 };
    const margin = design.border.enabled ? design.border.width : 1.6;
    const outline = fillHoles(offset(drawn, margin));
    const gap = num(params, "clearance");
    const base = num(params, "baseDepth");
    const rim = num(params, "rimHeight");
    const depth = num(params, "pieceDepth");
    const layers = colorLayers(design, drawn);
    const byColor = new Map<SlabColor, ColorLayer>();
    for (const layer of layers) {
      const same = byColor.get(layer.color);
      byColor.set(layer.color, same ? { ...same, region: [...same.region, ...layer.region] } : layer);
    }
    const names: Partial<Record<SlabColor, string>> = { b: "Peças da cor 1", c: "Peças da cor 2", p: "Peças da cor 3" };
    const pieces = [...byColor.values()].map((layer) => ({ ...layer, name: names[layer.color] ?? `Peças ${layer.color}`, region: layer.region.flatMap((part) => offset([part], -gap)).filter((part) => area([part]) > 1.5) }));
    const lost = layers.reduce((sum, layer) => sum + layer.region.length, 0) - pieces.reduce((sum, layer) => sum + layer.region.length, 0);
    return {
      objects: [
        { name: "Base", slabs: clean([{ part: "Base", color: "a", region: outline, z0: 0, z1: base }, { part: "Base", color: "a", region: subtract(outline, drawn), z0: base, z1: base + rim }]) },
        ...pieces.filter((layer) => layer.region.length).map((layer): BuiltObject => ({ name: layer.name, slabs: clean([{ part: layer.name, color: layer.color, region: layer.region, z0: 0, z1: depth }]), shiftZ: base })),
      ],
      warnings: [
        ...(outline.length > 1 ? [`A base sai em ${outline.length} pedaços. Aumente a borda do desenho.`] : []),
        ...(lost > 0 ? [`${plural(lost, "peça era miúda demais e ficou", "peças eram miúdas demais e ficaram")} de fora.`] : []),
      ],
      flat: [{ part: "Base", color: "a", region: outline, z0: 0, z1: 1 }, ...pieces.map((layer): Slab => ({ part: layer.name, color: layer.color, region: layer.region, z0: 1, z1: 2 }))],
      ground: boundsOf(outline)!.minY,
    };
  },
};

// ---- Chaveiro para resina ----

export const resinKeychain: StudioModel = {
  label: "Chaveiro com borda para resina",
  summary: "O desenho cercado por uma parede alta: encha de resina colorida e pronto.",
  formats: null,
  usesBorder: true,
  styled: true,
  defaults: { baseDepth: 1.6, wallWidth: 1.2, wallHeight: 2.4, holeDiameter: 4, ...threeColors, colorP: "#E8637F" },
  groups: [
    {
      label: "Chaveiro",
      open: true,
      fields: [field("baseDepth", "Espessura do fundo", [0.8, 4, 0.2]), field("wallWidth", "Largura da parede", [0.8, 3, 0.2]), field("wallHeight", "Altura da parede", [1, 6, 0.2], "É a espessura da resina."), field("holeDiameter", "Diâmetro do furo", [2.5, 8, 0.5])],
    },
    { label: "Cores", open: true, fields: [...colorFields(["Cor das paredes", "O contorno."], ["Cor do fundo", "Aparece através da resina transparente."]), colorC("Resina em volta", "Só na tela: a resina não é impressa."), { kind: "color", key: "colorP", label: "Resina do desenho", hint: "Só na tela." }] },
  ],
  defaultDesign: (font, text) => ({ format: { kind: "square", size: 60 }, objects: [iconAt("butterfly", 0, 10, 40), textAt(font, text, 0, -19, fitText(text, 50, 15))], border: { enabled: true, width: 3.4 } }),
  opening: { colorA: "#F4F1E8", colorB: "#FFFFFF", colorC: "#F7D9E3", colorP: "#D8436E" },
  printNotes: ["Nivele a peça antes de despejar. Encha com palito, um espaço de cada vez.", RING_NOTE, NO_SUPPORT],
  build(design, params) {
    const drawn = designRegion(design);
    if (!drawn.length) return { objects: [], warnings: [EMPTY], ground: 0 };
    const body = fillHoles(offset(offset(drawn, (design.border.enabled ? design.border.width : 3) + 2), -2));
    const { tab, hole } = topTab(body, num(params, "holeDiameter"));
    const plate = subtract(unite(body, tab), hole);
    const width = num(params, "wallWidth");
    const base = num(params, "baseDepth");
    const top = base + num(params, "wallHeight");
    // A parede do desenho fica do lado de fora dele: a figura não perde largura para a resina.
    const walls = union([...subtract(plate, offset(plate, -width)), ...subtract(offset(drawn, width), drawn), ...intersect(offset(hole, 2), plate)]);
    const around = subtract(plate, [...walls, ...drawn]);
    const inside = subtract(drawn, offset(hole, 2));
    const slabs: Slab[] = [
      { part: "Fundo", color: "b", region: plate, z0: 0, z1: base },
      { part: "Paredes", color: "a", region: intersect(walls, plate), z0: base, z1: top },
    ];
    return {
      objects: [{ name: "Chaveiro", slabs: clean(slabs) }],
      ghosts: [{ name: "Resina", slabs: [{ part: "Resina", color: "c", region: around, z0: base, z1: top - 0.6 }, ...paint("Resina", inside, base, top - 0.6, design).map((slab): Slab => (slab.color === "b" ? { ...slab, color: "p" } : slab))] }],
      warnings: plate.length > 1 ? [`O chaveiro sai em ${plate.length} pedaços. Aumente a borda do desenho.`] : [],
      ground: boundsOf(plate)!.minY,
    };
  },
};

// ---- Letreiros de parede ----

/** Corta uma placa larga em partes que cabem na mesa, com encaixe de botão entre elas. */
export function splitWide(region: Poly[], limit: number, gap = 0.15): Poly[][] {
  const bounds = boundsOf(region);
  if (!bounds) return [];
  const width = bounds.maxX - bounds.minX;
  const count = Math.max(1, Math.ceil(width / limit));
  const step = width / count;
  const knob = 6;
  let rest = region;
  const parts: Poly[][] = [];
  for (let i = 1; i < count; i++) {
    const x = bounds.minX + i * step;
    const cut = boundsOf(intersect(region, [rect(x - 0.1, bounds.minY - 1, x + 0.1, bounds.maxY + 1)]));
    // O botão só entra onde há placa inteira em volta dele.
    const spots: Poly[] = [];
    if (cut) {
      for (let y = cut.minY + knob; y <= cut.maxY - knob; y += knob * 2.2) {
        const spot = union([...circle(knob, x + knob * 0.55, y), rect(x - 1, y - knob * 0.28, x + knob * 0.5, y + knob * 0.28)]);
        if (area(subtract(offset(spot, 1.2), region)) < 0.01) spots.push(...spot);
        if (spots.length >= 6) break;
      }
    }
    const left = [rect(bounds.minX - 1, bounds.minY - 1, x, bounds.maxY + 1)];
    const piece = intersect(rest, union([...left, ...spots]));
    parts.push(piece);
    rest = subtract(rest, union([...left, ...offset(spots, gap)]));
  }
  parts.push(rest);
  return parts.filter((part) => part.length);
}

/** Letras com o contorno, uma a uma. Todo texto do desenho entra. */
function signLetters(design: Design, spacing: number): { char: string; polys: Poly[] }[] {
  return design.objects.flatMap((object) => (object.kind === "text" && !object.arc ? letterOutlines(object, spacing) : [{ char: "figura", polys: objectOutline(object) }].filter((item) => item.polys.length)));
}

export const wallText: StudioModel = {
  label: "Letras de parede com gabarito",
  summary: "Letras soltas para colar na parede e uma placa-gabarito, em partes de encaixe, que marca o lugar de cada uma.",
  formats: null,
  usesBorder: false,
  styled: true,
  defaults: { depth: 6, spacing: 1.5, guideDepth: 1.2, margin: 12, clearance: 0.4, ...COLORS },
  groups: [
    { label: "Letras", open: true, fields: [field("depth", "Espessura das letras", [2, 30, 1]), field("spacing", "Espaço entre as letras", [0, 20, 0.5], "Letra cursiva: use zero.")] },
    { label: "Gabarito", open: true, fields: [field("guideDepth", "Espessura", [0.8, 3, 0.2]), field("margin", "Margem em volta", [6, 30, 1]), field("clearance", "Folga em volta das letras", [0.2, 1.5, 0.1])] },
    { label: "Cores", open: true, fields: colorFields(["Cor das letras", "O letreiro."], ["Cor do gabarito", "Só serve para a instalação."]) },
  ],
  defaultDesign: (font, text) => ({ format: { kind: "square", size: 170 }, objects: [textAt(font, text, 0, 0, fitText(text, 300, 74))], border: noBorder }),
  printNotes: [
    "Encaixe as partes do gabarito, nivele pela borda de baixo e prenda na parede com fita crepe.",
    "Cole cada letra no recorte dela com fita dupla face de espuma. Depois tire o gabarito.",
    "O tamanho das partes acompanha a mesa escolhida no editor.",
    NO_SUPPORT,
  ],
  build(design, params) {
    const letters = signLetters(design, num(params, "spacing"));
    const all = union(letters.flatMap((letter) => letter.polys));
    const bounds = boundsOf(all);
    if (!bounds) return { objects: [], warnings: [EMPTY], ground: 0 };
    const margin = num(params, "margin");
    const bed = (design.bed ?? 180) - 12;
    const plate = offset([rect(bounds.minX - margin + 4, bounds.minY - margin + 4, bounds.maxX + margin - 4, bounds.maxY + margin - 4)], 4);
    const guide = subtract(plate, offset(fillHoles(all), num(params, "clearance")));
    const parts = splitWide(guide, bed).map((part) => part.filter((poly) => area([poly]) > 30));
    const depth = num(params, "depth");
    const objects: BuiltObject[] = letters.map((letter): BuiltObject => ({ name: `Letra ${letter.char}`, slabs: clean([{ part: "Letra", color: "a", region: letter.polys, z0: 0, z1: depth }]) }));
    parts.forEach((part, i) => objects.push({ name: `Gabarito ${i + 1}`, slabs: clean([{ part: "Gabarito", color: "b", region: part, z0: 0, z1: num(params, "guideDepth") }]), shiftX: (i - (parts.length - 1) / 2) * 1.5 }));
    const wide = letters.filter((letter) => boundsOf(letter.polys)!.maxX - boundsOf(letter.polys)!.minX > bed).length;
    return {
      objects,
      warnings: [
        ...(wide ? [`${plural(wide, "letra passa", "letras passam")} da mesa. Diminua o texto.`] : []),
        ...(bounds.maxY - bounds.minY + margin * 2 > bed ? ["O gabarito é mais alto que a mesa. Diminua o texto ou a margem."] : []),
      ],
      notes: [`Letreiro de ${Math.round(bounds.maxX - bounds.minX)} mm de largura, em ${plural(objects.length, "peça", "peças")}.`],
      flat: [{ part: "Gabarito", color: "b", region: plate, z0: 0, z1: 1 }, { part: "Letra", color: "a", region: all, z0: 1, z1: 2 }],
      ground: bounds.minY - margin,
    };
  },
};

export const splitLetters: StudioModel = {
  label: "Letreiro de letras separadas",
  summary: "Cada letra é uma peça grossa, com frente em outra cor: o nome pode ser maior que a mesa da impressora.",
  formats: null,
  usesBorder: true,
  styled: true,
  defaults: { depth: 26, faceDepth: 2, spacing: 4, baseCut: 1.5, ...COLORS },
  groups: [
    {
      label: "Letras",
      open: true,
      fields: [
        field("depth", "Espessura", [8, 60, 1], "Com 20 mm ou mais fica em pé sozinha."),
        field("faceDepth", "Altura da cor da frente", [0.6, 6, 0.2]),
        field("spacing", "Espaço entre as letras", [0, 30, 0.5]),
        { kind: "mm", key: "baseCut", label: "Corte da base", hint: "Apara embaixo das letras redondas, para assentarem retas.", range: [0, 20, 0.5] },
      ],
    },
    { label: "Cores", open: true, fields: colorFields(["Cor do corpo", "O contorno e as laterais."], ["Cor da frente", "A face de cada letra."]) },
  ],
  defaultDesign: (_font, text) => ({ format: { kind: "square", size: 170 }, objects: [textAt({ name: "Chango", url: "/fonts/personalizados/Chango-Regular.ttf" }, text.toUpperCase(), 0, 0, fitText(text, 270, 86))], border: { enabled: true, width: 4 } }),
  keepsFirstFont: true,
  printNotes: ["Cada letra sai num objeto; o arquivo já reparte nas mesas necessárias.", "Letra cursiva não combina: ela se corta no meio da emenda.", NO_SUPPORT],
  build(design, params) {
    const margin = design.border.enabled ? design.border.width : 0;
    const letters = signLetters(design, num(params, "spacing") + margin * 2);
    if (!letters.length) return { objects: [], warnings: [EMPTY], ground: 0 };
    // Letras com pé na mesma linha; a que desce mais (Q, vírgula) não levanta as outras.
    const bottoms = letters.map((letter) => boundsOf(letter.polys)!.minY).sort((a, b) => a - b);
    const line = bottoms[Math.floor(bottoms.length / 2)] - margin + num(params, "baseCut");
    const under = [rect(-5000, line - 2000, 5000, line)];
    const depth = num(params, "depth");
    const change = depth - num(params, "faceDepth");
    const bodies = letters.map((letter) => ({ ...letter, body: subtract(fillHolesUnder(offset(letter.polys, margin), 40), under), face: subtract(letter.polys, under) }));
    const bed = design.bed ?? 180;
    const big = bodies.filter(({ body }) => {
      const bounds = boundsOf(body);
      return bounds && (bounds.maxX - bounds.minX > bed || bounds.maxY - bounds.minY > bed);
    }).length;
    const whole = boundsOf(bodies.flatMap((item) => item.body))!;
    return {
      objects: bodies.map((item): BuiltObject => ({ name: `Letra ${item.char}`, slabs: clean([{ part: "Corpo", color: "a", region: item.body, z0: 0, z1: change }, { part: "Corpo", color: "a", region: subtract(item.body, item.face), z0: change, z1: depth - 0.8 }, ...paint("Frente", item.face, change, depth, design)]) })),
      warnings: [...(big ? [`${plural(big, "letra passa", "letras passam")} da mesa de ${bed} mm. Diminua o texto.`] : []), ...bodies.flatMap((item) => balanceWarnings(item.body, line).map((warning) => `${item.char}: ${warning}`))],
      notes: [`Letreiro pronto com ${Math.round(whole.maxX - whole.minX)} mm de largura.`],
      flat: bodies.flatMap((item): Slab[] => [{ part: "Corpo", color: "a", region: item.body, z0: 0, z1: 1 }, { part: "Frente", color: "b", region: item.face, z0: 1, z1: 2 }]),
      ground: line,
    };
  },
};

/** Tapa só os furos menores que `limit` mm²: o miolo do A continua aberto. */
const fillHolesUnder = (polys: Poly[], limit: number): Poly[] => polys.map((poly) => ({ outer: poly.outer, holes: poly.holes.filter((hole) => area([{ outer: [...hole].reverse(), holes: [] }]) > limit) }));

// ---- Molde de carimbo de EVA ----

export const evaStamp: StudioModel = {
  label: "Molde de carimbo de EVA",
  summary: "Aperte a massa de EVA no molde e ela sai com o desenho em relevo, pronta para carimbar.",
  formats: ["rectangle", "square", "circle", "heart", "pill"],
  usesBorder: false,
  keepsFirstFont: true,
  styled: true,
  elevation: 0.7,
  defaults: { floor: 2, sink: 2.4, wallHeight: 5, wall: 2, draft: 0.2, press: true, ...threeColors },
  groups: [
    { label: "Molde", open: true, fields: [field("sink", "Fundura do desenho", [1, 5, 0.2]), field("wallHeight", "Altura da parede", [2, 14, 0.5], "É a espessura da base do carimbo."), field("floor", "Espessura do fundo", [1.2, 5, 0.2]), field("wall", "Espessura da parede", [1.6, 5, 0.2]), { kind: "toggle", key: "press", label: "Com prensa", hint: "Placa com pegador, para apertar a massa por igual." }] },
    { label: "Cores", open: true, fields: [...colorFields(["Cor do molde", "A forma."], ["Cor do fundo do desenho", "Só ajuda a enxergar."]), colorC("Cor da prensa", "Peça à parte.")] },
  ],
  defaultDesign: (_font, text) => ({ format: { kind: "rectangle", size: 84 }, objects: [textAt(NUMBER_FONT, text, 0, 4, fitText(text, 64, 18)), iconAt("heart", 0, -17, 10)], border: noBorder }),
  printNotes: ["O molde não sai espelhado de propósito: o carimbo é que sai, e a impressão no papel fica do lado certo.", "Passe um pouco de talco ou óleo no molde antes de apertar a massa de EVA. Espere secar umas 24 horas.", NO_SUPPORT],
  build(design, params) {
    const outline = formatOutline(design);
    const drawn = intersect(designRegion(design), offset(outline, -1.6));
    const wall = num(params, "wall");
    const outer = offset(outline, wall);
    const floor = num(params, "floor");
    const sink = num(params, "sink");
    const top = floor + sink;
    // O desenho abre um pouco para cima, em dois degraus: a massa solta sem rasgar.
    const wells = [drawn, offset(drawn, num(params, "draft"))];
    const slabs: Slab[] = [
      { part: "Molde", color: "a", region: outer, z0: 0, z1: floor - 0.4 },
      { part: "Molde", color: "a", region: subtract(outer, wells[0]), z0: floor - 0.4, z1: floor + sink / 2 },
      { part: "Fundo do desenho", color: "b", region: wells[0], z0: floor - 0.4, z1: floor },
      { part: "Molde", color: "a", region: subtract(outer, wells[1]), z0: floor + sink / 2, z1: top },
      { part: "Molde", color: "a", region: subtract(outer, outline), z0: top, z1: top + num(params, "wallHeight") },
    ];
    const objects: BuiltObject[] = [{ name: "Molde", slabs: clean(slabs), lay: { y: 0, z: 0 } }];
    const bounds = boundsOf(outline)!;
    if (on(params, "press")) {
      const plate = offset(outline, -0.4);
      const grip = intersect(offset([rect(-(bounds.maxX - bounds.minX) * 0.26, -2, (bounds.maxX - bounds.minX) * 0.26, 2)], 3), plate);
      objects.push({ name: "Prensa", slabs: clean([{ part: "Prensa", color: "c", region: plate, z0: 0, z1: 3 }, { part: "Prensa", color: "c", region: grip, z0: 3, z1: 17 }]), lay: { y: 0, z: -(bounds.maxY - bounds.minY) - wall - 10 } });
    }
    return {
      objects,
      warnings: drawn.length ? [] : [EMPTY],
      flat: [{ part: "Molde", color: "a", region: outer, z0: 0, z1: 1 }, { part: "Desenho", color: "b", region: drawn, z0: 1, z1: 2 }, { part: "Parede", color: "a", region: stroke(outline, 0.6), z0: 1, z1: 2 }],
      ground: 0,
    };
  },
};

// ---- Ímã de Natal para botton ----

export const buttonMagnet: StudioModel = {
  label: "Ímã de Natal para botton",
  summary: "Moldura de Natal para a foto em botton, aberta atrás, com encaixe para dois ímãs.",
  formats: ["circle", "scallop", "square", "star", "hexagon"],
  usesBorder: false,
  styled: true,
  defaults: { button: 58, buttonDepth: 4.4, clearance: 0.25, magnet: 8, magnetDepth: 2, reliefHeight: 1.2, ...threeColors },
  groups: [
    { label: "Botton", open: true, fields: [field("button", "Diâmetro do botton", [25, 80, 0.5], "Meça o seu. Os comuns têm 44, 50 e 58 mm."), field("buttonDepth", "Fundura do encaixe", [2, 8, 0.2]), field("clearance", "Folga em volta", [0, 0.8, 0.05])] },
    { label: "Ímãs", open: true, fields: [field("magnet", "Diâmetro do ímã", [4, 15, 0.5]), field("magnetDepth", "Espessura do ímã", [1, 4, 0.2])] },
    { label: "Relevo", fields: [field("reliefHeight", "Altura do enfeite", [0.6, 3, 0.2])] },
    { label: "Cores", open: true, fields: [...colorFields(["Cor da moldura", "O corpo."], ["Cor das folhas", "Ícones do editor."]), colorC("Cor do laço", "O laço de baixo.")] },
  ],
  defaultDesign: () => ({
    format: { kind: "circle", size: 92 },
    objects: Array.from({ length: 11 }, (_, i) => {
      const angle = -90 + ((i + 1) * 360) / 12;
      const at = 38.6;
      return iconAt(i % 2 ? "holly" : "leaf", Math.cos((angle * Math.PI) / 180) * at, Math.sin((angle * Math.PI) / 180) * at, i % 2 ? 13 : 8.4, angle - 60);
    }),
    border: noBorder,
  }),
  opening: { colorA: "#FFFDF7", colorB: "#2E7D4F", colorC: "#C62F3B" },
  printNotes: ["O botton entra pela frente e para numa abinha; atrás é aberto, para empurrar com o dedo na hora de trocar a foto.", "Os ímãs entram por trás. Confira o polo antes de colar.", NO_SUPPORT],
  build(design, params) {
    const button = num(params, "button");
    const pocket = circle(button + num(params, "clearance") * 2);
    const outline = unite(formatOutline(design), circle(button + 12));
    const bounds = boundsOf(outline)!;
    const back = 1.2;
    const magnetDepth = num(params, "magnetDepth");
    const top = back + Math.max(num(params, "buttonDepth"), magnetDepth - 0.2);
    const reach = button / 2 + num(params, "magnet") / 2 + 1.6;
    // Dois ímãs em cima, onde a moldura é cheia; crescem uma orelha se faltar largura.
    const spots = [-1, 1].map((side): Point => [side * reach * 0.77, reach * 0.64]);
    const magnets = spots.flatMap(([x, y]) => circle(num(params, "magnet") + 0.3, x, y));
    const body = unite(outline, offset(magnets, 1.6));
    const bow = transform(iconBow(), 30, 0, 0, bounds.minY + 5);
    const whole = unite(body, offset(bow, 1));
    const frame = subtract(whole, circle(button - 4));
    const face = subtract(whole, offset(pocket, 0.6));
    const relief = subtract(intersect(designRegion(design), offset(face, -0.4)), offset(bow, 1));
    const rise = num(params, "reliefHeight");
    const slabs: Slab[] = [
      { part: "Moldura", color: "a", region: subtract(frame, magnets), z0: 0, z1: back },
      { part: "Moldura", color: "a", region: subtract(subtract(whole, pocket), magnets), z0: back, z1: magnetDepth + 0.2 },
      { part: "Moldura", color: "a", region: subtract(whole, pocket), z0: magnetDepth + 0.2, z1: top },
      { part: "Filete", color: "c", region: subtract(offset(pocket, 1.6), offset(pocket, 0.5)), z0: top, z1: top + 0.8 },
      ...paint("Folhas", subtract(relief, offset(pocket, 2)), top, top + rise, design),
      { part: "Laço", color: "c", region: subtract(bow, offset(pocket, 0.4)), z0: top, z1: top + rise + 0.6 },
    ];
    const photo: Slab[] = [
      { part: "Botton", color: "#E9E9EC", region: circle(button), z0: back, z1: top + 0.4 },
      { part: "Foto", color: "#BFDDF2", region: circle(button - 2), z0: top + 0.4, z1: top + 0.5 },
      { part: "Foto", color: "#FFD979", region: circle(button * 0.18, button * 0.18, button * 0.18), z0: top + 0.5, z1: top + 0.6 },
      { part: "Foto", color: "#7FB58A", region: intersect([...circle(button, -button * 0.3, -button * 0.62), ...circle(button * 0.9, button * 0.36, -button * 0.6)], circle(button - 2)), z0: top + 0.5, z1: top + 0.65 },
    ];
    return { objects: [{ name: "Moldura", slabs: clean(slabs) }], ghosts: [{ name: "Botton", slabs: photo }], warnings: [], ground: boundsOf(whole)!.minY };
  },
};

let bowCache: Poly[] | null = null;
/** Laço de presente, na largura 1. */
function iconBow(): Poly[] {
  bowCache ??= (() => {
    const loop = (side: 1 | -1): Poly[] => {
      const wing: Poly = normalize([[side * 6, 0], [side * 38, 21], [side * 42, 0], [side * 38, -21]]);
      const [from, to] = side > 0 ? [24, 33] : [-33, -24];
      return subtract(offset([wing], 6), offset([rect(from, -5, to, 5)], 3));
    };
    const tail = strokeLines([[[-4, -4], [-21, -42]], [[4, -4], [21, -42]]], 13);
    const whole = union([...loop(1), ...loop(-1), ...tail, ...offset([rect(-6, -8, 6, 8)], 4)]);
    const bounds = boundsOf(whole)!;
    return transform(whole, 1 / (bounds.maxX - bounds.minX), 0, 0, 0);
  })();
  return bowCache;
}

// ---- Rosas ----

const roseColors = [colorC("Cor das folhas", "Atrás da flor."), { kind: "color", key: "colorP", label: "Cor das pétalas", hint: "A flor." } as Field];

/** Folhas em volta da rosa de largura `size`. */
const roseLeaves = (size: number, angles: number[]): Poly[] => union(angles.flatMap((angle) => leaf(-Math.sin((angle * Math.PI) / 180) * size * 0.34, Math.cos((angle * Math.PI) / 180) * size * 0.34, size * 0.4, angle)));

export const roseKeychain: StudioModel = {
  label: "Chaveiro de rosa com texto",
  summary: "Rosa com folhas e a frase em arco embaixo. Presente de mãe, professora e madrinha.",
  formats: null,
  usesBorder: false,
  styled: true,
  defaults: { size: 44, baseDepth: 2.4, reliefHeight: 0.8, holeDiameter: 4, ...threeColors, colorP: "#E8637F" },
  groups: [
    { label: "Chaveiro", open: true, fields: [field("size", "Largura da rosa", [28, 80, 1]), field("baseDepth", "Espessura da base", [1.6, 5, 0.2]), field("reliefHeight", "Altura do relevo", [0.4, 2, 0.2]), field("holeDiameter", "Diâmetro do furo", [2.5, 8, 0.5])] },
    { label: "Cores", open: true, fields: [...colorFields(["Cor da base", "Aparece entre as pétalas."], ["Cor da frase", "O relevo."]), ...roseColors] },
  ],
  defaultDesign: (font, text) => ({ format: { kind: "square", size: 60 }, objects: [textAt(font, text, 0, -27.5, fitText(text, 72, 7.4), { arc: -27.5 })], border: noBorder }),
  opening: { colorA: "#1D1D21", colorB: "#FFFFFF", colorC: "#4FA36B", colorP: "#EE8FB0" },
  printNotes: ["A frase corre em arco: no editor, mude o raio do texto se trocar o tamanho da rosa.", RING_NOTE, NO_SUPPORT],
  build(design, params) {
    const size = num(params, "size");
    const { rings, outline } = rose();
    const petals = rings.map((ring) => transform(ring, size, 0, 0, 0));
    const flower = transform(outline[0], size, 0, 0, 0);
    const leaves = subtract(roseLeaves(size, [58, -58]), offset(flower, 0.8));
    const drawn = subtract(designRegion(design), offset(unite(flower, leaves), 0.5));
    const wordArea = drawn.length ? offset(offset(designRegion(design), 5), -2.6) : [];
    const base = fillHoles(union([...offset(flower, 1.6), ...offset(leaves, 1.4), ...wordArea]));
    const { tab, hole } = topTab(base, num(params, "holeDiameter"));
    const plate = subtract(unite(base, tab), hole);
    const depth = num(params, "baseDepth");
    const rise = num(params, "reliefHeight");
    const slabs: Slab[] = [
      { part: "Base", color: "a", region: plate, z0: 0, z1: depth },
      { part: "Folhas", color: "c", region: subtract(leaves, offset(hole, 1)), z0: depth, z1: depth + rise },
      // Miolo mais alto que as pétalas de fora: a rosa ganha volume.
      ...petals.map((region, i): Slab => ({ part: "Pétalas", color: "p", region: subtract(region, offset(hole, 1)), z0: depth, z1: depth + rise + i * 0.4 })),
      ...paint("Frase", drawn, depth, depth + rise, design),
    ];
    return { objects: [{ name: "Chaveiro", slabs: clean(slabs) }], warnings: plate.length > 1 ? [`O chaveiro sai em ${plate.length} pedaços. Aproxime a frase da rosa.`] : [], ground: boundsOf(plate)!.minY };
  },
};

export const roseScrunchie: StudioModel = {
  label: "Rosa para elástico de cabelo",
  summary: "Rosa em camadas com passador atrás, para prender em xuxinha, laço ou embalagem.",
  formats: null,
  usesBorder: false,
  styled: true,
  azimuth: -0.35,
  defaults: { size: 58, petal: 2, slot: 14, slotWidth: 4, ...threeColors, colorP: "#E8637F" },
  groups: [
    { label: "Rosa", open: true, fields: [field("size", "Largura da rosa", [35, 100, 1]), field("petal", "Altura de cada volta", [1, 5, 0.2])] },
    { label: "Passador", open: true, fields: [field("slot", "Comprimento da fenda", [6, 40, 1]), field("slotWidth", "Largura da fenda", [2, 8, 0.5])] },
    { label: "Cores", open: true, fields: [...colorFields(["Cor do miolo", "Entre as pétalas."], ["Cor do nome", "Se houver texto."]), ...roseColors] },
  ],
  defaultDesign: () => ({ format: { kind: "square", size: 80 }, objects: [], border: noBorder }),
  opening: { colorA: "#A92F55", colorB: "#FFFFFF", colorC: "#4FA36B", colorP: "#E8637F" },
  printNotes: ["São duas peças: a rosa e o passador, colado atrás. O elástico passa por baixo da ponte dele.", "Texto ou ícone posto no editor vai sobre a rosa.", NO_SUPPORT],
  build(design, params) {
    const size = num(params, "size");
    const step = num(params, "petal");
    const { rings, outline } = rose();
    const petals = rings.map((ring) => transform(ring, size, 0, 0, 0));
    const flower = transform(outline[0], size, 0, 0, 0);
    const leaves = subtract(roseLeaves(size, [38, 78, -100, -142]), flower);
    const drawn = designRegion(design);
    const base = 2;
    const slabs: Slab[] = [
      { part: "Miolo", color: "a", region: unite(flower, offset(leaves, 0.4)), z0: 0, z1: base },
      { part: "Folhas", color: "c", region: leaves, z0: base, z1: base + 1 },
    ];
    // Cada volta sobe um degrau e o que está por dentro dela sobe junto.
    petals.forEach((region, i) => {
      const inner = fillHoles(offset(union(petals.slice(i).flat()), 1));
      slabs.push({ part: "Miolo", color: "a", region: offset(inner, -1), z0: base + i * step, z1: base + i * step + step * 0.5 });
      slabs.push({ part: "Pétalas", color: "p", region, z0: base + i * step + step * 0.5, z1: base + (i + 1) * step });
    });
    const top = base + 4 * step;
    if (drawn.length) slabs.push(...paint("Nome", drawn, base, top + 1, design));
    const long = num(params, "slot");
    const wide = num(params, "slotWidth");
    const bar = 7;
    const strap = offset([rect(-bar / 2 - wide - 4 + 2, -long / 2 - 4 + 2, bar / 2 + wide + 4 - 2, long / 2 + 4 - 2)], 2);
    const slots = [rect(-bar / 2 - wide, -long / 2, -bar / 2, long / 2), rect(bar / 2, -long / 2, bar / 2 + wide, long / 2)];
    // A ponte fica afastada da rosa pela altura da beirada: é o espaço do elástico.
    const buckle: Slab[] = [
      { part: "Passador", color: "a", region: subtract(strap, slots), z0: 0, z1: 1.8 },
      { part: "Passador", color: "a", region: subtract(strap, [rect(-bar / 2 - wide, -long / 2, bar / 2 + wide, long / 2)]), z0: 1.8, z1: 4 },
    ];
    return {
      objects: [{ name: "Rosa", slabs: clean(slabs) }, { name: "Passador", slabs: clean(buckle), shiftZ: -4 }],
      warnings: Math.hypot(bar / 2 + wide + 4, long / 2 + 4) > size * 0.46 ? ["O passador aparece atrás da rosa. Diminua a fenda ou aumente a flor."] : [],
      ground: boundsOf(unite(flower, leaves))!.minY,
    };
  },
};
