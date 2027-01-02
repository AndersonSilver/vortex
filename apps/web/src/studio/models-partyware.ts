/** Festa: topper de cupcake, base de velas, Sagrada Família, formatura, mexedor de drink, peso de balão e leque. */
import { blob, fitted, moved, rr, soft, turned } from "./bits";
import { filled, text } from "./daily-bits";
import { designRegion, iconOutline } from "./design";
import { boundsOf, intersect, normalize, offset, rect, shape, strokeLines, subtract, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, EMPTY, field, fitText, moods, NO_SUPPORT, num, on, patternGroup, PATTERN_DEFAULTS, textAt, type Built, type BuiltObject, type Field, type Params, type Slab, type StudioModel } from "./model-kit";
import { BIG, flat, ghostField, INKS, MARKS, type Face } from "./makers";
import { loop } from "./models-tags";
import { crisp } from "./daily-bits";
import { color, LILITA, standing, turnedPart } from "./models-school";
import { plateOutline } from "./plates";
import { CUPCAKE, cupcake, drinkGlass } from "./props";
import { BASE, noBorder } from "./school-bits";

/** Borda ondulada, como forminha de papel. */
export const scallop = (d: number, waves = 16): Poly[] => soft(union([...circle(d * 0.9), ...Array.from({ length: waves }, (_, i) => { const a = (i / waves) * Math.PI * 2; return circle((d * Math.PI * 0.9) / waves * 1.02, Math.cos(a) * d * 0.44, Math.sin(a) * d * 0.44); }).flat()]), 0.4, 0.8);
const FESTA: [string, string][] = [["Só o nome", ""], ["Estrela", "star"], ["Coração", "heart"], ["Balão", "balloon"], ["Coroa", "crown"], ["Presente", "gift"], ["Borboleta", "butterfly"], ["Foguete", "rocket"], ["Flor", "flower"]];

// ---- Topper de cupcake ----

const PICKS = { scallop: "Babado", round: "Redondo", heart: "Coração", star: "Estrela", cloud: "Nuvem" } as const;
const pickPlate = (kind: string, d: number): { plate: Poly[]; room: [number, number, number, number] } => {
  if (kind === "heart") return { plate: soft(fitted(shape("heart"), d * 1.06, d), 1.6), room: [d * 0.72, d * 0.4, 0, d * 0.08] };
  if (kind === "star") return { plate: soft(fitted(shape("star"), d * 1.24, d * 1.24), 2.4, 2), room: [d * 0.66, d * 0.32, 0, 0] };
  if (kind === "cloud") return { plate: plateOutline("cloud", d * 1.24, d * 0.84), room: [d * 0.92, d * 0.44, 0, -d * 0.06] };
  return { plate: kind === "round" ? circle(d) : scallop(d), room: [d * 0.76, d * 0.44, 0, 0] };
};

