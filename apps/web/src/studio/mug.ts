/**
 * Caneca com alça para copo de inox: corpo em cima, tecido dobrado ou textura embaixo, aro e base.
 * As texturas vêm do skins.ts.
 *
 * As outras peças do estúdio são fatias de altura constante. Esta não: a superfície muda ponto a
 * ponto. Cada peça é uma pilha de anéis fechados, todos com o mesmo número de pontos, costurados um
 * no outro; por construção a malha sai fechada.
 *
 * Eixo do copo em z, mesa em z = 0, alça para o lado de +y (ângulo zero). Tudo em mm.
 */
import { AROUND, seamOf, skinOf, trimOf, type Relief } from "./skins";

export interface Shell {
  /** x, y, z de cada ponto, em sequência. */
  points: ArrayLike<number>;
  /** Três índices por triângulo, com a face para fora. */
  faces: ArrayLike<number>;
  /** Para onde a superfície olha em cada ponto, quando se sabe; senão sai da média das faces. */
  normals?: Float32Array;
  /** Só para a tela: a luz que atravessa cada ponto (r, g, b de 0 a 1), em peça mostrada acesa. */
  glow?: Float32Array;
}

type P3 = [number, number, number];
type Table = [number, number][];

export const MUG = {
  baseTop: 18.87,
  bodyTop: 139.16,
  height: 151.92,
  /** Raio do vão: reto embaixo e abrindo até o aro, como o copo. */
  cavity: [[10.3, 38.98], [32, 38.98], [139.16, 42.5], [151.92, 42.57]] as Table,
  baseRadius: 49,
  ringRadius: 47.33,
};

const TAU = Math.PI * 2;
const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Ângulo entre -π e π. */
const wrap = (angle: number) => angle - TAU * Math.round(angle / TAU);

/** Curva que passa por todos os pontos da tabela sem ultrapassar nenhum. */
function curve(table: Table): (x: number) => number {
  const slope = table.slice(1).map(([x, y], i) => (y - table[i][1]) / (x - table[i][0]));
  const tangent = table.map((_, i) => {
    if (i === 0) return slope[0];
    if (i === table.length - 1) return slope[i - 1];
    return slope[i - 1] * slope[i] <= 0 ? 0 : (2 * slope[i - 1] * slope[i]) / (slope[i - 1] + slope[i]);
  });
  return (x) => {
    if (x <= table[0][0]) return table[0][1];
    let i = 0;
    while (i < table.length - 2 && x > table[i + 1][0]) i++;
    const [[x0, y0], [x1, y1]] = [table[i], table[i + 1]];
    if (x >= x1) return y1;
    const [h, t] = [x1 - x0, (x - x0) / (x1 - x0)];
    return (
      y0 * (1 + 2 * t) * (1 - t) ** 2 + h * tangent[i] * t * (1 - t) ** 2 + y1 * t * t * (3 - 2 * t) + h * tangent[i + 1] * t * t * (t - 1)
    );
  };
}

export const cavityRadius = (z: number) => {
  const table = MUG.cavity;
  let i = 0;
  while (i < table.length - 2 && z > table[i + 1][0]) i++;
  const [[z0, r0], [z1, r1]] = [table[i], table[i + 1]];
  return mix(r0, r1, clamp((z - z0) / (z1 - z0)));
};

/**
 * Onde um aplique encosta, a parede fica lisa e segue esta curva, para ele assentar por inteiro.
 * Vale do tecido até perto do aro.
 */
export const padRadius = curve([[20, 47.4], [28, 45.6], [36, 45.2], [50, 45.4], [62, 45.3], [74, 45], [84, 45.1], [94, 45.4], [106, 45.7], [118, 46.2], [130, 47], [139.2, 47.4]]);

/** Quanto do aplique cobre cada ponto da parede: 0 fora, 1 dentro. */
export type Pad = (theta: number, z: number) => number;
const NO_PAD: Pad = () => 0;

