/** Objetos que só aparecem na tela, para a peça ser vista em uso: toalha, óculos, doce, copo, notebook e o que vai dentro dos estojos. */
import { fitted, moved, rr, soft, turned } from "./bits";
import { crisp } from "./daily-bits";
import { iconOutline } from "./design";
import { intersect, normalize, offset, rect, strokeLines, subtract, union, unite, type Point, type Poly } from "./geometry";
import { circle, clean, type BuiltObject, type Slab, type SlabColor } from "./model-kit";
import { standing, turnedPart } from "./models-school";
import { stitch } from "./mug";

const flatSlab = (part: string, color: string, region: Poly[], z0: number, z1: number): Slab => ({ part, color: color as SlabColor, region, z0, z1 });
const STEEL = "#C9CED8";
const BRASS = "#D9B04C";

/** Corpo de revolução deitado no chão do vão, apontado para `angle`. `rings`: [ao longo, raio]. */
function lying(part: string, color: string, rings: [number, number][], [x, y, z]: [number, number, number], angle: number, sides = 20): Slab {
  const a = (angle * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return turnedPart(part, color as SlabColor, stitch(crisp(rings).map(([along, r]) => Array.from({ length: sides }, (_, i): [number, number, number] => {
    const t = (i / sides) * Math.PI * 2;
    return [x + along * c - Math.cos(t) * r * s, y + along * s + Math.cos(t) * r * c, z + Math.sin(t) * r];
  })), false));
}
/** Argola em pé, no plano que passa pelo eixo da altura. */
function hoopUp(part: string, color: string, radius: number, thick: number, z: number): Slab {
  const sides = 14;
  return turnedPart(part, color as SlabColor, stitch(Array.from({ length: 40 }, (_, i) => {
    const a = (i / 40) * Math.PI * 2;
    return Array.from({ length: sides }, (_, j): [number, number, number] => {
      const t = (j / sides) * Math.PI * 2;
      const r = radius + Math.cos(t) * thick;
      return [Math.cos(a) * r, Math.sin(t) * thick, z + Math.sin(a) * r];
    });
  }), true));
}

// ---- Casa ----

/** Toalha pendurada pelo meio: franzida em cima, aberta embaixo. `top` é a altura do gancho. */
export function towel(top: number, z: number, long = 128): BuiltObject {
  const fold = (k: number): Poly[] => [normalize(Array.from({ length: 120 }, (_, i): Point => {
    const a = (i / 120) * Math.PI * 2;
    const wave = 1 + 0.13 * Math.sin(a * 9) + 0.05 * Math.sin(a * 4 + 1);
    return [Math.cos(a) * 39 * k * wave, Math.sin(a) * 12 * (0.55 + 0.45 * k) * wave];
  }))];
  const wide = (t: number) => 0.3 + 0.7 * Math.sin((Math.min(1, t * 1.25) * Math.PI) / 2);
  const steps = 64;
  const hue = (t: number) => (t > 0.8 && t < 0.84) || (t > 0.87 && t < 0.91) ? "#FFFFFF" : "#F2907C";
  return {
    name: "Toalha", lay: { y: top - long, z },
    slabs: clean(Array.from({ length: steps }, (_, i) => { const t = (i + 0.5) / steps; return flatSlab("Toalha", hue(t), fold(wide(t)), long * (1 - (i + 1) / steps), long * (1 - i / steps)); })),
  };
}

/** Notebook fechado, em pé, com adesivos na tampa. Centrado em z = 0. */
export function laptop(w: number, h: number, thick: number, low: number): Slab[] {
  const body = rr(w, h, 11, 0, low + h / 2);
  const half = thick / 2;
  const mid = low + h * 0.62;
  const sticker = (key: string, size: number, x: number, y: number, tone: string, spin = 0): Slab[] => {
    const art = moved(turned(fitted(iconOutline(key), size, size), spin), x, mid + y);
    return [flatSlab("Adesivo", "#FFFFFF", offset(art, 2), half, half + 0.3), flatSlab("Adesivo", tone, art, half + 0.3, half + 0.6)];
  };
  return clean([
    flatSlab("Base", "#8E95A3", body, -half, -half * 0.25),
    flatSlab("Fresta", "#2A2D36", offset(body, -0.8), -half * 0.25, -half * 0.1),
    flatSlab("Tampa", "#C3C9D5", body, -half * 0.1, half - 1.2),
    flatSlab("Tampa", "#CDD3DE", offset(body, -0.8), half - 1.2, half),
    ...sticker("bolt", 34, -w * 0.29, 20, "#FFC93C", -8), ...sticker("heart", 30, w * 0.27, 26, "#F2607E", 10), ...sticker("planet", 42, w * 0.02, 4, "#7A4FD0", 6),
    ...sticker("star", 26, -w * 0.13, 46, "#2FA3C7", 14), ...sticker("leaf", 30, w * 0.34, -26, "#4FAE7B", -12), ...sticker("cloud", 34, -w * 0.34, -32, "#6DB4EE", 6),
  ]);
}

/** Óculos de sol de pé, com as hastes dobradas. A base fica em y = `low`. */
export function shades(low: number, z: number): BuiltObject {
  const lens = (s: number, grow: number) => offset(soft([normalize([[s * 6, low + 42], [s * 66, low + 44], [s * 62, low + 14], [s * 44, low + 4], [s * 20, low + 6], [s * 8, low + 20]])], 6), grow);
  const glass = [...lens(-1, 0), ...lens(1, 0)];
  const frame = unite(unite(lens(-1, 3.4), lens(1, 3.4)), [rect(-12, low + 31, 12, low + 37)]);
  return { name: "Óculos", shiftZ: z, slabs: clean([
    flatSlab("Haste", "#1B1D24", unite(rr(118, 5, 2.4, 3, low + 32), rr(118, 5, 2.4, -3, low + 24)), -3.4, -1.6),
    flatSlab("Armação", "#23252E", subtract(frame, glass), -1.4, 2),
    flatSlab("Lente", "#3A2A5E", glass, -0.6, 0.8),
    flatSlab("Reflexo", "#8C6FD8", intersect(glass, [-34, 38].map((x) => normalize([[x - 12, low], [x - 2, low], [x + 20, low + 60], [x + 6, low + 60]]))), 0.8, 1),
  ]) };
}

// ---- Cozinha e festa ----

/** Pacote de papel com janela. A boca fica em y = `top`; ele cresce para baixo e para trás de z = 0. */
export function paperBag(w: number, top: number, long: number): BuiltObject {
  const low = top - long;
  const whole = soft([normalize([[-w / 2, top], [w / 2, top], [w / 2 + 4, top - 26], [w / 2 + 3, low], [-w / 2 - 3, low], [-w / 2 - 4, top - 26]])], 2);
  const puff = 13;
  const depth = (i: number) => 3 + 15 * Math.sin(((i + 1) / puff) * (Math.PI / 2));
  const edge = (i: number) => 15 * (1 - Math.cos((i / puff) * (Math.PI / 2)));
  const face = (i: number) => intersect(offset(whole, -edge(i) * 0.9), [rect(-w, low + edge(i) * 0.5, w, top - edge(i) * 1.6)]);
  const at = -19;
  const window = fitted(iconOutline("heart"), w * 0.44, 46, 0, low + 42);
  const front = at + depth(puff - 1);
  return { name: "Pacote", slabs: clean([
    flatSlab("Papel", "#C99A66", whole, at - 3, at + 3),
    ...Array.from({ length: puff - 1 }, (_, i) => flatSlab("Papel", "#D0A26E", face(i + 1), at + depth(i), at + depth(i + 1))),
    flatSlab("Janela", "#FFFFFF", offset(window, 2.4), front, front + 0.3),
    flatSlab("Arroz", "#F4E7C4", window, front + 0.3, front + 0.5),
  ]) };
}

/** Cupcake de forminha canelada, cobertura em espiral e confeitos. Devolve a altura total junto. */
export const CUPCAKE = 78;
export function cupcake(low: number, z: number): BuiltObject[] {
  const ridged = (rings: [number, number][], waves: number, deep: number) => stitch(rings.map(([h, r]) => Array.from({ length: 144 }, (_, i): [number, number, number] => { const a = (i / 144) * Math.PI * 2; const k = r * (1 + deep * Math.cos(a * waves)); return [Math.cos(a) * k, Math.sin(a) * k, h]; })), false);
  // A cobertura é um cordão que sobe girando: o raio oscila com a altura e com a volta.
  const swirl = stitch(Array.from({ length: 90 }, (_, j) => {
    const t = j / 89;
    return Array.from({ length: 96 }, (_, i): [number, number, number] => {
      const a = (i / 96) * Math.PI * 2;
      const r = Math.max(0.4, 35 * Math.cos((t * Math.PI) / 2) ** 0.8 * (1 + 0.11 * Math.abs(Math.sin(t * Math.PI * 3.5 + a / 2)) - 0.06));
      return [Math.cos(a) * r, Math.sin(a) * r, 36 + t * (CUPCAKE - 36)];
    });
  }), false);
  const tones = ["#FFC93C", "#2FA3C7", "#FFFFFF", "#7A4FD0", "#4FAE7B"];
  const bits = Array.from({ length: 34 }, (_, i): BuiltObject => {
    const t = 0.06 + ((i * 7) % 34) / 34 * 0.62;
    const r = 35 * Math.cos((t * Math.PI) / 2) ** 0.8;
    return { name: `Confeito ${i}`, turn: 20 + i * 137.5, shiftZ: z, slabs: clean([flatSlab("Confeito", tones[i % 5], turned(rr(5.4, 1.9, 0.9), i * 47, 0, low + 36 + t * (CUPCAKE - 36)), r * 0.9, r + 1.3)]) };
  });
  return [{ name: "Cupcake", lay: { y: low, z }, slabs: [
    turnedPart("Forminha", "#7A4FD0", ridged([[0, 22], [0.5, 23], [37, 33], [38, 32], [38.1, 20]], 24, 0.028)),
    turnedPart("Cobertura", "#FBD3DE", swirl),
  ] }, ...bits];
}

/** Copo baixo com bebida, gelo e uma rodela de limão na borda. */
export function drinkGlass(low: number, z: number): BuiltObject[] {
  const clear = turnedPart("Copo", "#DDEBF4", standing(crisp([[0, 1], [0.1, 29], [3, 31], [84, 35], [84.6, 34.4], [84, 33], [5, 29], [5.1, 1]]), 64));
  const cube = (x: number, y: number, h: number, spin: number): Slab => flatSlab("Gelo", "#F3FAFF", turned(rr(17, 17, 2.4), spin, x, y), h, h + 15);
  const slice = circle(34);
  const wedges = Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4 + 0.2; return normalize([[Math.cos(a) * 2, Math.sin(a) * 2], [Math.cos(a - 0.31) * 13, Math.sin(a - 0.31) * 13], [Math.cos(a + 0.31) * 13, Math.sin(a + 0.31) * 13]]); });
  return [
    { name: "Bebida", lay: { y: low, z }, slabs: [turnedPart("Bebida", "#F2762E", standing(crisp([[5.2, 1], [5.3, 28.4], [34, 30]]), 64)), turnedPart("Bebida clara", "#FFB43C", standing([[34, 30], [66, 32.2], [66.1, 0.5]], 64)), ...clean([cube(-14, -12, 58, 18), cube(11, -15, 55, 50), cube(15, 10, 59, 8), cube(-12, 13, 56, 70)])] },
    { name: "Copo", lay: { y: low, z }, slabs: [{ ...clear, glass: true }] },
    { name: "Limão", shiftX: 30, shiftZ: z + 4, slabs: clean([flatSlab("Casca", "#5FAE3E", moved(slice, 0, low + 86), 0, 4), flatSlab("Miolo", "#EAF6C8", moved(offset(slice, -1.8), 0, low + 86), 4, 4.3), flatSlab("Gomos", "#A9D65A", moved(wedges, 0, low + 86), 4.3, 4.6)]) },
  ];
}

