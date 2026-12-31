/**
 * Canecas de lata com cara de outra coisa: moletom, jaqueta college, puffer, camisa de time, terno e
 * barril. Cada uma tem as suas opções. As formas estão no forms-garment.ts e no forms-barrel.ts.
 */
import { carved, embossed, SKIN_OPTIONS } from "./carved";
import { crestObjects, teamCrest, type CrestSpot } from "./crests";
import { designRegion, type Design, type DesignObject, type DesignPreset } from "./design";
import { BARREL, barrelRadius, boardDots, boardMiddle, BOARDS } from "./forms-barrel";
import { GARMENT, JERSEYS, type Wear } from "./forms-garment";
import type { FormKey, Spec } from "./forms";
import { area, boundsOf, intersect, normalize, offset, rect, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { choice, clean, field, fitText, iconAt, moods, num, NUMBER_FONT, on, paint, textAt, type Built, type Field, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { CANS, canOf, CUT, tin } from "./models-figures";
import { ANTON, LOBSTER, TEAMS } from "./models-mug";
import { teamField } from "./models-teams";

/** Na mesa do editor a frente fica à esquerda e as costas à direita, a esta distância do meio. */
const APART = 62;
/** Altura, no desenho de 104 mm, em que fica o meio da mesa. */
const CHEST = 60;
const NO_BORDER = { enabled: false, width: 1.6 };
const arrange = (objects: DesignObject[]): Design => ({ format: { kind: "circle", size: 100 }, objects, border: NO_BORDER });
const upper = (text: string) => text.toLocaleUpperCase("pt-BR");
const chest = (font: { url: string; name: string }, text: string, y: number, width: number, size: number) => textAt(font, text, -APART, y, fitText(text, width, size));
const behind = (font: { url: string; name: string }, text: string, y: number, width: number, size: number, extra?: { arc?: number }) => textAt(font, text, APART, y, fitText(text, width, size), extra);
const badge = (icon: string, y = 19, size = 13) => iconAt(icon, -APART + 20, y, size);

/** O nome troca nos textos que o repetem, e a inicial solta acompanha. */
const renamer = (width: number, size: number) => (design: Design, name: string): Design => {
  const first = design.objects.find((object) => object.kind === "text" && object.text.length > 1);
  if (first?.kind !== "text") return design;
  const old = first.text;
  const dressed = (text: string) => (old === upper(old) ? upper(text) : text);
  return {
    ...design,
    objects: design.objects.map((object) => {
      if (object.kind !== "text") return object;
      if (object.text === old) return { ...object, text: dressed(name), size: Math.min(object.size * 1.4, fitText(name, width, size)) };
      return object.text.length === 1 && upper(object.text) === upper(old[0]) ? { ...object, text: upper(name[0] ?? "") } : object;
    }),
  };
};

// ---- Lata ----

const canFields = (handle: Field | null): Field[] => [
  choice("can", "Qual lata", Object.fromEntries(Object.entries(CANS).map(([key, { label }]) => [key, label]))),
  field("fit", "Folga da lata", [0, 3, 0.1], "Muda de marca para marca. Teste com uma vazia."),
  field("tall", "Mais alta ou mais baixa", [-25, 25, 1], "0 é a altura boa para a lata escolhida."),
  ...(handle ? [handle] : []),
  { kind: "toggle", key: "ghost", label: "Mostrar a lata", hint: "Só na tela." },
];
const HANDLE: Field = { kind: "toggle", key: "handle", label: "Alça nas costas", hint: "Sem ela sobra lugar para um desenho grande atrás." };
const CAN_DEFAULTS = { can: "can350", fit: 0.8, tall: 0, ghost: true, raise: 1.2 };
/** Vão e altura da peça para a lata escolhida. */
function fitOf(params: Params) {
  const can = canOf(params);
  return { can, inner: Math.round((can.across + num(params, "fit")) * 50) / 100, tall: Math.round(can.sleeve * 1.04) + num(params, "tall") };
}
const ghostOf = (params: Params) => {
  const { can } = fitOf(params);
  return on(params, "ghost") ? [{ name: "Lata", lay: { y: 0, z: 0 }, slabs: tin(params.can === "longneck", can.across / 2, can.tall) }] : [];
};

// ---- Desenho da roupa na mesa do editor ----

const zipped = (params: Params) => params.front === "zip" || params.front === "zipbody";
const dots = (list: Point[]) => normalize(list);
/** Um lado e o espelho dele. */
const twice = (list: Point[]) => union([dots(list), dots(list.map(([x, y]): Point => [-x, y]).reverse())]);
const round = (polys: Poly[], r: number) => offset(offset(polys, -r), r);
const ellipse = (x: number, y: number, rx: number, ry: number): Poly => dots(Array.from({ length: 48 }, (_, i): Point => [x + rx * Math.cos((i / 48) * Math.PI * 2), y + ry * Math.sin((i / 48) * Math.PI * 2)]));

interface Sketch {
  part: string;
  color: SlabColor;
  region: Poly[];
}
/** A roupa vista de frente ou de costas, em mm, com a mesa na altura 0. */
function sketch(wear: Wear, params: Params, tones: Record<string, SlabColor>, back: boolean): Sketch[] {
  const list: Sketch[] = [];
  const put = (part: string, color: SlabColor, region: Poly[]) => list.push({ part, color, region });
  const T = GARMENT.neck;
  const body = round([dots([[-37, 0], [-39.5, 16], [-39, 60], [-39, 84], [-36.5, T], [36.5, T], [39, 84], [39, 60], [39.5, 16], [37, 0]])], 2);
  const hood = params.neck === "hood";
  if (wear === "jersey") {
    const sleeve = round(twice([[33, T - 5], [44, 91], [54, 78], [63, 58], [49, 51], [36, 66]]), 1.5);
    put("Manga", tones.sleeve, sleeve);
    put("Punho", tones.trim, intersect(sleeve, twice([[66, 65], [47, 56], [44, 48], [66, 48]])));
  } else if (wear === "suit") {
    const sleeve = round(twice([[33, T - 6], [45, 92], [53, 74], [55, 44], [53, 4], [42, 4], [36, 50]]), 2);
    put("Punho da camisa", tones.trim, offset(intersect(sleeve, [rect(-60, 0, 60, 9)]), 0.4));
    put("Manga", tones.main, subtract(sleeve, [rect(-60, 0, 60, 6)]));
  } else {
    put("Manga", tones.sleeve, round(twice([[33, T - 6], [45, 92], [53, 74], [56, 50], [52, 35], [40, 28], [30, 34], [36, 60]]), 2));
  }
  put("Corpo", tones.main, body);
  if (wear === "jersey") {
    const mark = String(params.mark);
    const step = (Math.PI * 2 * GARMENT.around) / 16;
    const shapes: Record<string, () => Poly[]> = {
      columns: () => [-3, -2, -1, 0, 1, 2, 3].map((i) => rect((i - 0.25) * step, 0, (i + 0.25) * step, T)),
      rows: () => [0, 1, 2, 3, 4].map((i) => rect(-50, i * 21 - 6.2, 50, i * 21 + 4.3)),
      band: () => [rect(-50, 51, 50, 69)],
      sash: () => transform([rect(-90, -8, 90, 8)], 1, 51, 0, 52),
      halves: () => [rect(back ? 0 : -50, 0, back ? 50 : 0, T)],
    };
    if (shapes[mark]) put("Listras", tones.cord, intersect(shapes[mark](), offset(body, -0.1)));
  }
  if (wear === "puffer") {
    if (params.block === "yoke") put("Pala", tones.sleeve, intersect(offset(body, 0.3), [rect(-60, 72, 60, 130)]));
  }
  const hem = wear === "hoodie" ? 13 : wear === "varsity" ? 14 : wear === "puffer" ? 6.5 : 0;
  if (hem) put("Barra", tones.trim, intersect(offset(body, 0.2), [rect(-60, 0, 60, hem)]));
  if (wear === "varsity") put("Listras da barra", tones.cord, intersect(body, [rect(-60, 3.6, 60, 5.8), rect(-60, 8.2, 60, 10.4)]));
  const lines = (polys: Poly[], width = 0.7) => subtract(polys, offset(polys, -width));
  if (!back) {
    if (params.pocket === "pouch") put("Bolso", tones.trim, lines(round([dots([[-33, hem + 2.5], [33, hem + 2.5], [34, 22], [31.5, 28], [18.5, 51], [-18.5, 51], [-31.5, 28], [-34, 22]])], 1)));
    if (params.pocket === "welt") put("Bolso", tones.sleeve, twice([[24, 20], [27.4, 20], [33, 42], [29.6, 42]]));
    if (zipped(params)) put("Zíper", params.front === "zip" ? tones.cord : tones.main, [rect(-1.3, 0, 1.3, wear === "puffer" ? 99 : 92)]);
    if (params.front === "snap") put("Botões", tones.cord, [7, 25, 42, 59, 76, 92].map((z) => ellipse(0, z, 2.8, 2.8)));
  }
  if (wear === "suit" && !back) {
    put("Camisa", tones.trim, [dots([[-13.5, T], [13.5, T], [13, 98], [1, 50], [-1, 50], [-13, 98]])]);
    put("Lapela", tones.sleeve, round(twice([[1, 49.5], [10, 60], [23.6, 82], [25, 91], [22, T], [13, T], [12.2, 96], [6.8, 72]]), 0.4));
    if (params.extra === "tie") put("Gravata", tones.cord, [dots([[-4.4, 100], [4.4, 100], [2.6, 92], [5.8, 62], [0, 48], [-5.8, 62], [-2.6, 92]])]);
    if (params.extra === "bow") put("Gravata", tones.cord, [...twice([[1, 95], [11, 91], [11, 102], [1, 98.4]]), rect(-2, 94, 2, 99)]);
    put("Botões", tones.cord, [ellipse(0, 45, 2.7, 2.7), ellipse(0, 29, 2.7, 2.7), ...(on(params, "flower") ? [ellipse(18, 80.5, 4.4, 4.4)] : [])]);
  }
  if (wear === "suit") put("Colarinho", tones.trim, back ? [rect(-35, T, 35, T + 4)] : subtract([rect(-35, T, 35, T + 4)], [rect(-14, T - 1, 14, T + 5)]));
  if (hood) {
    if (back) put("Capuz", tones.main, unite([ellipse(0, T + 8, 43, 17)], round([dots([[-40, T + 8], [40, T + 8], [33, 86], [0, 70], [-33, 86]])], 3)));
    else {
      put("Capuz", tones.main, unite([ellipse(0, T + 8, 44, 17)], twice([[0, 92], [8, 96], [34, 98], [38, T + 4], [0, T + 6]])));
      put("Forro", tones.trim, [ellipse(0, T + 9, 36, 11)]);
      if (Number(params.cords)) put("Cordões", tones.cord, twice([[12, 98], [14.4, 98], [12.6, params.cords === "2" ? 73 : 59], [10, params.cords === "2" ? 73 : 59]]));
    }
  } else if (params.neck === "rib") {
    put("Gola", tones.trim, back ? round([rect(-38, 98, 38, T + 8)], 2) : subtract(round([rect(-38, 98, 38, T + 8)], 2), [ellipse(0, T + 10, 17, 9)]));
  } else if (params.neck === "high") {
    put("Gola", params.block === "yoke" ? tones.sleeve : tones.main, back ? round([rect(-39, 96, 39, 121)], 4) : subtract(round([rect(-39, 96, 39, 121)], 4), [ellipse(0, 122, 20, 13)]));
  } else if (wear === "jersey") {
    const dip = params.neck === "vee" ? [dots([[-17, T + 2], [17, T + 2], [0, T - 17]])] : params.neck === "polo" ? [dots([[-9, T + 2], [9, T + 2], [0, T - 11]])] : [ellipse(0, T + 3, 20, 8)];
    if (back) put("Gola", tones.trim, [rect(-37, T - 5, 37, T + 0.5)]);
    else {
      put("Forro", "#1B1B22" as SlabColor, intersect(dip, [rect(-37, 0, 37, T)]));
      put("Gola", tones.trim, intersect(subtract(unite(offset(dip, params.neck === "polo" ? 7 : 4.6), [rect(-37, T - 5, 37, T + 0.5)]), dip), [rect(-37, 0, 37, T + 0.5)]));
    }
  }
  return list;
}

// ---- Montagem ----

interface Outfit {
  name: string;
  wear: Wear;
  /** Uma parte separada por cor: chave da forma, nome no fatiador e cor. */
  parts: [part: "trim" | "cord" | "sleeve", name: string, color: SlabColor][];
  spec: (params: Params) => Spec;
  /** Onde o desenho cabe, no desenho de 104 mm: na frente e nas costas. */
  zones: (params: Params) => { front: Poly; back: Poly };
  /** Meia largura da peça e o que passa do pescoço, para a medida. */
  reach: number;
  over: (params: Params) => number;
}

function dress(outfit: Outfit, design: Design, params: Params): Built {
  const { inner, tall } = fitOf(params);
  const grow = tall / GARMENT.neck;
  const wide = inner - GARMENT.inner;
  const radius = GARMENT.around + wide;
  const handle = on(params, "handle");
  const zones = outfit.zones(params);
  const all = designRegion(design);
  const zone = (poly: Poly, x: number) => transform([poly], 1, 0, 0, 0).map(({ outer, holes }) => normalize(outer.map(([a, z]): Point => [a * (radius / GARMENT.around) + x, (z - CHEST) * grow]), holes));
  const [front, back] = [intersect(all, zone(zones.front, -APART)), intersect(all, zone(zones.back, APART))];
  const kept = [...front, ...back];

  const parts = outfit.parts.filter(([part]) => part !== "sleeve" || params.sleeves !== "body");
  const letter = { cord: "c", trim: "t", sleeve: "s" } as const;
  const base: Spec = {
    inner, tall, wear: outfit.wear, front: "none", neck: String(params.neck ?? "suit"), cords: 0, pocket: "none", handle: handle ? 1 : 0, skin: String(params.skin ?? "smooth"),
    split: parts.map(([part]) => letter[part]).join(""), gap0: 0, gap1: 0, extra: "", backed: back.length ? 1 : 0, mark: "plain", block: "sleeves", flower: 0, level: 0, ...outfit.spec(params),
  };
  // Onde o desenho passa pelo meio da frente, os dentes do zíper e os botões dão lugar.
  const middle = boundsOf(intersect(front, [rect(-APART - 5, -200, -APART + 5, 200)]));
  const gaps: Spec = middle ? { gap0: Math.floor(middle.minY / grow + CHEST - 1), gap1: Math.ceil(middle.maxY / grow + CHEST + 1) } : {};
  const slabs: Slab[] = [
    carved("Corpo", "a", "garment", { ...base, ...(params.front === "zipbody" ? gaps : {}), part: "main" }, { cell: 1, storeys: 8, pieces: true }),
    ...parts.map(([part, name, color]) => carved(name, color, "garment", { ...base, part, ...(part === "cord" ? gaps : {}) }, { cell: part === "cord" ? 0.8 : 1, storeys: 6, pieces: true })),
  ];
  // As letras seguem o pano liso, sem cordão nem zíper por baixo.
  const host: Spec = { ...base, part: "main", split: "c", cords: 0, front: zipped(params) ? "none" : base.front, mark: "plain", extra: "", flower: 0, level: 1 };
  const raise = num(params, "raise");
  // No acolchoado a letra nasce dentro da parede e atravessa o vão dos gomos.
  const core = outfit.wear === "puffer" ? { core: inner + 1.4 } : {};
  const lettering = (part: string, region: Poly[], x: number, isBack: boolean) => {
    for (const slab of paint(part, region, 0, 1, design)) {
      if (area(slab.region) < 0.5) continue;
      slabs.push(embossed(slab.part, slab.color, "garment", host, transform(slab.region, 1, 0, -x, CHEST * grow), raise, { radius, back: isBack, ...core }));
    }
  };
  lettering("Desenho da frente", front, -APART, false);
  lettering("Desenho das costas", back, APART, true);

  const warnings: string[] = [];
  if (area(all) - area(kept) > 1) warnings.push(CUT);
  if (handle && back.length) warnings.push("A alça passa por cima do desenho das costas. Desligue a alça ou deixe as costas livres.");
  const tones: Record<string, SlabColor> = { main: "a", trim: "a", cord: "a", sleeve: "a", ...Object.fromEntries(parts.map(([part, , color]) => [part, color])) };
  const flat = [false, true].flatMap((isBack) =>
    sketch(outfit.wear, params, tones, isBack).map(({ part, color, region }, i): Slab => ({ part, color, region: mapped(region, radius / GARMENT.around, grow, isBack ? APART : -APART), z0: 0, z1: 1 + i * 0.01 })),
  );
  const shown = [...clean(flat), ...paint("Desenho", kept, 2, 3, design)];
  const [out, deep] = [outfit.reach + wide, 41 + wide];
  return {
    objects: [{ name: outfit.name, slabs, lay: { y: 0, z: 0 }, print: { layerHeight: 0.2, purgeInside: true } }],
    ghosts: ghostOf(params),
    warnings,
    ground: 0,
    size: { width: out * 2, height: tall + outfit.over(params), depth: deep * 2 + (handle ? 35 : 4) },
    flat: shown,
    // Sem a lata, que vista de cima cobriria a roupa.
    thumb: shown,
  };
}
/** Do desenho da roupa para a mesa do editor. */
const mapped = (polys: Poly[], kx: number, ky: number, x: number) => polys.map(({ outer, holes }) => normalize(outer.map(([a, b]): Point => [a * kx + x, (b - CHEST) * ky]), holes.map((hole) => hole.map(([a, b]): Point => [a * kx + x, (b - CHEST) * ky]))));

const NOTES = [
  "Imprime em pé, sem suporte: os punhos, o capuz e a alça nascem em rampa. Camada de 0,2 mm deixa as dobras do pano bem mais bonitas.",
  "Três paredes e preenchimento de 10% bastam.",
  "O furo do fundo deixa o ar sair e serve para empurrar a lata.",
  "Meça a sua lata: a medida muda um pouco de marca para marca. A folga corrige.",
];
const CREST_LEFT: CrestSpot = { xs: [-APART + 20], y: 17, width: 17, height: 19, inside: (object) => object.kind !== "text" && object.x > -APART + 4 && object.x < 0 && object.y > 4 };
const ICONS = ["skull", "bolt", "star", "crown", "heart", "gamepad", "dumbbell", "trophy", "rocket", "paw", "coffee", "camera"] as const;
const keepImages = (object: DesignObject) => object.kind === "image";
const skinField: Field = { kind: "skin", key: "skin", label: "Tecido", hint: "Atrás do desenho fica liso.", on: "colorA", scale: 4, options: SKIN_OPTIONS };
const color = (key: "colorA" | "colorB" | "colorC" | "colorD" | "colorE", label: string, hint = "", when?: (params: Params) => boolean): Field => ({ kind: "color", key, label, hint, ...(when && { when }) });
const raiseField = field("raise", "Altura do desenho", [0.6, 2, 0.2]);
const shared = { formats: null, usesBorder: false, styled: true, elevation: 0.24, azimuth: 0.36, canvas: 250 } as const;
/** Atrás o capuz caído ocupa o alto das costas. */
const wearZones = (hem: number) => (params: Params) => ({
  front: rect(-31, params.pocket === "pouch" ? 52.5 : hem + 4, 31, params.neck === "high" ? 88 : 92),
  back: rect(-36, hem + 4, 36, params.neck === "hood" ? 67 : 93),
});

// ---- Moletom ----

/** Zíper da cor do pano não troca de filamento: a peça gasta bem menos. */
const ZIPS = { zipbody: "Zíper da cor do pano", zip: "Zíper de outra cor", none: "Fechada" };
const NECKS = { hood: "Capuz", rib: "Gola careca" };
const CORDS = { "2": "Curtos", "1": "Compridos", "0": "Sem cordão" };
const hooded = (params: Params) => params.neck === "hood";
export const hoodieMug: StudioModel = {
  ...shared,
  label: "Caneca moletom",
  summary: "Um moletom de verdade em miniatura veste a lata: capuz, cordões, zíper e mãos no bolso, com o seu desenho.",
  crest: CREST_LEFT,
  presets: {
    size: 60,
    x: -APART,
    keep: keepImages,
    own: [
      ...ICONS.map((icon, i): DesignPreset => ({ key: icon, label: `Nome e figura ${i + 1}`, objects: ({ text }) => [chest(ANTON, upper(text), 2, 54, 13), badge(icon)] })),
      { key: "name", label: "Só o nome", objects: ({ text }) => [chest(LOBSTER, text, 6, 56, 19)] },
      { key: "back", label: "Nome nas costas", objects: ({ text }) => [behind(ANTON, upper(text), -16, 64, 20), badge("bolt", 17, 14)] },
      { key: "both", label: "Frente e costas", objects: ({ text }) => [chest(ANTON, upper(text), 2, 54, 13), behind(ANTON, upper(text), -8, 62, 13), iconAt("skull", APART, -28, 20)] },
    ],
  },
  defaults: { ...CAN_DEFAULTS, handle: true, neck: "hood", front: "zipbody", cords: "2", pocket: "pouch", sleeves: "body", skin: "smooth", team: "", colorA: "#23252C", colorB: "#8EDC2F", colorC: "#23252C", colorD: "#23252C", colorE: "#8EDC2F" },
  groups: [
    {
      label: "Moletom",
      open: true,
      fields: [
        choice("neck", "Gola", NECKS),
        choice("front", "Frente", ZIPS),
        choice("cords", "Cordões", CORDS, { when: hooded }),
        choice("pocket", "Bolso", { pouch: "Canguru", welt: "Dos lados" }),
        choice("sleeves", "Mangas", { body: "Da cor do corpo", other: "De outra cor" }),
        skinField,
        raiseField,
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE"], {
          Energia: ["#23252C", "#8EDC2F", "#23252C", "#23252C", "#8EDC2F"], Uva: ["#5B2BC9", "#FFFFFF", "#2B1A5A", "#5B2BC9", "#FFFFFF"], Mescla: ["#A9ADB5", "#23252C", "#A9ADB5", "#A9ADB5", "#FFFFFF"],
          Creme: ["#EFE4CF", "#7A4A2B", "#EFE4CF", "#EFE4CF", "#7A4A2B"], Chiclete: ["#F6B7CC", "#FFFFFF", "#E0588A", "#F6B7CC", "#FFFFFF"], Mar: ["#1F4E8C", "#FFFFFF", "#16345C", "#1F4E8C", "#F2B84B"],
          Brasa: ["#B3261E", "#FFFFFF", "#23252C", "#23252C", "#FFFFFF"], Floresta: ["#2F5D46", "#F1E7D0", "#1F3F30", "#2F5D46", "#F1E7D0"],
        }),
        teamField,
        color("colorA", "Moletom"),
        color("colorB", "Desenho", "Nome e figuras."),
        color("colorC", "Punhos, barra e forro"),
        color("colorE", "Cordões e zíper", "", (params) => params.front === "zip" || (hooded(params) && params.cords !== "0")),
        color("colorD", "Mangas", "", (params) => params.sleeves !== "body"),
      ],
    },
    { label: "Lata", open: true, fields: canFields(HANDLE) },
  ],
  defaultDesign: (_, text) => arrange([chest(ANTON, upper(text), 2, 54, 13), badge("bolt")]),
  rename: renamer(54, 13),
  printNotes: NOTES,
  build: (design, params) =>
    dress(
      {
        name: "Caneca moletom", wear: "hoodie", reach: 57, over: () => (hooded(params) ? 28 : 8),
        parts: [
          ["trim", "Punhos, barra e forro", "c"],
          ...(params.front === "zip" || (hooded(params) && params.cords !== "0") ? [["cord", "Cordões e zíper", "e"] as ["cord", string, SlabColor]] : []),
          ["sleeve", "Mangas", "d"],
        ],
        spec: () => ({ front: String(params.front), cords: hooded(params) ? Number(params.cords) : 0, pocket: String(params.pocket) }),
        zones: wearZones(13),
      },
      design,
      params,
    ),
};

