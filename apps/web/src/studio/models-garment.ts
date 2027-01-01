/**
 * Canecas de lata com cara de outra coisa: moletom, jaqueta college, puffer, camisa de time, terno e
 * barril. Cada uma tem as suas opções. As formas estão no forms-garment.ts e no forms-barrel.ts.
 */
import { carved, embossed } from "./carved";
import { bedOf, FABRIC_OPTIONS } from "./fabrics";
import { bandsOf, contrast, coreOf, GLUE, glued, isApart, labelOutline, SAVINGS, together, type Band, type Glued, type Layered, type Tone } from "./apart";
import { crestObjects, teamCrest, type CrestSpot } from "./crests";
import { designRegion, type Design, type DesignObject, type DesignPreset } from "./design";
import { BARREL, barrelRadius, boardDots, boardMiddle, BOARDS, hoopsOf } from "./forms-barrel";
import { ARM_FOOT, GARMENT, HEMS, JERSEYS, torsoOf, type Wear } from "./forms-garment";
import type { FormKey, Spec } from "./forms";
import { area, boundsOf, intersect, normalize, offset, rect, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { choice, clean, field, fitText, iconAt, moods, num, NUMBER_FONT, on, paint, textAt, type Built, type BuiltObject, type Field, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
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
const CAN_DEFAULTS = { build: "apart", firm: false, can: "can350", fit: 0.8, tall: 0, ghost: true, raise: 1.2 };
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
/** Altura de cada botão da jaqueta. */
const SNAPS = [7, 25, 42, 59, 76, 92];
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
  if (hem) put("Barra", tones.hem ?? tones.trim, intersect(offset(body, 0.2), [rect(-60, 0, 60, hem)]));
  if (wear === "varsity") put("Listras da barra", tones.cord, intersect(body, [rect(-60, 3.6, 60, 5.8), rect(-60, 8.2, 60, 10.4)]));
  const lines = (polys: Poly[], width = 0.7) => subtract(polys, offset(polys, -width));
  if (!back) {
    if (params.pocket === "pouch") put("Bolso", tones.trim, lines(round([dots([[-33, hem + 2.5], [33, hem + 2.5], [34, 22], [31.5, 28], [18.5, 51], [-18.5, 51], [-31.5, 28], [-34, 22]])], 1)));
    if (params.pocket === "welt") put("Bolso", tones.sleeve, twice([[24, 20], [27.4, 20], [33, 42], [29.6, 42]]));
    if (zipped(params)) put("Zíper", params.front === "zip" ? tones.cord : tones.main, [rect(-1.3, 0, 1.3, wear === "puffer" ? 99 : 92)]);
    if (params.front === "snap") put("Botões", tones.cord, SNAPS.map((z) => ellipse(0, z, 2.8, 2.8)));
  }
  if (wear === "suit" && !back) {
    put("Camisa", tones.shirt ?? tones.trim, [dots([[-13.5, T], [13.5, T], [13, 98], [1, 50], [-1, 50], [-13, 98]])]);
    put("Lapela", tones.sleeve, round(twice([[1, 49.5], [10, 60], [23.6, 82], [25, 91], [22, T], [13, T], [12.2, 96], [6.8, 72]]), 0.4));
    if (params.extra === "tie") put("Gravata", tones.cord, [dots([[-4.4, 100], [4.4, 100], [2.6, 92], [5.8, 62], [0, 48], [-5.8, 62], [-2.6, 92]])]);
    if (params.extra === "bow") put("Gravata", tones.cord, [...twice([[1, 95], [11, 91], [11, 102], [1, 98.4]]), rect(-2, 94, 2, 99)]);
    put("Botões", tones.cord, [ellipse(0, 45, 2.7, 2.7), ellipse(0, 29, 2.7, 2.7), ...(on(params, "flower") ? [ellipse(18, 80.5, 4.4, 4.4)] : [])]);
  }
  if (wear === "suit") put("Colarinho", tones.ring ?? tones.trim, back ? [rect(-35, T, 35, T + 4)] : subtract([rect(-35, T, 35, T + 4)], [rect(-14, T - 1, 14, T + 5)]));
  if (hood) {
    if (back) put("Capuz", tones.main, unite([ellipse(0, T + 8, 43, 17)], round([dots([[-40, T + 8], [40, T + 8], [33, 86], [0, 70], [-33, 86]])], 3)));
    else {
      put("Capuz", tones.main, unite([ellipse(0, T + 8, 44, 17)], twice([[0, 92], [8, 96], [34, 98], [38, T + 4], [0, T + 6]])));
      put("Forro", tones.trim, [ellipse(0, T + 9, 36, 11)]);
      if (Number(params.cords)) put("Cordões", tones.cord, twice([[12, 98], [14.4, 98], [12.6, params.cords === "2" ? 73 : 59], [10, params.cords === "2" ? 73 : 59]]));
    }
  } else if (params.neck === "rib") {
    put("Gola", tones.ring ?? tones.trim, back ? round([rect(-38, 98, 38, T + 8)], 2) : subtract(round([rect(-38, 98, 38, T + 8)], 2), [ellipse(0, T + 10, 17, 9)]));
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

/** Grade e quantas vezes ela se parte ao meio. No pano liso só a costura pede traço fino; no lavrado, a peça toda. */
const meshOf = (params: Params) => (String(params.skin ?? "smooth") === "smooth" ? { cell: 0.9, fine: 2 } : { cell: 0.8, fine: 1 });
/** Com as cores na mesma peça são quatro malhas em vez de uma. */
const TOGETHER = { cell: 0.9, fine: 1 };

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
  /** Com as cores em peças coladas: as faixas de altura de outra cor, nas alturas do desenho. */
  bands?: (params: Params) => Band[];
  /** O que se imprime deitado e se cola, além do desenho. */
  extras?: (params: Params, clear: (z: number) => boolean) => Extra[];
  /** As mangas saem à parte, nesta cor. */
  arms?: (params: Params) => boolean;
}
/** Peça colada no desenho da roupa: a volta e a altura são as do desenho de 104 mm. */
interface Extra {
  name: string;
  base: SlabColor;
  region: Poly[];
  inks?: Tone[];
  /** Quanto o fundo do encaixe fica acima do pano. */
  rise?: number;
}

function dress(outfit: Outfit, design: Design, params: Params): Built {
  if (isApart(params)) return dressApart(outfit, design, params);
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
    carved("Corpo", "a", "garment", { ...base, ...(params.front === "zipbody" ? gaps : {}), part: "main" }, { ...TOGETHER, storeys: 8, pieces: true }),
    ...parts.map(([part, name, color]) => carved(name, color, "garment", { ...base, part, ...(part === "cord" ? gaps : {}) }, { ...TOGETHER, storeys: 6, pieces: true })),
  ];
  // As letras seguem o pano liso, sem cordão nem zíper por baixo.
  const host: Spec = { ...base, part: "main", split: "c", cords: 0, front: zipped(params) ? "none" : base.front, mark: "plain", extra: "", flower: 0, level: 1, skin: "smooth" };
  // O tecido passa por baixo das letras, e elas nascem lisas por cima do ponto mais alto dele.
  const raise = num(params, "raise") + (outfit.wear === "puffer" ? 0 : bedOf(String(params.skin ?? "smooth")).top);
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
    objects: [{ name: outfit.name, slabs, lay: { y: 0, z: 0 }, print: { layerHeight: 0.2, purgeInside: true, core: coreOf(params) } }],
    ghosts: ghostOf(params),
    warnings,
    ground: 0,
    size: { width: out * 2, height: tall + outfit.over(params), depth: deep * 2 + (handle ? 35 : 4) },
    flat: shown,
    // Sem a lata, que vista de cima cobriria a roupa.
    thumb: shown,
  };
}
/**
 * A mesma roupa sem trocar de cor a cada camada: ela sai inteira, mudando de cor só por altura, e o
 * desenho, os botões e a gravata imprimem deitados, cada um no seu encaixe. As mangas de outra cor
 * também saem à parte.
 */