// ---- O que vai dentro dos estojos ----

/** Corpo de revolução de pé em (x, y). `rings`: [altura, raio]. */
const round = (part: string, color: string, rings: [number, number][], x = 0, y = 0, sides = 28): Slab =>
  turnedPart(part, color as SlabColor, stitch(rings.map(([z, r]) => Array.from({ length: sides }, (_, i): [number, number, number] => { const a = (i / sides) * Math.PI * 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z]; })), false));

/** Uma cápsula de duas cores e dois comprimidos, para um vão de fundura `d`. */
export function pills(i: number, d: number): Slab[] {
  const duo = ([["#E0503A", "#FFFFFF"], ["#2F6FE0", "#FFE08A"], ["#7A4FD0", "#F4F4F2"]] as const)[i % 3];
  const side = i % 2 ? 1 : -1;
  const at: [number, number, number] = [side, -d * 0.24, 2.9];
  const tablet = (r: number): [number, number][] => [[0, 0.5], [0.05, r - 0.9], [1, r], [2.6, r], [3.5, r - 0.9], [3.6, 0.5]];
  return [
    lying("Cápsula", duo[0], [[-8, 0.3], [-7.4, 1.8], [-6, 2.9], [0.3, 2.9]], at, 20 + i * 31),
    lying("Cápsula", duo[1], [[0, 2.7], [5.6, 2.7], [7, 1.7], [7.6, 0.3]], at, 20 + i * 31),
    round("Comprimido", i % 3 ? "#FFF1D6" : "#F7B7C4", tablet(4.2), side * 3.4, d * 0.28),
    round("Comprimido", "#FFFFFF", tablet(3.3), -side * 4, d * 0.06),
  ];
}

