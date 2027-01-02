/**
 * O que os conjuntos decorativos e os vasos de encaixe dividem: borda canelada de qualquer contorno,
 * pote de revolução com textura, ramos que imprimem deitados e plantas que só aparecem na tela.
 *
 * Nos potes, o ângulo 0 é a frente (-y), como na fatia enrolada do mesh.ts.
 */
import { normalize, signedArea, strokeLines, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { circle, type BuiltObject, type Slab, type SlabColor } from "./model-kit";
import { fitted } from "./bits";
import { iconOutline } from "./design";
import { turnedPart } from "./models-school";
import { stitch, type Shell } from "./mug";

const { abs, cos, sin, PI, min, max, round } = Math;
const TAU = PI * 2;
type P3 = [number, number, number];
/** Dente de serra que sobe e desce, de 0 a 1. */
const tri = (u: number) => 1 - abs(2 * (u - Math.floor(u)) - 1);

// ---- Borda de chapa e caixa ----

export const EDGES = { flutes: "Canelada", fine: "Canelada fina", grooves: "Frisos", waves: "Ondas", pleats: "Plissada", smooth: "Lisa" } as const;
const WAVES: Record<string, { pitch: number; deep: number; at: (u: number) => number }> = {
  flutes: { pitch: 4.6, deep: 1.3, at: (u) => abs(sin(PI * u)) },
  fine: { pitch: 2.6, deep: 0.8, at: (u) => abs(sin(PI * u)) },
  grooves: { pitch: 7, deep: 1, at: (u) => 1 - Math.exp(-(((u - Math.floor(u) - 0.5) * 7) ** 2)) },
  waves: { pitch: 15, deep: 2.6, at: (u) => 0.5 + 0.5 * sin(TAU * u) },
  pleats: { pitch: 4.4, deep: 1.4, at: tri },
};
/** Quanto a textura sai para fora do contorno, em mm. */
export const bulge = (kind: string) => WAVES[kind]?.deep ?? 0;
/** O contorno com a textura para fora. `calm` diz onde ela some: 0 é liso, 1 é inteira. */
export function edged(polys: Poly[], kind: string, calm: (x: number, y: number) => number = () => 1): Poly[] {
  const wave = WAVES[kind];
  if (!wave) return polys;
  return polys.map((poly) => {
    const ring = signedArea(poly.outer) < 0 ? [...poly.outer].reverse() : poly.outer;
    const ends = ring.map((_, i) => ring[(i + 1) % ring.length]);
    const long = ring.map(([x, y], i) => Math.hypot(ends[i][0] - x, ends[i][1] - y));
    const total = long.reduce((sum, one) => sum + one, 0);
    const count = round(total / wave.pitch);
    const steps = count * 10;
    const points: Point[] = [];
    let [edge, passed] = [0, 0];
    for (let i = 0; i < steps; i++) {
      const at = (i / steps) * total;
      while (edge < ring.length - 1 && passed + long[edge] < at) passed += long[edge++];
      const t = long[edge] ? (at - passed) / long[edge] : 0;
      points.push([ring[edge][0] + (ends[edge][0] - ring[edge][0]) * t, ring[edge][1] + (ends[edge][1] - ring[edge][1]) * t]);
    }
    return normalize(points.map(([x, y], i): Point => {
      const [a, b] = [points[(i - 2 + steps) % steps], points[(i + 2) % steps]];
      const size = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const out = wave.deep * wave.at((i / steps) * count) * calm(x, y);
      return [x + ((b[1] - a[1]) / size) * out, y - ((b[0] - a[0]) / size) * out];
    }), poly.holes);
  });
}

// ---- Pote ----

export const SKINS = { ribs: "Gomos", spiral: "Espiral", fine: "Canelado fino", quilt: "Losangos", waves: "Ondas", rings: "Anéis", facets: "Facetas", smooth: "Liso" } as const;
/** Quanto a textura sai da parede, de 0 a 1, no ângulo e na altura dados. */
const SKIN: Record<string, { deep: number; at: (a: number, z: number, n: number, pitch: number) => number }> = {
  ribs: { deep: 0.075, at: (a, _, n) => abs(cos((n * a) / 2)) },
  spiral: { deep: 0.085, at: (a, z, n) => abs(cos((n * (a + z * 0.016)) / 2)) },
  fine: { deep: 0.035, at: (a, _, n) => abs(cos(n * 1.25 * a)) },
  quilt: { deep: 0.085, at: (a, z, n, pitch) => min(tri((n * a) / TAU + z / pitch / 1.5), tri((n * a) / TAU - z / pitch / 1.5)) },
  waves: { deep: 0.08, at: (a, z, n) => abs(cos((n * a) / 2 + 0.9 * sin(z * 0.16))) },
  rings: { deep: 0.06, at: (_, z) => abs(sin((PI * z) / 5.4)) },
  facets: { deep: 0.06, at: (a, z, n) => { const c = cos(TAU / n); const f = c / cos((((a + z * 0.006) % (TAU / (n / 2))) + TAU / (n / 2)) % (TAU / (n / 2)) - TAU / n); return (f - c) / (1 - c); } },
};
export const countOf = (skin: string, r: number): number => (skin === "facets" ? 16 : 2 * max(6, round((r * (skin === "ribs" || skin === "spiral" || skin === "waves" ? 0.42 : skin === "quilt" ? 0.24 : 0.5)))));

/** Altura (0 a 1) e raio (1 é o maior) de cada forma de vasinho. */
export const FORMS: Record<string, [string, [number, number][]]> = {
  bottle: ["Garrafa", [[0, 0.66], [0.16, 0.9], [0.34, 1], [0.52, 0.88], [0.7, 0.56], [0.84, 0.48], [1, 0.62]]],
  ball: ["Bojo", [[0, 0.62], [0.2, 0.9], [0.45, 1], [0.7, 0.9], [0.88, 0.68], [1, 0.66]]],
  tulip: ["Tulipa", [[0, 0.6], [0.25, 0.72], [0.55, 0.88], [0.8, 0.98], [1, 1]]],
  waist: ["Cintura", [[0, 0.94], [0.22, 0.98], [0.5, 0.7], [0.72, 0.66], [1, 0.96]]],
  tube: ["Cilindro", [[0, 0.92], [0.1, 1], [0.9, 1], [1, 0.97]]],
};
/** Curva macia pelos pontos dados. */
export function smoothly(points: [number, number][]): (at: number) => number {
  return (at) => {
    let i = 0;
    while (i < points.length - 2 && points[i + 1][0] < at) i++;
    const [a, b, c, d] = [points[max(0, i - 1)], points[i], points[i + 1], points[min(points.length - 1, i + 2)]];
    const t = max(0, min(1, (at - b[0]) / (c[0] - b[0])));
    const wide = c[0] - b[0];
    const m0 = ((c[1] - a[1]) / (c[0] - a[0])) * wide;
    const m1 = ((d[1] - b[1]) / (d[0] - b[0])) * wide;
    return b[1] * (2 * t ** 3 - 3 * t * t + 1) + m0 * (t ** 3 - 2 * t * t + t) + c[1] * (3 * t * t - 2 * t ** 3) + m1 * (t ** 3 - t * t);
  };
}

export interface Pot {
  high: number;
  /** Raio de fora, sem a textura. */
  radius: (z: number) => number;
  wall: number;
  floor: number;
  skin: string;
  /** Diâmetro do furo no fundo. 0 fecha. */
  drain?: number;
  /** Onde a textura some, para o nome assentar: 0 liso, 1 inteira. */
  calm?: (angle: number, z: number) => number;
  /** Multiplica o relevo. */
  bold?: number;
  /** Meia volta só, com as costas retas em y = 0: vaso de parede. `back` é a espessura das costas. */
  half?: number;
}
export function pot({ high, radius, wall, floor, skin, drain = 0, calm, bold = 1, half = 0 }: Pot): (fine: boolean) => Shell {
  const kind = SKIN[skin];
  const widest = max(...Array.from({ length: 21 }, (_, i) => radius((i / 20) * high)));
  const n = countOf(skin, widest);
  const deep = kind ? min(kind.deep * widest, 2.9) * bold : 0;
  const made = new Map<boolean, Shell>();
  const draw = (fine: boolean): Shell => {
    const sides = fine ? 360 : 216;
    const step = fine ? 0.8 : 1.5;
    /** O ponto da volta `i`. Na meia volta, um terço dos pontos desenha as costas. */
    const front = half ? round(sides * 0.72) : sides;
    const ring = (z: number, r: (angle: number) => number, back: number): P3[] => Array.from({ length: sides }, (_, i): P3 => {
      if (!half) { const a = (i / sides) * TAU; const d = r(a); return [sin(a) * d, -cos(a) * d, z]; }
      if (i < front) { const a = (i / (front - 1) - 0.5) * PI; const d = r(a); return [sin(a) * d, min(-back, -cos(a) * d), z]; }
      const t = (i - front + 1) / (sides - front + 1);
      return [r(PI / 2) + (-r(-PI / 2) - r(PI / 2)) * t, -back, z];
    });
    const levels = (from: number, to: number, pitch: number) => { const count = max(2, Math.ceil((to - from) / pitch)); return Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count); };
    const outside = (z: number) => (a: number) => {
      const base = radius(z);
      if (!kind) return base;
      const fade = min(1, max(0, (high - z - 0.6) / 3)) * min(1, z / 1.6);
      return base + deep * kind.at(a, z, n, (TAU * widest) / n) * fade * (calm?.(a, z) ?? 1);
    };
    const inside = (z: number) => () => max(1.2, radius(z) - wall);
    const rings = [
      ring(0, () => radius(0) - 0.35, 0),
      ...levels(0.4, high - 0.5, step).map((z) => ring(z, outside(z), 0)),
      ring(high, () => radius(high) - 0.5, half ? 0.5 : 0),
      ring(high, () => radius(high) - wall + 0.4, half ? half - 0.4 : 0),
      ...levels(floor, high - 0.5, step * 2.5).reverse().map((z) => ring(z, inside(z), half)),
      ...(drain ? [ring(floor, () => drain / 2, half), ring(0, () => drain / 2, half)] : []),
    ];
    return stitch(rings, drain > 0);
  };
  return (fine) => made.get(fine) ?? made.set(fine, draw(fine)).get(fine)!;
}

