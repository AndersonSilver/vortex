/**
 * Os vasos do estúdio, todos de desenho próprio. Cada um diz o volume de fora e o vaso de dentro,
 * de onde sai o vão; quem junta os dois e faz a malha é o models-vase.ts.
 *
 * Medidas no tamanho de desenho: z é a altura, a mesa é z = 0 e a frente olha para -y.
 */
import { around, ball, block, chance, clamp, disc, egg, flow, hoop, join, meet, mix, noise, profile, smooth, spin, TAU, tube, type Box, type Field, type Knot } from "./field";

export interface Vase {
  /** Volume cheio por fora, já cortado na boca. */
  body: Field;
  /** O vaso liso de onde sai o vão, sem corte em cima: a parede entra a partir dele. */
  core: Field;
  /** Altura do fundo do vão sobre a mesa, além da espessura do fundo. */
  lift?: number;
  /** Até que altura a parede é garantida, mesmo onde um sulco do desenho iria mais fundo. */
  seal?: number;
  box: Box;
  /** Altura da frente em que o nome abre. `even`: relevo forte, em que a letra enche os vales em vez de ondular junto. */
  name: { z: number; even?: boolean };
}

const { abs, atan2, cos, exp, floor, max, min, round, sin, sqrt, PI } = Math;
const len = (x: number, y: number) => sqrt(x * x + y * y);
/** |v| sem o bico no zero, que sairia como risco na malha. */
const fold = (v: number, soft = 0.12) => sqrt(v * v + soft * soft) - soft;
/** Corta a boca com a beirada arredondada. */
const mouth = (d: number, over: number) => meet(d, over, 2.4);
const box = (half: number, height: number, depth = half): Box => ({ x: [-half, half], y: [-depth, depth], z: [0, height] });
/** Sulco de `depth` mm onde `where` é zero, com `width` mm de meia largura. */
export const groove = (where: number, width: number, depth: number) => depth * exp(-((where / width) ** 2));
/** O ponto mais perto de um conjunto e o segundo: a divisa entre eles faz placa, casco e pedra. */
const cells = (seeds: [number, number, number][]) => {
  const out = { near: 0, gap: 0, x: 0, y: 0, z: 0 };
  return (x: number, y: number, z: number) => {
    let [first, second, which] = [Infinity, Infinity, 0];
    for (let i = 0; i < seeds.length; i++) {
      const s = seeds[i];
      const d = (x - s[0]) ** 2 + (y - s[1]) ** 2 + (z - s[2]) ** 2;
      if (d < first) {
        second = first;
        first = d;
        which = i;
      } else if (d < second) second = d;
    }
    const s = seeds[which];
    out.near = which;
    out.gap = sqrt(second) - sqrt(first);
    [out.x, out.y, out.z] = [x - s[0], y - s[1], z - s[2]];
    return out;
  };
};
/** Pontos bem espalhados numa volta de raio `radius(z)`, em fileiras desencontradas. */
const ringSeeds = (radius: (z: number) => number, [low, high]: [number, number], step: number, wobble = 0): [number, number, number][] => {
  const seeds: [number, number, number][] = [];
  for (let z = low, row = 0; z <= high; z += step * 0.86, row++) {
    const count = max(5, round((TAU * radius(z)) / step));
    for (let i = 0; i < count; i++) {
      const angle = ((i + (row % 2) / 2 + (chance(i, row) - 0.5) * wobble) / count) * TAU;
      const height = z + (chance(row, i + 40) - 0.5) * wobble * step;
      seeds.push([sin(angle) * radius(height), -cos(angle) * radius(height), height]);
    }
  }
  return seeds;
};

/** Escamas, folhas ou penas: gotas achatadas em fileiras, cada uma por cima da de baixo. */
function leaves(radius: (z: number) => number, rows: { z: number; count: number }[], shape: { wide: number; thick: number; tall: number; tilt: number; crease?: number; veins?: number }): Field {
  const [ct, st] = [cos(shape.tilt), sin(shape.tilt)];
  return (x, y, z) => {
    const theta = atan2(x, -y);
    const rho = len(x, y);
    let best = 50;
    for (let j = 0; j < rows.length; j++) {
      const row = rows[j];
      const dz = z - row.z;
      if (abs(dz) > shape.tall + 6) {
        best = min(best, abs(dz) - shape.tall);
        continue;
      }
      const r = radius(row.z);
      const lean = atan2(radius(row.z + 4) - radius(row.z - 4), 8);
      const [c, s] = [ct * cos(lean) - st * sin(lean), st * cos(lean) + ct * sin(lean)];
      const place = (theta / TAU) * row.count + (j % 2) / 2;
      const nearest = round(place);
      for (const index of [nearest, place > nearest ? nearest + 1 : nearest - 1]) {
        const angle = ((place - index) / row.count) * TAU;
        const [u, out] = [sin(angle) * rho, cos(angle) * rho - r];
        const up = dz * c + out * s;
        const side = out * c - dz * s;
        // A ponta de cima afina: gota, não ovo.
        const narrow = 1 - 0.42 * smooth(-0.2, 1, up / shape.tall);
        const d = egg(u / narrow, side, up, shape.wide, shape.thick, shape.tall) * narrow * 0.9;
        // Nervuras e vinco somem antes da beirada e da ponta, que ficam lisas.
        const calm = smooth(0.92, 0.5, abs(u / narrow) / shape.wide) * smooth(0.95, 0.55, up / shape.tall);
        const fibre = shape.veins && d < 2 ? shape.veins * cos((u / narrow) * 2.7) * smooth(0, 1, abs(u)) * smooth(-shape.thick, 0, side) * calm : 0;
        best = min(best, d - fibre + (shape.crease ? groove(u, 1.1, shape.crease) * smooth(-shape.thick, 0, side) * calm : 0));
      }
    }
    return best;
  };
}

/**
 * Telhado de penas ou escamas com a ponta para baixo: a altura do relevo em cada lugar da parede.
 * `u` conta peças ao redor, `v` são mm para cima; `tall` é o passo das fileiras e `tip`, quanto a ponta avança.
 */
const tiles = (u: number, v: number, size: { tall: number; wide: number; thick: number; tip: number }) => {
  const out = { rise: 0, a: 0, s: 99 };
  const row = floor(v / size.tall);
  for (let r = row + 1; r >= row - 2; r--) {
    const place = u + (r & 1) / 2;
    const a = place - round(place);
    const s = v - r * size.tall - size.tip * abs(2 * a) ** 1.9;
    if (s <= -0.35) continue;
    const rise = size.thick * smooth(-0.35, 0.25, s) * (1 - 0.42 * clamp(s / (2.2 * size.tall)));
    if (rise > out.rise) [out.rise, out.a, out.s] = [rise, a * size.wide, s];
  }
  return out;
};
/** A pena por cima da telha: haste no meio e barbas em diagonal. */
const barbs = ({ a, s }: { a: number; s: number }, wide = 12) =>
  0.5 * exp(-((a / 0.5) ** 2)) * smooth(0.5, 2, s) + 0.17 * cos(((s - abs(a) * 1.1) * TAU) / 2.1) * smooth(0.4, 1, abs(a)) * smooth(0.2, 1, s) * smooth(wide * 0.5, wide * 0.4, abs(a));
/** Pelo: mechas finas que descem pelo corpo, abrindo e fechando. */
export const pelt = (x: number, y: number, z: number, wide = 1.7, long = 14) => {
  const [p, q] = [x + 2.2 * noise(x * 0.05, y * 0.05, z * 0.04), y + 2.2 * noise(x * 0.05 + 9, y * 0.05, z * 0.04)];
  const a = noise(p / wide, q / wide, z / long);
  return 0.62 * (1 - 2 * abs(a)) + 0.3 * noise((p * 1.9) / wide, (q * 1.9) / wide, z / long + 4);
};
/** Escama de seis lados: 0 na divisa, 1 no meio. */
const hex = (u: number, v: number) => {
  const H = sqrt(3);
  const cell = (p: number, q: number) => [p - round(p), q - round(q / H) * H];
  const [a, b] = [cell(u, v), cell(u - 0.5, v - H / 2)];
  const [p, q] = a[0] ** 2 + a[1] ** 2 < b[0] ** 2 + b[1] ** 2 ? a : b;
  return 1 - 2 * max(abs(p), abs(p) * 0.5 + (abs(q) * H) / 2);
};
/** Rugas de pele grossa: riscos deitados que se encontram. */
const wrinkles = (x: number, y: number, z: number) => {
  const bend = z + 1.6 * noise(x * 0.09, y * 0.09, z * 0.05) + 0.5 * noise(x * 0.3, y * 0.3, z * 0.2);
  const row = bend / 4.6;
  // Risco que some e volta, em fileiras; por cima, poros miúdos.
  const line = groove((row - round(row)) * 4.6, 0.6, 0.85) * smooth(-0.25, 0.25, noise(x * 0.08 + 5, y * 0.08, round(row) * 1.7));
  return line + 0.16 * noise(x * 0.55, y * 0.55, z * 0.55);
};
/**
 * Olho com pálpebras: `u` para o lado, `v` para fora, `w` para cima. `open` é a abertura (1 = todo aberto)
 * e `slant` levanta o canto de fora. `slit`: pupila em fenda de pé (menor que 1) ou deitada (maior).
 */
export const eyeOf = (u: number, v: number, w: number, r: number, open: number, slant = 0, slit = 1) => {
  const globe = ball(u, v, w, r);
  if (globe > r) return globe - r * 0.2;
  let d = globe;
  if (v > 0) {
    const pupil = len(u / slit, w * slit) - r * 0.44;
    d += groove(len(u, w) - r * 0.72, 0.32, 0.35);
    d = max(d, -max(pupil * 0.8, -globe - 0.6 - r * 0.13));
    d = min(d, ball(u + r * 0.16, v - r * 0.9, w - r * 0.22, r * 0.15));
  }
  const gap = open * r * (1 - (u / (r * 1.12)) ** 2) - abs(w - slant * u);
  const lids = meet(ball(u, v, w, r * 1.17 + 0.3), gap * 0.8, 0.7);
  return min(d, lids);
};

// ---- Esculturais ----

/** Concha de náutilo: a espiral cresce, dá a volta por baixo e sobe até virar a boca. */
function nautilus(): Vase {
  const [cx, cz, grow] = [-20, 50, 0.172];
  const knots: Knot[] = [];
  for (let a = -3.4 * PI; a < TAU - 0.02; a += PI / 20) {
    const rho = 41 * exp(grow * (a - TAU));
    knots.push([cx + cos(a) * rho, 0, cz + sin(a) * rho, rho * 0.56]);
  }
  const rise: Knot[] = flow([[cx + 41 * cos(-0.1), 0, cz - 4.1, 22.6], [21, 0, 50, 23], [23, 0, 72, 23.5], [27, 0, 96, 26], [31, 0, 122, 33], [33, 0, 140, 38]], 6);
  const last = knots.length;
  const spiral = tube(knots.slice(0, last), (_, x, y, z) => {
    // Costelas que nascem do centro e acompanham o crescimento.
    const [dx, dz] = [x - cx, z - cz];
    const rho = len(dx, dz);
    const phase = atan2(dz, dx) * 11 + Math.log(max(rho, 1)) * 5;
    return min(2.4, rho * 0.05) * (fold(cos(phase)) - 0.5) + 0.32 * cos(phase * 7) * smooth(14, 24, rho);
  });
  const neck = tube(rise, (_, x, __, z) => (3 * (fold(cos((z - 0.22 * x) * 0.2 + 0.4)) - 0.5) + 0.32 * cos((z - 0.22 * x) * 2.4)) * smooth(48, 58, z));
  const inner = tube(rise);
  return {
    body: (x, y, z) => mouth(join(join(spiral(x, y, z) * 0.85, neck(x, y, z) * 0.85, 3), disc((x - 2) * 0.64, y, z, 24, 5, 2), 6), z - 122),
    core: (x, y, z) => inner(x, y, z) + 1.2,
    lift: 14,
    box: { x: [-66, 68], y: [-40, 40], z: [0, 123] },
    name: { z: 82 },
  };
}

