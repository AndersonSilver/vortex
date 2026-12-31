/**
 * Letra bastão e números traço a traço, na ordem e no sentido em que se ensina a escrever. O quadro
 * de cada letra tem 100 de altura; a largura é a da letra.
 */
import type { Point } from "./geometry";

export interface Glyph {
  width: number;
  /** Na ordem de escrever. O primeiro ponto é onde o lápis encosta. */
  strokes: Point[][];
  /** Acento e cedilha: sulco sem número. */
  marks: Point[][];
}

/** Arco de elipse, em graus: 0 é a direita e 90, o alto. */
const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number): Point[] => {
  const steps = Math.max(6, Math.ceil(Math.abs(to - from) / 6));
  return Array.from({ length: steps + 1 }, (_, i): Point => { const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
};

const BASE: Record<string, [width: number, ...strokes: Point[][]]> = {
  A: [80, [[40, 100], [0, 0]], [[40, 100], [80, 0]], [[14, 35], [66, 35]]],
  B: [60, [[0, 100], [0, 0]], [[0, 100], [32, 100], ...arc(32, 76, 24, 24, 90, -90), [0, 52]], [[0, 52], [34, 52], ...arc(34, 26, 26, 26, 90, -90), [0, 0]]],
  C: [74, arc(46, 50, 46, 50, 48, 312)],
  D: [72, [[0, 100], [0, 0]], [[0, 100], [24, 100], ...arc(24, 50, 48, 50, 90, -90), [0, 0]]],
  E: [56, [[0, 100], [0, 0]], [[0, 100], [56, 100]], [[0, 52], [46, 52]], [[0, 0], [56, 0]]],
  F: [54, [[0, 100], [0, 0]], [[0, 100], [54, 100]], [[0, 52], [44, 52]]],
  G: [80, [...arc(46, 50, 46, 50, 48, 360), [92, 50]].map(([x, y]): Point => [Math.min(x, 80), y]), [[80, 44], [46, 44]]],
  H: [66, [[0, 100], [0, 0]], [[66, 100], [66, 0]], [[0, 52], [66, 52]]],
  I: [0, [[0, 100], [0, 0]]],
  J: [48, [[48, 100], [48, 26], ...arc(24, 26, 24, 26, 0, -170)]],
  K: [60, [[0, 100], [0, 0]], [[58, 100], [0, 42]], [[18, 58], [60, 0]]],
  L: [52, [[0, 100], [0, 0], [52, 0]]],
  M: [84, [[0, 100], [0, 0]], [[0, 100], [42, 34]], [[84, 100], [42, 34]], [[84, 100], [84, 0]]],
  N: [68, [[0, 100], [0, 0]], [[0, 100], [68, 0]], [[68, 0], [68, 100]]],
  O: [90, arc(45, 50, 45, 50, 90, 450)],
  P: [58, [[0, 100], [0, 0]], [[0, 100], [32, 100], ...arc(32, 74, 26, 26, 90, -90), [0, 48]]],
  Q: [90, arc(45, 50, 45, 50, 90, 450), [[56, 26], [88, -4]]],
  R: [60, [[0, 100], [0, 0]], [[0, 100], [32, 100], ...arc(32, 74, 26, 26, 90, -90), [0, 48]], [[26, 48], [60, 0]]],
  S: [60, [...arc(31, 75, 27, 25, 28, 270), ...arc(29, 25, 31, 25, 90, -152)]],
  T: [68, [[34, 100], [34, 0]], [[0, 100], [68, 100]]],
  U: [66, [[0, 100], [0, 33], ...arc(33, 33, 33, 33, 180, 360), [66, 100]]],
  V: [76, [[0, 100], [38, 0]], [[76, 100], [38, 0]]],
  W: [110, [[0, 100], [28, 0]], [[55, 78], [28, 0]], [[55, 78], [82, 0]], [[110, 100], [82, 0]]],
  X: [70, [[0, 100], [70, 0]], [[70, 100], [0, 0]]],
  Y: [70, [[0, 100], [35, 48]], [[70, 100], [35, 48], [35, 0]]],
  Z: [66, [[0, 100], [66, 100], [0, 0], [66, 0]]],
  "0": [66, arc(33, 50, 33, 50, 90, 450)],
  "1": [28, [[0, 76], [28, 100], [28, 0]]],
  "2": [60, [...arc(30, 71, 29, 29, 160, -24), [0, 0], [60, 0]]],
  "3": [58, [...arc(27, 76, 27, 24, 150, -90)], [...arc(27, 26, 31, 26, 90, -150)]],
  "4": [66, [[42, 100], [0, 32], [66, 32]], [[48, 62], [48, 0]]],
  "5": [58, [[8, 100], [4, 56], ...arc(27, 32, 31, 32, 128, -145)], [[8, 100], [54, 100]]],
  "6": [62, [...arc(62, 32, 62, 68, 96, 180), ...arc(31, 31, 31, 31, 180, 540)]],
  "7": [60, [[0, 100], [60, 100], [20, 0]]],
  "8": [60, [...arc(30, 76, 26, 24, 40, 270), ...arc(30, 26, 30, 26, 90, -270), ...arc(30, 76, 26, 24, -90, 40)]],
  "9": [62, [...arc(31, 69, 31, 31, 0, 360), [62, 69], [54, 0]]],
};
const ACCENTS: Record<string, (mid: number) => Point[]> = {
  "\u0301": (x) => [[x - 6, 0], [x + 12, 18]],
  "\u0300": (x) => [[x + 6, 0], [x - 12, 18]],
  "\u0302": (x) => [[x - 18, 0], [x, 17], [x + 18, 0]],
  "\u0303": (x) => Array.from({ length: 15 }, (_, i): Point => [x - 20 + (i / 14) * 40, 9 + Math.sin((i / 14) * Math.PI * 2) * 7]),
  "\u0308": (x) => [[x - 14, 8], [x - 13, 8]],
};

export const canTrace = (char: string) => char.normalize("NFD")[0].toUpperCase() in BASE;

/** Letra acentuada encolhe para o acento caber na mesma altura. */
export function glyphOf(char: string): Glyph | null {
  const [base, ...extra] = [...char.toUpperCase().normalize("NFD")];
  const found = BASE[base];
  if (!found) return null;
  const [width, ...strokes] = found;
  const above = extra.filter((mark) => mark in ACCENTS);
  const low = extra.includes("\u0327");
  const [k, up] = above.length ? [0.68, 0] : low ? [0.84, 16] : [1, 0];
  const place = (line: Point[]) => line.map(([x, y]): Point => [x * (above.length || low ? 0.88 : 1), y * k + up]);
  const wide = width * (above.length || low ? 0.88 : 1);
  return {
    width: wide,
    strokes: strokes.map(place),
    marks: [
      ...above.map((mark) => ACCENTS[mark](wide / 2).map(([x, y]): Point => [x, y + 88])),
      ...(above.includes("\u0308") ? [[[wide / 2 + 13, 92], [wide / 2 + 14, 92]] as Point[]] : []),
      ...(low ? [[[wide / 2 + 3, 13], [wide / 2 + 7, 3], [wide / 2 - 5, -5]] as Point[]] : []),
    ],
  };
}

const length = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);
export const pathLength = (line: Point[]) => line.slice(1).reduce((sum, point, i) => sum + length(line[i], point), 0);
/** Ponto a `at` do começo do traço, e para onde ele vai ali, em graus. */
export function along(line: Point[], at: number): { point: Point; angle: number } {
  let left = at;
  for (let i = 1; i < line.length; i++) {
    const step = length(line[i - 1], line[i]);
    if (step > 0 && (left <= step || i === line.length - 1)) {
      const t = Math.min(1, left / step);
      const [a, b] = [line[i - 1], line[i]];
      return { point: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], angle: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI };
    }
    left -= step;
  }
  return { point: line[0], angle: 0 };
}