// ---- Jaqueta college ----

export const varsityMug: StudioModel = {
  ...shared,
  label: "Caneca jaqueta college",
  summary: "Jaqueta de colégio americano com botões de pressão, mangas de outra cor, listras na barra e a inicial no peito.",
  crest: CREST_LEFT,
  presets: {
    size: 60,
    x: -APART,
    keep: keepImages,
    own: [
      { key: "letter", label: "Inicial e nome", objects: ({ text }) => [chest(LOBSTER, text, -4, 54, 16), textAt(ANTON, upper(text[0] ?? "A"), -APART + 20, 19, 20)] },
      ...(["star", "trophy", "ball", "gradcap", "crown", "bolt", "dumbbell", "heart"] as const).map((icon, i): DesignPreset => ({ key: icon, label: `Nome e figura ${i + 1}`, objects: ({ text }) => [chest(LOBSTER, text, -4, 54, 16), badge(icon, 19, 16)] })),
      { key: "back", label: "Nome nas costas", objects: ({ text }) => [behind(LOBSTER, text, 14, 66, 22), textAt(ANTON, upper(text[0] ?? "A"), -APART + 20, 17, 22)] },
      { key: "team", label: "Turma nas costas", objects: ({ text }) => [behind(ANTON, upper(text), 18, 64, 14), behind(ANTON, "2027", -8, 60, 24), textAt(ANTON, upper(text[0] ?? "A"), -APART + 20, 17, 22)] },
    ],
  },
  defaults: { ...CAN_DEFAULTS, handle: true, neck: "rib", front: "snap", cords: "0", pocket: "welt", sleeves: "other", skin: "smooth", team: "", colorA: "#1D2F5E", colorB: "#F4F1E8", colorC: "#1D2F5E", colorD: "#F4F1E8", colorE: "#F2B632" },
  groups: [
    {
      label: "Jaqueta",
      open: true,
      fields: [
        choice("neck", "Gola", { rib: "De malha", hood: "Capuz" }),
        choice("front", "Frente", { snap: "Botões", ...ZIPS }),
        choice("pocket", "Bolso", { welt: "Dos lados", pouch: "Canguru" }),
        choice("sleeves", "Mangas", { other: "De outra cor", body: "Da cor do corpo" }),
        skinField,
        raiseField,
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE"], {
          Colégio: ["#1D2F5E", "#F4F1E8", "#1D2F5E", "#F4F1E8", "#F2B632"], Vinho: ["#7A1631", "#F4F1E8", "#7A1631", "#F4F1E8", "#F2B632"], Preta: ["#1E1F24", "#F4F1E8", "#1E1F24", "#F4F1E8", "#C8102E"], Verde: ["#14573A", "#F4F1E8", "#14573A", "#F4F1E8", "#F2B632"],
          Roxa: ["#4A2A9C", "#FFFFFF", "#4A2A9C", "#FFFFFF", "#F2B84B"], Rosa: ["#EE8FB2", "#FFFFFF", "#EE8FB2", "#FFFFFF", "#8C2F55"], Caramelo: ["#1E1F24", "#F4F1E8", "#1E1F24", "#B5713A", "#F4F1E8"],
        }),
        teamField,
        color("colorA", "Jaqueta"),
        color("colorD", "Mangas", "", (params) => params.sleeves !== "body"),
        color("colorB", "Desenho", "Nome, inicial e figuras."),
        color("colorC", "Gola, punhos e barra"),
        color("colorE", "Botões e listras"),
      ],
    },
    { label: "Lata", open: true, fields: canFields(HANDLE) },
  ],
  defaultDesign: (_, text) => arrange([chest(LOBSTER, text, -4, 54, 16), textAt(ANTON, upper(text[0] ?? "A"), -APART + 20, 19, 20)]),
  rename: renamer(54, 16),
  printNotes: NOTES,
  build: (design, params) =>
    dress(
      {
        name: "Caneca jaqueta college", wear: "varsity", reach: 57, over: () => (hooded(params) ? 28 : 8),
        parts: [["trim", "Gola, punhos e barra", "c"], ["cord", "Botões e listras", "e"], ["sleeve", "Mangas", "d"]],
        spec: () => ({ front: String(params.front), pocket: String(params.pocket) }),
        zones: wearZones(14),
      },
      design,
      params,
    ),
};

