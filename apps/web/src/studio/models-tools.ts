/**
 * Modelos que marcam, cortam ou vão para colorir: cortador, carimbo, ejetor, desenho para
 * colorir, marcador de página e letra grande.
 */
import { designColors, designRegion, formatOutline, newId, objectOutline, solidRegion, type Design } from "./design";
import { area, boundsOf, intersect, offset, shape, subtract, transform, unite } from "./geometry";
import {
  balanceWarnings,
  baseCutField,
  clean,
  colorFields,
  COLORS,
  cutBelow,
  fillHoles,
  fitText,
  handle,
  lineArt,
  mirror,
  num,
  on,
  paint,
  PATTERN_DEFAULTS,
  patternGroup,
  patternHeightField,
  patternRegion,
  SOCKET,
  socketPlate,
  textDesign,
  type Slab,
  type Params,
  type StudioModel,
} from "./model-kit";

const EMPTY = "O desenho está vazio. Abra o editor e coloque um texto, uma forma ou uma imagem.";
export const FOOD_NOTE =
  "Para usar com alimento, confira se o filamento é próprio para isso. As linhas de camada guardam resíduo: lave bem e troque a peça com o tempo.";

// ---- Cortador com marcador ----

export const cookieCutter: StudioModel = {
  label: "Cortador com marcador",
  summary: "Corta a massa pelo contorno e marca o desenho com uma segunda peça.",
  formats: ["heart", "scallop", "cloud", "circle", "arch", "ticket", "square", "rectangle", "hexagon", "star", "bone"],
  usesBorder: true,
  elevation: 0.7,
  defaults: { byFormat: true, height: 14, wall: 1.2, blade: 0.6, flange: 4, withMarker: true, markDepth: 2, ...COLORS },
  groups: [
    {
      label: "Corte",
      open: true,
      fields: [
        {
          kind: "toggle",
          key: "byFormat",
          label: "Cortar pelo formato",
          hint: "Desligado, corta pelo contorno do próprio desenho, com a folga da borda. Bom para imagem.",
        },
        { kind: "mm", key: "height", label: "Altura do cortador", range: [8, 30, 1] },
        { kind: "mm", key: "wall", label: "Espessura da parede", range: [0.8, 2.4, 0.2] },
        { kind: "mm", key: "blade", label: "Espessura do fio de corte", hint: "Os últimos 3 mm.", range: [0.4, 1.2, 0.1] },
        { kind: "mm", key: "flange", label: "Aba de apoio", hint: "Onde a mão empurra.", range: [2, 10, 0.5] },
      ],
    },
    {
      label: "Marcador",
      open: true,
      fields: [
        { kind: "toggle", key: "withMarker", label: "Incluir marcador", hint: "Peça separada que imprime o desenho na massa." },
        { kind: "mm", key: "markDepth", label: "Altura da marca", range: [1, 5, 0.5], when: (params) => on(params, "withMarker") },
      ],
    },
    {
      label: "Cores",
      fields: colorFields(["Cor do cortador", "O cortador e a placa do marcador."], ["Cor da marca", "O relevo do marcador."]),
    },
  ],
  defaultDesign: textDesign("scallop", 75, 24, 0, 0),
  printNotes: ["O cortador sai com a aba na mesa e o fio para cima.", "A peça sai espelhada de propósito: na massa fica do lado certo.", FOOD_NOTE],
  build(design, params) {
    const drawn = designRegion(design);
    const byFormat = on(params, "byFormat");
    const gap = design.border.enabled ? design.border.width : 0;
    const outline = mirror(byFormat ? formatOutline(design) : fillHoles(offset(drawn, gap)));
    const bounds = boundsOf(outline);
    if (!bounds) return { objects: [], warnings: [EMPTY], ground: 0 };
    const wall = num(params, "wall");
    const height = num(params, "height");
    const ring = (width: number) => subtract(offset(outline, width), outline);
    const cutter: Slab[] = [
      { part: "Cortador", color: "a", region: ring(wall + num(params, "flange")), z0: 0, z1: 2 },
      { part: "Cortador", color: "a", region: ring(wall), z0: 2, z1: height - 3 },
      { part: "Cortador", color: "a", region: ring(Math.min(wall, num(params, "blade"))), z0: height - 3, z1: height },
    ];
    const warnings: string[] = [];
    if (outline.length > 1) {
      warnings.push(`O contorno sai em ${outline.length} pedaços. Ligue ou aumente a borda do desenho até virar um só.`);
    }
    const objects = [{ name: "Cortador", slabs: clean(cutter) }];
    const flat: Slab[] = [{ part: "Cortador", color: "a", region: mirror(offset(outline, wall)), z0: 0, z1: 1 }];
    if (on(params, "withMarker")) {
      const plate = offset(outline, -0.6);
      // Imagem em várias cores marca só as linhas; cheia, viraria uma placa lisa.
      const marks = designColors(design).length > 1 ? lineArt(design, drawn, 1) : drawn;
      const relief = intersect(mirror(marks), plate);
      if (relief.length === 0) warnings.push("Não há desenho para marcar dentro do contorno.");
      flat.push({ part: "Marca", color: "b", region: mirror(relief), z0: 1, z1: 2 });
      objects.push({
        name: "Marcador",
        slabs: clean([
          { part: "Placa", color: "a", region: plate, z0: 0, z1: 3 },
          { part: "Marca", color: "b", region: relief, z0: 3, z1: 3 + num(params, "markDepth") },
        ]),
      });
    }
    return { objects, warnings, flat, ground: bounds.minY - wall - num(params, "flange") };
  },
};