/** Fita torcida: ampulheta com seis dobras que giram da base à boca. */
function ribbon(): Vase {
  const shape = profile([[0, 40], [12, 41], [40, 25], [62, 18.5], [86, 26], [112, 41], [128, 45]]);
  return {
    body: (() => {
      const wall = around((theta, z) => {
        const wave = 8 * theta + z * 0.085 + 0.9 * sin(z * 0.03);
        return shape.r(z) * (0.88 + 0.24 * (1 - fold(sin(wave / 2), 0.03))) + 0.5 * cos(wave * 6) * smooth(0.12, 0.3, abs(sin(wave / 2)));
      });
      return (x, y, z) => mouth(wall(x, y, z) * 0.9, (z - 125 - 3.5 * cos(4 * atan2(x, -y) + 1)) * 0.9);
    })(),
    seal: 112,
    core: ((inner) => inner.field)(profile([[0, 35], [12, 36], [40, 22.4], [62, 16.6], [86, 23.4], [112, 37], [128, 40.5]])),
    box: box(52, 131),
    name: { z: 20, even: true },
  };
}

/** Dunas: lâminas onduladas empilhadas, como areia no vento. */
function dunes(): Vase {
  const shape = profile([[0, 34], [30, 45], [62, 48], [96, 38], [116, 34], [130, 37]]);
  const wall = around((theta, z) => {
    const drift = 9 * sin(theta * 2 + 0.6) + 5 * sin(theta * 3 - 1.1) + 3 * sin(theta * 5 + 2);
    const phase = (z + drift) / 13.5;
    const t = phase - floor(phase);
    // Cada lâmina abre devagar e fecha depressa por cima.
    const lip = t < 0.72 ? smooth(0, 0.72, t) : 1 - smooth(0.72, 1, t);
    return shape.r(z) - 3 + 6 * lip * (0.75 + 0.25 * sin(theta + phase)) * smooth(128, 108, z) + 0.34 * smooth(122, 110, z) * sin((z + drift * 0.8 + 1.4 * sin(theta * 9)) * 2.5) * smooth(0.05, 0.2, t) * smooth(0.72, 0.6, t);
  });
  const inner = profile([[0, 31], [30, 42], [62, 45], [96, 35], [116, 31], [130, 34]]);
  return { body: (x, y, z) => mouth(wall(x, y, z) * 0.85, z - 127), core: inner.field, box: box(54, 129), name: { z: 60, even: true } };
}

/** Colunas de basalto: prismas de seis lados em alturas diferentes, torcendo ao subir. */
function basalt(): Vase {
  const rows = [
    { count: 11, radius: 30, size: 10.2, tall: (i: number) => 116 + 12 * chance(i, 3) },
    { count: 13, radius: 40, size: 9.4, tall: (i: number) => 34 + 66 * chance(i, 9) },
  ];
  const columns = rows.flatMap((row, k) => Array.from({ length: row.count }, (_, i) => ({ angle: ((i + k * 0.5 + (chance(i, k) - 0.5) * 0.25) / row.count) * TAU, radius: row.radius, size: row.size * (0.94 + 0.16 * chance(i, k + 20)), tall: row.tall(i), roll: chance(i, k + 60) * 60 })));
  const waist = (z: number) => 0.92 + 0.1 * cos((z / 128) * TAU) + 0.1 * smooth(80, 128, z);
  return {
    body: (x, y, z) => {
      const [tx, ty] = spin(x, y, -z * 0.34);
      const s = waist(z);
      let best = max(len(x, y) - 32 * s, z - 112);
      for (const c of columns) {
        const [px, py] = spin(tx - sin(c.angle) * c.radius * s, ty + cos(c.angle) * c.radius * s, c.roll);
        const [ax, ay] = [abs(px), abs(py)];
        const hex = max(ax * 0.866 + ay * 0.5, ay) - c.size;
        if (hex > 6) {
          best = min(best, hex);
          continue;
        }
        // Trincas de través, em alturas próprias de cada coluna, e a face um pouco áspera.
        const joint = (z + c.roll * 3 + 0.12 * px) / (15 + c.size);
        const rough = groove((joint - round(joint)) * 24, 0.55, 0.9) + 0.35 * noise(px * 0.22, py * 0.22 + c.roll, z * 0.09) + 0.14 * noise(px * 0.7, py * 0.7, z * 0.35);
        best = min(best, meet(hex + rough, z - c.tall + 0.5 * noise(px * 0.3, py * 0.3, c.roll), 1.1));
      }
      return best * 0.8;
    },
    core: (x, y, z) => (len(x, y) - 32 * waist(z)) * 0.97,
    box: box(58, 130),
    name: { z: 20, even: true },
  };
}

/** Origami: facetas planas, como papel dobrado. */
function origami(): Vase {
  const N = 7;
  const rings: [number, number][] = [[-14, 27], [16, 40], [46, 30], [76, 47], [106, 31], [136, 43]];
  // Cada faixa sobe ou desce em gomos: a faceta certa é achada pelo lugar dentro do triângulo.
  const facet = (theta: number, z: number) => {
    let j = 0;
    while (j < rings.length - 2 && z > rings[j + 1][0]) j++;
    const [z0, r0] = rings[j];
    const [z1, r1] = rings[j + 1];
    const t = clamp((z - z0) / (z1 - z0));
    // Entre dois vértices vizinhos a parede é uma corda, não um arco.
    const [lower, upper] = [r0 * (1 - t), r1 * t];
    const step = TAU / N;
    const odd = (j % 2) / 2;
    const first = floor(theta / step - odd);
    const spots: [number, number][] = [];
    for (let i = first - 1; i <= first + 2; i++) {
      for (const shift of [0, 0.5]) {
        // Pontos da seção: soma de um vértice de baixo com o vizinho de cima.
        const [a, b] = [(i + odd) * step, (i + odd + shift * 2 - 0.5) * step];
        spots.push([sin(a) * lower + sin(b) * upper, cos(a) * lower + cos(b) * upper]);
      }
    }
    const [dx, dy] = [sin(theta), cos(theta)];
    for (let i = 0; i < spots.length - 1; i++) {
      const [a, b] = [spots[i], spots[i + 1]];
      const [ca, cb] = [a[0] * dy - a[1] * dx, b[0] * dy - b[1] * dx];
      if (ca <= 0 && cb > 0) {
        const s = ca / (ca - cb);
        return mix(a[0], b[0], s) * dx + mix(a[1], b[1], s) * dy;
      }
    }
    return lower + upper;
  };
  const wall = around(facet);
  return { body: (x, y, z) => mouth(wall(x, y, z) * 0.85, z - 123), core: (x, y, z) => wall(x, y, z) * 0.85, box: box(50, 125), name: { z: 76 } };
}

/** Rocha fraturada: placas soltas, cada uma um pouco fora do lugar. */
function rock(): Vase {
  const shape = profile([[0, 31], [34, 45], [62, 49], [92, 38], [114, 33], [130, 37]]);
  const find = cells(ringSeeds((z) => shape.r(z), [6, 126], 33, 0.75));
  return {
    body: (x, y, z) => {
      const d = shape.field(x, y, z);
      if (d > 10) return d - 5;
      const c = find(x, y, z);
      const k = c.near;
      const tilt = (chance(k, 1) - 0.5) * 0.36 * c.x + (chance(k, 2) - 0.5) * 0.36 * c.y + (chance(k, 3) - 0.5) * 0.36 * c.z;
      const plate = clamp((chance(k, 4) - 0.35) * 6 + tilt, -3, 5.5) * smooth(0, 5, c.gap);
      const grit = 0.75 * noise(x * 0.13, y * 0.13, z * 0.2 + k) + 0.4 * noise(x * 0.33, y * 0.33, z * 0.45) + 0.2 * noise(x * 0.8, y * 0.8, z * 0.8);
      return mouth((d - plate - grit + 3 * (1 - smooth(0.4, 2.6 + grit, c.gap))) * 0.6, z - 128);
    },
    seal: 122,
    core: (x, y, z) => shape.field(x, y, z) + 3,
    box: box(58, 129),
    name: { z: 60, even: true },
  };
}

/** Drusa de cristais: pontas de seis lados brotando em volta do vaso. */
function crystals(): Vase {
  const list = Array.from({ length: 24 }, (_, i) => {
    const outer = i >= 11;
    const angle = ((i + (outer ? 0.4 : 0) + (chance(i, 1) - 0.5) * 0.4) / (outer ? 13 : 11)) * TAU;
    const lean = outer ? 0.34 + 0.3 * chance(i, 2) : 0.1 + 0.14 * chance(i, 2);
    const size = outer ? 8 + 4.5 * chance(i, 3) : 10.5 + 3.5 * chance(i, 3);
    const tall = outer ? 46 + 46 * chance(i, 4) : 96 + 34 * chance(i, 4);
    return { angle, lean, size, tall, start: outer ? 21 : 19, roll: chance(i, 5) * 60 };
  });
  const cup = profile([[0, 27], [40, 29], [100, 34], [120, 36]]);
  return {
    body: (x, y, z) => {
      let best = max(cup.field(x, y, z), z - 92);
      for (const c of list) {
        const [side, out] = [x * cos(c.angle) + y * sin(c.angle), x * sin(c.angle) - y * cos(c.angle) - c.start];
        const [o, up] = [out * cos(c.lean) - z * sin(c.lean), z * cos(c.lean) + out * sin(c.lean)];
        const [px, py] = spin(side, o, c.roll);
        const [ax, ay] = [abs(px), abs(py)];
        const hex = max(ax * 0.866 + ay * 0.5, ay);
        // A ponta é uma pirâmide de seis lados, um pouco torta.
        const tip = (up - c.tall + hex * 1.35 + px * 0.25) * 0.58;
        best = min(best, max(hex - c.size, tip));
      }
      return best;
    },
    core: cup.field,
    box: box(76, 132),
    name: { z: 24, even: true },
  };
}

/** Alcachofra: folhas carnudas em fileiras, cada uma por cima da de baixo. */
function artichoke(): Vase {
  const shape = profile([[0, 27], [30, 42], [58, 46], [90, 37], [112, 29], [126, 31]]);
  const rows = Array.from({ length: 8 }, (_, j) => ({ z: 9 + j * 14.2, count: [9, 11, 12, 12, 11, 10, 9, 8][j] }));
  // As folhas abrem na ponta, como a flor no ponto de colher.
  const petals = leaves((z) => shape.r(z) + 0.5, rows, { wide: 15.5, thick: 4.4, tall: 19, tilt: 0.33, crease: 1.2, veins: 0.14 });
  return {
    body: (x, y, z) => max(join(petals(x, y, z), max(shape.field(x, y, z), z - 116), 1), z - 131),
    core: shape.field,
    box: box(62, 132),
    name: { z: 60, even: true },
  };
}

