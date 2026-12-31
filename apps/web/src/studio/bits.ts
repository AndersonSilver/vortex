/** Pedacinhos que os modelos de casa, festa e loja usam: retângulo macio, palavra que cabe, chapa com quina quebrada. */
import { objectOutline, type Design } from "./design";
import { boundsOf, normalize, offset, rect, subtract, transform, unite, type Point, type Poly } from "./geometry";
import { textAt, type Slab, type SlabColor } from "./model-kit";

/** Retângulo de cantos redondos, centrado em (x, y). */
export const rr = (w: number, h: number, r: number, x = 0, y = 0): Poly[] => transform(offset([rect(-w / 2 + r, -h / 2 + r, w / 2 - r, h / 2 - r)], r), 1, 0, x, y);
export const moved = (polys: Poly[], x: number, y: number) => transform(polys, 1, 0, x, y);
export const turned = (polys: Poly[], degrees: number, x = 0, y = 0) => transform(polys, 1, degrees, x, y);
/** Contorno simétrico, dado só pelo lado direito, de cima para baixo. */
export const mirrored = (right: Point[]): Poly => normalize([...right, ...[...right].reverse().map(([x, y]): Point => [-x, y])]);
/** Arredonda pontas para fora (`out`) e reentrâncias (`into`). */
export const soft = (polys: Poly[], out: number, into = out) => offset(offset(offset(polys, into), -into - out), out);
/** Bolinha leve, para quando são centenas. */
export const dot = (r: number, x: number, y: number, sides = 14): Poly => normalize(Array.from({ length: sides }, (_, i): Point => [x + Math.cos((i / sides) * Math.PI * 2) * r, y + Math.sin((i / sides) * Math.PI * 2) * r]));

/** Encolhe ou estica por igual até caber na caixa, centrado em (x, y). */
export function fitted(polys: Poly[], w: number, h: number, x = 0, y = 0): Poly[] {
  const box = boundsOf(polys);
  if (!box) return [];
  const scale = Math.min(w / (box.maxX - box.minX), h / (box.maxY - box.minY));
  return transform(polys, scale, 0, x - ((box.minX + box.maxX) / 2) * scale, y - ((box.minY + box.maxY) / 2) * scale);
}
/** Uma palavra que o próprio modelo escreve, medida pelo contorno de verdade. */
export const word = (font: { url: string; name: string }, text: string, w: number, h: number, x = 0, y = 0): Poly[] => fitted(objectOutline(textAt(font, text, 0, 0, 20)), w, h, x, y);

/** Chapa com o pé de elefante descontado e a quina de cima quebrada. */
export function sheet(part: string, color: SlabColor, region: Poly[], z0: number, z1: number, more: { foot?: boolean; edge?: number } = {}): Slab[] {
  const [foot, edge] = [more.foot ?? z0 === 0, more.edge ?? 0.4];
  const [low, high] = [foot ? z0 + 0.4 : z0, z1 - edge];
  return [
    ...(foot ? [{ part, color, region: offset(region, -0.3), z0, z1: low }] : []),
    { part, color, region, z0: low, z1: high },
    ...(edge > 0 ? [{ part, color, region: offset(region, -edge), z0: high, z1 }] : []),
  ];
}
/** O desenho em outro lugar, sem o que `keep` recusa. */
export const picked = (design: Design, keep: (object: Design["objects"][number]) => boolean): Design => ({ ...design, objects: design.objects.filter(keep) });
/** Um contorno em volta da região, vazado por dentro. */
export const ringOf = (polys: Poly[], out: number, into: number) => subtract(offset(polys, out), offset(polys, -into));

/** Curva fechada e macia pelos pontos dados (Catmull-Rom). Um ponto repetido vira quina. */
export function blob(points: Point[], steps = 8): Poly {
  const n = points.length;
  const at = (i: number) => points[(i + n) % n];
  const same = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1];
  const out: Point[] = [];
  for (let i = 0; i < n; i++) {
    let [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    if (same(b, c)) continue;
    if (same(a, b)) a = b;
    if (same(c, d)) d = c;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)) as Point);
    }
  }
  return normalize(out);
}
/** O mesmo, só com o lado direito, de cima para baixo. */
export const twin = (right: Point[], steps = 8): Poly => blob([...right, ...[...right].reverse().map(([x, y]): Point => [-x, y])], steps);

/** Dobradiça de gomos com pino de filamento (1,75 mm), com o eixo ao longo do x. */
export const HINGE = { barrel: 3.1, pin: 2.2, gap: 0.4, out: 3.45 } as const;
/**
 * Gomos de uma caixa de tampa: os do corpo nascem da parede em 45 graus, os da tampa encostam na mesa
 * quando ela imprime virada. `back` é a face de trás, `shoulder` onde a tampa apoia, `total` o topo.
 */
export function hinge(span: number, back: number, shoulder: number, total: number, colors: { body: [string, SlabColor]; lid: [string, SlabColor] }): { body: Slab[]; lid: Slab[]; swing: (degrees: number) => { y: number; z: number; degrees: number } } {
  const { barrel: r, pin, gap, out } = HINGE;
  // O eixo fica na altura da emenda: é o que deixa a tampa abrir sem bater na parede.
  const [axisY, axisZ] = [back + out, shoulder];
  const disk = (d: number) => transform([dot(0.5, 0, 0, 40)], d, 0, axisY, axisZ);
  const slope = r * Math.SQRT1_2;
  const foot = normalize([[back - 0.6, axisZ - out - r * Math.SQRT2 - 0.6], [axisY + slope, axisZ - slope], [axisY, axisZ], [back - 0.6, axisZ]]);
  const head = normalize([[back - 0.6, total - 0.01], [back - 0.6, axisZ], [axisY, axisZ], [axisY + r, axisZ], [axisY + r, total - 0.01]]);
  const piece = span / 5;
  const at = (region: Poly[], index: number, [part, color]: [string, SlabColor]): Slab => ({ part, color, region: subtract(region, disk(pin)), z0: 0, z1: piece - gap, upright: { distance: -span / 2 + index * piece + gap / 2, turn: 90 } });
  return {
    body: [0, 2, 4].map((i) => at(unite([foot], disk(r * 2)), i, colors.body)),
    lid: [1, 3].map((i) => at(unite([head], disk(r * 2)), i, colors.lid)),
    swing: (degrees) => ({ y: axisZ, z: -axisY, degrees }),
  };
}