/** A malha pronta como parte da peça, feita só quando alguém pede. */
export const solidPart = (part: string, color: SlabColor, shell: (fine: boolean) => Shell): Slab => ({ part, color, region: [], z0: 0, z1: 1, shell });
/** Sólido de faces planas, para a luz quebrar em cada aresta: na tela cada triângulo tem os seus pontos. */
export const faceted = (shell: Shell): ((fine: boolean) => Shell) => (fine) => {
  if (fine) return shell;
  const points = Array.from(shell.faces).flatMap((i) => [shell.points[i * 3], shell.points[i * 3 + 1], shell.points[i * 3 + 2]]);
  return { points, faces: Array.from({ length: points.length / 3 }, (_, i) => i) };
};

// ---- Ramos de imprimir ----

/** Folha com a ponta para cima, da base (0, 0). `full` empurra a barriga para baixo. */
const leaf = (long: number, wide: number, full = 0.28): Poly => normalize(Array.from({ length: 36 }, (_, i): Point => {
  const u = i / 36;
  const t = u < 0.5 ? u * 2 : 2 - u * 2;
  return [(u < 0.5 ? 1 : -1) * (wide / 2) * sin(PI * t ** (1 - full)) ** 0.9, long * t];
}));
const placed = (poly: Poly[], [x, y]: Point, degrees: number) => transform(poly, 1, degrees, x, y);