/** Concha aberta: taça de gomos que se abre em babado. */
function shell(): Vase {
  const shape = profile([[0, 31], [7, 29], [26, 28], [60, 41], [88, 54], [112, 60]]);
  const rim = (theta: number) => 90 + 5 * cos(9 * theta) - 13 * cos(theta);
  const wall = around((theta, z) => shape.r(z) * (1 + (0.035 + 0.12 * smooth(20, 105, z)) * cos(9 * theta) + 0.013 * cos(63 * theta) * smooth(6, 22, z) * smooth(1, 14, rim(theta) - z)));
  const inner = around((theta, z) => shape.r(z) * (1 + (0.035 + 0.12 * smooth(20, 105, z)) * cos(9 * theta)));
  return {
    body: (x, y, z) => meet(wall(x, y, z) * 0.85, (z - rim(atan2(x, -y))) * 0.6, 1.5),
    core: (x, y, z) => inner(x, y, z) * 0.85,
    lift: 6,
    box: box(72, 112),
    name: { z: 44 },
  };
}

/** Pedras empilhadas: seixos lisos em equilíbrio. */
function stones(): Vase {
  const list = [
    [0, 0, 13, 49, 43, 22, 4],
    [7, 2, 43, 38, 36, 20, -10],
    [-6, -2, 70, 42, 37, 20, 9],
    [4, 1, 96, 33, 33, 19, -9],
    [0, 0, 119, 34, 30, 15, 4],
  ];
  const inner = profile([[0, 29], [14, 30], [29, 19], [43, 27], [56, 19], [70, 28], [84, 18], [97, 26], [110, 18], [121, 23], [140, 24]]);
  return {
    body: (x, y, z) => {
      let best = Infinity;
      for (const [cx, cy, cz, rx, ry, rz, tilt] of list) {
        const [px, pz] = spin(x - cx, z - cz, tilt);
        // Seixo: mais quadrado que um ovo.
        let d = egg(px, y - cy, pz, rx, ry, rz);
        // Veio de quartzo de uma cor só: um filete em volta de duas das pedras, e a pele levemente gasta.
        if (d < 3) d -= 0.3 * noise(px * 0.12, y * 0.12, pz * 0.2 + cz) + (ry > 37 ? 0.55 * exp(-(((pz + 0.22 * px + 2.5 * noise(px * 0.06, y * 0.06, cz) - 3) / 0.9) ** 2)) + 0.4 * exp(-(((pz + 0.3 * px - 1.4 * noise(px * 0.07, y * 0.07, 2) + 4) / 0.6) ** 2)) : 0);
        best = best === Infinity ? d : join(best, d, 3);
      }
      return mouth(best, z - 125);
    },
    core: inner.field,
    box: box(50, 126),
    name: { z: 70, even: true },
  };
}

/** Toco de árvore: casca enrugada, raízes no chão e galhos cortados. */
function stump(): Vase {
  const shape = profile([[0, 43], [10, 36], [34, 31], [70, 30], [100, 33], [130, 37]]);
  const roots = Array.from({ length: 8 }, (_, i) => {
    const a = ((i + (chance(i, 7) - 0.5) * 0.5) / 8) * TAU + 0.3;
    const reach = 54 + 14 * chance(i, 8);
    const bend = a + (chance(i, 9) - 0.5) * 0.7;
    return tube(flow([[sin(a) * 22, -cos(a) * 22, 40, 9], [sin(a) * 32, -cos(a) * 32, 18, 10], [sin((a + bend) / 2) * 44, -cos((a + bend) / 2) * 44, 6, 8.5], [sin(bend) * reach, -cos(bend) * reach, 1, 4]], 5));
  });
  const branches = [
    { knots: [[20, -6, 66, 11], [40, -14, 84, 9.5], [50, -18, 102, 8.5]] as Knot[], end: [50, -18, 102] },
    { knots: [[-22, 4, 48, 9], [-40, 8, 64, 7.5], [-49, 9, 80, 6.5]] as Knot[], end: [-49, 9, 80] },
  ].map((b) => ({ field: tube(flow(b.knots, 5)), end: b.end }));
  const cutTop = (d: number, x: number, y: number, z: number, end: number[]) => meet(d, z - end[2] - 0.5 * cos(len(x - end[0], y - end[1]) * 1.5), 1.2);
  const bark = (x: number, y: number, z: number) => {
    const theta = atan2(x, -y);
    // Placas compridas de casca, separadas por fendas que serpenteiam e se quebram de través.
    const col = (theta / TAU) * 21 + 0.75 * noise(sin(theta) * 2.4, cos(theta) * 2.4, z * 0.045) + 0.22 * noise(sin(theta) * 9, cos(theta) * 9, z * 0.13);
    const side = abs(col - round(col));
    const row = z / 27 + chance((round(col) + 21) % 21, 3) * 3 + 0.1 * noise(sin(theta) * 7, cos(theta) * 7, z * 0.05);
    const split = abs(row - round(row));
    const plate = smooth(0.5, 0.33, side) * smooth(0.02, 0.07, split);
    return 3.1 * plate - 1.6 + 0.9 * noise(sin(theta) * 15, cos(theta) * 15, z * 0.07);
  };
  return {
    body: (x, y, z) => {
      const theta = atan2(x, -y);
      let d = shape.field(x, y, z);
      for (const root of roots) d = join(d, root(x, y, z), 9);
      for (const b of branches) d = join(d, cutTop(b.field(x, y, z), x, y, z, b.end), 5);
      if (d > 8 && (y > -20 || z < 24 || z > 66)) return d - 4;
      const cap = (at: number[], size: number) => {
        // Cogumelo de prateleira: meia lua presa ao tronco.
        const [ox, oy, oz] = [x - at[0], y - at[1], z - at[2]];
        const rho = len(ox, oy);
        return meet(egg(ox, oy, oz, size, size, size * 0.42), -oz - size * 0.1, 0.8) - (rho < size ? 0.3 * cos(rho * 2.2) * smooth(0, 2, oz) : 0);
      };
      const rough = smooth(50, 38, len(x, y)) * smooth(0, 4, z);
      d = (d > 8 ? d - 4 : d - bark(x, y, z) * mix(0.12, 1, rough)) * 0.6;
      d = join(d, cap([-14, -33, 52], 13), 0.8);
      d = join(d, cap([-3, -34, 40], 9.5), 0.8);
      const rim = z - 122 - 3 * sin(theta * 3 + 1) - 2 * sin(theta * 7);
      return mouth(d, rim * 0.8);
    },
    core: (x, y, z) => shape.field(x, y, z) + 2.2,
    box: { x: [-74, 74], y: [-74, 74], z: [0, 129] },
    name: { z: 70, even: true },
  };
}

/** Abacaxi: gomos com espinho e coroa de folhas na boca. */
function pineapple(): Vase {
  const shape = profile([[0, 30], [28, 42], [54, 44], [82, 36], [94, 30], [106, 31], [140, 40]]);
  const crown = leaves((z) => 31 + (z - 94) * 0.2, [{ z: 98, count: 11 }, { z: 107, count: 10 }, { z: 115, count: 9 }], { wide: 9, thick: 3.8, tall: 20, tilt: 0.34, crease: 0.8, veins: 0.13 });
  return {
    body: (x, y, z) => {
      const theta = atan2(x, -y);
      const d = shape.field(x, y, z);
      const [a, b] = [(theta * 14) / TAU + z / 18.5, (theta * 14) / TAU - z / 18.5];
      const [u, v] = [abs(a - round(a)) * 2, abs(b - round(b)) * 2];
      const edge = 1 - max(u, v);
      const lump = (5 * smooth(0, 0.55, edge) - 2 + 2.2 * smooth(0.72, 1, edge)) * (1 - smooth(82, 92, z));
      const fruit = d > 9 ? d - 5 : max((d - lump) * 0.6, z - 104);
      return join(fruit, crown(x, y, z), 1);
    },
    core: (x, y, z) => shape.field(x, y, z) + 2.6,
    box: box(62, 137),
    name: { z: 50, even: true },
  };
}

// ---- Bichos ----

/** Olho de contorno: bola com pálpebra. */
const eye = (x: number, y: number, z: number, r: number) => ball(x, y, z, r);
/** A pálpebra: a parte da bola acima do corte. */
const lidOf = (round: number, below: number) => meet(round, below, 1.4);
/** Fura `what` em `d`, com a quina macia. */
const carve = (d: number, what: number) => meet(d, -what, 1);

/** Tartaruga marinha: o casco é o vaso, com a barriga apoiada na mesa. */
function turtle(): Vase {
  const shellAt = (x: number, y: number, z: number) => egg(x, y, z - 26, 56, 46, 40);
  const seeds: [number, number, number][] = [];
  for (const [count, height, rx, ry, shift] of [[10, 34, 52, 43, 0], [14, 12, 57, 47, 0.5], [7, 56, 34, 28, 0.5]]) {
    for (let i = 0; i < count; i++) {
      const a = ((i + shift) / count) * TAU;
      seeds.push([cos(a) * rx, sin(a) * ry, height]);
    }
  }
  const find = cells(seeds);
  const paw = (x: number, y: number, z: number, at: number[], size: number[], turn: number, dip: number) => {
    const [px, py] = spin(x - at[0], y - at[1], turn);
    const [qx, qz] = spin(px, z - at[2], dip);
    // Nadadeira: ponta fina e borda de trás curva.
    return egg(qx, py - 0.012 * qx * qx, qz, size[0], size[1], size[2]);
  };
  const neck = tube(flow([[-40, 0, 24, 17], [-60, -2, 32, 14], [-76, -4, 44, 13]], 5));
  return {
    body: (x, y, z) => {
      const m = abs(y);
      let d = shellAt(x, y, z);
      if (d < 6) {
        const c = find(x, y, z);
        const top = smooth(5, 12, z) * smooth(60, 56, z);
        // Placa abaulada com anéis de crescimento e uma divisa funda.
        const rings = 0.42 * cos(c.gap * 1.9 + 0.8 * noise(x * 0.12, y * 0.12, z * 0.12)) * smooth(2.4, 4, c.gap) * smooth(17, 12, c.gap);
        d -= (2.2 * smooth(0.3, 2.2, c.gap) + 0.9 * smooth(3, 18, c.gap) + rings - 1.6) * top;
      }
      // Beirada do casco, dividida em placas.
      const turn = (atan2(y / 53, x / 64) / TAU) * 24;
      let hem = egg(x, y, z - 5, 65, 54, 10.5);
      if (hem < 3) hem += groove(turn - round(turn), 0.045, 1.1) * smooth(0, 3, z);
      d = join(d, max(hem, -z), 1);
      let skin = neck(x, y, z);
      skin = join(skin, egg(x + 82, y + 4, z - 47, 19, 14, 13), 6);
      skin = join(skin, egg(x + 95, y + 4, z - 43, 9, 8, 7), 5);
      skin = join(skin, paw(x, m, z, [-52, 58, 5], [40, 14, 5.4], 118, -3), 6);
      skin = join(skin, paw(x, m, z, [52, 42, 5], [24, 11, 5.4], 42, 0), 6);
      skin = join(skin, egg(x - 66, y, z - 4, 12, 5, 5), 5);
      if (skin < 4) {
        const head = smooth(-66, -72, x);
        const flat = smooth(0.03, 0.4, hex(x * 0.19, y * 0.19));
        const side = smooth(0.03, 0.4, hex(x * 0.19, (y + 4 > 0 ? z - y * 0.5 : z + y * 0.5) * 0.19));
        skin = (skin - 0.95 * mix(z < 16 ? flat : side, side, head) + 0.5) * 0.85;
        // Bico e boca.
        const smile = abs(z - 41 - 0.022 * (abs(y + 4) - 4) ** 2 + (x + 95) * 0.12);
        if (x < -83) skin += groove(smile, 0.55, 1.3);
        skin = max(skin, -ball(x + 103.4, abs(y + 4) - 2.2, z - 45.6, 0.9));
      }
      d = join(d, skin, 1);
      const side = y + 4 > 0 ? 1 : -1;
      const [px, py] = spin(x + 88, side * (y + 4) - 10, -14);
      d = join(d, eyeOf(px, py, z - 50, 5, 0.66, -0.12), 0.5);
      // Gola da boca, com um friso.
      const rho = len(x / 1.16, y);
      d = join(d, max(abs(rho - 30) - 3, abs(z - 61) - 7), 3);
      d = join(d, hoop(x / 1.16, y, z - 65, 32.4, 1.8), 0.8);
      return mouth(d, z - 68);
    },
    core: (x, y, z) => {
      const rho = len(x / 1.16, y);
      return min(max(shellAt(x, y, z) + 4, (rho - 30 - max(0, 60 - z)) * 0.7), max(rho - 30, 42 - z)) * 0.9;
    },
    box: { x: [-108, 82], y: [-104, 104], z: [0, 69] },
    name: { z: 30, even: true },
  };
}

