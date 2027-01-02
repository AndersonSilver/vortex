/**
 * Suporte de leitura: segura o livro aberto, muda de inclinação e fecha plano. Todas as peças imprimem deitadas.
 *
 * Visto de lado, `u` vai para trás e `v` sobe; o eixo das costas fica em (0, PIVOT). De dentro para fora, cada lado
 * tem três faixas: as costas, o braço e o trilho. É por andarem em faixas vizinhas que elas fecham uma ao lado da outra.
 *
 * Nada usa parafuso: as costas têm um pino de cada lado para o trilho e outro para o braço, e a prateleira,
 * que entra por cima em rabo de andorinha, impede os trilhos de abrir.
 */
import { fitted, mirrored, moved, rr, sheet, soft, turned } from "./bits";
import { DEFAULT_BED, designRegion, iconOutline, type DesignObject, type DesignPreset } from "./design";
import { area, boundsOf, intersect, normalize, offset, rect, strokeLines, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, EMPTY, field, fillHoles, fitText, hexOf, mirror, moods, NO_SUPPORT, num, on, paint, patternGroup, PATTERN_DEFAULTS, textAt, type Built, type BuiltObject, type Field, type Params, type Slab, type StudioModel } from "./model-kit";
import { ICONS, printOn } from "./models-class";
import { art, band, color, cutWarning, EDGES, FREDOKA, LILITA, PACIFICO, pair } from "./models-school";
import { renameBeside, snug } from "./snug";

/** Altura do eixo, raio dos pinos e as faixas de cada lado. */
const PIVOT = 14;
const PIN = 3.4;
const ARM = 6;
const RAIL = 7;
/** Das costas até a face de dentro e a de fora do trilho, e quanto a frente passa dele. */
const INNER = ARM + 1;
const OUTER = INNER + RAIL;
const OVER = 5;
/** Topo da prateleira, chapa dela, ponta do braço e fundo dos dentes. */
const SHELF = 9;
const BOARD = 4;
const TIP = 4;
const FLOOR = 3;
/** Frente: espessura, altura do fundo e quanto ela abraça o trilho. */
const FRONT = { thick: 3.6, low: 1, notch: 5 } as const;
/** Graus que as costas deitam em cada dente. */
const LEANS = [15, 25, 35, 45];
/** Folga embaixo das costas, para elas girarem sem raspar na prateleira. */
const CLEAR = 7;

const rad = (degrees: number) => (degrees * Math.PI) / 180;

// ---- As costas ----

const TOPS = { rounded: "Retas", arch: "Arco", cloud: "Nuvem", waves: "Ondas", book: "Livro aberto", house: "Casinha", heart: "Coração", cat: "Gatinho", bunny: "Coelho", crown: "Coroa" } as const;
/** O contorno das costas, com o eixo em y = 0. Até `side` a beira é reta: é onde ficam os pinos. */
function backShape(kind: string, w: number, H: number, side: number): Poly[] {
  const [e, low] = [w / 2, -6];
  const room = H - side;
  const block = (top: number) => rect(-e, low, e, top);
  switch (kind) {
    case "arch":
      return soft([mirrored(Array.from({ length: 49 }, (_, i): Point => { const a = (i / 48) * (Math.PI / 2); return [Math.sin(a) ** 0.86 * e, side + Math.cos(a) ** 0.86 * room]; }).concat([[e, low]]))], 3, 0.01);
    case "cloud": {
      const r = Math.min(room * 0.56, w * 0.27);
      return soft(union([block(side + room * 0.34), ...circle(r * 2, 0, H - r), ...circle(r * 1.5, -e + r * 0.75, side + room * 0.36), ...circle(r * 1.64, e - r * 0.82, side + room * 0.42), rect(-e * 0.5, side, e * 0.5, side + room * 0.5)]), 3, 5);
    }
    case "waves": {
      const [count, tall] = [4, Math.min(12, room * 0.3)];
      const top = Array.from({ length: 97 }, (_, i): Point => [-e + (i / 96) * w, H - tall * 0.5 - Math.cos((i / 96) * Math.PI * 2 * count) * tall * 0.5]);
      return soft([normalize([...top, [e, low], [-e, low]])], 4, 0.01);
    }
    case "book": {
      const drop = Math.min(16, room * 0.4);
      return soft([mirrored(Array.from({ length: 41 }, (_, i): Point => { const t = i / 40; return [t * e, H - drop + Math.sin(Math.min(1, t * 1.16) * Math.PI * 0.78) * drop]; }).concat([[e, low]]))], 2.4, 1);
    }
    case "house": {
      const eave = H - Math.min(room * 0.72, e * 0.72);
      return soft(union([mirrored([[0, H], [e, eave], [e, low]]), rect(e * 0.44, eave, e * 0.7, H - (H - eave) * 0.2)]), 3, 1);
    }
    case "heart": {
      const r = Math.min(e / 2, room * 0.8);
      const lobes = [-1, 1].flatMap((x) => circle(r * 2, x * (e - r), H - r));
      const dip = H - r * 1.06;
      return soft(union([block(H - r), ...lobes, normalize([[-e + r, H - r - 1], [-e + r, H - 1], [0, dip], [e - r, H - 1], [e - r, H - r - 1]])]), 2, 1.5);
    }
    case "cat": {
      const head = H - Math.min(26, room * 0.5);
      const ears = [-1, 1].map((x) => normalize([[x * e, head - 14], [x * (e - 2), H + 3], [x * e * 0.36, head - 1]]));
      return soft(union([...rr(w, head - low, 14, 0, (head + low) / 2), block(side), ...ears]), 4, 5);
    }
    case "bunny": {
      const head = H - Math.min(46, room * 0.64);
      const ear = soft([normalize(Array.from({ length: 48 }, (_, i): Point => { const a = (i / 24) * Math.PI; return [Math.cos(a) * w * 0.115, Math.sin(a) * (H - head + 12) * 0.5]; }))], 0.1, 0.1);
      return soft(union([...rr(w, head - low, 18, 0, (head + low) / 2), block(side), ...[-1, 1].flatMap((x) => turned(ear, x * -7, x * w * 0.2, (H + head - 12) / 2))]), 3, 6);
    }
    case "crown": {
      const [dip, tall] = [H - Math.min(30, room * 0.5), 6];
      const peaks = [-1, -0.5, 0, 0.5, 1];
      const line = peaks.flatMap((x, i): Point[] => [[x * (e - tall), H - tall - (i % 2 ? 7 : 0)], ...(i < 4 ? [[(x + 0.25) * (e - tall), dip] as Point] : [])]);
      return soft(union([normalize([[-e, low], [-e, dip - 4], ...line, [e, dip - 4], [e, low]]), ...peaks.flatMap((x, i) => circle(tall * 2, x * (e - tall), H - tall - (i % 2 ? 7 : 0)))]), 1.4, 2.4);
    }
    default:
      return soft(unite(rr(w, H - low, 14, 0, (H + low) / 2), [block(side)]), 2, 0.01);
  }
}

