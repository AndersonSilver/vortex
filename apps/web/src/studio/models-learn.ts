/** Volta às aulas, no caderno e na lição: marcador vazado, apoio de página, cavalete, tabuada, frações, relógio, ábaco e placa da sala. */
import { fitted, mirrored, moved, rr, sheet, soft, turned, twin } from "./bits";
import { designRegion, type DesignObject, type DesignPreset } from "./design";
import { boundsOf, intersect, normalize, offset, rect, shape, strokeLines, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, EMPTY, field, fitText, iconAt, moods, NO_SUPPORT, num, on, paint, patternGroup, patternRegion, PATTERN_DEFAULTS, railBase, textAt, type Built, type BuiltObject, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { named, printOn } from "./models-class";
import { art, band, CLASS, CLASSROOM, color, cutWarning, EDGES, figure, FREDOKA, LILITA, PACIFICO, pair, SMALL, tones, TONES } from "./models-school";
import { hangCuts, hangField } from "./plates";
import { renameBeside, snug } from "./snug";

const noBorder = { enabled: false, width: 1.6 };
const lay = { y: 0, z: 0 };
const BASE = { formats: null, usesBorder: false, styled: true, patternOn: "a" } as const;
/** Número ou palavra curta escrita pela própria peça, no tamanho pedido. */
const label = (text: string, w: number, h: number, x: number, y: number) => fitted(figure(text, 10, 0, 0), w, h, x, y);
/** Põe a região num ponto a `r` do centro, no ângulo dado (0 é o alto, no sentido do relógio). */
const around = (r: number, degrees: number): Point => [Math.sin((degrees * Math.PI) / 180) * r, Math.cos((degrees * Math.PI) / 180) * r];
/** Troca só o primeiro texto, no tamanho que couber em `width` por `high`. */
export const renameFirst = (width: number, high: number, upper = false): StudioModel["rename"] => (design, name) => {
  const first = design.objects.find((object) => object.kind === "text");
  return { ...design, objects: design.objects.map((object) => (object === first && object.kind === "text" ? { ...object, text: upper ? name.toLocaleUpperCase("pt-BR") : name, size: object.size * (fitText(name, width, high) / fitText(object.text || name, width, high)) } : object)) };
};

// ---- Marcador vazado ----

const LACES = { branch: "Ramo de flores", scales: "Escamas", honey: "Colmeia", hearts: "Corações", stars: "Estrelas" } as const;
/** Flor de seis pétalas com um fio de ar entre elas. O miolo segura todas. */
function bloom(d: number, x: number, y: number, spin: number): { petals: Poly[]; heart: Poly[] } {
  const petal = soft([twin([[0, d * 0.5], [d * 0.15, d * 0.42], [d * 0.18, d * 0.27], [d * 0.05, d * 0.06], [0, d * 0.02]])], 0.2, 0);
  const petals = Array.from({ length: 6 }, (_, i) => turned(subtract(petal, rr(0.9, d * 0.13, 0.4, 0, d * 0.3)), spin + i * 60)).flat();
  return { petals: moved(unite(petals, circle(d * 0.26)), x, y), heart: circle(d * 0.2, x, y) };
}
const leafAt = (long: number, x: number, y: number, degrees: number) => turned(subtract(soft([twin([[0, long], [0, long], [long * 0.24, long * 0.52], [0, 0], [0, 0]])], 0.3, 0), rr(0.8, long * 0.42, 0.35, 0, long * 0.5)), degrees, x, y);
/** O que enche a janela: a renda e os miolos, que levam a cor do detalhe. */
function lace(kind: string, w: number, low: number, high: number): { web: Poly[]; accent: Poly[] } {
  const window = [rect(-w / 2, low, w / 2, high)];
  const tall = high - low;
  if (kind === "branch") {
    const sway = (y: number) => Math.sin(((y - low) / tall) * Math.PI * 2.6) * w * 0.2;
    const stem = strokeLines([Array.from({ length: 80 }, (_, i): Point => { const y = low - 1 + ((tall + 2) * i) / 79; return [sway(y), y]; })], 1.7);
    const flowers = [[0.14, 0.62], [0.44, -0.62], [0.76, 0.58]].map(([t, side], i) => { const y = low + tall * t; const x = side * w * 0.36; return { ...bloom(w * 0.62, x, y, i * 17), tie: strokeLines([[[sway(y - 6), y - 6], [x, y]]], 1.5) }; });
    const leaves: Poly[] = [];
    for (let i = 0; i < 15; i++) {
      const y = low + (tall * (i + 0.4)) / 15;
      const x = sway(y);
      leaves.push(...leafAt(w * (i % 3 ? 0.36 : 0.44), x, y, (i % 2 ? -1 : 1) * (48 + (i % 3) * 8)));
    }
    const clear = flowers.flatMap((flower) => offset(flower.petals, 1));
    const buds = [[0.29, 0.34], [0.6, 0.36], [0.92, -0.32], [0.3, -0.36], [0.02, -0.3]].map(([t, x]): [Point, Point] => { const y = low + tall * t; return [[sway(y - 5), y - 5], [x * w, y + 3]]; });
    const buddies = subtract(buds.flatMap(([from, to]) => [...strokeLines([[from, to]], 1.2), ...circle(4.2, ...to)]), clear);
    const greens = subtract(union([...leaves, ...buddies]), clear);
    return { web: intersect(union([...stem, ...greens, ...flowers.flatMap((flower) => [...flower.petals, ...flower.tie])]), window), accent: [...flowers.flatMap((flower) => flower.heart), ...buds.flatMap(([, to]) => circle(2.6, ...to))].filter((poly) => intersect([poly], window).length) };
  }
  if (kind === "scales") {
    const r = w / 4;
    const rows = Math.ceil(tall / (r * 0.62)) + 2;
    let web: Poly[] = [];
    // De cima para baixo: cada fileira cobre a de trás.
    for (let row = 0; row < rows; row++) {
      const y = high + r * 0.3 - row * r * 0.62;
      const xs = Array.from({ length: 6 }, (_, i) => -w / 2 + (i - (row % 2 ? 0.5 : 0)) * r * 2);
      web = union([...subtract(web, xs.flatMap((x) => circle(r * 2 - 1, x, y))), ...xs.flatMap((x) => [...subtract(circle(r * 2, x, y), circle(r * 2 - 2.5, x, y)), ...subtract(circle(r * 1.18, x, y), circle(r * 1.18 - 2.1, x, y))])]);
    }
    return { web: intersect(web, window), accent: [] };
  }
  if (kind === "honey") {
    const side = w / 5.2;
    const cells: Poly[] = [];
    const filled: Poly[] = [];
    for (let row = -1; row < tall / (side * 1.5) + 1; row++) for (let col = -3; col <= 3; col++) {
      const [x, y] = [(col + (row % 2 ? 0.5 : 0)) * side * Math.sqrt(3), low + row * side * 1.5];
      const cell = normalize(Array.from({ length: 6 }, (_, i): Point => [x + Math.sin((i * Math.PI) / 3) * side, y + Math.cos((i * Math.PI) / 3) * side]));
      if ((row * 5 + col * 3 + 40) % 7 === 0) filled.push(...offset([cell], -1.9)); else cells.push(...soft(offset([cell], -0.8), 0.6, 0));
    }
    return { web: subtract(window, cells), accent: filled.filter((poly) => { const box = boundsOf([poly])!; return box.minX > -w / 2 && box.maxX < w / 2 && box.minY > low && box.maxY < high; }) };
  }
  const step = w / 2;
  const lines: Point[][] = [];
  for (let i = -3; i < tall / step + 4; i++) lines.push([[-w, low + i * step - w / 2], [w, low + i * step + w * 1.5]], [[-w, low + i * step + w * 1.5], [w, low + i * step - w / 2]]);
  const spots: Point[] = [];
  for (let row = 0; (row * step) / 2 < tall; row++) for (const x of row % 2 ? [-w / 4, w / 4] : [0]) spots.push([x, low + (row * step) / 2]);
  const inner = spots.filter(([, y]) => y > low + 5 && y < high - 5);
  const mark = (d: number) => inner.flatMap(([x, y]) => fitted(shape(kind === "hearts" ? "heart" : "star"), d, d, x, y));
  return { web: intersect(unite(strokeLines(lines, 1.3), mark(9)), window), accent: mark(5.4) };
}
const laceText = (text: string): DesignObject[] => [textAt(PACIFICO, text, 0, 0, fitText(text, 36, 13))];

export const openBookmark: StudioModel = {
  ...BASE,
  label: "Marcador de livro vazado",
  summary: "Renda de flores, escamas ou estrelas, com o nome no pé. Fino como cartão.",
  elevation: 0.14,
  azimuth: -0.3,
  canvas: 60,
  maxNames: CLASSROOM,
  presets: { size: 40, keep: () => false, own: [{ key: "manuscrita", label: "Manuscrita", objects: ({ text }) => laceText(text) }, { key: "redonda", label: "Redonda", objects: ({ text }) => [textAt(FREDOKA, text, 0, 0, fitText(text, 37, 11))] }, { key: "ano", label: "Nome e turma", objects: ({ text }) => [textAt(FREDOKA, text, 0, 3.4, fitText(text, 37, 9.4)), textAt(FREDOKA, "2º ano B", 0, -6.4, 5)] }] },
  defaults: {
    body: "branch", width: 46, height: 150, depth: 1, relief: 0.4, hole: true, accent: true, ...PATTERN_DEFAULTS, patternHeight: 0.2,
    colorA: "#2FB59B", colorB: "#FFFFFF", colorC: "#FF8A5C", colorP: "#74D2BF",
  },
  groups: [
    { label: "Marcador", open: true, fields: [choice("body", "Renda", art(LACES, (kind) => { const one = lace(kind, 34, -22, 22); return unite(one.web, subtract([rect(-19, -24, 19, 24)], [rect(-17, -22, 17, 22)])); })), { kind: "toggle", key: "hole", label: "Furo da fita", hint: "Para um pingente ou uma fita de cetim." }, { kind: "toggle", key: "accent", label: "Miolos em outra cor" }] },
    { label: "Cores", open: true, fields: [tones, color("colorA", "Marcador"), color("colorB", "Nome"), color("colorC", "Miolos", "As bolinhas e recheios da renda.", (params) => on(params, "accent"))] },
    { label: "Medidas", fields: [field("width", "Largura", [36, 60, 1]), field("height", "Comprimento", [110, 176, 1]), field("depth", "Espessura", [0.6, 1.8, 0.1], "1 mm dobra sem quebrar e não marca a página."), field("relief", "Altura do nome", [0.2, 1, 0.1])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 40 }, objects: laceText(text), border: noBorder }),
  rename: renameFirst(36, 13),
  printNotes: ["Peça fina: solte da mesa só depois de esfriar.", "Bico de 0,4 mm dá conta da renda. Camada de 0,2 mm.", "A fita não vem no arquivo.", CLASS, NO_SUPPORT],
  build(wanted, params): Built {
    const [W, H, T, rise] = [num(params, "width"), num(params, "height"), num(params, "depth"), num(params, "relief")];
    const k = W / 46;
    const base = snug({ ...wanted, objects: wanted.objects.map((object) => ({ ...object, x: object.x * k, y: object.y * k, size: object.size * k })) }, W - 6);
    const foot = 25 * k;
    const centre = -H / 2 + foot / 2 + 0.6;
    const design = { ...base, objects: base.objects.map((object) => ({ ...object, y: object.y + centre })) };
    const outline = rr(W, H, 7);
    const [low, high] = [-H / 2 + foot, H / 2 - (on(params, "hole") ? 12 : 4)];
    const window = rr(W - 7, high - low, 4.4, 0, (low + high) / 2);
    const { web, accent } = lace(String(params.body), W - 6.4, low - 0.4, high + 0.4);
    const hole = on(params, "hole") ? circle(5, 0, H / 2 - 6.4) : [];
    // Peça solta não existe: o que não toca a moldura sai.
    const joined = subtract(union([...subtract(outline, window), ...intersect(web, offset(window, 0.6))]), hole);
    const solid = soft([...joined].sort((one, other) => { const [a, b] = [boundsOf([one])!, boundsOf([other])!]; return (b.maxX - b.minX) * (b.maxY - b.minY) - (a.maxX - a.minX) * (a.maxY - a.minY); }).slice(0, 1), 0.05, 0.3);
    const drawn = designRegion(design);
    const kept = intersect(drawn, offset(solid, -0.6));
    const dots = on(params, "accent") ? intersect(accent, offset(solid, -0.3)) : [];
    const print = printOn(intersect(solid, [rect(-W, -H, W, low)]), params, kept);
    const slabs = clean([
      { part: "Marcador", color: "a", region: solid, z0: 0, z1: T },
      { part: "Miolos", color: "c", region: dots, z0: T, z1: T + rise },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      ...paint("Nome", kept, T, T + rise, design),
    ] as Slab[]);
    return { objects: [{ name: "Marcador", slabs }], warnings: drawn.length ? cutWarning(drawn, kept) : [EMPTY], ground: -H / 2, flat: slabs.map((slab) => ({ ...slab, region: transform(intersect(slab.region, [rect(-W, -H, W, low + 14)]), 1 / k, 0, 0, -centre / k) })), thumb: slabs };
  },
};

// ---- Apoio de página ----

const HOLDERS = { cloud: "Nuvem", book: "Livro aberto", heart: "Coração", pill: "Cápsula" } as const;
function holderShape(kind: string): { plate: Poly[]; hole: Point } {
  if (kind === "cloud") return { plate: soft(union([...rr(94, 26, 12, 0, -5), ...circle(36, -27, 4), ...circle(50, 0, 9), ...circle(38, 26, 5)]), 1, 2), hole: [0, -4] };
  if (kind === "book") return { plate: soft([twin([[0, 27], [0, 27], [12, 31.5], [30, 31.5], [46, 26], [46, 26], [46, -19], [46, -19], [30, -14], [12, -14], [0, -19], [0, -19]])], 2.4, 1.4), hole: [0, 0] };
  if (kind === "heart") return { plate: soft(fitted(shape("heart"), 74, 66, 0, -1), 2.4, 2), hole: [0, -8] };
  return { plate: rr(92, 46, 22, 0, 3), hole: [0, -4] };
}
const holderText = (text: string): DesignObject[] => [textAt(FREDOKA, text, 0, 0, fitText(text, 52, 9.4))];

export const pageHolder: StudioModel = {
  ...BASE,
  label: "Apoio de página para o polegar",
  summary: "Segura o livro aberto com uma mão só. O dedo entra no anel e os lados prendem as duas páginas.",
  elevation: 0.36,
  azimuth: -0.3,
  canvas: 100,
  maxNames: CLASSROOM,
  place: { key: "body", at: { cloud: [0.84, 0, 0], heart: [0.9, 0, -0.6], book: [0.96, 0, -0.6] } },
  presets: { size: 60, keep: () => false, own: [{ key: "redonda", label: "Redonda", objects: ({ text }) => holderText(text) }, { key: "manuscrita", label: "Manuscrita", objects: ({ text }) => [textAt(PACIFICO, text, 0, 0, fitText(text, 54, 11))] }] },
  defaults: {
    body: "cloud", finger: 21, depth: 4.4, relief: 0.8, collar: 2.4, trim: true, ...PATTERN_DEFAULTS,
    colorA: "#F0558C", colorB: "#FFFFFF", colorC: "#FFD1E0", colorP: "#F985AE",
  },
  groups: [
    { label: "Apoio", open: true, fields: [choice("body", "Formato", art(HOLDERS, (kind) => { const one = holderShape(kind); return subtract(one.plate, circle(21, ...one.hole)); })), field("finger", "Diâmetro do anel", [15, 26, 0.5], "Criança: 17 mm. Adulto: 21 a 23 mm."), { kind: "toggle", key: "trim", label: "Filete em volta" }] },
    { label: "Cores", open: true, fields: [tones, color("colorA", "Corpo"), color("colorB", "Nome"), color("colorC", "Anel e filete")] },
    { label: "Medidas", fields: [field("depth", "Espessura", [3, 7, 0.2]), field("collar", "Altura do anel", [0, 6, 0.4], "O apoio do dedo, acima do corpo."), field("relief", "Altura do nome", [0.4, 1.6, 0.2])] },
    patternGroup(),
  ],
  // O texto de fábrica fica em (0, 0) no editor; a peça o leva para cima do anel.
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 60 }, objects: holderText(text), border: noBorder }),
  rename: renameFirst(52, 9.4),
  printNotes: ["Passe uma lixa fina no anel se a primeira camada ficar com rebarba.", "O lado do nome fica virado para quem lê.", CLASS, SMALL, NO_SUPPORT],
  build(wanted, params): Built {
    const { plate, hole } = holderShape(String(params.body));
    const [T, rise, d, tall] = [num(params, "depth"), num(params, "relief"), num(params, "finger"), num(params, "collar")];
    const by = hole[1] + d / 2 + 8.6;
    const design = { ...wanted, objects: wanted.objects.map((object) => ({ ...object, y: object.y + by })) };
    const ring = circle(d + 5.6, ...hole);
    const cut = circle(d, ...hole);
    const body = subtract(unite(plate, ring), cut);
    const drawn = designRegion(design);
    const kept = subtract(intersect(drawn, offset(body, -1)), offset(ring, 0.6));
    const line = on(params, "trim") ? subtract(subtract(offset(plate, -1.4), offset(plate, -2.4)), offset([...kept, ...ring], 0.7)) : [];
    const print = printOn(offset(body, -1.4), params, kept, [...ring, ...line]);
    const collar = subtract(ring, cut);
    const slabs = clean([
      ...sheet("Corpo", "a", body, 0, T, { edge: 0.6 }),
      { part: "Anel", color: "c", region: collar, z0: T, z1: T + tall - 0.6 },
      { part: "Anel", color: "c", region: subtract(offset(ring, -0.6), offset(cut, 0.4)), z0: Math.max(T, T + tall - 0.6), z1: T + tall },
      { part: "Filete", color: "c", region: line, z0: T, z1: T + rise * 0.7 },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      ...paint("Nome", kept, T, T + rise, design),
    ] as Slab[]);
    return { objects: [{ name: "Apoio", slabs }], warnings: drawn.length ? cutWarning(drawn, kept) : [EMPTY], ground: boundsOf(body)!.minY, flat: slabs.map((slab) => ({ ...slab, region: moved(slab.region, 0, -by) })), thumb: slabs };
  },
};