/** Coruja: penas em telhado, disco do rosto raiado, asas fechadas e tufos ao lado da boca. */
function owl(): Vase {
  const shape = profile([[0, 32], [14, 38], [44, 43], [74, 41], [100, 40], [118, 36], [140, 36]]);
  const inner = profile([[0, 31], [14, 37], [44, 42], [74, 40], [98, 37.5], [116, 33], [140, 33]]);
  const tuft = tube(flow([[27, -22, 94, 12], [33, -27, 112, 9.5], [38, -28, 128, 6], [43, -26, 143, 1.6]], 6));
  const toe = (x: number, y: number, z: number, turn: number) => {
    const [u, v] = spin(x, y, turn);
    const foot = egg(u, v + 9, z - 4, 4, 11, 5.6) + groove(((v + 40) % 3.4) - 1.7, 0.45, v > -17 && v < -3 ? 0.55 : 0);
    // Garra curva na ponta.
    return join(foot, egg(u, v + 20 + z * 0.35, z - 2.4, 1.7, 4.6, 2.6), 0.5);
  };
  return {
    body: (x, y, z) => {
      const m = abs(x);
      const theta = atan2(x, -y);
      let d = shape.field(x, y, z);
      if (d < 5) {
        const feather = tiles((theta / TAU) * 16, z - 5, { tall: 12.5, wide: 16, thick: 3, tip: 8.6 });
        d -= (feather.rise + barbs(feather, 16)) * smooth(112, 104, z) * smooth(2, 6, z);
      }
      // Asa: penas curtas no ombro e longas em baixo.
      const [py, pz] = spin(y - 5, z - 52, -13);
      let wing = egg(m - 36.5, py, pz, 10.5, 25, 43);
      if (wing < 4) {
        const small = pz > 4;
        const plume = small ? tiles(py / 10, pz - 4, { tall: 9, wide: 10, thick: 2, tip: 5.4 }) : tiles(py / 10 + 0.25, pz + 50, { tall: 18, wide: 10, thick: 2.8, tip: 9 });
        wing = (wing - plume.rise - barbs(plume, 10) + (small ? 0.4 : 0)) * 0.85;
      }
      d = join(d, wing, 1);
      // Disco do rosto: penas finas saindo do olho, com a beirada marcada.
      const [fx, fz] = [m - 15.6, z - 88];
      const from = len(fx, fz);
      let face = egg(fx, y + 31, fz, 20.5, 12, 21);
      if (face < 4 && y < -30) {
        const ray = atan2(fz, fx);
        face -= 0.75 * (0.5 - abs(sin(ray * 15 + 0.5 * sin(from * 0.6)))) * smooth(10.5, 13, from);
        face += groove(from - 18.4, 0.6, 0.9);
      }
      d = join(d, face, 0.8);
      d = join(d, hoop(fx, fz, y + 41.6, 11.4, 1.5), 0.6);
      d = min(d, eyeOf(fx, -y - 35.5, fz, 10.4, 0.8, 0.16));
      // Bico curvo com narinas.
      d = join(d, egg(x, y + 42 + (z - 80) * 0.18, z - 79, 4.4, 7, 10.5), 0.7);
      for (const turn of [-22, 0, 22]) d = join(d, toe(m - 16, y + 27, z, turn), 0.6);
      d = mouth(d, z - 116);
      // Tufos: só por fora da boca, que fica limpa.
      const ear = tuft(m, y, z) * 0.9;
      const strands = ear < 4 ? 1.1 * pelt(m - (z - 94) * 0.32, y, z, 2.2, 22) : 0;
      return join(d, ear - strands, 3);
    },
    core: inner.field,
    box: { x: [-60, 60], y: [-62, 50], z: [0, 146] },
    name: { z: 38, even: true },
  };
}

/** Polvo: a cabeça é o vaso e os braços se enrolam na mesa, com as ventosas à mostra. */
function octopus(): Vase {
  const head = profile([[0, 30], [16, 29], [32, 31], [58, 44], [82, 49], [104, 42], [116, 33], [140, 33]]);
  const arms = Array.from({ length: 8 }, (_, i) => {
    const a = ((i + 0.5) / 8) * TAU;
    const knots: Knot[] = [[sin(a) * 18, -cos(a) * 18, 34, 13], [sin(a) * 34, -cos(a) * 34, 13, 12.5]];
    const cups: number[][] = [];
    // O braço sai reto e vai fechando a curva, até a ponta virar caracol deitado na mesa.
    let [px, py, heading] = [sin(a) * 34, -cos(a) * 34, a];
    const close = 0.0135 + 0.004 * chance(i, 11);
    for (let s = 1; s <= 26; s++) {
      heading += close * (s - 4);
      px += sin(heading) * 4.3;
      py -= cos(heading) * 4.3;
      const thick = mix(12, 2.6, (s / 26) ** 0.8);
      knots.push([px, py, thick * 0.72 + 0.6, thick]);
      // Ventosas do lado de dentro da curva, viradas para cima.
      if (s > 3) {
        const [nx, ny] = [cos(heading), sin(heading)];
        const [side, up] = [0.8, 0.52];
        cups.push([px + nx * thick * side, py + ny * thick * side, thick * 0.72 + 0.6 + thick * up, nx * side, ny * side, up, max(0.9, thick * 0.27)]);
      }
    }
    const path = tube(flow(knots, 2));
    return { path, cups };
  });
  return {
    body: (x, y, z) => {
      let d = head.field(x, y, z);
      const m = abs(x);
      const turn = (atan2(x, -y) / TAU) * 8 - 0.5;
      const near = [-1, 0, 1, 2].map((k) => arms[(floor(turn) + k + 16) % 8]);
      if (z < 52) for (const arm of near) d = join(d, arm.path(x, y, z), 5);
      if (d < 4) {
        // Pele: grãos maiores no alto do braço e rugas em volta dos olhos.
        const grain = noise(x * 0.19, y * 0.19, z * 0.19);
        d -= (0.9 * smooth(0.12, 0.85, grain) + 0.16 * noise(x * 0.5, y * 0.5, z * 0.5)) * smooth(108, 96, z);
        if (z < 26) {
          for (const { cups } of near) {
            for (const [cx, cy, cz, nx, ny, nz, size] of cups) {
              const [ox, oy, oz] = [x - cx, y - cy, z - cz];
              const far = ox * ox + oy * oy + oz * oz;
              if (far > 30) continue;
              const out = ox * nx + oy * ny + oz * nz;
              const flat = sqrt(max(0, far - out * out));
              d = join(d, sqrt((flat - size) ** 2 + (out - 0.5) ** 2) - size * 0.42, 0.4);
            }
          }
        }
      }
      // Olhos saltados com pálpebra pesada e pupila deitada.
      d = join(d, ball(m - 21, y + 34, z - 58, 14), 6);
      const [px, py] = spin(m - 23.5, y + 37.5, 26);
      if (y < -30 && d < 3) d += groove(sin(len(px, z - 59) * 1.35), 0.4, 0.5) * smooth(21, 17, len(px, z - 59)) * smooth(56, 62, z);
      d = join(d, eyeOf(px, -py, z - 59, 11.6, 0.56, -0.12, 1.5), 0.8);
      // Boca da peça em gola.
      d = join(d, hoop(x, y, z - 116.6, 34, 3.4), 2);
      return mouth(d, z - 120);
    },
    core: (x, y, z) => head.field(x, y, z) + 0.6,
    box: { x: [-110, 110], y: [-110, 110], z: [0, 121] },
    name: { z: 92 },
  };
}

