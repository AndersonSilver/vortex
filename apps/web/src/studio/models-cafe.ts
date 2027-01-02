/** O canto do café e da mesa: porta-filtro, porta-cápsulas e marcadores de taça. */
import { moved, rr, soft } from "./bits";
import { crisp, filled, slate, text } from "./daily-bits";
import { designRegion, type DesignPreset } from "./design";
import { boundsOf, intersect, normalize, offset, rect, strokeLines, subtract, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, EMPTY, field, moods, NO_SUPPORT, num, on, paint, patternGroup, PATTERN_DEFAULTS, railBase, type Built, type BuiltObject, type Slab, type StudioModel } from "./model-kit";
import { named, printOn } from "./models-class";
import { art, color, cutWarning, pair, standing, turnedPart } from "./models-school";
import { stitch } from "./mug";
import { plateOutline, screwHoles } from "./plates";
import { BASE, LAY, noBorder, seated, UPPER, write } from "./school-bits";
import { renameBeside } from "./snug";

const COFFEES = { Café: ["#6B4630", "#FFF6E9", "#F2D9B8", "#855C42"], Creme: ["#F4EBDD", "#5A3A26", "#C98D5E", "#E6D5BD"], Menta: ["#9ADBCB", "#17544A", "#FFFFFF", "#BDE8DD"], Uva: ["#6B3FD1", "#FFFFFF", "#FFC94D", "#8A66E0"], Cereja: ["#B9303F", "#FFF6E9", "#FFF6E9", "#CC5561"], Carbono: ["#2E313C", "#F2D9B8", "#C98D5E", "#434756"] };
const coffeeMoods = moods(["colorA", "colorB", "colorC", "colorP"], COFFEES);
const coffeePresets = (draw: (value: string, icon: string) => ReturnType<typeof pair>): DesignPreset[] => ([["Xícara", "coffee"], ["Coração", "heart"], ["Folha", "leaf"], ["Casa", "house"], ["Estrela", "star"], ["Só o nome", ""]] as const).map(([label, icon]) => ({ key: label, label, objects: ({ text: value }) => draw(value, icon) }));

// ---- Porta-filtro ----

const filterText = (value: string, icon: string) => pair(value, icon, 0, 92, 20, 20);
/** O bolso do filtro: largo em cima, estreito embaixo, com os cantos de baixo redondos. */
const cone = (top: number, foot: number, high: number, r: number): Poly[] => {
  // Até 30 mm acima da boca, no mesmo ângulo: a boca é cortada reta depois.
  const wide = top + ((top - foot) * 30) / high;
  return intersect(offset([normalize([[-wide / 2 + r, high / 2 + 30], [-foot / 2 + r, -high / 2 + r], [foot / 2 - r, -high / 2 + r], [wide / 2 - r, high / 2 + 30]])], r), [rect(-200, -high, 200, high / 2)]);
};