// ---- Cavalete de livro ----

const BACKS = { arch: "Arco", cloud: "Nuvem", book: "Livro", waves: "Ondas" } as const;
const TILT = 20;
/** As costas do cavalete: contorno e as janelas que a deixam leve. O pé fica em y = 0. */
function backShape(kind: string, W: number, H: number): Poly[] {
  const body = kind === "cloud" ? soft(union([rect(-W / 2 + 10, 0, W / 2 - 10, H * 0.5), ...circle(H * 0.72, -W * 0.26, H * 0.52), ...circle(H * 0.86, W * 0.02, H * 0.57), ...circle(H * 0.62, W * 0.29, H * 0.48)]), 3, 5)
    : kind === "book" ? soft([mirrored([[0, H * 0.9], [W * 0.12, H * 0.97], [W * 0.3, H], [W / 2, H * 0.92], [W / 2, 0]])], 5, 4)
      : kind === "waves" ? soft(unite([rect(-W / 2, 0, W / 2, H * 0.82)], [-0.36, -0.12, 0.12, 0.36].flatMap((x) => circle(W * 0.27, x * W, H * 0.8))), 5, 3)
        : soft([mirrored(Array.from({ length: 33 }, (_, i): Point => { const a = ((i / 32) * Math.PI) / 2; return [(Math.sin(a) * W) / 2, H * 0.42 + Math.cos(a) * H * 0.58]; }).concat([[W / 2, 0]]))], 5, 0.01);
  const frame = offset(body, -13);
  const bars = [-1, 0, 1].flatMap((i) => [rect(i * W * 0.23 - 4, -H, i * W * 0.23 + 4, H * 2)]);
  return subtract(body, soft(subtract(intersect(frame, [rect(-W, 26, W, H * 2)]), bars), 4, 0));
}
const barText = (text: string, icon: string) => pair(text, icon, 0, 120, 17, 17);