/** Elefante sentado: tromba na frente, orelhas abertas e a pele enrugada. */
function elephant(): Vase {
  const shape = profile([[0, 44], [20, 49], [50, 47], [84, 38], [106, 35], [122, 38], [140, 40]]);
  const leg = tube([[27, -30, 40, 15], [28, -44, 0, 14.5]]);
  const tusk = tube(flow([[14, -46, 68, 5.4], [19, -62, 57, 4.8], [22, -74, 58, 3.6], [23, -82, 66, 1.4]], 6));
  const trunk = tube(flow([[0, -34, 80, 15], [0, -53, 62, 13], [0, -61, 40, 10.8], [0, -65, 20, 9.2], [6, -73, 9, 7.8], [18, -77, 9, 6.8], [25, -75, 19, 6]], 7), (along) => {
    const ring = along / 3.4 + 0.3 * sin(along * 0.31);
    return -0.95 * groove(ring - round(ring), 0.13, 1);
  });
  return {
    body: (x, y, z) => {
      const m = abs(x);
      let d = shape.field(x, y, z);
      // Cabeça com as duas bossas da testa.
      d = join(d, egg(x, y + 26, z - 80, 34, 28, 31), 8);
      d = join(d, egg(m - 13, y + 31, z - 96, 15, 15, 13), 8);
      d = join(d, leg(m, y, z), 5);
      d = join(d, egg(m - 45, y + 20, z - 8, 15, 22, 13), 5);
      if (d < 4) d += wrinkles(x, y, z) * mix(0.55, 1, smooth(72, 58, z)) * smooth(112, 104, z);
      for (const nail of [-8.4, 0, 8.4]) d = join(d, egg(m - 28 - nail, y + 58 - abs(nail) * 0.35, z - 3.4, 3.7, 3, 5), 0.4);
      for (const nail of [-7, 0, 7]) d = join(d, egg(m - 47 - nail, y + 41 - abs(nail) * 0.3, z - 3, 3.2, 2.6, 4), 0.4);
      // Orelha: folha fina e curva, com a borda enrolada e as veias saindo da base.
      const [ex, ey] = spin(m - 50, y + 12 - 0.007 * (m - 34) ** 2, 18);
      const ez = z - 71 - ex * 0.12;
      const edge = len(ex / 30, ez / 36) - 1 + 0.045 * sin(atan2(ez, ex) * 5 + 1);
      let ear = max(edge * 27, abs(ey) - 2.3 - 1.2 * smooth(-0.24, -0.1, edge) + 2.6 * smooth(-0.09, 0.02, edge)) * 0.8;
      if (ear < 3) {
        const [vx, vz] = [ex + 26, ez - 4];
        const fan = atan2(vz, vx) * 6.5 + 0.7 * noise(ex * 0.08, 3, ez * 0.08);
        ear -= 0.7 * exp(-(((fan - round(fan)) * len(vx, vz) * 0.155) ** 2) / 0.7) * smooth(-0.12, -0.3, edge) * smooth(8, 18, len(vx, vz));
      }
      d = join(d, ear, 3);
      const nose = trunk(x, y, z);
      d = join(d, nose, 3);
      if (z < 30) d = max(d, -max(len(x - 26 - 2.2 * 0, y + 75) - 3.4, 16 - z));
      d = join(d, tusk(m, y, z), 0.8);
      // Olhos, com as rugas em volta.
      const [px, py] = spin(m - 21, y + 43.6, 34);
      if (d < 3 && y < -36) d += groove(sin(len(px, (z - 84) * 1.2) * 2), 0.5, 0.5) * smooth(12, 8, len(px, z - 84));
      d = join(d, eyeOf(px, -py, z - 84, 5.6, 0.62, -0.1), 0.5);
      d = join(d, hoop(x, y, z - 115.6, 37.6, 3.2), 2);
      return mouth(d, z - 119);
    },
    core: (x, y, z) => shape.field(x, y, z) + 0.9,
    box: { x: [-88, 88], y: [-90, 60], z: [0, 122] },
    name: { z: 50 },
  };
}

/** Cobra enrolada: o corpo dá quatro voltas e a cabeça descansa na boca do vaso. */
function snake(): Vase {
  const knots: Knot[] = [];
  const turns = 4.1;
  const scale = (_: number, x: number, y: number, z: number) => {
    const theta = atan2(x, -y);
    const [u, v] = [(theta * 26) / TAU, z * 0.2];
    return 2 * (0.5 - max(abs(((u + v) % 1) + (u + v < 0 ? 1 : 0) - 0.5), abs(((u - v) % 1) + (u - v < 0 ? 1 : 0) - 0.5)));
  };
  const start = -0.5 - 1.06 + TAU * 5 - turns * TAU;
  // Começa embaixo da mesa: a primeira volta aparece aos poucos, sem vão debaixo da segunda.
  for (let i = -30; i <= 96; i++) {
    const t = i / 96;
    const a = t * turns * TAU + start;
    knots.push([sin(a) * mix(41, 28.5, max(t, 0) ** 1.1), -cos(a) * mix(41, 28.5, max(t, 0) ** 1.1), 13 + 86 * t, mix(15.6, 10.5, max(t, 0))]);
  }
  // A ponta do rabo escapa por baixo e acompanha a curva, deitada na mesa.
  const tail = tube(
    flow(
      [0, 1, 2, 3, 4, 5].map((k): Knot => {
        const [a, r] = [-1.5 + k * 0.3, [11, 10.4, 8.6, 6.4, 4.2, 1.8][k]];
        const out = [42, 48, 54, 58, 62, 69][k];
        return [sin(a) * out, -cos(a) * out, r * 0.75, r];
      }),
      6,
    ),
    scale,
  );
  const end = knots[knots.length - 1];
  const a1 = turns * TAU + start;
  const head: Knot[] = flow([end, [sin(a1 + 0.5) * 33, -cos(a1 + 0.5) * 33, 104, 9.4], [sin(a1 + 0.86) * 43, -cos(a1 + 0.86) * 43, 110, 8.6]], 5);
  const [hx, hy, hz] = [sin(a1 + 1.06) * 51, -cos(a1 + 1.06) * 51, 111];
  const dir = (Math.atan2(hy - head[5][1], hx - head[5][0]) * 180) / PI;
  const coil = tube([...knots, ...head.slice(1)], scale);
  const core = profile([[0, 30], [30, 34], [70, 30], [100, 25], [140, 25]]);
  return {
    body: (x, y, z) => {
      let d = min(coil(x, y, z), tail(x, y, z)) * 0.75;
      d = min(d, max(core.field(x, y, z), z - 102));
      const [px, py] = spin(x - hx, y - hy, dir);
      const pz = z - hz;
      let face = egg(px, py, pz, 18, 13 - 0.14 * px, 9);
      face = join(face, egg(px - 11, py, pz + 0.6, 10, 8.4, 6.4), 4);
      face += groove(pz + 2.2 - 0.004 * px * px, 0.7, px > -12 ? 1 : 0);
      if (face < 2 && px < 6) face -= 0.5 * smooth(0.03, 0.4, hex(px * 0.24, py * 0.24)) * smooth(-1, 1.5, pz) * smooth(6, 2, px);
      face = join(face, eyeOf(px - 4, abs(py) - 8, pz - 4, 4.4, 0.7, 0.15, 0.55), 0.6);
      face = max(face, -ball(px - 19.5, abs(py) - 3, pz - 2.4, 1.2));
      return join(d, face, 3);
    },
    core: core.field,
    box: { x: [-82, 82], y: [-82, 82], z: [0, 124] },
    name: { z: 40, even: true },
  };
}

/** Tatu: o casco em cintas é o vaso, de perfil. */
function armadillo(): Vase {
  const hull = (x: number, y: number, z: number) => egg(x, y, z - 30, 62, 42, 42);
  const snout = tube(flow([[-50, 0, 32, 17], [-70, 0, 27, 14], [-90, 0, 17, 8.4], [-106, 0, 10, 5.4]], 5));
  const tail = tube(flow([[52, 0, 24, 13], [70, -5, 12, 9.5], [80, -22, 7, 7.4], [76, -42, 5, 5.2], [60, -54, 4, 3.4], [44, -58, 3.4, 2]], 6), (along) => 1.1 * smooth(0, 0.8, (along / 5.4) % 1) * smooth(1, 0.86, (along / 5.4) % 1) - 0.4);
  return {
    body: (x, y, z) => {
      const m = abs(y);
      let d = hull(x, y, z);
      if (d < 8) {
        const middle = smooth(33, 29, abs(x - 2));
        // Cintas no meio, cada uma por cima da seguinte; escudos de escamas nas pontas.
        const place = (x + 27 + 0.004 * m * m) / 9;
        const band = place - floor(place);
        const straps = 2.6 * smooth(0, 0.86, band) * (1 - smooth(0.88, 1, band)) - 0.8;
        const pebble = 1.35 * smooth(0.03, 0.45, hex(x * 0.155, (z + 0.25 * m) * 0.155));
        const nail = 0.75 * smooth(0.06, 0.35, 0.5 - abs(z / 5.2 + (floor(place) % 2) / 2 - round(z / 5.2 + (floor(place) % 2) / 2)));
        d = (d - mix(pebble + 0.8, straps + nail * smooth(0.15, 0.4, band) * smooth(0.9, 0.7, band), middle)) * 0.62;
      }
      // Bainha do casco.
      d = join(d, max(egg(x, y, z - 13, 65, 45.5, 12), 2 - z), 3);
      // Cabeça comprida, baixa, com orelhas de folha.
      let head = snout(x, y, z);
      if (head < 3) head -= 0.55 * smooth(0.03, 0.4, hex(x * 0.2, m * 0.2)) * smooth(22, 27, z - (x + 100) * 0.05) + 0.12 * noise(x * 0.6, y * 0.6, z * 0.6);
      const [ex, ez] = spin(x + 60, z - 54, -14);
      head = join(head, max(egg(ex, m - 9.5, ez, 5.6, 4, 16), -egg(ex + 4.6, m - 10, ez, 4, 3, 11)), 2);
      head = join(head, eyeOf(x + 77, m - 11.4, z - 27.5, 3.6, 0.7), 0.5);
      d = join(d, head, 2);
      d = join(d, tail(x, y, z), 3);
      // Patas curtas com unhas.
      for (const at of [-36, 38]) {
        d = join(d, egg(x - at, m - 34, z - 7, 13, 12, 12), 3);
        for (const c of [-6, 0, 6]) d = join(d, egg(x - at + 11 - abs(c) * 0.3, m - 37 - c, z - 3, 7, 2.6, 4), 0.8);
      }
      const rho = len(x / 1.5, y);
      d = join(d, max(abs(rho - 27) - 2.8, abs(z - 68) - 6), 2.4);
      return x > -44 ? mouth(d, z - 74) : d;
    },
    core: (x, y, z) => min(max(hull(x, y, z) + 1.5, (len(x / 1.5, y) - 27.4 - max(0, 64 - z)) * 0.66), max(len(x / 1.5, y) - 27.4, 46 - z)) * 0.9,
    box: { x: [-114, 92], y: [-64, 54], z: [0, 76] },
    name: { z: 34, even: true },
  };
}

/** Baleia: as flores saem pelo respiro, como o esguicho. */
function whale(): Vase {
  const spine = tube(flow([[-30, 0, 36, 40], [0, 0, 36, 40], [30, 0, 30, 30], [56, 0, 28, 18], [76, 0, 42, 11], [84, 0, 64, 7.5], [84, 0, 78, 6]], 9));
  return {
    body: (x, y, z) => {
      const m = abs(y);
      let d = spine(x, y, z);
      d = join(d, egg(x + 38, y, z - 34, 40, 41, 35), 8);
      // Encosta na mesa numa ondinha, sem barriga no ar.
      d = join(d, disc((x + 10) * 0.66, y, z, 37, 5, 2), 10);
      const lip = z - 27 - 0.0027 * (x + 72) ** 2 * smooth(20, -40, x);
      if (d < 4) {
        // Garganta em pregas que correm para trás, e a boca longa por cima delas.
        const under = smooth(0.4, -1.4, lip) * smooth(30, 12, x) * smooth(4, 9, z);
        const fold1 = atan2(m, 34 - z) * 9;
        d += (1.9 * exp(-(((fold1 - round(fold1)) / 0.16) ** 2)) - 0.5) * under;
        d += groove(lip, 0.75, 2.1) * smooth(16, 6, x);
        d -= 0.9 * exp(-(((lip - 2.4) / 1.3) ** 2)) * smooth(10, -10, x);
        // Pele lisa, com calosidades só na ponta do focinho.
        d -= 1.1 * smooth(0.3, 0.8, noise(x * 0.17, y * 0.17, z * 0.17)) * smooth(-48, -60, x) * smooth(5, 9, lip);
      }
      // Cauda com o recorte do meio e as nervuras.
      const [fy, fz] = spin(m, z - 82, 16);
      const [gx, gy] = spin(x - 88, fy - 17, 24);
      let fluke = egg(gx - 0.006 * gy * gy, gy, fz, max(3, 13 - 0.16 * gy), 27, 4.2);
      fluke = meet(fluke, -(len(x - 109, y * 1.3) - 10), 2);
      if (fluke < 2) fluke += groove(sin(gy * 0.5 + gx * 0.22), 0.3, 0.45) * smooth(-4, 3, gx);
      d = join(d, fluke, 4);
      // Nadadeiras na mesa, com caroços na beira.
      const [px, py] = spin(x + 8, m - 52, 58);
      let fin = egg(px, py - 0.01 * px * px, z - 4 - 0.12 * max(0, 50 - m), 27, 10, 5);
      if (fin < 3) fin -= 0.8 * smooth(0.2, 1, cos(px * 0.75)) * smooth(-3, -8, py - 0.01 * px * px);
      d = join(d, fin, 5);
      // Olho com a dobra da pálpebra.
      const [ex, ey] = spin(x + 44, m - 37.6, -20);
      if (m > 24 && d < 3) d += groove(len(ex, (z - 40) * 1.15) - 9.4, 0.5, 0.6);
      d = join(d, eyeOf(ex, ey, z - 40, 7, 0.9, 0), 0.6);
      // Boca do vaso no alto.
      const rho = len(x + 22, y);
      d = join(d, max(abs(rho - 26 - (z - 78) * 0.25) - 2.6, abs(z - 76) - 9), 3);
      d = join(d, hoop(x + 22, y, z - 81.6, 29.4, 1.9), 0.8);
      return x < 24 ? mouth(d, z - 84) : d;
    },
    core: (x, y, z) => min(max(egg(x + 20, y, z - 36, 52, 38.5, 37), (len(x + 22, y) - 27.6 - max(0, 68 - z)) * 0.7), max(len(x + 22, y) - 28.4 - (z - 78) * 0.25, 46 - z)) * 0.95,
    box: { x: [-84, 118], y: [-86, 86], z: [0, 104] },
    name: { z: 58 },
  };
}