/** Um punhado de parafusos deitados ao longo do vão de w × d. Os vãos da frente têm os menores. */
export function screws(i: number, w: number, d: number, deep: number): Slab[] {
  const r = 1.3 + i * 0.35;
  const head = r * 1.9;
  const long = Math.min(d - 12, 18 + i * 5);
  const tone = i % 2 ? BRASS : STEEL;
  const rows = Math.max(2, Math.floor((w - 3) / (head * 2 + 0.6)));
  const layers = Math.min(3, Math.max(1, Math.floor((deep - 3) / (head * 1.9))));
  return Array.from({ length: layers }, (_, k) => Array.from({ length: rows - (k % 2) }, (_, j) => {
    const x = (j - (rows - 1 - (k % 2)) / 2) * (head * 2 + 0.5);
    const up = (j + k) % 2 ? 90 : -90;
    const tilt = ((j * 5 + k * 7 + i) % 5) - 2;
    const thread = Array.from({ length: Math.round(long / 1.3) }, (_, n): [number, number] => [n * 1.3, r * (n % 2 ? 1 : 0.78)]);
    const at: [number, number, number] = [x, (up > 0 ? -1 : 1) * (long / 2), head + k * head * 1.75];
    return [lying("Cabeça", tone, [[-head * 1.1, head * 0.7], [-head * 0.9, head], [0, head]], at, up + tilt * 2.2, 6), lying("Haste", tone, [...thread, [long, 0.3]], at, up + tilt * 2.2, 12)];
  })).flat(2);
}