/** Costura os anéis em sequência. `loop` liga o último ao primeiro; senão, as pontas são tampadas. */
export function stitch(rings: P3[][], loop: boolean): Shell {
  const count = rings[0].length;
  const points = rings.flat(2);
  const faces: number[] = [];
  const total = loop ? rings.length : rings.length - 1;
  for (let i = 0; i < total; i++) {
    const [a, b] = [i * count, ((i + 1) % rings.length) * count];
    for (let j = 0; j < count; j++) {
      const k = (j + 1) % count;
      faces.push(a + j, a + k, b + k, a + j, b + k, b + j);
    }
  }
  if (!loop) {
    for (const [ring, flip] of [[0, true], [rings.length - 1, false]] as const) {
      const center = rings[ring].reduce((sum, p) => [sum[0] + p[0] / count, sum[1] + p[1] / count, sum[2] + p[2] / count] as P3, [0, 0, 0] as P3);
      const index = points.length / 3;
      points.push(...center);
      for (let j = 0; j < count; j++) {
        const [p, q] = [ring * count + j, ring * count + ((j + 1) % count)];
        faces.push(index, flip ? q : p, flip ? p : q);
      }
    }
  }
  // O sentido dos anéis varia de peça para peça: o volume diz se a face ficou para dentro.
  let volume = 0;
  for (let i = 0; i < faces.length; i += 3) {
    const [a, b, c] = [faces[i] * 3, faces[i + 1] * 3, faces[i + 2] * 3];
    volume +=
      points[a] * (points[b + 1] * points[c + 2] - points[b + 2] * points[c + 1]) -
      points[a + 1] * (points[b] * points[c + 2] - points[b + 2] * points[c]) +
      points[a + 2] * (points[b] * points[c + 1] - points[b + 1] * points[c]);
  }
  if (volume < 0) for (let i = 0; i < faces.length; i += 3) [faces[i + 1], faces[i + 2]] = [faces[i + 2], faces[i + 1]];
  return { points, faces };
}

// ---- Superfície do corpo ----

const DEG = Math.PI / 180;
/** Onde o tecido desce até o ponto mais baixo, dos dois lados. */
const DIP = 105 * DEG;

/** O acabamento da caneca, em chaves do skins.ts. */
export interface Finish {
  upper: string;
  /** Textura da parte de baixo, ou `cloth` para o tecido dobrado. */
  lower: string;
  seam: string;
  trim: string;
}
export const FINISH: Finish = { upper: "holes", lower: "cloth", seam: "drop", trim: "knurl" };

type Seam = (theta: number) => number;
/** Onde o ponto fica na parede aberta em que as texturas são medidas. */
const along = (theta: number) => (theta / TAU) * AROUND;

const upperProfile = curve([[40, 43.9], [58, 44], [70, 44.1], [82, 44.8], [94, 45.2], [106, 45.5], [118, 46], [130, 46.9], [139.2, 47.3]]);
const lowerProfile = curve([[18.8, 47.3], [21, 47.6], [25.4, 46.9], [28.4, 44.6], [33, 42.7], [44, 42.7], [60, 43], [80, 43.9], [90, 44.4]]);

/** Dobra de tecido: sobe de repente de um lado e desce devagar do outro. */
const pleat = (x: number, sharp = 0.42) => Math.exp(-0.5 * (x < 0 ? x / sharp : x) ** 2);

/** A parede sobe em volta do pé da alça, para um nascer do outro em vez de só se encostarem. */
function rootSwell(dx: number, dz: number, wide: number, tall: number, size: number): number {
  const beyond = Math.max(0, Math.hypot(dx / wide, dz / tall) - 1) * tall;
  return size * Math.exp(-((beyond / 5) ** 1.5));
}