export const bookStand: StudioModel = {
  ...BASE,
  label: "Cavalete de livro com nome",
  summary: "Livro, apostila ou tablet em pé para copiar a lição. Quatro peças planas que encaixam sem cola.",
  elevation: 0.24,
  azimuth: -0.5,
  canvas: 180,
  maxNames: 6,
  presets: { size: 130, keep: () => false, own: named(barText) },
  defaults: {
    back: "arch", body: "clouds", width: 168, tall: 124, shelf: 26, loose: 0.3, relief: 1, ghost: false, ...PATTERN_DEFAULTS,
    colorA: "#3E9BE0", colorB: "#FFFFFF", colorC: "#FFD34E", colorP: "#7FC1F0",
  },
  groups: [
    { label: "Cavalete", open: true, fields: [choice("back", "Costas", art(BACKS, (kind) => backShape(kind, 168, 124))), choice("body", "Frente", art(EDGES, (kind) => band(kind, 60, 18, 3).plate)), { kind: "toggle", key: "ghost", label: "Mostrar o livro", hint: "Só na tela." }] },
    { label: "Cores", open: true, fields: [tones, color("colorA", "Frente"), color("colorB", "Nome", "Letras e figura."), color("colorC", "Costas e pés")] },
    { label: "Medidas", open: true, fields: [field("width", "Largura", [130, 176, 2]), field("tall", "Altura das costas", [90, 170, 2]), field("shelf", "Fundo da prateleira", [14, 40, 1], "A grossura do livro aberto."), field("loose", "Folga dos encaixes", [0.1, 0.6, 0.05]), field("relief", "Altura do nome", [0.4, 2, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 130 }, objects: barText(text, "book"), border: noBorder }),
  rename: renameBeside(97, 17),
  printNotes: ["Tudo imprime deitado. Encaixe os dois pés nos rasgos das costas e depois a frente.", "Livro pesado: 4 paredes e 25% de preenchimento.", "Desmonta e guarda numa pasta.", NO_SUPPORT],
  build(wanted, params): Built {
    const design = snug(wanted, 124);
    const [W, H, shelf, loose, rise] = [num(params, "width"), num(params, "tall"), num(params, "shelf"), num(params, "loose"), num(params, "relief")];
    const [T, leg, notch] = [4, 6, 5];
    const s = Math.sin((TILT * Math.PI) / 180);
    const c = Math.cos((TILT * Math.PI) / 180);
    // Pé visto de lado: x vai para trás, y sobe. A face da frente das costas passa por (0, 14).
    const [ledge, web] = [14, 6];
    const B: Point = [(-(ledge - web) / c) * s, web];
    const along = (t: number, n: number): Point => [B[0] + s * t + c * n, B[1] + c * t - s * n];
    const wide = T + loose;
    const reach = H * 0.62;
    const heel = along(reach, 0)[0] + 34;
    const bar = (a: Point, b: Point, w: number) => strokeLines([[a, b]], w);
    const front = -shelf - T - loose;
    const solid = soft(union([rect(front - 7, 0, 12, ledge), rect(front - 7, 0, heel, 9), ...bar(along(4, wide + 4.4), along(reach, wide + 4.4), 9), ...bar(along(reach - 1, wide + 5), [heel - 5, 4.6], 9), rect(heel - 9.4, 0, heel, 5)]), 1.6, 3);
    const slit = [normalize([along(0, 0), along(0, wide), along(400, wide), along(400, 0)])];
    const slot = [rect(front, web, front + T + loose, 100)];
    const foot = subtract(solid, [...slit, ...slot]);
    const spots = [-1, 1].map((side) => side * W * 0.42);
    const cuts = (y: number) => spots.map((x) => rect(x - leg / 2 - loose / 2 - 0.1, y - 50, x + leg / 2 + loose / 2 + 0.1, y));
    // As costas: y = 0 no fundo do rasgo, com as abas dos encaixes para baixo.
    const back = moved(subtract(moved(backShape(String(params.back), W, H), 0, -notch), cuts(0)), 0, web);
    // A frente, com o nome.
    const tall = 30;
    const { plate, trim } = band(String(params.body), W, tall, 5);
    const drawn = designRegion(design);
    const bottom = -tall / 2;
    const board = subtract(plate, cuts(bottom + notch));
    const kept = intersect(drawn, offset(board, -1));
    const print = printOn(board, params, kept, trim);
    const up = web - notch - bottom;
    const lift = (slab: Slab): Slab => ({ ...slab, region: moved(slab.region, 0, up) });
    const bar0 = clean([
      { part: "Frente", color: "a", region: offset(board, -0.3), z0: 0, z1: 0.4 },
      { part: "Frente", color: "a", region: board, z0: 0.4, z1: T - 0.6 },
      { part: "Frente", color: "a", region: subtract(board, trim), z0: T - 0.6, z1: T },
      { part: "Espinhos", color: "c", region: trim, z0: T - 0.6, z1: T },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      ...paint("Nome", kept, T, T + rise, design),
    ] as Slab[]);
    const box = boundsOf(foot)!;
    const book: BuiltObject[] = on(params, "ghost")
      ? [{ name: "Livro", swing: { y: ledge, z: 0, degrees: TILT }, slabs: [{ part: "Capa", color: "#D8574A", region: rr(W * 0.96, 118, 2, 0, ledge + 59.4), z0: 0.4, z1: 2 }, { part: "Páginas", color: "#FBF7EC", region: subtract(rr(W * 0.92, 113, 1.5, 0, ledge + 59.4), [rect(-0.5, 0, 0.5, 300)]), z0: 2, z1: 8 }, { part: "Linhas", color: "#C9CEDA", region: [-1, 1].flatMap((side) => Array.from({ length: 9 }, (_, i) => rect(side * W * 0.24 - W * 0.17, ledge + 18 + i * 10, side * W * 0.24 + W * (i % 4 === 0 ? 0.08 : 0.17), ledge + 19.4 + i * 10))), z0: 8, z1: 8.1 }] }]
      : [];
    return {
      objects: [
        { name: "Frente", slabs: bar0.map(lift), shiftZ: -front - T },
        { name: "Costas", slabs: clean(sheet("Costas", "c", back, 0, T)), swing: { y: web, z: T, degrees: TILT }, shiftZ: -B[0] - T },
        ...spots.map((x, i): BuiltObject => ({ name: `Pé ${i + 1}`, slabs: clean(sheet("Pé", "c", foot, 0, leg)), turn: 90, shiftX: x - leg / 2 })),
      ],
      ghosts: book,
      warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(H > 176 || W > 178 ? ["Passa da mesa de 180 mm."] : [])],
      ground: 0,
      size: { width: W, height: H * c + 2, depth: box.maxX - box.minX },
      largest: { width: W, height: H },
      flat: [{ part: "Frente", color: "a", region: plate, z0: 0, z1: 1 }, { part: "Espinhos", color: "c", region: trim, z0: 1, z1: 1.2 }, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.4 }, ...paint("Nome", kept, 1, 2, design)],
    };
  },
};

// ---- Roda da tabuada ----

const wheelText = (text: string, icon: string): DesignObject[] => [textAt(FREDOKA, text, 0, icon ? -28 : -36, fitText(text, 74, 17)), ...(icon ? [iconAt(icon, 0, -47, 14)] : [])];