export const cupcakePick = flat({
  label: "Topper de cupcake com nome ou idade",
  summary: "Plaquinha no palito para espetar no doce, ou montada num anel que vira lembrança. Cole a lista e baixe a mesa inteira.",
  piece: "Topper",
  icon: "", icons: FESTA, stacked: true,
  tint: "Coral",
  paints: ["Topper", "Nome e figura", "Frase e filete"],
  maxNames: 30, canvas: 110,
  defaults: { size: 42, mount: "pick", long: 48, finger: 16.5, ghost: true },
  line: "",
  fields: [choice("mount", "Como usa", { pick: "Palito", ring: "Anel" }, { hint: "No anel, a plaquinha é colada depois. Ele imprime em pé, à parte." }), { ...ghostField, when: (params) => params.mount === "pick" } as Field],
  measures: [field("size", "Tamanho da plaquinha", [30, 70, 1]), field("long", "Palito", [30, 80, 1], "", { when: (params) => params.mount === "pick" }), field("finger", "Diâmetro do anel por dentro", [13, 21, 0.5], "Criança usa de 14 a 16 mm.", { when: (params) => params.mount === "ring" })],
  thick: [2, 1.6, 3],
  shapes: Object.fromEntries(Object.entries(PICKS).map(([kind, name]) => [kind, [name, (params): Face => {
    const d = num(params, "size");
    const { plate, room } = pickPlate(kind, d);
    if (params.mount === "ring") return { plate, room };
    const low = boundsOf(intersect(plate, [rect(-1, -200, 1, 200)]))!.minY;
    const end = low - num(params, "long");
    return { plate: soft(unite(plate, [normalize([[-2, low + 4], [2, low + 4], [2, end + 8], [0.6, end], [-0.6, end], [-2, end + 8]])]), 0, 2), room };
  }]])),
  also: ({ params, T, face }) => {
    if (params.mount !== "ring") {
      if (!on(params, "ghost")) return {};
      const low = boundsOf(face.plate)!.minY + 24 - CUPCAKE;
      return { ghosts: cupcake(low, T / 2), ground: low };
    }
    const r = num(params, "finger") / 2;
    const band = unite(subtract(circle(r * 2 + 3.2), circle(r * 2)), subtract([rect(-5, r + 0.4, 5, r + 3.4)], circle(r * 2)));
    const gap = -r * 2 + Math.min(0, boundsOf(face.plate)!.minY) - 8;
    return { objects: [{ name: "Anel", slabs: clean([{ part: "Anel", color: "a", region: offset(moved(band, 0, gap), -0.3), z0: 0, z1: 0.4 }, { part: "Anel", color: "a", region: moved(band, 0, gap), z0: 0.4, z1: 6.6 }, { part: "Anel", color: "a", region: offset(moved(band, 0, gap), -0.3), z0: 6.6, z1: 7 }] as Slab[]) }], ground: gap - r - 2, size: { width: 50, height: 50 - gap, depth: Math.max(7, T) } };
  },
  notes: ["O palito toca o doce por pouco tempo, mas plástico impresso tem ranhura: uso de uma vez só, ou com um canudo de papel por cima.", "No anel, uma gota de cola instantânea na parte plana segura a plaquinha.", "O anel é peça pequena: não é indicado para menores de 3 anos.", NO_SUPPORT],
});

// ---- Base de velas ----

const candleText = (value: string) => [textAt(LILITA, value, 0, 0, fitText(value, 150, 92))];