const FILLS = { open: "Só a moldura", bars: "Barras", honey: "Colmeia", lattice: "Treliça", sun: "Raios", hearts: "Corações", stars: "Estrelas", paws: "Patinhas", flowers: "Flores", leaves: "Folhas", butterflies: "Borboletas", notes: "Notas musicais", figure: "Uma figura grande", solid: "Inteiras" } as const;
const MOTIFS: Record<string, [icon: string, size: number]> = { hearts: ["heart", 18], stars: ["star", 20], paws: ["paw", 19], flowers: ["daisy", 22], leaves: ["leaf", 22], butterflies: ["butterfly", 21], notes: ["note", 20] };
const FIGURES: [string, string][] = [...ICONS.filter(([, icon]) => icon), ["Livro", "book"], ["Gatinho", "cat"], ["Coelho", "bunny"], ["Cachorro", "dog"], ["Ursinho", "bear"], ["Dinossauro", "dino"], ["Margarida", "daisy"], ["Rosa", "rose"], ["Folha", "leaf"], ["Lua", "moon"], ["Cruz", "cross"], ["Café", "coffee"], ["Chef", "chefhat"], ["Nota", "note"], ["Violão", "guitar"], ["Capelo", "gradcap"], ["Controle", "gamepad"]];

/** As janelas das costas. `seam`: há uma emenda no meio, e em volta dela fica maciço. */
function windows(params: Params, body: Poly[], edge: number, seam: boolean): Poly[] {
  const kind = String(params.fill);
  const box = boundsOf(body)!;
  const inner = intersect(offset(body, -edge), [rect(box.minX, Math.max(12, edge - 2), box.maxX, box.maxY)]);
  const inside = boundsOf(inner);
  if (kind === "solid" || !inside) return [];
  const spine = seam ? [rect(-12, -50, 12, 900)] : [];
  const [w, h, cy] = [inside.maxX - inside.minX, inside.maxY - inside.minY, (inside.minY + inside.maxY) / 2];
  const scale = num(params, "fillScale");
  const whole = (shapes: Poly[][]) => shapes.filter((one) => area(subtract(one, inner)) < 0.01 && (!seam || !intersect(one, spine).length)).flat();
  const rounded = (region: Poly[]) => soft(subtract(region, spine), 1.6, 0).filter((poly) => area([poly]) > 26);
  if (kind === "open") return soft(inner, 5, 0.01);
  if (kind === "bars") {
    const step = 21 * scale;
    const count = Math.max(1, Math.round(w / step) - 1);
    return rounded(subtract(inner, Array.from({ length: count }, (_, i) => { const x = inside.minX + (w * (i + 1)) / (count + 1); return rect(x - 3.4, -50, x + 3.4, 900); })));
  }
  if (kind === "lattice") {
    const step = 30 * scale;
    const lines: Point[][] = [];
    for (let i = -24; i <= 24; i++) for (const way of [-1, 1]) lines.push([[i * step - 400 * way, cy - 400], [i * step + 400 * way, cy + 400]]);
    return rounded(subtract(inner, strokeLines(lines, 4.6)));
  }
  if (kind === "sun") {
    const [count, core] = [11, Math.min(w, h) * 0.17];
    const from: Point = [0, inside.minY];
    const rays = Array.from({ length: count + 1 }, (_, i): Point[] => { const a = (i / count) * Math.PI; return [from, [Math.cos(a) * 500, from[1] + Math.sin(a) * 500]]; });
    return rounded(subtract(inner, [...strokeLines(rays, 4.6), ...circle(core * 2, ...from)]));
  }
  if (kind === "honey") {
    const r = 9.6 * scale;
    const cells: Poly[] = [];
    for (let row = -14; row <= 14; row++) for (let col = -14; col <= 14; col++) cells.push(...soft([normalize(Array.from({ length: 6 }, (_, i): Point => [(col + (row % 2 ? 0.5 : 0)) * r * Math.sqrt(3) + Math.sin((i * Math.PI) / 3) * (r - 1.9), cy + row * r * 1.5 + Math.cos((i * Math.PI) / 3) * (r - 1.9)]))], 1.2, 0));
    return intersect(cells, subtract(inner, spine)).filter((poly) => area([poly]) > r * r * 0.5);
  }
  if (kind === "figure") {
    const icon = fillHoles(iconOutline(String(params.figure)));
    const spots = seam ? [-1, 1].map((side) => side * (w / 4 + 5)) : [0];
    const size = Math.min(seam ? w / 2 - 20 : w, h) * 0.98;
    // Do maior para o menor, até caber inteira na moldura.
    for (let k = 1; k > 0.3; k -= 0.04) {
      const drawn = spots.map((x) => fitted(icon, size * k, size * k, x, cy - h * 0.04));
      if (drawn.every((one) => area(subtract(one, inner)) < 0.01)) return soft(drawn.flat(), 0.8, 0.8);
    }
    return [];
  }
  const [icon, size] = MOTIFS[kind] ?? MOTIFS.hearts;
  const one = fillHoles(iconOutline(icon));
  const [d, step] = [size * scale, (size + 5) * scale];
  const columns = Math.max(1, Math.floor((w - d) / step) + 1);
  const rows = Math.max(1, Math.floor((h - d) / (step * 0.88)) + 1);
  const [dx, dy] = [columns > 1 ? (w - d) / (columns - 1) : 0, rows > 1 ? Math.min((h - d) / (rows - 1), step * 1.1) : 0];
  return whole(Array.from({ length: rows }, (_, row) => Array.from({ length: columns - (row % 2) }, (_, col) => soft(fitted(one, d, d, (col - (columns - 1 - (row % 2)) / 2) * dx, cy + (row - (rows - 1) / 2) * dy), 0.5, 0.5))).flat());
}

