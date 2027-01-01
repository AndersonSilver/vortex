/**
 * A cor de um triângulo pintado. Liso, é o número da cor. Com mais de uma, é uma árvore de cortes no
 * mesmo formato que o Bambu Studio grava, para ler e escrever o arquivo dele sem perder nada.
 */
export type Point = [number, number, number];
export interface Split {
  /** Os quatro bits do arquivo: em quantos lados cortou e qual é o lado especial. */
  code: number;
  kids: Cell[];
}
export type Cell = number | Split;

const middle = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];

/** Os pedaços de um triângulo cortado, na ordem em que o arquivo os guarda. */
export function parts(code: number, a: Point, b: Point, c: Point): [Point, Point, Point][] {
  const [p, q, r] = [
    [a, b, c],
    [b, c, a],
    [c, a, b],
    [a, b, c],
  ][code >> 2];
  const cuts = code & 3;
  if (cuts === 1) {
    const m = middle(q, r);
    return [
      [m, r, p],
      [p, q, m],
    ];
  }
  if (cuts === 2) {
    const [m, n] = [middle(p, q), middle(p, r)];
    return [
      [q, r, n],
      [m, q, n],
      [p, m, n],
    ];
  }
  const [m, n, o] = [middle(p, q), middle(q, r), middle(r, p)];
  return [
    [m, n, o],
    [n, r, o],
    [m, q, n],
    [p, m, o],
  ];
}

/** Lê o texto do arquivo, que vem de trás para a frente. `dye` troca o número da cor pelo nosso. */
export function readMarks(text: string, dye: (tint: number) => number): Cell {
  let at = text.length;
  const next = () => (at > 0 ? parseInt(text[--at], 16) || 0 : 0);
  const read = (depth: number): Cell => {
    const code = next();
    const cuts = code & 3;
    if (cuts && depth <= 24) return { code, kids: Array.from({ length: cuts + 1 }, () => read(depth + 1)) };
    let tint = code >> 2;
    if (tint === 3) {
      let more = next();
      while (more === 15) {
        tint += 15;
        more = next();
      }
      tint += more;
    }
    return dye(tint);
  };
  return read(0);
}

/** O contrário de `readMarks`. No arquivo a primeira cor é 1: o zero quer dizer "a do objeto". */
export function writeMarks(cell: Cell): string {
  const out: number[] = [];
  const write = (one: Cell) => {
    if (typeof one !== "number") {
      out.push(one.code);
      one.kids.forEach(write);
      return;
    }
    const tint = one + 1;
    if (tint < 3) return void out.push(tint << 2);
    out.push(12);
    let more = tint - 3;
    for (; more >= 15; more -= 15) out.push(15);
    out.push(more);
  };
  write(cell);
  return out
    .reverse()
    .map((value) => value.toString(16).toUpperCase())
    .join("");
}

export function eachLeaf(cell: Cell, a: Point, b: Point, c: Point, put: (tint: number, a: Point, b: Point, c: Point) => void): void {
  if (typeof cell === "number") return put(cell, a, b, c);
  parts(cell.code, a, b, c).forEach((corners, i) => eachLeaf(cell.kids[i], ...corners, put));
}
/** Uma cor só para o triângulo todo: a do primeiro pedaço, que no corte em quatro é o do meio. */
export const leafOf = (cell: Cell): number => (typeof cell === "number" ? cell : leafOf(cell.kids[0]));
export function tintsIn(cell: Cell, into: Set<number>): void {
  if (typeof cell === "number") into.add(cell);
  else for (const kid of cell.kids) tintsIn(kid, into);
}

