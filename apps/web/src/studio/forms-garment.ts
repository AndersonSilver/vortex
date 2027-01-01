/**
 * Roupa que veste a lata: moletom, jaqueta college, puffer, camisa de time e terno. É a forma das
 * canecas de roupa; os ajustes dizem o que cada uma tem.
 *
 * Tudo é desenhado no corpo da lata de 350 ml e depois abre, fecha ou estica até a lata escolhida. As
 * alturas são contadas da mesa e a volta do tronco é medida em mm a partir do meio da frente.
 *
 * Imprime em pé e sem suporte: nada que salta da parede nasce com mais de uns 50 graus.
 */
import { block, clamp, egg, flow, join, meet, mix, noise, profile, smooth, TAU, tube, type Field, type Knot } from "./field";
import { creases, limb, patch, pleat, REACH, ribbed, seam, thread, type Crease } from "./cloth";
import { fabricOf } from "./fabrics";
import type { Form, Spec } from "./forms";
import { AROUND as LAP } from "./skins";

const { abs, atan2, cos, exp, floor, max, min, PI, sin, sqrt } = Math;
const len = (x: number, y: number) => sqrt(x * x + y * y);
const n = (spec: Spec, key: string) => Number(spec[key]);
const FAR = 30;
/** Furo do fundo: deixa o ar sair quando a lata entra, e por ele se empurra a lata. */
const HOLE = 13;
/** Calombo macio de altura 1 e largura `w`. */
const bump = (x: number, w: number) => exp(-((x / w) ** 2));

/** Medidas do desenho: raio do vão, altura até o pescoço, raio em que a volta é medida e o fundo. */
export const GARMENT = { inner: 33.5, neck: 104, around: 39, floor: 3 } as const;
const [NECK, AROUND] = [GARMENT.neck, GARMENT.around];

export type Wear = "hoodie" | "varsity" | "puffer" | "jersey" | "suit";

/** Um lado não é espelho do outro: cada repuxado aparece duas vezes, com um desvio. */
const both = (list: Crease[]): Crease[] =>
  list.flatMap(([s0, z0, s1, z1, size, width, bow = 0], i): Crease[] => {
    const off = ((i * 37) % 11) / 11 - 0.5;
    return [
      [s0, z0, s1, z1, size, width, bow],
      [-s0 + 2 * off, z0 + 4 * off, -s1 - 3 * off, z1 + 5 * off, size * (1 - 0.3 * off), width, -bow],
    ];
  });

interface Cut {
  /** Raio do tronco em cada altura. */
  torso: [number, number][];
  /** Altura da barra de malha. 0 quando não há. */
  hem: number;
  drape: Crease[];
  arm: Knot[];
  /** Onde a manga vira punho, em mm andados. */
  cuff: number;
  /** Altura de que as mangas podem começar a sair da parede. */
  ramp: number;
}

/** Mão no bolso: do ombro ao cotovelo e de volta para a frente. */
const POCKET_ARM: Knot[] = [[27, 2, 95, 9], [35, 4, 87, 12], [40.5, 6.5, 74, 11.9], [43.5, 7.5, 60, 11.4], [44.5, 4.5, 46, 11.7], [42, -8, 36.5, 11.4], [36.5, -21, 31, 10.4], [31, -29.5, 28.5, 7.9], [23.5, -35, 28, 6.8], [15, -38, 28.5, 6]];
/** Costas: ondas largas que descem do ombro e a sobra perto da barra. */
const BACK: Crease[] = [[84, 72, 112, 52, 1.5, 3.6, -3], [78, 56, 108, 36, 1.3, 3.2, -3], [74, 38, 104, 24, 1.3, 2.8, -2.5]];
const SWEAT: Crease[] = both([[47, 64, 26, 54, 1.5, 2.6, 1.5], [49, 57, 30, 45, 1.2, 2.6, 2], [36, 92, 24, 80, 0.7, 3], [32, 27, 12, 19, 0.8, 2.2, -1.5], ...BACK]);

const CUTS: Record<Wear, Cut> = {
  // A barra justa, o pano que cai por cima dela e o ombro.
  hoodie: { torso: [[0, 36.6], [12.4, 36.6], [14, 38.2], [17.5, 40], [24, 40.4], [40, 39.6], [60, 39], [78, 39.2], [90, 38.8], [98, 37.6], [104, 36.6], [112, 36.4]], hem: 13, drape: SWEAT, arm: POCKET_ARM, cuff: 84, ramp: 14 },
  varsity: { torso: [[0, 36.8], [13.4, 36.8], [15, 38.4], [18, 39.8], [26, 40], [44, 39.4], [62, 39], [78, 39.2], [90, 38.8], [98, 37.6], [104, 36.8], [112, 36.6]], hem: 14, drape: SWEAT, arm: POCKET_ARM, cuff: 84, ramp: 15 },
  puffer: { torso: [[0, 37.2], [5.6, 37.2], [7, 38], [11, 38.6], [60, 38.4], [90, 38.2], [98, 37.4], [104, 36.8], [120, 36.8]], hem: 6.5, drape: [], arm: POCKET_ARM.map(([x, y, z, r], i): Knot => [x, y, z, i < 7 ? r - 0.6 : r]), cuff: 86, ramp: 7 },
  jersey: {
    torso: [[0, 40.4], [4, 40.1], [30, 39.3], [60, 38.9], [80, 39.1], [90, 38.7], [98, 37.5], [104, 36.6], [112, 36.4]],
    hem: 0,
    drape: both([[46, 60, 24, 40, 1.1, 3, 2], [50, 48, 34, 14, 1.2, 3.2, 2], [38, 34, 30, 4, 0.9, 3], [82, 74, 96, 44, 1.2, 3.8, -2], [78, 50, 88, 10, 1.3, 3.6, -2], [102, 40, 108, 4, 0.9, 3.4]]),
    arm: [[27, 2, 95, 9], [35, 3, 88, 12], [41.5, 4, 78, 12.6], [46.5, 4.5, 68, 12.6], [50, 5, 59, 12.4]],
    cuff: 41,
    ramp: 47,
  },
  suit: {
    torso: [[0, 40.8], [18, 40], [44, 38.4], [58, 38.6], [78, 39.6], [90, 39], [98, 37.6], [104, 36.6], [112, 36.4]],
    hem: 0,
    drape: both([[33, 62, 10, 48, 0.8, 2.6, 1], [32, 32, 9, 45, 0.8, 2.6, -1], [86, 80, 104, 52, 0.9, 3.8, -2], [82, 44, 98, 16, 0.8, 3.6, -2]]),
    arm: [[27, 2, 95, 10], [35.5, 4, 88.5, 11.8], [41, 6, 76, 11.4], [43.4, 6.5, 60, 10.9], [43.8, 4, 44, 10.6], [43.2, -1, 28, 10.2], [42.2, -5.5, 12, 9.8], [41.6, -8, -4, 9.6]],
    cuff: 85.5,
    ramp: -40,
  },
};