// ---- Emenda do suporte largo ----

/** Corta a peça no meio. A metade esquerda ganha uma cabeça de encaixe em cada altura de `keys`; a direita, o furo dela. */
function halves(slabs: Slab[], keys: number[], loose: number, size = 1): [Slab[], Slab[]] {
  const male = union(keys.flatMap((y) => [rect(-2, y - 2.6 * size, 5 * size, y + 2.6 * size), ...circle(9 * size, 6.4 * size, y)]));
  const female = offset(male, loose / 2);
  const [left, right] = [[rect(-900, -900, -loose / 4, 900)], [rect(loose / 4, -900, 900, 900)]];
  return [
    clean(slabs.map((slab) => ({ ...slab, region: unite(intersect(slab.region, left), intersect(slab.region, male)) }))),
    clean(slabs.map((slab) => ({ ...slab, region: subtract(intersect(slab.region, right), female) }))),
  ];
}

// ---- Medidas do mecanismo ----

interface Frame {
  /** Meia largura das costas. */ e: number;
  H: number;
  /** Altura do pino do braço e comprimento dele. */ A: number;
  L: number;
  /** Fundo útil da prateleira e a face de trás da placa da frente. */ deep: number;
  back: number;
  /** Ponta do trilho, na frente e atrás. */ nose: number;
  tail: number;
  /** Onde o braço apoia em cada dente. */ stops: number[];
}
/** Topo do braço e o quanto ele gira, a partir de "para cima", com as costas deitadas `lean` graus. */
function reach(A: number, L: number, lean: number) {
  const [u, v] = [A * Math.sin(rad(lean)), PIVOT + A * Math.cos(rad(lean))];
  const drop = v - FLOOR - TIP;
  const run = Math.sqrt(Math.max(1, L * L - drop * drop));
  return { u, v, tip: u + run, turn: 90 + (Math.atan2(drop, run) * 180) / Math.PI };
}
function frameOf(params: Params): Frame {
  const [W, H] = [num(params, "width"), num(params, "tall")];
  const [A, L] = [H * 0.43, H * 0.495];
  const deep = num(params, "shelf") + 3;
  const back = -(CLEAR + deep) - 0.2;
  const stops = LEANS.map((lean) => reach(A, L, lean).tip);
  return { e: W / 2 - OVER - OUTER, H, A, L, deep, back, nose: back - FRONT.thick - 5.6, tail: Math.max(...stops) + 9, stops };
}

const BOOKS: Record<string, Params> = {
  "Caderno 10 matérias": { bookW: 200, bookH: 275, shelf: 30, width: 166, tall: 150, lip: 28 },
  "Livro didático": { bookW: 205, bookH: 275, shelf: 22, width: 166, tall: 150, lip: 26 },
  Romance: { bookW: 140, bookH: 210, shelf: 24, width: 150, tall: 140, lip: 24 },
  "Livro de receitas": { bookW: 190, bookH: 250, shelf: 32, width: 166, tall: 150, lip: 28 },
  "Bíblia grande": { bookW: 160, bookH: 230, shelf: 42, width: 166, tall: 150, lip: 28 },
  "Gigante, em duas metades": { bookW: 240, bookH: 320, shelf: 34, width: 270, tall: 166, lip: 36 },
};
const booksField: Field = { kind: "mood", key: "book", label: "Para qual livro", hint: "Ajusta as medidas de uma vez. Depois mude a que quiser.", options: Object.entries(BOOKS).map(([label, set]) => ({ key: label, label, set })) };

