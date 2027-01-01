/**
 * Tecidos das roupas que vestem a lata. Como nas texturas da caneca (skins.ts), cada um é um mapa de
 * alturas em mm: `x` corre em volta e `z` ao longo do pano. Só que aqui a escala é a de roupa: fio fino e
 * relevo baixo.
 *
 * Em `x` tudo se repete a cada quarto de volta: a manga tem um quarto da volta do tronco, e assim o
 * desenho fecha nela também, sem emenda.
 */
import { AROUND, skinOf, type Relief } from "./skins";

const { abs, cos, floor, hypot, max, min, PI, round, sin, sqrt } = Math;
const TAU = PI * 2;
const clamp = (value: number) => min(1, max(0, value));
const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const mod = (value: number, by: number) => ((value % by) + by) % by;
/** Fio redondo com um vão fino entre um e outro. */
const yarn = (phase: number) => sqrt(abs(sin(phase * PI)) + 0.004);

/** Malha de tricô: colunas de pontos em V, com a perna de cada ponto cheia no meio. */
const knit: Relief = (x, z) => {
  const wide = AROUND / 72;
  const across = abs(mod(x / wide, 1) - 0.5) * 2;
  const up = (z - across * wide * 0.62) / 3.1;
  return -0.42 + 0.92 * sqrt(abs(sin(PI * up)) * sin(PI * clamp(across)) + 0.002);
};

/** Tricô de tranças: três cordões que se cruzam, com duas colunas de fio e o fundo miúdo entre elas. */
const cable: Relief = (x, z) => {
  const wide = AROUND / 12;
  const at = (mod(x / wide, 1) - 0.5) * wide;
  const turn = (z / 21) * TAU;
  let height = 0;
  for (let k = 0; k < 3; k++) {
    // Cada cordão vai de um lado ao outro e passa ora por cima, ora por baixo dos outros dois.
    const phase = turn + (k * TAU) / 3;
    const [middle, over, slant] = [3.7 * sin(phase), sin(phase * 2), 1.1 * cos(phase)];
    const off = abs(at - middle) / sqrt(1 + slant * slant) / 1.75;
    if (off >= 1) continue;
    const fibre = 0.12 * sqrt(abs(sin((((at - middle) * 1.5 * (slant > 0 ? 1 : -1) + z) / 2.1) * PI)) + 0.002);
    height = max(height, (0.62 + 0.38 * over + 0.45) * sqrt(1 - off * off) + fibre * sqrt(1 - off));
  }
  const side = abs(abs(at) - 7.6);
  if (side < 0.95) height = max(height, 0.62 * sqrt(1 - (side / 0.95) ** 2) * (0.75 + 0.25 * abs(sin((z / 2.2) * PI))));
  if (abs(at) > 8.7) height = max(height, 0.42 * sqrt(abs(sin(((abs(at) - 8.7) / 1.05) * PI) * sin((z / 2.1) * PI)) + 0.001));
  return height - 0.35;
};

const rib: Relief = (x) => -0.4 + 0.75 * yarn((x / AROUND) * 100) ** 1.2;
/** Veludo cotelê: gomos largos e baixos, com o sulco estreito. */
const corduroy: Relief = (x) => -0.4 + 0.75 * min(1, 1.25 * yarn((x / AROUND) * 64) ** 0.8);

/** Pontos em quincôncio: distância até o mais próximo. */
const dotted = (count: number, row: number) => {
  const pitch = AROUND / count;
  return (x: number, z: number) => {
    let best = Infinity;
    const near = round(z / row);
    for (let r = near - 1; r <= near + 1; r++) {
      const shifted = x / pitch - (mod(r, 2) ? 0.5 : 0);
      best = min(best, hypot((shifted - round(shifted)) * pitch, z - r * row));
    }
    return best;
  };
};
const pores = dotted(100, 2.3);
const mesh: Relief = (x, z) => -0.5 * smooth(0.82, 0.42, pores(x, z));