export const filterHolder: StudioModel = {
  ...BASE,
  label: "Porta-filtro de café com nome",
  summary: "Xícara que guarda os filtros de papel, com vapor em cima e pires para ficar em pé. Ou na parede.",
  elevation: 0.14,
  azimuth: -0.36,
  canvas: 180,
  maxNames: 6,
  presets: { size: 100, keep: () => false, own: coffeePresets(filterText) },
  defaults: {
    body: "mug", line: "HORA DO CAFÉ", steam: true, mount: "saucer", top: 142, foot: 62, tall: 108, deep: 26, loose: 0.15, ghost: true, ...PATTERN_DEFAULTS,
    colorA: "#6B4630", colorB: "#FFF6E9", colorC: "#F2D9B8", colorP: "#855C42",
  },
  groups: [
    {
      label: "Porta-filtro",
      open: true,
      fields: [
        choice("body", "Formato", { mug: ["Xícara", () => unite(cone(40, 24, 32, 4), subtract(rr(18, 20, 8, 20, 3), rr(9, 11, 4, 20, 3)))], plain: ["Sem alça", () => cone(46, 24, 36, 4)] }),
        { kind: "text", key: "line", label: "Frase pequena", hint: "Deixe vazio para não sair.", placeholder: "HORA DO CAFÉ", most: 24 },
        choice("mount", "Onde fica", { saucer: "Em pé, no pires", wall: "Na parede", none: "Só o bolso" }, { hint: "Na parede: dois parafusos de 4 mm, por dentro do bolso." }),
        { kind: "toggle", key: "steam", label: "Vapor em cima" },
        { kind: "toggle", key: "ghost", label: "Mostrar os filtros", hint: "Só na tela." },
      ],
    },
    { label: "Cores", open: true, fields: [coffeeMoods, color("colorA", "Xícara"), color("colorB", "Nome"), color("colorC", "Frase, vapor e pires")] },
    { label: "Medidas do filtro", open: true, fields: [field("top", "Largura em cima", [90, 176, 1], "Meça o seu filtro dobrado, do jeito que sai da caixa."), field("foot", "Largura embaixo", [30, 110, 1]), field("tall", "Altura", [70, 140, 1]), field("deep", "Espessura do bolso", [18, 50, 1], "26 mm guardam perto de 60 filtros."), field("loose", "Folga da frente", [0.05, 0.4, 0.05], "Frente frouxa? Diminua.")] },
    patternGroup(),
  ],
  defaultDesign: (_, value) => ({ format: { kind: "bar", size: 100 }, objects: filterText(value, ""), border: noBorder }),
  rename: renameBeside(66, 20),
  printNotes: ["Duas peças deitadas: o fundo e a frente, que encaixa por pressão nas laterais e embaixo.", "Os filtros entram por cima. O recorte no meio é para puxar um de cada vez.", "O filtro é de papel e fica seco: PLA serve. Longe do vapor da chaleira.", NO_SUPPORT],
  build(design0, params): Built {
    const wall = 2.2;
    const [tall, D, loose] = [num(params, "tall"), num(params, "deep"), num(params, "loose")];
    const [top, foot] = [num(params, "top") + 2, num(params, "foot") + 2];
    const H = tall + wall;
    const mug = cone(top + wall * 2, foot + wall * 2, H, 12);
    const inner = moved(cone(top, foot, tall + 10, 10), 0, 5 + wall / 2);
    const shell = subtract(mug, inner);
    const over = [rect(-200, H / 2 - 0.01, 200, 300)];
    const open = (polys: Poly[]) => subtract(polys, over);
    const key = open(subtract(offset(mug, -0.9), inner));
    const slot = subtract(offset(mug, -0.9 + loose), offset(inner, -loose));
    // ---- Vapor: nasce atrás, no fundo ----
    const wave = (x: number, high: number): Point[] => Array.from({ length: 25 }, (_, i) => [x + Math.sin((i / 24) * Math.PI * 2) * 4.4, H / 2 - 2 + (i / 24) * high]);
    const steam = on(params, "steam") ? strokeLines([wave(-18, 24), wave(0, 34), wave(18, 24)], 5.4) : [];
    const back = open(mug);
    const [lid, tongue, floor] = [3, 2.2, 1.6];
    const deep = D + floor;
    const screws: Point[] = [[-top * 0.24, H * 0.22], [top * 0.24, H * 0.22]];
    const holes = params.mount === "wall" ? { all: screws.flatMap(([x, y]) => circle(4.6, x, y)), head: screws.flatMap(([x, y]) => circle(8.6, x, y)) } : { all: [], head: [] };
    const body = clean([
      { part: "Fundo", color: "a", region: subtract(offset(back, -0.3), holes.all), z0: 0, z1: 0.4 },
      { part: "Fundo", color: "a", region: subtract(back, holes.all), z0: 0.4, z1: 0.8 },
      { part: "Fundo", color: "a", region: subtract(back, holes.head), z0: 0.8, z1: floor },
      { part: "Vapor", color: "c", region: subtract(steam, back), z0: 0, z1: 3 },
      { part: "Fundo", color: "a", region: shell, z0: floor, z1: deep },
      { part: "Fundo", color: "a", region: key, z0: deep, z1: deep + tongue - 0.4 },
      { part: "Fundo", color: "a", region: offset(key, -0.2), z0: deep + tongue - 0.4, z1: deep + tongue },
    ] as Slab[]);
    // ---- Frente ----
    const arm = params.body === "mug";
    const side = (y: number) => foot / 2 + wall + ((top - foot) / 2) * ((y + H / 2) / H);
    const ear = arm ? subtract(unite(rr(44, H * 0.56, 18, side(H * 0.06) - 1, H * 0.08), []), rr(44 - 17, H * 0.56 - 17, 11, side(H * 0.06) - 1, H * 0.08)) : [];
    const pull = circle(Math.min(38, top * 0.3), 0, H / 2);
    const face = subtract(mug, pull);
    const whole = unite(face, subtract(ear, offset(inner, 0.6)));
    const line = UPPER(text(params, "line"));
    const motto = line ? write(line, foot + (top - foot) * 0.24, 6.4, 0, -H * 0.3) : [];
    const design = filled(design0, foot + (top - foot) * (line ? 0.34 : 0.28) - 17, H * 0.27, 0, line ? -H * 0.03 : -H * 0.08, 1.5);
    const drawn = designRegion(design);
    const kept = intersect(drawn, offset(face, -3));
    const rim = subtract(subtract(offset(face, -2.4), offset(face, -3.6)), offset(kept, 0.8));
    const print = printOn(offset(face, -3), params, kept, motto);
    const front = clean([
      { part: "Frente", color: "a", region: subtract(offset(whole, -0.2), slot), z0: 0, z1: 0.4 },
      { part: "Frente", color: "a", region: subtract(whole, slot), z0: 0.4, z1: tongue + 0.2 },
      { part: "Frente", color: "a", region: whole, z0: tongue + 0.2, z1: lid + 0.4 },
      { part: "Frente", color: "a", region: offset(whole, -0.4), z0: lid + 0.4, z1: lid + 0.8 },
      { part: "Frase", color: "c", region: [...motto, ...rim], z0: lid + 0.8, z1: lid + 1.4 },
      { part: "Estampa", color: "p", region: print, z0: lid + 0.8, z1: lid + 0.8 + num(params, "patternHeight") },
      ...paint("Nome", kept, lid + 0.8, lid + 2, design),
    ] as Slab[]);
    const total = deep + lid + 0.8;
    // ---- Pires ----
    const dish = params.mount === "saucer";
    const [pw, pd] = [Math.min(176, foot + 62), total + 30];
    const saucer = rr(pw, pd, Math.min(pd / 2 - 1, 26));
    const socket = intersect(offset(rr(foot + wall * 2 - 8, total, 1), 0.4), saucer);
    const high = 7;
    const sole: BuiltObject = {
      name: "Pires",
      lay: { y: -H / 2 - high + 4.6, z: total / 2 },
      tray: "pires",
      slabs: clean([
        { part: "Pires", color: "c", region: offset(saucer, -4), z0: 0, z1: 0.6 },
        ...Array.from({ length: 6 }, (_, i): Slab => ({ part: "Pires", color: "c", region: offset(saucer, -3.4 + i * 0.6), z0: 0.6 + i * 0.3, z1: 0.9 + i * 0.3 })),
        { part: "Pires", color: "c", region: subtract(saucer, offset(subtract(saucer, offset(saucer, -7)), -2.2)), z0: 2.4, z1: 2.8 },
        { part: "Pires", color: "c", region: unite(subtract(saucer, offset(saucer, -2.2)), subtract(offset(socket, 4), socket)), z0: 2.8, z1: high - 2.4 },
        { part: "Pires", color: "c", region: subtract(offset(socket, 4), socket), z0: high - 2.4, z1: high },
      ] as Slab[]),
    };
    const box = boundsOf(whole)!;
    const highest = (boundsOf(steam)?.maxY ?? H / 2) + H / 2;
    const paper: BuiltObject = { name: "Filtros", shiftZ: floor, slabs: clean([{ part: "Filtros", color: "#F3EEE4", region: moved(cone(top - 3, foot - 4, tall - 2, 8), 0, 9), z0: 1, z1: D * 0.7 }] as Slab[]) };
    return {
      objects: [{ name: "Frente", slabs: front, shiftZ: deep, tray: "frente" }, { name: "Fundo", slabs: body, tray: "fundo" }, ...(dish ? [sole] : [])],
      ghosts: on(params, "ghost") ? [paper] : [],
      warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(box.maxX - box.minX > 177 ? ["Passa da mesa de 180 mm. Tire a alça ou use a de 256 mm."] : []), ...(num(params, "foot") > num(params, "top") - 10 ? ["O filtro costuma ser mais largo em cima. Confira as duas larguras."] : [])],
      ground: dish ? -H / 2 - high + 4.6 : -H / 2,
      size: { width: box.maxX - box.minX, height: highest + (dish ? 3 : 0), depth: dish ? pd : total + 1.2 },
      largest: { width: box.maxX - box.minX, height: highest },
      flat: front,
    };
  },
};

