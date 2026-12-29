/**
 * Potes com tampa de rosca: porta-pente de cílios, porta-batom, pote, carimbos de massinha, caixa
 * de lenços e organizador de botton. Todos usam a mesma rosca.
 */
import { designRegion, objectOutline, type Design, type DesignObject } from "./design";
import { area, boundsOf, intersect, normalize, offset, rect, subtract, transform, type Point, type Poly } from "./geometry";
import {
  NUMBER_FONT,
  circle,
  clean,
  colorFields,
  COLORS,
  field,
  fitText,
  iconAt,
  INLAY,
  mirror,
  NO_SUPPORT,
  num,
  on,
  paint,
  PATTERN_DEFAULTS,
  patternGroup,
  patternHeightField,
  patternRegion,
  textAt,
  type BuiltObject,
  type Field,
  type Params,
  type Slab,
  type SlabColor,
  type StudioModel,
} from "./model-kit";

const threeColors = { ...COLORS, colorC: "#E3C9A0" };
const noBorder = { enabled: false, width: 1.6 };

// ---- A rosca ----

/** Medidas da rosca. O filete tem 1,2 mm: menos que isso, a linha de camada come o encaixe. */
const THREAD = { depth: 1.2, pitch: 3.6, lidWall: 2, neckWall: 1.6 };
const SCREW_NOTE = "A rosca não foi testada em todas as impressoras: imprima antes o Teste de encaixe e rosca, com o mesmo filamento, e acerte a folga.";
const screwField = field("clearance", "Folga da rosca", [0.15, 0.8, 0.05], "Por dentro da tampa. Dura para girar, aumente.");

/** Quanto a parede e a rosca somam entre o vão de dentro e o lado de fora. */
const wallOf = (clearance: number) => THREAD.lidWall + clearance + THREAD.depth + THREAD.neckWall;

const ring = (outer: number, inner: number) => subtract(circle(outer * 2), circle(inner * 2));

/** Círculo com caneluras, para a mão não escorregar. */
export function fluted(radius: number, count: number, depth: number): Poly[] {
  const points: Point[] = Array.from({ length: count * 10 }, (_, i) => {
    const angle = (i / (count * 10)) * Math.PI * 2;
    const r = radius - depth * (0.5 - 0.5 * Math.cos(angle * count));
    return [Math.cos(angle) * r, Math.sin(angle) * r];
  });
  return [normalize(points)];
}

interface Jar {
  /** Raio de fora do corpo e da tampa. */
  radius: number;
  /** Altura do corpo até onde a tampa encosta. */
  body: number;
  neck: number;
  clearance: number;
  starts: number;
}

/** Pescoço com rosca por fora, apoiado no corpo. */
export function neckSlab(part: string, color: SlabColor, { radius, body, neck, clearance, starts }: Jar): Slab {
  const high = radius - THREAD.lidWall - clearance;
  const wall = radius - wallOf(clearance);
  return {
    part,
    color,
    region: wall > 0.5 ? ring(high, wall) : circle(high * 2),
    z0: body,
    z1: body + neck,
    thread: { side: "outer", wall: wall > 0.5 ? wall : 0, low: high - THREAD.depth, high, pitch: THREAD.pitch, starts },
  };
}

/** Saia da tampa, com rosca por dentro. A tampa imprime de cabeça para baixo, com o topo na mesa. */
export function skirtSlabs(part: string, color: SlabColor, { radius, neck, starts }: Jar, top: number, outline: Poly[]): Slab[] {
  const high = radius - THREAD.lidWall;
  const z1 = top + neck + 0.6;
  const shell = high + 0.8;
  return [
    { part, color, region: subtract(outline, circle((shell - 0.15) * 2)), z0: top, z1 },
    { part, color, region: ring(shell, high - THREAD.depth), z0: top, z1, thread: { side: "inner", wall: shell, low: high - THREAD.depth, high, pitch: THREAD.pitch, starts } },
  ];
}