/** Três palhetas espalhadas uma sobre a outra. */
export function picks(i: number): Slab[] {
  const one = soft([normalize([[-13, 10], [13, 10], [0, -14]])], 4, 0);
  const tones = [["#F2762E", "#2FA3C7", "#FFC93C"], ["#E0507A", "#4FAE7B", "#8A66E0"], ["#FFFFFF", "#D6453D", "#2F8FE0"], ["#FFC93C", "#7A4FD0", "#F2762E"]][i % 4];
  return tones.map((tone, k) => flatSlab("Palheta", tone, turned(fitted(one, 23, 25), [24, -16, 172][k] + i * 20, [-1, 2, 0][k], [1, 3, -2][k]), k * 1.1, k * 1.1 + 0.9));
}

/** Isca, boia, chumbada ou anzol, para o vão de número `i`. */
export function tackle(i: number, w: number, d: number): Slab[] {
  const long = Math.min(w, d) * 0.72;
  const kind = i % 4;
  if (kind === 0) {
    const r = Math.min(8, long / 3);
    const ball = (from: number, to: number): [number, number][] => Array.from({ length: 13 }, (_, k) => { const a = from + ((to - from) * k) / 12; return [-Math.cos(a) * r, Math.max(0.3, Math.sin(a) * r)]; });
    return [[-w * 0.18, -d * 0.16, 30], [w * 0.16, d * 0.18, 200]].flatMap(([x, y, turn]) => [lying("Boia", "#E0362E", ball(0, Math.PI / 2), [x, y, r], turn), lying("Boia", "#FFFFFF", ball(Math.PI / 2, Math.PI), [x, y, r], turn), lying("Pino", "#23252E", [[-r - 4, 0.8], [r + 4, 0.8]], [x, y, r], turn, 10)]);
  }
  if (kind === 1) {
    // Isca em forma de peixe: corpo roliço que afina no rabo, com olho.
    return ([["#2FA36B", "#FFE08A", 1, 24], ["#F2762E", "#FFF1E0", -1, 204]] as const).flatMap(([back, belly, s, turn]) => {
      const at: [number, number, number] = [s * w * 0.06, s * d * 0.2, 5];
      return [lying("Isca", back, [[-long * 0.5, 0.6], [-long * 0.42, 3], [-long * 0.2, 4.8], [long * 0.05, 4.6]], at, turn), lying("Isca", belly, [[long * 0.05, 4.6], [long * 0.3, 2.8], [long * 0.42, 1.1]], at, turn), lying("Rabo", back, [[long * 0.42, 1], [long * 0.56, 4], [long * 0.57, 0.4]], at, turn)];
    });
  }
  if (kind === 2) return Array.from({ length: 7 }, (_, k): Slab => { const r = 2.6 + (k % 3) * 0.9; const a = k * 2.4; return round("Chumbada", "#8B919D", [[0, 0.5], [r * 0.3, r * 0.75], [r, r], [r * 1.7, r * 0.75], [r * 2, 0.5]], Math.cos(a) * w * 0.27 * Math.sqrt(k / 6), Math.sin(a) * d * 0.3 * Math.sqrt(k / 6), 20); });
  const hook = strokeLines([[[-long * 0.2, long * 0.5], [-long * 0.2, -long * 0.2], ...Array.from({ length: 13 }, (_, k): Point => { const a = Math.PI + (k / 12) * Math.PI; return [long * 0.02 + Math.cos(a) * long * 0.22, -long * 0.2 + Math.sin(a) * long * 0.24]; }), [long * 0.24, long * 0.02], [long * 0.13, -long * 0.1]]], 1.5);
  return [[-w * 0.16, 0, 12], [w * 0.14, -2, -14], [0, 2, 170]].map(([x, y, spin], k) => flatSlab("Anzol", k % 2 ? BRASS : STEEL, turned(unite(hook, subtract(circle(5, -long * 0.2, long * 0.55), circle(2.4, -long * 0.2, long * 0.55))), spin, x, y), k * 1.6, k * 1.6 + 1.4));
}

