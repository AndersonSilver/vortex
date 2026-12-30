/** Pedacinhos que os modelos de casa, festa e loja usam: retângulo macio, palavra que cabe, chapa com quina quebrada. */
import { objectOutline, type Design } from "./design";
import { boundsOf, normalize, offset, rect, subtract, transform, type Point, type Poly } from "./geometry";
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