/** Tecido: dobras que correm paralelas à barra, apertam nas laterais e abrem na frente e na alça. */
function clothRadius(theta: number, z: number, seam: Seam, trim: Relief): number {
  const angle = wrap(theta);
  const side = Math.abs(angle);
  const top = seam(theta);
  const s = clamp((z - 28) / (top - 28));
  // Um lado não é espelho do outro: o deslocamento muda com o sinal do ângulo.
  const sway = 0.045 * Math.sin(3 * angle + 0.7) + 0.03 * Math.sin(5 * angle + 2.1);
  const front = smooth(100 * DEG, 165 * DEG, side);
  const back = 1 - smooth(25 * DEG, 95 * DEG, side);
  const pinch = Math.exp(-0.5 * ((side - DIP) / (24 * DEG)) ** 2);

  let fold = 0;
  // Dobras compridas, que dão a volta.
  fold += (1.5 + 1 * pinch) * pleat((s - 0.72 - sway) / 0.13);
  fold += (1.3 * (1 - 0.65 * front) + 0.8 * pinch) * pleat((s - 0.44 + sway * 1.4) / 0.12);
  fold += (1.1 * (1 - 0.5 * back)) * pleat((s - 0.2 - sway * 0.8) / 0.1);
  // Barriga da frente: o tecido solto cai num arco só.
  fold += 1.9 * front * Math.sin(Math.PI * clamp(s * 1.05)) ** 1.5;
  // Repuxado que sai do pé da alça e sobe em leque.
  const [dx, dz] = [angle * 45, z - 33];
  const reach = Math.hypot(dx, dz);
  const ray = Math.atan2(dz, Math.abs(dx) + 1e-6);
  const fan = smooth(9, 20, reach) * (1 - smooth(34, 66, reach));
  for (const [at, size, width] of [[0.32, 1.5, 0.085], [0.62, 1.9, 0.1], [0.95, 1.6, 0.1], [1.26, 1.1, 0.09]]) {
    fold += size * fan * pleat((ray - at - 0.05 * Math.sin(reach / 9 + (angle > 0 ? 0 : 1.6))) / width, 0.6);
  }
  fold *= smooth(0, 0.12, s) * (1 - smooth(0.86, 1, s));

  // Barra: o tecido engrossa perto do fim e fica por cima do corpo.
  const hem = 0.55 * Math.exp(-0.5 * ((top - z - 1.3) / 0.8) ** 2) + 1.1 * (1 - smooth(1, 9, top - z));
  const band = z < 27 ? trim(along(theta), z) * smooth(19.4, 20.4, z) * smooth(26.2, 25.2, z) : 0;
  const cord = 0.55 * Math.exp(-0.5 * ((z - 27.2) / 0.55) ** 2);
  return lowerProfile(z) + fold + hem + band + cord + rootSwell(angle * 45, z - 36, 14, 11, 3.4) * smooth(27, 31, z);
}

/** Parte de baixo sem tecido: a textura corre entre o cordão da barra e a emenda. */
function plainRadius(theta: number, z: number, seam: Seam, trim: Relief, relief: Relief): number {
  const below = seam(theta) - z;
  const root = rootSwell(wrap(theta) * 45, z - 36, 14, 11, 3.4) * smooth(27, 31, z);
  const texture = relief(along(theta), z) * smooth(29, 31.5, z) * smooth(1.6, 3.2, below) * (1 - smooth(0.4, 1.6, root));
  const band = z < 27 ? trim(along(theta), z) * smooth(19.4, 20.4, z) * smooth(26.2, 25.2, z) : 0;
  const cord = 0.55 * Math.exp(-0.5 * ((z - 27.2) / 0.55) ** 2);
  // Beirada: um friso que cobre a emenda, como a barra do tecido.
  const hem = 0.75 * smooth(3, 1.8, below) + 0.55 * (1 - smooth(2, 12, below));
  return lowerProfile(z) + 0.9 * smooth(30, 40, z) + texture + band + cord + hem + root;
}

/** Corpo de cima: a textura e, sobre o tecido, as rugas onde ele repuxa, nas laterais. */
function upperRadius(theta: number, z: number, seam: Seam, relief: Relief, creased: boolean): number {
  const angle = wrap(theta);
  const side = Math.abs(angle);
  const above = z - seam(theta);
  const radius = upperProfile(z);

  let fold = 0;
  const pull = !creased ? 0 : smooth(48 * DEG, 100 * DEG, side) * (1 - smooth(138 * DEG, 166 * DEG, side));
  const slant = (side - 118 * DEG) * 45;
  const twist = angle > 0 ? 0 : 1.7;
  for (const [at, size, width, tilt] of [[5.5, 2.1, 3.1, 0.34], [13.5, 2.5, 3.4, 0.5], [23, 1.8, 3.8, 0.66]]) {
    fold += size * pull * pleat((above - at + slant * tilt - 0.8 * Math.sin(slant / 8 + twist)) / width, 0.5);
  }
  fold *= smooth(0, 4, above) * (1 - smooth(30, 44, above));

  const texture = relief(along(theta), z) * smooth(1.6, 3, above) * (1 - smooth(134, 135.5, z));
  const root = rootSwell(angle * 46, z - 129.5, 15.5, 10, 3.6);
  return radius + fold + root + texture * (1 - smooth(0.4, 1.6, root));
}

