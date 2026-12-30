/**
 * Porta-copo e abridor de garrafa de time. O escudo sai liso, embutido na face, com as cores próprias
 * dele; as outras cores vêm da lista de times e continuam livres.
 */
import { crestObjects, teamCrest, type CrestSpot } from "./crests";
import { designRegion, type Design, type DesignObject, type DesignPreset } from "./design";
import { area, boundsOf, intersect, normalize, offset, rect, shape, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, field, fitText, iconAt, INLAY, mirror, num, on, paint, patternGroup, patternRegion, PATTERN_DEFAULTS, textAt, type BuiltObject, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { luminance } from "../lib/personalization";
import { ANTON, TEAMS } from "./models-mug";
import { fluted } from "./models-screw";
import { nameBase } from "./plaque";

const isCrest = (object: DesignObject) => object.kind === "image";
/**
 * As cores de `TEAMS` foram feitas para a caneca, onde o nome fica sobre um painel branco. Aqui a
 * letra cai direto no fundo e na faixa, então os dois ficam escuros o bastante para ela aparecer.
 */
function faceColors({ colorA, colorB, colorC, colorD, colorE }: Record<string, string>) {
  const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  const chroma = (hex: string) => Math.max(...channels(hex)) - Math.min(...channels(hex));
  const reads = (one: string, other: string) => Math.abs(luminance(one) - luminance(other)) > 95;
  // Preto não escurece: o tom de preto é um grafite.
  const shade = (hex: string) => `#${channels(hex).map((value) => Math.round(luminance(hex) < 40 ? value + 26 : value * 0.78).toString(16).padStart(2, "0")).join("")}`;
  const letters = [...(chroma(colorA) > 120 && luminance(colorA) > 150 ? [colorA] : []), colorB, colorE].find((hex) => reads(hex, colorD) && (reads(hex, colorC) || luminance(colorC) > 150)) ?? "#F6F6F4";
  const field = reads(colorA, letters) ? colorA : colorD;
  const band = reads(colorC, letters) && (colorC !== field || chroma(field) <= 60) ? colorC : chroma(field) > 60 && reads(colorE, letters) ? colorE : field;
  const marks = [colorE, colorC].find((hex) => hex !== field && Math.abs(luminance(hex) - luminance(letters)) > 40) ?? shade(field);
  return { colorA: field, colorB: letters, colorC: band, colorD, colorE: marks };
}
export const FACES = TEAMS.map((team) => ({ ...team, colors: { ...team.colors, ...faceColors(team.colors as Record<string, string>) } }));
export const teamField = { kind: "palettes" as const, key: "team", label: "Time ou tema", hint: "Troca as cores e o escudo. Depois mude a cor que quiser.", options: FACES };

// ---- Fundo atrás do escudo ----

export const FIELDS = {
  plain: "Liso",
  rays: "Raios",
  rows: "Listras deitadas",
  columns: "Listras em pé",
  sash: "Faixa",
  halves: "Metades",
  checks: "Xadrez",
  rings: "Anéis",
} as const;
export type FieldKind = keyof typeof FIELDS;

/** A segunda cor do fundo, numa área de `size` mm em volta de (0, 0). */
export function fieldMarks(kind: FieldKind, size: number): Poly[] {
  // Um pouco além da área: o contorno com ponta passa dela.
  const half = size * 0.62;
  if (kind === "rays") {
    return Array.from({ length: 12 }, (_, i) => {
      const [a, b] = [((i - 0.25) / 12) * Math.PI * 2, ((i + 0.25) / 12) * Math.PI * 2];
      return normalize([[0, 0], [Math.sin(a) * size, Math.cos(a) * size], [Math.sin(b) * size, Math.cos(b) * size]]);
    });
  }
  const bar = size / 9;
  const strips = (upright: boolean) => [-6, -4, -2, 0, 2, 4, 6].map((i) => (upright ? rect((i - 0.5) * bar, -half, (i + 0.5) * bar, half) : rect(-half, (i - 0.5) * bar, half, (i + 0.5) * bar)));
  if (kind === "rows") return strips(false);
  if (kind === "columns") return strips(true);
  if (kind === "sash") return transform([rect(-size, -size * 0.13, size, size * 0.13)], 1, 45, 0, 0);
  if (kind === "halves") return [rect(0, -half, half, half)];
  if (kind === "rings") return [0.98, 0.7].flatMap((share) => subtract(circle(size * share), circle(size * (share - 0.14))));
  if (kind === "checks") {
    const step = (half * 2) / 12;
    return Array.from({ length: 144 }, (_, i) => [i % 12, Math.floor(i / 12)])
      .filter(([x, y]) => (x + y) % 2 === 0)
      .map(([x, y]) => rect(x * step - half + 0.01, y * step - half + 0.01, (x + 1) * step - half - 0.01, (y + 1) * step - half - 0.01));
  }
  return [];
}
export const fieldChoice = (key: string, label: string) =>
  choice(key, label, Object.fromEntries(Object.entries(FIELDS).map(([kind, name]) => [kind, [name, () => (kind === "plain" ? circle(1) : intersect(fieldMarks(kind as FieldKind, 1), circle(1)))]])) as Record<string, [string, () => Poly[]]>);

// ---- Porta-copo ----

/** O desenho é feito com 100 mm de lado; o tamanho pedido estica tudo junto. */
const DRAWN = 100;
/** Altura do nome na base, na mesa do editor. */
const SIGN_Y = -72;

export const OUTLINES = {
  round: "Redondo",
  cap: "Tampinha",
  flutes: "Gomos",
  scallop: "Ondulado",
  hexagon: "Hexágono",
  square: "Quadrado",
  shield: "Escudo",
} as const;
/** Raio do maior círculo que cabe no contorno: é nele que o escudo e a frase se arrumam, em qualquer formato. */
const FREE = 49;
const outlines = new Map<string, Poly[]>();
export function coasterOutline(kind: string): Poly[] {
  if (!outlines.has(kind)) outlines.set(kind, drawOutline(kind));
  return outlines.get(kind)!;
}
function drawOutline(kind: string): Poly[] {
  if (kind === "round") return circle(DRAWN);
  if (kind === "square") return offset([rect(-39.5, -39.5, 39.5, 39.5)], 9.5);
  const base = (): Poly[] => {
    if (kind === "cap") return offset(offset(fluted(48.6, 21, 2.8), -0.8), 0.8);
    if (kind === "flutes") return fluted(49.4, 40, 1.2);
    if (kind !== "shield") return transform(shape(kind as "scallop"), DRAWN, 0, 0, 0);
    const side: Point[] = [[0, 40], [16, 37.5], [32, 38.5], [45, 35]];
    for (let i = 1; i <= 24; i++) side.push([45 * (1 - (i / 24) ** 3.6), 35 - 91 * (i / 24)]);
    return offset(offset([normalize([...side, ...side.slice(1, -1).reverse().map(([x, y]): Point => [-x, y])])], -3), 3);
  };
  const made = base();
  let near = Infinity;
  const ring = made[0].outer;
  ring.forEach(([ax, ay], i) => {
    const [bx, by] = ring[(i + 1) % ring.length];
    const [dx, dy] = [bx - ax, by - ay];
    const t = Math.min(1, Math.max(0, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
    near = Math.min(near, Math.hypot(ax + dx * t, ay + dy * t));
  });
  return transform(made, FREE / near, 0, 0, 0);
}

const CREST: CrestSpot = { xs: [0], y: 0, width: 45, height: 46, inside: (object) => isCrest(object) && object.y > -58 };

/** Meia largura do contorno na altura `y`. */
const halfAt = (outline: Poly[], y: number) => boundsOf(intersect(outline, [rect(-200, y - 0.05, 200, y + 0.05)]))?.maxX ?? 0;

/** Frases prontas da faixa. Em cima vai o nome que já está no desenho. */
const RINGS: DesignPreset[] = ["HOJE TEM JOGO", "AQUI TEM TORCEDOR", "É CAMPEÃO", "GELADA E GOL", "CHURRASCO E FUTEBOL", "PAIXÃO DE PAI PARA FILHO"].map((line) => ({
  key: line,
  label: line.charAt(0) + line.slice(1).toLowerCase(),
  objects: ({ font, text }) => [
    textAt(font, text, 0, 40.3, Math.min(7, 160 / [...text].length), { arc: 40.3 }),
    textAt(font, line, 0, -40.3, Math.min(7, 160 / line.length), { arc: -40.3 }),
  ],
}));

export const teamCoaster: StudioModel = {
  label: "Porta-copo de time",
  summary: "Jogo de porta-copos com o escudo liso no meio, frase em volta e uma base que guarda todos em pé.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.2,
  azimuth: -0.32,
  canvas: 220,
  maxNames: 6,
  crest: CREST,
  presets: { size: DRAWN, keep: (object) => object.kind !== "text" || object.y < -58, own: RINGS },
  defaults: {
    size: 100, count: 4, outline: "round", floor: 3, rim: 1.6, rimWidth: 3.6, band: true, bandWidth: 12, field: "rays", halo: 1.4, feet: false,
    stand: true, plaque: true,
    ...PATTERN_DEFAULTS,
    team: TEAMS[0].label,
    ...FACES[0].colors,
  } as Params,
  groups: [
    {
      label: "Time e cores",
      open: true,
      fields: [
        teamField,
        { kind: "color", key: "colorA", label: "Fundo do escudo", hint: "O meio da peça e a plaquinha do nome." },
        { kind: "color", key: "colorE", label: "Desenho do fundo", hint: "Os raios ou as listras.", when: (params) => params.field !== "plain" },
        { kind: "color", key: "colorC", label: "Faixa da frase", hint: "O anel em volta.", when: (params) => on(params, "band") },
        { kind: "color", key: "colorB", label: "Letras e filetes", hint: "E o contorno do escudo." },
        { kind: "color", key: "colorD", label: "Aro e base", hint: "A borda alta, o avesso e a base que guarda o jogo." },
      ],
    },
    {
      label: "Formato",
      open: true,
      fields: [
        choice("outline", "Contorno", Object.fromEntries(Object.entries(OUTLINES).map(([kind, name]) => [kind, [name, () => coasterOutline(kind)]])) as Record<string, [string, () => Poly[]]>),
        fieldChoice("field", "Fundo atrás do escudo"),
        { kind: "toggle", key: "band", label: "Faixa com frase em volta" },
        field("bandWidth", "Largura da faixa", [8, 16, 0.5], undefined, { when: (params) => on(params, "band") }),
        field("halo", "Contorno do escudo", [0, 3, 0.2], "Separa o escudo do fundo quando as cores são iguais."),
      ],
    },
    {
      label: "Medidas",
      open: true,
      fields: [
        field("size", "Tamanho", [80, 120, 1], "Copo comum pede 90 a 100 mm. Os contornos com ponta passam um pouco disso."),
        field("floor", "Espessura", [2, 5, 0.2]),
        field("rim", "Altura da borda", [0, 4, 0.2], "Segura a água que escorre do copo."),
        field("rimWidth", "Largura da borda", [2, 7, 0.2]),
        { kind: "toggle", key: "feet", label: "Lugar para pés de borracha", hint: "Quatro rebaixos de 10 mm embaixo." },
      ],
    },
    {
      label: "Jogo",
      open: true,
      fields: [
        field("count", "Quantas peças", [1, 8, 1], undefined, { unit: "" }),
        { kind: "toggle", key: "stand", label: "Base para guardar o jogo", hint: "As peças ficam em pé, com o escudo à mostra." },
        { kind: "toggle", key: "plaque", label: "Nome na base", when: (params) => on(params, "stand") },
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({
    format: { kind: "circle", size: DRAWN },
    objects: [
      ...crestObjects(teamCrest(TEAMS[0].label, TEAMS[0].crest), CREST),
      textAt(ANTON, text.toUpperCase(), 0, 40.3, 7, { arc: 40.3 }),
      textAt(ANTON, "HOJE TEM JOGO", 0, -40.3, 7, { arc: -40.3 }),
      ...[-40.3, 40.3].map((x): DesignObject => ({ id: `estrela${x}`, kind: "icon", icon: "star", x, y: 0, rotation: 0, size: 6.6 })),
      textAt(ANTON, "TIME DO CORAÇÃO", 0, SIGN_Y, 8),
    ],
    border: { enabled: false, width: 1.6 },
  }),
  printNotes: [
    "O escudo e a frase saem lisos, na última camada da face: nada para descolar nem juntar sujeira.",
    "Imprime deitado, sem suporte. PLA amolece com caneca muito quente; para bebida quente, use PETG.",
    "Escudo com muitas cores gasta mais filamento na troca. Imprima o jogo inteiro na mesma placa: o gasto é quase o de uma peça só.",
  ],
  build(design, params) {
    const scale = num(params, "size") / DRAWN;
    const outline = coasterOutline(String(params.outline));
    const [floor, rim] = [num(params, "floor"), num(params, "rim")];
    const inner = offset(outline, -num(params, "rimWidth") / scale);
    const band = on(params, "band") ? num(params, "bandWidth") : 0;
    // O miolo é redondo em todo formato; o que sobra até a borda é a faixa.
    const middle = band ? intersect(inner, circle((DRAWN / 2 - 3.6 - band) * 2)) : inner;
    const stand = on(params, "stand");
    const signed = stand && on(params, "plaque");
    // Sem plaquinha, o nome dela só fica guardado no desenho.
    const drawn = designRegion({ ...design, objects: design.objects.filter((object) => signed || object.y > -58) });

    const upper: Design = { ...design, objects: design.objects.filter((object) => object.y > -58) };
    const face = intersect(designRegion(upper), offset(inner, -0.4));
    // Contorno só em volta do escudo, e dentro do miolo.
    const halo = num(params, "halo") > 0 ? intersect(offset(designRegion({ ...upper, objects: upper.objects.filter(isCrest) }), num(params, "halo")), middle) : [];
    const line = band ? subtract(offset(middle, 0.55), offset(middle, -0.55)) : [];
    const over = unite(unite(face, halo), line);
    const print = patternRegion(subtract(middle, offset(over, 0.6)), params, []);
    const marks = intersect(fieldMarks(String(params.field) as FieldKind, DRAWN), middle);
    const top = floor - INLAY;
    const body = (region: Poly[], z0: number, z1: number, part: string, color: SlabColor): Slab => ({ part, color, region, z0, z1 });
    const feet = on(params, "feet") ? [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([x, y]) => circle(10.4 / scale, x * 25, y * 25)) : [];
    const plate = [
      body(subtract(offset(outline, -0.3), feet), 0, 0.4, "Fundo", "d"),
      body(subtract(outline, feet), 0.4, feet.length ? 1.2 : 0.4, "Fundo", "d"),
      body(outline, feet.length ? 1.2 : 0.4, top, "Fundo", "d"),
      body(subtract(outline, inner), top, floor + rim - 0.4, "Aro", "d"),
      body(subtract(offset(outline, -0.4), offset(inner, 0.4)), floor + rim - 0.4, floor + rim, "Aro", "d"),
      body(subtract(inner, [...middle, ...over]), top, floor, "Faixa", "c"),
      body(subtract(middle, [...marks, ...over, ...print]), top, floor, "Miolo", "a"),
      body(subtract(marks, [...over, ...print]), top, floor, "Desenho do fundo", "e"),
      body(print, top, floor, "Estampa", "p"),
      body(subtract(unite(halo, line), face), top, floor, "Filetes", "b"),
      ...paint("Desenho", face, top, floor, upper),
    ];
    const flat = clean(plate).filter((slab) => slab.z1 > top + 0.01);
    const slabs = clean(plate).map((slab) => ({ ...slab, region: transform(slab.region, scale, 0, 0, 0) }));
    const count = Math.round(num(params, "count"));
    const thick = floor + rim;
    const box = boundsOf(outline)!;
    const signY = stand ? SIGN_Y : 0;
    const height = signed ? 20 : 14;
    // A peça desce num rasgo com a forma dela. Na mesa do editor o fundo do rasgo fica logo acima do nome.
    const sink = 6.4;
    const lift = stand ? signY + height / 2 - sink - box.minY * scale : 0;
    const objects: BuiltObject[] = Array.from({ length: count }, (_, i) => ({
      name: `Porta-copo ${i + 1}`,
      // Montado, o jogo aparece em fila, um atrás do outro.
      ...(stand ? { shiftZ: -(i + 1) * (thick + 0.3) } : i ? { hidden: true } : {}),
      slabs: stand ? slabs.map((slab) => ({ ...slab, region: transform(slab.region, 1, 0, 0, lift) })) : slabs,
    }));
    const warnings: string[] = [];
    let used = area(face);
    // No editor o porta-copo fica centrado; a base vem logo abaixo, no lugar do nome.
    const art = [...flat];
    if (stand) {
      const long = count * (thick + 0.3) + 0.6;
      const wide = halfAt(outline, box.minY + sink / scale) * scale;
      const half = Math.max(wide + 9, signed ? 52 : 34);
      const base = nameBase({
        y: signY,
        band: signed ? 14 : 0,
        height,
        half,
        front: 11,
        back: long + 9,
        cut: (z) => {
          const over = z - (height - sink);
          if (over < 0) return [];
          const reach = halfAt(outline, box.minY + (over + 0.3) / scale) * scale + 0.5;
          return [rect(-reach, -0.4, reach, long)];
        },
        steps: Array.from({ length: Math.ceil(sink / 0.6) }, (_, i) => height - sink + i * 0.6),
        colors: { base: "d", plate: "a" },
        design,
        params,
        drawn,
      });
      objects.push(...base.objects);
      used += area(base.used);
      art.push(...base.flat);
    }
    if (area(drawn) - used > 3) warnings.push("Parte do desenho passa da face ou da plaquinha do nome e não sai. Mude de lugar no editor.");
    return { objects, warnings, ground: stand ? signY - height / 2 : box.minY * scale, flat: art, size: { width: (box.maxX - box.minX) * scale, height: (box.maxY - box.minY) * scale, depth: thick } };
  },
};

// ---- Abridor ----

/** Moedas da segunda família do real: diâmetro e espessura, em mm. */
const COINS = {
  five: { label: "R$ 0,05", across: 22, thick: 1.65 },
  ten: { label: "R$ 0,10", across: 20, thick: 2.23 },
  half: { label: "R$ 0,50", across: 23, thick: 2.85 },
} as const;
/** Tampinha comum de garrafa: 28,7 mm por fora e 6 mm de altura. */
const CAP = { radius: 16.4, tall: 6.2 };
/** Quanto a moeda sai da parede para entrar embaixo da tampinha. */
const BITE = 3;
/** Parede atrás da moeda, que recebe a força. */
const BACK = 2.2;

const HEADS = { cap: "Tampinha", round: "Redonda", flutes: "Gomos", hexagon: "Hexágono" } as const;
const headOutline = (kind: string, radius: number): Poly[] =>
  kind === "cap" ? offset(offset(fluted(radius - 1.3, 21, 2.6), -0.7), 0.7) : kind === "flutes" ? fluted(radius - 0.5, 32, 1.2) : kind === "hexagon" ? offset(transform(shape("hexagon"), radius * 2.02, 0, 0, 0), 0.6) : circle(radius * 2);

const HANDLES = { waist: "Cintura", straight: "Reto", bottle: "Garrafa", drop: "Gota" } as const;
/** Cabo que desce da cabeça, de `from` até `to` (alturas negativas), com meia largura `half`. */
function handleOutline(kind: string, from: number, to: number, half: number): Poly[] {
  const long = from - to;
  const widthAt = (t: number) => {
    const ease = (a: number, b: number) => {
      const s = Math.min(1, Math.max(0, (t - a) / (b - a)));
      return s * s * (3 - 2 * s);
    };
    if (kind === "waist") return half * (1 - 0.2 * Math.sin(Math.min(1, t * 1.1) * Math.PI) ** 2);
    if (kind === "bottle") return half * (0.94 + 0.24 * ease(0.38, 0.62));
    if (kind === "drop") return half * (0.92 + 0.3 * ease(0.2, 1));
    return half;
  };
  const round = kind === "bottle" ? 7 : widthAt(1) * 0.94;
  // Só as pontas de baixo arredondam; em cima o cabo some dentro da cabeça.
  const side = Array.from({ length: 121 }, (_, i): Point => {
    const drop = (1 - (1 - i / 120) ** 2) * long;
    const left = long - drop;
    const wide = widthAt(drop / long);
    return [left < round ? wide - round + Math.sqrt(Math.max(0, round * round - (round - left) ** 2)) : wide, from - drop];
  });
  return [normalize([...side, ...[...side].reverse().map(([x, y]): Point => [-x, y])])];
}

/** O desenho é feito para estas medidas; as pedidas esticam a cabeça e o cabo, e o desenho vai junto. */
const HEAD = 54;
const GRIP = 96;
/** Onde o cabo começa, em relação ao raio da cabeça, e até onde vai a área do nome. */
const ROOT = 0.4;
const gripSpan = (head: number, long: number, hole: number): [number, number] => [-head / 2 - 3, -(head / 2) * ROOT - long + (hole > 0 ? hole + 7 : 5)];

const OPENER_CREST: CrestSpot = { xs: [0], y: 0, width: 31, height: 33, inside: (object) => isCrest(object) && Math.hypot(object.x, object.y) < 24 };

/** Leva o desenho para as medidas pedidas: o que está na cabeça cresce com ela, o resto acompanha o cabo. */
function stretched(design: Design, params: Params): Design {
  const [size, long, hole] = [num(params, "headSize"), num(params, "length"), num(params, "holeDiameter")];
  if (size === HEAD && long === GRIP) return design;
  const [from, to] = [gripSpan(HEAD, GRIP, hole), gripSpan(size, long, hole)];
  const [middle, landed] = [(from[0] + from[1]) / 2, (to[0] + to[1]) / 2];
  const grow = Math.min(1.25, (to[0] - to[1]) / (from[0] - from[1]));
  return {
    ...design,
    objects: design.objects.map((object) =>
      object.y > -HEAD / 2 ? { ...object, x: object.x * (size / HEAD), y: object.y * (size / HEAD), size: object.size * (size / HEAD) } : { ...object, y: landed + (object.y - middle) * grow, size: object.size * Math.min(1, grow) },
    ),
  };
}

/** A frente do abridor vista de quem olha, com o contorno da peça. */
function openerFace(params: Params, size: number, long: number, design: Design) {
  const radius = size / 2;
  const coin = COINS[String(params.coin) as keyof typeof COINS] ?? COINS.ten;
  const kind = String(params.head);
  const end = -radius * ROOT - long;
  const half = Math.max(15, coin.across / 2 + 4);
  const head = headOutline(kind, radius);
  // O pescoço funde a cabeça no cabo com curva, e cobre a moeda.
  const joined = unite(head, handleOutline(String(params.handle), -radius * ROOT, end, half));
  const neck = intersect(offset(offset(joined, 7), -7), [rect(-half - 6, -radius - 14, half + 6, 0)]);
  const body = unite(joined, neck);
  const width = num(params, "holeDiameter");
  const hole = width > 0 ? circle(width, 0, end + width / 2 + 4.5) : [];

  const trimmed = on(params, "trim");
  // Na tampinha o escudo fica num disco, com os dentes em volta na cor do corpo, como na de metal.
  const disc = kind === "cap" || kind === "flutes" ? circle((radius - (kind === "cap" ? 4.6 : 2.6)) * 2) : offset(head, -2.2);
  const panel = subtract(offset(body, -2.2), offset(hole, 2.2));
  const grip = subtract(intersect(panel, [rect(-60, end, 60, -radius * 0.5)]), offset(kind === "cap" || kind === "flutes" ? circle((radius - 1.2) * 2) : head, 0.2));
  const face = unite(disc, grip);
  const drawn = designRegion(design);
  const kept = intersect(drawn, face);
  const halo = num(params, "halo") > 0 ? intersect(offset(designRegion({ ...design, objects: design.objects.filter(isCrest) }), num(params, "halo")), disc) : [];
  const ring = (region: Poly[], inset: number) => subtract(offset(region, -inset), offset(region, -inset - 0.9));
  const lines = trimmed ? subtract(unite(ring(disc, 0), ring(grip, 0.9)), offset(kept, 0.7)) : [];
  const over = unite(unite(kept, halo), lines);
  const marks = intersect(fieldMarks(String(params.field) as FieldKind, size + 2), disc);
  const print = patternRegion(subtract(offset(grip, trimmed ? -2.6 : -0.8), offset(over, 0.8)), params, []);
  const flush = (region: Poly[], part: string, color: SlabColor): Slab => ({ part, color, region, z0: 0, z1: INLAY });
  const slabs = clean([
    flush(subtract(subtract(body, hole), face), "Corpo", "d"),
    flush(subtract(disc, [...marks, ...over]), "Cabeça", "a"),
    flush(subtract(marks, over), "Desenho do fundo", "e"),
    flush(subtract(grip, [...over, ...print]), "Cabo", "c"),
    flush(print, "Estampa", "p"),
    flush(subtract(unite(halo, lines), kept), "Filetes", "b"),
    ...paint("Desenho", kept, 0, INLAY, design),
  ]);
  return { body, hole, end, slabs, lost: area(drawn) - area(kept) };
}

const upright = (font: { url: string; name: string }, text: string, x: number, y: number, long: number, tall: number) => textAt(font, text, x, y, fitText(text, long, tall), { rotation: 90 });
/** Arranjos do cabo, que tem uns 16 mm livres de largura. */
const GRIPS: DesignPreset[] = [
  { key: "name", label: "Só o nome", objects: ({ font, text }) => [upright(font, text, 0, -61, 54, 15)] },
  { key: "star", label: "Nome e estrela", objects: ({ font, text }) => [iconAt("star", 0, -38, 9), upright(font, text, 0, -67, 44, 14)] },
  { key: "ball", label: "Nome e bola", objects: ({ font, text }) => [iconAt("ball", 0, -38, 11), upright(font, text, 0, -67, 44, 14)] },
  { key: "ten", label: "Nome e número", objects: ({ font, text }) => [textAt(font, "10", 0, -39, 12), upright(font, text, 0, -68, 44, 14)] },
  ...["ABRE AÍ", "SAIDEIRA", "SÓ MAIS UMA"].map((line): DesignPreset => ({ key: line, label: line.charAt(0) + line.slice(1).toLowerCase(), objects: ({ font }) => [upright(font, line, 0, -61, 58, 15)] })),
];

export const teamOpener: StudioModel = {
  label: "Abridor de garrafa",
  summary: "Escudo na cabeça, nome no cabo e uma moeda escondida atrás, que é o dente de metal que abre a garrafa.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.14,
  azimuth: -0.4,
  canvas: 220,
  crest: OPENER_CREST,
  presets: { size: HEAD, keep: OPENER_CREST.inside, own: GRIPS },
  defaults: {
    coin: "ten", head: "cap", handle: "waist", length: GRIP, headSize: HEAD, field: "plain", halo: 1.2, holeDiameter: 5, magnets: false, magnetSize: 10, trim: true,
    ...PATTERN_DEFAULTS,
    team: TEAMS[0].label,
    ...FACES[0].colors,
    colorC: FACES[0].colors.colorA,
  } as Params,
  groups: [
    {
      label: "Time e cores",
      open: true,
      fields: [
        teamField,
        { kind: "color", key: "colorA", label: "Cabeça", hint: "O fundo do escudo." },
        { kind: "color", key: "colorE", label: "Desenho do fundo", hint: "Os raios ou as listras.", when: (params) => params.field !== "plain" },
        { kind: "color", key: "colorC", label: "Cabo", hint: "A frente do cabo." },
        { kind: "color", key: "colorB", label: "Letras e filetes", hint: "O nome e o contorno do escudo." },
        { kind: "color", key: "colorD", label: "Corpo", hint: "A borda, as laterais e as costas." },
      ],
    },
    {
      label: "Formato",
      open: true,
      fields: [
        choice("head", "Cabeça", Object.fromEntries(Object.entries(HEADS).map(([kind, name]) => [kind, [name, () => headOutline(kind, 26)]])) as Record<string, [string, () => Poly[]]>),
        choice("handle", "Cabo", Object.fromEntries(Object.entries(HANDLES).map(([kind, name]) => [kind, [name, () => handleOutline(kind, 0, -80, 15)]])) as Record<string, [string, () => Poly[]]>),
        fieldChoice("field", "Fundo atrás do escudo"),
        { kind: "toggle", key: "trim", label: "Filete em volta" },
        field("halo", "Contorno do escudo", [0, 3, 0.2]),
      ],
    },
    {
      label: "Medidas",
      open: true,
      fields: [
        choice("coin", "Moeda que faz o dente", Object.fromEntries(Object.entries(COINS).map(([key, { label }]) => [key, label])), { hint: "A dourada de hoje. Ela entra pelas costas e uma gota de cola a prende." }),
        field("headSize", "Diâmetro da cabeça", [50, 64, 1]),
        field("length", "Comprimento do cabo", [70, 125, 1], "Mais comprido abre com menos força."),
        field("holeDiameter", "Furo para pendurar", [0, 10, 0.5], "0 tira o furo."),
        { kind: "toggle", key: "magnets", label: "Ímãs de geladeira", hint: "Dois rebaixos nas costas do cabo, de 2 mm de fundo." },
        field("magnetSize", "Diâmetro do ímã", [6, 15, 0.5], undefined, { when: (params) => on(params, "magnets") }),
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({
    format: { kind: "circle", size: HEAD },
    objects: [...crestObjects(teamCrest(TEAMS[0].label, TEAMS[0].crest), OPENER_CREST), textAt(ANTON, text.toUpperCase(), 0, -61, fitText(text, 54, 15), { rotation: 90 })],
    border: { enabled: false, width: 1.6 },
  }),
  rename: (design, name) => ({ ...design, objects: design.objects.map((object) => (object.kind === "text" ? { ...object, text: name.toUpperCase(), size: fitText(name, 54, 15) } : object)) }),
  printNotes: [
    "Imprima em PETG com quatro paredes e 40% de preenchimento ou mais: é peça de força.",
    "Imprime com a face do escudo na mesa, sem suporte. A face sai lisa e brilhante.",
    "Depois de pronto, empurre a moeda pela boca das costas até o fundo do vão, com uma gota de cola instantânea.",
    "Para abrir: tampinha dentro da boca, moeda por baixo da beirada dela, e levante o cabo.",
    "As medidas são para tampinha comum de 29 mm. Ainda não testamos impresso: faça um antes de vender.",
  ],
  build(design, params) {
    const size = num(params, "headSize");
    const long = num(params, "length");
    const radius = size / 2;
    const coin = COINS[String(params.coin) as keyof typeof COINS] ?? COINS.ten;
    const face = openerFace(params, size, long, stretched(design, params));
    const { body, hole, end, slabs: front } = face;

    // De frente para trás: face, boca da tampinha, moeda e a parede que a segura.
    const skin = 2.4;
    const tooth = skin + CAP.tall;
    const seat = tooth + coin.thick + 0.25;
    const deep = seat + BACK;
    const slim = 8;
    const mouth = circle(CAP.radius * 2);
    const middle = -(CAP.radius - BITE) - coin.across / 2;
    const pocket = union([...circle(coin.across + 0.35, 0, middle), rect(-coin.across / 2 - 0.175, middle, coin.across / 2 + 0.175, -8)]);
    // O cabo é mais fino que a cabeça; entre os dois a peça sobe em rampa.
    const boss = (drop: number) => intersect(body, unite(circle((radius + 1) * 2), [rect(-60, middle - coin.across / 2 - 5 - drop, 60, 0)]));
    const magnets = on(params, "magnets") ? [0.5, 0.86].flatMap((t) => circle(num(params, "magnetSize") + 0.3, 0, (middle - coin.across / 2 - 6) * (1 - t) + (end + num(params, "holeDiameter") + 10) * t)) : [];

    const shell = subtract(body, hole);
    const back = (region: Poly[], z0: number, z1: number): Slab => ({ part: "Corpo", color: "d", region: mirror(region), z0, z1 });
    const steps = 8;
    const slabs = clean([
      ...front.map((slab) => ({ ...slab, region: mirror(slab.region) })),
      back(shell, INLAY, skin),
      back(subtract(shell, mouth), skin, slim - 2.2),
      back(subtract(shell, [...mouth, ...magnets]), slim - 2.2, slim),
      ...Array.from({ length: steps }, (_, i) => {
        const [z0, z1] = [slim + ((deep - slim) * i) / steps, slim + ((deep - slim) * (i + 1)) / steps];
        return { z0, z1, region: subtract(boss((deep - z1) * 1.4), mouth) };
      }).flatMap(({ z0, z1, region }) => {
        // O vão da moeda corta só o trecho de altura dela.
        const cuts = [z0, ...[tooth, seat].filter((z) => z > z0 + 0.01 && z < z1 - 0.01), z1];
        return cuts.slice(1).map((top, k) => back((cuts[k] + top) / 2 > tooth && (cuts[k] + top) / 2 < seat ? subtract(region, pocket) : region, cuts[k], top));
      }),
    ]);
    const warnings = face.lost > 1 ? ["Parte do desenho passa da face e foi cortada. Diminua ou mude de lugar no editor."] : [];
    const box = boundsOf(body)!;
    // O editor mostra a peça nas medidas em que o desenho é feito.
    const flat = size === HEAD && long === GRIP ? front : openerFace(params, HEAD, GRIP, design).slabs;
    return {
      objects: [{ name: "Abridor", faceDown: true, slabs }],
      warnings,
      ground: box.minY,
      flat,
      size: { width: box.maxX - box.minX, height: box.maxY - box.minY, depth: deep },
    };
  },
};