/** Raio do tronco em cada altura do desenho: é onde a etiqueta e as peças coladas assentam. */
export const torsoOf = (wear: Wear) => profile(CUTS[wear].torso).r;
/** Quantas faixas de altura têm a mesma cor: a barra e a parte de cima do puffer. */
export const HEMS: Record<Wear, number> = { hoodie: 13, varsity: 14, puffer: 6.5, jersey: 0, suit: 0 };
/** De que altura para cima a manga impressa à parte existe. É o corte que apoia na mesa. */
export const ARM_FOOT: Record<Wear, number> = { hoodie: 24, varsity: 24, puffer: 24, jersey: 50, suit: 0 };

/** Onde a manga encontra o tronco, em mm da volta, em cada altura. */
const armhole = (z: number) => 34 + 9 * smooth(82, 54, z) - 2.5 * smooth(88, 102, z);

/** Pano da manga: vincos que apertam por dentro do cotovelo, abrem por fora e se amontoam no punho. */
function bentFolds(along: number, phi: number, side: number): number {
  const inside = 0.5 + 0.5 * cos(phi);
  const turn = side > 0 ? phi : -phi;
  let fold = 0;
  // No cotovelo os vincos se cruzam em leque: um sobe, o outro desce.
  for (const [at, size, width, tilt] of [[37, 1.3, 2.8, 5.5], [44.5, 1.6, 2.9, -4], [51.5, 1.6, 3.3, 2.6], [58.5, 1.6, 3.1, -3.2], [66, 1.6, 2.8, 4.6]]) {
    fold += size * inside ** 1.3 * pleat((along - at - side * 1.4 - tilt * turn - 1.1 * turn * turn) / width, 0.7);
  }
  // Por fora, ondas compridas que descem torcendo do ombro ao punho.
  fold += twists(along, turn, [[2.3, 1.5, 0.03, 16, 60], [-2.4, 1.4, -0.027, 22, 72], [3.1, 1.2, 0.034, 46, 84], [1.2, 1.1, 0.03, 8, 40]]);
  // Sobra de pano empurrada pelo punho.
  fold += 1.6 * pleat((along - 79.5 - 1.5 * sin(phi * 2 + side)) / 2.3, 0.7) + 1.1 * pleat((along - 73.5 + 2.2 * sin(phi + 1 + side)) / 2.2, 0.6);
  return fold * smooth(6, 18, along);
}
/** Vincos que correm ao longo da manga: [lado em que nasce, altura, quanto torce por mm, começo, fim]. */
function twists(along: number, turn: number, list: number[][]): number {
  let fold = 0;
  for (const [from, size, slope, start, end] of list) {
    const off = turn - from - (along - start) * slope;
    fold += size * pleat((off - TAU * Math.round(off / TAU)) / 0.3, 0.55) * smooth(start, start + 10, along) * smooth(end, end - 14, along);
  }
  return fold;
}
const straightFolds = (along: number, phi: number, side: number) => {
  const turn = side > 0 ? phi : -phi;
  const bend = (at: number, size: number, tilt: number) => size * (0.5 + 0.5 * cos(phi)) * pleat((along - at - tilt * turn - turn * turn) / 3, 0.5);
  return 0.8 * twists(along, turn, [[1.4, 1, 0.02, 12, 62], [-1.6, 0.9, -0.02, 20, 80], [2.8, 0.8, 0.02, 30, 86]]) + bend(42, 1.1, 3) + bend(49, 1.3, -3) + bend(56, 1, 2.4);
};
const shortFolds = (along: number, phi: number, side: number) => 0.9 * twists(along, side > 0 ? phi : -phi, [[0.5, 1.2, 0.02, 14, 60], [-0.9, 1.1, -0.02, 18, 60], [2, 1.1, 0.015, 10, 56], [-2.4, 1, -0.02, 14, 60]]);

/** Gomo acolchoado: cheio no meio, preso na costura e enrugado perto dela. */
const quilt = (t: number, across: number, size: number) => {
  const near = sqrt(sin(PI * t) ** 2 + 0.004);
  return size * (near ** 0.55 - 0.55) + 0.55 * noise(across * 0.42, floor(t) * 3.7, 2) * (1 - near) * smooth(0.02, 0.2, near);
};
/** Altura de um gomo do tronco e da manga. */
const PUFF = { torso: 13.1, sleeve: 11.4 };

// ---- Gola ----

/** A mesma curva de 0 a π, já calculada: ela é consultada milhões de vezes. */
function tabled(curve: (side: number) => number): (side: number) => number {
  const STEPS = 2048;
  const values = Float64Array.from({ length: STEPS + 2 }, (_, i) => curve(min(PI, (i / STEPS) * PI)));
  return (side) => {
    const at = clamp(side / PI) * STEPS;
    const i = floor(at);
    return values[i] + (values[i + 1] - values[i]) * (at - i);
  };
}