// ---- Carimbo ----

export const stamp: StudioModel = {
  label: "Carimbo com cabo",
  summary: "Placa com o desenho em relevo espelhado e um cabo que encaixa atrás.",
  formats: ["circle", "scallop", "cloud", "square", "rectangle", "heart", "hexagon"],
  usesBorder: false,
  elevation: 0.7,
  defaults: { plateDepth: 6, reliefHeight: 2.5, rim: true, handleLength: 35, handleDiameter: 16, ...COLORS },
  groups: [
    {
      label: "Carimbo",
      open: true,
      fields: [
        { kind: "mm", key: "plateDepth", label: "Espessura da placa", hint: "O cabo entra 4 mm nela.", range: [5, 12, 0.5] },
        { kind: "mm", key: "reliefHeight", label: "Altura do relevo", range: [0.8, 6, 0.2] },
        { kind: "toggle", key: "rim", label: "Aro em volta do desenho" },
      ],
    },
    {
      label: "Cabo",
      fields: [
        { kind: "mm", key: "handleLength", label: "Comprimento", range: [15, 80, 5] },
        { kind: "mm", key: "handleDiameter", label: "Diâmetro", range: [12, 30, 1] },
      ],
    },
    { label: "Cores", fields: colorFields(["Cor do carimbo", "A placa e o cabo."], ["Cor do relevo", "O desenho."]) },
  ],
  defaultDesign: textDesign("circle", 50, 22, 0, 0),
  printNotes: ["O relevo sai espelhado de propósito: carimbado, fica do lado certo.", "O pino do cabo tem 0,15 mm de folga de cada lado. Se ficar solto, cole.", FOOD_NOTE],
  build(design, params) {
    const outline = mirror(formatOutline(design));
    const bounds = boundsOf(outline);
    if (!bounds) return null;
    const depth = num(params, "plateDepth");
    const drawn = designRegion(design);
    const marks = designColors(design).length > 1 ? lineArt(design, drawn, 1) : drawn;
    let relief = intersect(mirror(marks), outline);
    const warnings = relief.length === 0 ? ["Não há desenho sobre o carimbo."] : [];
    if (on(params, "rim")) relief = unite(relief, subtract(outline, offset(outline, -1.2)));
    const slabs: Slab[] = [
      ...socketPlate("Placa", outline, depth),
      { part: "Relevo", color: "b", region: relief, z0: depth, z1: depth + num(params, "reliefHeight") },
    ];
    return {
      objects: [{ name: "Carimbo", slabs: clean(slabs) }, handle(num(params, "handleDiameter") / 2, num(params, "handleLength"))],
      warnings,
      flat: [
        { part: "Placa", color: "a", region: mirror(outline), z0: 0, z1: 1 },
        { part: "Relevo", color: "b", region: mirror(relief), z0: 1, z1: 2 },
      ],
      ground: bounds.minY,
    };
  },
};

// ---- Ejetor de doce ----