export interface Sprig { solid: Poly[]; veins: Poly[] }
export const SPRIGS = { wheat: "Trigo", eucalyptus: "Eucalipto", olive: "Oliveira", lavender: "Lavanda", fern: "Samambaia", palm: "Folha recortada", hearts: "Corações", none: "Sem ramo" } as const;
/** Um ramo de `h` mm com o pé em (0, 0), curvado `bend` mm para o lado na ponta. `bare` é o pedaço de baixo sem folha. */
export function sprig(kind: string, h: number, bend = 0, bare = 0.42): Sprig {
  if (kind === "none" || !kind) return { solid: [], veins: [] };
  const path = (t: number): Point => [bend * t * t, h * t];
  const lean = (t: number) => (-Math.atan2(2 * bend * t, h) * 180) / PI;
  const stem = (to: number, wide = 2.4) => strokeLines([Array.from({ length: 19 }, (_, i) => path((i / 18) * to))], wide);
  const leaves: Poly[] = [];
  const veins: Poly[] = [];
  const add = (shape: Poly[], t: number, turn: number, vein = 0) => {
    leaves.push(...placed(shape, path(t), lean(t) + turn));
    if (vein) veins.push(...placed(strokeLines([[[0, vein * 0.22], [0, vein * 0.84]]], 0.5), path(t), lean(t) + turn));
  };
  const s = (h * (1 - bare)) / 42;
  const pairs = (count: number, draw: (i: number, side: 1 | -1, t: number, k: number) => void, top = 0.94) => {
    for (let i = 0; i < count; i++) for (const side of [1, -1] as const) draw(i, side, bare + ((top - bare) * (i + (side < 0 ? 0.35 : 0))) / count, i / count);
  };
  if (kind === "wheat") {
    pairs(5, (_, side, t) => add([leaf(14.5 * s, 5.4 * s, 0.1)], t, side * -31, 14.5 * s));
    add([leaf(16 * s, 5.6 * s, 0.1)], 0.9, 0, 16 * s);
  } else if (kind === "eucalyptus") {
    pairs(4, (_, side, t, k) => { const d = (13.5 - 4 * k) * s; add([leaf(d, d * 0.62, 0.02)], t, side * -54, d); });
    add([leaf(10 * s, 6.4 * s, 0.02)], 0.93, 0, 10 * s);
  } else if (kind === "olive") {
    pairs(5, (_, side, t, k) => add([leaf((16 - 5 * k) * s, 4.5 * s, 0.15)], t, side * -42, (16 - 5 * k) * s));
    add([leaf(14 * s, 4.6 * s, 0.15)], 0.93, 0, 14 * s);
  } else if (kind === "lavender") {
    pairs(6, (_, side, t, k) => add([leaf((7.6 - 2.4 * k) * s, (4.4 - 1.2 * k) * s, 0.05)], side > 0 ? t : t - 0.35 * ((0.94 - bare) / 6), side * -46));
    add([leaf(8 * s, 4 * s, 0.05)], 0.95, 0);
    for (const side of [1, -1]) leaves.push(...placed([leaf(13 * s, 3 * s, 0.1)], path(bare - 0.09), lean(bare) - side * 52));
  } else if (kind === "fern") {
    pairs(9, (_, side, t, k) => add([leaf((15 * sin(PI * (0.22 + 0.72 * (1 - k))) + 4) * s, 3.8 * s, 0.2)], t, side * -58));
    add([leaf(9 * s, 3.6 * s, 0.1)], 0.95, 0);
  } else if (kind === "hearts") {
    const heart = (size: number) => fitted(iconOutline("heart"), size, size, 0, size * 0.42);
    pairs(3, (i, side, t) => { const d = (11.5 - i * 1.6) * s; add(heart(d), t, side * -52); });
    add(heart(14 * s), 0.9, 0);
  } else if (kind === "palm") {
    // Coração largo, com fendas de cada lado que não chegam ao meio.
    const size = 31 * s;
    const face = transform([leaf(1, 1.04, 0.44)], size, 0, 0, 0);
    const lobes = unite(face, [1, -1].flatMap((side) => transform(circle(size * 0.44), 1, 0, side * size * 0.26, size * 0.14)));
    const cuts = [0.14, 0.36, 0.57].flatMap((t, i) => [1, -1].flatMap((side) => strokeLines([[[side * size * (0.19 - i * 0.025), size * (t + 0.06)], [side * size * 0.8, size * (t - 0.06 + i * 0.12)]]], (2.8 - i * 0.4) * s)));
    const hole = [1, -1].flatMap((side) => [0.3, 0.5].flatMap((t) => transform([leaf(4.4 * s, 1.9 * s, 0)], 1, side * -66, side * size * 0.07, size * t)));
    leaves.push(...placed(subtract(subtract(lobes, cuts), hole), path(0.62), lean(0.62)));
    veins.push(...placed(strokeLines([[[0, size * 0.06], [0, size * 0.9]]], 0.6), path(0.62), lean(0.62)));
  }
  return { solid: union([...stem(kind === "palm" ? 0.66 : 0.95), ...leaves]), veins: union(veins) };
}