function dressApart(outfit: Outfit, design: Design, params: Params): Built {
  const { inner, tall } = fitOf(params);
  const { wear } = outfit;
  const grow = tall / GARMENT.neck;
  const wide = inner - GARMENT.inner;
  const radius = GARMENT.around + wide;
  const handle = on(params, "handle");
  const zones = outfit.zones(params);
  const all = designRegion(design);
  const zone = (poly: Poly, x: number) => transform([poly], 1, 0, 0, 0).map(({ outer, holes }) => normalize(outer.map(([a, z]): Point => [a * (radius / GARMENT.around) + x, (z - CHEST) * grow]), holes));
  const [front, back] = [intersect(all, zone(zones.front, -APART)), intersect(all, zone(zones.back, APART))];
  const kept = [...front, ...back];
  const arms = outfit.arms?.(params) ?? false;
  /** Listra em pé, diagonal e metades trocam de cor em toda camada: não há como separar por altura. */
  const mixed = wear === "jersey" && ["columns", "sash", "halves"].includes(String(params.mark));
  const bands = bandsOf([...(mixed ? [] : (outfit.bands?.(params) ?? []))], params, grow);
  const toneAt = (z: number): SlabColor => bands.find(({ low, high }) => z >= low && (!high || z < high))?.color ?? "a";

  const torso = torsoOf(wear);
  const wall = (z: number) => torso(z / grow) + wide;
  const puffed = wear === "puffer" ? 2.6 : 0;
  const bed = puffed ? {} : bedOf(String(params.skin ?? "smooth"));
  const pieces: Glued[] = [];
  const flats: string[] = [];
  /** Na camisa listrada o número ganha a beirada na cor que mais o destaca, como nas de verdade. */
  const striped = wear === "jersey" && params.mark !== "plain" ? (contrast(params, "e", "b") > contrast(params, "a", "b") ? "e" : "a") : null;
  /** Uma etiqueta por pedaço do desenho. Devolve as alturas em que alguma passa pelo meio da frente. */
  const label = (name: string, region: Poly[], x: number, isBack: boolean): [number, number][] => {
    const drawn = transform(region, 1, 0, -x, CHEST * grow);
    const inks = paint("Desenho", region, 0, 1, design).map(({ color, region: own }) => ({ color, region: transform(own, 1, 0, -x, CHEST * grow) }));
    const rows: [number, number][] = [];
    for (const outline of area(drawn) < 0.5 ? [] : labelOutline(drawn)) {
      const edge = boundsOf([outline])!;
      pieces.push(glued({ name, base: striped ?? toneAt((edge.minY + edge.maxY) / 2), outline: [outline], wall: (z) => wall(z) + puffed, back: isBack, quiet: !striped, ...bed, inks: inks.map(({ color, region: own }) => ({ color, region: intersect(own, [outline]) })) }));
      const across = [edge.minX, edge.maxX].map((value) => value * (GARMENT.around / radius));
      const crosses = !isBack && across[0] < 6 && across[1] > -6;
      if (crosses) rows.push([edge.minY / grow, edge.maxY / grow]);
      // De 6 em 6 mm: mudar uma letra não obriga a esculpir a roupa de novo, e mais nomes dividem a mesma malha.
      const step = (value: number, up: boolean) => (up ? Math.ceil(value / 6) : Math.floor(value / 6)) * 6;
      if (puffed || isBack || crosses) flats.push([step(across[0], false), step(across[1], true), step(edge.minY / grow, false), step(edge.maxY / grow, true), isBack ? 1 : 0].join(","));
    }
    return rows;
  };
  const rows = label("Etiqueta da frente", front, -APART, false);
  label("Etiqueta das costas", back, APART, true);
  const middle = rows.length ? [Math.floor(Math.min(...rows.map(([low]) => low))), Math.ceil(Math.max(...rows.map(([, high]) => high)))] : null;
  for (const extra of outfit.extras?.(params, (z) => rows.every(([low, high]) => z < low - 3.6 || z > high + 3.6)) ?? []) {
    const place = (region: Poly[]) => region.map(({ outer, holes }) => normalize(outer.map(([a, z]): Point => [a * (radius / GARMENT.around), z * grow]), holes));
    if (extra.region.length) pieces.push(glued({ name: extra.name, base: extra.base, outline: place(extra.region), wall: (z) => wall(z) + (extra.rise ?? 0), back: false, inks: (extra.inks ?? []).map(({ color, region }) => ({ color, region: place(region) })) }));
  }

  const base: Spec = {
    inner, tall, wear, front: "none", neck: String(params.neck ?? "suit"), cords: 0, pocket: "none", handle: handle ? 1 : 0, skin: String(params.skin ?? "smooth"),
    split: mixed ? "c" : "", gap0: 0, gap1: 0, extra: "", backed: back.length ? 1 : 0, mark: "plain", block: "sleeves", flower: 0, level: 0, ...outfit.spec(params),
    apart: 1, arms: arms ? 1 : 0, flat: flats.join("|"),
  };
  if (base.front === "zip") base.front = "zipbody";
  // O botão colado dispensa o botão em relevo; o zíper para onde a etiqueta entra.
  if (base.front === "snap" || wear === "suit") Object.assign(base, { gap0: -99, gap1: 999 });
  else if (middle && base.front === "zipbody") Object.assign(base, { gap0: middle[0], gap1: middle[1] });
  const more = { ...meshOf(params), pieces: true };
  const slabs: Slab[] = mixed
    ? [carved("Corpo", "a", "garment", { ...base, part: "main" }, { ...more, storeys: 8 }), carved("Listras", "e", "garment", { ...base, part: "cord" }, { ...more, storeys: 6 })]
    : bands.map(({ low, high, color, name }, i) => carved(name ?? (bands.length > 1 ? `Corpo ${i + 1}` : "Corpo"), color, "garment", { ...base, part: `band${i}`, low, high }, { ...more, storeys: Math.max(1, Math.round((((high || tall * 1.2) - low) / tall) * 12)) }));
  slabs.push(...pieces.map(({ socket }) => socket));

  const sleeve = arms ? [carved("Mangas", "d", "garment", { ...base, flat: "", part: "arms" }, { ...more, storeys: 8 })] : [];
  const foot = Math.round((ARM_FOOT[wear] * grow) / 0.2) * 0.2;
  const print = { layerHeight: 0.2, core: coreOf(params) };
  const objects: BuiltObject[] = [
    { name: outfit.name, slabs, lay: { y: 0, z: 0 }, print: { ...print, ...(mixed ? { purgeInside: true } : bands.length > 1 ? { bare: true } : {}) } },
    ...(arms ? [{ name: "Mangas", slabs: sleeve, lay: { y: foot, z: 0 }, support: true, print, tray: "mangas" } as BuiltObject] : []),
    ...pieces.map((piece): BuiltObject => ({ ...piece.flat, tray: "etiqueta", print: { layerHeight: 0.2 } })),
  ];

  const warnings: string[] = [];
  if (area(all) - area(kept) > 1) warnings.push(CUT);
  if (handle && back.length) warnings.push("A alça passa por cima do desenho das costas. Desligue a alça ou deixe as costas livres.");
  if (mixed) warnings.push("Esta estampa troca de cor em toda camada e gasta bem mais. Listras deitadas, faixa e lisa não.");
  const has = (z: number) => toneAt(z * grow);
  const tones: Record<string, SlabColor> = { main: "a", trim: "a", hem: has(1), ring: has(103.8), cord: wear === "hoodie" || wear === "puffer" ? "a" : "e", sleeve: arms || (wear === "puffer" && params.block === "yoke") ? "d" : "a", shirt: "d", tie: "e" };
  const flat = [false, true].flatMap((isBack) =>
    sketch(wear, params, tones, isBack).map(({ part, color, region }, i): Slab => ({ part, color, region: mapped(region, radius / GARMENT.around, grow, isBack ? APART : -APART), z0: 0, z1: 1 + i * 0.01 })),
  );
  const shown = [...clean(flat), ...paint("Desenho", kept, 2, 3, design)];
  const [out, deep] = [outfit.reach + wide, 41 + wide];
  return {
    objects,
    ghosts: [...pieces.map(({ worn }) => worn), ...ghostOf(params)],
    warnings,
    notes: [GLUE, ...(arms ? ["As mangas encaixam no rebaixo do ombro e entram na boca do bolso. Passe cola no rebaixo todo."] : [])],
    ground: 0,
    size: { width: out * 2, height: tall + outfit.over(params), depth: deep * 2 + (handle ? 35 : 4) },
    flat: shown,
    thumb: shown,
  };
}
/** Do desenho da roupa para a mesa do editor. */
const mapped = (polys: Poly[], kx: number, ky: number, x: number) => polys.map(({ outer, holes }) => normalize(outer.map(([a, b]): Point => [a * kx + x, (b - CHEST) * ky]), holes.map((hole) => hole.map(([a, b]): Point => [a * kx + x, (b - CHEST) * ky]))));