export const ejector: StudioModel = {
  label: "Ejetor de doce",
  summary: "Tubo no formato do doce e um êmbolo que marca o desenho e empurra para fora.",
  formats: ["circle", "heart", "square", "hexagon"],
  usesBorder: false,
  elevation: 0.7,
  defaults: { tubeHeight: 35, wall: 1.6, clearance: 0.4, reliefHeight: 1.6, ...COLORS },
  groups: [
    {
      label: "Tubo",
      open: true,
      fields: [
        { kind: "mm", key: "tubeHeight", label: "Altura do tubo", range: [20, 60, 1] },
        { kind: "mm", key: "wall", label: "Espessura da parede", range: [1.2, 3, 0.2] },
      ],
    },
    {
      label: "Êmbolo",
      open: true,
      fields: [
        { kind: "mm", key: "clearance", label: "Folga no tubo", hint: "De cada lado. Preso, aumente.", range: [0.2, 1, 0.05] },
        { kind: "mm", key: "reliefHeight", label: "Altura da marca", range: [0.6, 4, 0.2] },
      ],
    },
    { label: "Cores", fields: colorFields(["Cor do ejetor", "Tubo, êmbolo e cabo."], ["Cor da marca", "O desenho."]) },
  ],
  defaultDesign: textDesign("circle", 34, 16, 0, 0),
  printNotes: [
    "A largura do formato, no editor, é a medida de dentro do tubo: o tamanho do doce.",
    "São três peças: tubo, êmbolo e cabo. O cabo encaixa atrás do êmbolo.",
    FOOD_NOTE,
  ],
  build(design, params) {
    const cavity = mirror(formatOutline(design));
    const bounds = boundsOf(cavity);
    if (!bounds) return null;
    const wall = num(params, "wall");
    const tubeHeight = num(params, "tubeHeight");
    const head = offset(cavity, -num(params, "clearance"));
    const drawn = designRegion(design);
    const marks = designColors(design).length > 1 ? lineArt(design, drawn, 0.8) : drawn;
    const relief = intersect(mirror(marks), head);
    const headDepth = SOCKET + 2;
    const at = tubeHeight * 0.6;
    const radius = Math.max(5.5, Math.min(8, (bounds.maxX - bounds.minX) * 0.25));
    return {
      objects: [
        { name: "Tubo", slabs: clean([{ part: "Tubo", color: "a", region: subtract(offset(cavity, wall), cavity), z0: 0, z1: tubeHeight }]) },
        {
          name: "Êmbolo",
          slabs: clean([
            ...socketPlate("Êmbolo", head, headDepth),
            { part: "Marca", color: "b", region: relief, z0: headDepth, z1: headDepth + num(params, "reliefHeight") },
          ]),
          shiftZ: at,
        },
        handle(radius, tubeHeight + 15, at),
      ],
      warnings: relief.length === 0 ? ["Não há desenho no êmbolo: o doce sai liso."] : [],
      flat: [
        { part: "Êmbolo", color: "a", region: mirror(cavity), z0: 0, z1: 1 },
        { part: "Marca", color: "b", region: mirror(relief), z0: 1, z1: 2 },
      ],
      ground: bounds.minY - wall,
    };
  },
};

// ---- Desenho para colorir ----