// ---- Alça ----

/** Até onde o topo da alça segue reto, apoiado na mesa quando a peça de cima imprime de cabeça para baixo. */
const FLAT = 70.5;

/**
 * O lado de fora da alça, da parede até o topo: y em cada altura. Sai da parede em rampa, sobe a
 * prumo e volta em rampa até o topo reto. A rampa nunca deita abaixo de uns 42°, nos dois sentidos de
 * impressão: por isso nenhuma das duas metades leva suporte, que deixava a alça marcada.
 */
const outside = curve([[23, 44], [34, 56], [45, 67.8], [56, 77.6], [68, 83.4], [80, 85.2], [97, 85.3], [110, 84.9], [120, 83.5], [128, 79.7], [134, 74.9], [MUG.bodyTop, FLAT]]);

/** `u` anda pelo lado de fora: negativo no topo reto, depois quanto já desceu. */
const outer = (u: number): [number, number] => (u < 0 ? [FLAT + u, MUG.bodyTop] : [outside(MUG.bodyTop - u), MUG.bodyTop - u]);

/** Cada linha liga um ponto de fora (`u`) ao de dentro (y, z), onde a mão encosta, com a meia largura ali. */
const HANDLE: [number, number, number, number][] = [
  [-27, 43.5, 118.2, 17.4],
  [-18, 52, 119.2, 14.8],
  [-8, 60.4, 118.9, 13.2],
  [0, 66.6, 116.8, 12.2],
  [9, 69.7, 114, 11.2],
  [18, 70.7, 111.2, 10.4],
  [26, 71, 108.2, 9.9],
  [36, 71.1, 101.5, 9.7],
  [48, 71, 91, 10.2],
  [59, 70.6, 81.5, 10.8],
  [71, 69.2, 73.5, 11.2],
  [83, 65.6, 66, 11.4],
  [94, 59.4, 58.5, 11.4],
  [105, 52.2, 51.6, 12.4],
  [116, 44, 46.8, 15],
];

interface Station {
  y: number;
  z: number;
  thick: number;
  wide: number;
  /** Direção para fora da curva, no plano da alça. */
  ny: number;
  nz: number;
  /** Quanto andou desde o começo, em mm. */
  at: number;
}

/** Percorre a alça da parede de cima à de baixo. O ponto em que o topo reto acaba é sempre uma das paradas. */
function handlePath(step: number): Station[] {
  const path: Station[] = [];
  const spline = (i: number, t: number, column: 1 | 2 | 3) => {
    const value = (k: number) => HANDLE[clamp(k, 0, HANDLE.length - 1)][column];
    const [a, b, c, d] = [value(i - 1), value(i), value(i + 1), value(i + 2)];
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  };
  for (let i = 0; i < HANDLE.length - 1; i++) {
    const count = Math.max(2, Math.round((HANDLE[i + 1][0] - HANDLE[i][0]) / step));
    for (let k = i ? 1 : 0; k <= count; k++) {
      const t = k / count;
      const [oy, oz] = outer(mix(HANDLE[i][0], HANDLE[i + 1][0], t));
      const [iy, iz] = [spline(i, t, 1), spline(i, t, 2)];
      const length = Math.hypot(oy - iy, oz - iz);
      const [y, z] = [(oy + iy) / 2, (oz + iz) / 2];
      const last = path[path.length - 1];
      path.push({ y, z, thick: length / 2, wide: spline(i, t, 3), ny: (oy - iy) / length, nz: (oz - iz) / length, at: last ? last.at + Math.hypot(y - last.y, z - last.z) : 0 });
    }
  }
  return path;
}

/** Altura em que a alça troca de cor, na linha do meio. */
const HANDLE_SPLIT = 111;
const splitOf = (path: Station[]) => path.findIndex((station) => station.at > 20 && station.z < HANDLE_SPLIT);