/** O desenho e a estampa na parede do cilindro, aberta no editor com a frente no centro. */
function wrapped(design: Design, params: Params, radius: number, height: number, part: string) {
  const around = Math.PI * radius;
  const wall = [rect(-around + 0.8, -height / 2 + 1.5, around - 0.8, height / 2 - 1.5)];
  const all = designRegion(design);
  const drawn = intersect(all, wall);
  const print = patternRegion(wall, params, drawn);
  const up = (polys: Poly[]) => transform(polys, 1, 0, 0, height / 2);
  const moved = { ...design, objects: design.objects.map((object) => ({ ...object, y: object.y + height / 2 })) };
  return {
    slabs: [
      { part: "Estampa", color: "p", region: up(print), z0: -0.2, z1: num(params, "patternHeight"), wrap: { radius } },
      ...paint(part, up(drawn), -0.2, num(params, "reliefHeight"), moved).map((slab): Slab => ({ ...slab, wrap: { radius } })),
    ] as Slab[],
    flat: [
      { part: "Parede", color: "a", region: [rect(-around, -height / 2, around, height / 2)], z0: 0, z1: 1 },
      { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.5 },
      ...paint(part, drawn, 1, 2, design),
    ] as Slab[],
    warnings: area(subtract(all, drawn)) > 0.5 ? ["Parte do desenho passa da parede e foi cortada."] : [],
  };
}

const WALL_NOTE = "No editor a parede aparece aberta; o centro é a frente.";
const reliefField = field("reliefHeight", "Altura do relevo", [0.4, 1.6, 0.2]);

// ---- Potes compridos e baixos ----

interface ScrewOptions {
  label: string;
  summary: string;
  inner: [number, number, number, number];
  height: [number, number, number, number];
  neck: number;
  starts: number;
  hint: string;
  /** Tampa alta, com furo para argola. */
  loop: boolean;
  capHeight: number;
  design: StudioModel["defaultDesign"];
  notes?: string[];
}

/** Furo atravessado de lado a lado na tampa: em cada camada, a largura do furo naquela altura. */
function crossHole(outline: Poly[], z0: number, z1: number, diameter: number, middle: number): { region: Poly[]; z0: number; z1: number }[] {
  const steps = Math.round((z1 - z0) / 0.3);
  return Array.from({ length: steps }, (_, i) => {
    const [from, to] = [z0 + ((z1 - z0) * i) / steps, z0 + ((z1 - z0) * (i + 1)) / steps];
    const off = (from + to) / 2 - middle;
    // Em cima o furo fecha em bico, a 45 graus, em vez de arco: não precisa de suporte.
    const r = diameter / 2;
    const half = off > r * 0.7 ? Math.max(0, r * 1.41 - off) : Math.sqrt(Math.max(0, r * r - off * off));
    return { region: half > 0.1 ? subtract(outline, [rect(-half, -500, half, 500)]) : outline, z0: from, z1: to };
  });
}