export const coloring: StudioModel = {
  label: "Desenho para colorir",
  summary: "Placa clara com as linhas do desenho em relevo, para pintar os espaços.",
  formats: ["square", "arch", "scallop", "cloud", "rectangle", "circle", "heart", "hexagon"],
  usesBorder: false,
  defaults: { plateDepth: 2, lineWidth: 1.2, lineHeight: 1.2, frame: true, colorA: "#F4F4F2", colorB: "#1D1D21" },
  groups: [
    {
      label: "Peça",
      open: true,
      fields: [
        { kind: "mm", key: "plateDepth", label: "Espessura da placa", range: [1.2, 5, 0.2] },
        { kind: "mm", key: "lineWidth", label: "Largura da linha", range: [0.8, 4, 0.2] },
        { kind: "mm", key: "lineHeight", label: "Altura da linha", hint: "Segura a tinta dentro do espaço.", range: [0.4, 4, 0.2] },
        { kind: "toggle", key: "frame", label: "Moldura em volta" },
      ],
    },
    { label: "Cores", open: true, fields: colorFields(["Cor da placa", "O fundo a pintar. Use clara."], ["Cor da linha", "O contorno do desenho."]) },
  ],
  defaultDesign: (font, text) => ({
    format: { kind: "square", size: 120 },
    objects: [
      { id: newId(), kind: "icon", icon: "flower", x: 0, y: 20, rotation: 0, size: 62 },
      { id: newId(), kind: "shape", shape: "circle", x: 0, y: 20, rotation: 0, size: 22 },
      { id: newId(), kind: "text", text, fontUrl: font.url, fontName: font.name, x: 0, y: -34, rotation: 0, size: 32 },
    ],
    border: { enabled: false, width: 1.6 },
  }),
  printNotes: ["Imagem importada em várias cores vira linha também na divisa entre as cores.", "A troca de cor acontece numa altura só."],
  build(design, params) {
    const outline = formatOutline(design);
    const bounds = boundsOf(outline);
    if (!bounds) return null;
    const width = num(params, "lineWidth");
    const depth = num(params, "plateDepth");
    const drawn = intersect(solidRegion(design), outline);
    let lines = intersect(lineArt(design, drawn, width), outline);
    if (on(params, "frame")) lines = unite(lines, subtract(outline, offset(outline, -width * 1.5)));
    const slabs: Slab[] = [
      { part: "Placa", color: "a", region: outline, z0: 0, z1: depth },
      { part: "Linhas", color: "b", region: lines, z0: depth, z1: depth + num(params, "lineHeight") },
    ];
    return { objects: [{ name: "Colorir", slabs: clean(slabs) }], warnings: drawn.length === 0 ? [EMPTY] : [], ground: bounds.minY };
  },
};

// ---- Marcador de página ----

export const bookmark: StudioModel = {
  label: "Marcador de página",
  summary: "Tira fina e flexível com o nome em relevo e furo para fita.",
  formats: ["strip"],
  usesBorder: false,
  defaults: { plateDepth: 0.8, reliefHeight: 0.4, hole: true, holeDiameter: 5, ...COLORS },
  groups: [
    {
      label: "Marcador",
      open: true,
      fields: [
        { kind: "mm", key: "plateDepth", label: "Espessura", hint: "Até 1 mm não marca o livro.", range: [0.4, 2, 0.1] },
        { kind: "mm", key: "reliefHeight", label: "Altura do relevo", range: [0.2, 1.2, 0.1] },
        { kind: "toggle", key: "hole", label: "Furo para fita" },
        { kind: "mm", key: "holeDiameter", label: "Diâmetro do furo", range: [3, 10, 0.5], when: (params) => on(params, "hole") },
      ],
    },
    { label: "Cores", open: true, fields: colorFields(["Cor do marcador", "A tira."], ["Cor do relevo", "O desenho."]) },
  ],
  defaultDesign: (font, text) => ({
    format: { kind: "strip", size: 40 },
    objects: [
      { id: newId(), kind: "text", text, fontUrl: font.url, fontName: font.name, x: 0, y: -8, rotation: 90, size: fitText(text, 84, 24) },
      { id: newId(), kind: "icon", icon: "heart", x: 0, y: 40, rotation: 0, size: 14 },
    ],
    border: { enabled: false, width: 1.6 },
  }),
  printNotes: ["Peça fina: solte da mesa só depois de esfriar.", "Não precisa de suporte."],
  build(design, params) {
    const outline = formatOutline(design);
    const bounds = boundsOf(outline);
    if (!bounds) return null;
    const diameter = num(params, "holeDiameter");
    const hole = on(params, "hole") ? transform(shape("circle"), diameter, 0, 0, bounds.maxY - diameter / 2 - 4) : [];
    const depth = num(params, "plateDepth");
    const relief = subtract(intersect(designRegion(design), outline), offset(hole, 1));
    const slabs: Slab[] = [
      { part: "Marcador", color: "a", region: subtract(outline, hole), z0: 0, z1: depth },
      ...paint("Relevo", relief, depth, depth + num(params, "reliefHeight"), design),
    ];
    return {
      objects: [{ name: "Marcador", slabs: clean(slabs) }],
      warnings: relief.length === 0 ? ["Não há desenho sobre o marcador."] : [],
      ground: bounds.minY,
    };
  },
};

// ---- Letra grande com nome ----

/** Posição do nome entre as camadas: o primeiro texto depois da inicial. */
const nameIndex = (design: Design) => design.objects.findIndex((object, index) => index > 0 && object.kind === "text");