export const timesWheel: StudioModel = {
  ...BASE,
  label: "Roda da tabuada",
  summary: "Gire até o número e a janela mostra a tabuada dele inteira, do 1 ao 10.",
  elevation: 0.12,
  azimuth: -0.24,
  canvas: 150,
  maxNames: 10,
  presets: { size: 80, keep: () => false, own: named(wheelText) },
  defaults: {
    size: 160, table: 7, depth: 2.4, loose: 0.3, ...PATTERN_DEFAULTS,
    colorA: "#7A4FD0", colorB: "#FFFFFF", colorC: "#FFC94D", colorD: "#2B2350", colorP: "#9D7AE2",
  },
  groups: [
    { label: "Roda", open: true, fields: [field("table", "Tabuada mostrada", [1, 10, 1], "Só na tela: a peça gira de verdade.", { unit: "" }), field("size", "Diâmetro", [150, 200, 2], "Abaixo de 176 mm cabe na A1 mini.")] },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorP"], { Uva: ["#7A4FD0", "#FFFFFF", "#FFC94D", "#2B2350", "#9D7AE2"], Céu: ["#3E9BE0", "#FFFFFF", "#FFD34E", "#17375E", "#7FC1F0"], Chiclete: ["#F0558C", "#FFFFFF", "#FFD1E0", "#7A1F4A", "#F985AE"], Menta: ["#2FB59B", "#FFFFFF", "#FFE9B8", "#17544A", "#74D2BF"], Noite: ["#232A55", "#FFFFFF", "#FF8A3D", "#1B1F3B", "#3F4A86"] }),
        color("colorA", "Disco de cima"), color("colorB", "Nome e contas"), color("colorC", "Disco de baixo", "Também o botão do meio."), color("colorD", "Números de baixo"),
      ],
    },
    { label: "Encaixe", fields: [field("loose", "Folga do giro", [0.15, 0.6, 0.05]), field("depth", "Espessura de cada disco", [2, 3.6, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 80 }, objects: wheelText(text, "star"), border: noBorder }),
  rename: renameFirst(74, 17),
  printNotes: ["Três peças: disco de baixo, disco de cima e botão. O botão entra com pressão no pino. Se ficar solto, uma gota de cola só no botão.", "Os números de baixo ficam rentes à face, para o disco de cima deslizar.", "Camada de 0,16 mm deixa os números pequenos mais limpos.", NO_SUPPORT],
  build(wanted, params): Built {
    const [R, T, loose] = [num(params, "size") / 2, num(params, "depth"), num(params, "loose")];
    const k = R / 80;
    const design = { ...wanted, objects: wanted.objects.map((object) => ({ ...object, x: object.x * k, y: object.y * k, size: object.size * k })) };
    const [first, pitch, disc, post] = [22 * k, 4.4 * k, 66.5 * k, 9];
    // Debaixo: dez setores, cada um com a coluna de resultados virada para fora.
    const wedge = 36;
    const rows = Array.from({ length: 10 }, (_, i) => first + i * pitch);
    const below = Array.from({ length: 10 }, (_, i) => { const n = i + 1; return { angle: i * wedge, numbers: [...rows.flatMap((r, m) => label(String(n * (m + 1)), 9.4 * k, 3.3 * k, 0, r)), ...label(String(n), 12 * k, 7.6 * k, 0, 75.2 * k)] }; }).flatMap(({ angle, numbers }) => turned(numbers, -angle));
    const spokes = Array.from({ length: 10 }, (_, i) => turned([rect(-0.4, disc + 1, 0.4, R - 1.6)], 18 + i * wedge)).flat();
    const outline = circle(R * 2);
    const ink = [...below, ...spokes];
    const base = clean([
      { part: "Disco de baixo", color: "c", region: offset(outline, -0.3), z0: 0, z1: 0.4 },
      { part: "Disco de baixo", color: "c", region: outline, z0: 0.4, z1: T - 0.6 },
      { part: "Disco de baixo", color: "c", region: subtract(outline, ink), z0: T - 0.6, z1: T },
      { part: "Números", color: "d", region: ink, z0: T - 0.6, z1: T },
      { part: "Disco de baixo", color: "c", region: circle(post), z0: T, z1: T * 2 + 3 },
      { part: "Disco de baixo", color: "c", region: circle(post - 0.8), z0: T * 2 + 3, z1: T * 2 + 3.4 },
    ] as Slab[]);
    // De cima: a janela, as contas ao lado e a seta que aponta o número.
    const [from, to] = [first - pitch * 0.62, first + pitch * 9.62];
    const window = rr(11.4 * k, to - from, 2, 0, (from + to) / 2);
    const arrow = [normalize([[-7 * k, disc - 3], [7 * k, disc - 3], [0, disc + 3.8 * k]])];
    const top = soft(unite(circle(disc * 2), arrow), 0.8, 0.8);
    const plate = subtract(top, [...window, ...circle(post + loose * 2)]);
    const sums = rows.flatMap((r, m) => [...label(String(m + 1), 6 * k, 3.1 * k, -10.6 * k, r), ...strokeLines([[[-16.4 * k, r - 1 * k], [-14.6 * k, r + 0.8 * k]], [[-16.4 * k, r + 0.8 * k], [-14.6 * k, r - 1 * k]]], 0.62)]);
    const lip = subtract(offset(window, 1.9), offset(window, 0.7));
    const edge = subtract(circle(disc * 2 - 3), circle(disc * 2 - 5.2));
    const drawn = designRegion(design);
    const cap = circle(22 * k);
    const kept = subtract(intersect(drawn, offset(plate, -3.4)), offset(cap, 1));
    const deco = subtract(intersect([...lip, ...subtract(edge, [...offset(window, 3), ...offset(sums, 1)])], offset(plate, -0.4)), offset(kept, 0.6));
    const print = printOn(circle(disc * 2 - 5.4), params, kept, [...offset(window, 1.4), ...offset(sums, 1), ...cap, ...intersect(rr(12 * k, to - from, 1, -13 * k, (from + to) / 2), top)]);
    const front = clean([
      ...sheet("Disco de cima", "a", plate, 0, T, { edge: 0 }),
      { part: "Contas", color: "b", region: sums, z0: T, z1: T + 0.6 },
      { part: "Filete", color: "b", region: deco, z0: T, z1: T + 0.6 },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      ...paint("Nome", kept, T, T + 0.8, design),
    ] as Slab[]);
    const button = clean([
      { part: "Botão", color: "c", region: subtract(offset(cap, -0.3), circle(post + 0.1)), z0: 0, z1: 0.4 },
      { part: "Botão", color: "c", region: subtract(cap, circle(post + 0.1)), z0: 0.4, z1: 2.6 },
      { part: "Botão", color: "c", region: cap, z0: 2.6, z1: 3.6 },
      { part: "Botão", color: "c", region: offset(cap, -0.6), z0: 3.6, z1: 4.2 },
      { part: "Miolo", color: "d", region: fitted(shape("star"), 11 * k, 11 * k), z0: 4.2, z1: 4.8 },
    ] as Slab[]);
    // Na tela, o disco de baixo já vem girado até a tabuada pedida. No arquivo o giro não muda nada.
    const spin = (num(params, "table") - 1) * wedge;
    return {
      objects: [
        { name: "Disco de cima", slabs: front, shiftZ: T + 0.2 },
        { name: "Disco de baixo", slabs: base.map((slab) => ({ ...slab, region: turned(slab.region, spin) })) },
        { name: "Botão", slabs: button, shiftZ: T * 2 + 0.5 },
      ],
      warnings: [...(drawn.length ? cutWarning(drawn, kept) : []), ...(R > 88 ? ["Passa da mesa de 180 mm. Use a de 256 mm."] : [])],
      ground: -R,
      size: { width: R * 2, height: R * 2, depth: T * 2 + 5 },
      flat: front.map((slab) => ({ ...slab, region: transform(slab.region, 1 / k, 0, 0, 0) })),
      thumb: [...base.map((slab) => ({ ...slab, region: turned(slab.region, spin) })), ...front.map((slab) => ({ ...slab, z0: slab.z0 + T, z1: slab.z1 + T })), ...button.map((slab) => ({ ...slab, z0: slab.z0 + T * 2, z1: slab.z1 + T * 2 }))],
    };
  },
};

// ---- Frações ----

const KINDS = { discs: "Discos", bars: "Barras" } as const;
const SETS: Record<string, [string, number[]]> = { basic: ["1 a 1/4", [1, 2, 3, 4]], full: ["1 a 1/8", [1, 2, 3, 4, 5, 6, 8]], all: ["1 a 1/12", [1, 2, 3, 4, 5, 6, 8, 10, 12]] };
export const RAINBOW: Record<string, string[]> = {
  "Arco-íris": ["#E5483D", "#FF8A3D", "#FFC93C", "#2FA36B", "#2FB5C4", "#3E7BE0", "#7A4FD0", "#D94FA8", "#8A5A3C"],
  Pastel: ["#F29A94", "#F9BE8F", "#F8DD8B", "#A3D9A5", "#9BD6DC", "#A3BFF0", "#C3AEEB", "#F0AED6", "#CDB49E"],
  Oceano: ["#0E3A5B", "#14507D", "#1C6AA3", "#2B86C5", "#4AA3DA", "#74BDE6", "#9FD3EF", "#C2E4F5", "#DDF0FA"],
};
const rainbowKeys = Object.keys(RAINBOW);
/** "1/4" escrito em pé, com o traço. O inteiro é só o 1. */
const fraction = (n: number, h: number, x: number, y: number): Poly[] => (n === 1 ? label("1", h, h * 0.7, x, y) : [...label("1", h, h * 0.4, x, y + h * 0.31), ...rr(h * (n > 9 ? 0.62 : 0.44), h * 0.07, h * 0.03, x, y), ...label(String(n), h * 0.6, h * 0.4, x, y - h * 0.31)]);
const trayText = (text: string, icon: string) => pair(text, icon, 0, 74, 12, 13);