// ---- Porta-cápsulas ----

const RIMS: Record<string, [name: string, rim: number, tall: number, mouth: number]> = { small: ["Aba de 37 mm", 37, 30, 30], large: ["Aba de 54 mm", 54, 36, 44], own: ["Outra medida", 0, 30, 0] };
const capsuleText = (value: string, icon: string) => pair(value, icon, 0, 110, 15, 17);

export const capsuleHolder: StudioModel = {
  ...BASE,
  label: "Porta-cápsulas de café com nome",
  summary: "As cápsulas descem no trilho: tira uma embaixo, a próxima desce. Na bancada ou na parede.",
  elevation: 0.16,
  azimuth: -0.4,
  canvas: 180,
  maxNames: 4,
  presets: { size: 116, keep: () => false, own: coffeePresets(capsuleText) },
  defaults: {
    rims: "small", rim: 40, cols: 4, rows: 3, line: "", mount: "stand", dots: true, ghost: true, loose: 0.8, ...PATTERN_DEFAULTS,
    colorA: "#F4EBDD", colorB: "#5A3A26", colorC: "#C98D5E", colorP: "#E6D5BD",
  },
  groups: [
    {
      label: "Porta-cápsulas",
      open: true,
      fields: [
        choice("rims", "Tamanho da cápsula", Object.fromEntries(Object.entries(RIMS).map(([key, [name]]) => [key, name])), { hint: "Meça a aba, a parte mais larga, com uma régua." }),
        field("rim", "Diâmetro da aba", [28, 62, 0.5], "", { when: (params) => params.rims === "own" }),
        field("cols", "Colunas", [2, 5, 1]),
        field("rows", "Cápsulas por coluna", [2, 5, 1]),
        { kind: "text", key: "line", label: "Frase embaixo do nome", hint: "Deixe vazio para não sair.", placeholder: "PRIMEIRO, CAFÉ", most: 28 },
        choice("mount", "Onde fica", { stand: "Na bancada, com pé", wall: "Na parede" }, { hint: "Na parede: quatro parafusos de 3,5 mm de cabeça baixa." }),
        { kind: "toggle", key: "dots", label: "Janelas no fundo", hint: "Gasta menos filamento e deixa ver a cor da cápsula." },
        { kind: "toggle", key: "ghost", label: "Mostrar as cápsulas", hint: "Só na tela." },
      ],
    },
    { label: "Cores", open: true, fields: [coffeeMoods, color("colorA", "Porta-cápsulas"), color("colorB", "Nome"), color("colorC", "Filete e frase")] },
    { label: "Ajuste", fields: [field("loose", "Folga no trilho", [0.4, 1.6, 0.1], "Cápsula presa? Aumente.")] },
    patternGroup(),
  ],
  defaultDesign: (_, value) => ({ format: { kind: "bar", size: 116 }, objects: capsuleText(value, "coffee"), border: noBorder }),
  rename: renameBeside(87, 15),
  printNotes: ["As cápsulas entram por cima, com a tampa de alumínio encostada no fundo.", "Para tirar, puxe a de baixo para a frente e para cima.", "Conferimos as medidas de 37 e 54 mm em sites de café, não com a cápsula na mão: imprima 2 × 2 para provar antes do tamanho final.", NO_SUPPORT],
  build(design0, params): Built {
    const [, preset, tall] = RIMS[String(params.rims)] ?? RIMS.small;
    const rim = preset || num(params, "rim");
    const [cols, rows] = [num(params, "cols"), num(params, "rows")];
    const lane = rim + num(params, "loose");
    const pitch = lane + 2.4;
    const W = cols * pitch + 2.4;
    const line = UPPER(text(params, "line"));
    const title = line ? 36 : 29;
    const floor = 1.6;
    const gap = 2.4;
    const grip = 2.6;
    const deck = floor + gap + grip;
    const stack = rows * rim + 3;
    const H = title + stack;
    const y0 = -H / 2;
    const xs = Array.from({ length: cols }, (_, i) => (i - (cols - 1) / 2) * pitch);
    const base = y0 + title;
    const tab = params.mount === "wall" ? 12 : 0;
    const main = rr(W, H + (params.mount === "stand" ? 5 : 0), 5, 0, params.mount === "stand" ? -2.5 : 0);
    const plate = tab ? unite(main, rr(W, 30, 5, 0, H / 2 + tab - 15)) : main;
    const body = subtract(main, [rect(-W, H / 2 - 0.01, W, H)]);
    const tracks = (inset: number) => xs.flatMap((x) => unite(circle(lane - inset * 2, x, base + lane / 2), [rect(x - lane / 2 + inset, base + lane / 2, x + lane / 2 - inset, H)]));
    // Embaixo o trilho abre, para a última cápsula sair para a frente por cima de uma beirada.
    const exit = xs.flatMap((x) => circle(lane + 0.6, x, base + lane / 2 + 5.4));
    const windows = on(params, "dots") ? xs.flatMap((x) => Array.from({ length: rows }, (_, r) => circle(rim * 0.62, x, base + lane / 2 + r * rim)).flat()) : [];
    const spots: Point[] = tab ? [[-W / 2 + 8, y0 + title / 2], [W / 2 - 8, y0 + title / 2]] : [];
    const top: Point[] = tab ? [[-W / 2 + pitch + 1.2, H / 2 + tab - 6], [W / 2 - pitch - 1.2, H / 2 + tab - 6]] : [];
    const small = top.flatMap(([x, y]) => circle(4, x, y));
    const drill = screwHoles(spots, deck);
    const gone = (z: number) => drill.filter(({ from, to }) => z > from && z < to).flatMap((cut) => cut.region);
    const plateLow = subtract(plate, [...windows, ...small, ...spots.flatMap(([x, y]) => circle(4.6, x, y))]);
    const design = filled(design0, W - (tab ? 34 : 16), line ? title - 17 : title - 11, 0, base - (line ? (title - 8) / 2 : title / 2) - 0.6, 1.2);
    const drawn = designRegion(design);
    const label = [rect(-W / 2, y0, W / 2, base - 0.6)];
    const kept = intersect(drawn, offset(label, -2));
    const motto = line ? write(line, W - 40, 5.4, 0, y0 + 7) : [];
    const edge = rr(W - 5, title - 6, 3, 0, y0 + title / 2 - 0.6);
    const trim = subtract(subtract(edge, offset(edge, -1)), [...offset(kept, 0.8), ...spots.flatMap(([x, y]) => circle(11, x, y))]);
    const print = printOn(offset(edge, -0.4), params, kept, [...motto, ...spots.flatMap(([x, y]) => circle(11, x, y))]);
    const steps = 6;
    const slabs = clean([
      { part: "Corpo", color: "a", region: offset(plateLow, -0.3), z0: 0, z1: 0.4 },
      { part: "Corpo", color: "a", region: plateLow, z0: 0.4, z1: floor },
      { part: "Corpo", color: "a", region: subtract(subtract(body, tracks(0)), gone(floor + 0.2)), z0: floor, z1: floor + gap },
      ...Array.from({ length: steps }, (_, i): Slab => { const z = floor + gap + (grip * i) / steps; return { part: "Corpo", color: "a", region: subtract(subtract(body, unite(tracks((grip * (i + 1)) / steps), exit)), gone(z + 0.1)), z0: z, z1: z + grip / steps }; }),
      { part: "Filete", color: "c", region: [...trim, ...motto], z0: deck, z1: deck + 0.6 },
      { part: "Estampa", color: "p", region: print, z0: deck, z1: deck + num(params, "patternHeight") },
      ...paint("Nome", kept, deck, deck + 1, design),
    ] as Slab[]);
    const tones = ["#B23A48", "#2E5EAA", "#3B7A57", "#D9A441", "#5B3A8C", "#8C8F98"];
    const rest = -(y0 - 5);
    const wide = Math.min(W - 18, 112);
    const foot = params.mount === "stand" ? railBase(wide, deck, y0 - 5, "a", Math.max(68, tall * 2 + 8)) : null;
    const notch = foot ? [rect(-W, y0 - 6, -wide / 2, y0), rect(wide / 2, y0 - 6, W, y0)] : [];
    return {
      objects: [{ name: "Porta-cápsulas", slabs: clean(slabs.map((slab) => ({ ...slab, region: subtract(slab.region, notch) }))), tray: "corpo" }, ...(foot ? [{ ...foot, slabs: clean(foot.slabs), tray: "pé" }] : [])],
      ghosts: on(params, "ghost") ? xs.flatMap((x, c) => Array.from({ length: rows - (c % 3 === 1 ? 1 : 0) }, (_, r) => capsuleGhost(x, base + lane / 2 + r * rim, rim, tall, floor, tones[(c + r * cols) % tones.length], c * 10 + r))) : [],
      warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(W > 177 || H + tab > 177 ? ["Passa da mesa de 180 mm. Diminua as colunas ou as fileiras, ou use a de 256 mm."] : [])],
      ground: foot ? -rest - 5 : y0,
      size: { width: W, height: H + tab + (foot ? 10 : 0), depth: foot ? Math.max(68, tall * 2 + 8) : deck + 1 },
      largest: { width: W, height: H + tab },
      flat: slabs,
    };
  },
};
function capsuleGhost(x: number, y: number, rim: number, tall: number, z: number, hex: string, i: number): BuiltObject {
  const sides = 40;
  const ring = ([h, r]: [number, number]) => Array.from({ length: sides }, (_, k): [number, number, number] => { const a = (k / sides) * Math.PI * 2; return [Math.cos(a) * r, y + Math.sin(a) * r, h]; });
  const shell = stitch(crisp(([[z + 0.2, 0.5], [z + 0.21, rim / 2 - 0.3], [z + 1.3, rim / 2 - 0.3], [z + 1.4, rim * 0.4], [z + tall * 0.8, rim * 0.33], [z + tall, rim * 0.22], [z + tall + 0.1, 0.5]] as [number, number][])).map(ring), false);
  return { name: `Cápsula ${i}`, shiftX: x, slabs: [turnedPart("Cápsula", hex as "a", shell)] };
}