const screwCase = (options: ScrewOptions): StudioModel => ({
  label: options.label,
  summary: options.summary,
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.3,
  defaults: { inner: options.inner[3], height: options.height[3], clearance: 0.35, reliefHeight: 0.8, ...(options.loop ? { hole: 4 } : {}), ...threeColors, ...PATTERN_DEFAULTS },
  groups: [
    {
      label: "Medidas",
      open: true,
      fields: [
        field("inner", "Diâmetro por dentro", options.inner.slice(0, 3) as [number, number, number], options.hint),
        field("height", "Altura por dentro", options.height.slice(0, 3) as [number, number, number], "Já com a tampa fechada."),
        ...(options.loop ? [field("hole", "Furo da argola", [2.5, 7, 0.5], "Atravessa o alto da tampa.")] : []),
        screwField,
        reliefField,
      ],
    },
    patternGroup([patternHeightField]),
    {
      label: "Cores",
      open: true,
      fields: [...colorFields(["Cor do corpo", "O pote."], ["Cor do desenho", "O relevo."]), { kind: "color", key: "colorC", label: "Cor da tampa", hint: "Peça à parte." }],
    },
  ],
  defaultDesign: options.design,
  printNotes: [...(options.notes ?? []), WALL_NOTE, "Corpo em pé e tampa de cabeça para baixo.", SCREW_NOTE, NO_SUPPORT],
  build(design, params) {
    const clearance = num(params, "clearance");
    const inner = num(params, "inner") / 2;
    const radius = inner + wallOf(clearance);
    const floor = 2;
    const neck = options.neck;
    const jar: Jar = { radius, neck, clearance, starts: options.starts, body: Math.max(14, floor + num(params, "height") - neck) };
    const print = wrapped(design, params, radius, jar.body, "Desenho");
    const outline = fluted(radius, Math.max(16, Math.round(radius * 1.5)), 0.7);
    const top = options.capHeight;
    const hole = options.loop ? num(params, "hole") : 0;
    const head = top - 2;
    const lid: Slab[] = [
      { part: "Tampa", color: "c", region: offset(outline, -0.6), z0: 0, z1: 0.6 },
      ...(hole ? crossHole(outline, 0.6, top, hole, 0.6 + head / 2).map((slab): Slab => ({ part: "Tampa", color: "c", ...slab })) : [{ part: "Tampa", color: "c", region: outline, z0: 0.6, z1: top } as Slab]),
      ...skirtSlabs("Tampa", "c", jar, top, outline),
    ];
    return {
      objects: [
        {
          name: "Pote",
          slabs: clean([
            { part: "Pote", color: "a", region: circle(radius * 2), z0: 0, z1: floor },
            { part: "Pote", color: "a", region: ring(radius, inner), z0: floor, z1: jar.body },
            neckSlab("Pote", "a", jar),
            ...print.slabs,
          ]),
          lay: { y: 0, z: 0 },
        },
        { name: "Tampa", slabs: clean(lid), lid: { y: jar.body + neck + 0.6 + top } },
      ],
      warnings: print.warnings,
      flat: print.flat,
      ground: 0,
    };
  },
});

export const lashCase = screwCase({
  label: "Porta-pente de cílios",
  summary: "Estojo fino com tampa de rosca e furo para argola. Leva o pente, a pinça ou a agulha na bolsa.",
  inner: [8, 30, 0.5, 13],
  height: [50, 160, 1, 108],
  neck: 9,
  starts: 2,
  hint: "Meça o pente e some 1 mm.",
  loop: true,
  capHeight: 11,
  design: (font, text) => ({ format: { kind: "square", size: 60 }, objects: [textAt(font, text, 0, 0, fitText(text, 78, 15), { rotation: 90 })], border: noBorder }),
  notes: ["A argola não vem no arquivo: é de metal, comprada à parte."],
});

export const lipstickCase = screwCase({
  label: "Porta-batom",
  summary: "Estojo do tamanho do batom, com tampa de rosca e o desenho em volta.",
  inner: [15, 34, 0.5, 21],
  height: [40, 110, 1, 76],
  neck: 9,
  starts: 2,
  hint: "Meça a parte mais larga do batom e some 1 mm.",
  loop: false,
  capHeight: 12,
  design: (font, text) => ({ format: { kind: "square", size: 80 }, objects: [textAt(font, text, 0, 0, fitText(text, 50, 17), { rotation: 90 })], border: noBorder }),
});

export const screwPot = screwCase({
  label: "Pote com tampa de rosca",
  summary: "Do potinho de miçanga ao pote alto: a parede toda leva o seu desenho.",
  inner: [20, 130, 1, 56],
  height: [18, 170, 1, 62],
  neck: 11,
  starts: 3,
  hint: "O pote pronto fica uns 10 mm mais largo.",
  loop: false,
  capHeight: 2.6,
  design: (font, text) => ({ format: { kind: "square", size: 140 }, objects: [textAt(font, text, 0, 0, fitText(text, 62, 24))], border: noBorder }),
});

// ---- Carimbos de massinha ----

const isText = (object: DesignObject) => object.kind === "text";

