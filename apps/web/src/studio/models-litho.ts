/**
 * Litofania: a foto vira espessura e aparece quando a luz passa. A placa da foto é branca e imprime em
 * pé; a moldura, a base e a plaquinha do nome são peças à parte, deitadas, cada uma na sua cor.
 *
 * Na mesa do editor a peça aparece montada, de frente. O nome fica na plaquinha, que tem lugar fixo.
 */
import { designRegion } from "./design";
import { bandSamples } from "./samples";
import { area, boundsOf, intersect, mapPoints, normalize, offset, rect, shape, subtract, transform, union, type Point, type Poly } from "./geometry";
import {
  choice,
  circle,
  clean,
  field,
  fitText,
  iconAt,
  mirror,
  num,
  on,
  paint,
  patternGroup,
  patternRegion,
  PATTERN_DEFAULTS,
  textAt,
  type BuiltObject,
  type Field,
  type Params,
  type Slab,
  type StudioModel,
} from "./model-kit";
import { LOBSTER } from "./models-mug";
import type { Shell } from "./mug";
import { curvedSheet, flatSheet, roundSheet, type Sheet } from "./litho";
import { ORNAMENTS, ornamentField, ornamentRing, type Ornament } from "./ornaments";
import { toneOf } from "./photo";
import { nameBase } from "./plaque";
import { contours } from "./skins";

/** Altura do meio da plaquinha na mesa do editor. Fica parada quando o tamanho da foto muda. */
const PLAQUE_Y = -70;
/** Quanto a peça entra na base. */
const SLOT = 6;
/** Aba da foto, escondida atrás da moldura. */
const FLANGE = 4;
/** Espessura do lábio da moldura que segura a foto. */
const LIP = 1.6;
const WHITE = "#F7F4EC";

// ---- Contorno ----

const FLAT_SHAPES = {
  frame: "Quadro",
  arch: "Arco",
  round: "Redonda",
  oval: "Oval",
  heart: "Coração",
  hexagon: "Hexágono",
  scallop: "Ondulada",
  house: "Casinha",
} as const;
type FlatShape = keyof typeof FLAT_SHAPES;
const isFlat = (params: Params) => String(params.shape) in FLAT_SHAPES;
const isCurved = (params: Params) => params.shape === "curve";
const isRound = (params: Params) => params.shape === "lamp";

const RATIOS: Record<string, number> = { "2:3": 2 / 3, "3:4": 3 / 4, "1:1": 1, "4:3": 4 / 3, "3:2": 3 / 2, "16:9": 16 / 9 };

/** Contorno da foto com a altura dada, centrado em (0, 0). */
function photoOutline(kind: FlatShape, height: number, ratio: number): Poly[] {
  const box = (w: number, h: number, r: number) => offset([rect(-w / 2 + r, -h / 2 + r, w / 2 - r, h / 2 - r)], r);
  if (kind === "frame") return box(height * ratio, height, 2);
  if (kind === "arch") {
    const half = height * 0.37;
    const top: Point[] = Array.from({ length: 61 }, (_, i) => [Math.cos((i / 60) * Math.PI) * half, height / 2 - half + Math.sin((i / 60) * Math.PI) * half]);
    return [normalize([[-half, -height / 2], [half, -height / 2], ...top])];
  }
  if (kind === "house") return offset(offset([normalize([[-0.42, -0.5], [0.42, -0.5], [0.42, 0.14], [0, 0.5], [-0.42, 0.14]].map(([x, y]): Point => [x * height, y * height]))], -1.5), 1.5);
  const base = kind === "round" ? shape("circle") : kind === "oval" ? mapPoints(shape("circle"), ([x, y]) => [x * 0.76, y]) : shape(kind);
  const bounds = boundsOf(base)!;
  const scale = height / (bounds.maxY - bounds.minY);
  return transform(base, scale, 0, (-(bounds.minX + bounds.maxX) / 2) * scale, (-(bounds.minY + bounds.maxY) / 2) * scale);
}

/** Largura da região numa altura. */
const spanAt = (region: Poly[], y: number) => boundsOf(intersect(region, [rect(-500, y - 0.2, 500, y + 0.2)]));