/** Altura da beirada do capuz e de onde ele nasce no tronco, conforme o lado: 0 na frente, π atrás. */
const rimOf = tabled((side) => NECK + 3 + 25 * (0.5 - 0.5 * cos(side)) ** 0.85 - 11 * bump(side, 0.34));
const footOf = tabled((side) => NECK - 8 - 4 * smooth(0.5, 1.7, side) - 22 * smooth(1.7, PI, side) ** 1.8 - 5 * bump(side, 0.45));

function hoodRadius(theta: number, z: number): number {
  const side = abs(theta);
  const [low, high] = [footOf(side), rimOf(side)];
  const t = (z - low) / max(high - low, 4);
  const back = smooth(1, PI, side);
  // Cheio no meio, fechando um pouco perto da beirada.
  let out = 1.6 + mix(5.6, 11.5, back) * smooth(-0.02, 0.5, t) * (1 - 0.42 * smooth(0.5, 1.05, t));
  // Dobras que correm com a beirada e se perdem perto do queixo.
  const sway = 0.035 * sin(theta * 3 + 0.6) + 0.025 * sin(theta * 5 + 2);
  const calm = smooth(0.35, 0.9, side);
  out += 1.7 * calm * sqrt(max(high - low, 0) / 32) * pleat((t - 0.28 - sway) / 0.1, 0.5);
  out += 1.5 * calm * (0.5 + 0.5 * back) * pleat((t - 0.53 + sway * 1.3) / 0.085, 0.5);
  // Nasce da parede em rampa, para imprimir sem suporte.
  return mix(37, 36.6, clamp(t)) + min(out, 1.6 + max(0, z - low) * 0.95);
}

/** Decote: até onde a parede sobe em cada ponto da volta. */
const necklines: Record<string, (s: number) => number> = {
  crew: (s) => NECK - 5 * bump(s, 17),
  vee: (s) => NECK - 17 * max(0, 1 - sqrt(s * s + 1.5) / 17),
  polo: (s) => NECK - 11 * max(0, 1 - sqrt(s * s + 1.5) / 9),
};

/** As estampas da camisa, no plano da frente: negativo onde há a segunda cor. */
export const JERSEYS = { plain: "Lisa", columns: "Listras em pé", rows: "Listras deitadas", band: "Faixa no peito", sash: "Diagonal", halves: "Metades" } as const;
function jerseyMark(kind: string, s: number, z: number): number {
  const wave = (value: number, pitch: number) => pitch / 4 - abs((((value / pitch) % 1) + 1) % 1 - 0.5) * pitch;
  if (kind === "columns") return wave(s, (TAU * AROUND) / 16);
  if (kind === "rows") return wave(z + 1, 21);
  if (kind === "band") return abs(z - 60) - 9;
  if (kind === "sash") return abs(s) > (PI * AROUND) / 2 ? abs((PI * AROUND - abs(s)) * (s > 0 ? 1 : -1) - (z - 52) * 0.8) * 0.78 - 8 : abs(s - (z - 52) * 0.8) * 0.78 - 8;
  if (kind === "halves") return s;
  return FAR;
}

