/** Volta às aulas: ponteira de lápis, régua, garrafinha, separador de matéria, carimbo de caderno e estojo. */
import { fitted, moved, rr, sheet, soft, twin } from "./bits";
import { designRegion, iconOutline, objectOutline, type DesignObject, type DesignPreset } from "./design";
import { area, boundsOf, intersect, lighten, normalize, offset, rect, shape, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, EMPTY, field, fillHoles, fitText, iconAt, mirror, moods, NO_SUPPORT, num, NUMBER_FONT, on, paint, patternGroup, patternRegion, PATTERN_DEFAULTS, textAt, type Built, type BuiltObject, type Field, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { stitch, type Shell } from "./mug";
import { likely, renameBeside, snug } from "./snug";

/** Letra redonda e grossa: criança lê de longe e o bico dá conta mesmo pequena. */
export const FREDOKA = { name: "Fredoka", url: "/fonts/biblioteca/Fredoka-700.ttf" };
export const LILITA = { name: "Lilita One", url: "/fonts/biblioteca/LilitaOne-400.ttf" };

export const CUT = "Parte do desenho passa da peça e foi cortada. Diminua ou mude de lugar no editor.";
export const SMALL = "Peça pequena: não é indicada para menores de 3 anos.";
export const CLASS = "Para a turma toda, cole a lista em “Vários nomes de uma vez” ou use o Kit da turma.";
const noBorder = { enabled: false, width: 1.6 };
export const cutWarning = (drawn: Poly[], kept: Poly[]) => (area(subtract(drawn, kept)) > 0.6 ? [CUT] : []);
export const art = (options: Record<string, string>, draw: (kind: string) => Poly[]) => Object.fromEntries(Object.entries(options).map(([kind, name]) => [kind, [name, () => draw(kind)]])) as Record<string, [string, () => Poly[]]>;
export const color = (key: "colorA" | "colorB" | "colorC" | "colorD" | "colorE", label: string, hint = "", when?: (params: Params) => boolean): Field => ({ kind: "color", key, label, hint, when });
/** Número escrito pela própria peça. A letra dele está sempre carregada. */
export const figure = (text: string, height: number, x: number, y: number) => objectOutline(textAt(NUMBER_FONT, text, x, y, height));
/** Quantos nomes de peça pequena cabem num arquivo: uma turma inteira. */
export const CLASSROOM = 40;

/** Cores que combinam no material todo. A, letras, detalhe, estampa. */
export const TONES: Record<string, string[]> = {
  Sol: ["#FFC93C", "#2B2350", "#FF6B6B", "#FFE08A"],
  Céu: ["#3E9BE0", "#FFFFFF", "#FFD34E", "#7FC1F0"],
  Chiclete: ["#F0558C", "#FFFFFF", "#FFD1E0", "#F985AE"],
  Uva: ["#7A4FD0", "#FFFFFF", "#FFC94D", "#9D7AE2"],
  Menta: ["#2FB59B", "#FFFFFF", "#FF8A5C", "#74D2BF"],
  Floresta: ["#2E7D4F", "#FFF3D6", "#F2B632", "#5AA277"],
  Noite: ["#232A55", "#FFFFFF", "#FF8A3D", "#3F4A86"],
};
export const tones = moods(["colorA", "colorB", "colorC", "colorP"], TONES);

// ---- Contornos com borda divertida ----

export const EDGES = { bar: "Reto", clouds: "Nuvens", dino: "Dino", waves: "Ondas" } as const;
/** Uma faixa de `w` por `h` centrada na origem. `trim` são os enfeites da beira de cima, que levam a cor do detalhe. */
export function band(kind: string, w: number, h: number, r: number): { plate: Poly[]; trim: Poly[] } {
  const body = rr(w, h, r);
  const top = h / 2;
  if (kind === "clouds") {
    const count = Math.max(3, Math.round(w / (h * 0.62)));
    const step = (w - h * 0.5) / count;
    const puffs = Array.from({ length: count }, (_, i) => circle(step * (i % 2 ? 1.22 : 1.5), -((count - 1) * step) / 2 + i * step, top - step * 0.34)).flat();
    return { plate: soft(unite(body, puffs), 0.6, 0.8), trim: [] };
  }
  if (kind === "dino") {
    const count = Math.max(4, Math.round(w / (h * 0.52)));
    const step = (w - r * 2) / count;
    const tall = Math.min(h * 0.34, step * 0.86);
    const spikes = soft(Array.from({ length: count }, (_, i) => { const x = -((count - 1) * step) / 2 + i * step; const k = 0.66 + 0.34 * Math.sin((Math.PI * (i + 0.5)) / count); return normalize([[x - step * 0.48, top - 1.4], [x + step * 0.48, top - 1.4], [x + step * 0.1, top + tall * k]]); }), 0.7, 0);
    return { plate: unite(body, spikes), trim: subtract(spikes, offset(body, -0.8)) };
  }
  if (kind === "waves") {
    const count = Math.max(3, Math.round(w / (h * 0.55)));
    const step = w / count;
    const wave = Array.from({ length: count * 12 + 1 }, (_, i): Point => { const x = -w / 2 + (i / (count * 12)) * w; return [x, top + h * 0.07 * (1 - Math.cos(((x + w / 2) / step) * Math.PI * 2)) - 0.2]; });
    return { plate: soft(unite(body, intersect([normalize([...wave, [w / 2, 0], [-w / 2, 0]])], [rect(-w / 2 + r * 0.55, -h, w / 2 - r * 0.55, h)])), 0.8), trim: [] };
  }
  return { plate: body, trim: [] };
}

// ---- Lápis de mentira, para mostrar o uso ----

/** Corpo em anéis ao longo do x: [x, raio]. `sides` 6 é o lápis sextavado. */
function spindle(rings: [number, number][], sides: number, y: number, z: number): Shell {
  return stitch(rings.map(([x, r]) => Array.from({ length: sides }, (_, i): [number, number, number] => { const a = ((i + 0.5) / sides) * Math.PI * 2; return [x, y + Math.cos(a) * r, z + Math.sin(a) * r]; })), false);
}
export const turnedPart = (part: string, hex: SlabColor, shell: Shell): Slab => ({ part, color: hex, region: [], z0: 0, z1: 1, shell: () => shell });
export function pencilGhost(from: number, to: number, r: number, z: number, eraser: boolean): BuiltObject {
  const hex = r / Math.cos(Math.PI / 6);
  return {
    name: "Lápis",
    slabs: [
      ...(eraser ? [turnedPart("Borracha", "#EE8C98", spindle([[from - 15, r * 0.72], [from - 14, r * 0.94], [from - 7, r * 0.94]], 32, 0, z)), turnedPart("Metal", "#C9CDD4", spindle([[from - 7.2, r * 0.98], [from - 5, r * 1.02], [from - 3, r * 0.98], [from, r * 1.02]], 32, 0, z))] : []),
      turnedPart("Lápis", "#2A2D3A", spindle([[from, hex], [to - 17, hex]], 6, 0, z)),
      turnedPart("Madeira", "#E7C79C", spindle([[to - 17, hex * 0.99], [to - 4.4, hex * 0.27]], 6, 0, z)),
      turnedPart("Grafite", "#3A3D46", spindle([[to - 4.4, hex * 0.27], [to, 0.25]], 12, 0, z)),
    ],
  };
}

/** A região em camadas, com um furo deitado ao longo do x, de `from` a `to`. É a escada que o fatiador faria. */
export function bored(part: string, tone: SlabColor, region: Poly[], z0: number, z1: number, bore: { r: number; z: number; from: number; to: number }): Slab[] {
  const slabs: Slab[] = [];
  const cuts = [z0, bore.z - bore.r, bore.z + bore.r, z1].filter((z) => z >= z0 && z <= z1);
  const add = (a: number, b: number, half: number) => b - a > 0.01 && slabs.push({ part, color: tone, region: half > 0 ? subtract(region, [rect(bore.from, -half, bore.to, half)]) : region, z0: a, z1: b });
  add(cuts[0], cuts[1], 0);
  const steps = Math.max(4, Math.round((bore.r * 2) / 0.4));
  for (let i = 0; i < steps; i++) {
    const [a, b] = [bore.z - bore.r + (i * bore.r * 2) / steps, bore.z - bore.r + ((i + 1) * bore.r * 2) / steps];
    add(Math.max(a, z0), Math.min(b, z1), Math.sqrt(Math.max(0, bore.r ** 2 - ((a + b) / 2 - bore.z) ** 2)));
  }
  add(cuts[2], cuts[3], 0);
  return slabs;
}

// ---- Ponteira de lápis ----

const TOPPERS = { contour: "Contorno do nome", ...EDGES } as const;
/** Figura e nome lado a lado, juntos no meio, qualquer que seja o tamanho do nome. */
export function pair(text: string, icon: string, y: number, width: number, high: number, side: number): DesignObject[] {
  const gap = side * 0.3;
  const size = fitText(text, icon ? width - side - gap : width, high);
  if (!icon) return [textAt(FREDOKA, text, 0, y, size)];
  const long = Math.min(width - side - gap, likely(text, size));
  const from = -(side + gap + long) / 2;
  return [iconAt(icon, from + side / 2, y, side), textAt(FREDOKA, text, from + side + gap + long / 2, y, size)];
}
const topperText = (text: string, icon: string) => pair(text, icon, 0, 60, 13, 13.4);
const topper = (label: string, icon: string): DesignPreset => ({ key: label, label, objects: ({ text }) => topperText(text, icon) });

export const pencilTopper: StudioModel = {
  label: "Ponteira de lápis com nome",
  summary: "O nome corre ao longo do lápis. Encaixa na ponta de trás e serve em caneta fina também.",
  formats: null,
  usesBorder: false,
  styled: true,
  patternOn: "a",
  elevation: 0.42,
  azimuth: -0.24,
  canvas: 90,
  maxNames: CLASSROOM,
  presets: { size: 60, keep: () => false, own: [topper("Só o nome", ""), topper("Estrela", "star"), topper("Coração", "heart"), topper("Foguete", "rocket"), topper("Borboleta", "butterfly"), topper("Flor", "flower"), topper("Patinha", "paw"), topper("Bola", "ball"), topper("Coroa", "crown"), topper("Raio", "bolt")] },
  defaults: {
    body: "contour", pencil: 7.4, loose: 0.3, wall: 1.4, relief: 1.2, closed: false, ghost: true, ...PATTERN_DEFAULTS,
    colorA: "#F0558C", colorB: "#FFFFFF", colorC: "#FFD1E0", colorP: "#F985AE",
  },
  groups: [
    {
      label: "Ponteira",
      open: true,
      fields: [
        choice("body", "Formato", art(TOPPERS, (kind) => (kind === "contour" ? offset(objectOutline(textAt(NUMBER_FONT, "Ana", 0, 0, 12)), 2) : band(kind, 44, 14, 3).plate))),
        { kind: "toggle", key: "closed", label: "Fechar atrás", hint: "Fechada, esconde a ponta do lápis. Aberta, desliza até onde quiser e a borracha fica de fora." },
        { kind: "toggle", key: "ghost", label: "Mostrar o lápis", hint: "Só na tela." },
      ],
    },
    { label: "Cores", open: true, fields: [tones, color("colorA", "Corpo", "O bloco atrás do nome."), color("colorB", "Nome", "Letras e figura."), color("colorC", "Espinhos", "A crista do Dino.", (params) => params.body === "dino")] },
    {
      label: "Encaixe",
      open: true,
      fields: [
        field("pencil", "Grossura do lápis", [6, 12, 0.1], "Comum: 7,4 mm. Triangular grosso, de criança pequena: 10 mm."),
        field("loose", "Folga", [0, 0.8, 0.05], "Caiu? Diminua. Não entrou? Aumente."),
        field("wall", "Parede", [1, 2.4, 0.1]),
        field("relief", "Altura do nome", [0.4, 2.4, 0.2]),
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 60 }, objects: topperText(text, "star"), border: noBorder }),
  rename: renameBeside(42.6, 13),
  printNotes: ["Imprime deitada, com o nome para cima. " + NO_SUPPORT, CLASS, "Antes da turma inteira, imprima uma e prove no lápis.", SMALL],
  build(wanted, params): Built {
    const design = snug(wanted, 74);
    const drawn = designRegion(design);
    const r = (num(params, "pencil") + num(params, "loose")) / 2;
    const [wall, rise] = [num(params, "wall"), num(params, "relief")];
    const T = r * 2 + wall * 2;
    const box = boundsOf(drawn) ?? { minX: -20, maxX: 20, minY: -5, maxY: 5 };
    const [w, mid] = [box.maxX - box.minX, (box.minX + box.maxX) / 2];
    const kind = String(params.body);
    const least = r * 2 + wall * 2.2;
    const spine = rr(w + 3.4, least, 2.4, mid, 0);
    const made = kind === "contour" ? { plate: soft(fillHoles(unite(offset(drawn, 2), spine)), 1.2, 2), trim: [] as Poly[] } : (() => { const one = band(kind, w + 8, Math.max(least, box.maxY - box.minY + 5), 3.2); return { plate: moved(one.plate, mid, 0), trim: moved(one.trim, mid, 0) }; })();
    // O corpo se repete em dezenas de camadas por causa do furo: ponto à toa aqui pesa muito no arquivo.
    const plate = lighten(made.plate, 0.03);
    const kept = intersect(drawn, offset(plate, -0.5));
    const whole = boundsOf(plate)!;
    const closed = on(params, "closed");
    const bore = { r, z: T / 2, from: closed ? whole.minX + 3 : whole.minX - 1, to: whole.maxX + 1 };
    const print = patternRegion(subtract(offset(plate, -1), offset([...kept, ...made.trim], 0.8)), params, kept);
    const slabs = clean([
      { part: "Corpo", color: "a", region: offset(plate, -0.3), z0: 0, z1: 0.4 },
      ...bored("Corpo", "a", plate, 0.4, T - (made.trim.length ? 0.8 : 0), bore),
      ...(made.trim.length ? [{ part: "Corpo", color: "a", region: subtract(plate, made.trim), z0: T - 0.8, z1: T } as Slab, { part: "Espinhos", color: "c", region: made.trim, z0: T - 0.8, z1: T } as Slab] : []),
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      ...paint("Nome", kept, T, T + rise, design),
    ] as Slab[]);
    return {
      objects: [{ name: "Ponteira", slabs }],
      ghosts: on(params, "ghost") ? [pencilGhost(closed ? bore.from + 0.2 : whole.minX - 2, whole.maxX + 74, num(params, "pencil") / 2, T / 2, !closed)] : [],
      warnings: drawn.length ? cutWarning(drawn, kept) : [EMPTY],
      ground: whole.minY,
      size: { width: whole.maxX - whole.minX, height: whole.maxY - whole.minY, depth: T + rise },
      thumb: slabs.slice(-6),
      flat: [
        { part: "Corpo", color: "a", region: plate, z0: 0, z1: 1 },
        { part: "Espinhos", color: "c", region: made.trim, z0: 1, z1: 1.2 },
        { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.5 },
        ...paint("Nome", kept, 1, 2, design),
      ],
    };
  },
};

// ---- Régua com nome ----

const RULERS = { pencil: "Lápis", ...EDGES } as const;
/** Faixa de baixo da régua, mais fina, com os riscos e os números. */
const SHELF = 11.6;
const CUTOUTS = ["circle", "square", "triangle", "heart", "star"] as const;
function rulerShape(kind: string, long: number, H: number) {
  const [left, W] = [-long / 2, long + 14];
  if (kind === "pencil") {
    const [a, b, tip] = [left - 5, long / 2 + 3, long / 2 + 21];
    const plate = soft([normalize([[a, 0], [b, 0], [tip, H * 0.5], [b, H], [a, H]])], 1.6, 0);
    const box = (x0: number, x1: number) => intersect(plate, [rect(x0, SHELF, x1, H + 1)]);
    return { plate, upper: box(a - 1, b), parts: [{ part: "Borracha", tone: "c" as SlabColor, region: box(a - 1, a + 11) }, { part: "Metal", tone: "#C3C8D2" as SlabColor, region: box(a + 11.4, a + 16) }, { part: "Madeira", tone: "#EBCB9A" as SlabColor, region: subtract(intersect(plate, [rect(b, -1, tip, H + 1)]), [rect(tip - 7, -1, tip + 1, H + 1)]) }, { part: "Ponta", tone: "b" as SlabColor, region: intersect(plate, [rect(tip - 7, -1, tip + 1, H + 1)]) }], panel: box(a + 17, b - 1), trim: [] as Poly[] };
  }
  const one = band(kind, W, H, 4);
  const plate = moved(one.plate, 0, H / 2);
  const upper = subtract(plate, [rect(-W, -1, W, SHELF)]);
  return { plate, upper, parts: [], panel: offset(upper, -1), trim: moved(one.trim, 0, H / 2) };
}
const rulerText = (text: string, icon: string) => pair(text, icon, 24.2, 112, 16.5, 16.5);
const ruled = (label: string, icon: string): DesignPreset => ({ key: label, label, objects: ({ text }) => rulerText(text, icon) });

export const nameRuler: StudioModel = {
  label: "Régua com nome",
  summary: "Milímetros de verdade, nome em relevo, fenda para sublinhar e formas para contornar.",
  formats: null,
  usesBorder: false,
  styled: true,
  patternOn: "a",
  elevation: 0.3,
  azimuth: -0.18,
  canvas: 200,
  maxNames: 20,
  place: { key: "shapes", at: { true: [0.62, -32, 9.2] } },
  presets: { size: 120, x: 0, keep: () => false, own: [ruled("Estrela", "star"), ruled("Foguete", "rocket"), ruled("Borboleta", "butterfly"), ruled("Livro", "book"), ruled("Patinha", "paw"), ruled("Coroa", "crown"), ruled("Bola", "ball"), ruled("Só o nome", "")] },
  defaults: {
    body: "pencil", length: "15", height: 36, slot: false, shapes: false, millimeters: true, depth: 2.4, ...PATTERN_DEFAULTS,
    colorA: "#FFC93C", colorB: "#2B2350", colorC: "#FF6B6B", colorP: "#FFE08A",
  },
  groups: [
    {
      label: "Régua",
      open: true,
      fields: [
        choice("body", "Formato", art(RULERS, (kind) => rulerShape(kind, 90, 30).plate)),
        choice("length", "Comprimento", { "10": "10 cm", "15": "15 cm", "20": "20 cm" }, { hint: "A de 20 cm pede mesa de 256 mm." }),
        { kind: "toggle", key: "shapes", label: "Formas para contornar", hint: "Círculo, quadrado, triângulo, coração e estrela vazados." },
        { kind: "toggle", key: "slot", label: "Fenda para sublinhar", hint: "A ponta do lápis corre dentro dela." },
        { kind: "toggle", key: "millimeters", label: "Riscos de milímetro", hint: "Desligue para criança pequena: ficam só os centímetros e meios." },
      ],
    },
    { label: "Cores", open: true, fields: [tones, color("colorA", "Régua"), color("colorB", "Nome e números", "Também os riscos e a ponta do lápis."), color("colorC", "Detalhe", "A borracha do lápis ou a crista do Dino.", (params) => params.body === "pencil" || params.body === "dino")] },
    { label: "Medidas", fields: [field("height", "Altura", [32, 46, 1]), field("depth", "Espessura", [2, 3.6, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 120 }, objects: rulerText(text, "star"), border: noBorder }),
  rename: renameBeside(90.6, 16.5),
  printNotes: ["A beira da régua é mais fina que o resto, para o risco encostar no papel.", "Plástico encolhe um pouco ao esfriar: confira com uma régua comum antes de vender. Em PLA a diferença costuma ficar abaixo de meio milímetro.", "Na primeira camada, ligue a compensação de pé de elefante da sua impressora.", NO_SUPPORT],
  build(wanted, params): Built {
    const design = snug(wanted, 118);
    const cm = Number(params.length);
    const [long, H, T] = [cm * 10, num(params, "height"), num(params, "depth")];
    const kind = String(params.body);
    const { plate, parts, panel, trim } = rulerShape(kind, long, H);
    const left = -long / 2;
    const low = T - 0.8;
    const slot = on(params, "slot") ? rr(long - 6, 2.6, 1.2, 0, SHELF + 3.4) : [];
    // As formas ocupam a metade da direita; em régua curta entram menos.
    const room = { from: cm === 10 ? 12 : 4, to: long / 2 + (kind === "pencil" ? -1 : 2) };
    const count = cm === 10 ? 2 : CUTOUTS.length;
    const each = Math.min(17, H - SHELF - (slot.length ? 8 : 3.4) - 1, (room.to - room.from) / count - 1.4);
    const midY = (SHELF + (slot.length ? 6 : 0.6) + H) / 2;
    const holes = on(params, "shapes") ? CUTOUTS.slice(0, count).flatMap((one, i) => fitted(shape(one), each - 2, each - 2, room.to - (count - i - 0.5) * ((room.to - room.from) / count), midY)) : [];
    const open = [...slot, ...holes];
    const drawn = designRegion(design);
    // O nome sobe com a régua e, se não couber no que as formas e a borracha deixam livre, encolhe até caber.
    const raised = moved(drawn, 0, midY - (SHELF + 0.6 + 36) / 2);
    const [space, taken] = [boundsOf(offset(panel, -1.4))!, boundsOf(raised)];
    const edge = holes.length ? room.from - 1 : space.maxX;
    const fits = !taken || (taken.minX >= space.minX && taken.maxX <= edge && taken.minY >= space.minY && taken.maxY <= H - 1.4);
    const shifted = fits ? raised : fitted(raised, Math.min(edge - space.minX, taken.maxX - taken.minX), Math.min(H - 1.4 - space.minY - (slot.length ? 5 : 0), taken.maxY - taken.minY), taken.minX >= space.minX && taken.maxX <= edge ? (taken.minX + taken.maxX) / 2 : (space.minX + edge) / 2, midY);
    const kept = subtract(intersect(shifted, offset(panel, -0.6)), offset(open, 1));
    const ticks: Poly[] = [];
    for (let mm = 0; mm <= long; mm++) {
      const [big, half] = [mm % 10 === 0, mm % 5 === 0];
      if (!half && !on(params, "millimeters")) continue;
      const w = big ? 0.6 : 0.44;
      ticks.push(rect(left + mm - w / 2, 0.5, left + mm + w / 2, big ? 6.2 : half ? 4.8 : 3.4));
    }
    const digits = Array.from({ length: cm + 1 }, (_, i) => figure(String(i), 3.5, left + i * 10, 8.7)).flat();
    const colored = parts.map((one) => ({ ...one, region: subtract(one.region, offset(open, 0.01)) }));
    const cover = [...colored.flatMap((one) => one.region), ...trim];
    const print = patternRegion(subtract(panel, offset([...kept, ...cover, ...open], 0.9)), params, kept);
    const solid = subtract(plate, open);
    const slabs = clean([
      { part: "Régua", color: "a", region: offset(solid, -0.25), z0: 0, z1: 0.4 },
      { part: "Régua", color: "a", region: solid, z0: 0.4, z1: low },
      { part: "Régua", color: "a", region: subtract(subtract(solid, [rect(-300, -1, kind === "pencil" ? long / 2 + 3 : 300, SHELF)]), cover), z0: low, z1: T },
      ...colored.map((one): Slab => ({ part: one.part, color: one.tone, region: one.region, z0: low, z1: T })),
      { part: "Espinhos", color: "c", region: trim, z0: low, z1: T },
      { part: "Escala", color: "b", region: intersect([...ticks, ...digits], plate), z0: low, z1: low + 0.4 },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      ...paint("Nome", kept, T, T + 0.8, design),
    ] as Slab[]);
    const whole = boundsOf(plate)!;
    return {
      objects: [{ name: "Régua", slabs, print: { brim: false } }],
      warnings: drawn.length ? cutWarning(shifted, kept) : [],
      ground: whole.minY,
      flat: slabs,
    };
  },
};

// ---- Garrafinha ----

const BOTTLES = { strap: "Cinta que abraça", loop: "Passador" } as const;
const BADGES = { ...EDGES } as const;
/** Furo de chave: a cabeça do botão entra na parte larga e trava na estreita. `out` é o lado da ponta da cinta. */
const keyhole = (x: number, out: 1 | -1): Poly[] => union([...circle(8.6, x - out * 4.6, 0), ...circle(5.4, x + out * 1.6, 0), rect(Math.min(x - out * 4.6, x + out * 1.6), -2.7, Math.max(x - out * 4.6, x + out * 1.6), 2.7)]);
const bottleText = (text: string, icon: string) => pair(text, icon, 0, 64, 13, 14);
const drink = (label: string, icon: string): DesignPreset => ({ key: label, label, objects: ({ text }) => bottleText(text, icon) });
/** Garrafa de mentira: [altura, raio]. */
const bottle = (R: number): [number, number][] => [[-54, R - 5], [-52, R - 1], [-47, R], [38, R], [50, R - 3], [58, R - 12], [60, R - 13]];
export const standing = (rings: [number, number][], sides = 72): Shell => stitch(rings.map(([z, r]) => Array.from({ length: sides }, (_, i): [number, number, number] => { const a = (i / sides) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, z]; })), false);

export const bottleTag: StudioModel = {
  label: "Identificador de garrafinha",
  summary: "Cinta com o nome que abraça a garrafa e fecha com botão, ou passador para elástico e alça.",
  formats: null,
  usesBorder: false,
  styled: true,
  patternOn: "a",
  elevation: 0.16,
  azimuth: -0.12,
  canvas: 180,
  maxNames: CLASSROOM,
  presets: { size: 80, keep: () => false, own: [drink("Estrela", "star"), drink("Foguete", "rocket"), drink("Borboleta", "butterfly"), drink("Coração", "heart"), drink("Folha", "leaf"), drink("Patinha", "paw"), drink("Bola", "ball"), drink("Só o nome", "")] },
  defaults: {
    kind: "strap", body: "clouds", bottle: 70, height: 26, depth: 1.2, relief: 0.6, slot: 22, ghost: true, ...PATTERN_DEFAULTS, patternHeight: 0.2,
    colorA: "#3E9BE0", colorB: "#FFFFFF", colorC: "#FFD34E", colorP: "#7FC1F0",
  },
  groups: [
    {
      label: "Identificador",
      open: true,
      fields: [
        choice("kind", "Como prende", BOTTLES, { hint: "O passador recebe elástico, velcro ou a alça da lancheira." }),
        choice("body", "Formato", art(BADGES, (kind) => band(kind, 50, 18, 3).plate)),
        field("bottle", "Diâmetro da garrafa", [55, 92, 1], "Meça a volta com uma fita e divida por 3,14. A cinta ainda regula 9 mm para mais ou para menos.", { when: (params) => params.kind === "strap" }),
        field("slot", "Largura do elástico", [10, 30, 1], "", { when: (params) => params.kind === "loop" }),
        { kind: "toggle", key: "ghost", label: "Mostrar na garrafa", hint: "Só na tela.", when: (params) => params.kind === "strap" },
      ],
    },
    { label: "Cores", open: true, fields: [tones, color("colorA", "Cinta"), color("colorB", "Nome", "Letras e figura."), color("colorC", "Botões", "Os botões da cinta, o filete do passador ou a crista do Dino.")] },
    { label: "Medidas", fields: [field("height", "Altura", [20, 40, 1]), field("depth", "Espessura da cinta", [0.8, 1.8, 0.2], "Fina dobra melhor.", { when: (params) => params.kind === "strap" }), field("relief", "Altura do nome", [0.4, 1.2, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 80 }, objects: bottleText(text, "star"), border: noBorder }),
  rename: renameBeside(45.8, 13),
  printNotes: ["A cinta imprime plana, em duas tiras, e curva na mão. TPU é o ideal; PETG serve. PLA pode trincar com o tempo.", "Para fechar: passe a cabeça do botão pela parte larga do furo e puxe até travar na estreita.", "Lave à mão. Água quente e lava-louças deformam o plástico.", CLASS, SMALL, NO_SUPPORT],
  build(wanted, params): Built {
    const design = snug(wanted, 64);
    const drawn = designRegion(design);
    const [h, rise] = [num(params, "height"), num(params, "relief")];
    const kind = String(params.body);
    const strap = params.kind === "strap";
    const bottleR = num(params, "bottle") / 2;
    const T = strap ? num(params, "depth") : 2.4;
    if (!strap) {
      const opening = num(params, "slot");
      const box = boundsOf(drawn) ?? { minX: -20, maxX: 20, minY: 0, maxY: 0 };
      const W = Math.max(62, Math.max(-box.minX, box.maxX) * 2 + 26);
      const H = Math.max(h, opening + 9);
      const { plate, trim } = band(kind, W, H, 5);
      const slots = [-1, 1].flatMap((side) => rr(4.4, opening, 2, side * (W / 2 - 6.4), 0));
      const lines = [-1, 1].flatMap((side) => rr(W - 34, 1.2, 0.55, 0, side * (H / 2 - 3.4)));
      const kept = subtract(intersect(drawn, offset(plate, -1)), offset(slots, 1));
      const solid = subtract(plate, slots);
      const deco = subtract(lines, offset(kept, 0.8));
      const print = patternRegion(subtract(offset(plate, -1.4), offset([...kept, ...trim, ...slots, ...deco], 0.8)), params, kept);
      const slabs = clean([
        ...sheet("Passador", "a", solid, 0, T - 0.6, { edge: 0 }),
        { part: "Passador", color: "a", region: subtract(solid, trim), z0: T - 0.6, z1: T },
        { part: "Espinhos", color: "c", region: trim, z0: T - 0.6, z1: T },
        { part: "Filete", color: "c", region: deco, z0: T, z1: T + rise },
        { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
        ...paint("Nome", kept, T, T + rise, design),
      ] as Slab[]);
      return { objects: [{ name: "Passador", slabs }], warnings: drawn.length ? cutWarning(drawn, kept) : [EMPTY], ground: boundsOf(plate)!.minY };
    }
    // A volta inteira, medida no meio da espessura. A frente leva pouco mais da metade.
    const around = Math.PI * (bottleR * 2 + T);
    const F = Math.min(168, Math.max(96, around * 0.56));
    const link = F / 2 - 7;
    const tail = 14;
    const badge = band(kind, F - 38, h, 5);
    const front = soft(unite(badge.plate, rr(F, tail, 6.4)), 1.6, 3);
    const kept = intersect(drawn, offset(badge.plate, -1));
    const trim = badge.trim;
    const print = patternRegion(subtract(offset(badge.plate, -1.4), offset([...kept, ...trim], 0.8)), params, kept);
    const buttons = (d: number) => [-link, link].flatMap((x) => circle(d, x, 0));
    const frontSlabs: Slab[] = [
      { part: "Frente", color: "a", region: subtract(front, trim), z0: 0, z1: T },
      { part: "Espinhos", color: "c", region: trim, z0: 0, z1: T },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      ...paint("Nome", kept, T, T + rise, design),
      { part: "Botões", color: "c", region: buttons(4.8), z0: T, z1: T * 2 + 0.4 },
      ...[5.5, 6.2, 6.9, 7.6].map((d, i): Slab => ({ part: "Botões", color: "c", region: buttons(d), z0: T * 2 + 0.4 + i * 0.2, z1: T * 2 + 0.6 + i * 0.2 })),
      { part: "Botões", color: "c", region: buttons(7.8), z0: T * 2 + 1.2, z1: T * 2 + 1.8 },
    ];
    const half = (around - link * 2) / 2;
    const spots = [-1, 0, 1].map((k) => half + k * 14.2);
    const B = (half + 14.2 + 7.2) * 2;
    const holes = spots.flatMap((x) => [...keyhole(x, 1), ...keyhole(-x, -1)]);
    const back = subtract(rr(B, tail, 6.4), holes);
    const backSlabs: Slab[] = [{ part: "Trás", color: "a", region: back, z0: 0, z1: T }];
    const show = on(params, "ghost");
    // Na garrafa, a tira de trás passa por cima das pontas da frente.
    const bent = (slab: Slab, shift: number, lift: number): Slab => ({ ...slab, region: moved(slab.region, shift, 0), z0: slab.z0 + lift, z1: slab.z1 + lift, wrap: { radius: bottleR } });
    const R2 = bottleR * Math.PI;
    const scale = (around - 0) / (bottleR * 2 * Math.PI);
    const worn = clean([...frontSlabs.map((slab) => bent({ ...slab, region: slab.region }, 0, 0.1)), ...backSlabs.map((slab) => bent(slab, R2 * scale - (scale - 1) * R2, T + 0.2))]);
    const spare = boundsOf(front)!;
    return {
      objects: [
        { name: "Frente", slabs: clean(frontSlabs), hidden: show },
        { name: "Trás", slabs: clean(backSlabs), hidden: show, ...(show ? {} : { lay: undefined }) },
      ].map((object, i) => (i === 1 && !show ? { ...object, slabs: object.slabs.map((slab) => ({ ...slab, region: moved(slab.region, 0, spare.minY - tail / 2 - 5) })) } : object)),
      ghosts: show
        ? [
            { name: "Cinta", lay: { y: 0, z: 0 }, slabs: worn },
            { name: "Garrafa", lay: { y: 0, z: 0 }, slabs: [turnedPart("Garrafa", "#D7E6EE", standing(bottle(bottleR))), turnedPart("Tampa", "c", standing([[58, bottleR - 11], [59, bottleR - 9.4], [78, bottleR - 9.4], [80.5, bottleR - 11.4]])), turnedPart("Bico", "#D7E6EE", standing([[80, 8], [90, 7], [92, 5.6]]))] },
          ]
        : [],
      warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(B > 176 ? ["A tira de trás passa da mesa de 180 mm. Use a de 256 mm ou gire a peça no fatiador."] : [])],
      ground: show ? -54 : spare.minY - tail - 5,
      largest: { width: Math.max(F, B), height: h },
      ...(show ? { size: { width: F, height: spare.maxY - spare.minY, depth: T + rise } } : {}),
      flat: frontSlabs,
      thumb: frontSlabs,
    };
  },
};

// ---- Separador de matéria ----

const DIVIDERS = { tab: "Aba", cloud: "Nuvem", book: "Livro", dino: "Dino", pencil: "Lápis" } as const;
/** O corpo mede 44 mm de largura; a aba do nome sai no alto e o bolso segura a folha. */
function dividerShape(kind: string, H: number): { plate: Poly[]; trim: Poly[] } {
  const [w, top] = [46, H / 2];
  const body = rr(w, H, 5);
  if (kind === "cloud") return { plate: soft(unite(body, [...circle(20, -15, top - 5), ...circle(27, 1, top - 3), ...circle(18, 16, top - 5)]), 1, 1.6), trim: [] };
  if (kind === "dino") {
    const one = band("dino", w, H, 5);
    return { plate: one.plate, trim: one.trim };
  }
  if (kind === "book") {
    const cover = [twin([[0, top - 1.6], [7, top + 1.8], [15, top + 2], [23, top - 1.6], [23, top - 1.6], [23, 0], [23, 0], [23, -top], [23, -top], [0, -top]])];
    return { plate: soft(unite(intersect(body, [rect(-40, -80, 40, 0)]), cover), 1.2), trim: [] };
  }
  if (kind === "pencil") {
    const nib = [normalize([[-w / 2, 0], [w / 2, 0], [w / 2, top - 1], [4, top + 16], [-4, top + 16], [-w / 2, top - 1]])];
    const plate = soft(unite(intersect(body, [rect(-40, -80, 40, 1)]), nib), 2, 0);
    return { plate, trim: intersect(plate, [rect(-20, top + 11, 20, top + 30)]) };
  }
  return { plate: soft(unite(body, rr(30, 9, 4, 0, top + 1)), 1.6, 2.4), trim: [] };
}
/** Ícone que cabe num quadrado de lado `side`: a medida de um ícone é a largura, e há os compridos. */
export const iconIn = (icon: string, x: number, y: number, side: number) => { const box = boundsOf(iconOutline(icon)); return iconAt(icon, x, y, side * Math.min(1, box ? (box.maxX - box.minX) / (box.maxY - box.minY) : 1)); };
export const subjectText = (text: string, icon: string): DesignObject[] => [textAt(LILITA, text.toLocaleUpperCase("pt-BR"), 0, 25.6, fitText(text, 33, 8.6)), ...(icon ? [iconIn(icon, 0, -6.4, 17)] : [])];
export const SUBJECTS: Record<string, [text: string, icon: string]> = { Português: ["Português", "book"], Matemática: ["Matemática", "ruler"], História: ["História", "crown"], Geografia: ["Geografia", "planet"], Ciências: ["Ciências", "butterfly"], Inglês: ["Inglês", "star"], Arte: ["Arte", "palette"], "Educação Física": ["Ed. Física", "ball"], Música: ["Música", "note"], Informática: ["Informática", "laptop"] };

export const subjectClip: StudioModel = {
  label: "Separador de matéria",
  summary: "Prende na folha sem furar e marca onde começa cada matéria do caderno ou fichário.",
  formats: null,
  usesBorder: false,
  styled: true,
  patternOn: "a",
  elevation: 0.14,
  azimuth: -0.25,
  canvas: 90,
  maxNames: CLASSROOM,
  keepsFirstFont: true,
  presets: { size: 46, keep: () => false, own: Object.entries(SUBJECTS).map(([label, [text, icon]]) => ({ key: label, label, objects: () => subjectText(text, icon) })) },
  defaults: {
    body: "tab", height: 66, depth: 1.6, relief: 0.8, line: true, badge: true, ...PATTERN_DEFAULTS,
    colorA: "#2FB59B", colorB: "#FFFFFF", colorC: "#FF8A5C", colorP: "#74D2BF",
  },
  groups: [
    { label: "Separador", open: true, fields: [choice("body", "Formato", art(DIVIDERS, (kind) => dividerShape(kind, 60).plate)), { kind: "toggle", key: "line", label: "Filete embaixo do nome" }, { kind: "toggle", key: "badge", label: "Círculo atrás da figura" }] },
    { label: "Cores", open: true, fields: [tones, color("colorA", "Fundo"), color("colorB", "Nome", "Letras e figura."), color("colorC", "Detalhe", "O filete, a ponta do lápis ou a crista do Dino.")] },
    { label: "Medidas", fields: [field("height", "Altura", [56, 90, 1]), field("depth", "Espessura", [1.2, 2.4, 0.2]), field("relief", "Altura do relevo", [0.4, 1.6, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "portrait", size: 46 }, objects: subjectText(text, SUBJECTS[text]?.[1] ?? "book"), border: noBorder }),
  rename: (design, name) => {
    const known = Object.values(SUBJECTS).find(([text]) => text.toLowerCase() === name.trim().toLowerCase());
    return { ...design, objects: design.objects.map((object, i) => (object.kind === "text" && i === design.objects.findIndex((one) => one.kind === "text") ? { ...object, text: name.toLocaleUpperCase("pt-BR"), size: fitText(name, 33, 8.6) } : known && object.kind === "icon" ? { ...object, icon: known[1], size: (iconIn(known[1], 0, 0, 17) as { size: number }).size } : object)) };
  },
  printNotes: ["Em “Vários nomes de uma vez”, escreva as matérias: cada uma sai com a figura dela.", "A folha entra por trás da lingueta do meio.", "PETG dobra sem marcar; PLA serve para poucas folhas.", NO_SUPPORT],
  build(wanted, params): Built {
    const design = snug(wanted, 38);
    const drawn = designRegion(design);
    const [H, T, rise] = [num(params, "height"), num(params, "depth"), num(params, "relief")];
    const { plate, trim } = dividerShape(String(params.body), H);
    // Lingueta: um corte em U, aberto em cima, que deixa a folha passar.
    const [w, head, foot] = [31, H / 2 - 19.4, -H / 2 + 6];
    const tongue = rr(w, head - foot + 10, 5, 0, (head + 10 + foot) / 2);
    const cut = intersect(subtract(tongue, offset(tongue, -1.6)), [rect(-40, -80, 40, head)]);
    const ends = [-1, 1].flatMap((side) => circle(3, side * (w / 2 - 0.8), head));
    const opening = unite(cut, ends);
    const solid = subtract(plate, opening);
    const lineAt = on(params, "line") ? rr(34, 1.3, 0.6, 0, head + 4) : [];
    const kept = intersect(drawn, offset(solid, -0.6));
    const line = subtract(lineAt, offset(kept, 0.7));
    const icon = design.objects.find((object) => object.kind === "icon");
    const badge = on(params, "badge") && icon ? subtract(intersect(circle(25, icon.x, icon.y), offset(solid, -0.8)), kept) : [];
    const print = patternRegion(subtract(offset(solid, -1.2), offset([...kept, ...trim, ...line, ...badge], 0.8)), params, kept);
    const slabs = clean([
      { part: "Fundo", color: "a", region: offset(solid, -0.2), z0: 0, z1: 0.4 },
      { part: "Fundo", color: "a", region: solid, z0: 0.4, z1: T },
      { part: "Detalhe", color: "c", region: [...trim, ...line, ...badge], z0: T, z1: T + rise * 0.75 },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      ...paint("Nome", kept, T, T + rise, design),
    ] as Slab[]);
    return { objects: [{ name: "Separador", slabs }], warnings: drawn.length ? cutWarning(drawn, kept) : [EMPTY], ground: boundsOf(plate)!.minY };
  },
};

// ---- Carimbo de caderno ----

const FACES = { circle: "Redondo", scallop: "Ondulado", heart: "Coração", star: "Estrela", cloud: "Nuvem", square: "Quadrado" } as const;
const GRIPS = { pencil: "Lápis", crayon: "Giz de cera", knob: "Pegador redondo" } as const;
const PIN = { r: 4, long: 9, seat: 5 };
export const praise = (text: string, icon: string, teacher: string, size = 40): DesignObject[] => [
  { ...textAt(FREDOKA, text, 0, size * 0.33, Math.min(7.2, 76 / ([...text].length + 2)), { arc: size * 0.33 }) },
  iconAt(icon, 0, -size * 0.005, size * 0.38),
  ...(teacher ? [textAt(FREDOKA, teacher, 0, -size * 0.335, Math.min(5.4, 50 / ([...teacher].length + 2)), { arc: -size * 0.335 })] : []),
];
const mark = (label: string, icon: string): DesignPreset => ({ key: label, label, objects: ({ text }) => praise(label.toLocaleUpperCase("pt-BR"), icon, text) });

/** Anéis do cabo, de baixo para cima: altura, raio e de quantos lados. */
function grip(kind: string, long: number, tall: number): Slab[] {
  const at = (part: string, tone: SlabColor, rings: [number, number][], sides = 64): Slab => ({ ...turnedPart(part, tone, bore(rings, sides)), part });
  /** O primeiro trecho leva o furo do pino por baixo. */
  const bore = (rings: [number, number][], sides: number): Shell => {
    if (rings[0][0] !== 0) return standing(rings, sides);
    const ring = (z: number, r: number) => Array.from({ length: sides }, (_, i): [number, number, number] => { const a = (i / sides) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, z]; });
    return stitch([ring(PIN.seat, PIN.r + 0.15), ring(0, PIN.r + 0.15), ...rings.map(([z, r]) => ring(z, r))], false);
  };
  const R = long / 2;
  if (kind === "knob") return [at("Cabo", "a", [[0, R - 0.4], [0.5, R], [5, R], [9, R * 0.66], [tall * 0.45, R * 0.56], [tall * 0.62, R * 0.72], [tall * 0.74, R * 0.98], [tall * 0.84, R * 1.02], [tall * 0.93, R * 0.86], [tall * 0.985, R * 0.5], [tall, R * 0.2]], 72)];
  if (kind === "crayon") {
    return [
      at("Cabo", "a", [[0, R - 0.4], [0.5, R], [8, R]]),
      at("Faixa", "b", [[8, R], [10.4, R]]),
      at("Cabo", "a", [[10.4, R], [tall - 20, R]]),
      at("Faixa", "b", [[tall - 20, R], [tall - 17.6, R]]),
      at("Cabo", "a", [[tall - 17.6, R], [tall - 13.6, R], [tall - 13, R * 0.8], [tall - 1.4, R * 0.42], [tall, R * 0.3]]),
    ];
  }
  return [
    at("Borracha", "c", [[0, R - 0.5], [0.6, R], [9, R]]),
    at("Metal", "d", [[9, R * 1.03], [10.6, R * 1.07], [12, R * 1.03], [13.4, R * 1.07], [15, R * 1.03]]),
    at("Cabo", "a", [[15, R], [tall - 17, R]], 6),
    at("Madeira", "d", [[tall - 17, R * 0.985], [tall - 5.4, R * 0.36]], 6),
    at("Ponta", "b", [[tall - 5.4, R * 0.36], [tall - 0.6, R * 0.1], [tall, R * 0.05]], 24),
  ];
}

export const teacherStamp: StudioModel = {
  label: "Carimbo da professora",
  summary: "Para corrigir caderno: recado em volta, figura no meio, o nome embaixo e um lápis de cabo.",
  formats: null,
  usesBorder: false,
  elevation: 0.5,
  azimuth: -0.4,
  canvas: 70,
  maxNames: 12,
  place: { key: "face", at: { heart: [0.68, 0, 2], star: [0.52, 0, -0.6], cloud: [0.6, 1, 0], square: [1, 0, 0], scallop: [0.94, 0, 0] } },
  presets: { size: 40, keep: () => false, own: [mark("Parabéns!", "star"), mark("Muito bem!", "heart"), mark("Visto", "book"), mark("Nota dez!", "trophy"), mark("Brilhou!", "sparkle"), mark("Continue assim", "rocket"), mark("Lição feita", "crown"), mark("Capriche mais", "flower"), mark("Que lindo!", "butterfly")] },
  defaults: { face: "circle", size: 44, rim: true, grip: "pencil", tall: 62, wide: 19, relief: 1.8, card: true, colorA: "#FFC93C", colorB: "#2B2350", colorC: "#FF6B6B", colorD: "#F0DDBB" },
  groups: [
    {
      label: "Carimbo",
      open: true,
      fields: [
        choice("face", "Formato", art(FACES, (kind) => shape(kind as "circle"))),
        field("size", "Largura", [28, 60, 1], "Confira se cabe na sua almofada."),
        { kind: "toggle", key: "rim", label: "Aro em volta" },
        { kind: "toggle", key: "card", label: "Mostrar carimbado", hint: "Só na tela." },
      ],
    },
    { label: "Cabo", open: true, fields: [choice("grip", "Formato", GRIPS), field("tall", "Altura", [45, 90, 1]), field("wide", "Grossura", [15, 26, 1])] },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD"], { Lápis: ["#FFC93C", "#2B2350", "#FF6B6B", "#F0DDBB"], Rosa: ["#F0558C", "#7A1F4A", "#FFD1E0", "#F0DDBB"], Azul: ["#3E9BE0", "#17375E", "#FFD34E", "#F0DDBB"], Verde: ["#2FA36B", "#173B2B", "#FF8A5C", "#F0DDBB"], Uva: ["#7A4FD0", "#2C1A5C", "#FFC94D", "#F0DDBB"] }),
        color("colorA", "Cabo e placa"), color("colorB", "Desenho", "O que pega a tinta, e a ponta do lápis."), color("colorC", "Borracha", "", (params) => params.grip === "pencil"), color("colorD", "Madeira e metal", "", (params) => params.grip === "pencil"),
      ],
    },
    { label: "Relevo", fields: [field("relief", "Altura do desenho", [1.2, 3, 0.2])] },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 40 }, objects: praise("PARABÉNS!", "star", text), border: noBorder }),
  rename: (design, name) => {
    const texts = design.objects.filter((object) => object.kind === "text");
    const target = texts[texts.length - 1];
    return { ...design, objects: design.objects.map((object) => (object === target && object.kind === "text" ? { ...object, text: name } : object)) };
  },
  printNotes: ["O desenho sai espelhado de propósito: carimbado, fica do lado certo.", "Imprima a placa em TPU para o carimbo mais nítido. Em PLA, passe uma lixa fina no desenho antes do primeiro uso.", "Cabo e placa se juntam pelo pino. Uma gota de cola firma.", "Camada de 0,12 mm na placa deixa as letras pequenas melhores.", NO_SUPPORT],
  build(design, params): Built {
    const size = num(params, "size");
    const s = size / 44;
    const drawnRaw = designRegion(design);
    const outline = transform(shape(String(params.face) as "circle"), size, 0, 0, 0);
    const [plateT, rise, tall] = [6.4, num(params, "relief"), num(params, "tall")];
    const face = offset(outline, on(params, "rim") ? -2 : -0.4);
    const drawn = transform(drawnRaw, s, 0, 0, 0);
    const kept = intersect(drawn, face);
    const rim = on(params, "rim") ? subtract(outline, offset(outline, -1.1)) : [];
    const relief = unite(kept, rim);
    const back = mirror(outline);
    const socket = circle((PIN.r + 0.15) * 2);
    const slabs = clean([
      { part: "Placa", color: "a", region: subtract(offset(back, -0.4), socket), z0: 0, z1: 0.4 },
      { part: "Placa", color: "a", region: subtract(back, socket), z0: 0.4, z1: PIN.seat - 0.6 },
      { part: "Placa", color: "a", region: back, z0: PIN.seat - 0.6, z1: plateT },
      { part: "Desenho", color: "b", region: mirror(relief), z0: plateT, z1: plateT + rise },
    ] as Slab[]);
    const lift = plateT + rise;
    const box = boundsOf(outline)!;
    const gap = (box.maxX - box.minX) / 2 + 22;
    const show = on(params, "card");
    const card = rr(size + 16, size + 16, 3);
    return {
      objects: [
        { name: "Carimbo", slabs, lid: { y: lift } },
        { name: "Cabo", slabs: grip(String(params.grip), num(params, "wide"), tall), lay: { y: lift, z: 0 } },
        { name: "Pino", hidden: true, slabs: clean([{ part: "Pino", color: "a", region: circle(PIN.r * 2 - 0.5), z0: 0, z1: 0.4 }, { part: "Pino", color: "a", region: circle(PIN.r * 2), z0: 0.4, z1: PIN.long - 0.4 }] as Slab[]) },
      ],
      ghosts: show ? [{ name: "Papel", shiftX: gap + 8, shiftZ: 8, lay: { y: 0, z: 0 }, slabs: [{ part: "Papel", color: "#FFFFFF", region: card, z0: 0, z1: 0.3 }, { part: "Pauta", color: "#CFE0F2", region: subtract(Array.from({ length: Math.floor((size + 8) / 8) }, (_, i) => rect(-(size + 16) / 2, -(size + 8) / 2 + 4 + i * 8, (size + 16) / 2, -(size + 8) / 2 + 4.35 + i * 8)), relief), z0: 0.3, z1: 0.34 }, { part: "Tinta", color: "b", region: relief, z0: 0.3, z1: 0.4 }] }] : [],
      warnings: drawn.length ? cutWarning(drawn, kept) : [EMPTY],
      ground: 0,
      size: { width: box.maxX - box.minX, height: lift + tall, depth: box.maxY - box.minY },
      largest: { width: box.maxX - box.minX, height: box.maxY - box.minY },
      flat: [{ part: "Placa", color: "a", region: transform(outline, 1 / s, 0, 0, 0), z0: 0, z1: 1 }, { part: "Desenho", color: "b", region: transform(relief, 1 / s, 0, 0, 0), z0: 1, z1: 2 }],
    };
  },
};

// ---- Estojo ----

const CASES = { a1mini: ["16 cm, mesa de 180 mm", 160], full: ["20 cm, lápis novo inteiro", 200] } as const;
const PULLS = { heart: "Coração", star: "Estrela", flower: "Flor", cloud: "Nuvem", moon: "Lua", round: "Redondo" } as const;
const pullOf = (kind: string): Poly[] => (kind === "round" ? circle(24) : kind === "heart" || kind === "star" || kind === "cloud" ? fitted(shape(kind), 27, 27) : fitted(fillHoles(iconOutline(kind)), 27, 27));
const caseText = (text: string, icon: string): DesignObject[] => {
  const size = fitText(text, 106, 27);
  const spots: [number, number, number, number][] = [[-59, 11, 10, 12], [-52, -13, 7.5, -14], [-66, -6, 5.5, 20], [46, 15, 7.5, -10], [50, -13, 10, 14], [59, 4, 6, -16]];
  return [textAt(PACIFICO, text, -5, 0, size), ...(icon ? spots.map(([x, y, d, turn]) => iconAt(icon, x, y, d, turn)) : [])];
};
export const PACIFICO = { name: "Pacifico", url: "/fonts/personalizados/Pacifico-Regular.ttf" };
const cased = (label: string, icon: string): DesignPreset => ({ key: label, label, objects: ({ text }) => caseText(text, icon) });

export const pencilCase: StudioModel = {
  label: "Estojo com nome",
  summary: "Tampa que desliza com o nome em relevo e um puxador de figura. Imprime sem suporte e sem parafuso.",
  formats: null,
  usesBorder: false,
  styled: true,
  patternOn: "a",
  elevation: 0.62,
  azimuth: -0.42,
  canvas: 220,
  maxNames: 4,
  presets: { size: 140, keep: () => false, own: [cased("Corações", "heart"), cased("Estrelas", "star"), cased("Flores", "flower"), cased("Foguetes", "rocket"), cased("Borboletas", "butterfly"), cased("Patinhas", "paw"), cased("Bolas", "ball"), cased("Raios", "bolt"), cased("Só o nome", "")] },
  defaults: {
    length: "a1mini", width: 62, tall: 34, pull: "heart", open: true, loose: 0.3, relief: 1.2, ...PATTERN_DEFAULTS,
    colorA: "#F0558C", colorB: "#FFFFFF", colorC: "#FFD1E0", colorP: "#F985AE",
  },
  groups: [
    {
      label: "Estojo",
      open: true,
      fields: [
        choice("length", "Comprimento", Object.fromEntries(Object.entries(CASES).map(([key, [label]]) => [key, label])), { hint: "Lápis novo mede uns 18 cm e só entra no maior, que pede mesa de 256 mm." }),
        choice("pull", "Puxador", art(PULLS, pullOf)),
        { kind: "toggle", key: "open", label: "Mostrar aberto", hint: "Só na tela." },
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorP"], TONES), color("colorA", "Tampa"), color("colorB", "Nome", "Letras e figuras."), color("colorC", "Caixa", "A caixa e o puxador.")] },
    { label: "Medidas", open: true, fields: [field("width", "Largura", [50, 90, 1]), field("tall", "Altura", [24, 60, 1]), field("loose", "Folga da tampa", [0.15, 0.6, 0.05], "Dura para correr, aumente."), field("relief", "Altura do nome", [0.4, 2, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 160 }, objects: caseText(text, "heart"), border: noBorder }),
  rename: renameBeside(106, 27),
  printNotes: ["Caixa e tampa são duas peças: cada uma pode sair de uma cor, sem AMS.", "A tampa entra pelo lado do puxador e um ressalto trava no fim.", "Com a folga padrão a tampa corre justa. Se a sua impressora sai apertada, some 0,1 mm.", NO_SUPPORT],
  build(wanted, params): Built {
    const design = snug(wanted, 108);
    const L = CASES[String(params.length) as keyof typeof CASES]?.[1] ?? 160;
    const [W, H, loose, rise] = [num(params, "width"), num(params, "tall"), num(params, "loose"), num(params, "relief")];
    const [wall, rim, floor, lidT, r] = [2, 4.2, 2, 3, 15];
    const outer = rr(L, W, r);
    const inner = offset(outer, -wall);
    /** A canaleta: larga embaixo e fechando em 45 graus, para a tampa não subir. */
    const bevel = 1.8;
    const seat = H - lidT - 0.2;
    const mouthX = L / 2 - r;
    const rail = (out: number): Poly[] => [...intersect(offset(outer, -rim + out), [rect(-L, -W, mouthX, W)]), rect(mouthX - 1, -W / 2 + rim - out, L, W / 2 - rim + out)];
    const box: Slab[] = [
      { part: "Caixa", color: "c", region: offset(outer, -0.4), z0: 0, z1: 0.4 },
      { part: "Caixa", color: "c", region: outer, z0: 0.4, z1: floor },
      { part: "Caixa", color: "c", region: subtract(outer, inner), z0: floor, z1: seat - 3 },
    ];
    // A parede engrossa em 45 graus até a borda que apoia a tampa.
    for (let i = 0; i < 8; i++) box.push({ part: "Caixa", color: "c", region: subtract(outer, offset(outer, -(wall + ((i + 1) / 8) * (rim - wall)))), z0: seat - 3 + (i / 8) * 3, z1: seat - 3 + ((i + 1) / 8) * 3 });
    const steps = 8;
    const upper = subtract(outer, [rect(mouthX, -W, L, W)]);
    for (let i = 0; i < steps; i++) {
      const out = bevel * (1 - (i + 0.5) / steps);
      box.push({ part: "Caixa", color: "c", region: subtract(upper, union(rail(out))), z0: seat + (i / steps) * (H - seat), z1: seat + ((i + 1) / steps) * (H - seat) });
    }
    // Ressalto de trava na soleira por onde a tampa entra.
    box.push({ part: "Caixa", color: "c", region: rr(1.6, W * 0.4, 0.7, mouthX + 6, 0).flatMap((poly) => intersect([poly], subtract(outer, offset(outer, -rim)))), z0: seat, z1: seat + 0.4 });
    // Tampa: a mesma canaleta com folga, e a ponta com o contorno da caixa.
    const nose = intersect(outer, [rect(mouthX + loose, -W, L, W)]);
    const pull = moved(pullOf(String(params.pull)), L / 2 + 4, 0);
    const lidAt = (out: number) => unite(intersect(union(rail(out)), [rect(-L, -W, mouthX + 2, W)]).length ? offset(intersect(union(rail(out)), [rect(-L, -W, mouthX + 2, W)]), -loose) : [], nose);
    const lid: Slab[] = [];
    for (let i = 0; i < 6; i++) lid.push({ part: "Tampa", color: "a", region: i ? lidAt(bevel * (1 - (i + 0.5) / 6)) : offset(lidAt(bevel * (1 - 0.5 / 6)), -0.2), z0: (i / 6) * lidT, z1: ((i + 1) / 6) * lidT });
    const top = lidAt(0);
    const drawn = designRegion(design);
    const kept = subtract(intersect(drawn, offset(intersect(top, [rect(-L, -W, L / 2 - 11, W)]), -1)), []);
    const print = patternRegion(subtract(offset(top, -1.6), offset([...kept, ...pull], 0.9)), params, kept);
    const pad = intersect(pull, offset(unite(top, pull), 0));
    const lidSlabs = clean([
      ...lid,
      { part: "Puxador", color: "c", region: subtract(pull, top), z0: 0, z1: lidT },
      { part: "Puxador", color: "c", region: pad, z0: lidT, z1: lidT + rise },
      { part: "Estampa", color: "p", region: print, z0: lidT, z1: lidT + num(params, "patternHeight") },
      ...paint("Nome", kept, lidT, lidT + rise, design),
    ] as Slab[]);
    const slide = on(params, "open") ? 58 : 0;
    const whole = boundsOf(unite(top, pull))!;
    return {
      objects: [
        { name: "Tampa", slabs: lidSlabs, lay: { y: seat, z: 0 }, shiftX: slide },
        { name: "Caixa", slabs: clean(box), lay: { y: 0, z: 0 } },
      ],
      warnings: drawn.length ? cutWarning(drawn, kept) : [EMPTY],
      ground: 0,
      size: { width: whole.maxX + L / 2, height: H + rise, depth: W },
      largest: { width: whole.maxX - whole.minX, height: W },
      flat: [{ part: "Tampa", color: "a", region: top, z0: 0, z1: 1 }, { part: "Puxador", color: "c", region: pull, z0: 1, z1: 2 }, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.5 }, ...paint("Nome", kept, 1, 2, design)],
    };
  },
};