/** Deslocamentos tentados ao posicionar o nome, do mais perto ao mais longe, só para cima. */
const NUDGES = [0, 3, 6, 9, 12]
  .flatMap((dy) => [0, 4, -4, 8, -8, 12, -12].map((dx) => [dx, dy]))
  .sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));

const placeName =
  (x: number, y: number, rotation: number) =>
  (design: Design, params: Params): Design => ({
    ...design,
    objects: design.objects.map((object, index) => {
      if (index !== nameIndex(design) || object.kind !== "text") return object;
      const placed = { ...object, x, y, rotation };
      const letter = boundsOf(objectOutline(design.objects[0]));
      const name = boundsOf(objectOutline(placed));
      if (!letter || !name) return placed;
      // Na vertical o nome encolhe para a altura da letra. Em qualquer posição, fica acima da
      // linha de corte, com folga para a borda: o que descesse dela seria aparado.
      const floor = letter.minY + num(params, "baseCut") + (design.border.enabled ? design.border.width : 0) + 3;
      const room = letter.maxY - floor - 4;
      const shrink = Math.abs(rotation) === 90 ? Math.min(1, room / (name.maxY - name.minY)) : 1;
      const size = Math.round(object.size * shrink * 2) / 2;
      const low = y + (name.minY - y) * shrink;
      const base = { ...placed, size, y: Math.ceil(y + Math.max(0, floor - low)) };
      // O pingo do i pode cair num vão da letra e ficar solto: procura perto dali um lugar em que
      // todo pedaço do nome encoste nela.
      const letterRegion = designRegion({ ...design, objects: [design.objects[0]] });
      for (const [dx, dy] of NUDGES) {
        const candidate = { ...base, x: x + dx, y: base.y + dy };
        const drawn = designRegion({ ...design, objects: [candidate] });
        const region = design.border.enabled ? offset(drawn, design.border.width) : drawn;
        if (region.every((piece) => area(intersect([piece], letterRegion)) > 1)) return candidate;
      }
      return base;
    }),
  });

/** Serifa grossa: dá pé largo para a letra parar em pé e área para a estampa. */
const LETTER_FONT = { name: "Alfa Slab One", url: "/fonts/personalizados/AlfaSlabOne-Regular.ttf" };