export function garment(spec: Spec): Form {
  const [inner, tall, part, wear] = [n(spec, "inner"), n(spec, "tall"), String(spec.part), String(spec.wear) as Wear];
  const [wide, stretch] = [inner - GARMENT.inner, NECK / tall];
  const cut = CUTS[wear];
  const { hem } = cut;
  const torso = profile(cut.torso).r;
  const drape = creases(cut.drape);
  const [front, neck, pocket] = [String(spec.front), String(spec.neck), String(spec.pocket)];
  const [cords, arm, extra] = [n(spec, "cords"), n(spec, "handle"), String(spec.extra)];
  const hood = neck === "hood";
  /** Quais cores saem em parte separada: o resto fica no corpo. */
  const split = String(spec.split);
  /** O fio do tecido: a volta do tronco e a da manga têm o próprio número de pontos, e ele corre ao longo da manga. */
  const weave = fabricOf(String(spec.skin));
  const plain = spec.skin === "smooth";
  /** Entre estas alturas o desenho passa pelo meio da frente: os dentes do zíper e os botões dão lugar. */
  const [gap0, gap1] = [n(spec, "gap0"), n(spec, "gap1")];
  const puffed = wear === "puffer";
  /** Cores em peças coladas: a roupa sai inteira e só muda de cor por altura. */
  const apart = n(spec, "apart") === 1;
  const arms = apart && n(spec, "arms") === 1;
  /** Os retângulos lisos onde a etiqueta assenta: [volta de, até, altura de, até]. */
  const patches = apart && spec.flat ? String(spec.flat).split("|").map((item) => item.split(",").map(Number)) : [];
  const flatAt = (s: number, z: number) => patches.reduce((most, [s0, s1, z0, z1, back]) => {
    const at = back ? (s > 0 ? s - PI * AROUND : s + PI * AROUND) : s;
    return max(most, smooth(3.5, 0, max(s0 - at, at - s1, z0 - z, z - z1)));
  }, 0);
  /** Com etiqueta perto da barra, a emenda da frente do paletó para em cima dela. */
  const labelled = wear === "suit" ? flatAt(0, 12) : 0;
  /** Onde a gola pousa no ombro. */
  const foot = wear === "suit" ? 95 : neck === "rib" ? 98 : 99;
  const folds = wear === "suit" ? straightFolds : wear === "jersey" ? shortFolds : puffed ? (along: number, phi: number) => quilt((along - 6) / PUFF.sleeve, phi * 11, 3.4) * smooth(6, 14, along) : bentFolds;
  const sleeve = limb(flow(cut.arm, 8), wear === "jersey" ? [-0.2, 0.1, -0.9] : [-0.45, -0.55, 0.25]);

  // ---- O que vai por cima do pano ----
  const surface = (theta: number, z: number) => {
    const base = torso(z);
    return hood && z > footOf(abs(theta)) ? max(base, hoodRadius(theta, z)) : base;
  };
  const pin = (s: number, z: number, out: number, r: number): Knot => {
    const [t, k] = [s / AROUND, surface(s / AROUND, z) + out];
    return [sin(t) * k, -cos(t) * k, z, r];
  };
  const strings = !cords
    ? []
    : [1, -1].map((side): Field => {
        const low = (side > 0 ? 60 : 63) + (cords === 2 ? 15 : 0);
        const rope = tube(
          flow([[13.5, 97.5, -0.6], [13.2, 94.5, 1.5], [12, 88, 1.1], ...(cords === 2 ? [] : [[11.2, 80, 0.8], [11.6, 72, 0.8]]), [11, low + 7, 0.8]].map(([s, z, out]) => pin(side * s, z, out, 1.15)), 6),
          // Três fios torcidos, com o vão fino entre eles.
          (along, x, y) => 0.3 * abs(sin(along * 1.35 + 1.5 * atan2(x - side * 11, -y - 38))) - 0.15,
        );
        const [kx, ky, kz] = pin(side * 11, low + 6, 0.9, 0);
        // Ponteira lisa, com um friso em cima.
        const tip = tube([pin(side * 11, low + 5, 0.7, 1.35), pin(side * 10.9, low - 1, 0.2, 1.3), pin(side * 10.9, low - 3.4, 0, 1.15)], (along) => 0.28 * smooth(1.9, 1.6, abs(along - 2.6)) * smooth(0.3, 0.5, abs(along - 2.6)));
        const [ex, ey, ez] = pin(side * 13.5, 97.6, 0, 0);
        return (x, y, z) => {
          const knot = egg(x - kx, y - ky, z - kz, 2.1, 2.1, 1.8) - 0.26 * abs(sin((x - kx) * 1.3 + (z - kz) * 1.6));
          // Ilhós de metal por onde o cordão sai.
          const near = len(x - ex, z - ez) < 5 && abs(y - ey) < 6;
          const ring = near ? len(len(atan2(x, -y) * AROUND - side * 13.5, z - 97.6) - 2, len(x, y) - surface(atan2(x, -y), z) - 0.25) - 0.62 : 5;
          return min(rope(x, y, z), knot, tip(x, y, z), ring);
        };
      });

  const zipTop = puffed && !hood ? 99 : hood ? 90 : 92;
  /** Fita do zíper, dentes, cursor e puxador. `s` é a volta, `z` a altura e `f` quanto sai do pano. */
  const zipper = (s: number, z: number, f: number): number => {
    if (abs(s) > 9 || z > zipTop + 8) return FAR;
    // No desenho a fita e os dentes param de um lado e continuam do outro.
    const hidden = gap1 > gap0 ? min(z - gap0, gap1 - z) : -FAR;
    let d = FAR;
    if (hidden < 0) {
      // Dente de um lado, dente do outro.
      const row = 2.1;
      const own = (offset: number) => abs((((z + offset) / row) % 1) - 0.5) * row;
      d = max(min(block(s - 0.5, f + 0.1, own(0), 1, 0.85, 0.52, 0.16), block(s + 0.5, f + 0.1, own(row / 2), 1, 0.85, 0.52, 0.16)), z - zipTop, hidden);
    }
    const at = z - zipTop;
    // Cursor estreito, com a ponte por onde passa o puxador.
    const cursor = min(block(s, f - 0.6, at + 2.4, 2.3 - 0.35 * smooth(-1.5, -5, at), 1.35, 2.7, 0.55), block(s, f - 2, at + 2.4, 0.6, 0.8, 1.8, 0.4));
    const slim = 1.15 + 0.6 * smooth(5, 13, -at);
    const pull = max(block(s, f - 0.9, at + 9.4, slim, 1.15, 4.9, 0.4), -block(s, f - 2.1, at + 11.9, 0.75, 0.75, 1.3, 0.5));
    return min(d, cursor, pull);
  };
  /** O pano dobrado dos dois lados do zíper, com o canal dos dentes no meio e um pesponto em cada lado. */
  const placket = (s: number, z: number) => {
    const m = abs(s);
    if (m > 9 || (front !== "zip" && front !== "zipbody")) return 0;
    const live = smooth(zipTop + 2, zipTop, z) * (gap1 > gap0 ? smooth(0, 1, max(gap0 - z, z - gap1)) : 1);
    return live * (0.55 * smooth(7.5, 3.4, m) * smooth(1.75, 2.05, m) - 0.35 * smooth(2.05, 1.75, m) + thread(z, m - 3.9));
  };
  const zipOf = (s: number, z: number, f: number) => zipper(s, z, f - (puffed ? 1.6 : 0)) * 0.9;
  /** Botão de pressão ou de casa. */
  const stud = (s: number, z: number, f: number, at: number, r: number, holes: boolean): number => {
    const q = len(s, z - at);
    if (q > r + 4) return q - r;
    let d = meet(q - r, abs(f) - 1.5 - 0.4 * bump(q - r + 0.7, 0.6), 0.6);
    if (holes) d = max(d, -max(len(abs(s) - 0.85, abs(z - at) - 0.85) - 0.55, 0.7 - f));
    return d;
  };
  const SNAPS = [7, 25, 42, 59, 76, 92];

  // ---- Terno ----
  const vee = patch([[-14.5, 112], [14.5, 112], [13.4, 100], [0.9, 50], [-0.9, 50], [-13.4, 100]]);
  const lapel = patch([[0.6, 49.5], [10, 60], [23.6, 82], [26, 88.6], [18.4, 87.8], [12.2, 96], [6.8, 72]]);
  const collar = patch([[18, 88.8], [24.6, 91.6], [23, 99], [20, 112], [13, 112], [12.4, 97]]);
  const wing = patch([[1, 98.5], [8.2, 88.5], [14, 99], [13, 108], [3.4, 108]]);
  const knot = patch([[-4.4, 100.5], [4.4, 100.5], [2.7, 91.5], [-2.7, 91.5]]);
  const blade = patch([[-2.3, 92], [2.3, 92], [5.9, 62], [0, 48], [-5.9, 62]]);
  const slot = patch([[20.4, 67.2], [31, 68.8], [30.7, 71.8], [20.1, 70.2]]);
  const scarf = patch([[21.4, 70], [22.4, 77.4], [24.4, 74.6], [26.2, 79], [28, 75.4], [29.6, 77.6], [30, 71.4]]);
  /** Camisa, gravata e lapela. Devolve o que pertence a cada cor. */
  const dress = (s: number, z: number, f: number) => {
    const m = abs(s);
    const out = { shirt: FAR, tie: FAR, lapel: FAR };
    if (f > 9 || f < -11 || m > 44) return out;
    const open = vee(s, z);
    // Colada, a camisa traz o colarinho dela: aqui fica só o fundo liso do encaixe.
    out.shirt = apart ? max(open, f + 0.2) : min(max(open, f - 0.05 - 0.3 * bump(m - 2.4, 0.5)), meet(wing(m, z), f - 1.5, 0.5));
    if (extra === "bow") {
      const loop = egg(m - 6.2, f - 1.6, z - 96.5, 6, 2.5, 2.3 + 0.36 * m) + 0.6 * bump(z - 96.5, 0.8) * smooth(8, 3, m);
      out.tie = join(loop, block(s, f - 1.8, z - 96.5, 2.1, 2.3, 2.6, 1.2), 0.5);
    } else if (extra === "tie") {
      out.tie = min(meet(knot(s, z), f - 3, 1), max(meet(blade(s, z), f - 2 + 0.02 * s * s, 0.7), open + 0.2));
    }
    if (s > 10) out.tie = min(out.tie, meet(scarf(s, z), f - 1.1 - 0.5 * sin(s * 1.6), 0.4));
    out.lapel = min(meet(lapel(m, z), f - 1.9 - thread(lapel.along, lapel(m, z) + 1.5), 0.45), meet(collar(m, z), f - 2.3, 0.7));
    return out;
  };
  const rose = pin(18.2, 80.5, 2.6, 0);
  const flower: Field = (x, y, z) => {
    if (!n(spec, "flower")) return FAR;
    const [a, b, c] = [x - rose[0], y - rose[1], z - rose[2]];
    const [q, t] = [len(a, c), atan2(a, c)];
    // Pétalas em espiral.
    return egg(a, b, c, 4.6, 2.8, 4.6) + 0.42 * sin(q * 3.4 - t * 2) * smooth(4.4, 2.4, q);
  };

  const grip: Field = (() => {
    if (!arm) return () => FAR;
    const top = hood ? 0 : 6;
    // O pé da alça nasce acima da barra, que pode ter outra cor.
    const up = hem > 8 ? hem - 3.5 : 0;
    const round = tube(flow([[0, 37, 13 + up, 8], [0, 52, 25.5 + up, 7], [0, 66, 40 + up * 0.8, 6.4], [0, 70, 57 + top / 2 + up * 0.3, 6.2], [0, 65, 72 + top, 6.4], [0, 52, 81.5 + top, 6.8], [0, 36, 88 + top, 7.6]], 8));
    return (x, y, z) => (abs(x) > 15 ? abs(x) - 7 : meet(round(x, y, z), abs(x) - 7, 4.5));
  })();

  // ---- Bolsos ----
  const pouch = patch([[-33, hem + 2.5], [33, hem + 2.5], [34, 22], [31.5, 28], [18.5, 51], [-18.5, 51], [-31.5, 28], [-34, 22]]);
  /** Distância até a boca do bolso: negativa do lado de dentro, onde a mão some. */
  const mouthOf = (s: number, z: number) => {
    if (pocket === "pouch") return front === "zip" || front === "zipbody" ? max(pouch(s, z), 5.4 - abs(s)) : pouch(s, z);
    if (pocket === "welt") return (abs(s) - 30.5) * 0.9 + (z - 22) * 0.42;
    return FAR;
  };

  /** O que o último ponto encontrou, para separar as cores. */
  const seen = { body: 0, arm: FAR, cuff: FAR, m: 0, hood: FAR, neck: FAR, pocket: FAR, welt: FAR, lapel: FAR, shirt: FAR, tie: FAR, s: 0, r: 0, f: 0 };

  /** A gola, quando não é capuz. */
  const collarOf = (theta: number, s: number, r: number, z: number): number => {
    const side = abs(theta);
    if (neck === "rib") {
      const high = 112 - 12 * bump(side, 0.42);
      const low = 98 - 3 * bump(side, 0.6);
      return meet(meet((r - 38.4 - 0.05 * (z - 98) - 1.1 * ribbed(theta, 112)) * 0.8, z - high, 1.8), low - z, 0.8);
    }
    if (neck === "high") {
      const high = 121 - 14 * bump(side, 0.5);
      return meet((r - 38.6 - quilt((z - 96) / 10.4, s, 2.6)) * 0.75, max(z - high, 96 - z), 2.2);
    }
    const line = necklines[neck] ?? necklines.crew;
    const down = line(s) - z;
    const steep = neck === "vee" ? 0.72 : 0.92;
    if (neck === "polo") {
      // Gola virada: duas pontas que caem sobre o peito.
      const fall = 8.5 + 7 * bump(side - 0.28, 0.24) - 9 * bump(side, 0.13);
      return meet(meet((r - torso(z) - 2.4 - 0.05 * down) * 0.85, -down * steep, 0.8), down * steep - fall, 0.8);
    }
    return meet(meet((r - torso(z) - 1.1) * 0.85, -down * steep, 0.8), down * steep - 4.6, 0.6);
  };

  // ---- A roupa inteira ----
  const cloth = (x: number, y: number, z: number): number => {
    const r = len(x, y);
    const theta = atan2(x, -y);
    const [side, s] = [abs(theta), theta * AROUND];
    const base = torso(z);
    seen.s = s;
    seen.r = r;
    seen.f = r - base;
    seen.arm = seen.cuff = seen.hood = seen.neck = seen.pocket = seen.welt = seen.lapel = seen.shirt = seen.tie = FAR;
    /** O mesmo lugar na frente e nas costas: 0 no meio de cada uma, o maior no lado. */
    const m = min(abs(s), PI * AROUND - abs(s));
    seen.m = m;
    let body = r - base;
    const rest = body;
    const patched = patches.length ? flatAt(s, z) : 0;
    let woven = 0;
    if (body < 6 && body > -3) {
      if (z < hem) {
        const edge = smooth(0, 1, z) * smooth(hem, hem - 1, z);
        body -= puffed ? 0.5 * noise(s * 0.55, 1, z * 0.12) * edge : ribbed(theta, 112) * edge;
      } else {
        // Na frente, onde vai o desenho, o pano quase não faz dobra.
        const calm = 1 - smooth(30, 22, abs(s)) * smooth(50, 55, z) * smooth(98, 90, z);
        const back = 1 - 0.8 * smooth(24, 14, PI * AROUND - abs(s)) * n(spec, "backed");
        if (puffed) body -= n(spec, "level") ? 2.6 : mix(mix(1.6, quilt((z - hem) / PUFF.torso, s, 3.3) + 1.2, smooth(4.6, 9, abs(s))), 2.6, flatAt(s, z));
        else {
          const gather = hem ? 1.5 * noise(theta * 7.5, 3, 1) * bump(z - hem - 4, 6) : 0;
          body -= (gather + drape(s, z) * (0.25 + 0.75 * calm) * back) * smooth(hem, hem + 3, z);
        }
        // O tecido para antes das costuras, como na roupa de verdade.
        if (!plain) {
          const off = m - armhole(z);
          const edge = front === "snap" ? 6 : 5;
          const seams = min(z > 50 ? max(smooth(-0.6, -1.4, off), smooth(4, 4.8, off)) : 1, front === "none" ? 1 : max(patched, smooth(edge, edge + 0.8, abs(s))));
          woven = weave((theta / TAU) * LAP, z) * smooth(hem + 5, hem + 6, z) * seams;
        }
        // Barra virada, com a costura.
        if (!hem) body -= 0.35 * smooth(5.2, 4.8, z) + thread(s, z - 3.6);
        else if (!puffed) body -= thread(s, z - hem - 4.4) * 0.9;
        // Costura do ombro à axila.
        if (z > 50 && !puffed) {
          const off = m - armhole(z);
          body -= (wear === "suit" ? 0.55 : 1) * (seam(off) + thread(z, off - 1.7) + (wear === "suit" ? 0 : thread(z, off - 3))) * smooth(50, 55, z);
        }
        if (front === "snap") body -= 0.8 * smooth(6, 5.7, abs(s)) + thread(z, abs(s) - 4.7);
        // Um lado do paletó passa por cima do outro.
        if (wear === "suit" && z < 52) body -= 0.9 * smooth(0.25, -0.25, s - 1 - 7 * smooth(26, 0, z) ** 2) * smooth(-20, -8, s) * mix(1, smooth(20, 30, z), labelled);
      }
      body -= placket(s, z);
    }
    // Embaixo da etiqueta não passa vinco, botão nem emenda. O tecido, sim: ele é inteiro e a etiqueta vai por cima.
    if (!puffed && patched) body = mix(body, rest, patched);
    body -= woven;
    body *= 0.86;
    seen.body = body;
    let d = body;
    // Mangas.
    const near = pocket !== "none" && y < 0 && z < 60;
    const inPocket = near ? mouthOf(s, z) : FAR;
    const hand = near ? (pocket === "pouch" ? pouch(s, z) : inPocket) : FAR;
    if (abs(x) > 5 && z < 112 && r < 66 && r > base - 9) {
      const lean = x > 0 ? 1 : -1;
      const hit = sleeve(abs(x), y, z);
      const gap = hit.d;
      let a = gap;
      const reached = a < REACH;
      if (a < 7) {
        const short = wear === "jersey";
        if (hit.along > cut.cuff && !short && wear !== "suit") a -= puffed ? 0.4 * noise(hit.phi * 5, 2, 2) - 0.6 : 0.7 * ribbed(hit.phi, 26) + 0.15;
        else {
          // Junto do tronco as dobras se acalmam: ali elas só fariam um rasgo.
          a -= folds(hit.along, hit.phi, lean) * (puffed ? 1 : 0.15 + 0.85 * smooth(0.5, 6, r - base)) + (short || wear === "suit" ? 0 : 0.5 * bump(hit.along - cut.cuff + 1.6, 1) + thread(hit.phi * 9, hit.along - cut.cuff + 3.2));
          if (short) a -= 0.5 * smooth(cut.cuff - 0.3, cut.cuff + 0.3, hit.along) + thread(hit.phi * 12, hit.along - cut.cuff - 1.2);
          if (!plain) a -= weave(((hit.phi * lean) / TAU) * (LAP / 4), hit.along) * (short ? smooth(cut.cuff, cut.cuff - 1, hit.along) : wear === "suit" ? smooth(6, 7, z) : smooth(cut.cuff - 4, cut.cuff - 5, hit.along));
        }
        if (wear === "suit") {
          // O punho da camisa aparece embaixo da manga, e três botões atrás.
          a += 1.3 * smooth(5.4, 4.8, z);
          for (const at of [9, 13.4, 17.8]) a -= 0.9 * smooth(2.1, 1.5, len((hit.phi + 1.9 * lean * -1) * 10, z - at));
        }
      }
      if (reached) {
        a = max(a * 0.8, (r - base - 1.2 - max(0, z - cut.ramp) * 1.02) * 0.7);
        // A manga curta acaba num corte reto.
        if (wear === "jersey") a = meet(a, (abs(x) - 50) * 0.362 + (y - 5) * 0.052 - (z - 59) * 0.931, 0.8);
        // Chega na gola rente ao tronco e some embaixo dela.
        if (!hood) a = max(a, (r - base - 0.2 - max(0, foot - z) * 1.25) * 0.62);
        // Da boca do bolso para dentro a mão afina e some: o bolso é cheio.
        a += max(0, -0.8 - hand);
        seen.arm = a;
        seen.cuff = wear === "suit" ? z - 5.1 : cut.cuff - hit.along;
        // No ombro a manga nasce do tronco; mais embaixo ela só encosta nele.
        // A emenda larga some antes de a manga sair do alcance, senão fica um degrau no peito.
        d = join(d, a, 2.2 + 8.2 * smooth(70, 88, z) * (hood ? 1 : smooth(foot, foot - 7, z)) * smooth(REACH - 0.5, REACH * 0.35, gap));
      }
    }
    // Bolso: o pano levanta onde a mão entra.
    if (inPocket < 8 && z > hem - 1) {
      const open = exp(-(((abs(s) - (pocket === "welt" ? 27 : 25)) / 11) ** 2) - ((z - 30) / (pocket === "welt" ? 12 : 10)) ** 2);
      const rise = (pocket === "welt" ? 10.2 : 8.6) * open * smooth(0, 7, z - hem - 1);
      if (pocket === "pouch") {
        // Ao lado do zíper quem faz a borda é o canal dele, e a linha corre na altura.
        const run = pouch(s, z) < inPocket ? z : pouch.along;
        const stitch = thread(run, inPocket + 1.6) + thread(run, inPocket + 3);
        const lift = 1.35 + rise + 0.25 * bump(inPocket + 0.7, 0.7) + stitch + 0.6 * noise(s * 0.16, z * 0.12, 7) + (plain ? 0 : weave((theta / TAU) * LAP, z) * smooth(-3.8, -4.6, inPocket));
        seen.pocket = meet(inPocket, (r - base - lift) * 0.72, 0.55);
        d = join(d, seen.pocket, 0.25);
      } else {
        const puff = puffed ? quilt((z - hem) / PUFF.torso, s, 2.2) + 1 : 0;
        seen.pocket = meet(inPocket, (r - base - rise - puff + 0.6) * 0.72, 1.1);
        // Debrum inclinado na boca do bolso.
        seen.welt = meet(max(inPocket, -4.6 - inPocket, abs(z - 31) - 12.5), (r - base - rise - puff - 1 - thread(z, inPocket + 3.4)) * 0.72, 0.5);
        d = min(join(d, seen.pocket, 1), seen.welt);
      }
    }
    // Capuz.
    if (hood && z > 60) {
      const high = rimOf(side);
      const outer = hoodRadius(theta, z);
      let h = (r - outer) * 0.72;
      if (abs(h) < 4) {
        const down = high - z;
        // Bainha da beirada com duas costuras, e a emenda das costas.
        const rim = 0.4 * smooth(6.5, 6.2, down) + thread(s, down - 5.1) + thread(s, down - 3.6);
        const spine = (PI - side) * AROUND;
        h -= (rim + (seam(spine) + thread(z, spine - 1.7)) * smooth(6, 9, down) + (plain ? 0 : weave((theta / TAU) * LAP, z) * smooth(6.8, 7.6, down) * smooth(2.4, 3.2, spine))) * 0.72;
      }
      // Beirada redonda, com o pano dobrado.
      h = meet(meet(h, (z - high) * 0.8, 2.6), (footOf(side) - z) * 0.7, 0.8);
      h = meet(h, outer - 4.6 - r - max(0, NECK + 3 - z) * 0.9, 2.4);
      seen.hood = h;
      d = join(d, h, 0.9);
    }
    if (wear === "suit" && y < 0 && z > 44) {
      const { shirt, tie, lapel: flap } = dress(s, z, r - base);
      // Dentro do decote o paletó dá lugar à camisa.
      d = min(max(d, -max(vee(s, z), -(r - base + 0.6))), shirt, tie, flap);
      seen.shirt = shirt;
      seen.tie = min(tie, flower(x, y, z));
      seen.lapel = flap;
      d = min(d, seen.tie);
      if (s > 12) d = min(d, (seen.welt = meet(slot(s, z), r - base - 1.5, 0.5)));
    }
    if (arm && y > 0) d = join(d, grip(x, y, z), 2.5);
    // Acima do decote só fica a gola.
    if (hood) {
      if (z > NECK - 24) d = max(d, min(seen.hood, (z - min(NECK - 2, rimOf(side) - 5)) * 0.7));
    } else if (z > 70) {
      if (wear === "suit") {
        // Colarinho da camisa: um anel que aparece por cima do paletó.
        const ring = meet(meet(r - 36.6, z - 108.6 + 5 * bump(side, 0.3), 0.8), 98 - z, 0.5);
        // A gola do paletó dá a volta e encontra a lapela.
        const low = 96.5 - 7 * smooth(34, 20, abs(s));
        const fold = max(meet(meet(r - base - 2.3, z - (apart ? 103.2 : 106.4), 1.6), (low - z) * 0.8, 0.8), 15 - abs(s));
        d = min(meet(d, z - (apart ? 103.1 : 104), 1), ring, fold);
        seen.lapel = min(seen.lapel, fold);
        seen.shirt = min(seen.shirt, max(ring, -fold));
      } else {
        seen.neck = collarOf(theta, s, r, z);
        const line = necklines[neck] ? necklines[neck](s) : min(NECK - 1, neck === "rib" ? 110 - 12 * bump(side, 0.42) : 118 - 14 * bump(side, 0.5));
        d = join(meet(d, (z - line) * (neck === "vee" || neck === "polo" ? 0.7 : 0.9), 1), seen.neck, 0.6);
      }
    }
    return d;
  };

  /** O que é de outra cor e fica por cima: cordões, zíper, botões. */
  const trinkets = (x: number, y: number, z: number): number => {
    if (y > 0) return FAR;
    const { s, f } = seen;
    let d = FAR;
    if (strings.length && z > 50 && z < 106 && abs(s) < 25 && f < 11) d = min(strings[0](x, y, z), strings[1](x, y, z));
    if (front === "zip") d = min(d, zipOf(s, z, f));
    if (abs(s) < 9 && front === "snap") for (const at of SNAPS) if (at < gap0 - 3 || at > gap1 + 3) d = min(d, stud(s, z, f - 1, at, 2.9, false));
    if (abs(s) < 9 && wear === "suit") for (const at of [45, 29]) if (at < gap0 - 3 || at > gap1 + 3) d = min(d, stud(s, z, f - 1.2, at, 2.7, true));
    if (abs(s) < 9 && neck === "polo") for (const at of [88, 81]) d = min(d, stud(s, z, f - 0.6, at, 1.6, false));
    return d;
  };

  const bored = !split && part !== "cord" && part !== "trim" && part !== "sleeve" && part !== "arms";
  const shape = (x: number, y: number, z: number): number => {
    // Dentro da lata e longe da roupa não há o que calcular.
    const far = len(x, y);
    if (far < 27 && z > 10) return GARMENT.inner - far;
    // A parede de dentro é um cilindro liso: ali o pano de fora não muda nada.
    if (bored && far < 34.3 && z > 10 && z < 84) return GARMENT.inner - far;
    if (far > 68 && (!arm || y < 20)) return far - 62;
    if (far > 82) return far - 78;
    let d = cloth(x, y, z);
    const whole = d;
    const { arm: a, body, cuff, hood: h, pocket: p, s, r, m } = seen;
    const over = trinkets(x, y, z);
    // De quem é cada ponto da parede: negativo por dentro da parte.
    const armIn = min(max((armhole(z) - 1.9 - m) * 0.8, 52 - z), a < REACH ? a - body : FAR);
    // Por dentro a parede é toda da cor do corpo.
    const sleeveIn = max(armIn, -p, -seen.welt, hood ? -h : -seen.neck, apart ? -1.8 - seen.f : 35.2 - r);
    // O punho da manga curta é só o que passa da parede.
    let trimIn = max(sleeveIn, cuff, wear === "jersey" ? 0.9 - seen.f : -FAR);
    let cordIn = FAR;
    let otherIn = sleeveIn;
    if (hem) trimIn = min(trimIn, z - hem);
    if (hood && z > NECK - 20) trimIn = min(trimIn, max(r - (hoodRadius(s / AROUND, z) - 3.4), NECK - 4 - z));
    if (neck === "rib" || wear === "jersey") trimIn = min(trimIn, seen.neck);
    if (neck === "high") trimIn = min(trimIn, max(r - 37.4, NECK - 5 - z));
    if (wear === "varsity") {
      // Duas listras na barra e nos punhos, e os debruns na cor da manga.
      cordIn = min(max(abs(abs(z - 7) - 2.3) - 1.05, whole - 0.2, -whole - 1.6), FAR);
      otherIn = min(otherIn, seen.welt);
    }
    if (puffed && spec.block === "yoke") otherIn = hem + PUFF.torso * 5 - z;
    if (wear === "jersey") cordIn = max(jerseyMark(String(spec.mark), s, z), (seen.f - 4) * 0.8, -armIn, -seen.neck, -whole - 1.6);
    if (wear === "suit") {
      const shirt = max(seen.shirt, -seen.lapel, -seen.tie);
      trimIn = min(shirt, max(sleeveIn, cuff));
      cordIn = seen.tie;
      otherIn = max(seen.lapel, -seen.tie);
    }
    // A lata entra por cima.
    const bore = (value: number) => max(value, HOLE - r, min(GARMENT.inner - r, z - GARMENT.floor));
    d = bore(d);
    if (arms) {
      // A folga da cola fica metade de cada lado.
      if (part === "arms") return max(d, sleeveIn + 0.06);
      d = max(d, 0.06 - sleeveIn);
    }
    if (part === "cord") {
      // O que é colado por fora entra um pouco na roupa, e só.
      const own = min(max(over, -whole - 1.1), bore(max(whole, cordIn)));
      return own;
    }
    if (!split.includes("c")) d = min(d, max(over, -whole - 1.1));
    // Zíper da cor do pano: nasce com ele.
    if (front === "zipbody" && y < 0) d = min(d, max(zipOf(s, z, seen.f), -whole - 1.1));
    const cut0 = (value: number, mask: number) => max(value, -mask);
    if (split.includes("c")) d = cut0(d, cordIn);
    if (part === "trim") return max(d, trimIn);
    if (split.includes("t")) d = cut0(d, trimIn);
    if (part === "sleeve") return max(d, otherIn);
    if (split.includes("s")) d = cut0(d, otherIn);
    return d;
  };

  const drop = 0.62 * min(1, 1 / stretch);
  /** A faixa de altura desta parte, em mm da mesa. A manga à parte desce até a mesa. */
  const lift = part === "arms" ? Math.round(ARM_FOOT[wear] / stretch / 0.2) * 0.2 : 0;
  const [low, high] = [part === "arms" ? lift : n(spec, "low") || 0, n(spec, "high") || 0];
  const body: Field = (x, y, z) => {
    const r = len(x, y);
    const k = r > 0.01 ? max(r - wide, 0.01) / r : 1;
    const at = z + lift;
    return max(shape(x * k, y * k, at * stretch) * drop, low - at, high ? at - high : -FAR);
  };
  /** Cordões, zíper e gravata só existem na frente: a conta fica lá. */
  const small = part === "cord" && (wear === "hoodie" || wear === "puffer" || wear === "suit");
  const reach = (wear === "jersey" ? 68 : 62) + wide;
  const peak = (hood ? NECK + 30 : NECK + 20) / stretch;
  const box = { x: [-reach, reach], y: [-54 - wide, (arm ? 79 : 52) + wide], z: [low - lift, (high ? min(peak, high + 1) : peak) - lift] } as Form["box"];
  return { body, box: small ? { ...box, x: [-36 - wide, 36 + wide], y: [box.y[0], -20] } : box };
}
