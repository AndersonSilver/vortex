/** Quintal e varanda: plaquinha de planta e bebedouro de beija-flor. */
import { fitted, rr, soft } from "./bits";
import { filled, RAINY, slate, text } from "./daily-bits";
import { designRegion, iconOutline } from "./design";
import { boundsOf, intersect, normalize, offset, rect, shape, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { steady } from "./hand";
import { choice, circle, clean, EMPTY, field, mirror, moods, NO_SUPPORT, num, on, paint, patternGroup, PATTERN_DEFAULTS, type Built, type BuiltObject, type Slab, type StudioModel } from "./model-kit";
import { printOn } from "./models-class";
import { art, color, cutWarning, pair, turnedPart } from "./models-school";
import { stitch } from "./mug";
import { plateOutline } from "./plates";
import { BASE, noBorder, write } from "./school-bits";
import { renameBeside } from "./snug";

// ---- Plaquinha de planta ----

const LABELS = { leaf: "Folha", rounded: "Retangular", arch: "Arco", cloud: "Nuvem", house: "Casinha", ticket: "Ticket" } as const;
/** Contorno e o lugar livre: largura, altura e centro. */
function labelShape(kind: string, w: number, h: number): { plate: Poly[]; room: [number, number, number] } {
  if (kind === "leaf") {
    // Folha deitada, larga, com a ponta para a direita e o cabinho para a esquerda.
    const arc = (up: 1 | -1) => Array.from({ length: 61 }, (_, i): Point => { const t = (1 - Math.cos((i / 60) * Math.PI)) / 2; return [-w / 2 + t * w, up * Math.sin(Math.PI * t ** 0.9) ** 0.72 * h * 0.54 + (t - 0.5) ** 2 * 5]; });
    return { plate: soft([normalize([...arc(-1), ...arc(1).reverse()])], 1.2, 1), room: [w * 0.66, h * 0.8, -w * 0.02] };
  }
  const tight = kind === "cloud" ? [0.62, 0.7] : kind === "house" ? [0.78, 0.66] : kind === "arch" ? [0.84, 0.8] : [0.86, 0.84];
  return { plate: plateOutline(kind, w, h), room: [w * tight[0], h * tight[1], 0] };
}
const LIGHTS = { sun: "Sol pleno", half: "Meia-sombra", shade: "Sombra", none: "Não mostrar" } as const;
function care(light: string, water: number, side: number, x: number, y: number): Poly[] {
  const one = (key: string, k = 1) => (cx: number, cy: number) => fitted(iconOutline(key), side * k, side * k, cx, cy);
  const signs = [
    ...(light === "sun" ? [one("sun")] : light === "shade" ? [one("cloud")] : light === "half" ? [(cx: number, cy: number) => { const sun = one("sun")(cx, cy); const cover = [rect(cx, cy - side, cx + side, cy + side)]; return unite(subtract(sun, cover), intersect(subtract(sun, offset(sun, -0.9)), cover)); }] : []),
    ...Array.from({ length: water }, () => one("drop", 0.9)),
  ];
  const pitch = side * 1.3;
  return signs.flatMap((draw, i) => draw(x + (i - (signs.length - 1) / 2) * pitch, y));
}
const plantText = (value: string, icon: string) => pair(value, icon, 0, 74, 14, 14);
const PLANTS: [string, string][] = [["Folha", "leaf"], ["Flor", "flower"], ["Tulipa", "tulip"], ["Margarida", "daisy"], ["Cenoura", "carrot"], ["Morango", "strawberry"], ["Sol", "sun"], ["Coração", "heart"], ["Só o nome", ""]];

export const plantStake: StudioModel = {
  ...BASE,
  label: "Plaquinha de planta com nome e data",
  summary: "Estaca para vaso e canteiro: nome da planta, dia da semeadura, quanto sol e quanta água ela pede.",
  elevation: 0.12,
  azimuth: -0.3,
  canvas: 130,
  maxNames: 30,
  presets: { size: 80, keep: () => false, own: PLANTS.map(([label, icon]) => ({ key: label, label, objects: ({ text: value }) => plantText(value, icon) })) },
  defaults: {
    body: "leaf", line: "Semeado em 10/03", light: "half", water: 2, trim: true, width: 104, height: 54, stake: 84, depth: 3, ...PATTERN_DEFAULTS,
    colorA: "#4F8A4C", colorB: "#FFFFFF", colorC: "#FFE08A", colorP: "#6BA368",
  },
  groups: [
    {
      label: "Plaquinha",
      open: true,
      fields: [
        choice("body", "Formato", art(LABELS, (kind) => unite(labelShape(kind, 46, 24).plate, [rect(-1.6, -24, 1.6, -8)]))),
        { kind: "text", key: "line", label: "Linha de baixo", hint: "Data da semeadura, da poda ou o nome científico. Vazio não sai.", placeholder: "Semeado em 10/03", most: 28 },
        choice("light", "Luz", LIGHTS),
        field("water", "Água", [0, 3, 1], "Uma gota é pouca; três, todo dia. 0 não mostra."),
        { kind: "toggle", key: "trim", label: "Filete em volta" },
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorP"], { Folha: ["#4F8A4C", "#FFFFFF", "#FFE08A", "#6BA368"], Terracota: ["#B8613C", "#FFF6EC", "#FFE3C2", "#CB7D5B"], Creme: ["#FFF8EC", "#3F6B3C", "#B8613C", "#EFE5D0"], Lavanda: ["#8E7CC3", "#FFFFFF", "#FFF0B8", "#A596D2"], Ardósia: ["#3A4048", "#FFFFFF", "#9ADBCB", "#50575F"] }), color("colorA", "Estaca"), color("colorB", "Nome"), color("colorC", "Linha, sinais e filete")] },
    { label: "Medidas", fields: [field("width", "Largura", [70, 150, 1]), field("height", "Altura", [36, 90, 1]), field("stake", "Comprimento da estaca", [40, 110, 1]), field("depth", "Espessura", [2, 4, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, value) => ({ format: { kind: "bar", size: 80 }, objects: plantText(value, ""), border: noBorder }),
  rename: renameBeside(55.8, 14),
  printNotes: [RAINY, "Cole a lista da horta e baixe todas de uma vez: alface, rúcula, cebolinha, manjericão.", "Em terra dura, abra o furo antes com um palito de churrasco.", NO_SUPPORT],
  build(design0, params): Built {
    const [W, H, T] = [num(params, "width"), num(params, "height"), num(params, "depth")];
    const { plate, room: [rw, rh, rx] } = labelShape(String(params.body), W, H);
    const low = boundsOf(plate)!.minY;
    const end = low - num(params, "stake");
    const stake = [normalize([[-6, low + H * 0.4], [6, low + H * 0.4], [6, end + 22], [0.7, end], [-0.7, end], [-6, end + 22]])];
    const outline = soft(unite(plate, stake), 0, 3);
    const line = text(params, "line");
    const water = num(params, "water");
    const signs = params.light === "none" && !water ? 0 : 1;
    const drop = params.body === "house" ? -H * 0.1 : params.body === "cloud" ? -H * 0.07 : params.body === "arch" ? -H * 0.04 : 0;
    const floor = drop - rh / 2;
    const signSize = signs ? rh * 0.24 : 0;
    const lineSize = line ? rh * 0.13 : 0;
    const icons = signs ? care(String(params.light), water, signSize, rx, floor + signSize / 2 + rh * 0.02) : [];
    const words = line ? write(line, rw * 0.84, lineSize, rx, floor + (signs ? signSize + rh * 0.07 : rh * 0.06) + lineSize / 2) : [];
    const used = (signs ? signSize + rh * 0.07 : 0) + (line ? lineSize + rh * 0.07 : 0);
    // Numa folha o canto de cima do nome é o primeiro a encostar na borda: encolhe até caber com folga.
    const inner = offset(plate, on(params, "trim") ? -3.6 : -2);
    const placed = (scale: number) => filled(design0, rw, (rh - used) * 0.74, rx, floor + used + ((rh - used) / 2) * (0.6 + 0.4 * scale), 1.5, scale);
    const design = placed(steady(design0) ?? [1, 0.94, 0.88, 0.82, 0.76, 0.7].find((scale) => !subtract(designRegion(placed(scale)), inner).length) ?? 0.66);
    const drawn = designRegion(design);
    const kept = intersect(drawn, offset(plate, -1.6));
    const rim = on(params, "trim") ? subtract(subtract(offset(plate, -1.6), offset(plate, -2.6)), offset([...kept, ...words, ...icons], 0.8)) : [];
    const print = printOn(offset(plate, on(params, "trim") ? -2.2 : -0.4), params, kept, [...words, ...icons]);
    const rib = [normalize([[-1, low + 1], [1, low + 1], [1, end + 18], [0, end + 12], [-1, end + 18]])];
    const slabs = clean([
      ...slate("Estaca", "a", outline, T),
      { part: "Estaca", color: "a", region: rib, z0: T, z1: T + 1.2 },
      { part: "Sinais", color: "c", region: [...icons, ...words, ...rim], z0: T, z1: T + 0.6 },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      ...paint("Nome", kept, T, T + 1, design),
    ] as Slab[]);
    const box = boundsOf(outline)!;
    return {
      objects: [{ name: "Plaquinha", slabs }],
      warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(box.maxY - box.minY > 177 ? ["Passa da mesa de 180 mm. Encurte a estaca."] : [])],
      ground: box.minY,
      size: { width: box.maxX - box.minX, height: box.maxY - box.minY, depth: T + 1.2 },
      flat: slabs,
    };
  },
};

// ---- Bebedouro de beija-flor ----

const BLOOMS = { flower: "Flor", daisy: "Margarida", hibiscus: "Hibisco" } as const;
/** Flor de `d` mm de diâmetro: pétalas, e o miolo fica por conta de quem chama. */
function bloom(kind: string, d: number, x: number, y: number, turn: number): Poly[] {
  const count = kind === "daisy" ? 9 : kind === "flower" ? 6 : 5;
  const petal = kind === "daisy" ? rr(d * 0.17, d * 0.38, d * 0.08, 0, d * 0.3) : kind === "flower" ? circle(d * 0.34, 0, d * 0.31) : transform(shape("heart"), d * 0.42, 180, 0, d * 0.29).map((poly) => normalize(poly.outer.map(([px, py]): Point => [px, d * 0.58 - py]), []));
  return union([...Array.from({ length: count }, (_, i) => transform(petal, 1, turn + (i * 360) / count, 0, 0)).flat(), ...circle(d * 0.34)]).map((poly) => normalize(poly.outer.map(([px, py]): Point => [px + x, py + y]), poly.holes.map((ring) => ring.map(([px, py]): Point => [px + x, py + y]))));
}
/** Cordão esticado entre dois pontos (x, y de mesa, altura). */
function cord(from: [number, number, number], to: [number, number, number], r: number, hex: string): Slab {
  const ring = (t: number) => Array.from({ length: 10 }, (_, i): [number, number, number] => { const a = (i / 10) * Math.PI * 2; return [from[0] + (to[0] - from[0]) * t + Math.cos(a) * r, from[1] + (to[1] - from[1]) * t + Math.sin(a) * r, from[2] + (to[2] - from[2]) * t]; });
  return turnedPart("Cordão", hex as "a", stitch([0, 0.5, 1].map(ring), false));
}
const yardText = (value: string, icon: string) => pair(value, icon, 0, 74, 11, 11);

export const hummingbirdFeeder: StudioModel = {
  ...BASE,
  label: "Bebedouro de beija-flor com nome",
  summary: "Prato fundo com tampa florida e poleiro em volta. Pendura por três cordões e abre inteiro para lavar.",
  elevation: 0.62,
  azimuth: -0.3,
  canvas: 140,
  maxNames: 2,
  presets: { size: 78, keep: () => false, own: ([["Só o nome", ""], ["Coração", "heart"], ["Casa", "house"], ["Folha", "leaf"], ["Sol", "sun"]] as const).map(([label, icon]) => ({ key: label, label, objects: ({ text: value }) => yardText(value, icon) })) },
  defaults: {
    body: "hibiscus", ports: 6, perch: true, dish: 124, tall: 24, port: 4, loose: 0.4, ghost: true, apart: false, ...PATTERN_DEFAULTS,
    colorA: "#D6303C", colorB: "#FFFFFF", colorC: "#FFC93C", colorD: "#F58A5E", colorP: "#E04C57",
  },
  groups: [
    {
      label: "Bebedouro",
      open: true,
      fields: [
        choice("body", "Flor em volta do furo", art(BLOOMS, (kind) => subtract(bloom(kind, 42, 0, 0, 0), circle(8)))),
        field("ports", "Quantas flores", [3, 8, 1]),
        { kind: "toggle", key: "perch", label: "Poleiro em volta" },
        { kind: "toggle", key: "ghost", label: "Mostrar os cordões", hint: "Só na tela." },
        { kind: "toggle", key: "apart", label: "Mostrar aberto", hint: "Só na tela." },
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorD", "colorP"], { Vermelho: ["#D6303C", "#FFFFFF", "#FFC93C", "#F58A5E", "#E04C57"], Coral: ["#FF7F66", "#FFFFFF", "#FFE08A", "#D6303C", "#FF9A85"], Rosa: ["#E5557F", "#FFFFFF", "#FFE08A", "#FBC3D3", "#EC7697"], Laranja: ["#F2762E", "#FFFFFF", "#FFE08A", "#D6303C", "#F5914F"] }, "Vermelho chama o beija-flor: assim a água não precisa de corante."), color("colorA", "Prato e tampa"), color("colorD", "Pétalas"), color("colorC", "Miolo das flores"), color("colorB", "Nome")] },
    { label: "Medidas", fields: [field("dish", "Diâmetro do prato", [90, 134, 1]), field("tall", "Altura do prato", [18, 40, 1]), field("port", "Diâmetro do furo", [3, 6, 0.5], "4 mm deixa o bico entrar e segura a abelha maior."), field("loose", "Folga da tampa", [0.2, 0.8, 0.05])] },
    patternGroup(),
  ],
  defaultDesign: (_, value) => ({ format: { kind: "bar", size: 78 }, objects: yardText(value, ""), border: noBorder }),
  rename: renameBeside(59.7, 11),
  printNotes: [RAINY, "PETG, quatro paredes e quatro camadas de fundo, para não vazar. Teste com água antes de pendurar.", "Água com açúcar comum, sem corante e sem mel. Troque a cada dois dias, ou todo dia no calor, e lave com escova: resto fermentado adoece a ave.", "Três cordões de 2 mm: o nó fica embaixo do prato, o cordão passa pela tampa e a mantém no lugar.", "Passe um pouco de vaselina no cordão: a formiga não desce.", NO_SUPPORT],
  build(design0, params): Built {
    const R = num(params, "dish") / 2;
    const [H, loose, wall] = [num(params, "tall"), num(params, "loose"), 2];
    const perch = on(params, "perch");
    const ear = R + loose + 2 + 3.4;
    const angles = [90, 210, 330].map((deg) => (deg * Math.PI) / 180);
    const ears = angles.map((a): Point => [Math.cos(a) * ear, Math.sin(a) * ear]);
    const ring = (out: number, into: number) => subtract(circle(out * 2), circle(into * 2));
    const spoke = (out: number, wide: number) => angles.map((a) => normalize(([[R - 2, -wide / 2], [out, -wide / 2], [out, wide / 2], [R - 2, wide / 2]] as Point[]).map(([x, y]): Point => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)])));
    const holes = ears.flatMap(([x, y]) => circle(3, x, y));
    const rail = Math.min(87, R + 24);
    const frame = subtract(unite(unite([...spoke(perch ? rail - 2 : ear, 6)], ears.flatMap(([x, y]) => circle(10, x, y))), perch ? ring(rail, rail - 4.6) : []), holes);
    const foot = unite(circle(R * 2), frame);
    const dish = clean([
      { part: "Prato", color: "a", region: offset(foot, -0.3), z0: 0, z1: 0.4 },
      { part: "Prato", color: "a", region: foot, z0: 0.4, z1: 2 },
      { part: "Prato", color: "a", region: unite(ring(R, R - wall), subtract(frame, circle(R * 2 - 1))), z0: 2, z1: 4 },
      { part: "Prato", color: "a", region: ring(R, R - wall), z0: 4, z1: H - 0.6 },
      { part: "Prato", color: "a", region: ring(R - 0.3, R - wall + 0.3), z0: H - 0.6, z1: H },
    ] as Slab[]);
    // ---- Tampa: impressa com as flores na mesa ----
    const out = R + loose + 1.8;
    const cap = subtract(soft(unite(circle(out * 2), ears.flatMap(([x, y]) => circle(10, x, y))), 0, 2), holes);
    const count = num(params, "ports");
    const pr = R * 0.7;
    const d = Math.min(R * 0.5, ((pr * Math.PI * 2) / count) * 0.94);
    const centers = Array.from({ length: count }, (_, i): Point => { const a = ((i + 0.5) / count) * Math.PI * 2 + Math.PI / 2; return [Math.cos(a) * pr, Math.sin(a) * pr]; });
    const petals = union(centers.flatMap(([x, y], i) => bloom(String(params.body), d, x, y, ((i + 0.5) / count) * 360)));
    const hearts = centers.flatMap(([x, y]) => circle(d * 0.34, x, y));
    const bores = centers.flatMap(([x, y]) => circle(num(params, "port"), x, y));
    const design = filled(design0, (pr - d / 2) * 2 - 2, (pr - d / 2) * 0.9, 0, 0, 1.3);
    const drawn = designRegion(design);
    const kept = intersect(drawn, subtract(circle(R * 2 - 3), offset(petals, 0.8)));
    const rim = subtract(subtract(ring(R - 0.6, R - 1.8), offset(petals, 0.8)), offset(holes, 1));
    const print = printOn(circle(R * 2 - 4), params, kept, petals);
    const ink: Slab[] = [
      { part: "Pétalas", color: "d", region: subtract(petals, hearts), z0: 0, z1: 0.6 },
      { part: "Miolo", color: "c", region: [...subtract(hearts, bores), ...rim], z0: 0, z1: 0.6 },
      { part: "Estampa", color: "p", region: print, z0: 0, z1: 0.6 },
      ...paint("Nome", kept, 0, 0.6, design),
    ];
    const lid = clean([
      ...ink.map((slab): Slab => ({ ...slab, region: mirror(slab.region) })),
      { part: "Tampa", color: "a", region: mirror(subtract(offset(cap, -0.2), [...ink.flatMap((slab) => slab.region), ...bores])), z0: 0, z1: 0.6 },
      { part: "Tampa", color: "a", region: mirror(subtract(cap, bores)), z0: 0.6, z1: 2.4 },
      // Gola em volta de cada furo, para dentro: a chuva não escorre para a água.
      { part: "Tampa", color: "a", region: mirror([...subtract(unite(ring(out, R + loose), subtract(cap, circle(out * 2 - 1))), holes), ...subtract(centers.flatMap(([x, y]) => circle(num(params, "port") + 3.2, x, y)), bores)]), z0: 2.4, z1: 5 },
      { part: "Tampa", color: "a", region: mirror(ring(out, R + loose)), z0: 5, z1: 9 },
    ] as Slab[]);
    const open = on(params, "apart");
    const knot: [number, number, number] = [0, 0, H + 150];
    const ropes: BuiltObject = { name: "Cordões", lay: { y: 0, z: 0 }, slabs: ears.flatMap(([x, y]) => [cord([x, y, -3], [x, y, H + 3], 1, "#E9E4D8"), cord([x, y, H + 3], knot, 1, "#E9E4D8")]) };
    const wide = (perch ? rail : ear + 5) * 2;
    return {
      objects: [
        { name: "Tampa", slabs: lid, lid: { y: open ? H + 46 : H + 2.4 }, tray: "tampa" },
        { name: "Prato", slabs: dish, lay: { y: 0, z: 0 }, tray: "prato" },
      ],
      ghosts: on(params, "ghost") && !open ? [ropes] : [],
      warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(wide > 177 ? ["Passa da mesa de 180 mm. Diminua o prato ou tire o poleiro."] : [])],
      ground: 0,
      size: { width: wide, height: H + 2.4, depth: wide },
      largest: { width: wide, height: wide },
      flat: [{ part: "Tampa", color: "a", region: subtract(cap, bores), z0: 0, z1: 1 }, ...ink.map((slab): Slab => ({ ...slab, z0: 1, z1: 1.6 }))],
    };
  },
};