export const doughStamps: StudioModel = {
  label: "Pote com carimbos de massinha",
  summary: "Pote de rosca com carimbos dentro. Cada figura do editor vira a face de um carimbo.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.42,
  defaults: { stamp: 44, stampDepth: 5, markDepth: 1.8, clearance: 0.35, reliefHeight: 0.8, ...threeColors, ...PATTERN_DEFAULTS },
  groups: [
    {
      label: "Carimbos",
      open: true,
      fields: [
        field("stamp", "Diâmetro do carimbo", [30, 70, 1]),
        field("stampDepth", "Espessura de cada face", [4, 10, 0.5]),
        field("markDepth", "Altura da marca", [1, 4, 0.2]),
      ],
    },
    { label: "Pote", fields: [screwField, reliefField] },
    patternGroup([patternHeightField]),
    {
      label: "Cores",
      open: true,
      fields: [...colorFields(["Cor do pote", "O corpo."], ["Cor do nome e das marcas", "O relevo do pote e dos carimbos."]), { kind: "color", key: "colorC", label: "Cor da tampa e dos carimbos", hint: "Peças à parte." }],
    },
  ],
  defaultDesign: (font, text) => ({
    format: { kind: "square", size: 150 },
    objects: [
      textAt(font, text, 0, 52, fitText(text, 74, 24)),
      ...(["star", "heart", "butterfly", "paw", "flower", "rocket"] as const).map((icon, i) => iconAt(icon, ((i % 3) - 1) * 52, i < 3 ? 2 : -50, 28)),
    ],
    border: noBorder,
  }),
  printNotes: [
    "Os textos vão em volta do pote; cada ícone, forma ou imagem vira uma face de carimbo, já espelhada.",
    "Cole as faces de duas em duas, costas com costas: o pino central centraliza. Seis figuras dão três carimbos de dois lados.",
    "Lave as peças depois de usar e guarde a massinha em outro pote: ela resseca.",
    SCREW_NOTE,
    NO_SUPPORT,
  ],
  build(design, params) {
    const clearance = num(params, "clearance");
    const size = num(params, "stamp");
    const depth = num(params, "stampDepth");
    const mark = num(params, "markDepth");
    const figures = design.objects.filter((object) => !isText(object)).slice(0, 12);
    const pairs = Math.max(1, Math.ceil(figures.length / 2));
    const inner = size / 2 + 1;
    const radius = inner + wallOf(clearance);
    const [floor, neck] = [2, 11];
    const jar: Jar = { radius, neck, clearance, starts: 3, body: Math.max(26, floor + pairs * (depth + mark) * 2 + 2 - neck) };
    const words = { ...design, objects: design.objects.filter(isText) };
    // O texto é desenhado em cima das figuras; no pote ele vai para o meio da parede.
    const wordBounds = boundsOf(designRegion(words));
    const drop = wordBounds ? (wordBounds.minY + wordBounds.maxY) / 2 : 0;
    const print = wrapped({ ...words, objects: words.objects.map((object) => ({ ...object, y: object.y - drop })) }, params, radius, jar.body, "Nome");
    const outline = fluted(radius, 36, 0.8);
    const face = circle(size);
    const pin = 8;
    const faces = figures.map((figure, i): { object: BuiltObject; flat: Slab[] } => {
      const own = transform(objectOutline(figure), 1, 0, -figure.x, -figure.y);
      const bounds = boundsOf(own);
      const reach = bounds ? Math.max(Math.hypot(bounds.maxX, bounds.maxY), Math.hypot(bounds.minX, bounds.minY), 1) : 1;
      const drawn = transform(own, Math.min(1, (size / 2 - 2.6) / reach), 0, 0, 0);
      const marks = [...mirror(drawn), ...ring(size / 2, size / 2 - 1.4)];
      const [row, column] = [Math.floor(i / 3), i % 3];
      return {
        object: {
          name: `Carimbo ${i + 1}`,
          slabs: clean([
            // As duas faces de um par têm o furo; o pino, uma pecinha solta, as centraliza.
            { part: "Carimbo", color: "c", region: subtract(face, circle(pin + 0.3)), z0: 0, z1: depth - 1.6 },
            { part: "Carimbo", color: "c", region: face, z0: depth - 1.6, z1: depth },
            { part: "Marca", color: "b", region: marks, z0: depth, z1: depth + mark },
          ]),
          lay: { y: 0, z: radius + size * 0.62 + row * (size + 4) },
          shiftX: (column - 1) * (size + 4),
        },
        flat: [
          { part: "Carimbo", color: "c", region: transform(face, 1, 0, figure.x, figure.y), z0: 0, z1: 1 },
          { part: "Marca", color: "b", region: transform([...drawn, ...ring(size / 2, size / 2 - 1.4)], 1, 0, figure.x, figure.y), z0: 1, z1: 2 },
        ],
      };
    });
    const pins: BuiltObject[] = Array.from({ length: Math.floor(figures.length / 2) }, (_, i) => ({
      name: `Pino ${i + 1}`,
      slabs: clean([{ part: "Pino", color: "c", region: circle(pin), z0: 0, z1: (depth - 1.6) * 2 - 0.4 }]),
      lay: { y: 0, z: radius + 8 },
      shiftX: radius + 10 + i * 12,
    }));
    return {
      objects: [
        {
          name: "Pote",
          slabs: clean([
            { part: "Pote", color: "a", region: circle(radius * 2), z0: 0, z1: floor },
            { part: "Pote", color: "a", region: ring(radius, inner), z0: floor, z1: jar.body },
            neckSlab("Pote", "a", jar),
            ...print.slabs,
          ]),
          lay: { y: 0, z: 0 },
        },
        { name: "Tampa", slabs: clean([{ part: "Tampa", color: "c", region: offset(outline, -0.6), z0: 0, z1: 0.6 }, { part: "Tampa", color: "c", region: outline, z0: 0.6, z1: 2.6 }, ...skirtSlabs("Tampa", "c", jar, 2.6, outline)]), lid: { y: jar.body + neck + 3.2 } },
        ...faces.map((item) => item.object),
        ...pins,
      ],
      warnings: [...print.warnings, ...(figures.length ? [] : ["Falta a figura dos carimbos: acrescente ícones, formas ou imagens no editor."]), ...(figures.length % 2 ? ["Número ímpar de figuras: um carimbo fica com um lado só."] : [])],
      flat: [
        ...(wordBounds ? [{ part: "Pote", color: "a" as const, region: offset([rect(-size * 1.5, wordBounds.minY - 3, size * 1.5, wordBounds.maxY + 3)], 3), z0: 0, z1: 1 }, ...paint("Nome", designRegion(words), 1, 2, words)] : []),
        ...faces.flatMap((item) => item.flat),
      ],
      ground: 0,
    };
  },
};