export const fractionSet: StudioModel = {
  ...BASE,
  label: "Frações para montar",
  summary: "Discos ou barras repartidos em meios, terços e quartos, e uma bandeja com o nome para comparar.",
  elevation: 1,
  azimuth: -0.12,
  canvas: 120,
  maxNames: 6,
  presets: { size: 80, keep: () => false, own: named(trayText) },
  defaults: {
    kind: "discs", set: "full", tones: rainbowKeys[0], ink: true, size: 78, depth: 4, ...PATTERN_DEFAULTS,
    colorA: "#2B2350", colorB: "#FFFFFF", colorP: "#4A4180",
  },
  groups: [
    {
      label: "Frações",
      open: true,
      fields: [
        choice("kind", "Formato", { discs: [KINDS.discs, () => [0, 120, 240].flatMap((a) => turned(offset([normalize([[0, 0], ...Array.from({ length: 21 }, (_, i): Point => around(20, i * 6))])], -0.7), a))], bars: [KINDS.bars, () => [1, 2, 3].flatMap((n, row) => Array.from({ length: n }, (_, i) => rect((i * 44) / n + 0.6, -row * 13, ((i + 1) * 44) / n - 0.6, 11 - row * 13)))] }),
        choice("set", "Quais", Object.fromEntries(Object.entries(SETS).map(([key, [text]]) => [key, text]))),
        choice("tones", "Cores das frações", Object.fromEntries(rainbowKeys.map((key) => [key, key]))),
        { kind: "toggle", key: "ink", label: "Números em outra cor", hint: "Desligado, os números ficam cavados e cada fração sai de uma cor só." },
      ],
    },
    { label: "Bandeja", open: true, fields: [moods(["colorA", "colorB", "colorP"], { Noite: ["#2B2350", "#FFFFFF", "#4A4180"], Branca: ["#F6F4EE", "#2B2350", "#E2DDCF"], Azul: ["#17375E", "#FFFFFF", "#2F5A8F"], Madeira: ["#C79A6B", "#FFFFFF", "#D9B78F"] }), color("colorA", "Bandeja"), color("colorB", "Nome", "Também os números das frações.")] },
    { label: "Medidas", fields: [field("size", "Tamanho do inteiro", [60, 110, 2], "Diâmetro do disco. A barra tem o dobro disso."), field("depth", "Espessura das peças", [3, 7, 0.5])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 80 }, objects: trayText(text, "star"), border: noBorder }),
  rename: renameBeside(57, 12),
  printNotes: ["Cada fração é um objeto de uma cor: imprima uma de cada vez e troque o filamento entre elas, sem AMS.", "Com os números em outra cor, eles ficam rentes à face e cada fração usa dois filamentos.", SMALL, NO_SUPPORT],
  build(wanted, params): Built {
    const design = snug(wanted, 78);
    const drawn = designRegion(design);
    const [D, T] = [num(params, "size"), num(params, "depth")];
    const bars = params.kind === "bars";
    const parts = SETS[String(params.set)]?.[1] ?? SETS.full[1];
    const hues = RAINBOW[String(params.tones)] ?? RAINBOW[rainbowKeys[0]];
    const long = D * 2;
    const deep = 17;
    const [air, floor, wall] = [0.8, 1.6, 3];
    const piece = (n: number, at: number): { region: Poly[]; marks: Poly[] } => {
      if (bars) return { region: Array.from({ length: n }, (_, i) => rr(long / n - air, deep, 1.6, -long / 2 + (long * (i + 0.5)) / n, at)).flat(), marks: Array.from({ length: n }, (_, i) => fraction(n, 11.5, -long / 2 + (long * (i + 0.5)) / n, at)).flat() };
      if (n === 1) return { region: circle(D), marks: fraction(1, 26, 0, 0) };
      const slice = 360 / n;
      const sector = [normalize([[0, 0], ...Array.from({ length: Math.ceil(120 / n) + 1 }, (_, i): Point => around(D, (slice * i) / Math.ceil(120 / n)))])];
      const one = soft(offset(intersect(n === 2 ? [rect(0, -D, D, D)] : sector, circle(D)), -air / 2), 1, 0);
      const r = D * (n < 4 ? 0.26 : n < 9 ? 0.32 : 0.37);
      const h = n < 5 ? 17 : n < 9 ? 13 : 9.6;
      return { region: Array.from({ length: n }, (_, i) => turned(one, -i * slice)).flat(), marks: Array.from({ length: n }, (_, i) => fraction(n, (h * D) / 78, ...around(r, (i + 0.5) * slice))).flat() };
    };
    // O inteiro já vem na bandeja. As outras ficam em volta, em duas fileiras.
    const cols = Math.ceil(parts.length / 2);
    const cell = D + 8;
    const spots = parts.map((_, i): Point => (bars ? [0, -i * (deep + 1) - deep / 2] : [(i % cols) * cell, -Math.floor(i / cols) * (cell + 17)]));
    // A bandeja recebe um disco por vez, ou a pilha inteira de barras.
    const nameH = 19;
    const rows = parts.length * (deep + 1);
    const well = bars ? rr(long + 1.6, rows + 1, 2.4, 0, -rows / 2 + 0.5) : circle(D + 1.6);
    const outer = bars ? rr(long + 2 + wall * 2, rows + wall * 2 + nameH, 6, 0, -rows / 2 + nameH / 2) : soft(unite(circle(D + 1.6 + wall * 2), rr(Math.max(86, D * 0.9), nameH + 8, 6, 0, -D / 2 - 6)), 2, 4);
    const at: Point = bars ? [0, nameH / 2 + 1.6] : [0, -D / 2 - 10.4];
    const H = floor + Math.min(3, T);
    const label0 = paint("Nome", moved(drawn, ...at), H, H + 0.8, { ...design, objects: design.objects.map((object) => ({ ...object, x: object.x + at[0], y: object.y + at[1] })) });
    const kept = label0.flatMap((slab) => slab.region);
    const face = subtract(outer, well);
    const print = printOn(face, params, kept);
    const tray = clean([
      ...sheet("Bandeja", "a", outer, 0, floor, { edge: 0 }),
      { part: "Bandeja", color: "a", region: face, z0: floor, z1: H - 0.4 },
      { part: "Bandeja", color: "a", region: subtract(offset(outer, -0.4), well), z0: H - 0.4, z1: H },
      { part: "Estampa", color: "p", region: print, z0: H, z1: H + num(params, "patternHeight") },
      ...label0.map((slab) => ({ ...slab, region: intersect(slab.region, offset(face, -0.8)) })),
    ] as Slab[]);
    const objects: BuiltObject[] = parts.map((n, i) => {
      const { region, marks } = piece(n, 0);
      const hex = hues[i % hues.length] as SlabColor;
      const [x, y] = spots[i];
      const inside = bars || i === 0;
      return {
        name: n === 1 ? "Inteiro" : `Fração 1 de ${n}`,
        tray: `fração ${n}`,
        lay: { y: inside ? floor : 0, z: 0 },
        slabs: clean([
          { part: `1 de ${n}`, color: hex, region: moved(offset(region, -0.25), x, y), z0: 0, z1: 0.4 },
          { part: `1 de ${n}`, color: hex, region: moved(region, x, y), z0: 0.4, z1: T - 0.8 },
          { part: `1 de ${n}`, color: hex, region: moved(subtract(region, marks), x, y), z0: T - 0.8, z1: T - 0.4 },
          { part: `1 de ${n}`, color: hex, region: moved(subtract(offset(region, -0.35), marks), x, y), z0: T - 0.4, z1: T },
          ...(on(params, "ink") ? [{ part: "Números", color: "b", region: moved(marks, x, y), z0: T - 0.8, z1: T } as Slab] : []),
        ] as Slab[]),
      };
    });
    const all = boundsOf([tray, ...objects.map((object) => object.slabs)].flat().flatMap((slab) => slab.region))!;
    // Tudo centrado, para a câmera olhar o meio do conjunto.
    const middle: Point = [-(all.minX + all.maxX) / 2, -(all.minY + all.maxY) / 2];
    const centre = (object: BuiltObject): BuiltObject => ({ ...object, slabs: object.slabs.map((slab) => ({ ...slab, region: moved(slab.region, ...middle) })) });
    const holder = boundsOf(outer)!;
    return {
      objects: [{ name: "Bandeja", slabs: tray, lay }, ...objects].map(centre),
      warnings: drawn.length ? [] : [EMPTY],
      ground: 0,
      size: { width: all.maxX - all.minX, height: T + 1, depth: all.maxY - all.minY },
      largest: { width: holder.maxX - holder.minX, height: holder.maxY - holder.minY },
      flat: [{ part: "Bandeja", color: "a", region: rr(92, 24, 6), z0: 0, z1: 1 }, ...paint("Nome", drawn, 1, 2, design)],
      thumb: [{ name: "Bandeja", slabs: tray }, ...objects].flatMap((object) => object.slabs),
    };
  },
};

// ---- Relógio de aprender ----

const clockText = (text: string, icon: string): DesignObject[] => [textAt(FREDOKA, text, 0, -21, fitText(text, 50, 12)), ...(icon ? [iconAt(icon, 0, 22, 15)] : [])];