/** Chupeta de argola para cima, de escudo w × d. O escudo fica na altura `z`. */
export function pacifier(w: number, d: number, z: number): Slab[] {
  const plate = (grow: number) => offset(soft(union([...rr(w, d * 0.78, d * 0.38), ...rr(w * 0.66, d, d * 0.3)]), 3), grow);
  const holes = [-1, 1].flatMap((s) => circle(6, s * w * 0.32, 0));
  return [
    round("Bico", "#F3E3C4", [[z - 27, 0.5], [z - 26, 6], [z - 19, 9.4], [z - 12, 7], [z - 6, 5.4], [z, 8]]),
    ...clean([flatSlab("Escudo", "#6DB4EE", subtract(plate(-1), holes), z, z + 1), flatSlab("Escudo", "#6DB4EE", subtract(plate(0), holes), z + 1, z + 3), flatSlab("Escudo", "#6DB4EE", subtract(plate(-1), holes), z + 3, z + 3.8)]),
    round("Botão", "#FFFFFF", [[z + 3.6, 9], [z + 7, 9], [z + 8.6, 7], [z + 8.7, 0.5]]),
    hoopUp("Argola", "#FFE08A", 11, 2.2, z + 15),
  ];
}

/** Rolo de saquinhos deitado, com a ponta solta do primeiro. */
export function bagRoll(d: number, long: number): Slab[] {
  const r = d / 2;
  const half = long / 2;
  return [
    lying("Rolo", "#8FD3A6", [[-half, r * 0.4], [-half + 0.1, r - 0.8], [-half + 1, r], [half - 1, r], [half - 0.1, r - 0.8], [half, r * 0.4]], [0, 0, r], 0, 48),
    lying("Miolo", "#C99A66", [[-half - 0.4, r * 0.2], [-half - 0.3, r * 0.4], [half + 0.3, r * 0.4], [half + 0.4, r * 0.2]], [0, 0, r], 0, 32),
    ...[-0.5, 0, 0.5].map((k) => lying("Picote", "#6DB98A", [[k * half - 0.3, r + 0.15], [k * half + 0.3, r + 0.15]], [0, 0, r], 0, 48)),
  ];
}