/** Troca uma cor por outra, sem mexer no que é de outra cor. */
export function dye(cell: Cell, from: number, to: number): Cell {
  if (typeof cell === "number") return cell === from ? to : cell;
  const kids = cell.kids.map((kid) => dye(kid, from, to));
  if (typeof kids[0] === "number" && kids.every((kid) => kid === kids[0])) return kids[0];
  return kids.every((kid, i) => kid === cell.kids[i]) ? cell : { code: cell.code, kids };
}
export const hasTint = (cell: Cell, tint: number): boolean => (typeof cell === "number" ? cell === tint : cell.kids.some((kid) => hasTint(kid, tint)));

/** Onde a tinta pega. */
export interface Shape {
  /** 1 quando o triângulo está todo dentro, -1 quando está todo fora, 0 quando a borda passa por ele. */
  side: (a: Point, b: Point, c: Point) => number;
  has: (point: Point) => boolean;
}
const gap = (a: Point, b: Point) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

/** Pinta o que cai dentro da forma. Na borda corta o triângulo ao meio, pelo lado maior, até `least` mm. */
export function dab(cell: Cell, a: Point, b: Point, c: Point, shape: Shape, tint: number, least: number, depth = 0): Cell {
  if (cell === tint) return cell;
  const side = shape.side(a, b, c);
  if (side < 0) return cell;
  if (side > 0) return tint;
  let split = cell;
  if (typeof split === "number") {
    // O lado oposto a cada canto.
    const [bc, ca, ab] = [gap(b, c), gap(c, a), gap(a, b)];
    const longest = Math.max(bc, ca, ab);
    if (longest <= least * least || depth >= 22) return shape.has([(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3]) ? tint : split;
    split = { code: ((longest === bc ? 0 : longest === ca ? 1 : 2) << 2) | 1, kids: [split, split] };
  }
  const { code, kids } = split;
  const next = parts(code, a, b, c).map((corners, i) => dab(kids[i], ...corners, shape, tint, least, depth + 1));
  if (typeof next[0] === "number" && next.every((kid) => kid === next[0])) return next[0];
  return next.every((kid, i) => kid === kids[i]) ? cell : { code, kids: next };
}

/** O ponto do triângulo mais perto de `p`, em distância ao quadrado. */
export function reachOf(p: Point, a: Point, b: Point, c: Point): number {
  const less = (u: Point, v: Point): Point => [u[0] - v[0], u[1] - v[1], u[2] - v[2]];
  const dot = (u: Point, v: Point) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const [ab, ac, ap] = [less(b, a), less(c, a), less(p, a)];
  const [d1, d2] = [dot(ab, ap), dot(ac, ap)];
  if (d1 <= 0 && d2 <= 0) return dot(ap, ap);
  const bp = less(p, b);
  const [d3, d4] = [dot(ab, bp), dot(ac, bp)];
  if (d3 >= 0 && d4 <= d3) return dot(bp, bp);
  const cp = less(p, c);
  const [d5, d6] = [dot(ab, cp), dot(ac, cp)];
  if (d6 >= 0 && d5 <= d6) return dot(cp, cp);
  const at = (v: number, w: number) => gap(p, [a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w]);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return at(d1 / (d1 - d3), 0);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return at(0, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    const w = (d4 - d3) / (d4 - d3 + (d5 - d6));
    return at(1 - w, w);
  }
  const whole = 1 / (va + vb + vc);
  return at(vb * whole, vc * whole);
}

export function ball(center: Point, radius: number): Shape {
  const wide = radius * radius;
  const has = (point: Point) => gap(point, center) <= wide;
  return { has, side: (a, b, c) => (has(a) && has(b) && has(c) ? 1 : reachOf(center, a, b, c) > wide ? -1 : 0) };
}
export function band(low: number, high: number): Shape {
  return {
    has: ([, , z]) => z >= low && z <= high,
    side: (a, b, c) => {
      const [under, over] = [Math.min(a[2], b[2], c[2]), Math.max(a[2], b[2], c[2])];
      // Encostar na borda não é estar dentro: a face deitada no limite fica com quem ela fecha.
      if (under >= low && over <= high) return 1;
      return over <= low || under >= high ? -1 : 0;
    },
  };
}