export const learningClock: StudioModel = {
  ...BASE,
  patternOn: undefined,
  label: "Relógio de aprender as horas",
  summary: "Ponteiros que giram com o dedo, horas grandes dentro e minutos em volta. Fica em pé na mesa.",
  elevation: 0.14,
  azimuth: -0.3,
  canvas: 140,
  maxNames: 8,
  presets: { size: 60, keep: () => false, own: named(clockText) },
  defaults: {
    size: 160, hour: 10, minute: 10, minutes: true, depth: 3, loose: 0.25, ...PATTERN_DEFAULTS,
    colorA: "#3E9BE0", colorB: "#17375E", colorC: "#FFC93C", colorD: "#FFFFFF", colorE: "#E5483D",
  },
  groups: [
    { label: "Relógio", open: true, fields: [field("hour", "Hora mostrada", [1, 12, 1], "Só na tela.", { unit: "h" }), field("minute", "Minutos mostrados", [0, 55, 5], "", { unit: "min" }), { kind: "toggle", key: "minutes", label: "Números dos minutos", hint: "Desligue para quem ainda está nas horas cheias." }] },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE"], { Céu: ["#3E9BE0", "#17375E", "#FFC93C", "#FFFFFF", "#E5483D"], Chiclete: ["#F985AE", "#7A1F4A", "#FFFFFF", "#FFF4F8", "#7A4FD0"], Menta: ["#2FB59B", "#17544A", "#FFF3D6", "#FFFFFF", "#FF8A5C"], Sol: ["#FFC93C", "#2B2350", "#FFFFFF", "#FFFDF4", "#E5483D"], Uva: ["#7A4FD0", "#2B2350", "#FFC94D", "#FFFFFF", "#F0558C"] }),
        color("colorA", "Aro", "O anel dos minutos e a base."), color("colorB", "Números e nome", "Também o ponteiro das horas."), color("colorC", "Minutos", "Riscos e números do aro."), color("colorD", "Mostrador"), color("colorE", "Ponteiro dos minutos"),
      ],
    },
    { label: "Medidas", fields: [field("size", "Diâmetro", [130, 176, 2]), field("depth", "Espessura", [2.4, 4, 0.2]), field("loose", "Folga dos ponteiros", [0.1, 0.5, 0.05], "Menor, param onde você deixa.")] },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 60 }, objects: clockText(text, "star"), border: noBorder }),
  rename: renameFirst(50, 12),
  printNotes: ["Ponteiro das horas primeiro, depois o dos minutos e o botão, que entra com pressão.", "A base recebe o relógio no rasgo. Uma gota de cola firma de vez.", "É para aprender: não leva máquina.", SMALL, NO_SUPPORT],
  build(wanted, params): Built {
    const [R, T, loose] = [num(params, "size") / 2, num(params, "depth"), num(params, "loose")];
    const k = R / 80;
    const design = { ...wanted, objects: wanted.objects.map((object) => ({ ...object, x: object.x * k, y: object.y * k, size: object.size * k })) };
    const foot = 74 * k;
    const outline = soft(unite(circle(R * 2), [rect(-foot / 2, -R - 1, foot / 2, -R * 0.8)]), 0.4, 6);
    const dial = circle(121 * k);
    const hours = Array.from({ length: 12 }, (_, i) => label(String(i + 1), 15 * k, 11.4 * k, ...around(48 * k, (i + 1) * 30))).flat();
    const ticks = Array.from({ length: 60 }, (_, i) => turned(rr(i % 5 ? 0.7 : 1.6, i % 5 ? 2.4 : 3.6, i % 5 ? 0.3 : 0.7, 0, 60.5 * k + (i % 5 ? 2.2 : 2.8)), -i * 6)).flat();
    const minutes = on(params, "minutes") ? Array.from({ length: 12 }, (_, i) => label(String(i * 5).padStart(2, "0"), 9 * k, 5.6 * k, ...around(71.4 * k, i * 30))).flat() : [];
    const rim = [...ticks, ...minutes];
    const drawn = designRegion(design);
    const post = 8;
    const kept = subtract(intersect(drawn, offset(dial, -1)), offset([...hours, ...circle(18)], 0.6));
    const face = clean([
      { part: "Aro", color: "a", region: offset(outline, -0.3), z0: 0, z1: 0.4 },
      { part: "Aro", color: "a", region: outline, z0: 0.4, z1: T - 0.8 },
      { part: "Aro", color: "a", region: subtract(outline, dial), z0: T - 0.8, z1: T },
      { part: "Mostrador", color: "d", region: dial, z0: T - 0.8, z1: T },
      { part: "Minutos", color: "c", region: intersect(rim, subtract(outline, dial)), z0: T, z1: T + 0.6 },
      { part: "Horas", color: "b", region: hours, z0: T, z1: T + 0.6 },
      ...paint("Nome", kept, T, T + 0.6, design),
      { part: "Mostrador", color: "d", region: circle(14), z0: T, z1: T + 0.9 },
      { part: "Mostrador", color: "d", region: circle(post), z0: T + 0.9, z1: T + 8 },
    ] as Slab[]);
    const bore = circle(post + loose * 2);
    const hand = 2.2;
    // Seta gorda para as horas; lápis para os minutos.
    const short = soft(union([...circle(17), rect(-3.4 * k, 0, 3.4 * k, 25 * k), normalize([[-7.4 * k, 23 * k], [7.4 * k, 23 * k], [0, 37 * k]])]), 1, 1.4);
    const w = 3.6 * k;
    const longHand = soft(union([...circle(17), normalize([[-w, -14 * k], [w, -14 * k], [w, 46 * k], [0, 57 * k], [-w, 46 * k]])]), 0.8, 1.4);
    const [wood, lead] = [intersect(longHand, [rect(-20, 46 * k, 20, 100)]), intersect(longHand, [rect(-20, 53 * k, 20, 100)])];
    const [minute, hour] = [num(params, "minute"), num(params, "hour")];
    const pose = (slab: Slab, degrees: number): Slab => ({ ...slab, region: turned(slab.region, -degrees) });
    const hourHand = clean([{ part: "Ponteiro das horas", color: "b", region: offset(subtract(short, bore), -0.2), z0: 0, z1: 0.4 }, { part: "Ponteiro das horas", color: "b", region: subtract(short, bore), z0: 0.4, z1: hand }] as Slab[]).map((slab) => pose(slab, hour * 30 + minute / 2));
    const minuteHand = clean([
      { part: "Ponteiro dos minutos", color: "e", region: offset(subtract(longHand, bore), -0.2), z0: 0, z1: 0.4 },
      { part: "Ponteiro dos minutos", color: "e", region: subtract(longHand, bore), z0: 0.4, z1: hand - 0.8 },
      { part: "Ponteiro dos minutos", color: "e", region: subtract(longHand, [...bore, ...wood]), z0: hand - 0.8, z1: hand },
      { part: "Madeira", color: "c", region: subtract(wood, lead), z0: hand - 0.8, z1: hand },
      { part: "Grafite", color: "b", region: lead, z0: hand - 0.8, z1: hand },
    ] as Slab[]).map((slab) => pose(slab, minute * 6));
    const cap = clean([
      { part: "Botão", color: "c", region: subtract(circle(15.4), circle(post + 0.1)), z0: 0, z1: 0.4 },
      { part: "Botão", color: "c", region: subtract(circle(16), circle(post + 0.1)), z0: 0.4, z1: 2.2 },
      { part: "Botão", color: "c", region: circle(16), z0: 2.2, z1: 3 },
      { part: "Botão", color: "c", region: circle(14.8), z0: 3, z1: 3.6 },
    ] as Slab[]);
    const rail = railBase(foot, T, -R - 1, "a", 52);
    const z = T + 1.1;
    return {
      objects: [
        { name: "Mostrador", slabs: face, tray: "mostrador" },
        { name: "Ponteiro das horas", slabs: hourHand, shiftZ: z, tray: "ponteiros" },
        { name: "Ponteiro dos minutos", slabs: minuteHand, shiftZ: z + hand + 0.2, tray: "ponteiros" },
        { name: "Botão", slabs: cap, shiftZ: z + hand * 2 + 0.4, tray: "ponteiros" },
        { ...rail, tray: "base" },
      ],
      warnings: drawn.length ? cutWarning(drawn, kept) : [],
      ground: rail.lay!.y,
      size: { width: R * 2, height: R - rail.lay!.y, depth: 52 },
      flat: [...face.filter((slab) => slab.z1 <= T + 0.61)].map((slab) => ({ ...slab, region: transform(slab.region, 1 / k, 0, 0, 0) })),
      thumb: [...face, ...hourHand.map((slab) => ({ ...slab, z0: slab.z0 + z, z1: slab.z1 + z })), ...minuteHand.map((slab) => ({ ...slab, z0: slab.z0 + z + hand, z1: slab.z1 + z + hand })), ...cap.map((slab) => ({ ...slab, z0: slab.z0 + z + 5, z1: slab.z1 + z + 5 }))],
    };
  },
};

// ---- Ábaco ----

const PLACES = [["UM", "Unidade de milhar", "p"], ["C", "Centena", "e"], ["D", "Dezena", "d"], ["U", "Unidade", "c"]] as const;
const abacusText = (text: string, icon: string) => pair(text, icon, 0, 96, 13, 13);