// ---- Caixa de lenços redonda ----

export const tissueBox: StudioModel = {
  label: "Caixa de lenços redonda",
  summary: "Caixa ripada para um rolo de papel. O papel sai pelo furo da tampa, que é de rosca.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.5,
  defaults: { inner: 122, height: 104, hole: 42, slats: 44, clearance: 0.4, ...threeColors, ...PATTERN_DEFAULTS },
  groups: [
    {
      label: "Caixa",
      open: true,
      fields: [
        field("inner", "Diâmetro por dentro", [60, 135, 1], "Um rolo comum tem de 100 a 120 mm. Tire o tubo de papelão e puxe pelo meio."),
        field("height", "Altura por dentro", [60, 160, 1]),
        field("slats", "Ripas em volta", [16, 70, 2], undefined, { unit: "" }),
        field("hole", "Furo da tampa", [25, 70, 1]),
        screwField,
      ],
    },
    patternGroup(),
    {
      label: "Cores",
      open: true,
      fields: [...colorFields(["Cor da caixa", "O corpo ripado."], ["Cor do desenho", "Embutido na tampa."]), { kind: "color", key: "colorC", label: "Cor da tampa", hint: "Peça à parte." }],
    },
  ],
  defaultDesign: (font, text) => ({
    format: { kind: "square", size: 150 },
    objects: [textAt(font, text, 0, 40, fitText(text, 88, 17), { arc: 40 }), iconAt("flower", 0, -42, 17), iconAt("leaf", -22, -36, 12, 40), iconAt("leaf", 22, -36, 12, -130)],
    border: noBorder,
  }),
  printNotes: ["O desenho da tampa é embutido na primeira camada: sai liso, em duas cores.", "Prefira uma caixa de cor só: a parede não troca de filamento.", SCREW_NOTE, NO_SUPPORT],
  build(design, params) {
    const clearance = num(params, "clearance");
    const inner = num(params, "inner") / 2;
    const radius = inner + wallOf(clearance);
    const [floor, neck, top] = [2.4, 9, 3];
    const jar: Jar = { radius, neck, clearance, starts: 3, body: floor + num(params, "height") - neck };
    const count = Math.round(num(params, "slats"));
    const slat = (Math.PI * 2 * radius) / count;
    const depth = 2.2;
    // Ripas: gomos saltados na parede, com o vão reto entre eles.
    const ribs = Array.from({ length: count }, (_, i) => transform(offset([rect(radius - 1, -slat * 0.31 + 0.8, radius + depth - 0.8, slat * 0.31 - 0.8)], 0.8), 1, (i * 360) / count, 0, 0)).flat();
    const outer = [...circle(radius * 2), ...ribs];
    const body = offset(outer, 0);
    const cover = circle((radius + depth) * 2);
    const hole = circle(num(params, "hole"));
    const plate = subtract(cover, hole);
    const drawn = intersect(designRegion(design), subtract(offset(cover, -3), offset(hole, 3)));
    const rings = [...subtract(offset(hole, 3), offset(hole, 1.6)), ...subtract(offset(cover, -1.6), offset(cover, -3))];
    const print = patternRegion(subtract(offset(cover, -4), offset(hole, 4)), params, drawn);
    const marks = [...drawn, ...rings];
    return {
      objects: [
        {
          name: "Caixa",
          slabs: clean([
            { part: "Caixa", color: "a", region: cover, z0: 0, z1: 3 },
            { part: "Caixa", color: "a", region: subtract(body, circle(inner * 2)), z0: 3, z1: jar.body },
            neckSlab("Caixa", "a", jar),
          ]),
          lay: { y: 0, z: 0 },
        },
        {
          name: "Tampa",
          slabs: clean([
            { part: "Tampa", color: "c", region: subtract(plate, mirror([...marks, ...print])), z0: 0, z1: INLAY },
            { part: "Estampa", color: "p", region: mirror(print), z0: 0, z1: INLAY },
            ...paint("Desenho", offset(marks, 0), 0, INLAY, design).map((slab): Slab => ({ ...slab, region: mirror(slab.region) })),
            { part: "Tampa", color: "c", region: plate, z0: INLAY, z1: top },
            ...skirtSlabs("Tampa", "c", jar, top, cover),
          ]),
          lid: { y: jar.body + neck + 0.6 + top },
        },
      ],
      warnings: area(subtract(designRegion(design), drawn)) > 0.5 ? ["Parte do desenho cai no furo ou passa da tampa e foi cortada."] : [],
      flat: [
        { part: "Tampa", color: "c", region: plate, z0: 0, z1: 1 },
        { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.5 },
        ...paint("Desenho", offset(marks, 0), 1, 2, design),
      ],
      ground: 0,
    };
  },
};