/** O contorno da alça vista de lado (y, z), em cima e embaixo da troca de cor. */
export function handleSides(): { upper: [number, number][]; lower: [number, number][] } {
  const path = handlePath(1.5);
  const split = splitOf(path);
  const edge = (side: 1 | -1) => ({ y, z, thick, ny, nz }: Station): [number, number] => [y + side * thick * ny, z + side * thick * nz];
  const outline = (part: Station[]) => [...part.map(edge(1)), ...[...part].reverse().map(edge(-1))];
  return { upper: outline(path.slice(0, split + 1)), lower: outline(path.slice(split)) };
}

/** Chanfro das quinas do lado de fora, em mm. */
const BEVEL = 3;

/**
 * Um corte da alça. Do lado da mão, um quadrado arredondado, que enche a palma melhor que um círculo.
 * Do lado de fora, `box` diz o quanto ele é reto com as quinas chanfradas (1) ou arredondado também (0).
 */
function handleRing(station: Station, sides: number, swell: (phi: number) => number, box = 0): P3[] {
  const quarter = sides / 4;
  // As quinas do chanfro caem sempre num ponto do anel, para saírem vivas.
  const [flat, side] = [Math.round(quarter * 0.5), Math.round(quarter * 0.7)];
  const square = (j: number): [number, number] => {
    const k = Math.min(j, sides - j);
    const [inX, inV] = [1 - BEVEL / station.wide, 1 - BEVEL / station.thick];
    if (k <= flat) return [(inX * k) / flat, 1];
    if (k <= side) return [mix(inX, 1, (k - flat) / (side - flat)), mix(1, inV, (k - flat) / (side - flat))];
    return [1, inV * (1 - (k - side) / (quarter - side))];
  };
  return Array.from({ length: sides }, (_, j) => {
    const phi = (j / sides) * TAU;
    const [c, s] = [Math.cos(phi), Math.sin(phi)];
    const power = 2 / 3;
    const extra = swell(phi);
    let [across, away] = [Math.abs(s) ** power, Math.sign(c) * Math.abs(c) ** power];
    if (box > 0 && Math.min(j, sides - j) <= quarter) {
      const [x, v] = square(j);
      [across, away] = [mix(across, x, box), mix(away, v, box)];
    }
    const out = away * (station.thick + extra);
    const x = Math.sign(s) * across * (station.wide + extra);
    const z = Math.min(station.z + station.nz * out, MUG.bodyTop);
    // Nada da alça passa da parede para dentro do vão do copo.
    const wall = Math.sqrt(Math.max(0, (cavityRadius(z) + 1.6) ** 2 - x * x));
    return [x, Math.max(station.y + station.ny * out, wall), z];
  });
}

/** A ponta da alça entra na parede e para antes do vão do copo. */
function rootRings(ring: P3[]): P3[][] {
  const middle = ring.reduce((sum, p) => [sum[0] + p[0] / ring.length, 0, sum[2] + p[2] / ring.length] as P3, [0, 0, 0] as P3);
  return [1, 0.75, 0.5, 0.25, 0.05].map((scale) =>
    ring.map(([x, , z]): P3 => {
      const [px, pz] = [mix(middle[0], x, scale), mix(middle[2], z, scale)];
      return [px, Math.sqrt((cavityRadius(pz) + 1.6) ** 2 - px * px), pz];
    }),
  );
}

/** Pino e furo que alinham as duas metades da alça. Os dois correm na vertical, como o encaixe do corpo. */
function pegRings(ring: P3[], depth: number, scale: number): P3[][] {
  const count = ring.length;
  const middle = ring.reduce((sum, p) => [sum[0] + p[0] / count, sum[1] + p[1] / count, sum[2] + p[2] / count] as P3, [0, 0, 0] as P3);
  const small = ring.map(([x, y, z]): P3 => [mix(middle[0], x, scale), mix(middle[1], y, scale), mix(middle[2], z, scale)]);
  return [small, small.map(([x, y, z]): P3 => [x, y, z + depth])];
}