/** Pé reto embaixo de contorno redondo: a foto imprime em pé sem suporte e a moldura ganha apoio. */
function footOf(outline: Poly[], share: number): Poly[] {
  const box = boundsOf(outline)!;
  const half = (box.maxX - box.minX) * share;
  let y = box.minY;
  while (y < 0 && (spanAt(outline, y)?.maxX ?? 0) < half + 1) y += 0.5;
  return [rect(-half, box.minY, half, y)];
}
const FOOT: Partial<Record<FlatShape, number>> = { round: 0.35, oval: 0.34, heart: 0.31, hexagon: 0.27, scallop: 0.35 };

// ---- Foto no desenho plano ----

const drawings = new Map<string, { level: number; region: Poly[] }[]>();
const LEVELS = [0.14, 0.27, 0.41, 0.56, 0.71, 0.86];
const lerp = (t: number) => `#${[[58, 255], [34, 238], [20, 205]].map(([a, b]) => Math.round(a + (b - a) * t).toString(16).padStart(2, "0")).join("")}` as const;

/** A foto em poucos tons, para a mesa do editor. `project` leva do lugar na mesa para o lugar na foto. */
function photoArt(key: string, area: Poly[], tone: Sheet["tone"], project: (x: number, y: number) => Point): Slab[] {
  let tones = drawings.get(key);
  const box = boundsOf(area)!;
  if (!tones) {
    const cell = Math.max(0.9, (box.maxX - box.minX) / 130);
    const value = new Map<string, number>();
    const at = (x: number, y: number) => {
      const id = `${Math.round(x * 50)}|${Math.round(y * 50)}`;
      let found = value.get(id);
      if (found === undefined) value.set(id, (found = tone(...project(x, y))));
      return found;
    };
    tones = LEVELS.map((level) => ({ level, region: contours((x, y) => at(x, y) - level, [box.minX - cell, box.maxX + cell], [box.minY - cell, box.maxY + cell], cell) }));
    if (drawings.size > 5) drawings.delete(drawings.keys().next().value!);
    drawings.set(key, tones);
  }
  return [
    { part: "Foto", color: lerp(0.04), region: area, z0: 0, z1: 0.5 },
    ...tones.map(({ level, region }, i): Slab => ({ part: "Foto", color: lerp(Math.min(1, level + 0.1)), region: intersect(region, area), z0: 0, z1: 0.6 + i / 20 })),
  ];
}

// ---- Malhas guardadas ----

const shells = new Map<string, Shell>();
/** Mexer numa cor não pode refazer a malha da foto. */
const kept = (key: string, make: () => Shell) => {
  let shell = shells.get(key);
  if (!shell) {
    shell = make();
    if (shells.size > 3) shells.delete(shells.keys().next().value!);
    shells.set(key, shell);
  }
  return shell;
};

/** Tudo do que a malha da foto depende. */
const PHOTO_KEYS = ["shape", "size", "ratio", "across", "arc", "repeat", "thin", "thick", "photoX", "photoY", "photoZoom", "bright", "contrast", "sharp", "negative", "lit"];
const photoKey = (params: Params) => {
  const photo = String(params.photo ?? "");
  let hash = 0;
  for (let i = 0; i < photo.length; i += 7) hash = (hash * 31 + photo.charCodeAt(i)) | 0;
  return `${photo.length}:${hash}|${PHOTO_KEYS.map((key) => params[key]).join("|")}`;
};

// ---- Medidas ----

/** O que muda de um formato para o outro. `outline` é a parte com foto, centrada em (0, 0). */
function shapeOf(params: Params) {
  const height = num(params, "size");
  const ratio = RATIOS[String(params.ratio)] ?? 0.75;
  if (isRound(params)) {
    const radius = num(params, "across") / 2;
    const times = Number(params.repeat) || 1;
    return { height, radius, times, width: (2 * Math.PI * radius) / times, outline: [rect((-Math.PI * radius) / times, -height / 2, (Math.PI * radius) / times, height / 2)] };
  }
  if (isCurved(params)) {
    const width = height * ratio;
    const half = (num(params, "arc") * Math.PI) / 360;
    return { height, radius: width / (half * 2), times: 1, width, half, outline: [rect(-width / 2, -height / 2, width / 2, height / 2)] };
  }
  const outline = photoOutline(String(params.shape) as FlatShape, height, ratio);
  const box = boundsOf(outline)!;
  return { height, radius: 0, times: 1, width: box.maxX - box.minX, outline };
}