/** Capivara deitada, com a tangerina na cabeça. */
function capybara(): Vase {
  const trunk = (x: number, y: number, z: number) => join(egg(x - 14, y, z - 34, 56, 40, 41), block(x - 12, y, z - 20, 50, 38, 24, 22), 8);
  return {
    body: (x, y, z) => {
      const m = abs(y);
      let d = trunk(x, y, z);
      // Cabeça quadradona com focinho cheio.
      d = join(d, egg(x + 40, y, z - 58, 26, 25, 26), 10);
      d = join(d, block(x + 60, y, z - 55, 24, 18.5, 18, 14), 7);
      d = join(d, egg(x + 78, y, z - 52, 9, 17, 14), 5);
      // Patas dobradas.
      d = join(d, egg(x + 40, m - 22, z - 7, 26, 11, 10), 4);
      d = join(d, egg(x - 34, m - 37, z - 14, 28, 12, 20), 5);
      // Pelo grosso: do focinho para trás, descendo nos lados.
      if (d < 3) d -= pelt(m * 0.9 + 3, (z - 0.35 * x) * 0.9, x + z * 0.35, 1.9, 13) * mix(0.35, 1.15, smooth(-70, -38, x)) * smooth(3, 12, z);
      for (const c of [-5.6, 0, 5.6]) d = join(d, join(egg(x + 62, m - 22 - c, z - 4.4, 8, 2.8, 4.6), egg(x + 69, m - 22 - c, z - 3, 3.4, 1.8, 2.8), 0.5), 0.8);
      d = join(d, egg(x - 14, m - 44, z - 5, 17, 9, 7), 3);
      for (const c of [-4.6, 0, 4.6]) d = join(d, egg(x + 1, m - 45 - c, z - 3.4, 5, 2.2, 3.6), 0.6);
      // Orelha em concha.
      const [ex, ez] = spin(x + 31, z - 82, 24);
      d = join(d, max(egg(ex, m - 17, ez, 7, 4.6, 9), -egg(ex + 3.4, m - 18.6, ez + 0.6, 4.4, 3.4, 6.4)), 1.4);
      // Olho quase fechado, com a dobra de cima.
      const [px, py] = spin(m - 17.6, x + 57, 6);
      if (m > 12) d += groove(len(py * 0.8, z - 66.5) - 7.6, 0.6, z > 66 ? 0.8 : 0) * smooth(11, 8, abs(py));
      d = join(d, eyeOf(py, px, z - 66, 5.6, 0.36, 0.08), 0.8);
      // Narinas, bigodes e boca.
      d = max(d, -egg(x + 87.6, m - 6.6, z - 59.5, 2.4, 1.9, 3.1));
      if (x < -62) {
        d += groove(z - 45.5 - 0.02 * m * m, 0.55, 1.5) * smooth(17, 14, m) + groove(m, 0.55, z < 57 && z > 45.5 ? 1.4 : 0);
        for (const [a, b] of [[-80, 52], [-76, 49.5], [-75, 54.5], [-71, 51.5]]) d += groove(len(x - a, z - b), 0.75, m > 9 ? 0.9 : 0);
      }
      // Tangerina com poros, umbigo e folha.
      let peel = ball(x + 40, y, z - 93, 12.4) + 0.5 * exp(-((len(x + 40, y) / 3) ** 2)) * 2;
      if (peel < 2) peel += 0.3 * smooth(0.15, 0.6, noise(x * 0.8, y * 0.8, z * 0.8)) + groove(sin(atan2(y, x + 40) * 5), 0.14, 0.3) * smooth(101, 105, z);
      d = join(d, peel, 0.8);
      d = join(d, tube([[-40, 0, 102, 1.8], [-39, 0, 108, 1.5]])(x, y, z), 0.6);
      const [lx, ly] = spin(x + 31, y - 3.4, 24);
      const blade = egg(lx, ly, z - 106.4 + lx * 0.12 + 0.02 * lx * lx, 9.5, 4.6, 1.7);
      d = join(d, blade + (blade < 2 ? groove(ly, 0.4, 0.6) + groove(sin((lx - abs(ly) * 0.8) * 1.5), 0.3, 0.22) : 0), 0.5);
      // Boca do vaso nas costas.
      const rho = len((x - 20) / 1.25, y);
      d = join(d, max(abs(rho - 26) - 2.8, abs(z - 70) - 8), 3);
      d = join(d, hoop((x - 20) / 1.25, y, z - 75.4, 28.6, 1.9), 0.8);
      return x > -14 ? mouth(d, z - 78) : d;
    },
    core: (x, y, z) => {
      const rho = len((x - 20) / 1.25, y);
      return min(max(trunk(x, y, z) + 1.6, (rho - 26.4 - max(0, 66 - z)) * 0.68), max(rho - 26.4, 44 - z)) * 0.95;
    },
    box: { x: [-90, 74], y: [-58, 58], z: [0, 112] },
    name: { z: 32, even: true },
  };
}

/** Gato sentado: orelhas de cada lado da boca e o rabo em volta dos pés. */
function cat(): Vase {
  const shape = profile([[0, 40], [16, 45], [44, 40], [66, 32], [86, 34], [106, 30], [124, 26], [140, 26]]);
  const leg = tube([[13, -36, 36, 10], [14, -44, 6, 10]]);
  const tail = tube(flow([[34, 34, 14, 10], [56, 16, 10, 10], [58, -14, 9, 9.6], [42, -44, 8.6, 9], [14, -62, 8, 8], [-8, -66, 7.4, 6.8], [-24, -60, 7, 4.6]], 7));
  const headIn = (x: number, y: number, z: number, grow: number) => egg(x, y + 6, z - 92, 45 + grow, 38 + grow, 31 + grow);
  return {
    body: (x, y, z) => {
      const m = abs(x);
      let d = shape.field(x, y, z);
      // Peito, patas e coxas.
      d = join(d, egg(x, y + 30, z - 44, 22, 17, 28), 8);
      d = join(d, leg(m, y, z), 3);
      d = join(d, egg(m - 14, y + 51, z - 5, 10.6, 12, 8), 3);
      d = join(d, egg(m - 34, y + 8, z - 20, 18, 28, 22), 4);
      const back = tail(x, y, z);
      d = join(d, back, 0.8);
      d = join(d, headIn(x, y, z, 0), 3);
      if (d < 3) {
        // Pelo: desce pelo corpo, segue o rabo e fica curto no rosto.
        const face = smooth(-30, -36, y) * smooth(68, 74, z);
        d -= back < 2 ? pelt(z * 1.2, y * 0.35, x * 0.7, 1.7) * 0.85 : pelt(x, y, z) * mix(1, 0.25, face);
        for (const c of [-3.7, 3.7]) d += groove(m - 14 - c, 0.55, back > 1.5 && y < -54 && z < 11 ? 1.4 : 0);
      }
      // Focinho, nariz e boca.
      d = join(d, egg(m - 6.4, y + 42, z - 80, 8.6, 7.6, 6.6), 1.4);
      d = join(d, egg(x, y + 45, z - 73.5, 6, 5, 4), 1.6);
      if (y < -38) {
        d += groove(len(m - 5.6, z - 81) - 5.4, 0.5, z < 80 && z > 73 ? 1.1 : 0) + groove(m, 0.45, z < 84 && z > 75.6 ? 1 : 0);
        for (const [a, b] of [[8, 82], [11, 79.6], [8.6, 78.4]]) d += groove(len(m - a, z - b), 0.7, 0.9);
      }
      const nose = max(egg(x, y + 48.6, z - 86, 4.4, 3.4, 3.4), m - 4 + (87 - z) * 0.55);
      d = join(d, nose, 0.5);
      d = max(d, -ball(m - 2.3, y + 51.8, z - 85, 0.9));
      // Olho amendoado, com a pupila em fenda.
      const [px, py] = spin(m - 18, y + 33.5, 16);
      d = join(d, eyeOf(px, -py, z - 95, 9.6, 0.78, 0.26, 0.62), 0.6);
      // Bigodes em relevo.
      if (y < -14) for (const k of [-1, 0, 1]) d -= 0.8 * exp(-(((z - 80 - k * 3.6 - (m - 14) * 0.16 * k) / 0.65) ** 2)) * smooth(15, 17, m) * smooth(40, 36, m);
      d = mouth(d, z - 115);
      // Orelha: concha pontuda, cavada na frente, com pelo na borda.
      const [ex, ez] = spin(m - 33, z - 109, -14);
      const cone = (size: number, at: number) => {
        const up = clamp((ez + 10) / 40);
        const wide = size * (1 - up) ** 0.8 + 0.6;
        return (len(ex, (y + at) * 1.25) - wide) * 0.8;
      };
      let ear = max(cone(15.5, 12), ez - 29.4, -ez - 12);
      ear = max(ear, -max(cone(11, 18.4), -ez - 3));
      if (ear < 2) ear -= 0.35 * pelt(x, y, z, 1.6);
      return join(d, ear, 2.4);
    },
    core: (x, y, z) => min(max(join(shape.field(x, y, z), headIn(x, y, z, -2), 3), (len(x, y) - 25 - max(0, 112 - z)) * 0.7), max(len(x, y) - 25, 104 - z)),
    box: { x: [-74, 74], y: [-76, 52], z: [0, 146] },
    name: { z: 46, even: true },
  };
}

// ---- Objetos ----