/** `sleeve` veste a metade de baixo com a manga dobrada; sem ela, a alça tem apoio para os dedos. */
function handleShells(step: number, sleeve: boolean): { upper: Shell; lower: Shell } {
  const sides = Math.round(84 / Math.max(step, 0.5) ** 0.5 / 4) * 4;
  const path = handlePath(step);
  const split = splitOf(path);
  const total = path[path.length - 1].at;

  const above = path.slice(0, split + 1).map((station) => handleRing(station, sides, () => 0, 1));
  const start = path[split].at;
  const below = path.slice(split).map((station) => {
    const along = station.at - start;
    // As quinas de cima se desfazem no arredondado da metade de baixo.
    const box = 1 - smooth(2, 20, along);
    const calm = smooth(5, 13, along) * (1 - smooth(total - start - 14, total - start - 4, along));
    if (!sleeve) {
      return handleRing(station, sides, (phi) => {
        const edge = Math.abs(wrap(phi));
        const crease = 1.3 * pleat((edge - 0.98) / 0.26) - 0.9 * Math.exp(-0.5 * (edge / 0.4) ** 2);
        const fingers = -1.1 * smooth(1.7, 2.7, edge) * (0.5 - 0.5 * Math.cos((TAU * (along - 6)) / 19)) * (1 - smooth(76, 84, along));
        return (crease + fingers) * calm + 0.6 * (1 - smooth(1.2, 3, along));
      }, box);
    }
    return handleRing(station, sides, (phi) => {
      const angle = wrap(phi);
      const inside = smooth(1.1, 2.5, Math.abs(angle));
      let fold = 0;
      // Rugas do lado de dentro, onde a manga dobra; na de fora viram ondas longas.
      for (const [at, size, width, tilt] of [[14, 1.3, 2.7, 1.2], [22, 1.9, 3.1, -1.6], [31, 2.2, 3.4, 1.9], [40.5, 2.1, 3.5, -1.4], [50, 1.8, 3.8, 1.5], [60, 1.4, 4, -1]]) {
        const bend = (Math.PI - Math.abs(angle)) * (angle > 0 ? 1 : -1);
        fold += size * inside * pleat((along - at - tilt * bend - 3.4 * Math.abs(bend)) / width, 0.6);
      }
      // Vincos compridos que descem torcendo, um de cada lado.
      const twist = along * 0.016;
      fold += 1.7 * pleat((angle - 1.35 + twist) / 0.24, 0.55) + 1.5 * pleat((-angle - 0.5 - twist) / 0.26, 0.55) + 1.2 * pleat((angle + 0.05 + twist * 1.6) / 0.2, 0.55);
      const hem = 0.35 * Math.exp(-0.5 * ((along - 1.2) / 0.8) ** 2) + 0.75 * (1 - smooth(1, 12, along));
      // As rugas de dentro cavam tanto quanto sobem: o vão dos dedos continua do mesmo tamanho.
      return (fold - 1.5 * inside) * calm + hem;
    }, box);
  });

  const joint = above[above.length - 1];
  const upper = stitch([...rootRings(above[0]).reverse(), ...above.slice(1, -1), joint, ...pegRings(joint, 6.4, 0.53)], false);
  const lower = stitch([...[...pegRings(joint, 5.8, 0.5)].reverse(), ...below.slice(0, -1), ...rootRings(below[below.length - 1])], false);
  return { upper, lower };
}

// ---- Peças ----

const LIP = 3;
const FIT = 0.15;

function lathe(columns: number, rows: ((theta: number) => [number, number])[]): Shell {
  const rings = rows.map((row) =>
    Array.from({ length: columns }, (_, j): P3 => {
      const theta = (j / columns) * TAU;
      const [r, z] = row(theta);
      return [r * Math.sin(theta), r * Math.cos(theta), z];
    }),
  );
  return stitch(rings, true);
}

const steps = (count: number) => Array.from({ length: count + 1 }, (_, i) => i / count);

/** Meio da parede no encontro: ali fica o degrau que centra uma peça na outra. */
const middleOf = (seam: Seam) => (theta: number) => cavityRadius(seam(theta)) + 2.1;

export interface MugPiece {
  name: string;
  /** Corpo e alça se atravessam de propósito: o fatiador junta os dois por serem da mesma peça. */
  shells: Shell[];
}