// ---- Plantas de tela ----

/** Junta malhas soltas numa só. */
const gather = (shells: Shell[]): Shell => {
  const points: number[] = [];
  const faces: number[] = [];
  for (const shell of shells) {
    const from = points.length / 3;
    for (let i = 0; i < shell.points.length; i++) points.push(shell.points[i]);
    for (let i = 0; i < shell.faces.length; i++) faces.push(from + shell.faces[i]);
  }
  return { points, faces };
};
interface Petal { at: P3; turn: number; rise: number; long: number; wide: number; thick: number; curl: number; tip?: number }
/** Folha carnuda: sai de `at` para o lado `turn`, subindo `rise` graus e fechando `curl` graus até a ponta. */
function petal({ at, turn, rise, long, wide, thick, curl, tip = 0.3 }: Petal): Shell {
  const [c, s] = [cos(turn), sin(turn)];
  const rings: P3[][] = [];
  let [r, z] = [0, 0];
  const steps = 11;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = ((rise + curl * t) * PI) / 180;
    if (i) { r += (cos(angle) * long) / steps; z += (sin(angle) * long) / steps; }
    const w = max(0.06, (wide / 2) * min(1, 0.42 + t * 1.6) * (t < 1 - tip ? 1 : Math.sqrt(max(0, 1 - ((t - 1 + tip) / tip) ** 2))) * (0.8 + 0.2 * sin(PI * t)));
    const h = max(0.05, (thick / 2) * (w / (wide / 2)) ** 0.7);
    rings.push(Array.from({ length: 12 }, (_, k): P3 => {
      const a = (k / 12) * TAU;
      const [u, v] = [cos(a) * w, sin(a) * h * (sin(a) > 0 ? 0.55 : 1)];
      const [fx, fz] = [r - sin(angle) * v, z + cos(angle) * v];
      return [at[0] + c * fx - s * u, at[1] + s * fx + c * u, at[2] + fz];
    }));
  }
  return stitch(rings, false);
}
const GOLDEN = PI * (3 - Math.sqrt(5));
const ROSETTES = { sage: ["#8FB59A", "#7AA489", "#B9CDB4"], lilac: ["#A99BC4", "#8FA3A8", "#C9B3CF"], lime: ["#9CC07A", "#7FAE62", "#C4D79A"], wine: ["#8C4A5E", "#6E8F6A", "#B9788A"] } as const;
/** Suculenta em roseta de raio `r`. `z` é onde ela encosta na terra. */
export function succulent(name: string, x: number, y: number, z: number, r: number, tone: keyof typeof ROSETTES = "sage", spin = 0): BuiltObject {
  const count = 34;
  const petals = Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    return petal({ at: [0, 0, r * 0.1 + t * r * 0.26], turn: spin + i * GOLDEN, rise: 8 + 66 * t ** 1.2, long: r * (1 - 0.66 * t), wide: r * (0.42 - 0.2 * t), thick: r * 0.13, curl: 26, tip: 0.5 });
  });
  const tones = ROSETTES[tone];
  const band = (from: number, to: number, color: string) => turnedPart("Suculenta", color as SlabColor, gather(petals.slice(from, to)));
  return { name, lay: { y: z, z: -y }, shiftX: x, slabs: [band(0, 15, tones[0]), band(15, 27, tones[1]), band(27, count, tones[2])] };
}
/** Folhagem cheia, com folhas largas que abrem e caem: de `n` folhas e `high` mm. `wall` não deixa folha ir para trás. */
export function foliage(name: string, x: number, y: number, z: number, high: number, n = 20, tones = ["#4F8A4C", "#6BA65A"], wall = false): BuiltObject {
  const groups: Shell[][] = [[], []];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const free = i * GOLDEN + 0.4;
    const turn = wall && sin(free) > 0.1 ? -free : free;
    const rise = 84 - 52 * (1 - t) ** 0.8;
    const long = high * (0.62 + 0.3 * sin(i * 2.4) ** 2);
    const reach = long * 0.48;
    const a = (rise * PI) / 180;
    const top: P3 = [cos(turn) * cos(a) * reach, sin(turn) * cos(a) * reach, sin(a) * reach];
    const stalk = stitch([0, 1].map((k) => Array.from({ length: 6 }, (_, j): P3 => { const q = (j / 6) * TAU; return [top[0] * k + cos(q) * 0.7, top[1] * k + sin(q) * 0.7, top[2] * k]; })), false);
    groups[i % 2].push(stalk, petal({ at: top, turn, rise: rise - 12, long: long * 0.6, wide: long * 0.27, thick: 0.9, curl: -62, tip: 0.72 }));
  }
  return { name, lay: { y: z, z: -y }, shiftX: x, slabs: groups.map((group, i) => turnedPart(`Folhas ${i}`, tones[i] as SlabColor, gather(group))) };
}
/** Terra no vaso, um pouco abaixo da boca. */
export const soil = (x: number, y: number, z: number, r: number): BuiltObject => ({ name: "Terra", lay: { y: z, z: -y }, shiftX: x, slabs: [{ part: "Terra", color: "#4A3A2E", region: circle(r * 2), z0: -2, z1: 0 }] });