/** Sarja: fios finos na diagonal, como no jeans. */
const twill: Relief = (x, z) => -0.2 + 0.4 * yarn((x / AROUND) * 128 + z / 2.4);
/** Espinha de peixe: a diagonal vira de lado a cada faixa. */
const herringbone: Relief = (x, z) => {
  const wide = AROUND / 32;
  const [column, at] = [floor(x / wide), mod(x / wide, 1) - 0.5];
  const lean = mod(column, 2) ? 1 : -1;
  return -0.24 + 0.48 * yarn((z + lean * at * wide * 0.9) / 2.3 + (lean > 0 ? 0.5 : 0)) * smooth(0.5, 0.46, abs(at));
};
/** Favo quadrado da malha térmica: fios altos em volta de cavas rasas. */
const waffle: Relief = (x, z) => {
  const [wide, tall] = [AROUND / 72, 3.4];
  const edge = min((0.5 - abs(mod(x / wide, 1) - 0.5)) * wide, (0.5 - abs(mod(z / tall, 1) - 0.5)) * tall);
  return 0.35 - 0.75 * smooth(0.3, 1.3, edge);
};
/** Matelassê: almofadas em losango, com a linha funda e fina entre elas. */
const quilted: Relief = (x, z) => {
  const [a, b] = [(x / AROUND) * 28 + z / 10.5, (x / AROUND) * 28 - z / 10.5];
  return -0.55 + 1.35 * (abs(sin(a * PI)) * abs(sin(b * PI)) + 0.0005) ** 0.42;
};

const chance = (i: number, j: number, salt: number) => {
  const value = sin(i * 127.1 + j * 311.7 + salt * 74.7) * 43758.5453;
  return value - floor(value);
};
/** Couro: gomos miúdos e irregulares, separados por riscos finos. */
const leather: Relief = (x, z) => {
  const [count, tall] = [80, 3.5];
  const wide = AROUND / count;
  const [ci, cj] = [floor(x / wide), floor(z / tall)];
  let [first, second] = [Infinity, Infinity];
  for (let j = cj - 1; j <= cj + 1; j++) {
    for (let i = ci - 1; i <= ci + 1; i++) {
      // Repete a cada quarto de volta.
      const own = mod(i, count / 4);
      const d = hypot(x - (i + 0.5 + (chance(own, j, 3) - 0.5) * 0.8) * wide, z - (j + 0.5 + (chance(own, j, 4) - 0.5) * 0.8) * tall);
      if (d < first) [second, first] = [first, d];
      else if (d < second) second = d;
    }
  }
  return -0.3 + 0.42 * smooth(0, 0.75, (second - first) / 2) ** 0.7;
};
/** Uma textura da caneca na metade do tamanho e mais rasa. */
const small = (key: string, height = 0.6): Relief => {
  const { relief } = skinOf(key);
  return (x, z) => relief(x * 2, z * 2) * height;
};

export const FABRICS: Record<string, { label: string; relief: Relief }> = {
  smooth: { label: "Lisa", relief: () => 0 },
  knit: { label: "Tricô", relief: knit },
  cable: { label: "Tranças", relief: cable },
  rib: { label: "Canelado", relief: rib },
  corduroy: { label: "Cotelê", relief: corduroy },
  mesh: { label: "Dry-fit", relief: mesh },
  twill: { label: "Sarja", relief: twill },
  herringbone: { label: "Espinha de peixe", relief: herringbone },
  waffle: { label: "Térmica", relief: waffle },
  quilted: { label: "Matelassê", relief: quilted },
  leather: { label: "Couro", relief: leather },
  honeycomb: { label: "Colmeia", relief: small("honeycomb") },
  stars: { label: "Estrelas", relief: small("stars") },
  hearts: { label: "Corações", relief: small("hearts") },
};
/** Desenho salvo com uma textura que saiu da lista continua abrindo, na mais parecida. */
const KIN: Record<string, string> = { holes: "mesh", ribs: "rib", twist: "twill", zigzag: "herringbone", net: "honeycomb", basket: "waffle", stones: "leather", hammered: "leather" };
export const fabricOf = (key: string): Relief => (FABRICS[key] ?? FABRICS[KIN[key]])?.relief ?? small(key);
const beds = new Map<string, { top: number; floor: number }>();
/**
 * Como a etiqueta assenta no tecido, em mm a partir do pano liso. `top` é o ponto mais alto do fio e `floor`, o fundo
 * do encaixe: ele só apara a ponta dos fios, até sobrar apoio em mais da metade da etiqueta.
 */
export function bedOf(key: string) {
  const known = beds.get(key);
  if (known) return known;
  const relief = fabricOf(key);
  const heights: number[] = [];
  for (let x = 0; x < AROUND / 4; x += 0.35) for (let z = 0; z < 42; z += 0.35) heights.push(relief(x, z));
  heights.sort((a, b) => a - b);
  const top = max(0, heights[heights.length - 1]);
  const bed = { top, floor: key === "smooth" ? -0.4 : min(top - 0.4, heights[floor(heights.length * 0.42)]) };
  beds.set(key, bed);
  return bed;
}
export const FABRIC_OPTIONS = Object.entries(FABRICS).map(([key, fabric]) => ({ key, ...fabric }));