/** Castelo: quatro torres, ameias e o portão. */
function castle(): Vase {
  const brick = (u: number, z: number) => {
    const row = floor(z / 7);
    const s = u / 13 + (row % 2) * 0.5;
    // Cada pedra sai um tanto da parede e tem a face batida.
    const own = 0.8 * chance(floor(s + 0.5) % 40, row);
    return max(groove(z / 7 - round(z / 7), 0.075, 1.1), groove(s - round(s), 0.042, 1.1)) - own * min(smooth(0.06, 0.12, abs(z / 7 - round(z / 7))), smooth(0.03, 0.07, abs(s - round(s)))) - 0.3 * noise(u * 0.45, row * 3, z * 0.45);
  };
  return {
    body: (x, y, z) => {
      const [m, n] = [abs(x), abs(y)];
      const slope = max(0, 16 - z) * 0.35;
      let wall = max(m - 40 - slope, n - 34 - slope, z - 88);
      const near = wall < 4;
      if (near) wall += brick(m > n + 6 ? y : x, z) * smooth(2, -2, z - 74);
      // Ameias do muro, sobre uma cornija.
      wall = min(wall, max(m - 43.5, n - 37.5, 80 - z + 0 * z, z - 88));
      wall = min(wall, max(m - 43.5, n - 37.5, abs(z - 77) - 4 + 0.9 * max(m - 40, n - 34, 0)));
      const notch = m > n + 6 ? y : x;
      wall = max(wall, -max(81.5 - z, abs(notch - round(notch / 15) * 15) - 3.4));
      // Torres.
      const [tx, ty] = [m - 41, n - 35];
      const rho = len(tx, ty);
      const base = 16.5 + max(0, 18 - z) * 0.3;
      let tower = max(rho - base, z - 116);
      const angle = atan2(tx, ty);
      if (tower < 4 && z < 92) tower += brick(angle * 16.5, z);
      const crown = max(rho - 20.5, z - 116, 94 - z + max(0, rho - 16.5) * 1.1);
      tower = min(tower, crown);
      const merlon = angle / (TAU / 8);
      tower = max(tower, -max(108.5 - z, abs(merlon - round(merlon)) * 14 - 2.7));
      tower = max(tower, -max(rho - 14.5, 106 - z));
      // Seteiras.
      const slit = max(abs(((angle + PI / 4) / (PI / 2) - round((angle + PI / 4) / (PI / 2))) * 24) - 1.8, abs(z - 66) - 8, 12.5 - rho);
      tower = max(tower, -slit);
      let d = min(wall, tower);
      // Portão em arco com grade.
      const arch = (r: number) => max(z > 30 ? len(x, z - 30) - r : m - r, y + 24);
      d = min(d, max(arch(19.5), y < 0 ? -y - 40.5 : 99, -z));
      d = max(d, -max(arch(14.5), y + 36.5));
      const bars = min(abs(x - round(x / 7) * 7), abs(z - round(z / 8) * 8)) - 1.7;
      d = min(d, max(arch(15), abs(y + 36.5) - 2.6, bars));
      return d * 0.8;
    },
    core: (x, y, z) => block(x, y, z - 100, 39, 33, 110, 7),
    box: { x: [-66, 66], y: [-60, 60], z: [0, 117] },
    name: { z: 62 },
  };
}

/** Cadeado antigo, com a alça por cima e o buraco da chave. */
function padlock(): Vase {
  const outline = (x: number, z: number) => {
    // Escudo: largo em cima, afunilando com uma curva até o pé.
    const half = 26 + 21 * smooth(0, 52, z) - 3 * smooth(62, 92, z);
    return (abs(x) - half) * 0.93;
  };
  const hoopTube = tube([[-27, 0, 82, 7.4], ...Array.from({ length: 33 }, (_, i): Knot => [-27 * cos((i / 32) * PI), 0, 107 + 28 * sin((i / 32) * PI), 7.4]), [27, 0, 82, 7.4]]);
  return {
    body: (x, y, z) => {
      const m = abs(x);
      const depth = 25 + 5 * smooth(0, 40, z);
      const side = outline(x, z);
      const [p, q] = [max(side + 14, 0), max(abs(y) - depth + 14, 0)];
      let d = max(sqrt(p * p + q * q) - 14, z - 92);
      // Moldura em relevo, frente e costas.
      if (d < 6 && abs(y) > 8) {
        // Moldura em volta e raios que saem do espelho da fechadura.
        const edge = min(-side, z - 7, 89 - z);
        d -= 1.7 * smooth(0, 0.7, 2.3 - abs(edge - 7));
        d += groove(sin(atan2(x, z - 50) * 26), 0.24, 0.75) * smooth(9.8, 11, edge) * smooth(19, 20.5, len(x, z - 48));
      }
      // Rebites.
      for (const rz of [82, 61, 40, 14]) {
        const rx = 26 + 21 * smooth(0, 52, rz) - 3 * smooth(62, 92, rz) - 7;
        d = join(d, egg(m - rx, abs(y) - (25 + 5 * smooth(0, 40, rz)) - 0.3, z - rz, 3.2, 2.2, 3.2), 0.4);
      }
      // Espelho da fechadura.
      const plate = min(len(x, z - 52) - 15.5, max(m - 6.5 - (52 - z) * 0.2, z - 52, 21 - z));
      d = min(d, max(plate, abs(y + depth) - 2.6) + (y < 0 ? groove(plate + 2.6, 0.5, 0.8) : 0));
      const key = min(len(x, z - 54) - 6, max(m - 2.4 - (54 - z) * 0.13, z - 54, 32 - z));
      d = max(d, -max(key, y + depth - 0.2));
      // Pé e gola.
      d = join(d, max(block(x, y, z - 3, 32, 27, 6, 5), -z), 2);
      d = join(d, max(block(x, y, z - 90, 40, 27, 5, 4.5)), 2);
      d = join(d, max(hoopTube(x, y, z), 78 - z), 1.5);
      for (const s of [-27, 27]) d = join(d, disc(x - s, y, z - 96, 11, 3, 2), 1);
      return d;
    },
    core: (x, y, z) => {
      const [p, q] = [max(min(outline(x, min(z, 92)), 0) + 14 + max(outline(x, min(z, 92)), 0), 0), max(abs(y) - 25 - 5 * smooth(0, 40, z) + 14, 0)];
      const vessel = sqrt(p * p + q * q) - 14;
      // A boca passa entre os dois pés da alça.
      return max(vessel + 0.6, (m27(x) - 1.2 * max(0, 91 - z)) * 0.64, z - 117);
    },
    box: { x: [-54, 54], y: [-38, 38], z: [0, 144] },
    name: { z: 80 },
  };
}
const m27 = (x: number) => abs(x) - 18.5;

/** Câmera antiga: a lente apoia na mesa e a boca sobe do visor. */
function camera(): Vase {
  const neck = profile([[0, 30], [58, 27], [74, 24], [92, 29], [106, 38], [120, 44]]);
  return {
    body: (x, y, z) => {
      const m = abs(x);
      let d = block(x, y, z - 34, 58, 24, 34, 9);
      // Couro com textura miúda entre duas faixas lisas.
      if (d < 4 && z > 13 && z < 51) d -= (0.7 * smooth(0.05, 0.5, hex((abs(y) > 23 ? x : y) * 0.36, z * 0.36)) - 0.3) * smooth(13, 14, z) * smooth(51, 50, z) * smooth(2, 4.5, max(58 - m, 24 - abs(y)));
      d = max(d, -(max(abs(abs(z - 32) - 20) - 0.8, -block(x, y, z - 34, 57, 23, 40, 8.4)) + 0));
      // Lente em três anéis.
      const r = len(x, z - 31);
      const ribs = 0.9 * (0.5 + 0.5 * cos(atan2(x, z - 31) * 44));
      d = min(d, disc(x, z - 31, y + 26, 31.5, 7, 1.5));
      d = min(d, disc(x, z - 31, y + 37, 28.5 + ribs, 7, 1));
      d = min(d, disc(x, z - 31, y + 48, 25.5, 6, 1.2));
      // Riscos da escala no anel da frente e parafusos nos cantos.
      const mark = (atan2(x, z - 31) / TAU) * 48;
      if (y < -44) d += groove((mark - round(mark)) * 3.1, 0.35, round(mark) % 4 === 0 || r > 23 ? 0.6 : 0) * smooth(21.6, 22, r) * smooth(25.2, 24.8, r);
      for (const at of [57, 9]) if (abs(m - 48) < 6 && (at < 57 || x > 0)) d = min(d, disc(m - 48, z - at, y + 24, 2.5, 0.9, 0.4) + groove(m - 48 + (z - at) * 0.6, 0.4, 0.7));
      d = max(d, -max(r - 21, y + 46.5));
      d = min(d, max(r - 13.5, abs(y + 46) - 3) );
      d = max(d, -max(abs(r - 17.2) - 0.7, y + 45));
      d = min(d, egg(x, y + 45.5, z - 31, 12, 6.5, 12));
      // Visor, botões e alças.
      d = join(d, max(block(x, y + 3, z - 70, 27 - (z - 60) * 0.35, 23, 11, 3)), 2);
      d = min(d, disc(m - 43, y - 1, z - 70, 9 - (x > 0 ? 0 : 1.4) + 0.5 * cos(atan2(m - 43, y - 1) * 18), 5.5, 1.2));
      d = min(d, disc(x - 43, y - 1, z - 77, 4.4, 3, 1));
      d = min(d, block(x + 40, y + 24, z - 58, 8, 3, 4.4, 1.2));
      d = min(d, hoop(y, z - 56, m - 60.5, 4.6, 1.7));
      d = join(d, max(neck.field(x, y, z), 60 - z), 3);
      d = join(d, hoop(x, y, z - 78, 24.4, 2.4), 1.5);
      return mouth(d, z - 106);
    },
    core: (x, y, z) => join(max(block(x, y, z - 30, 54, 22, 38, 8), z - 62), max(neck.field(x, y, z), 59 - z), 4),
    box: { x: [-68, 68], y: [-58, 48], z: [0, 107] },
    name: { z: 58 },
  };
}