// ---- Jaqueta puffer ----

export const pufferMug: StudioModel = {
  ...shared,
  label: "Caneca jaqueta puffer",
  summary: "Jaqueta acolchoada de gomos cheios, gola alta e zíper. A cara de casaco que segura o gelado.",
  crest: CREST_LEFT,
  presets: {
    size: 60,
    x: -APART,
    keep: keepImages,
    own: [
      ...(["snowflake", "bolt", "star", "rocket", "crown", "heart", "paw", "dumbbell"] as const).map((icon, i): DesignPreset => ({ key: icon, label: `Nome e figura ${i + 1}`, objects: ({ text }) => [chest(ANTON, upper(text), -8, 52, 15), badge(icon, 18, 15)] })),
      { key: "name", label: "Só o nome", objects: ({ text }) => [chest(ANTON, upper(text), 0, 56, 18)] },
      { key: "back", label: "Nome nas costas", objects: ({ text }) => [behind(ANTON, upper(text), 4, 66, 24), badge("bolt", 17, 15)] },
    ],
  },
  defaults: { ...CAN_DEFAULTS, raise: 1.4, handle: true, neck: "high", front: "zipbody", tone: "yoke", team: "", colorA: "#E0562B", colorB: "#FFFFFF", colorC: "#22242B", colorD: "#22242B", colorE: "#22242B" },
  groups: [
    {
      label: "Jaqueta",
      open: true,
      fields: [
        choice("neck", "Gola", { high: "Alta", hood: "Capuz" }),
        choice("tone", "Segunda cor", { yoke: "Na parte de cima", sleeves: "Nas mangas", none: "Uma cor só" }),
        choice("front", "Frente", ZIPS),
        raiseField,
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE"], {
          Expedição: ["#E0562B", "#FFFFFF", "#22242B", "#22242B", "#22242B"], Neve: ["#EDEFF3", "#22242B", "#22242B", "#8FB8DE", "#22242B"], Preta: ["#22242B", "#FFFFFF", "#22242B", "#22242B", "#C9CED6"], Amarela: ["#F2B632", "#22242B", "#22242B", "#22242B", "#22242B"],
          Azul: ["#2C6FD6", "#FFFFFF", "#17375E", "#17375E", "#FFFFFF"], Lilás: ["#B79CF0", "#FFFFFF", "#5B2BC9", "#5B2BC9", "#FFFFFF"], Menta: ["#8ED6C0", "#FFFFFF", "#1E6E5C", "#1E6E5C", "#FFFFFF"],
        }),
        teamField,
        color("colorA", "Jaqueta"),
        color("colorD", "Segunda cor", "", (params) => params.tone !== "none"),
        color("colorB", "Desenho", "Nome e figuras."),
        color("colorC", "Punhos e barra"),
        color("colorE", "Zíper", "", (params) => params.front === "zip"),
      ],
    },
    { label: "Lata", open: true, fields: canFields(HANDLE) },
  ],
  defaultDesign: (_, text) => arrange([chest(ANTON, upper(text), -8, 52, 15), badge("bolt", 18, 15)]),
  rename: renamer(52, 15),
  printNotes: [...NOTES, "A letra desce até o vão dos gomos: não fica nada solto no ar."],
  build(design, params) {
    const tone = String(params.tone ?? "yoke");
    const own: Params = { ...params, sleeves: tone === "none" ? "body" : "other", block: tone };
    return dress(
      {
        name: "Caneca jaqueta puffer", wear: "puffer", reach: 57, over: () => (hooded(params) ? 28 : 17),
        parts: [["trim", "Punhos e barra", "c"], ...(params.front === "zip" ? [["cord", "Zíper", "e"] as ["cord", string, SlabColor]] : []), ["sleeve", "Segunda cor", "d"]],
        spec: () => ({ front: String(params.front), pocket: "welt", block: tone }),
        zones: wearZones(7),
      },
      design,
      own,
    );
  },
};