// ---- Organizador de botton ----

export const buttonTube: StudioModel = {
  label: "Organizador de insumos de botton",
  summary: "Tubo com janela na frente para tirar as peças e tampa que fecha com um giro curto.",
  formats: null,
  usesBorder: false,
  keepsFirstFont: true,
  styled: true,
  elevation: 0.3,
  defaults: { button: 45, height: 110, window: 15, withLid: true, clearance: 0.35, reliefHeight: 0.8, ...threeColors, ...PATTERN_DEFAULTS },
  groups: [
    {
      label: "Medidas",
      open: true,
      fields: [
        field("button", "Diâmetro da peça", [20, 80, 0.5], "Meça a peça crua, antes de prensar. O tubo ganha 1 mm de folga."),
        field("height", "Altura da pilha", [40, 170, 1]),
        field("window", "Largura da janela", [8, 40, 1], "Por onde o dedo empurra a peça e se vê quanto falta."),
        { kind: "toggle", key: "withLid", label: "Com tampa" } as Field,
        screwField,
        reliefField,
      ],
    },
    patternGroup([patternHeightField]),
    {
      label: "Cores",
      open: true,
      fields: [...colorFields(["Cor do tubo", "O corpo."], ["Cor da etiqueta", "O relevo."]), { kind: "color", key: "colorC", label: "Cor da tampa", hint: "Peça à parte." }],
    },
  ],
  defaultDesign: (_font, text) => ({ format: { kind: "square", size: 150 }, objects: [textAt(NUMBER_FONT, text, 20, 0, fitText(text, 82, 12), { rotation: 90 })], border: noBorder }),
  printNotes: ["Faça um tubo para cada insumo: frente, trás, papel e acetato. Vários nomes de uma vez resolve.", WALL_NOTE, "O alto da janela fecha em bico, então imprime sem suporte.", SCREW_NOTE],
  build(design, params) {
    const clearance = num(params, "clearance");
    const inner = num(params, "button") / 2 + 0.5;
    const radius = inner + wallOf(clearance);
    const [floor, neck] = [2.4, 7];
    const withLid = on(params, "withLid");
    const jar: Jar = { radius, neck, clearance, starts: 6, body: floor + num(params, "height") };
    const half = num(params, "window") / 2;
    const [low, high] = [floor + 4, jar.body - 8];
    const around = Math.PI * radius;
    const open = (width: number, z0: number, z1: number) => rect(-width, z0 - jar.body / 2, width, z1 - jar.body / 2);
    // Na parede aberta, a janela é um retângulo com bico; nada de relevo ali.
    const flatWindow = [normalize([[-half, low], [half, low], [half, high - half], [0, high], [-half, high - half]].map(([x, y]) => [x, y - jar.body / 2] as Point))];
    const frame = offset(flatWindow, 1.6);
    const wall = [rect(-around + 0.8, -jar.body / 2 + 1.5, around - 0.8, jar.body / 2 - 1.5)];
    const all = designRegion(design);
    const drawn = subtract(intersect(all, wall), offset(frame, 0.4));
    const print = patternRegion(subtract(wall, offset(frame, 0.8)), params, drawn);
    const up = (polys: Poly[]) => transform(polys, 1, 0, 0, jar.body / 2);
    const moved = { ...design, objects: design.objects.map((object) => ({ ...object, y: object.y + jar.body / 2 })) };
    const shell = ring(radius, inner);
    const cut = (width: number) => subtract(shell, [rect(-width, -radius - 2, width, 0)]);
    const tip = Array.from({ length: Math.ceil(half / 0.4) }, (_, i): Slab => {
      const steps = Math.ceil(half / 0.4);
      return { part: "Tubo", color: "a", region: cut(half * (1 - (i + 0.5) / steps)), z0: high - half + (half * i) / steps, z1: high - half + (half * (i + 1)) / steps };
    });
    const wrap = { radius };
    const outline = fluted(radius, Math.round(radius * 1.4), 0.8);
    const objects: BuiltObject[] = [
      {
        name: "Tubo",
        slabs: clean([
          { part: "Tubo", color: "a", region: circle(radius * 2), z0: 0, z1: floor },
          { part: "Tubo", color: "a", region: shell, z0: floor, z1: low },
          { part: "Tubo", color: "a", region: cut(half), z0: low, z1: high - half },
          ...tip,
          { part: "Tubo", color: "a", region: shell, z0: high, z1: jar.body },
          ...(withLid ? [neckSlab("Tubo", "a", jar)] : []),
          { part: "Estampa", color: "p", region: up(print), z0: -0.2, z1: num(params, "patternHeight"), wrap },
          ...paint("Etiqueta", up(drawn), -0.2, num(params, "reliefHeight"), moved).map((slab): Slab => ({ ...slab, wrap })),
        ]),
        lay: { y: 0, z: 0 },
      },
    ];
    if (withLid) {
      objects.push({
        name: "Tampa",
        slabs: clean([{ part: "Tampa", color: "c", region: offset(outline, -0.6), z0: 0, z1: 0.6 }, { part: "Tampa", color: "c", region: outline, z0: 0.6, z1: 2.4 }, ...skirtSlabs("Tampa", "c", jar, 2.4, outline)]),
        lid: { y: jar.body + neck + 3 },
      });
    }
    // Peças empilhadas, só para mostrar o uso.
    const pile: Slab[] = Array.from({ length: Math.floor((num(params, "height") * 0.72) / 5) }, (_, i) => ({ part: "Peças", color: i % 2 ? "#D9DCE3" : "#C3C8D2", region: circle(inner * 2 - 1), z0: floor + i * 5, z1: floor + i * 5 + 4.4 }));
    return {
      objects,
      ghosts: [{ name: "Peças", slabs: pile, lay: { y: 0, z: 0 } }],
      warnings: area(subtract(all, drawn)) > 0.5 ? ["Parte do desenho cai na janela ou passa da parede e foi cortada."] : [],
      flat: [
        { part: "Tubo", color: "a", region: subtract([open(around, 0, jar.body)], flatWindow), z0: 0, z1: 1 },
        { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.5 },
        ...paint("Etiqueta", drawn, 1, 2, design),
      ],
      thumb: [
        { part: "Tubo", color: "a", region: subtract([open(around, 0, jar.body)], flatWindow), z0: 0, z1: 1 },
        { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.5 },
        ...paint("Etiqueta", drawn, 1, 2, design),
      ],
      ground: 0,
    };
  },
};