const MOODS: Record<string, string[]> = {
  Areia: ["#C9AF94", "#FFFFFF", "#C9AF94", "#B79A7C", "#FFFFFF", "#DDC9B3"],
  Café: ["#4B2E22", "#F3E3CC", "#8A5A3C", "#4B2E22", "#D9A766", "#6B4634"],
  Uva: ["#6B45C9", "#FFFFFF", "#B9A2F0", "#3A2570", "#FFC94D", "#8E6DE0"],
  Menta: ["#2FB59B", "#FFFFFF", "#DDF5EE", "#1F7C6B", "#FF8A5C", "#74D2BF"],
  Rosê: ["#D9798F", "#FFFFFF", "#F8DDE2", "#B6566E", "#FFFFFF", "#E89FB0"],
  Céu: ["#2F86D6", "#FFFFFF", "#D5EAFB", "#1E4F85", "#FFD34E", "#6DB1EC"],
  Floresta: ["#2E6B47", "#FFF3D6", "#DCE6CF", "#1F4A31", "#F2B632", "#4F8F68"],
  Noite: ["#20243F", "#FFFFFF", "#3C4575", "#15182B", "#FF9D4A", "#333B66"],
  Clássico: ["#1F1F24", "#FFFFFF", "#F1EFEA", "#1F1F24", "#D4AF37", "#3A3A42"],
};

const nameText = (text: string, icon: string): DesignObject[] => pair(text, icon, 0, 124, 15, 15);
const phrase = (label: string, words: string, icon: string, font = FREDOKA): DesignPreset => ({ key: label, label, objects: () => pair(words, icon, 0, 124, 13, 14).map((object) => (object.kind === "text" ? { ...object, fontUrl: font.url, fontName: font.name } : object)) });
const PRESETS: DesignPreset[] = [
  ...ICONS.slice(0, 6).map(([label, icon]) => ({ key: label, label, objects: ({ text }: { text: string }) => nameText(text, icon) })),
  { key: "livro", label: "Livro", objects: ({ text }) => nameText(text, "book") },
  { key: "manuscrita", label: "Manuscrita", objects: ({ text }) => [textAt(PACIFICO, text, 0, 0, fitText(text, 118, 16))] },
  { key: "nome", label: "Só o nome", objects: ({ text }) => [textAt(LILITA, text, 0, 0, fitText(text, 120, 17))] },
  phrase("Boa leitura", "Boa leitura", "book", PACIFICO),
  phrase("Só mais um", "Só mais um capítulo", ""),
  phrase("Receitas", "Receitas da família", "chefhat"),
  phrase("Estudos", "Hora de estudar", "gradcap"),
  phrase("Partitura", "Minha música", "note"),
];

/** Livro aberto de mentira, só para a tela. y = 0 é o pé dele e z = 0, as costas. */
function openBook(w: number, h: number, thick: number): Slab[] {
  const slab = (part: string, hex: `#${string}`, region: Poly[], z0: number, z1: number): Slab => ({ part, color: hex, region, z0, z1 });
  const page = (side: number, by: number) => moved(rr(w - 5 - by, h - 7, 1.4), side * ((w - 5 - by) / 2 + 0.3), h / 2);
  const steps = 7;
  const top = Math.max(5, thick * 0.7);
  const text = [-1, 1].flatMap((side) => Array.from({ length: Math.floor((h - 62) / 9) }, (_, i): Poly[] => {
    const y = h - 40 - i * 9;
    if (side > 0 && y > h * 0.52) return [];
    const long = (w - 44) * (i % 5 === 4 ? 0.55 : 1);
    return [rect(side * w * 0.5 - (w - 44) / 2, y, side * w * 0.5 - (w - 44) / 2 + long, y + 2)];
  }).flat());
  const picture = rr(w - 44, h * 0.34, 3, w * 0.5, h * 0.73);
  const hills = [...circle(w * 0.5, w * 0.36, h * 0.5), ...circle(w * 0.6, w * 0.68, h * 0.47)];
  return [
    slab("Capa", "#39466E", rr(w * 2 + 4, h, 3, 0, h / 2), 0.2, 2.4),
    ...Array.from({ length: steps }, (_, i) => slab("Páginas", i % 2 ? "#F1EBDB" : "#FBF7EC", [-1, 1].flatMap((side) => page(side, i * 0.7)), 2.4 + (i * top) / steps, 2.4 + ((i + 1) * top) / steps)),
    slab("Texto", "#AEB4C4", [...text, rect(-w * 0.5 - (w - 44) / 2, h - 28, -w * 0.5 + (w - 44) * 0.1, h - 23)], 2.4 + top, 2.5 + top),
    slab("Figura", "#CFE6F5", picture, 2.4 + top, 2.5 + top),
    slab("Figura", "#F6C453", intersect(circle(w * 0.13, w * 0.68, h * 0.8), picture), 2.5 + top, 2.55 + top),
    slab("Figura", "#7FB58A", intersect(hills, picture), 2.55 + top, 2.6 + top),
  ];
}

/** Pino deitado ao longo do x, em camadas, com o pé reto para não precisar de suporte. */
function pin(part: string, from: number, to: number, y: number, z: number): Slab[] {
  const steps = 16;
  return Array.from({ length: steps }, (_, i): Slab => {
    const [z0, z1] = [(i * (z + PIN)) / steps, ((i + 1) * (z + PIN)) / steps];
    const half = Math.sqrt(Math.max(0.3, PIN ** 2 - ((z0 + z1) / 2 - z) ** 2));
    return { part, color: "c", region: [rect(Math.min(from, to), y - half, Math.max(from, to), y + half)], z0, z1 };
  });
}
/** Vira a peça de cabeça para baixo, para imprimir com a face boa na mesa. */
const upended = (slabs: Slab[], top: number): Slab[] => slabs.map((slab) => ({ ...slab, region: mirror(slab.region), z0: top - slab.z1, z1: top - slab.z0 })).reverse();