// ---- Camisa de time ----

const digits = (value: string, y = -8) => textAt(ANTON, value, APART, y, 42);
export const jerseyMug: StudioModel = {
  ...shared,
  label: "Caneca camisa de time",
  summary: "A camisa do time veste a lata: escudo no peito, nome e número nas costas, listras e gola à escolha.",
  crest: CREST_LEFT,
  presets: {
    size: 60,
    x: APART,
    keep: (object) => object.kind !== "text" && object.x < 0,
    own: [
      ...["10", "9", "7", "11", "1", "5", "23", "99"].map((value): DesignPreset => ({ key: value, label: `Camisa ${value}`, objects: ({ text }) => [behind(ANTON, upper(text), 26, 58, 11), digits(value)] })),
      { key: "front", label: "Número na frente também", objects: ({ text }) => [behind(ANTON, upper(text), 26, 58, 11), digits("10"), textAt(ANTON, "10", -APART, -18, 26)] },
      { key: "name", label: "Nome na frente", objects: ({ text }) => [chest(ANTON, upper(text), -12, 54, 16)] },
    ],
  },
  defaults: { ...CAN_DEFAULTS, handle: false, neck: "vee", mark: "rows", sleeves: "body", skin: "smooth", team: "", colorA: "#C8102E", colorB: "#F6F6F4", colorC: "#17171B", colorD: "#17171B", colorE: "#17171B" },
  groups: [
    {
      label: "Time e cores",
      open: true,
      fields: [
        teamField,
        color("colorA", "Camisa", "A cor principal."),
        color("colorE", "Listras", "A segunda cor.", (params) => params.mark !== "plain"),
        color("colorB", "Nome e número"),
        color("colorC", "Gola e punhos"),
        color("colorD", "Mangas", "", (params) => params.sleeves !== "body"),
      ],
    },
    {
      label: "Camisa",
      open: true,
      fields: [
        choice("mark", "Desenho do tecido", JERSEYS, { hint: "Listras deitadas e faixa trocam bem menos de cor que listras em pé: gastam menos filamento e tempo." }),
        choice("neck", "Gola", { vee: "Em V", crew: "Redonda", polo: "Polo" }),
        choice("sleeves", "Mangas", { body: "Da cor da camisa", other: "De outra cor" }),
        skinField,
        raiseField,
      ],
    },
    { label: "Lata", open: true, fields: canFields({ ...HANDLE, hint: "Fica nas costas, por cima do número. Boa para quem põe tudo na frente." } as Field) },
  ],
  defaultDesign: (_, text) => arrange([behind(ANTON, upper(text), 26, 58, 11), digits("10"), ...crestObjects(teamCrest(TEAMS[0].label, TEAMS[0].crest), CREST_LEFT)]),
  rename: renamer(58, 11),
  printNotes: [...NOTES, "Para um time inteiro, use “Vários nomes de uma vez” e troque o número no editor."],
  build: (design, params) =>
    dress(
      {
        name: "Caneca camisa de time", wear: "jersey", reach: 60, over: () => 0,
        parts: [["trim", "Gola e punhos", "c"], ...(params.mark === "plain" && params.neck !== "polo" ? [] : [["cord", "Listras", "e"] as ["cord", string, SlabColor]]), ["sleeve", "Mangas", "d"]],
        spec: () => ({ mark: String(params.mark) }),
        zones: () => ({ front: rect(-33, 6, 33, 92), back: rect(-38, 6, 38, 96) }),
      },
      design,
      params,
    ),
};