// ---- Teste de encaixe e rosca ----

export const fitTest: StudioModel = {
  label: "Teste de encaixe e rosca",
  summary: "Cinco furos com folgas de 0,1 a 0,5 mm, um pino e um parafuso com porca. Imprima antes das peças de encaixe.",
  formats: null,
  usesBorder: false,
  keepsFirstFont: true,
  elevation: 0.7,
  defaults: { pin: 10, clearance: 0.35, ...COLORS },
  groups: [
    { label: "Teste", open: true, fields: [field("pin", "Diâmetro do pino", [6, 20, 1]), screwField] },
    { label: "Cores", open: true, fields: colorFields(["Cor das peças", "Tudo."], ["Cor dos números", "O relevo."]) },
  ],
  defaultDesign: () => ({ format: { kind: "square", size: 100 }, objects: [textAt(NUMBER_FONT, "Folga", 0, 19.5, 7)], border: noBorder }),
  printNotes: [
    "O pino entra em todos os furos? A menor folga em que ele entra sem força é a sua: use-a nas peças de encaixe.",
    "Rosca dura: suba a folga da rosca em 0,05 e imprima só a porca de novo.",
    "Repita quando trocar de filamento ou de bico.",
  ],
  build(design, params) {
    const pin = num(params, "pin");
    const clearance = num(params, "clearance");
    const pitch = pin + 8;
    const gaps = [0.1, 0.2, 0.3, 0.4, 0.5];
    const wide = pitch * gaps.length + 6;
    const plate = offset([rect(-wide / 2 + 4, -14 + 4, wide / 2 - 4, 28 - 4)], 4);
    const holes = gaps.flatMap((gap, i) => circle(pin + gap * 2, (i - 2) * pitch, -3));
    // Bolinhas contam a folga: um ponto = 0,1 mm. Dispensa fonte e se lê em qualquer tamanho.
    const dots = gaps.flatMap((_, i) => Array.from({ length: i + 1 }, (_, k) => circle(1.8, (i - 2) * pitch + (k - i / 2) * 2.7, 9)).flat());
    const marks = intersect([...designRegion(design), ...dots], offset(plate, -1));
    const radius = 15;
    const jar: Jar = { radius, neck: 14, clearance, starts: 2, body: 5 };
    const outline = fluted(radius, 20, 0.8);
    return {
      objects: [
        { name: "Placa de folgas", slabs: clean([{ part: "Placa", color: "a", region: subtract(plate, holes), z0: 0, z1: 5 }, ...paint("Marcas", marks, 5, 5.8, design)]), lay: { y: 0, z: -10 } },
        { name: "Pino", slabs: clean([{ part: "Pino", color: "a", region: circle(pin + 5), z0: 0, z1: 3 }, { part: "Pino", color: "a", region: circle(pin), z0: 3, z1: 17 }]), lay: { y: 0, z: 46 }, shiftX: -wide / 2 + 14 },
        { name: "Parafuso", slabs: clean([{ part: "Parafuso", color: "a", region: outline, z0: 0, z1: jar.body }, neckSlab("Parafuso", "a", jar)]), lay: { y: 0, z: 46 }, shiftX: -2 },
        { name: "Porca", slabs: clean(skirtSlabs("Porca", "a", { ...jar, neck: 9 }, 0, outline)), lay: { y: 0, z: 46 }, shiftX: 38 },
      ],
      warnings: [],
      ground: 0,
    };
  },
};