export const bigLetter: StudioModel = {
  label: "Letra grande com nome",
  summary: "Uma inicial grossa, em pé, com a frente estampada e o nome encaixado por cima, numa peça à parte.",
  formats: null,
  usesBorder: true,
  styled: true,
  keepsFirstFont: true,
  defaults: { depth: 25, separate: true, nameDepth: 8, pocket: 2, clearance: 0.2, baseCut: 1.5, ...COLORS, ...PATTERN_DEFAULTS },
  groups: [
    patternGroup([patternHeightField]),
    {
      label: "Cores",
      open: true,
      fields: colorFields(["Cor da letra", "O corpo e as laterais."], ["Cor do nome", "A peça da frente."]),
    },
    {
      label: "Letra e nome",
      open: true,
      fields: [
        { kind: "mm", key: "depth", label: "Espessura da letra", hint: "Com 15 mm ou mais fica em pé sozinha.", range: [6, 45, 1] },
        baseCutField,
        { kind: "mm", key: "nameDepth", label: "Espessura do nome", range: [2, 15, 0.5] },
        {
          kind: "toggle",
          key: "separate",
          label: "Nome em peça separada",
          hint: "Imprime à parte e encaixa num rebaixo da letra: cor sem mistura e acabamento limpo. Desligado, sai tudo junto.",
        },
        { kind: "mm", key: "pocket", label: "Fundura do rebaixo", range: [0.6, 5, 0.2], when: (params) => on(params, "separate") },
        { kind: "mm", key: "clearance", label: "Folga do encaixe", hint: "De cada lado. Apertado, aumente.", range: [0.05, 0.6, 0.05], when: (params) => on(params, "separate") },
      ],
    },
  ],
  defaultDesign: (font, text) => ({
    format: { kind: "square", size: 150 },
    objects: [
      { id: newId(), kind: "text", text: [...text.trim()][0]?.toUpperCase() ?? "M", fontUrl: LETTER_FONT.url, fontName: LETTER_FONT.name, x: 0, y: 0, rotation: 0, size: 150 },
      { id: newId(), kind: "text", text: text.toLowerCase(), fontUrl: font.url, fontName: font.name, x: 0, y: -26, rotation: 0, size: fitText(text, 165, 62) },
    ],
    border: { enabled: true, width: 1.2 },
  }),
  layouts: [
    { label: "Nome embaixo", apply: placeName(0, -26, 0) },
    { label: "No meio", apply: placeName(0, 0, 0) },
    { label: "Inclinado", apply: placeName(0, -12, 14) },
    { label: "Na vertical", apply: placeName(-18, 4, 90) },
  ],
  rename: (design, name) => ({
    ...design,
    // A primeira camada é a inicial; o primeiro texto depois dela, o nome.
    objects: design.objects.map((object, index) => {
      if (object.kind !== "text") return object;
      if (index === 0) return { ...object, text: [...name][0].toUpperCase() };
      if (index !== nameIndex(design)) return object;
      return { ...object, text: object.text === object.text.toLowerCase() ? name.toLowerCase() : name };
    }),
  }),
  printNotes: [
    "Letra e nome saem deitados, de frente para cima. O nome encaixa no rebaixo; uma gota de cola garante.",
    "Peça grossa: com 10% de preenchimento já fica firme.",
    "Não precisa de suporte.",
  ],
  bottom: (design) => (design.objects[0] ? boundsOf(objectOutline(design.objects[0]))?.minY ?? null : null),
  build(design, params) {
    const [letterObject, ...others] = design.objects;
    if (!letterObject) return { objects: [], warnings: [EMPTY], ground: 0 };
    const wholeLetter = designRegion({ ...design, objects: [letterObject] });
    const line = (boundsOf(wholeLetter)?.minY ?? 0) + num(params, "baseCut");
    const letter = cutBelow(wholeLetter, line);
    const drawn = designRegion({ ...design, objects: others });
    // Aqui a borda só encorpa o nome, na mesma cor: letra cursiva fina demais quebra.
    const wholeName = design.border.enabled ? offset(drawn, design.border.width) : drawn;
    const name = cutBelow(wholeName, line);
    const bounds = boundsOf(unite(letter, name));
    if (!bounds) return { objects: [], warnings: [EMPTY], ground: 0 };
    const depth = num(params, "depth");
    const nameDepth = num(params, "nameDepth");
    const separate = on(params, "separate");
    const print = patternRegion(offset(letter, -0.8), params, name);
    const pocket = Math.min(num(params, "pocket"), nameDepth - 0.6, depth - 2);
    const letterSlabs: Slab[] = separate
      ? [
          { part: "Letra", color: "a", region: letter, z0: 0, z1: depth - pocket },
          { part: "Letra", color: "a", region: subtract(letter, offset(name, num(params, "clearance"))), z0: depth - pocket, z1: depth },
        ]
      : [
          { part: "Letra", color: "a", region: subtract(letter, name), z0: 0, z1: depth },
          // Junto, o nome desce até a mesa: o que passa da letra não fica no ar.
          ...paint("Nome", name, 0, depth + nameDepth, design),
        ];
    letterSlabs.push({ part: "Estampa", color: "p", region: print, z0: depth, z1: depth + num(params, "patternHeight") });
    const objects = [{ name: "Letra", slabs: clean(letterSlabs), shiftZ: 0 }];
    if (separate && name.length) {
      objects.push({ name: "Nome", slabs: clean(paint("Nome", name, 0, nameDepth, design)), shiftZ: depth - pocket });
    }
    const warnings: string[] = [];
    if (others.length === 0) warnings.push("Só há a letra. Acrescente o nome no editor, numa camada acima dela.");
    warnings.push(...balanceWarnings(letter, line));
    if (area(wholeName) - area(name) > 1) warnings.push("O nome passa da linha de corte da base e será aparado. Suba o nome no editor.");
    const loose = name.filter((part) => area(intersect([part], letter)) < 1).length;
    if (loose > 0) {
      warnings.push(
        `${loose === 1 ? "Um pedaço do nome não encosta" : `${loose} pedaços do nome não encostam`} na letra e ${loose === 1 ? "ficaria solto" : "ficariam soltos"}. Mova o nome, troque a fonte ou aumente a borda.`,
      );
    }
    return {
      objects,
      warnings,
      flat: [
        { part: "Letra", color: "a", region: letter, z0: 0, z1: 1 },
        { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.5 },
        ...paint("Nome", name, 1, 2, design),
      ],
      ground: line,
    };
  },
};