// ---- Base e plaquinha ----

const lamp = (params: Params) => isFlat(params) && on(params, "box");

export const lithophane: StudioModel = {
  label: "Litofania com foto",
  summary: "Envie uma foto: ela fica escondida no relevo branco e aparece quando a luz acende atrás.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.12,
  azimuth: -0.3,
  canvas: 260,
  maxNames: 6,
  presets: {
    size: 76,
    keep: () => false,
    own: bandSamples({ y: PLAQUE_Y, width: 80, tall: 12, icons: [["heart", "Entre corações"], ["star", "Entre estrelas"], ["paw", "Entre patinhas"]] }),
  },
  defaults: {
    photo: "", photoX: 0.5, photoY: 0.5, photoZoom: 1, bright: 0, contrast: 10, sharp: 40, negative: false,
    shape: "arch", size: 118, ratio: "3:4", arc: 100, across: 84, repeat: "2",
    thin: 0.8, thick: 3, lit: true,
    frameWidth: 13, ornament: "heart",
    box: true, boxDepth: 28, lid: true,
    withBase: true, plaque: true, plaqueHeight: 15,
    ...PATTERN_DEFAULTS,
    colorA: "#34363D", colorB: "#E2B765", colorC: "#34363D", colorD: "#202127", colorP: "#4A4D57",
  },
  groups: [
    {
      label: "Foto",
      open: true,
      fields: [
        { kind: "photo", key: "photo", label: "Sua foto", hint: "Arraste para enquadrar. Rosto grande e fundo claro dão o melhor resultado.", frame: (params) => shapeOf(params).outline },
        field("bright", "Claridade", [-40, 40, 1], undefined, { unit: "%" }),
        field("contrast", "Contraste", [-40, 80, 1], undefined, { unit: "%" }),
        field("sharp", "Nitidez", [0, 100, 5], "Realça cabelo, olhos e contornos.", { unit: "%" }),
        { kind: "toggle", key: "negative", label: "Inverter claro e escuro" },
      ],
    },
    {
      label: "Formato",
      open: true,
      fields: [
        choice("shape", "Formato da peça", {
          ...(Object.fromEntries(Object.entries(FLAT_SHAPES).map(([key, label]) => [key, [label, () => photoOutline(key as FlatShape, 1, 0.75)]])) as Record<string, [string, () => Poly[]]>),
          curve: ["Curva", () => [normalize([...Array.from({ length: 21 }, (_, i): Point => [i / 20 - 0.5, 0.38 - 0.1 * (1 - (i / 10 - 1) ** 2)]), ...Array.from({ length: 21 }, (_, i): Point => [0.5 - i / 20, -0.38 - 0.1 * (1 - (i / 10 - 1) ** 2)])])]],
          lamp: ["Luminária", () => [...mapPoints(circle(1, 0, 0), ([x, y]) => [x * 0.72, y * 0.2 + 0.4]), ...subtract([rect(-0.36, -0.4, 0.36, 0.4), ...mapPoints(circle(1), ([x, y]): Point => [x * 0.72, y * 0.2 - 0.4])], mapPoints(circle(1), ([x, y]): Point => [x * 0.8, y * 0.28 + 0.4]))]],
        }),
        field("size", "Altura da foto", [60, 160, 1]),
        choice("ratio", "Proporção", Object.fromEntries(Object.keys(RATIOS).map((key) => [key, key])), { hint: "Largura por altura.", when: (params) => params.shape === "frame" || isCurved(params) }),
        field("arc", "Quanto a folha curva", [40, 170, 5], undefined, { unit: "°", when: isCurved }),
        field("across", "Diâmetro", [60, 130, 1], undefined, { when: isRound }),
        choice("repeat", "A foto aparece", { "1": "Uma vez, na volta toda", "2": "Duas vezes", "3": "Três vezes" }, { when: isRound }),
        { kind: "toggle", key: "lit", label: "Ver acesa", hint: "Só na tela: mostra a peça com a luz atrás." },
      ],
    },
    {
      label: "Moldura",
      open: true,
      fields: [
        field("frameWidth", "Largura da moldura", [8, 26, 1], undefined, { when: isFlat }),
        ornamentField("ornament", "Enfeite", { hint: "Na moldura ou, na luminária, recortado na tampa." }),
      ],
    },
    patternGroup(),
    {
      label: "Luz e apoio",
      open: true,
      fields: [
        { kind: "toggle", key: "box", label: "Caixa de luz atrás", hint: "Esconde uma fita ou um cordão de LED e deixa a foto acesa por igual. Tem furo para o fio.", when: isFlat },
        field("boxDepth", "Fundura da caixa", [15, 50, 1], undefined, { when: lamp }),
        { kind: "toggle", key: "lid", label: "Tampa", hint: "Com o enfeite recortado, que projeta luz no teto.", when: isRound },
        { kind: "toggle", key: "withBase", label: "Base de apoio", when: (params) => !isRound(params) },
        { kind: "toggle", key: "plaque", label: "Nome na base", when: (params) => isRound(params) || on(params, "withBase") },
        field("plaqueHeight", "Altura da faixa do nome", [10, 24, 1], undefined, { when: (params) => on(params, "plaque") && (isRound(params) || on(params, "withBase")) }),
      ],
    },
    {
      label: "Espessura da foto",
      fields: [
        field("thin", "Parte mais clara", [0.6, 1.4, 0.1], "Fino demais deixa ver a luz crua."),
        field("thick", "Parte mais escura", [2, 4, 0.1], "Mais grosso escurece os pretos e demora mais."),
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        { kind: "color", key: "colorA", label: "Moldura", hint: "A caixa de luz sai na mesma cor.", when: isFlat },
        { kind: "color", key: "colorB", label: "Nome e enfeites", hint: "O que está no desenho." },
        { kind: "color", key: "colorC", label: "Base", hint: "E a tampa da luminária." },
        { kind: "color", key: "colorD", label: "Plaquinha", hint: "O fundo do nome.", when: (params) => !isRound(params) } as Field,
      ],
    },
  ],
  defaultDesign: (_, text) => {
    const size = fitText(text, 66, 12);
    return {
      format: { kind: "rectangle", size: 100 },
      objects: [textAt(LOBSTER, text, 0, PLAQUE_Y, size), iconAt("heart", -39.5, PLAQUE_Y, 5), iconAt("heart", 39.5, PLAQUE_Y, 5)],
      border: { enabled: false, width: 1.6 },
    };
  },
  printNotes: [
    "A placa da foto é de filamento branco, em pé, com camada de 0,12 mm e 100% de preenchimento. O arquivo já sai assim, com uma aba na mesa para ela não tombar.",
    "Branco comum serve. Evite o fosco e o translúcido: um apaga a foto e o outro a deixa lavada.",
    "Acenda com luz branca quente, LED de fita ou cordão. Lâmpada que esquenta amolece o PLA.",
    "As outras peças imprimem deitadas, sem suporte.",
  ],
  build(design, params) {
    const form = shapeOf(params);
    const [thin, thick] = [Math.min(num(params, "thin"), num(params, "thick") - 0.6), num(params, "thick")];
    const [flat, curved, round] = [isFlat(params), isCurved(params), isRound(params)];
    const lit = on(params, "lit");
    const key = photoKey(params);
    const tone = toneOf(params, form.width / form.height);
    const sheetOf = (fine: boolean, surface: number): Sheet => ({ tone, thin, thick, lit: lit && !fine, cell: Math.max(fine ? 0.35 : 0.5, Math.sqrt(surface / (fine ? 105000 : 62000))) });

    const withBase = round || on(params, "withBase");
    const plaque = withBase && on(params, "plaque");
    const band = plaque ? num(params, "plaqueHeight") : 8;
    const baseHeight = band + 6;
    const ground = PLAQUE_Y - baseHeight / 2;
    const top = ground + baseHeight;

    const drawn = designRegion(design);
    const used: Poly[][] = [];
    const objects: BuiltObject[] = [];
    const flatArt: Slab[] = [];
    const warnings: string[] = [];

    // ---- Foto e moldura ----
    /** O que entra na base: largura e profundidade do rasgo, e até onde ela vai atrás. */
    let foot = { half: 0, front: 0, back: 0, slot: [] as Poly[], sunk: [] as Poly[] };
    let size = { width: form.width, height: 0, depth: thick };

    if (flat) {
      const rim = num(params, "frameWidth");
      const kind = String(params.shape) as FlatShape;
      const raw = form.outline;
      const share = FOOT[kind];
      const solid = share ? union([...raw, ...footOf(raw, share)]) : raw;
      const silhouette = offset(solid, rim);
      const bottom = withBase ? top - SLOT : ground;
      const lift = bottom - boundsOf(silhouette)!.minY;
      const up = (polys: Poly[]) => transform(polys, 1, 0, 0, lift);
      const [window, plate, frame] = [up(raw), up(offset(solid, FLANGE)), up(silhouette)];
      const plateBox = boundsOf(plate)!;
      const boxed = lamp(params);
      const pocket = LIP + thick + 0.3;
      const deep = pocket + (boxed ? 3 : 0.9);

      const face = subtract(frame, window);
      const safe = offset(face, -1.3);
      const drawing = intersect(drawn, safe);
      used.push(drawing);
      // O enfeite corre no meio da moldura, em volta da foto, e some onde a base cobre.
      const kindOf = String(params.ornament) as Ornament;
      const free = withBase ? subtract(safe, [rect(-300, -300, 300, top + 0.6)]) : safe;
      const ring = kindOf in ORNAMENTS ? ornamentRing(kindOf, offset(window, rim / 2), Math.min(11, rim * 0.6), free) : [];
      const ornament = subtract(ring, offset(drawing, 1));
      const print = patternRegion(safe, params, [...drawing, ...ornament]);
      const inlay = [...drawing, ...ornament];
      const eased = (by: number) => subtract(offset(frame, -by), offset(window, by * 0.8));
      const front = (region: Poly[], z0: number, z1: number, part = "Moldura", tint: Slab["color"] = "a"): Slab => ({ part, color: tint, region: mirror(region), z0, z1 });
      objects.push({
        name: "Moldura",
        faceDown: true,
        slabs: clean([
          front(subtract(eased(0.6), [...inlay, ...print]), 0, 0.3),
          front(subtract(eased(0.3), [...inlay, ...print]), 0.3, 0.6),
          front(print, 0, 0.6, "Estampa", "p"),
          ...paint("Desenho", inlay, 0, 0.6, design).map((slab) => ({ ...slab, region: mirror(slab.region) })),
          front(face, 0.6, LIP),
          front(subtract(frame, offset(plate, 0.2)), LIP, deep),
        ]),
      });
      const surface = (plateBox.maxX - plateBox.minX) * (plateBox.maxY - plateBox.minY);
      // A foto passa um pouco da beirada da moldura, para não sobrar fresta clara.
      const shown = offset(window, 0.5);
      const make = (fine: boolean) => kept(`${key}|${rim}|${lift}|${fine}`, () => flatSheet(plate, shown, sheetOf(fine, surface)));
      objects.push({
        name: "Foto",
        print: { layerHeight: 0.12, solid: true, brim: true },
        lay: { y: plateBox.minY, z: -LIP },
        slabs: [{ part: "Foto", color: WHITE, region: [], z0: 0, z1: 1, shell: make }],
      });
      let back = deep;
      if (boxed) {
        const long = num(params, "boxDepth");
        const outer = offset(plate, 1.4);
        const inner = offset(plate, -1.9);
        const tongue = subtract(offset(plate, -0.15), inner);
        const box = boundsOf(outer)!;
        const wire = [rect(-5, box.minY - 1, 5, box.minY + 11)];
        const wall = subtract(outer, inner);
        const all = [
          { region: subtract(outer, wire), z0: 0, z1: 2 },
          { region: subtract(wall, wire), z0: 2, z1: 9 },
          { region: wall, z0: 9, z1: long },
          { region: tongue, z0: long, z1: long + deep - pocket - 0.2 },
        ];
        back = deep + long;
        objects.push({ name: "Caixa de luz", shiftZ: -pocket - (long + deep - pocket - 0.2), slabs: clean(all.map((slab): Slab => ({ part: "Caixa de luz", color: "a", ...slab }))) });
        if (withBase && box.minY - 0.3 < top) foot.sunk = [rect(box.minX - 0.4, deep, box.maxX + 0.4, back + 0.4)];
      }
      const bite = boundsOf(intersect(frame, [rect(-300, bottom - 1, 300, bottom + SLOT)]))!;
      foot = { ...foot, half: Math.max(-bite.minX, bite.maxX), front: 0, back: Math.max(back, deep + 14), slot: [rect(bite.minX - 0.3, -0.2, bite.maxX + 0.3, deep + 0.2)] };
      const whole3 = boundsOf(frame)!;
      size = { width: whole3.maxX - whole3.minX, height: whole3.maxY - (withBase ? ground : bottom), depth: back };
      flatArt.push(
        ...photoArt(key, window, tone, (x, y) => [x / form.width + 0.5, (y - lift) / form.height + 0.5]),
        { part: "Moldura", color: "a", region: face, z0: 0, z1: 1 },
        { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.1 },
        ...paint("Desenho", inlay, 1, 1.2, design),
      );
    } else {
      const bottom = withBase ? top - (round ? 4 : SLOT) : ground;
      const surface = (round ? 2 * Math.PI * form.radius : form.width) * form.height;
      const half = form.half ?? Math.PI;
      const make = (fine: boolean) => kept(`${key}|${fine}`, () => (round ? roundSheet(form.radius, form.height, form.times, sheetOf(fine, surface)) : curvedSheet(form.width, form.height, form.radius, half, sheetOf(fine, surface))));
      objects.push({
        name: "Foto",
        print: { layerHeight: 0.12, solid: true, brim: true },
        lay: { y: bottom, z: 0 },
        slabs: [{ part: "Foto", color: WHITE, region: [], z0: 0, z1: 1, shell: make }],
      });
      const reach = form.radius + thick;
      const wide = half >= Math.PI / 2 ? reach : reach * Math.sin(half);
      if (curved) {
        // O rasgo acompanha a curva da folha, com uma folga de cada lado.
        const arc = (r: number, turn: number): Point[] => Array.from({ length: 61 }, (_, i) => ((i / 60) * 2 - 1) * turn).map((angle): Point => [Math.sin(angle) * r, form.radius - Math.cos(angle) * r]);
        const spare = half + 0.3 / form.radius;
        foot = { ...foot, half: wide, front: thick, back: form.radius * (1 - Math.cos(half)) + 6, slot: [normalize([...arc(form.radius - 0.2, spare), ...arc(reach + 0.2, spare).reverse()])] };
      }
      size = { width: wide * 2, height: bottom + form.height - ground, depth: round ? reach * 2 : form.radius * (1 - Math.cos(half)) + thick };
      const middle = bottom + form.height / 2;
      const facing = [rect(-wide, bottom, wide, bottom + form.height)];
      flatArt.push(
        ...photoArt(`${key}|${bottom}`, facing, tone, (x, y) => {
          const angle = Math.asin(Math.max(-1, Math.min(1, x / reach)));
          const turn = round ? (angle / (2 * Math.PI)) * form.times + 0.5 : angle / (half * 2) + 0.5;
          return [turn - Math.floor(turn), (y - middle) / form.height + 0.5];
        }),
      );
    }

    // ---- Base ----
    if (round) {
      const wall = form.radius + thick;
      const radius = wall + 9;
      const disc = circle(radius * 2);
      const open = circle((form.radius - 5) * 2);
      const groove = subtract(circle((wall + 0.25) * 2), circle((form.radius - 0.25) * 2));
      const wire = [rect(-4.5, 0, 4.5, radius + 2)];
      const body = subtract(disc, open);
      const deck = subtract(body, groove);
      objects.push({
        name: "Base",
        lay: { y: ground, z: 0 },
        slabs: clean([
          { part: "Base", color: "c", region: subtract(body, wire), z0: 0, z1: 6 },
          { part: "Base", color: "c", region: body, z0: 6, z1: baseHeight - 4 },
          { part: "Base", color: "c", region: deck, z0: baseHeight - 4, z1: baseHeight - 0.8 },
          { part: "Base", color: "c", region: subtract(circle(radius * 2 - 1.2), [...open, ...groove]), z0: baseHeight - 0.8, z1: baseHeight },
        ]),
      });
      const reach = Math.PI * radius * 0.92;
      const strip = [rect(-reach, ground + 1.4, reach, top - 1.4)];
      if (plaque) {
        const name = intersect(drawn, strip);
        used.push(name);
        const print = patternRegion(strip, params, name);
        const local = (polys: Poly[]) => transform(polys, 1, 0, 0, -ground);
        const moved = { ...design, objects: design.objects.map((object) => ({ ...object, y: object.y - ground })) };
        const wrapped: Slab[] = [{ part: "Estampa", color: "p", region: local(print), z0: -0.2, z1: num(params, "patternHeight") }, ...paint("Nome", local(name), -0.2, 0.9, moved)];
        objects[objects.length - 1].slabs.push(...clean(wrapped).map((slab) => ({ ...slab, wrap: { radius } })));
        flatArt.push({ part: "Estampa", color: "p", region: intersect(print, [rect(-radius, ground, radius, top)]), z0: 1, z1: 1.1 }, ...paint("Nome", name, 1, 1.2, design));
      }
      flatArt.push({ part: "Base", color: "c", region: [rect(-radius, ground, radius, top)], z0: 0, z1: 1 });
      if (on(params, "lid")) {
        const cap = circle((wall + 2) * 2);
        const kind = String(params.ornament) as Ornament;
        const holes = kind === "none" || kind === "line" ? [] : ornamentRing(kind, circle(form.radius * 1.24), form.radius * 0.36, circle(form.radius * 2 - 8));
        const inner = subtract(circle((form.radius - 0.35) * 2), circle((form.radius - 2.4) * 2));
        objects.push({
          name: "Tampa",
          lid: { y: ground + baseHeight - 4 + form.height + 2.4 },
          slabs: clean([
            { part: "Tampa", color: "c", region: subtract(offset(cap, -0.5), holes), z0: 0, z1: 0.6 },
            { part: "Tampa", color: "c", region: subtract(cap, holes), z0: 0.6, z1: 2.4 },
            { part: "Tampa", color: "c", region: inner, z0: 2.4, z1: 7 },
          ]),
        });
        const over = ground + baseHeight - 4 + form.height;
        flatArt.push({ part: "Tampa", color: "c", region: [rect(-wall - 2, over, wall + 2, over + 2.4)], z0: 0, z1: 1 });
        size.height += 2.4;
      }
      size = { width: radius * 2, height: size.height, depth: radius * 2 };
    } else if (withBase) {
      // Com nome, a base tem largura para ele mesmo sob uma foto estreita.
      const half = Math.max(foot.half + 9, plaque ? 53 : 34);
      const [front, back] = [foot.front + 13, foot.back + 5];
      const cut = [...foot.slot, ...foot.sunk];
      const base = nameBase({
        y: PLAQUE_Y,
        band: plaque ? band : 0,
        height: baseHeight,
        half,
        front,
        back,
        cut: (z) => (z > baseHeight - SLOT ? cut : []),
        steps: [baseHeight - SLOT],
        colors: { base: "c", plate: "d" },
        design,
        params,
        drawn,
      });
      objects.push(...base.objects);
      flatArt.push(...base.flat);
      used.push(base.used);
      size = { width: Math.max(size.width, half * 2), height: size.height, depth: front + back };
    }

    if (area(drawn) - used.reduce((sum, region) => sum + area(region), 0) > 2) {
      warnings.push(plaque ? "Parte do desenho caiu fora da faixa do nome e da moldura, e não sai. Mude de lugar no editor." : "Há desenho sem onde ficar: ligue o nome na base ou leve-o para a moldura, no editor.");
    }
    return { objects, warnings, ground: withBase ? ground : boundsOf(flatArt.flatMap((slab) => slab.region))!.minY, flat: flatArt, size };
  },
};