const NOTES = [
  "Imprime em pé, sem suporte: os punhos, o capuz e a alça nascem em rampa. Camada de 0,2 mm deixa as dobras do pano bem mais bonitas.",
  "O arquivo já vai com o miolo leve, que gasta pouco. Não precisa mexer no preenchimento.",
  "O furo do fundo deixa o ar sair e serve para empurrar a lata.",
  "Meça a sua lata: a medida muda um pouco de marca para marca. A folga corrige.",
];
const CREST_LEFT: CrestSpot = { xs: [-APART + 20], y: 17, width: 17, height: 19, inside: (object) => object.kind !== "text" && object.x > -APART + 4 && object.x < 0 && object.y > 4 };
const ICONS = ["skull", "bolt", "star", "crown", "heart", "gamepad", "dumbbell", "trophy", "rocket", "paw", "coffee", "camera"] as const;
const keepImages = (object: DesignObject) => object.kind === "image";
const skinField: Field = { kind: "skin", key: "skin", label: "Tecido", hint: "Passa inteiro por trás do nome e do escudo.", on: "colorA", scale: 5, options: FABRIC_OPTIONS };
const color = (key: "colorA" | "colorB" | "colorC" | "colorD" | "colorE", label: string, hint = "", when?: (params: Params) => boolean): Field => ({ kind: "color", key, label, hint, ...(when && { when }) });
const raiseField = field("raise", "Altura do desenho", [0.6, 2, 0.2], undefined, { when: together });
/** Vale para a etiqueta e para a placa do barril. */
const shared = { formats: null, usesBorder: false, styled: true, elevation: 0.24, azimuth: 0.36, canvas: 250 } as const;
/** Atrás o capuz caído ocupa o alto das costas. */
const wearZones = (hem: number) => (params: Params) => ({
  front: rect(-31, params.pocket === "pouch" ? 52.5 : hem + 4, 31, params.neck === "high" ? 88 : 92),
  back: rect(-36, hem + 4, 36, params.neck === "hood" ? 67 : 93),
});