export const candleBase: StudioModel = {
  ...BASE,
  label: "Base de velas palito em número ou nome",
  summary: "O número da idade, a inicial ou o nome deitado na mesa, com um furo para cada vela. Ele mesmo distribui as velas.",
  elevation: 0.86,
  azimuth: -0.24,
  canvas: 180,
  maxNames: 4,
  presets: { size: 160, keep: () => false, own: [{ key: "text", label: "O texto", objects: ({ text: value }) => candleText(value) }, ...["1", "2", "3", "5", "10", "15", "18", "30", "50"].map((value) => ({ key: value, label: `${value} anos`, objects: () => candleText(value) }))] },
  defaults: {
    candles: 15, diameter: 5.4, bar: true, high: 12, width: 130, fat: 3, ghost: true, ...PATTERN_DEFAULTS,
    colorA: "#F29AB6", colorB: "#FFFFFF", colorC: "#8C2F50", colorP: "#F7BACD",
  },
  groups: [
    {
      label: "Base",
      open: true,
      fields: [
        field("candles", "Quantas velas", [1, 60, 1], "Se não couber tudo, ele usa o máximo e avisa.", { unit: "" }),
        field("diameter", "Diâmetro da vela", [4, 12, 0.1], "Vela palito comum tem de 5 a 6 mm. Meça a sua."),
        { kind: "toggle", key: "bar", label: "Barra que une as letras", hint: "Sem ela, cada letra é uma peça." },
        ghostField,
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorP"], INKS), color("colorA", "Base"), color("colorB", "Face de cima"), color("colorC", "Velas", "Só na tela.")] },
    { label: "Medidas", fields: [field("width", "Largura", [60, 240, 1], "Até 176 mm cabe na mesa de 180 mm."), field("high", "Altura", [9, 20, 0.5]), field("fat", "Engrossar a letra", [0, 8, 0.5])] },
    patternGroup(),
  ],
  defaultDesign: (_, value) => ({ format: { kind: "bar", size: 160 }, objects: candleText(value), border: noBorder }),
  printNotes: ["Nunca deixe vela acesa sem ninguém olhando. Apague antes de a chama chegar a 3 cm da base: o plástico amolece.", "Use vela palito comprida, ponha a base num prato e não a deixe encostar na cobertura do bolo.", "Vela frouxa? Diminua o diâmetro 0,2 mm. Dura? Aumente.", NO_SUPPORT],
  build(design0, params): Built {
    const [W, high, d] = [num(params, "width"), num(params, "high"), num(params, "diameter") + 0.3];
    const design = filled(design0, W - num(params, "fat") * 2, 170, 0, 0, 6);
    const drawn = designRegion(design);
    const box0 = boundsOf(drawn);
    if (!box0) return { objects: [], warnings: [EMPTY], ground: 0 };
    const letters = soft(offset(drawn, num(params, "fat")), 1, 0.4).map((poly) => poly);
    const b = boundsOf(letters)!;
    const bar = on(params, "bar") && letters.length > 1 ? [rect(b.minX + 3, b.minY + 1, b.maxX - 3, b.minY + Math.max(8, (b.maxY - b.minY) * 0.14))] : [];
    const body = unite(letters, bar);
    // As velas ocupam os lugares mais longe umas das outras, sem encostar na borda.
    const room = offset(body, -(d / 2 + 1.8));
    const spots = spread(room, num(params, "candles"), d + 3.4);
    const wells = spots.flatMap(([x, y]) => circle(d, x, y));
    const slabs = clean([
      { part: "Base", color: "a", region: offset(body, -0.3), z0: 0, z1: 0.4 },
      { part: "Base", color: "a", region: body, z0: 0.4, z1: 1.6 },
      { part: "Base", color: "a", region: subtract(body, wells), z0: 1.6, z1: high - 1 },
      { part: "Base", color: "a", region: subtract(offset(body, -0.3), wells), z0: high - 1, z1: high - 0.6 },
      { part: "Face", color: "b", region: subtract(offset(body, -0.6), offset(wells, 0.3)), z0: high - 0.6, z1: high },
    ] as Slab[]);
    const candle = ([x, y]: Point, i: number): BuiltObject => ({ name: `Vela ${i}`, lay: { y: 1.6, z: -y }, shiftX: x, slabs: [turnedPart("Vela", i % 2 ? "c" : "#FFFFFF", standing(crisp([[0, 0.5], [0.1, d / 2 - 0.2], [62, d / 2 - 0.2], [62.4, 0.4]]), 20)), turnedPart("Chama", "#FFC93C", standing([[64, 0.4], [68, 2.2], [72, 1.5], [77, 0.2]], 16))] });
    const box = boundsOf(body)!;
    const size = { width: box.maxX - box.minX, height: box.maxY - box.minY };
    return {
      objects: [{ name: "Base de velas", slabs, lay: { y: 0, z: 0 } }],
      ghosts: on(params, "ghost") ? spots.map(candle) : [],
      warnings: [...(spots.length < num(params, "candles") ? [`Couberam ${spots.length} velas. Aumente a largura ou engrosse a letra.`] : []), ...(size.width > 177 || size.height > 177 ? BIG : [])],
      ground: 0,
      size: { width: size.width, height: on(params, "ghost") ? 78 : high, depth: size.height },
      largest: size,
      flat: slabs,
    };
  },
};
/** `count` pontos dentro da região, o mais espalhados que der, a pelo menos `gap` um do outro. */
export function spread(room: Poly[], count: number, gap: number): Point[] {
  const box = boundsOf(room);
  if (!box) return [];
  const step = Math.max(1, Math.sqrt(((box.maxX - box.minX) * (box.maxY - box.minY)) / 1600));
  const grid: Point[] = [];
  for (let y = box.minY; y <= box.maxY; y += step) for (let x = box.minX; x <= box.maxX; x += step) if (room.some((poly) => within([x, y], poly))) grid.push([x, y]);
  if (!grid.length) return [];
  const near = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const out: Point[] = [grid.reduce((one, other) => (other[1] - other[0] * 0.2 > one[1] - one[0] * 0.2 ? other : one))];
  const far = grid.map((point) => near(point, out[0]));
  while (out.length < count) {
    const best = far.reduce((top, value, i) => (value > far[top] ? i : top), 0);
    if (far[best] < gap) break;
    out.push(grid[best]);
    grid.forEach((point, i) => { far[i] = Math.min(far[i], near(point, grid[best])); });
  }
  return out;
}
const ringHas = ([px, py]: Point, ring: Point[]) => { let inside = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [[xi, yi], [xj, yj]] = [ring[i], ring[j]]; if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside; } return inside; };
const within = (point: Point, poly: Poly) => ringHas(point, poly.outer) && !poly.holes.some((ring) => ringHas(point, ring));

// ---- Sagrada Família ----

const SKIN = "#E9BE98";
/** Silhuetas lisas, sem rosto: José, Maria e o Menino numa caixa de 100 por 92, com o chão em y = 0. */
function family(k: number, y: number): { joseph: Poly[]; cloak: Poly[]; mary: Poly[]; veil: Poly[]; skin: Poly[]; child: Poly[]; star: Poly[]; staff: Poly[] } {
  const put = (polys: Poly[]) => moved(polys.map((poly) => normalize(poly.outer.map(([px, py]): Point => [px * k, py * k]), poly.holes.map((ring) => ring.map(([px, py]): Point => [px * k, py * k])))), 0, y);
  const joseph = [blob([[-32, 0], [-32, 0], [-31, 26], [-25, 50], [-15, 61], [-5, 50], [-2, 28], [-3, 0], [-3, 0]])];
  const cloak = subtract([blob([[-37, 0], [-37, 0], [-35, 30], [-29, 56], [-15, 82], [-4, 72], [-3, 58], [-10, 46], [-20, 24], [-22, 0], [-22, 0]])], circle(15, -13, 68));
  const mary = [blob([[3, 0], [3, 0], [2, 24], [7, 42], [16, 50], [25, 42], [30, 22], [32, 0], [32, 0]])];
  const veil = subtract([blob([[37, 0], [37, 0], [34, 26], [28, 48], [16, 72], [5, 64], [3, 50], [10, 38], [20, 20], [22, 0], [22, 0]])], circle(14, 14, 58));
  const bed = [blob([[-13, 3], [-15, 11], [-6, 17], [6, 17], [15, 11], [13, 3], [0, 0]])];
  return {
    joseph: put(joseph), cloak: put(cloak), mary: put(mary), veil: put(veil),
    skin: put([...circle(13, -13, 68), ...circle(12, 14, 58), ...circle(8.6, 0, 20)]),
    child: put(subtract(bed, offset(circle(8.6, 0, 20), 0.9))),
    star: put(fitted(iconOutline("star"), 14, 14, 4, 86)),
    staff: put(strokeLines([[[-40, 0], [-40, 66], [-38, 74], [-33, 74], [-32, 69]]], 2.2)),
  };
}
export const holyFamily = flat({
  label: "Enfeite Sagrada Família com nome",
  summary: "José, Maria e o Menino em silhueta lisa, com o sobrenome da família embaixo. Fica em pé na mesa.",
  piece: "Placa",
  icon: "", icons: [["Só o nome", ""], ["Coração", "heart"], ["Estrela", "star"], ["Cruz", "cross"], ["Folha", "leaf"]],
  tint: "Creme", tints: { Creme: ["#FFF8EC", "#5B432C", "#C79A4A", "#EFE5D0"], Noite: ["#22304F", "#FFFFFF", "#E6BE5A", "#2F4067"], Branco: ["#FBFBF9", "#2B3A67", "#C79A4A", "#E8EAF0"], Madeira: ["#B58A5A", "#FFF8EC", "#FFE9BF", "#C49C70"] },
  paints: ["Placa e pé", "Nome", "Filete, estrela e frase", "Mantos"],
  tone: "#5E86B8",
  canvas: 180, maxNames: 4, elevation: 0.14,
  defaults: { size: 120, josef: "brown" },
  line: "Deus abençoe este lar",
  fields: [choice("josef", "Manto de José", { brown: "Marrom", green: "Verde", grey: "Cinza" })],
  measures: [field("size", "Largura", [90, 170, 1])],
  shapes: {
    arch: ["Arco", (params) => holyFace("arch", params)],
    house: ["Casinha", (params) => holyFace("house", params)],
    oval: ["Oval", (params) => holyFace("oval", params)],
  },
  foot: (params) => num(params, "size") * 0.6,
  inks: (face, params) => {
    const W = num(params, "size");
    const one = family(W * 0.0071, W * -0.12);
    const joseph = { brown: "#7B5B3E", green: "#5F7A4F", grey: "#6C7480" }[String(params.josef)] ?? "#7B5B3E";
    const cut = (region: Poly[], ...over: Poly[][]) => subtract(intersect(region, offset(face.plate, -1.6)), over.flatMap((polys) => offset(polys, 0.5)));
    return [
      { part: "Estrela", color: "c", region: one.star, high: 0.8 },
      { part: "Manto de José", color: joseph as "a", region: cut(unite(one.cloak, one.staff), one.child, one.skin), high: 1 },
      { part: "Túnica de José", color: "#D9C3A0", region: cut(one.joseph, one.cloak, one.child, one.skin), high: 0.8 },
      { part: "Véu de Maria", color: "d", region: cut(one.veil, one.child, one.skin), high: 1 },
      { part: "Vestido de Maria", color: "#F3D5D0", region: cut(one.mary, one.veil, one.child, one.skin), high: 0.8 },
      { part: "Rostos", color: SKIN, region: one.skin, high: 0.8 },
      { part: "Menino", color: "#FFFFFF", region: one.child, high: 1.2 },
    ];
  },
  notes: ["Os rostos são lisos de propósito: fica elegante e imprime limpo no bico de 0,4 mm.", "Com quatro cores no AMS, repita a cor do nome na túnica e no manto: clique na cor da peça no fatiador.", NO_SUPPORT],
});
function holyFace(kind: "arch" | "house" | "oval", params: Params): Face {
  const W = num(params, "size");
  const H = W * (kind === "oval" ? 1.16 : 1.12);
  const plate = kind === "house" ? soft([normalize([[-W / 2, -H / 2], [W / 2, -H / 2], [W / 2, H * 0.2], [0, H * 0.56], [-W / 2, H * 0.2]])], 4) : kind === "oval" ? plateOutline("oval", W, H) : soft(unite([rect(-W / 2, -H / 2, W / 2, H / 2 - W / 2)], circle(W, 0, H / 2 - W / 2)), 4);
  const y = kind === "oval" ? -W * 0.3 : -W * 0.34;
  return { plate, room: [W * (kind === "oval" ? 0.66 : 0.84), W * 0.28, 0, y] };
}

// ---- Formatura ----

export const gradSign = flat({
  label: "Plaquinha de formatura com nome",
  summary: "Capelo, nome, curso e ano. Em pé na mesa do bolo ou no palito, para a foto.",
  piece: "Plaquinha",
  icon: "gradcap", icons: [["Capelo", "gradcap"], ["Livro", "book"], ["Estetoscópio", "stethoscope"], ["Dente", "tooth"], ["Notebook", "laptop"], ["Paleta", "palette"], ["Troféu", "trophy"], ["Estrela", "star"], ["Só o nome", ""]],
  stacked: true,
  tint: "Noite", tints: { Noite: ["#1F2A4D", "#FFFFFF", "#E6BE5A", "#2F3C66"], Preto: ["#23252D", "#FFFFFF", "#E6BE5A", "#383B46"], Vinho: ["#6E1F33", "#FFFFFF", "#E6BE5A", "#863A4D"], Verde: ["#1F5A41", "#FFFFFF", "#E6BE5A", "#357258"], Branco: ["#FBFBF9", "#1F2A4D", "#C79A4A", "#E6E8EE"], Rosa: ["#F29AB6", "#FFFFFF", "#8C2F50", "#F7BACD"] },
  paints: ["Placa", "Nome e figura", "Filete e frase"],
  canvas: 160, maxNames: 12,
  defaults: { size: 116, mount: "stand", long: 90 },
  line: "FORMATURA 2027",
  fields: [choice("mount", "Como usa", { stand: "Em pé, com base", stick: "No palito", none: "Só a placa" })],
  measures: [field("size", "Largura", [80, 170, 1]), field("long", "Palito", [60, 120, 1], "", { when: (params) => params.mount === "stick" })],
  shapes: Object.fromEntries((["arch", "rounded", "cloud", "ticket"] as const).map((kind) => [kind, [{ arch: "Arco", rounded: "Reta", cloud: "Nuvem", ticket: "Ingresso" }[kind], (params): Face => {
    const W = num(params, "size");
    const H = W * 0.74;
    const plate = plateOutline(kind, W, H);
    const cx = kind === "arch" ? -H * 0.06 : kind === "cloud" ? -H * 0.05 : 0;
    const end = -H / 2 - num(params, "long");
    return { plate: params.mount === "stick" ? soft(unite(plate, [rect(-4, end, 4, -H / 2 + 6)]), 1, 3) : plate, room: [W * (kind === "cloud" ? 0.68 : 0.8), H * (kind === "cloud" ? 0.66 : 0.76), 0, cx] };
  }]])),
  foot: (params) => (params.mount === "stand" ? num(params, "size") * 0.6 : 0),
  notes: ["Para a turma, cole a lista de nomes e baixe todas de uma vez.", "O dourado em silk faz diferença na foto.", NO_SUPPORT],
});

// ---- Mexedor de drink ----

const STIRS = { bar: "Retângulo", oval: "Oval", heart: "Coração", leaf: "Folha" } as const;
export const drinkStirrer = flat({
  label: "Mexedor de drink com nome",
  summary: "Haste fina com o nome na ponta: cada convidado acha o copo dele. Ponta em remo para misturar.",
  piece: "Mexedor",
  icon: "", icons: [["Só o nome", ""], ["Estrela", "star"], ["Coração", "heart"], ["Folha", "leaf"], ["Abacaxi", "strawberry"], ["Anel", "ring"], ["Lua", "moon"], ["Raio", "bolt"]],
  tint: "Menta",
  paints: ["Mexedor", "Nome", "Filete"],
  maxNames: 30, canvas: 180, elevation: 0.16,
  defaults: { size: 46, long: 168, ghost: true },
  fields: [ghostField],
  measures: [field("size", "Largura da placa", [34, 70, 1]), field("long", "Comprimento total", [110, 176, 1], "Copo alto pede 170 mm.")],
  thick: [2.4, 2, 4],
  shapes: Object.fromEntries(Object.entries(STIRS).map(([kind, name]) => [kind, [name, (params): Face => {
    const [W, L] = [num(params, "size"), num(params, "long")];
    const H = kind === "heart" ? W * 0.86 : kind === "leaf" ? W * 0.5 : W * 0.4;
    const top = L / 2 - H / 2;
    const head = kind === "heart" ? fitted(iconOutline("heart"), W, H, 0, top) : kind === "leaf" ? moved(plateOutline("oval", W, H), 0, top) : moved(plateOutline(kind === "oval" ? "oval" : "rounded", W, H), 0, top);
    const end = -L / 2;
    const paddle = subtract(moved(plateOutline("oval", 13, 22), 0, end + 11), moved(plateOutline("oval", 6, 13), 0, end + 11));
    return { plate: soft(union([...head, rect(-2.4, end + 20, 2.4, top), ...paddle]), 0.4, 3), room: [W * (kind === "bar" ? 0.86 : 0.72), H * (kind === "heart" ? 0.4 : 0.62), 0, top + (kind === "heart" ? H * 0.1 : 0)] };
  }]])),
  also: ({ params, T, face }) => {
    if (!on(params, "ghost")) return {};
    const low = boundsOf(face.plate)!.minY - 5.4;
    return { ghosts: drinkGlass(low, T / 2), ground: low };
  },
  notes: ["Vai na bebida: use filamento próprio para contato com alimento e só em drink gelado.", "Lave à mão, na hora. Plástico impresso tem ranhura e não vai à lava-louças.", NO_SUPPORT],
});

// ---- Peso de balão ----

const WEIGHTS = { heart: "Coração", star: "Estrela", round: "Babado", cloud: "Nuvem", gift: "Presente" } as const;
export const balloonWeight = flat({
  label: "Peso de balão com nome",
  summary: "Segura o balão de gás na mesa, com o nome de quem faz festa. Atrás cabem moedas, para quem usa vários balões.",
  piece: "Peso",
  icon: "", icons: FESTA,
  tint: "Uva",
  paints: ["Peso", "Nome", "Filete e frase"],
  maxNames: 10, canvas: 120, elevation: 0.3,
  defaults: { size: 78, coins: 2 },
  line: "",
  fields: [field("coins", "Moedas de R$ 1 atrás", [0, 3, 1], "Cada uma soma 7 g. Cole fita por cima.", { unit: "" })],
  measures: [field("size", "Tamanho", [56, 120, 1])],
  thick: [7, 4, 12],
  shapes: Object.fromEntries(Object.entries(WEIGHTS).map(([kind, name]) => [kind, [name, (params): Face => {
    const d = num(params, "size");
    const base: { plate: Poly[]; room: [number, number, number, number] } = kind === "gift" ? { plate: soft(unite(rr(d * 0.9, d * 0.66, 4, 0, -d * 0.06), offset(fitted(iconOutline("bow"), d * 0.5, d * 0.34, 0, d * 0.36), 2.4)), 1, 2), room: [d * 0.76, d * 0.4, 0, -d * 0.08] } : pickPlate(kind === "round" ? "scallop" : kind, d);
    const top = boundsOf(intersect(base.plate, [rect(-2, -400, 2, 400)]))!.maxY;
    const one = loop(base.plate, 0, top + 2.6, 5);
    return { plate: one.plate, cuts: one.hole, room: base.room };
  }]])),
  hollow: (face, params) => {
    const count = num(params, "coins");
    const inner = offset(face.plate, -16);
    const [cx, cy] = [-face.room[2], face.room[3]];
    return count && inner.length ? { region: circle(27.6, -cx, cy), deep: Math.min(num(params, "depth") - 1.6, count * 2 + 0.3) } : { region: [], deep: 0 };
  },
  also: ({ params }) => ({ warnings: num(params, "coins") && num(params, "size") < 62 ? ["Com menos de 62 mm a moeda fica perto da borda. Aumente o tamanho ou tire as moedas."] : [] }),
  notes: ["Um balão de látex de 30 cm com hélio puxa perto de 10 g; um metalizado grande, até 60 g. Teste antes da festa.", "O teto do vão das moedas fecha em ponte: deixe a ventilação ligada.", "Balão e fita são perigo de engasgo para criança pequena.", NO_SUPPORT],
});

// ---- Leque ----

const FANS = { round: "Redondo", scallop: "Babado", heart: "Coração", leaf: "Folha" } as const;
export const handFan = flat({
  label: "Leque de mão com nome",
  summary: "Leque leve de cabo curto, com nome e frase. Lembrança que se usa na própria festa, na missa e no show.",
  piece: "Leque",
  icon: "", icons: FESTA,
  tint: "Rosa",
  paints: ["Leque", "Nome", "Varetas, frase e filete"],
  canvas: 180, maxNames: 20,
  defaults: { size: 118, long: 56, ribs: true },
  line: "", verso: "",
  fields: [{ kind: "toggle", key: "ribs", label: "Varetas em relevo", hint: "Deixam a folha firme sem pesar." }],
  measures: [field("size", "Tamanho da folha", [90, 190, 1]), field("long", "Cabo", [40, 90, 1], "Com folha de 118 mm e cabo de 56 mm cabe na mesa de 180 mm.")],
  thick: [1.4, 1, 2.4],
  shapes: Object.fromEntries(Object.entries(FANS).map(([kind, name]) => [kind, [name, (params): Face => {
    const d = num(params, "size");
    const head = kind === "round" ? circle(d) : kind === "scallop" ? scallop(d, 22) : kind === "heart" ? soft(fitted(shape("heart"), d * 1.04, d), 3) : [blob([[0, d * 0.5], [0, d * 0.5], [d * 0.34, d * 0.24], [d * 0.44, -d * 0.1], [d * 0.24, -d * 0.4], [0, -d * 0.5], [-d * 0.24, -d * 0.4], [-d * 0.44, -d * 0.1], [-d * 0.34, d * 0.24]])];
    const low = boundsOf(head)!.minY;
    const grip = rr(17, num(params, "long") + 18, 7, 0, low - num(params, "long") / 2 + 8);
    return { plate: soft(unite(head, grip), 0, 5), cuts: circle(5, 0, low - num(params, "long") + 8), room: [d * (kind === "leaf" ? 0.66 : 0.76), d * 0.36, 0, d * (kind === "heart" ? 0.12 : 0.06)] };
  }]])),
  inks: (face, params) => {
    const d = num(params, "size");
    const low = boundsOf(face.plate)!.minY + num(params, "long") + 1;
    if (!on(params, "ribs")) return [{ part: "Cabo", color: "c", high: 0.8, region: rr(9, num(params, "long") - 16, 4, 0, low - num(params, "long") / 2 - 1) }];
    const [, h, , y] = face.room;
    const rays = [-52, -35, -17.5, 0, 17.5, 35, 52].flatMap((a) => turned([rect(-0.6, 0, 0.6, d * 1.1)], a, 0, low - 3));
    const head = intersect(offset(face.plate, -3), [rect(-d, low + 4, d, d)]);
    return [
      { part: "Varetas", color: "c", high: 0.6, region: subtract(intersect(rays, head), [rect(-d, y - h / 2 - 2.5, d, y + h / 2 + 2.5)]) },
      { part: "Cabo", color: "c", high: 0.8, region: rr(9, num(params, "long") - 16, 4, 0, low - num(params, "long") / 2 - 1) },
    ];
  },
  notes: ["Fino de propósito: 1,4 mm dobra um pouco e faz mais vento que um grosso.", "Uma fita no furo do cabo deixa pendurar no pulso.", NO_SUPPORT],
});
export { MARKS };
