/** Um espaço de cor em que a sombra quase não conta: nele a distância é quanto duas tintas são diferentes, e não quanta luz bate em cada uma. */

/** Claridade, e o tom em dois números. */
export type Tone = [number, number, number];
type Numbers = ArrayLike<number>;

/** Abaixo desta claridade o tom já não é confiável, e para de ser esticado. */
const DIMMEST = 0.42;
/** Até onde o tom vai, da cinza à cor mais viva, e quanto falta para ele chegar na metade. */
const VIVID = 0.22;
const HALF = 0.1;

const curve = Float32Array.from({ length: 256 }, (_, i) => (i <= 10 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
const linear = (value: number) => curve[Math.max(0, Math.min(255, Math.round(value)))];

/** Da tela para cá. Parte do OKLab: a sombra multiplica os três números dele pela mesma conta, então o tom dividido pela claridade não muda. */
export function toned(color: Numbers, into: Float32Array, at: number) {
  const [r, g, b] = [linear(color[0]), linear(color[1]), linear(color[2])];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const light = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const lit = 0.75 / Math.max(light, DIMMEST);
  const x = (1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s) * lit;
  const y = (0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s) * lit;
  const tone = VIVID / (Math.hypot(x, y) + HALF);
  into[at] = light;
  into[at + 1] = x * tone;
  into[at + 2] = y * tone;
}

/** A distância entre duas cores. `light` é quanto a claridade pesa; o pulo grande de claro para escuro sempre pesa. */
export function gap(a: Numbers, at: number, b: Numbers, to: number, light: number): number {
  const jump = Math.abs(a[at] - b[to]);
  return Math.hypot(jump * light + Math.max(0, jump - 0.25) * (0.6 - light), a[at + 1] - b[to + 1], a[at + 2] - b[to + 2]);
}
/** Só o tom. */
export const hueGap = (a: Numbers, at: number, b: Numbers, to: number) => Math.hypot(a[at + 1] - b[to + 1], a[at + 2] - b[to + 2]);

/** Desfaz o aperto das cores vivas. */
function loose([, x, y]: Tone): [number, number] {
  const near = Math.hypot(x, y);
  const scale = near < 1e-6 ? 0 : HALF / (VIVID - near);
  return [x * scale, y * scale];
}
/** Quanto o olho estranha a troca de um tom pelo outro: mudar de matiz pesa mais que ficar mais viva ou mais apagada, e no escuro tudo pesa menos. */
export function toneGap(a: Tone, b: Tone): number {
  const [p, q] = [loose(a), loose(b)];
  const [c, d] = [Math.hypot(...p), Math.hypot(...q)];
  const mean = (c + d) / 2;
  const turn = Math.sqrt(Math.max(0, (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 - (c - d) ** 2));
  return Math.hypot((c - d) / (1 + 6 * mean), turn / (1 + 1.5 * mean)) * Math.min(1, ((a[0] + b[0]) / 2 + 0.2) / 0.6);
}
/** De 0,1 no preto a 1 na cor clara: entre cores muito escuras a claridade e a divisa contam pouco. */
export const wakeOf = (a: Tone, b: Tone) => Math.min(1, Math.max(0.1, ((a[0] + b[0]) / 2 - 0.25) / 0.35));
/**
 * Quanto custa dizer que `a` é a tinta `b`. Mais escura sai barato, porque pode ser sombra, e mais barato ainda onde
 * pouco céu chega (`sky`, de 0 a 1). Mais clara sai caro: luz não clareia uma tinta além do que ela é.
 */
export function apart(a: Tone, b: Tone, sky: number): number {
  const dark = b[0] - a[0];
  const dim = Math.min(1, Math.max(0, (dark - 0.08) / 0.1));
  const tone = toneGap(a, b) * (1 - 0.5 * dim * (1 - sky));
  const plain = Math.max(0, 1 - Math.max(Math.hypot(...loose(a)), Math.hypot(...loose(b))) / 0.04);
  const light = dark < 0 ? -dark * (0.08 + 0.42 * plain) * wakeOf(a, b) : (dark * 0.12 + Math.max(0, dark - 0.3) * 0.5) * (0.1 + 0.9 * sky);
  return Math.hypot(tone, light);
}