// ---- Moletom ----

/** Zíper da cor do pano não troca de filamento: a peça gasta bem menos. */
const ZIPS = { zipbody: "Zíper da cor do pano", zip: "Zíper de outra cor", none: "Fechada" };
const frontFields = (extra: Record<string, string> = {}): Field[] => [
  choice("front", "Frente", { ...extra, zipbody: "Zíper", none: "Fechada" }, { same: { zip: "zipbody" }, when: isApart }),
  choice("front", "Frente", { ...extra, ...ZIPS }, { when: together }),
];
const hemBand = (wear: Wear): Band => [0, HEMS[wear], "c"];
/** De onde para cima a gola de malha toma a camada inteira. */
const RING = 100;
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
        ...frontFields(),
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
        color("colorC", "Barra", "", isApart),
        color("colorC", "Punhos, barra e forro", "", together),
        color("colorE", "Cordões e zíper", "", (params) => together(params) && (params.front === "zip" || (hooded(params) && params.cords !== "0"))),
        color("colorD", "Mangas", "", (params) => params.sleeves !== "body"),
      ],
    },
    SAVINGS,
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
        bands: () => [hemBand("hoodie"), ...(hooded(params) ? [] : [[RING, null, "c"] as Band])],
        arms: () => params.sleeves !== "body",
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
        ...frontFields({ snap: "Botões" }),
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
    SAVINGS,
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
        bands: () => [hemBand("varsity"), [3.65, 5.75, "e"], [8.25, 10.35, "e"], ...(hooded(params) ? [] : [[RING, null, "c"] as Band])],
        arms: () => params.sleeves !== "body",
        extras: (_, clear) => (params.front === "snap" ? [{ name: "Botões", base: "e", region: SNAPS.filter((z) => z > HEMS.varsity && clear(z)).map((z) => ellipse(0, z, 2.9, 2.9)), rise: 0.8 }] : []),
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
      ...(["snowflake", "bolt", "star", "rocket", "crown", "heart", "paw", "dumbbell"] as const).map((icon, i): DesignPreset => ({ key: icon, label: `Nome e figura ${i + 1}`, objects: ({ text }) => [chest(ANTON, upper(text), -8, 52, 15), badge(icon, 21, 13)] })),
      { key: "name", label: "Só o nome", objects: ({ text }) => [chest(ANTON, upper(text), 0, 56, 18)] },
      { key: "back", label: "Nome nas costas", objects: ({ text }) => [behind(ANTON, upper(text), 4, 66, 24), badge("bolt", 21, 13)] },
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
        ...frontFields(),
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
        color("colorC", "Barra", "", isApart),
        color("colorC", "Punhos e barra", "", together),
        color("colorE", "Zíper", "", (params) => together(params) && params.front === "zip"),
      ],
    },
    SAVINGS,
    { label: "Lata", open: true, fields: canFields(HANDLE) },
  ],
  defaultDesign: (_, text) => arrange([chest(ANTON, upper(text), -8, 52, 15), badge("bolt", 21, 13)]),
  rename: renamer(52, 15),
  printNotes: [...NOTES, "A letra desce até o vão dos gomos: não fica nada solto no ar."],
  build(design, params) {
    const tone = String(params.tone ?? "yoke");
    const own: Params = { ...params, sleeves: tone === "none" ? "body" : "other", block: tone };
    return dress(
      {
        name: "Caneca jaqueta puffer", wear: "puffer", reach: 57, over: () => (hooded(params) ? 28 : 17),
        parts: [["trim", "Punhos e barra", "c"], ...(params.front === "zip" ? [["cord", "Zíper", "e"] as ["cord", string, SlabColor]] : []), ["sleeve", "Segunda cor", "d"]],
        bands: () => [hemBand("puffer"), ...(tone === "yoke" ? [[72, null, "d"] as Band] : [])],
        arms: () => tone === "sleeves",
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
        color("colorC", "Gola", "", isApart),
        color("colorC", "Gola e punhos", "", together),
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
    SAVINGS,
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
        bands: () => [
          ...(params.mark === "rows" ? [0, 1, 2, 3, 4].map((i): Band => [Math.max(0, i * 21 - 6.25), i * 21 + 4.25, "e"]) : params.mark === "band" ? [[51, 69, "e"] as Band] : []),
          [98.8, null, "c"],
        ],
        arms: () => params.sleeves !== "body",
        spec: () => ({ mark: String(params.mark) }),
        zones: () => ({ front: rect(-33, 6, 33, 92), back: rect(-38, 6, 38, 96) }),
      },
      design,
      params,
    ),
};