/** `detail` é o tamanho do triângulo em mm: 0,5 para imprimir, 0,9 para a prévia. */
export function mugBody(detail = 0.5, pad: Pad = NO_PAD, finish: Finish = FINISH): { lower: MugPiece; upper: MugPiece } {
  const columns = Math.round((TAU * 47) / detail / 2) * 2;
  const cloth = finish.lower === "cloth";
  const handle = handleShells(Math.max(0.6, detail), cloth);
  const seam = seamOf(finish.seam);
  const middle = middleOf(seam);
  const trim = trimOf(finish.trim);
  const [upper, lower] = [skinOf(finish.upper), skinOf(finish.lower).relief];
  // As rugas de cima continuam as do tecido: só com ele, e só quando a emenda é a que cai dos lados.
  const creased = Boolean(upper.fabric) && cloth && finish.seam === "drop";

  const lowerRows = [
    ...steps(Math.round((cloth ? 42 : 52) / detail)).map((t) => (theta: number): [number, number] => {
      const z = mix(MUG.baseTop, seam(theta), t);
      return [mix(cloth ? clothRadius(theta, z, seam, trim) : plainRadius(theta, z, seam, trim, lower), padRadius(z), pad(theta, z)), z];
    }),
    (theta: number): [number, number] => [middle(theta), seam(theta)],
    (theta: number): [number, number] => [middle(theta), seam(theta) - LIP],
    ...steps(24).map((t) => (theta: number): [number, number] => {
      const z = mix(seam(theta) - LIP, MUG.baseTop, t);
      return [cavityRadius(z), z];
    }),
  ];
  const upperRows = [
    ...steps(Math.round(86 / detail)).map((t) => (theta: number): [number, number] => {
      const z = mix(seam(theta) + 0.05, MUG.bodyTop, t);
      return [mix(upperRadius(theta, z, seam, upper.relief, creased), padRadius(z), pad(theta, z)), z];
    }),
    ...steps(24).map((t) => (theta: number): [number, number] => {
      const z = mix(MUG.bodyTop, seam(theta) - LIP + 0.2, t);
      return [cavityRadius(z), z];
    }),
    (theta: number): [number, number] => [middle(theta) - FIT, seam(theta) - LIP + 0.2],
    (theta: number): [number, number] => [middle(theta) - FIT, seam(theta) + 0.05],
  ];
  return {
    lower: { name: "Corpo de baixo", shells: [lathe(columns, lowerRows), handle.lower] },
    upper: { name: "Corpo de cima", shells: [lathe(columns, upperRows), handle.upper] },
  };
}

/** Faixa da base em que a frase corre: rebaixada, entre dois frisos. */
export const BAND = { radius: 48.4, low: 2.8, high: 16.1 };

/** O aro, com o mesmo filete da barra de baixo, e a base com a faixa da frase. */
export function mugEnds(detail = 0.5, finish: Finish = FINISH): { ring: MugPiece; base: MugPiece } {
  const columns = Math.round((TAU * 47) / detail / 2) * 2;
  const [low, high] = [MUG.bodyTop, MUG.height];
  const trim = trimOf(finish.trim);
  const face = curve([[low, 47], [low + 1.2, MUG.ringRadius], [low + 2.4, 46.9], [high - 2.2, 46.8], [high - 1.1, 46.9], [high, 46.2]]);
  const ring = lathe(columns, [
    ...steps(Math.round(12.8 / detail)).map((t) => (theta: number): [number, number] => {
      const z = mix(low, high, t);
      return [face(z) + trim(along(theta), z) * smooth(low + 2.4, low + 3.2, z) * smooth(high - 2.2, high - 3, z), z];
    }),
    (): [number, number] => [42.57, high],
    (): [number, number] => [42.57, low],
  ]);
  const base = lathe(columns, [
    (): [number, number] => [0.01, 0],
    (): [number, number] => [MUG.baseRadius - 0.8, 0],
    (): [number, number] => [MUG.baseRadius, 0.8],
    (): [number, number] => [MUG.baseRadius, BAND.low - 0.6],
    (): [number, number] => [BAND.radius, BAND.low],
    (): [number, number] => [BAND.radius, BAND.high],
    (): [number, number] => [MUG.baseRadius, BAND.high + 0.6],
    (): [number, number] => [MUG.baseRadius, MUG.baseTop - 0.8],
    (): [number, number] => [MUG.baseRadius - 0.8, MUG.baseTop],
    (): [number, number] => [38.98, MUG.baseTop],
    (): [number, number] => [38.98, 10.3],
    (): [number, number] => [0.01, 10.3],
  ]);
  return { ring: { name: "Aro", shells: [ring] }, base: { name: "Base", shells: [base] } };
}