/** Escafandro: vigias com grade, parafusos e gola. */
function helmet(): Vase {
  const shape = profile([[0, 48], [9, 49], [14, 44], [24, 37], [40, 44], [58, 49], [76, 46], [92, 36], [100, 32], [118, 35], [140, 36]]);
  return {
    body: (x, y, z) => {
      let d = shape.field(x, y, z);
      // Cobre batido.
      if (d < 3) d += 0.4 * noise(x * 0.14, y * 0.14, z * 0.14) * smooth(18, 26, z) * smooth(106, 98, z);
      // Flange com porcas.
      d = join(d, disc(x, y, z - 6, 55, 6, 2.5), 2);
      const theta = atan2(x, -y);
      const bolt = ((theta / TAU) * 12 - round((theta / TAU) * 12)) / 12;
      const rho = len(x, y);
      d = join(d, max(egg(sin(bolt * TAU) * rho, cos(bolt * TAU) * rho - 51, z - 13, 4.2, 4.2, 4.6)), 0.6);
      d = join(d, hoop(x, y, z - 25, 37.5, 3), 1.4);
      // Costura rebitada no alto da cúpula.
      d = join(d, hoop(x, y, z - 88, 39.5, 2.6), 1.2);
      const stud = ((theta / TAU) * 30 - round((theta / TAU) * 30)) / 30;
      for (const [high, reach] of [[82, 43.6], [30, 39.4]]) d = join(d, ball(sin(stud * TAU) * rho, cos(stud * TAU) * rho - reach, z - high, 1.7), 0.3);
      // Vigias: a da frente maior, as dos lados menores.
      for (const [turn, size, out] of [[0, 21, 49], [84, 15, 48], [-84, 15, 48]]) {
        const [u, v] = spin(x, y, turn);
        const w = z - 58;
        const r = len(u, w);
        const at = v + out;
        if (v > 0) continue;
        const angle = atan2(u, w);
        const nut = angle / (TAU / 8) - round(angle / (TAU / 8));
        // O tubo da vigia, com apoio de 45 graus por baixo.
        d = join(d, max(r - size - 3, abs(at - 3) - 10, 0 - z), 3);
        d = min(d, disc(u, w, at + 5, size + 5, 3, 1.4));
        d = join(d, egg(sin((nut * TAU) / 8) * r, cos((nut * TAU) / 8) * r - size - 1.6, at + 8, 2.6, 2.2, 2.6), 0.5);
        d = max(d, -max(r - size + 2, at - 1));
        // Vidro no fundo e grade por cima.
        d = min(d, max(egg(u, at - 8, w, size + 1, 9, size + 1), -at - 30));
        const step = size * 0.62;
        const bars = min(abs(u - round(u / step) * step), abs(w - round(w / step) * step)) - 1.7;
        d = min(d, max(bars, abs(at + 4.5) - 2.2, r - size + 0.5));
      }
      // Válvulas atrás dos ombros, com o apoio inclinado por baixo.
      for (const s of [-1, 1]) {
        const [u, v] = spin(x, y, 132 * s);
        d = join(d, max(len(u, z - 66) - 9, -v - 56, v), 5);
        d = min(d, disc(u, z - 66, v + 56, 7 + 0.7 * cos(atan2(u, z - 66) * 10), 3, 1.2));
      }
      d = join(d, hoop(x, y, z - 111, 35.5, 3.4), 2);
      return mouth(d, z - 114);
    },
    core: (x, y, z) => shape.field(x, y, z) + 1.6,
    box: { x: [-66, 66], y: [-66, 62], z: [0, 115] },
    name: { z: 30 },
  };
}

/** Bule de gomos torcidos, com bico e alça em curva. */
function teapot(): Vase {
  const shape = profile([[0, 27], [6, 28], [14, 23], [34, 41], [56, 50], [80, 43], [96, 31], [108, 30], [120, 36], [130, 39]]);
  const wall = around((theta, z) => shape.r(z) * (1 + 0.055 * smooth(14, 40, z) * (1.2 - 2.3 * fold(sin(theta * 4 + z * 0.03), 0.06))) + 0.42 * cos((theta * 4 + z * 0.03) * 14) * smooth(18, 34, z) * smooth(94, 80, z) * smooth(0.25, 0.5, abs(sin(theta * 4 + z * 0.03))));
  const spout = tube(flow([[-34, 0, 44, 16], [-56, 0, 54, 12], [-68, 0, 76, 8.6], [-80, 0, 98, 7.4], [-92, 0, 106, 7.8]], 7));
  const pour = tube([[-78, 0, 97, 3.4], [-104, 0, 113, 6]]);
  const handle = tube(flow([[30, 0, 98, 5.6], [52, 0, 106, 5.8], [74, 0, 98, 6], [80, 0, 76, 5.8], [70, 0, 54, 5.4], [46, 0, 40, 6.4]], 7));
  const curl = tube(flow([[50, 0, 105, 5], [60, 0, 116, 3.8], [70, 0, 117, 3], [72, 0, 111, 2.4]], 5));
  return {
    body: (x, y, z) => {
      let d = wall(x, y, z) * 0.85;
      let s = spout(x, y, z);
      const [px] = spin(x + 92, z - 107, -28);
      s = max(s, -px - 1.5, -pour(x, y, z));
      d = join(d, s, 7);
      d = join(d, handle(x, y, z), 4);
      d = join(d, curl(x, y, z), 2);
      d = join(d, hoop(x, y, z - 100, 30.4, 2), 1.2);
      // Fio de contas no pescoço e no pé.
      const theta = atan2(x, -y);
      for (const [high, reach, count] of [[96, 32.6, 34], [14.6, 25, 28]]) {
        const bead = ((theta / TAU) * count - round((theta / TAU) * count)) / count;
        d = join(d, ball(sin(bead * TAU) * len(x, y), cos(bead * TAU) * len(x, y) - reach, z - high, 2.3), 0.3);
      }
      d = join(d, hoop(x, y, z - 12, 23.5, 2.4), 1.5);
      return x > 41 || x < -46 ? d : mouth(d, (z - 119 - 2.4 * cos(atan2(x, -y) * 8)) * 0.8);
    },
    seal: 94,
    core: (x, y, z) => shape.field(x, y, z) + 1.6,
    lift: 10,
    box: { x: [-104, 90], y: [-58, 58], z: [0, 124] },
    name: { z: 58 },
  };
}

/** Robô: a cabeça é o vaso, com visor redondo, antenas e braços. */
function robot(): Vase {
  const arm = tube([[45, 0, 50, 7.6], [50, -5, 24, 8.4]]);
  const rod = tube([[50, 0, 108, 3.2], [52, 0, 138, 2.6]]);
  return {
    body: (x, y, z) => {
      const m = abs(x);
      // Pés e pernas.
      let d = block(m - 21, y + 5, z - 7, 16, 23, 9, 5);
      d = min(d, disc(m - 20, y, z - 18, 9.5, 8, 1.5));
      d = join(d, hoop(m - 20, y, z - 18, 9.4, 1.6), 0.5);
      // Tronco com painel.
      const chest = block(x, y, z - 44, 34, 24, 21, 8);
      d = join(d, chest, 1);
      d = join(d, max(tubeCone(x, y, z)), 2);
      d = min(d, block(x, y + 23, z - 45, 21, 3, 13, 2));
      const gauge = disc(x + 10, z - 45, y + 27, 7, 2.4, 1);
      // Mostrador com escala e ponteiro.
      const tick = (atan2(x + 10, z - 45) / TAU) * 16;
      const spot = len(x + 10, z - 45);
      d = min(d, y < -28 ? max(gauge, -max(spot - 5.8, y + 28.6)) : gauge);
      if (y < -26.5) d = min(d, max(min(abs(x + 10 - (z - 45) * 0.7) - 0.5, max(abs(tick - round(tick)) * 2.2 - 0.35, 4.2 - spot)), spot - 5.6, abs(y + 28) - 0.9));
      for (const k of [-6, 0, 6]) d = min(d, block(x - 10, y + 26, z - 45 - k, 6, 2, 1.6, 0.8));
      // Braços que chegam na mesa.
      d = min(d, ball(m - 42, y, z - 52, 11));
      d = min(d, arm(m, y, z));
      d = min(d, block(m - 50, y + 6, z - 16, 10, 11, 14, 4));
      d = max(d, -block(m - 50, y + 13, z - 8, 4, 8, 12, 1));
      // Cabeça.
      let skull = block(x, y, z - 113, 45, 36, 45, 13);
      // Emenda da chapa, parafusos e grade de ventilação dos lados e atrás.
      if (skull < 2) {
        skull += groove(z - 123.4, 0.5, 0.9);
        if (y > 30 && m < 25 && z > 82 && z < 116) skull += groove(sin((z * PI) / 5), 0.42, 1.5) * smooth(24, 23, m);
        const [sx, sy] = [m - 45, abs(y) - 24];
        if (sx > -6 && z < 121) for (const at of [116, 82]) if (abs(sy) < 5 && abs(z - at) < 5) skull = min(skull, disc(sy, z - at, sx, 2.6, 1.1, 0.5) + groove(sy + z - at, 0.45, 0.8));
      }
      d = join(d, skull, 1.5);
      d = min(d, block(x, y + 34, z - 100, 34, 4.4, 20, 4));
      d = max(d, -block(x, y + 39.6, z - 100, 30, 3, 16.4, 3.4));
      d = min(d, disc(m - 14, z - 102, y + 37, 9, 2.8, 1.4));
      d = max(d, -max(len(m - 14, z - 102) - 4.4, y + 38.2));
      d = min(d, ball(m - 16, y + 37.4, z - 104, 1.8));
      if (z < 97) d = min(d, max(abs(len(x, z - 97) - 8) - 1.1, abs(y + 37) - 2));
      d = mouth(d, z - 129);
      // Ouvidos com antena.
      d = min(d, disc(y, z - 100, m - 47, 13, 4, 1.6));
      d = min(d, disc(y, z - 100, m - 51.5, 8, 3, 1.2));
      d = min(d, rod(m, y, z));
      d = join(d, ball(m - 52, y, z - 141, 5.4), 1);
      return d;
    },
    seal: 126,
    core: (x, y, z) => block(x, y, z - 130, 45, 36, 62, 13),
    lift: 68,
    box: { x: [-64, 64], y: [-46, 38], z: [0, 148] },
    name: { z: 122 },
  };
}
/** Pescoço que abre até a cabeça a 45 graus. */
const tubeCone = (x: number, y: number, z: number) => max((max(abs(x) - 24, abs(y) - 17) - max(0, z - 56) * 1.1) * 0.66, (z - 76) * 0.66, 50 - z, abs(x) - 36, abs(y) - 27);

export const VASES = {
  vase_nautilus: nautilus,
  vase_ribbon: ribbon,
  vase_dunes: dunes,
  vase_basalt: basalt,
  vase_origami: origami,
  vase_rock: rock,
  vase_crystals: crystals,
  vase_artichoke: artichoke,
  vase_shell: shell,
  vase_stones: stones,
  vase_stump: stump,
  vase_pineapple: pineapple,
  vase_turtle: turtle,
  vase_owl: owl,
  vase_octopus: octopus,
  vase_elephant: elephant,
  vase_snake: snake,
  vase_armadillo: armadillo,
  vase_whale: whale,
  vase_capybara: capybara,
  vase_cat: cat,
  vase_castle: castle,
  vase_padlock: padlock,
  vase_camera: camera,
  vase_helmet: helmet,
  vase_teapot: teapot,
  vase_robot: robot,
} satisfies Record<string, () => Vase>;
export type VaseKey = keyof typeof VASES;

/** O volume final: por fora o desenho, por dentro o vão. `drain` é o tamanho dos furos do fundo: 0 não fura, 1 é o normal. */
export function hollow(vase: Vase, wall: number, bottom: number, drain: number): Field {
  const from = (vase.lift ?? 0) + bottom;
  return (x, y, z) => {
    const core = vase.core(x, y, z);
    const out = vase.seal ? min(vase.body(x, y, z), max(core, z - vase.seal)) : vase.body(x, y, z);
    let inside = max(core + wall, from - z);
    if (drain) {
      let hole = len(x, y) - 3 * drain;
      for (let i = 0; i < 4; i++) hole = min(hole, len(x - 12 * cos((i * PI) / 2), y - 12 * sin((i * PI) / 2)) - 2.5 * drain);
      inside = min(inside, max(hole, z - from - 2));
    }
    return max(out > 4 ? out : meet(out, -inside, 1.5), -z);
  };
}