export const placeAbacus: StudioModel = {
  ...BASE,
  patternOn: undefined,
  label: "Ábaco de unidade, dezena e centena",
  summary: "Quatro hastes e 36 argolas coloridas para montar qualquer número até 9.999.",
  elevation: 0.5,
  azimuth: -0.3,
  canvas: 170,
  maxNames: 6,
  presets: { size: 100, keep: () => false, own: named(abacusText) },
  defaults: {
    value: 2347, ring: 24, loose: 0.3, relief: 0.8,
    colorA: "#F6F4EE", colorB: "#2B2350", colorC: "#3E7BE0", colorD: "#E5483D", colorE: "#2FA36B", colorP: "#FFC93C",
  },
  groups: [
    { label: "Ábaco", open: true, fields: [field("value", "Número mostrado", [0, 9999, 1], "Só na tela. O arquivo leva as 9 argolas de cada cor.", { unit: "" })] },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE", "colorP"], { Primárias: ["#F6F4EE", "#2B2350", "#3E7BE0", "#E5483D", "#2FA36B", "#FFC93C"], Pastel: ["#FFFFFF", "#4A4180", "#A3BFF0", "#F29A94", "#A3D9A5", "#F8DD8B"], Noite: ["#232A55", "#FFFFFF", "#4FB3E8", "#FF6B6B", "#6CC79A", "#FFC93C"], Madeira: ["#C79A6B", "#3A2A1C", "#3E7BE0", "#E5483D", "#2FA36B", "#FFC93C"] }),
        color("colorA", "Base e hastes"), color("colorB", "Nome e letras"), color("colorC", "Unidades"), color("colorD", "Dezenas"), color("colorE", "Centenas"), { kind: "color", key: "colorP", label: "Milhares", hint: "" },
      ],
    },
    { label: "Medidas", fields: [field("ring", "Diâmetro das argolas", [20, 30, 1]), field("loose", "Folga das hastes", [0.1, 0.6, 0.05], "O encaixe na base. Dura para entrar, aumente."), field("relief", "Altura das letras", [0.4, 1.6, 0.2])] },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 100 }, objects: abacusText(text, "star"), border: noBorder }),
  rename: renameBeside(78, 13),
  printNotes: ["As hastes imprimem deitadas: em pé quebrariam entre as camadas.", "Cada cor de argola é um objeto à parte: dá para imprimir sem AMS.", "Uma gota de cola em cada haste deixa o conjunto firme.", SMALL, NO_SUPPORT],
  build(wanted, params): Built {
    const design0 = snug(wanted, 100);
    const [d, loose, rise] = [num(params, "ring"), num(params, "loose"), num(params, "relief")];
    const [H, tall, side] = [12, 6.4, 6];
    const step = d + 11;
    const [W, D] = [step * 4 + 8, d + 40];
    const xs = PLACES.map((_, i) => (i - 1.5) * step);
    const backY = D / 2 - d / 2 - 4;
    const nameY = -D / 2 + 11;
    const design = { ...design0, objects: design0.objects.map((object) => ({ ...object, y: object.y + nameY })) };
    const plate = rr(W, D, 8);
    const socket = 8;
    const holes = xs.map((x) => rect(x - side / 2 - loose / 2, backY - 2.6 - loose / 2, x + side / 2 + loose / 2, backY + 2.6 + loose / 2));
    const letters = PLACES.map(([text]) => text);
    const signs = letters.flatMap((text, i) => fitted(figure(text, 10, 0, 0), 15, 7.2, xs[i], backY - d / 2 - 7));
    const drawn = designRegion(design);
    const kept = intersect(drawn, offset(plate, -2.4));
    const pads = xs.flatMap((x) => subtract(circle(d + 3, x, backY), circle(d + 0.6, x, backY)));
    const base = clean([
      { part: "Base", color: "a", region: offset(plate, -0.3), z0: 0, z1: 0.4 },
      { part: "Base", color: "a", region: plate, z0: 0.4, z1: H - socket },
      { part: "Base", color: "a", region: subtract(plate, holes), z0: H - socket, z1: H - 1.2 },
      ...[0.4, 0.9, 1.4].map((less, i): Slab => ({ part: "Base", color: "a", region: subtract(offset(plate, -less), holes), z0: H - 1.2 + i * 0.4, z1: H - 0.8 + i * 0.4 })),
      ...PLACES.map(([text, , tone], i): Slab => ({ part: `Letra ${text}`, color: tone, region: intersect(pads, [rect(xs[i] - step / 2, -99, xs[i] + step / 2, 99)]), z0: H, z1: H + 0.4 })),
      { part: "Letras", color: "b", region: signs, z0: H, z1: H + rise },
      ...paint("Nome", subtract(kept, offset(signs, 0.6)), H, H + rise, design),
    ] as Slab[]);
    // Haste deitada, de quinas quebradas; o pé entra na base.
    const long = 9 * tall + 7;
    const rods = (inset: number) => xs.flatMap((x) => rr(side - inset * 2, long + socket - 0.4 - inset * 2, 0.8, x, H + (long - socket + 0.4) / 2));
    const rod = clean([[0.7, 0, 0.5], [0, 0.5, 4.7], [0.7, 4.7, 5.2]].map(([inset, z0, z1]) => ({ part: "Hastes", color: "a", region: rods(inset), z0, z1 }) as Slab));
    const hollow = Math.hypot(side, 5.2) + 1;
    const donut = (x: number, y: number, z: number, tone: SlabColor, part: string): Slab[] => {
      const parts: [number, number, number][] = [[1.3, 0, 0.5], [0.6, 0.5, 1.1], [0.15, 1.1, 1.7], [0, 1.7, tall - 1.9], [0.15, tall - 1.9, tall - 1.3], [0.6, tall - 1.3, tall - 0.7], [1.3, tall - 0.7, tall - 0.2]];
      return parts.map(([less, z0, z1]) => ({ part, color: tone, region: subtract(circle(d - less * 2, x, y), circle(hollow, x, y)), z0: z + z0, z1: z + z1 }));
    };
    const value = Math.round(num(params, "value"));
    const counts = [Math.floor(value / 1000) % 10, Math.floor(value / 100) % 10, Math.floor(value / 10) % 10, value % 10];
    const merged = (slabs: Slab[]) => { const levels = new Map<string, Slab>(); slabs.forEach((slab) => { const key = `${slab.z0}|${slab.color}`; const old = levels.get(key); levels.set(key, old ? { ...old, region: [...old.region, ...slab.region] } : slab); }); return [...levels.values()]; };
    return {
      objects: [
        { name: "Base", slabs: base, lay },
        { name: "Hastes", slabs: rod, shiftZ: -backY - 2.6 },
        ...PLACES.map(([, name, tone]): BuiltObject => ({ name: `Argolas ${name}`, hidden: true, tray: name, slabs: clean(merged(Array.from({ length: 9 }, (_, i) => donut(((i % 3) - 1) * (d + 3), (Math.floor(i / 3) - 1) * (d + 3), 0, tone, name)).flat())) })),
      ],
      ghosts: [{ name: "Argolas", lay, slabs: PLACES.flatMap(([, name, tone], i) => Array.from({ length: counts[i] }, (_, n) => donut(xs[i], backY, H + 0.4 + n * tall, tone, name)).flat()) }],
      warnings: drawn.length ? cutWarning(drawn, kept) : [EMPTY],
      ground: 0,
      size: { width: W, height: H + long, depth: D },
      flat: base.map((slab) => ({ ...slab, region: moved(slab.region, 0, -nameY) })),
      thumb: base,
    };
  },
};

// ---- Placa da sala ----