// ---- Terno ----

export const suitMug: StudioModel = {
  ...shared,
  label: "Caneca terno",
  summary: "Paletó com lapela, gravata ou borboleta, flor e lenço. Para o noivo, os padrinhos e a festa de 15 anos.",
  presets: {
    size: 60,
    x: -APART,
    keep: keepImages,
    own: [
      { key: "name", label: "Nome embaixo", objects: ({ text }) => [chest(LOBSTER, text, -45, 56, 14)] },
      ...["PADRINHO", "NOIVO", "PAI DO NOIVO", "PAI DA NOIVA"].map((role): DesignPreset => ({ key: role, label: role[0] + role.slice(1).toLowerCase(), objects: ({ text }) => [chest(LOBSTER, text, -39, 54, 11), chest(ANTON, role, -51, 54, 8.5)] })),
      { key: "back", label: "Nome nas costas", objects: ({ text }) => [behind(LOBSTER, text, 6, 66, 24), behind(ANTON, "TIME DO NOIVO", -14, 60, 9)] },
    ],
  },
  defaults: { ...CAN_DEFAULTS, raise: 1, handle: true, extra: "tie", flower: true, skin: "smooth", sleeves: "other", colorA: "#23283A", colorB: "#FFFFFF", colorC: "#23283A", colorD: "#FFFFFF", colorE: "#8C2F45" },
  groups: [
    {
      label: "Terno",
      open: true,
      fields: [
        choice("extra", "No pescoço", { tie: "Gravata", bow: "Borboleta", "": "Camisa aberta" }),
        { kind: "toggle", key: "flower", label: "Flor na lapela" },
        skinField,
        raiseField,
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE"], {
          Marinho: ["#23283A", "#FFFFFF", "#23283A", "#FFFFFF", "#8C2F45"], Smoking: ["#1B1B20", "#FFFFFF", "#1B1B20", "#FFFFFF", "#1B1B20"], Cinza: ["#7D828C", "#FFFFFF", "#7D828C", "#FFFFFF", "#2F4A7A"], Areia: ["#D8C3A0", "#6B4B2E", "#D8C3A0", "#FFFFFF", "#7A8F6A"],
          Serenity: ["#7E9CC4", "#FFFFFF", "#7E9CC4", "#FFFFFF", "#E7B7BE"], Vinho: ["#5E1B2C", "#F0D9A8", "#5E1B2C", "#FFFFFF", "#C9A24A"], Gala: ["#1B1B20", "#D4AF37", "#D4AF37", "#FFFFFF", "#D4AF37"], Branco: ["#F4F4F2", "#C9A24A", "#F4F4F2", "#1B1B20", "#C9A24A"],
        }),
        color("colorA", "Paletó"),
        color("colorC", "Lapela"),
        color("colorD", "Camisa"),
        color("colorE", "Gravata, flor e botões"),
        color("colorB", "Desenho", "O nome e a frase."),
      ],
    },
    { label: "Lata", open: true, fields: canFields(HANDLE) },
  ],
  defaultDesign: (_, text) => arrange([chest(LOBSTER, text, -39, 54, 11), chest(ANTON, "PADRINHO", -51, 54, 8.5)]),
  rename: renamer(54, 11),
  printNotes: NOTES,
  build: (design, params) =>
    dress(
      {
        name: "Caneca terno", wear: "suit", reach: 54, over: () => 5,
        parts: [["trim", "Camisa", "d"], ["cord", "Gravata, flor e botões", "e"], ["sleeve", "Lapela", "c"]],
        spec: () => ({ neck: "suit", extra: String(params.extra), flower: on(params, "flower") ? 1 : 0 }),
        zones: () => ({ front: rect(-34, 4, 34, 46), back: rect(-38, 4, 38, 92) }),
      },
      design,
      { ...params, neck: "suit" },
    ),
};