export const readingStand: StudioModel = {
  label: "Suporte de livro dobrável",
  summary: "Segura o livro aberto em quatro inclinações, fecha plano e leva o nome na frente. Encaixa sem parafuso.",
  formats: null,
  usesBorder: false,
  styled: true,
  patternOn: "a",
  elevation: 0.24,
  azimuth: -0.62,
  canvas: 180,
  maxNames: 4,
  presets: { size: 130, keep: () => false, own: PRESETS },
  defaults: {
    show: "open", ghost: false, lean: "25", back: "rounded", fill: "open", fillScale: 1, figure: "heart", edge: 13, body: "bar", clips: true, mark: false,
    bookW: 200, bookH: 275, shelf: 30, width: 166, tall: 150, lip: 28, thick: 5.6, loose: 0.25, relief: 0.8, ...PATTERN_DEFAULTS,
    colorA: "#C9AF94", colorB: "#FFFFFF", colorC: "#C9AF94", colorD: "#B79A7C", colorE: "#FFFFFF", colorP: "#DDC9B3",
  },
  groups: [
    {
      label: "Livro",
      open: true,
      fields: [
        booksField,
        choice("show", "Ver o suporte", { open: "Aberto", folded: "Fechado" }, { hint: "Só muda a tela." }),
        choice("lean", "Inclinação na tela", Object.fromEntries(LEANS.map((lean) => [lean, `${90 - lean}°`])), { hint: "O suporte pronto tem as quatro: é só trocar o braço de dente.", when: (params) => params.show === "open" }),
        { kind: "toggle", key: "ghost", label: "Mostrar o livro", hint: "Só na tela.", when: (params) => params.show === "open" },
      ],
    },
    {
      label: "Costas",
      open: true,
      fields: [
        choice("back", "Formato", art(TOPS, (kind) => backShape(kind, 124, 150, 66))),
        choice("fill", "Miolo", art(FILLS, (kind) => { const body = backShape("rounded", 124, 140, 66); return subtract(body, windows({ fill: kind, fillScale: 1.3, figure: "heart" }, body, 12, false)); })),
        choice("figure", "Figura", Object.fromEntries(FIGURES.map(([label, icon]) => [icon, [label, () => iconOutline(icon)]])) as Record<string, [string, () => Poly[]]>, { when: (params) => params.fill === "figure" }),
        field("fillScale", "Tamanho dos vazados", [0.7, 1.8, 0.1], undefined, { unit: "×", when: (params) => !["open", "solid", "figure", "sun"].includes(String(params.fill)) }),
        field("edge", "Largura da moldura", [10, 24, 1], undefined, { when: (params) => params.fill !== "solid" }),
      ],
    },
    {
      label: "Frente",
      open: true,
      fields: [
        choice("body", "Formato da frente", art(EDGES, (kind) => band(kind, 60, 15, 3).plate)),
        { kind: "toggle", key: "clips", label: "Segura-páginas", hint: "Dois dedos que deslizam na frente e não deixam a folha virar." },
        { kind: "toggle", key: "mark", label: "Marcador de página junto", hint: "Uma tira fina com o mesmo desenho." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE", "colorP"], MOODS),
        color("colorA", "Frente"),
        color("colorB", "Nome", "Letras e figura."),
        color("colorC", "Costas"),
        color("colorD", "Pés e prateleira"),
        color("colorE", "Segura-páginas", "", (params) => on(params, "clips")),
      ],
    },
    {
      label: "Medidas",
      open: true,
      fields: [
        field("width", "Largura", [140, 330, 2], "O que passa da mesa sai em duas metades que encaixam."),
        field("tall", "Altura das costas", [130, 240, 2], "Metade da altura do livro já segura bem."),
        field("shelf", "Grossura do livro aberto", [12, 46, 1], "Meça o lado mais grosso, com o livro aberto no meio."),
        field("lip", "Altura da frente", [20, 40, 1], "Mais alta segura melhor; mais baixa esconde menos texto."),
        field("bookW", "Largura do livro fechado", [90, 300, 5], "Para a tela e para o aviso de equilíbrio."),
        field("bookH", "Altura do livro", [120, 400, 5]),
        field("thick", "Espessura das costas", [4.8, 6, 0.4]),
        field("relief", "Altura do nome", [0.4, 2, 0.2]),
        field("loose", "Folga dos encaixes", [0.1, 0.5, 0.05], "Ficou duro: aumente. Ficou frouxo: diminua."),
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 130 }, objects: nameText(text, "book"), border: { enabled: false, width: 1.6 } }),
  rename: renameBeside(104, 15),
  printNotes: [
    "Tudo imprime deitado, do jeito que vem no arquivo. " + NO_SUPPORT,
    "Montagem: passe a travessa nos dois braços, ponha os braços nos pinos do meio e os trilhos nos pinos de baixo. Depois desça a prateleira e a frente: são elas que travam tudo.",
    "Com o encaixe conferido, um pingo de cola na prateleira e na frente deixa o suporte firme para carregar. Não cole os pinos: eles giram.",
    "Livro pesado: 4 paredes e 25% de preenchimento. PETG aguenta melhor que PLA no carro e perto do fogão.",
  ],
  build(wanted, params): Built {
    const bed = wanted.bed ?? DEFAULT_BED;
    const f = frameOf(params);
    const { e, H, A, L } = f;
    const [W, T, loose, rise, lip] = [num(params, "width"), num(params, "thick"), num(params, "loose"), num(params, "relief"), num(params, "lip")];
    const split = W > bed - 6;
    const folded = params.show === "folded";
    const lean = Number(params.lean);
    const prints: BuiltObject[] = [];
    const shown: BuiltObject[] = [];
    /** Fechado, a parte de baixo gira em torno do eixo até ficar paralela às costas. */
    const shut = folded ? { swing: { y: PIVOT, z: 0, degrees: -90 } } : {};
    /** Cada cor na sua placa: peça de uma cor só não paga troca de filamento nem torre. */
    const add = (name: string, slabs: Slab[], more: Partial<BuiltObject> = {}) => prints.push({ name, slabs: clean(slabs), hidden: true, tray: hexOf(slabs[0].color, params), ...more });
    const show = (name: string, slabs: Slab[], more: Partial<BuiltObject> = {}) => shown.push({ name, slabs, printed: true, ...more });

    // ---- Frente, com o nome ----
    // O desenho acompanha a frente: mais alta ou mais larga, o nome cresce com ela.
    const k = Math.max(0.5, Math.min((W - 34) / 132, (lip - 5) / 23));
    const design = snug({ ...wanted, objects: wanted.objects.map((object) => ({ ...object, x: object.x * k, y: object.y * k, size: object.size * k })) }, W - 34);
    const { plate, trim } = band(String(params.body), W, lip, 5);
    const rails = [-1, 1].map((side) => side * (e + INNER + RAIL / 2));
    const grips = rails.map((x) => rect(x - RAIL / 2 - loose, -lip, x + RAIL / 2 + loose, -lip / 2 + FRONT.notch));
    const board = subtract(plate, grips);
    const drawn = designRegion(design);
    const kept = intersect(drawn, offset(plate, -1));
    const print = printOn(subtract(board, grips), params, kept, trim);
    const t = FRONT.thick;
    const front: Slab[] = [
      { part: "Frente", color: "a", region: offset(board, -0.3), z0: 0, z1: 0.4 },
      { part: "Frente", color: "a", region: board, z0: 0.4, z1: t - 0.6 },
      { part: "Frente", color: "a", region: subtract(board, trim), z0: t - 0.6, z1: t },
      { part: "Espinhos", color: "c", region: trim, z0: t - 0.6, z1: t },
      { part: "Estampa", color: "p", region: print, z0: t, z1: t + num(params, "patternHeight") },
      ...paint("Nome", kept, t, t + rise, design),
    ];
    const plateY = FRONT.low + lip / 2;
    const stood = (slabs: Slab[], y: number, z: number) => slabs.map((slab) => ({ ...slab, region: moved(slab.region, 0, y), z0: slab.z0 + z, z1: slab.z1 + z }));
    const faces = split ? halves(front, [-lip / 2 + 6.4, ...(lip > 30 ? [lip / 2 - 7] : [])], loose, 0.9) : [clean(front)];
    faces.forEach((slabs, i) => {
      add(split ? `Frente ${i + 1}` : "Frente", slabs);
      show("Frente", stood(slabs, plateY, -f.back), shut);
    });

    // ---- Costas ----
    const seamed = 2 * (e + OUTER) > bed - 4;
    const body = backShape(String(params.back), 2 * e, H, A + 12);
    const edge = num(params, "edge");
    const ears = [rect(-e - INNER + 0.2, -6, e + INNER - 0.2, 6)];
    const holes = windows(params, body, edge, seamed);
    const plank = unite(subtract(body, holes), soft(ears, 1.5, 0));
    const axis = 3.2;
    // Impressas com a frente na mesa: o lado que encosta no livro sai liso.
    const flatBack: Slab[] = sheet("Costas", "c", mirror(plank), 0, T);
    const pins = [-1, 1].flatMap((side) => [...pin("Costas", side * (e + INNER - 3), side * (e + OUTER - 0.2), 0, axis), ...pin("Costas", side * (e - 3), side * (e + ARM + 0.3), A, axis)]);
    const ridge = boundsOf(intersect(plank, [rect(-10, 20, 10, 900)]))?.maxY ?? H;
    const backKeys = params.fill === "open" ? [3, ridge - edge / 2] : [3, ...[0.3, 0.55, 0.8].map((k) => ridge * k), ridge - 9];
    const pose = { faceDown: true, swing: { y: PIVOT, z: -axis, degrees: folded ? 0 : lean }, shiftZ: axis };
    const pieces = seamed ? halves([...flatBack], backKeys, loose).map((half, i) => [...half, ...pins.filter((slab) => (boundsOf(slab.region)!.minX < 0) === (i === 0))]) : [[...clean(flatBack), ...pins]];
    pieces.forEach((slabs, i) => {
      add(seamed ? `Costas ${i + 1}` : "Costas", slabs);
      show("Costas", slabs.map((slab) => ({ ...slab, region: moved(slab.region, 0, PIVOT) })), pose);
    });

    // ---- Trilhos ----
    const [from, to] = [f.nose, f.tail];
    const slotBack = f.back + loose * 0.6;
    const slot = rect(f.back - t - loose * 0.6, FRONT.low + FRONT.notch - 0.3, slotBack, 90);
    const side = soft(union([rect(from, 0, to, SHELF), rect(from, 0, f.back - t / 2, 15), rect(-7.2, 0, 7.2, PIVOT), ...circle(14.4, 0, PIVOT)]), 1.4, 3);
    // A raiz do rabo de andorinha fica do lado de dentro, e ele abre para fora.
    const tab = (k: number, out = 0) => { const half = (f.deep - 12) / 2 + 1.3 * k + out; const mid = -(CLEAR + f.deep / 2); return rect(mid - half, SHELF - BOARD - 0.1, mid + half, 90); };
    const axle = circle((PIN + loose) * 2, 0, PIVOT);
    const steps = 7;
    // O dente abre para cima: o braço chega inclinado.
    const notch = (u: number) => [...circle(TIP * 2 + 0.6, u, FLOOR + TIP), normalize([[u - TIP - 0.3, FLOOR + 2], [u - TIP - 1.9, 9], [u + TIP + 1.9, 9], [u + TIP + 0.3, FLOOR + 2]])];
    const [first, last] = [Math.min(...f.stops) - 8, Math.max(...f.stops) + 7];
    const teeth = soft(subtract([rect(first, 0, last, FLOOR + 4)], f.stops.flatMap(notch)), 0.6, 0.01);
    const shell = Array.from({ length: steps }, (_, i): Slab => {
      const [z0, z1] = [(i * RAIL) / steps, ((i + 1) * RAIL) / steps];
      const region = subtract(side, [...axle, slot, tab(1 - (i + 0.5) / steps, loose * 0.6)]);
      return { part: "Trilho", color: "d", region: i === 0 ? offset(region, -0.2) : region, z0, z1 };
    });
    const inner: Slab = { part: "Trilho", color: "d", region: intersect(teeth, side), z0: RAIL, z1: RAIL + ARM + 0.4 };
    const profile = [...shell, inner];
    const flipU = (slabs: Slab[]) => slabs.map((slab) => ({ ...slab, region: mirror(slab.region) }));
    /** O perfil, do lado dado, deitado na mesa com a face de fora para baixo; na tela, de pé no lugar dele. */
    const stand = (name: string, slabs: Slab[], at: number, turn: (region: Poly[]) => Poly[]) => {
      const placed = slabs.map((slab) => ({ ...slab, region: turn(slab.region) }));
      show(name, clean(placed), { turn: 90, shiftX: -at });
      show(name, clean(flipU(placed)), { turn: -90, shiftX: at });
    };
    const shutTurn = (region: Poly[]) => (folded ? transform(transform(region, 1, 0, 0, -PIVOT), 1, 90, 0, PIVOT) : region);
    add("Trilho esquerdo", profile);
    add("Trilho direito", flipU(profile));
    stand("Trilho", profile, e + OUTER, shutTurn);

    // ---- Braços e travessa ----
    const link = reach(A, L, lean);
    const spin = folded ? 0 : link.turn;
    const top = folded ? { u: 0, v: PIVOT + A } : link;
    const cross = L - 22;
    // A travessa passa por trás das costas quando tudo fecha.
    const near = T - axis + 0.5;
    const far = near + 4.4;
    // Em pé, apontando para cima: y corre ao longo do braço e x cresce para trás.
    const arm = subtract(
      soft(union([...circle(12.4, 0, 0), rect(-4.5, 0, 4.5, L - 6), ...strokeLines([[[0, L - 12], [0, L]]], TIP * 2), rect(-4.5, cross - 7.2, far + 2, cross + 7.2)]), 1, 3),
      [...circle((PIN + loose) * 2, 0, 0), rect(near - loose / 2, cross - 5 - loose / 2, far + loose / 2, cross + 5 + loose / 2)],
    );
    const armSlabs: Slab[] = sheet("Braço", "d", arm, 0, ARM, { edge: 0 });
    add("Braço 1", armSlabs);
    add("Braço 2", armSlabs);
    const armAt = (region: Poly[]) => transform(region, 1, -spin, top.u, top.v);
    stand("Braço", armSlabs, e + 0.4 + ARM, armAt);
    const rod = union([rect(-e - 0.1, -7, e + 0.1, 7), rect(-e - ARM, -5, e + ARM, 5)]);
    const rodSlabs: Slab[] = sheet("Travessa", "d", soft([...rod], 0.5, 0.01), 0, far - near, { edge: 0.4 });
    const rodWhole = 2 * (e + ARM) <= bed - 4;
    (rodWhole ? [clean(rodSlabs)] : halves(rodSlabs, [0], loose, 0.8)).forEach((slabs, i) => {
      add(rodWhole ? "Travessa" : `Travessa ${i + 1}`, slabs);
      show("Travessa", stood(slabs, top.v + cross, -far), { swing: { y: top.v, z: 0, degrees: spin }, shiftZ: -top.u });
    });

    // ---- Prateleira ----
    const [s0, s1] = [CLEAR, CLEAR + f.deep];
    // Vista de cima: y negativo é a frente.
    const deck = rect(-e - INNER + 0.3, -s1, e + INNER - 0.3, -s0);
    const tongue = [-1, 1].map((way) => { const mid = -(s0 + s1) / 2; const half = (f.deep - 12) / 2; const [x0, x1] = [way * (e + INNER - 1), way * (e + OUTER - 0.1)]; return normalize([[x0, mid - half], [x1, mid - half - 1.3], [x1, mid + half + 1.3], [x0, mid + half]]); });
    const ribs = [0.22, 0.78].map((k) => { const y = -s0 - f.deep * k; return rect(-e - 2, y - 1.3, e + 2, y + 1.3); });
    const shelf: Slab[] = [
      { part: "Prateleira", color: "d", region: ribs, z0: 0.1, z1: SHELF - BOARD },
      { part: "Prateleira", color: "d", region: unite([deck], tongue), z0: SHELF - BOARD, z1: SHELF - 0.4 },
      { part: "Prateleira", color: "d", region: offset(unite([deck], tongue), -0.3), z0: SHELF - 0.4, z1: SHELF },
    ];
    const long = 2 * (e + OUTER) > bed - 4;
    (long ? halves(shelf, [-(s0 + s1) / 2], loose) : [clean(shelf)]).forEach((slabs, i) => {
      add(long ? `Prateleira ${i + 1}` : "Prateleira", upended(slabs, SHELF));
      // `lay` põe o y da mesa para trás: a frente, aqui, é o y negativo.
      show("Prateleira", slabs, { lay: { y: 0, z: 0 }, ...shut });
    });

    // ---- Segura-páginas ----
    if (on(params, "clips")) {
      const spots = [-1, 1].map((way) => way * W * 0.34);
      const crest = boundsOf(intersect(plate, [rect(spots[1] - 6, 0, spots[1] + 6, 90)]))?.maxY ?? lip / 2;
      const peak = plateY + crest;
      const [a, b] = [f.back - t - 0.15, f.back + 0.15];
      const hook = union([rect(a - 2, peak - 11, a, peak + 2.2), rect(b, peak - 9, b + 2, peak + 2.2), rect(a - 2, peak + 0.2, b + 2, peak + 2.4)]);
      const finger = strokeLines([[[b + 0.9, peak], [b + 2.6, peak + 6], [b + 5.6, peak + 13], [b + 8, peak + 20], [b + 9, peak + 25], [b + 8.4, peak + 28], [b + 6.4, peak + 30]]], 2);
      const clip = soft(unite(hook, finger), 0.8, 0.4);
      const slabs = clean(sheet("Segura-páginas", "e", clip, 0, 9, { edge: 0.4 }));
      spots.forEach((x, i) => {
        add(`Segura-páginas ${i + 1}`, slabs);
        show("Segura-páginas", slabs.map((slab) => ({ ...slab, region: shutTurn(slab.region) })), { turn: 90, shiftX: x - 4.5 });
      });
    }

    // ---- Marcador ----
    if (on(params, "mark")) {
      const strip = subtract(rr(34, 150, 6), circle(5, 0, 68));
      const box = boundsOf(kept);
      const fit = box ? Math.min(118 / (box.maxX - box.minX), 24 / (box.maxY - box.minY)) : 1;
      const at = (region: Poly[]) => (box ? turned(transform(region, fit, 0, (-(box.minX + box.maxX) / 2) * fit, (-(box.minY + box.maxY) / 2) * fit), 90, 0, -6) : []);
      const ring = subtract(offset(strip, -1.6), offset(strip, -2.6));
      const slabs = clean([
        { part: "Marcador", color: "a", region: strip, z0: 0, z1: 0.8 },
        { part: "Contorno", color: "b", region: ring, z0: 0.8, z1: 1.2 },
        ...paint("Nome", kept, 0.8, 1.2, design).map((slab) => ({ ...slab, region: at(slab.region) })),
      ] as Slab[]);
      add("Marcador", slabs);
      show("Marcador", slabs.map((slab) => ({ ...slab, region: moved(slab.region, 0, 75) })), { swing: { y: 0, z: 0, degrees: 8 }, shiftX: (on(params, "ghost") ? Math.max(W / 2, num(params, "bookW")) : W / 2) + 34, shiftZ: 20 });
    }

    // ---- Livro na tela e avisos ----
    const [bookW, bookH, thickness] = [num(params, "bookW"), num(params, "bookH"), num(params, "shelf")];
    const [sin, cos] = [Math.sin(rad(lean)), Math.cos(rad(lean))];
    const foot = (SHELF - PIVOT - axis * sin) / cos;
    const ghosts: BuiltObject[] = on(params, "ghost") && !folded ? [{ name: "Livro", swing: { y: PIVOT, z: 0, degrees: lean }, slabs: openBook(bookW, bookH, thickness).map((slab) => ({ ...slab, region: moved(slab.region, 0, PIVOT + foot), z0: slab.z0 + axis, z1: slab.z1 + axis })) }] : [];
    const depth = f.tail - f.nose;
    const weight = (bookH / 2) * Math.sin(rad(45)) - (thickness / 2) * Math.cos(rad(45));
    const warnings = [
      ...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]),
      ...(H + 6 > bed - 2 || depth > bed - 2 || W / 2 + 11.5 > bed - 2 ? [`Passa da mesa de ${bed} mm. Diminua ${H + 6 > bed - 2 ? "a altura das costas" : depth > bed - 2 ? "a grossura do livro ou a altura das costas" : "a largura"}, ou troque a mesa no editor.`] : []),
      ...(bookH * 0.46 > H ? ["O livro é bem mais alto que as costas. Aumente a altura delas para ele não pender para trás."] : []),
      ...(weight > f.tail ? ["Na posição mais deitada, um livro desta altura pesa para trás. Use as outras três, ou aumente a altura das costas."] : []),
      ...(W < bookW * 0.72 ? ["O livro aberto passa bastante dos lados. Capa dura fica firme; capa mole pede um suporte mais largo."] : []),
    ];
    const flat: Slab[] = [
      { part: "Frente", color: "a", region: plate, z0: 0, z1: 1 },
      { part: "Espinhos", color: "c", region: trim, z0: 1, z1: 1.2 },
      { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.4 },
      ...paint("Nome", kept, 1, 2, design),
    ];
    const wide = Math.max(W, 2 * (e + OUTER));
    return {
      objects: prints,
      ghosts: [...shown, ...ghosts],
      warnings,
      notes: split ? ["Suporte largo: as peças compridas saem em duas metades com encaixe no meio. Junte com cola instantânea antes de montar e deixe secar deitado."] : [],
      ground: folded ? PIVOT + f.nose : 0,
      size: folded ? { width: wide, height: H - f.nose, depth: lip + 2 } : { width: wide, height: PIVOT + H * cos + T * sin, depth },
      largest: { width: split ? W / 2 + 10 : W, height: Math.max(H + 6, depth) },
      view: folded ? { key: "folded", elevation: 0.2, azimuth: -0.5 } : { key: "open", elevation: 0.24, azimuth: -0.62 },
      flat: flat.map((slab) => ({ ...slab, region: transform(slab.region, 1 / k, 0, 0, 0) })),
      thumb: [{ part: "Costas", color: "c", region: moved(plank, 0, lip / 2), z0: -3, z1: 0 }, ...flat],
    };
  },
};