// ---- Marcadores de taça ----

const CHARMS = { tag: "Plaquinha", leaf: "Folha", cloud: "Nuvem", ticket: "Ingresso", oval: "Oval" } as const;
const charmPlate = (kind: string, w: number, h: number): Poly[] => {
  if (kind === "leaf") { const arc = (up: number) => Array.from({ length: 17 }, (_, i): Point => { const t = i / 16; return [-w / 2 + t * w, up * Math.sin(Math.PI * t ** 0.85) * h * 0.56]; }); return soft([normalize([...arc(-1), ...arc(1).reverse()])], 0.8, 0.5); }
  return plateOutline(kind === "tag" ? "rounded" : kind, w, kind === "cloud" ? h * 1.3 : h);
};
const charmText = (value: string, icon: string) => pair(value, icon, 0, 38, 9, 9);

export const glassCharms: StudioModel = {
  ...BASE,
  label: "Marcadores de taça com nome",
  summary: "Anel aberto que abraça a haste da taça. Um para cada pessoa: cole a lista e baixe todos de uma vez.",
  elevation: 0.62,
  azimuth: -0.34,
  canvas: 70,
  maxNames: 40,
  presets: { size: 42, keep: () => false, own: named(charmText) },
  defaults: {
    body: "tag", stem: 8, width: 46, height: 17, depth: 2, trim: true, ghost: true, ...PATTERN_DEFAULTS,
    colorA: "#7A4FD0", colorB: "#FFFFFF", colorC: "#FFC94D", colorP: "#9D7AE2",
  },
  groups: [
    {
      label: "Marcador",
      open: true,
      fields: [
        choice("body", "Formato", art(CHARMS, (kind) => unite(moved(charmPlate(kind, 46, 17), 0, -12), subtract(circle(18, 0, 6), unite(circle(10, 0, 6), [rect(-2.6, 6, 2.6, 20)])))), { hint: "O anel encaixa na haste, rente ao pé da taça." }),
        { kind: "toggle", key: "trim", label: "Filete em volta" },
        { kind: "toggle", key: "ghost", label: "Mostrar a taça", hint: "Só na tela." },
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorP"], { Uva: ["#7A4FD0", "#FFFFFF", "#FFC94D", "#9D7AE2"], Vinho: ["#7B2038", "#FFF1E0", "#D9B36C", "#964458"], Oliva: ["#6F7B46", "#FFFDF2", "#E8D9A0", "#8A9662"], Areia: ["#EADBC4", "#5B432C", "#B98A55", "#F5ECDD"], Azul: ["#1F4FA8", "#FFFFFF", "#9FD3EF", "#3E6BC0"], "Preto e dourado": ["#2A2D37", "#E7C77E", "#E7C77E", "#3C404D"] }), color("colorA", "Marcador"), color("colorB", "Nome"), color("colorC", "Filete")] },
    { label: "Medidas", open: true, fields: [field("stem", "Diâmetro da haste", [5, 14, 0.5], "Meça a sua taça, rente ao pé."), field("width", "Largura", [36, 80, 1]), field("height", "Altura", [13, 30, 1]), field("depth", "Espessura", [1.6, 3, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, value) => ({ format: { kind: "bar", size: 42 }, objects: charmText(value, "star"), border: noBorder }),
  rename: renameBeside(26.3, 9),
  printNotes: ["Não encosta na bebida: fica na haste. Lave à mão.", "O anel abre um pouco para entrar e volta: PETG aguenta mais vezes que PLA.", "Quarenta nomes saem em poucas placas, todos da mesma cor.", NO_SUPPORT],
  build(design0, params): Built {
    const [W, H, T, stem] = [num(params, "width"), num(params, "height"), num(params, "depth"), num(params, "stem")];
    const kind = String(params.body);
    const plate = charmPlate(kind, W, H);
    const r = stem / 2 + 0.3;
    const top = boundsOf(plate)!.maxY;
    const cy = top + r + 1.6;
    const neck = [rect(-5, top - (kind === "cloud" ? 8 : 3), 5, cy - r)];
    const mouth = [normalize([[-r * 0.78, cy], [r * 0.78, cy], [r * 0.78 + 2.6, cy + r + 6], [-r * 0.78 - 2.6, cy + r + 6]])];
    const ring = soft(unite(unite(circle((r + 3.4) * 2, 0, cy), neck), plate), 0.4, 1.6);
    const outline = subtract(soft(subtract(ring, mouth), 0.8, 0), circle(r * 2, 0, cy));
    const inner = offset(plate, -1.4);
    const design = seated(design0, W - (kind === "leaf" ? W * 0.42 : kind === "oval" ? W * 0.28 : kind === "cloud" ? W * 0.32 : 8), H - (kind === "leaf" ? 7 : 5.4), 0, kind === "cloud" ? -H * 0.12 : 0);
    const drawn = designRegion(design);
    const kept = intersect(drawn, inner);
    const trim = on(params, "trim") ? subtract(subtract(inner, offset(inner, -0.8)), offset(kept, 0.6)) : [];
    const print = printOn(offset(inner, on(params, "trim") ? 0 : 1), params, kept);
    const slabs = clean([
      ...slate("Marcador", "a", outline, T, [], 0.3),
      { part: "Filete", color: "c", region: trim, z0: T, z1: T + 0.4 },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      ...paint("Nome", kept, T, T + 0.8, design),
    ] as Slab[]);
    const box = boundsOf(outline)!;
    // Deitado sobre o pé da taça, com a haste passando pelo anel.
    const show = on(params, "ghost");
    const s = stem / 2;
    const glass: BuiltObject = { name: "Taça", lay: { y: 0, z: -cy }, slabs: [{ ...turnedPart("Taça", "#DCE6EE", standing(crisp([[0, 1], [0.01, 33], [1.4, 33], [3, 20], [5.4, s + 2], [9, s], [62, s], [68, s + 3], [76, 20], [92, 34], [112, 38], [134, 35], [150, 31], [150.1, 29.6], [134, 33.4], [112, 36.4], [92, 32], [78, 18], [72, 1]]), 64)), glass: true }] };
    return {
      objects: [{ name: "Marcador", slabs, lay: { ...LAY, y: 5.6 } }],
      ghosts: show ? [glass] : [],
      warnings: drawn.length ? cutWarning(drawn, kept) : [EMPTY],
      ground: show ? 0 : 5.6,
      size: { width: box.maxX - box.minX, height: box.maxY - box.minY, depth: T + 0.8 },
      flat: slabs,
    };
  },
};
