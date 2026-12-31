/**
 * Peças esculpidas: o volume é uma função que diz a que distância cada ponto está da superfície
 * (negativa por dentro). Volumes se fundem com emenda macia, o que fatia e torno não fazem.
 * Quem transforma a função em malha é o sculpt.ts.
 *
 * Tudo em mm: z é a altura, a mesa é z = 0 e a frente olha para -y.
 */
export type Field = (x: number, y: number, z: number) => number;
export type P3 = [number, number, number];
export interface Box {
  x: [number, number];
  y: [number, number];
  z: [number, number];
}

export const TAU = Math.PI * 2;
export const clamp = (value: number, low = 0, high = 1) => (value < low ? low : value > high ? high : value);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};
/** Número entre 0 e 1 que parece sorteado, mas é sempre o mesmo para a mesma entrada. */
export const chance = (a: number, b = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + 17.3) * 43758.5453;
  return s - Math.floor(s);
};

/** Sorteio fixo de 256 lugares, para o ruído não depender de seno. */
const SHUFFLE = Uint8Array.from({ length: 512 }, (_, i) => chance(i & 255, 5) * 256);
const LEVEL = Float32Array.from({ length: 256 }, (_, i) => chance(i, 9) * 2 - 1);
/** Ruído macio de -1 a 1, com um caroço a cada unidade. */
export const noise: Field = (x, y, z) => {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const k = Math.floor(z);
  const a = x - i;
  const b = y - j;
  const c = z - k;
  const u = a * a * (3 - 2 * a);
  const v = b * b * (3 - 2 * b);
  const w = c * c * (3 - 2 * c);
  // Os oito cantos, lidos sem criar nada: esta conta roda milhões de vezes por peça.
  const p = SHUFFLE[i & 255];
  const q = SHUFFLE[(i + 1) & 255];
  const j0 = j & 255;
  const j1 = (j + 1) & 255;
  const k0 = k & 255;
  const k1 = (k + 1) & 255;
  const p0 = SHUFFLE[p + j0];
  const p1 = SHUFFLE[p + j1];
  const q0 = SHUFFLE[q + j0];
  const q1 = SHUFFLE[q + j1];
  const low = mix(mix(LEVEL[SHUFFLE[p0 + k0]], LEVEL[SHUFFLE[q0 + k0]], u), mix(LEVEL[SHUFFLE[p1 + k0]], LEVEL[SHUFFLE[q1 + k0]], u), v);
  const high = mix(mix(LEVEL[SHUFFLE[p0 + k1]], LEVEL[SHUFFLE[q0 + k1]], u), mix(LEVEL[SHUFFLE[p1 + k1]], LEVEL[SHUFFLE[q1 + k1]], u), v);
  return mix(low, high, w);
};

// ---- Juntar e cortar ----

/** União com emenda macia de `k` mm. */
export const join = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0);
  return Math.min(a, b) - (h * h) / (4 * k);
};
/** Interseção com quina arredondada. Com o sinal de `b` trocado, é o corte. */
export const meet = (a: number, b: number, k: number) => -join(-a, -b, k);

// ---- Volumes ----

export const ball = (x: number, y: number, z: number, r: number) => Math.sqrt(x * x + y * y + z * z) - r;
export const egg = (x: number, y: number, z: number, rx: number, ry: number, rz: number) => {
  const [a, b, c] = [x / rx, y / ry, z / rz];
  const outer = Math.sqrt(a * a + b * b + c * c);
  const inner = Math.sqrt((a / rx) ** 2 + (b / ry) ** 2 + (c / rz) ** 2);
  return inner < 1e-9 ? -Math.min(rx, ry, rz) : (outer * (outer - 1)) / inner;
};
/** Caixa de meias medidas `w`, `d`, `h`, com quinas de raio `r`. */
export const block = (x: number, y: number, z: number, w: number, d: number, h: number, r: number) => {
  const [a, b, c] = [Math.abs(x) - w + r, Math.abs(y) - d + r, Math.abs(z) - h + r];
  const [p, q, s] = [Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)];
  return Math.sqrt(p * p + q * q + s * s) + Math.min(Math.max(a, b, c), 0) - r;
};
/** Disco: raio no plano (a, b) e meia espessura no eixo c. */
export const disc = (a: number, b: number, c: number, radius: number, half: number, r: number) => {
  const [p, q] = [Math.sqrt(a * a + b * b) - radius + r, Math.abs(c) - half + r];
  return Math.sqrt(Math.max(p, 0) ** 2 + Math.max(q, 0) ** 2) + Math.min(Math.max(p, q), 0) - r;
};
/** Argola deitada no plano (a, b). */
export const hoop = (a: number, b: number, c: number, radius: number, r: number) => {
  const p = Math.sqrt(a * a + b * b) - radius;
  return Math.sqrt(p * p + c * c) - r;
};
/** Gira o par (a, b) em graus. */
export const spin = (a: number, b: number, degrees: number): [number, number] => {
  const t = (degrees * Math.PI) / 180;
  const [cos, sin] = [Math.cos(t), Math.sin(t)];
  return [a * cos + b * sin, b * cos - a * sin];
};

/** Um ponto do caminho de um tubo: lugar e raio. */
export type Knot = [number, number, number, number];

/** Curva macia que passa pelos pontos dados, em `steps` trechos entre um e outro. */
export function flow(knots: Knot[], steps = 8): Knot[] {
  const out: Knot[] = [];
  const at = (i: number) => knots[clamp(i, 0, knots.length - 1)];
  for (let i = 0; i < knots.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push([0, 1, 2, 3].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)) as Knot);
    }
  }
  out.push(knots[knots.length - 1]);
  return out;
}