// ---- Barril ----

const HANDLES = { curved: "Curva", straight: "Reta", none: "Sem alça" };
/** Meias medidas da placa de cada formato, com o tamanho em 1. */
const BOARD_SIZE: Record<string, [number, number]> = { plank: [30, 14], shield: [23, 25], oval: [28, 19], ribbon: [34, 11.5], none: [30, 26] };
export const barrelMug: StudioModel = {
  ...shared,
  canvas: 180,
  azimuth: -0.3,
  label: "Caneca barril",
  summary: "Barril de tábuas com veio, aros de metal com rebites, placa com o nome e espuma escorrendo pela borda.",
  crest: { xs: [0], y: 0, width: 32, height: 34, inside: (object) => object.kind !== "text" },
  presets: {
    size: 60,
    keep: keepImages,
    own: [
      { key: "name", label: "Só o nome", objects: ({ text }) => [textAt(LOBSTER, text, 0, 0, fitText(text, 46, 17))] },
      { key: "bar", label: "Bar do", objects: ({ text }) => [textAt(NUMBER_FONT, "BAR DO", 0, 7.4, 6.5), textAt(LOBSTER, text, 0, -3.6, fitText(text, 52, 15))] },
      { key: "beer", label: "A gelada de", objects: ({ text }) => [textAt(NUMBER_FONT, "A GELADA DE", 0, 7.4, 6.5), textAt(LOBSTER, text, 0, -3.6, fitText(text, 52, 15))] },
      ...(["skull", "crown", "trophy", "bolt", "star", "wrench"] as const).map((icon, i): DesignPreset => ({ key: icon, label: `Com figura ${i + 1}`, objects: ({ text }) => [iconAt(icon, 0, 5.5, 13), textAt(ANTON, upper(text), 0, -7, fitText(text, 40, 7.5))] })),
    ],
  },
  defaults: { ...CAN_DEFAULTS, raise: 1, planks: 16, hoops: "4", board: "plank", boardScale: 1, handle: "curved", foam: true, team: "", colorA: "#8A5A34", colorB: "#33363E", colorC: "#33363E", colorD: "#DDBB88", colorE: "#FBF7EA" },
  groups: [
    {
      label: "Barril",
      open: true,
      fields: [
        choice("board", "Placa", Object.fromEntries(Object.entries(BOARDS).map(([key, label]) => [key, key === "none" ? label : [label, () => [normalize(boardDots(key, BOARD_SIZE[key][0], BOARD_SIZE[key][1]))]]])) as Record<string, string | [string, () => Poly[]]>),
        field("boardScale", "Tamanho da placa", [0.7, 1.2, 0.05], undefined, { unit: "×", when: (params) => params.board !== "none" }),
        { kind: "toggle", key: "foam", label: "Espuma na borda", hint: "Bolhas e pingos escorrendo." },
        choice("hoops", "Aros de metal", { "2": "2", "3": "3", "4": "4" }),
        field("planks", "Tábuas", [10, 24, 1], undefined, { unit: "" }),
        choice("handle", "Alça", HANDLES),
        raiseField,
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE"], {
          Carvalho: ["#8A5A34", "#33363E", "#33363E", "#DDBB88", "#FBF7EA"], Taverna: ["#4B3224", "#FBF7EA", "#B98A3A", "#23211F", "#FBF7EA"], Pirata: ["#5C4436", "#F4F1E8", "#26272C", "#8C1F1F", "#F4F1E8"], Claro: ["#CFA871", "#4B3224", "#6B6F78", "#F1E2C4", "#FFFFFF"],
          Chope: ["#E0A030", "#FFFFFF", "#7A4A1E", "#7A4A1E", "#FFFFFF"], Preto: ["#26272C", "#D4AF37", "#D4AF37", "#26272C", "#FFFFFF"],
        }),
        teamField,
        color("colorA", "Madeira", "As tábuas e a alça."),
        color("colorC", "Metal", "Aros, rebites e pregos."),
        color("colorD", "Placa", "", (params) => params.board !== "none"),
        color("colorB", "Desenho", "Nome e figuras."),
        color("colorE", "Espuma", "", (params) => on(params, "foam")),
      ],
    },
    { label: "Lata", open: true, fields: canFields(null) },
  ],
  defaultDesign: (_, text) => arrange([textAt(NUMBER_FONT, "BAR DO", 0, 7.4, 6.5), textAt(LOBSTER, text, 0, -3.6, fitText(text, 52, 15))]),
  rename: (design, name) => {
    const first = design.objects.find((object) => object.kind === "text" && object.fontName === LOBSTER.name) ?? design.objects.find((object) => object.kind === "text");
    return { ...design, objects: design.objects.map((object) => (object === first && object.kind === "text" ? { ...object, text: name, size: fitText(name, 52, 15) } : object)) };
  },
  printNotes: ["Imprime em pé, sem suporte: a alça, os aros e a placa nascem em rampa.", ...NOTES.slice(1)],
  build(design, params) {
    const { inner, tall } = fitOf(params);
    const [board, foam, handle] = [String(params.board), on(params, "foam"), String(params.handle)];
    const scale = num(params, "boardScale");
    const [boardW, boardH] = BOARD_SIZE[board].map((value) => Math.round(value * scale * 10) / 10);
    const spec: Spec = { inner, tall, planks: num(params, "planks"), hoops: Number(params.hoops), board, handle, foam: foam ? 1 : 0, boardW, boardH };
    const middle = boardMiddle(tall);
    const radius = inner + BARREL.wall + BARREL.belly;
    const face = board === "none" ? [rect(-boardW, -tall * 0.2, boardW, tall * 0.2)] : [normalize(boardDots(board, boardW, boardH))];
    const all = designRegion(design);
    const kept = intersect(all, offset(face, board === "none" ? 0 : -1.8));
    const key: FormKey = "barrel";
    const part = (name: string, label: string, color: SlabColor, storeys: number) => carved(label, color, key, { ...spec, part: name }, { cell: 1, storeys, pieces: true });
    const slabs = [part("main", "Madeira", "a", 8), part("metal", "Metal", "c", 6), ...(board === "none" ? [] : [part("board", "Placa", "d", 2)]), ...(foam ? [part("foam", "Espuma", "e", 3)] : [])];
    for (const slab of paint("Desenho", kept, 0, 1, design)) {
      if (area(slab.region) >= 0.5) slabs.push(embossed(slab.part, slab.color, key, { ...spec, foam: 0, part: "host" }, transform(slab.region, 1, 0, 0, middle), num(params, "raise"), { radius }));
    }
    const outline = [dots([...Array.from({ length: 13 }, (_, i): Point => [-barrelRadius(inner, tall, (i / 12) * tall), (i / 12) * tall]), ...Array.from({ length: 13 }, (_, i): Point => [barrelRadius(inner, tall, (1 - i / 12) * tall), (1 - i / 12) * tall])])];
    const lift = (region: Poly[]) => transform(region, 1, 0, 0, -middle);
    const at = params.hoops === "2" ? [0.1, 0.88] : params.hoops === "3" ? [0.1, 0.24, 0.88] : [0.1, 0.25, 0.73, 0.88];
    const seams = Array.from({ length: 7 }, (_, i) => rect((i - 3) * 11.5 - 0.35, 0, (i - 3) * 11.5 + 0.35, tall));
    const grip = handle === "none" ? [] : subtract(offset([rect(radius - 12, tall * 0.2, radius + 26, tall * 0.82)], 5), offset([rect(radius - 12, tall * 0.3, radius + 16, tall * 0.72)], 5));
    const froth = union([...Array.from({ length: 11 }, (_, i) => ellipse(-37 + i * 7.4, tall + 1 + (i % 2), 5.2, 5)), ...[-26, -8, 14, 30].map((x, i) => ellipse(x, tall - 6 - i, 3.4, 9))]);
    const show = (name: string, color: SlabColor, region: Poly[], z: number): Slab => ({ part: name, color, region: lift(region), z0: 0, z1: z });
    const shown = [
      ...clean([
        show("Alça", "a", grip, 1), show("Madeira", "a", outline, 1.1), show("Frestas", "c", intersect(seams, outline), 1.2),
        show("Aros", "c", intersect(at.map((share) => rect(-60, share * tall - 3.4, 60, share * tall + 3.4)), offset(outline, 1.2)), 1.3),
        ...(foam ? [show("Espuma", "e", froth, 1.4)] : []),
        ...(board === "none" ? [] : [show("Placa", "d", transform(face, 1, 0, 0, middle), 1.5)]),
      ]),
      ...paint("Desenho", kept, 2, 3, design),
    ];
    return {
      objects: [{ name: "Caneca barril", slabs, lay: { y: 0, z: 0 }, print: { layerHeight: 0.2, purgeInside: true } }],
      ghosts: ghostOf(params),
      warnings: area(all) - area(kept) > 1 ? [CUT] : [],
      ground: 0,
      size: { width: radius * 2 + 3 + (handle === "none" ? 0 : 34), height: tall + (foam ? 5 : 0), depth: radius * 2 + 5 },
      flat: shown,
      thumb: shown,
    };
  },
};