// ---- Terno ----

/** A camisa com a gravata por cima numa peça só, e os botões, a flor e o lenço em peças pequenas. */
function suitPieces(params: Params, clear: (z: number) => boolean): Extra[] {
  const shirt = offset([dots([[-13.1, 103.2], [13.1, 103.2], [12.6, 98], [0.9, 51.5], [-0.9, 51.5], [-12.6, 98]])], -0.3);
  const inside = (region: Poly[]) => intersect(region, shirt);
  const tie = inside(params.extra === "tie" ? unite([dots([[-3.6, 98.5], [3.6, 98.5], [2.5, 91.8], [-2.5, 91.8]])], [dots([[-2.2, 91.8], [2.2, 91.8], [5.6, 64], [0, 53], [-5.6, 64]])]) : params.extra === "bow" ? unite(twice([[1, 95], [11.4, 90.6], [11.4, 101.6], [1, 98.2]]), [rect(-2.1, 93.6, 2.1, 99.6)]) : []);
  // As pontas do colarinho encostam na gravata sem subir nela.
  const wings = subtract(inside(twice([[1, 98.5], [8.2, 88.5], [14, 99], [13, 104], [3.4, 104]])), offset(tie, 0.02));
  const bloom = (r: number) => Array.from({ length: 5 }, (_, i) => ellipse(18.2 + r * Math.sin((i / 5) * Math.PI * 2), 80.5 + r * Math.cos((i / 5) * Math.PI * 2), 2.5, 2.5));
  return [
    { name: "Camisa e gravata", base: "d", region: shirt, inks: [{ color: "e", region: tie }, { color: "d", region: wings }] },
    { name: "Botões", base: "e", region: [45, 29].filter(clear).map((z) => ellipse(0, z, 2.8, 2.8)), rise: 0.8 },
    ...(on(params, "flower") ? [{ name: "Flor", base: "e" as SlabColor, region: union([...bloom(2.6), ellipse(18.2, 80.5, 2.4, 2.4)]), inks: [{ color: "e" as SlabColor, region: subtract(union(bloom(2.6).map((poly) => offset([poly], -0.5)).flat()), [ellipse(18.2, 80.5, 1.5, 1.5)]) }], rise: 1.6 }] : []),
  ];
}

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
        color("colorC", "Lapela", "", together),
        color("colorD", "Camisa"),
        color("colorE", "Gravata, flor e botões"),
        color("colorB", "Desenho", "O nome e a frase."),
      ],
    },
    SAVINGS,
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
        bands: () => [[103.4, null, "d"]],
        extras: (_, clear) => suitPieces(params, clear),
        spec: () => (isApart(params) ? { neck: "suit", extra: "", flower: 0 } : { neck: "suit", extra: String(params.extra), flower: on(params, "flower") ? 1 : 0 }),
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
  defaults: { ...CAN_DEFAULTS, raise: 1, planks: 16, hoops: "2", board: "plank", boardScale: 1, handle: "curved", foam: true, team: "", colorA: "#8A5A34", colorB: "#33363E", colorC: "#33363E", colorD: "#DDBB88", colorE: "#FBF7EA" },
  groups: [
    {
      label: "Barril",
      open: true,
      fields: [
        choice("board", "Placa", Object.fromEntries(Object.entries(BOARDS).map(([key, label]) => [key, key === "none" ? label : [label, () => [normalize(boardDots(key, BOARD_SIZE[key][0], BOARD_SIZE[key][1]))]]])) as Record<string, string | [string, () => Poly[]]>),
        field("boardScale", "Tamanho da placa", [0.7, 1.2, 0.05], undefined, { unit: "×", when: (params) => params.board !== "none" }),
        { kind: "toggle", key: "foam", label: "Espuma na borda", hint: "Bolhas na borda. Na impressão única, com pingos escorrendo." },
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
    SAVINGS,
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
    const apart = isApart(params);
    const spec: Spec = { inner, tall, planks: num(params, "planks"), hoops: Number(params.hoops), board, handle, foam: foam ? 1 : 0, boardW, boardH, apart: apart ? 1 : 0 };
    const middle = boardMiddle(tall);
    const radius = inner + BARREL.wall + BARREL.belly;
    const face = board === "none" ? [rect(-boardW, -tall * 0.2, boardW, tall * 0.2)] : [normalize(boardDots(board, boardW, boardH))];
    const all = designRegion(design);
    const kept = intersect(all, offset(face, board === "none" ? 0 : -1.8));
    const key: FormKey = "barrel";
    const part = (name: string, label: string, color: SlabColor, storeys: number) => carved(label, color, key, { ...spec, part: name }, { ...TOGETHER, storeys, pieces: true });
    const pieces: Glued[] = [];
    let bands: Layered[] = [];
    if (apart) {
      // Aros e espuma tomam a camada inteira: a caneca só troca de cor ao subir de um para o outro.
      const iron = hoopsOf(Number(params.hoops), tall).map(({ z, half }): Band => [z - half - 0.1, z + half + 0.1, "c"]);
      bands = bandsOf([...iron, ...(foam ? [[tall - 3.6, null, "e"] as Band] : [])], params, 1);
      const lift = board === "none" ? 0.3 : 2.7;
      const at = (region: Poly[]) => transform(region, 1, 0, 0, middle);
      const inks = paint("Desenho", kept, 0, 1, design).map(({ color, region }) => ({ color, region: at(region) }));
      const plaque = board === "none" ? {} : { outline: at(offset(face, -1.3)) };
      if (area(kept) > 0.5 || board !== "none") pieces.push(glued({ name: board === "none" ? "Etiqueta" : "Placa", base: board === "none" ? "a" : "d", drawn: at(kept), ...plaque, inks, wall: (z) => barrelRadius(inner, tall, z) + lift, back: false, quiet: board === "none" }));
    }
    const slabs = apart
      ? [
          ...bands.map(({ low, high, color }, i) => carved(bands.length > 1 ? `Barril ${i + 1}` : "Barril", color, key, { ...spec, part: `band${i}`, low, high }, { cell: 0.8, fine: 1, storeys: Math.max(1, Math.round((((high || tall + 6) - low) / tall) * 12)), pieces: true })),
          ...pieces.map(({ socket }) => socket),
        ]
      : [part("main", "Madeira", "a", 8), part("metal", "Metal", "c", 6), ...(board === "none" ? [] : [part("board", "Placa", "d", 2)]), ...(foam ? [part("foam", "Espuma", "e", 3)] : [])];
    for (const slab of apart ? [] : paint("Desenho", kept, 0, 1, design)) {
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
      objects: [
        { name: "Caneca barril", slabs, lay: { y: 0, z: 0 }, print: { layerHeight: 0.2, core: coreOf(params), ...(apart ? { bare: bands.length > 1 } : { purgeInside: true }) } },
        ...pieces.map(({ flat }): BuiltObject => ({ ...flat, tray: "etiqueta", print: { layerHeight: 0.2 } })),
      ],
      ghosts: [...pieces.map(({ worn }) => worn), ...ghostOf(params)],
      ...(apart && pieces.length ? { notes: [GLUE] } : {}),
      warnings: area(all) - area(kept) > 1 ? [CUT] : [],
      ground: 0,
      size: { width: radius * 2 + 3 + (handle === "none" ? 0 : 34), height: tall + (foam ? 5 : 0), depth: radius * 2 + 5 },
      flat: shown,
      thumb: shown,
    };
  },
};