/** Tubo de raio variável. `ripple` engrossa a parede conforme a posição ao longo dele, em mm andados. */
export function tube(knots: Knot[], ripple?: (along: number, x: number, y: number, z: number) => number): Field {
  const count = knots.length - 1;
  const data = new Float64Array(count * 9);
  let run = 0;
  let [cx, cy, cz] = [0, 0, 0];
  for (const [x, y, z] of knots) {
    cx += x / knots.length;
    cy += y / knots.length;
    cz += z / knots.length;
  }
  const reach = Math.max(...knots.map(([x, y, z, r]) => Math.hypot(x - cx, y - cy, z - cz) + r)) + 3;
  for (let i = 0; i < count; i++) {
    const [a, b] = [knots[i], knots[i + 1]];
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const square = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
    data.set([a[0], a[1], a[2], d[0], d[1], d[2], 1 / Math.max(square, 1e-9), a[3], b[3] - a[3]], i * 9);
  }
  const starts = Array.from({ length: count }, (_, i) => {
    const before = run;
    run += 1 / Math.sqrt(data[i * 9 + 6]);
    return before;
  });
  // Trechos vizinhos em grupos, cada um com a esfera que o contém: grupo longe nem entra na conta.
  const GROUP = 6;
  const groups = Array.from({ length: Math.ceil(count / GROUP) }, (_, g) => {
    const own = knots.slice(g * GROUP, g * GROUP + GROUP + 1);
    const middle = [0, 1, 2].map((k) => (Math.min(...own.map((p) => p[k])) + Math.max(...own.map((p) => p[k]))) / 2);
    return [...middle, Math.max(...own.map((p) => Math.hypot(p[0] - middle[0], p[1] - middle[1], p[2] - middle[2]) + p[3]))];
  });
  return (x, y, z) => {
    // Longe do tubo, a distância até a esfera que o contém basta.
    const far = ball(x - cx, y - cy, z - cz, reach);
    if (far > 6) return far;
    let best = Infinity;
    let along = 0;
    for (let g = 0; g < groups.length; g++) {
      const around = groups[g];
      const [ox, oy, oz] = [x - around[0], y - around[1], z - around[2]];
      if (Math.sqrt(ox * ox + oy * oy + oz * oz) - around[3] > best) continue;
      for (let i = g * GROUP, k = i * 9; i < Math.min(count, (g + 1) * GROUP); i++, k += 9) {
        const [px, py, pz] = [x - data[k], y - data[k + 1], z - data[k + 2]];
        let t = (px * data[k + 3] + py * data[k + 4] + pz * data[k + 5]) * data[k + 6];
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const [qx, qy, qz] = [px - data[k + 3] * t, py - data[k + 4] * t, pz - data[k + 5] * t];
        const d = Math.sqrt(qx * qx + qy * qy + qz * qz) - data[k + 7] - data[k + 8] * t;
        if (d < best) {
          best = d;
          along = starts[i] + t / Math.sqrt(data[k + 6]);
        }
      }
    }
    return ripple && best < 6 ? best - ripple(along, x, y, z) : best;
  };
}

/** Curva que passa pelos pontos [altura, raio] sem ultrapassar nenhum, já com a inclinação. */
export function profile(table: [number, number][]): { r: (z: number) => number; field: Field } {
  const slope = table.slice(1).map(([z, r], i) => (r - table[i][1]) / (z - table[i][0]));
  const tangent = table.map((_, i) => {
    if (i === 0) return slope[0];
    if (i === table.length - 1) return slope[i - 1];
    return slope[i - 1] * slope[i] <= 0 ? 0 : (2 * slope[i - 1] * slope[i]) / (slope[i - 1] + slope[i]);
  });
  const r = (z: number) => {
    const last = table.length - 1;
    if (z <= table[0][0]) return table[0][1];
    // Acima da última altura a parede continua reta: é por ali que a boca abre.
    if (z >= table[last][0]) return table[last][1];
    let i = 0;
    while (z > table[i + 1][0]) i++;
    const h = table[i + 1][0] - table[i][0];
    const t = (z - table[i][0]) / h;
    return (
      (2 * t ** 3 - 3 * t * t + 1) * table[i][1] + (t ** 3 - 2 * t * t + t) * h * tangent[i] + (3 * t * t - 2 * t ** 3) * table[i + 1][1] + (t ** 3 - t * t) * h * tangent[i + 1]
    );
  };
  return {
    r,
    field: (x, y, z) => {
      const lean = r(z + 0.5) - r(z - 0.5);
      return (Math.sqrt(x * x + y * y) - r(z)) / Math.sqrt(1 + lean * lean);
    },
  };
}

/** Parede de raio livre, que muda com o ângulo (0 na frente, crescendo para a direita) e a altura. */
export const around =
  (radius: (theta: number, z: number) => number): Field =>
  (x, y, z) => {
    const theta = Math.atan2(x, -y);
    const r = radius(theta, z);
    const [turn, rise] = [(radius(theta + 0.01, z) - radius(theta - 0.01, z)) / 0.02 / Math.max(r, 4), radius(theta, z + 0.25) - radius(theta, z - 0.25)];
    return (Math.sqrt(x * x + y * y) - r) / Math.sqrt(1 + turn * turn + 4 * rise * rise);
  };