const SIGNS = { board: "Quadro", notebook: "Caderno", pencil: "Lápis", cloud: "Nuvem" } as const;
interface Sign { plate: Poly[]; face: Poly[]; frame: Poly[]; extras: { part: string; tone: SlabColor; region: Poly[]; up?: number }[]; screws: number }
const RED = "#E5483D";
const apple = (d: number, x: number, y: number) => {
  const body = soft(union([...circle(d * 0.62, -d * 0.2, 0), ...circle(d * 0.62, d * 0.2, 0), ...circle(d * 0.6, 0, -d * 0.16)]), 0.4, d * 0.1);
  const leaf = turned(intersect(circle(d * 0.5, -d * 0.15, 0), circle(d * 0.5, d * 0.15, 0)), -52, d * 0.2, d * 0.42);
  return { body: moved(body, x, y), leaf: moved(leaf, x, y), stem: moved(turned(rr(d * 0.08, d * 0.26, d * 0.035), 8), x, y + d * 0.36) };
};
function signShape(kind: string, W: number, H: number): Sign {
  if (kind === "notebook") {
    const page = rr(W, H, 7);
    const count = Math.round(H / 13);
    const rings = Array.from({ length: count }, (_, i) => rr(15, 4, 1.9, -W / 2 + 2, -H / 2 + (H * (i + 0.5)) / count)).flat();
    const rules = Array.from({ length: Math.floor(H / 11) }, (_, i) => rect(-W / 2 + 14, H / 2 - 16 - i * 11, W / 2 - 4, H / 2 - 15.2 - i * 11)).filter((poly) => poly.outer[0][1] > -H / 2 + 5);
    return { plate: unite(page, rings), face: page, frame: [], screws: 0.36, extras: [{ part: "Pautas", tone: "p", region: [...rules, rect(-W / 2 + 19, -H / 2 + 0.6, -W / 2 + 19.9, H / 2 - 0.6)], up: 0.2 }, { part: "Espiral", tone: "c", region: rings, up: 1.6 }] };
  }
  if (kind === "pencil") {
    const [a, b, tip] = [-W / 2, W / 2 - H * 0.44, W / 2 + 8];
    const h = H * 0.74;
    const plate = soft([normalize([[a, -h / 2], [b, -h / 2], [tip, 0], [b, h / 2], [a, h / 2]])], 3, 0);
    const cut = (x0: number, x1: number) => intersect(plate, [rect(x0, -H, x1, H)]);
    const wood = cut(b, tip - 15);
    return { plate, face: cut(a + 24, b), frame: [], screws: 0.34, extras: [{ part: "Borracha", tone: "c", region: cut(a - 1, a + 14) }, { part: "Metal", tone: "b", region: cut(a + 14, a + 24) }, { part: "Madeira", tone: "#F0D2A6", region: wood }, { part: "Ponta", tone: "c", region: cut(tip - 15, tip + 9) }] };
  }
  if (kind === "cloud") {
    const plate = soft(union([...rr(W * 0.94, H * 0.52, H * 0.25, 0, -H * 0.2), ...circle(H * 0.64, -W * 0.27, -H * 0.02), ...circle(H * 0.86, -W * 0.02, H * 0.07), ...circle(H * 0.68, W * 0.25, 0)]), 2, 3);
    return { plate, face: plate, frame: subtract(offset(plate, -2.4), offset(plate, -4.4)), extras: [], screws: 0.3 };
  }
  const outer = rr(W, H, 5);
  const inner = rr(W - 17, H - 17, 2.4);
  const shelf = rr(W * 0.5, 8, 2, 0, -H / 2 + 1);
  const fruit = apple(27, W / 2 - 17, H / 2 - 3);
  const fruitAll = [...fruit.body, ...fruit.leaf, ...fruit.stem];
  const sticks = [-W * 0.17, -W * 0.07].map((x) => ({ part: "Giz", tone: "b" as SlabColor, region: rr(13, 3.4, 1.5, x, -H / 2 + 6.4), up: 2 }));
  return { plate: soft(union([...outer, ...shelf, ...fruitAll]), 0.4, 0.8), face: subtract(inner, []), frame: subtract(union([...outer, ...shelf]), inner), screws: 0.36, extras: [...sticks, { part: "Apagador", tone: "a", region: rr(16, 4.6, 1.2, W * 0.12, -H / 2 + 6.8), up: 2.4 }, { part: "Maçã", tone: RED, region: fruit.body, up: 2.6 }, { part: "Cabinho", tone: "c", region: fruit.stem, up: 2.6 }, { part: "Folha", tone: "a", region: fruit.leaf, up: 3 }] };
}
const signText = (room: string, teacher: string, icon: string): DesignObject[] => [
  textAt(LILITA, room.toLocaleUpperCase("pt-BR"), 0, teacher ? 11 : 0, fitText(room, 124, 32)),
  ...(teacher ? [textAt(PACIFICO, teacher, 0, -21, fitText(teacher, 104, 15.4))] : []),
  ...(icon ? [iconAt(icon, -58, -22, 12, 12), iconAt(icon, 58, -22, 12, -12)] : []),
];
const signed = (name: string, room: string, teacher: string, icon: string): DesignPreset => ({ key: name, label: name, objects: ({ text }) => signText(room || text, teacher, icon) });

export const classSign: StudioModel = {
  ...BASE,
  label: "Placa da sala de aula",
  summary: "Quadro verde com moldura e maçã, caderno, lápis ou nuvem, com a turma e quem ensina.",
  elevation: 0.12,
  azimuth: -0.26,
  canvas: 190,
  maxNames: 10,
  place: { key: "body", at: { pencil: [0.66, -9, 0], cloud: [0.78, 0, -4], notebook: [0.9, 5, 0] } },
  presets: { size: 150, keep: () => false, own: [signed("Turma e professora", "", "Profª Carla", "star"), signed("Só a turma", "", "", ""), signed("Biblioteca", "Biblioteca", "Leia sem pressa", "book"), signed("Laboratório", "Laboratório", "Use os óculos", "sparkle"), signed("Sala de artes", "Artes", "Pode sujar a mão", "palette"), signed("Quadra", "Quadra", "Educação física", "ball"), signed("Secretaria", "Secretaria", "Bem-vindos", "heart")] },
  defaults: {
    body: "board", width: 170, height: 112, depth: 3, relief: 1.2, hang: "hidden", ...PATTERN_DEFAULTS,
    colorA: "#256B4B", colorB: "#FFFFFF", colorC: "#B9824E", colorP: "#2F7E5A",
  },
  groups: [
    { label: "Placa", open: true, fields: [choice("body", "Formato", art(SIGNS, (kind) => { const one = signShape(kind, 170, 112); return kind === "board" ? subtract(one.plate, one.face) : one.plate; })), hangField()] },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorP"], { "Quadro verde": ["#256B4B", "#FFFFFF", "#B9824E", "#2F7E5A"], "Quadro negro": ["#2A2D3A", "#FFFFFF", "#C79A6B", "#3B3F50"], Caderno: ["#FFFDF6", "#2B2350", "#E5533D", "#BFD6F0"], ...TONES, Céu: ["#3E9BE0", "#FFFFFF", "#17375E", "#7FC1F0"] }),
        color("colorA", "Fundo"), color("colorB", "Letras"), color("colorC", "Moldura", "Também a espiral e a ponta do lápis."), { kind: "color", key: "colorP", label: "Pautas e estampa", hint: "" },
      ],
    },
    { label: "Medidas", fields: [field("width", "Largura", [130, 240, 2], "Acima de 176 mm, use a mesa de 256 mm."), field("height", "Altura", [90, 160, 2]), field("depth", "Espessura", [3, 6, 0.2], "Para o encaixe escondido, 5 mm segura melhor."), field("relief", "Altura das letras", [0.6, 2.4, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "rectangle", size: 150 }, objects: signText(text, "Profª Carla", ""), border: noBorder }),
  rename: renameFirst(124, 32, true),
  printNotes: ["Em “Vários nomes de uma vez”, escreva as turmas: sai uma placa para cada.", "Na porta, fita dupla face de espuma segura bem.", NO_SUPPORT],
  build(wanted, params): Built {
    const [W, H, rise] = [num(params, "width"), num(params, "height"), num(params, "relief")];
    // O encaixe escondido precisa de fundo para a cabeça do parafuso.
    const T = Math.max(num(params, "depth"), params.hang === "hidden" ? 5 : 0);
    const k = Math.min(W / 170, H / 112);
    const design = { ...wanted, objects: wanted.objects.map((object) => ({ ...object, x: object.x * k, y: object.y * k, size: object.size * k })) };
    const { plate, face, frame, extras, screws } = signShape(String(params.body), W, H);
    const spots: Point[] = [-1, 1].map((side) => [side * W * screws, H * (params.body === "board" ? 0.3 : params.body === "notebook" ? 0.32 : 0.12)]);
    const cuts = hangCuts(params, spots, T);
    const gone = params.hang === "front" ? spots.flatMap(([x, y]) => circle(11, x, y)) : [];
    const levels = [...new Set([0, 0.4, T, ...cuts.flatMap(({ from, to }) => [from, to])])].filter((z) => z >= 0 && z <= T).sort((one, other) => one - other);
    const body: Slab[] = levels.slice(1).map((z1, i) => { const middle = (levels[i] + z1) / 2; return { part: "Fundo", color: "a", region: subtract(offset(plate, middle < 0.4 ? -0.3 : 0), cuts.filter(({ from, to }) => middle > from && middle < to).flatMap((cut) => cut.region)), z0: levels[i], z1 }; });
    const drawn = designRegion(design);
    const area0 = subtract(offset(face, -1), [...gone, ...extras.filter((extra) => extra.part !== "Pautas").flatMap((extra) => offset(extra.region, 0.8))]);
    const kept = intersect(drawn, area0);
    const print = patternRegion(subtract(area0, offset([...kept, ...frame], 0.8)), params, kept);
    const solids = extras.filter((extra) => extra.part !== "Pautas");
    const slabs = clean([
      ...body,
      { part: "Moldura", color: "c", region: subtract(frame, [...gone, ...solids.flatMap((extra) => extra.region), ...offset(kept, 0.6)]), z0: T, z1: T + (params.body === "board" ? 2 : rise * 0.7) },
      ...extras.map((extra): Slab => ({ part: extra.part, color: extra.tone, region: subtract(extra.region, [...gone, ...(extra.part === "Pautas" ? [...offset(kept, 0.8), ...solids.flatMap((one) => one.region)] : [])]), z0: T, z1: T + (extra.up ?? 0.8) })),
      { part: "Estampa", color: "p", region: params.body === "notebook" ? [] : print, z0: T, z1: T + num(params, "patternHeight") },
      ...paint("Letras", kept, T, T + rise, design),
    ] as Slab[]);
    const box = boundsOf(plate)!;
    return {
      objects: [{ name: "Placa", slabs }],
      warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(box.maxX - box.minX > 180 && W <= 176 ? ["Com este formato a peça passa de 180 mm de largura."] : [])],
      ground: box.minY,
      flat: slabs.map((slab) => ({ ...slab, region: transform(slab.region, 1 / k, 0, 0, 0) })),
      thumb: slabs,
    };
  },
};
