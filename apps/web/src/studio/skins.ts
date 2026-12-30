/**
 * Texturas da parede da caneca. Cada uma é um mapa de alturas: dado o ponto da parede aberta
 * (`x` em volta, `z` para cima, em mm), devolve quanto a superfície sobe ou desce ali, também em mm.
 *
 * Duas regras: em `x` tudo se repete a cada volta (`AROUND`), para não aparecer emenda, e nenhum
 * degrau é mais íngreme que uns 45°, para imprimir em pé sem suporte.
 */
import type { Point, Poly, Ring } from "./geometry";

/** Comprimento da volta em que os motivos são contados. */
export const AROUND = 2 * Math.PI * 45.5;
const TAU = Math.PI * 2;

export type Relief = (x: number, z: number) => number;

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mod = (value: number, by: number) => ((value % by) + by) % by;

/** Número entre 0 e 1 que parece sorteado, mas é sempre o mesmo para a mesma casa. */
const chance = (i: number, j: number, salt = 0) => {
  const value = Math.sin(i * 127.1 + j * 311.7 + salt * 74.7) * 43758.5453;
  return value - Math.floor(value);
};

/** Casas em quincôncio: a distância do ponto ao centro da mais próxima. `count` casas por volta. */
function staggered(count: number, row: number) {
  const pitch = AROUND / count;
  return (x: number, z: number): { dx: number; dz: number } => {
    let best = { dx: 1e9, dz: 1e9 };
    const near = Math.round(z / row);
    for (let r = near - 1; r <= near + 1; r++) {
      const shifted = x / pitch - (mod(r, 2) ? 0.5 : 0);
      const [dx, dz] = [(shifted - Math.round(shifted)) * pitch, z - r * row];
      if (Math.hypot(dx, dz) < Math.hypot(best.dx, best.dz)) best = { dx, dz };
    }
    return best;
  };
}

/** Pontos espalhados, um por casa. Devolve as distâncias aos dois mais próximos e a casa do primeiro. */
function scattered(count: number, row: number, jitter: number, salt: number) {
  const pitch = AROUND / count;
  return (x: number, z: number) => {
    const [ci, cj] = [Math.floor(x / pitch), Math.floor(z / row)];
    let [first, second, home] = [1e9, 1e9, [0, 0]];
    for (let j = cj - 2; j <= cj + 2; j++) {
      for (let i = ci - 2; i <= ci + 2; i++) {
        const wrapped = mod(i, count);
        const px = (i + 0.5 + (chance(wrapped, j, salt) - 0.5) * jitter) * pitch;
        const pz = (j + 0.5 + (chance(wrapped, j, salt + 1) - 0.5) * jitter) * row;
        const distance = Math.hypot(x - px, z - pz);
        if (distance < first) [second, first, home] = [first, distance, [wrapped, j]];
        else if (distance < second) second = distance;
      }
    }
    return { first, second, home };
  };
}

// ---- As texturas ----

const HOLES = { columns: 62, row: 3.7 };
const holes: Relief = (x, z) => {
  const pitch = AROUND / HOLES.columns;
  const row = Math.round((z - 40) / HOLES.row);
  const shifted = x / pitch - (row % 2 ? 0.5 : 0);
  const distance = Math.hypot((shifted - Math.round(shifted)) * pitch, (z - 40 - row * HOLES.row) * 0.8);
  return -0.95 * (1 - smooth(0.55, 1.15, distance));
};

const HEX = AROUND / 32;
const hexCells = staggered(32, (HEX * Math.sqrt(3)) / 2);
/** Quanto falta até a borda do hexágono em que o ponto está. */
const hexEdge: Relief = (x, z) => {
  const { dx, dz } = hexCells(x, z);
  return HEX / 2 - Math.max(Math.abs(dx), Math.abs(dx) / 2 + (Math.abs(dz) * Math.sqrt(3)) / 2);
};
const honeycomb: Relief = (x, z) => {
  const edge = hexEdge(x, z);
  return -0.9 + 1.25 * smooth(0.2, 1.4, edge) + 0.25 * smooth(1.4, HEX / 2, edge);
};
/** O contrário da colmeia: fios altos e vãos fundos, como a rede do gol. */
const net: Relief = (x, z) => 0.85 - 1.5 * smooth(0.35, 1.7, hexEdge(x, z));

const scales: Relief = (x, z) => {
  const [pitch, row, radius] = [AROUND / 32, 5.4, AROUND / 64 + 0.55];
  let height = 0;
  const near = Math.floor(z / row);
  // De baixo para cima: a escama da fileira de cima cobre a de baixo.
  for (let r = near - 1; r <= near + 2; r++) {
    const shifted = x / pitch - (mod(r, 2) ? 0.5 : 0);
    const [dx, dz] = [(shifted - Math.round(shifted)) * pitch, z - r * row];
    const reach = dz > 0 ? Math.abs(dx) : Math.hypot(dx, dz * 0.84);
    const own = 0.75 - 0.2 * Math.max(0, dz + radius) - 0.25 * (dx / radius) ** 2;
    height = mix(height, Math.max(-0.75, own), 1 - smooth(radius - 1, radius, reach));
  }
  return height;
};

/** Duas famílias de linhas cruzadas em diagonal. Zero em cima de uma linha, 1 no meio do losango. */
const diamonds = (count: number, height: number, x: number, z: number): [number, number] => {
  const [a, b] = [(x / AROUND) * count + z / height, (x / AROUND) * count - z / height];
  return [Math.abs(Math.sin(a * Math.PI)), Math.abs(Math.sin(b * Math.PI))];
};
const quilted: Relief = (x, z) => {
  const [a, b] = diamonds(24, 13, x, z);
  return -0.9 + 1.75 * (a * b) ** 0.55;
};
/** Pirâmides de quatro faces retas, como cristal lapidado. */
const crystal: Relief = (x, z) => {
  const tent = (value: number) => 1 - 2 * Math.abs(mod(value, 1) - 0.5);
  const [a, b] = [(x / AROUND) * 30 + z / 10, (x / AROUND) * 30 - z / 10];
  return -0.85 + 1.9 * Math.min(1 - tent(a), 1 - tent(b));
};

const rib = (phase: number) => -0.75 + 1.5 * Math.abs(Math.sin(phase * Math.PI)) ** 0.7;
const ribs: Relief = (x) => rib((x / AROUND) * 48);
const twist: Relief = (x, z) => rib((x / AROUND) * 36 + z / 13);
const zigzag: Relief = (x, z) => {
  const across = Math.abs(mod((x / AROUND) * 20, 1) - 0.5) * 2;
  // O bico é arredondado, para não virar uma quina fina.
  return rib((z - 6.4 * Math.sqrt(across * across + 0.02)) / 6.6);
};
const waves: Relief = (x, z) => 0.75 * Math.sin((z / 8.5) * TAU + 1.5 * Math.sin((x / AROUND) * 9 * TAU));

const knit: Relief = (x, z) => {
  const pitch = AROUND / 40;
  const across = Math.abs(mod(x / pitch, 1) - 0.5) * 2;
  const up = mod((z - across * pitch * 0.42) / 5.4, 1);
  return -0.8 + 1.65 * (Math.sin(Math.PI * up) * Math.sin(Math.PI * across)) ** 0.5;
};

const basket: Relief = (x, z) => {
  const cell = AROUND / 36;
  const [i, j] = [Math.floor(x / cell), Math.floor(z / cell)];
  const [u, v] = [x / cell - i - 0.5, z / cell - j - 0.5];
  const [along, across] = mod(i + j, 2) ? [u, v] : [v, u];
  // A fita mergulha nas pontas, onde passa por baixo da vizinha.
  return -0.8 + 1.6 * Math.cos(across * Math.PI) ** 0.7 * (0.6 + 0.4 * Math.cos(along * Math.PI)) * smooth(0, 0.2, 0.5 - Math.abs(along));
};

const bricks: Relief = (x, z) => {
  const [wide, tall] = [AROUND / 18, 7.6];
  const row = Math.floor(z / tall);
  const shifted = x / wide - (mod(row, 2) ? 0.5 : 0);
  const column = mod(Math.floor(shifted), 18);
  const edge = Math.min((0.5 - Math.abs(mod(shifted, 1) - 0.5)) * wide, (0.5 - Math.abs(mod(z / tall, 1) - 0.5)) * tall);
  const rough = 0.12 * Math.sin(x * 1.1 + column * 5) * Math.sin(z * 1.3 + row * 3);
  return mix(-0.75, 0.2 + 0.4 * chance(column, row) + rough, smooth(0.1, 1.9, edge));
};

const stoneCells = scattered(24, 11, 0.8, 3);
const stones: Relief = (x, z) => {
  const { first, second, home } = stoneCells(x, z);
  const edge = (second - first) / 2;
  return -0.9 + (1.2 + 0.4 * chance(home[0], home[1], 9)) * smooth(0.2, 2.2, edge);
};
const dentCells = scattered(30, 9, 0.75, 21);
/** Marcas de martelo: cada uma é uma cavinha rasa, e as bordas se encontram em quinas. */
const hammered: Relief = (x, z) => -0.75 + 1.35 * clamp(dentCells(x, z).first / 6.4) ** 2;

const beadCells = staggered(40, 6.2);
const beads: Relief = (x, z) => {
  const { dx, dz } = beadCells(x, z);
  return 1.15 * Math.sqrt(1 - clamp(Math.hypot(dx, dz) / 2.6) ** 2) - 0.15;
};

const dropCells = [scattered(26, 11, 0.55, 40), scattered(44, 6.5, 0.6, 60)];
/** Gotas de copo gelado: umas grandes, um pouco escorridas, e as pequenas entre elas. */
const drops: Relief = (x, z) => {
  const pitch = [AROUND / 26, AROUND / 44];
  const dome = (index: number, size: (seed: number) => number, tall: number) => {
    const { first, home } = dropCells[index](x, z);
    const radius = Math.min(size(chance(home[0], home[1], 80 + index)), pitch[index] * 0.44);
    return tall * radius * Math.sqrt(1 - clamp(first / radius) ** 2);
  };
  return Math.max(dome(0, (seed) => 2 + 2 * seed, 0.34), dome(1, (seed) => 0.7 + 1 * seed, 0.45)) - 0.1;
};

const barrel: Relief = (x, z) => {
  const staves = 20;
  const wide = AROUND / staves;
  const index = mod(Math.floor(x / wide), staves);
  const across = mod(x / wide, 1);
  const edge = (0.5 - Math.abs(across - 0.5)) * wide;
  // Veio da madeira: linhas compridas que desviam de um nó por tábua.
  const knot = 35 + 95 * chance(index, 1);
  const [kx, kz] = [(across - 0.5) * wide + (chance(index, 2) - 0.5) * 5, (z - knot) / 3.2];
  const bend = 3.4 * Math.exp(-(kx * kx + kz * kz) / 14) * Math.sign(kx || 1);
  const grain = Math.sin((kx + bend + 0.6 * Math.sin(z / 13 + index * 2)) * 2.5);
  return mix(-0.95, 0.35 + 0.28 * grain, smooth(0.3, 1.4, edge));
};

/** Distância até o contorno de uma estrela de cinco pontas, negativa do lado de dentro. */
function starEdge(dx: number, dz: number, radius: number): number {
  const sector = TAU / 5;
  const angle = Math.atan2(dx, dz);
  const turned = Math.abs(angle - sector * Math.round(angle / sector));
  const reach = Math.hypot(dx, dz);
  const [px, py] = [reach * Math.sin(turned), reach * Math.cos(turned)];
  // Lado da ponta (0, r) até o vale, que fica meio setor adiante.
  const inner = radius * 0.46;
  const [ex, ey] = [inner * Math.sin(sector / 2), inner * Math.cos(sector / 2) - radius];
  const length = Math.hypot(ex, ey);
  return (px * -ey + (py - radius) * ex) / length;
}
const starCells = staggered(22, 11.4);
const stars: Relief = (x, z) => {
  const { dx, dz } = starCells(x, z);
  return 0.95 * (1 - smooth(-1.1, 0.1, starEdge(dx, dz, 4.9)));
};
const heartCells = staggered(22, 11.4);
const hearts: Relief = (x, z) => {
  const { dx, dz } = heartCells(x, z);
  const [u, v] = [Math.abs(dx) / 3.9, dz / 3.9 + 0.12];
  const lift = v - 0.72 * Math.sqrt(u + 0.02);
  return 0.95 * (1 - smooth(0.62, 0.98, Math.hypot(u, lift * 1.05)));
};

interface Skin {
  label: string;
  relief: Relief;
  /** Na peça aberta do editor só o traço aparece: a parte abaixo ou acima desta altura. */
  ink?: { below?: number; above?: number };
  /** Tecido: aceita as rugas da camisa por baixo. */
  fabric?: boolean;
}

export const SKINS = {
  holes: { label: "Furinhos", relief: holes, ink: { below: -0.4 }, fabric: true },
  smooth: { label: "Lisa", relief: () => 0 },
  honeycomb: { label: "Colmeia", relief: honeycomb, ink: { below: -0.3 } },
  net: { label: "Rede do gol", relief: net, ink: { above: 0.3 } },
  scales: { label: "Escamas", relief: scales, ink: { below: -0.25 } },
  quilted: { label: "Matelassê", relief: quilted, ink: { below: -0.2 }, fabric: true },
  crystal: { label: "Cristal", relief: crystal, ink: { below: -0.45 } },
  knit: { label: "Tricô", relief: knit, ink: { below: -0.05 }, fabric: true },
  basket: { label: "Trançado", relief: basket, ink: { below: -0.1 } },
  ribs: { label: "Canelada", relief: ribs, ink: { below: -0.15 } },
  twist: { label: "Espiral", relief: twist, ink: { below: -0.15 } },
  zigzag: { label: "Zigue-zague", relief: zigzag, ink: { below: -0.1 } },
  waves: { label: "Ondas", relief: waves, ink: { below: -0.4 } },
  bricks: { label: "Tijolinhos", relief: bricks, ink: { below: -0.3 } },
  stones: { label: "Pedras", relief: stones, ink: { below: -0.3 } },
  barrel: { label: "Barril", relief: barrel, ink: { below: 0.12 } },
  hammered: { label: "Martelada", relief: hammered, ink: { above: -0.12 } },
  beads: { label: "Bolinhas", relief: beads, ink: { above: 0.3 } },
  drops: { label: "Gotas", relief: drops, ink: { above: 0.2 } },
  stars: { label: "Estrelas", relief: stars, ink: { above: 0.4 } },
  hearts: { label: "Corações", relief: hearts, ink: { above: 0.4 } },
} satisfies Record<string, Skin>;
export type SkinKey = keyof typeof SKINS;
export const skinOf = (key: string): Skin => SKINS[key as SkinKey] ?? SKINS.holes;

// ---- Filetes do aro e da barra ----

const knurl: Relief = (x, z) => {
  const [a, b] = diamonds(104, 4.6, x, z);
  return 0.6 * (0.5 - Math.min(a, b));
};
export const TRIMS = {
  knurl: { label: "Losangos", relief: knurl },
  smooth: { label: "Liso", relief: () => 0 },
  ribs: { label: "Canelado", relief: (x) => 0.8 * (Math.abs(Math.sin((x / AROUND) * 72 * Math.PI)) ** 0.7 - 0.6) },
  cord: { label: "Corda", relief: (x, z) => 0.9 * (Math.abs(Math.sin(((x / AROUND) * 54 + z / 9) * Math.PI)) ** 0.7 - 0.6) },
  steps: { label: "Frisos", relief: (_x, z) => 0.4 * Math.sin((z / 2.9) * TAU) },
  teeth: { label: "Tampinha", relief: (x) => 1 * (smooth(0.25, 0.75, Math.abs(mod((x / AROUND) * 42, 1) - 0.5) * 2) - 0.5) },
} satisfies Record<string, { label: string; relief: Relief }>;
export type TrimKey = keyof typeof TRIMS;
export const trimOf = (key: string): Relief => (TRIMS[key as TrimKey] ?? TRIMS.knurl).relief;

// ---- Encontro das duas partes ----

const DIP = (105 * Math.PI) / 180;
const wrapped = (theta: number) => theta - TAU * Math.round(theta / TAU);
/**
 * Altura em que a parte de baixo termina e a de cima começa, em volta da caneca (alça no zero).
 * Todas ficam entre 50 e 90 mm, longe dos dois pés da alça.
 */
export const SEAMS = {
  drop: {
    label: "Caída",
    at: (theta: number) => {
      const side = Math.abs(wrapped(theta));
      return side < DIP ? 45 + 38 * ((1 + Math.cos((side / DIP) * Math.PI)) / 2) ** 0.92 : 45 + 21 * ((1 - Math.cos(((side - DIP) / (Math.PI - DIP)) * Math.PI)) / 2);
    },
  },
  straight: { label: "Reta", at: () => 66 },
  slant: { label: "Inclinada", at: (theta: number) => 68 + 15 * Math.sin(theta) },
  wave: { label: "Onda", at: (theta: number) => 67 + 6 * Math.cos(6 * theta) },
  peaks: { label: "Pontas", at: (theta: number) => 67 + (13 / Math.PI) * Math.asin(0.96 * Math.cos(9 * theta)) },
  drip: {
    label: "Escorrida",
    at: (theta: number) => {
      const place = (wrapped(theta) / TAU + 0.5) * 12;
      const index = Math.floor(place);
      // Cada gota tem o seu comprimento; entre uma e outra a linha volta para cima.
      return 80 - (8 + 19 * chance(mod(index, 12), 5)) * (0.5 - 0.5 * Math.cos((place - index) * TAU)) ** 1.25;
    },
  },
} satisfies Record<string, { label: string; at: (theta: number) => number }>;
export type SeamKey = keyof typeof SEAMS;
export const seamOf = (key: string): ((theta: number) => number) => (SEAMS[key as SeamKey] ?? SEAMS.drop).at;

// ---- Desenho plano ----

/** As regiões de uma grade em que `value` passa de zero, com a borda no lugar exato do zero. */
export function contours(value: (x: number, z: number) => number, [left, right]: [number, number], [low, high]: [number, number], cell: number): Poly[] {
  const [columns, rows] = [Math.ceil((right - left) / cell) + 1, Math.ceil((high - low) / cell) + 1];
  // Uma volta de casas negativas fecha as regiões que chegam na beirada.
  const at = Array.from({ length: rows }, (_, j) =>
    Float32Array.from({ length: columns }, (_, i) => (i === 0 || j === 0 || i === columns - 1 || j === rows - 1 ? -0.05 : value(left + i * cell, low + j * cell) || -1e-4)),
  );
  const next = new Map<number, number>();
  const spot = new Map<number, Point>();
  /** Um ponto por aresta da grade: `side` 0 é a que vai para a direita, 1 a que sobe. */
  const cross = (i: number, j: number, side: 0 | 1): number => {
    const key = (j * columns + i) * 2 + side;
    if (!spot.has(key)) {
      const [a, b] = [at[j][i], side ? at[j + 1][i] : at[j][i + 1]];
      const t = a / (a - b);
      spot.set(key, [left + (i + (side ? 0 : t)) * cell, low + (j + (side ? t : 0)) * cell]);
    }
    return key;
  };
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < columns - 1; i++) {
      const code = (at[j][i] > 0 ? 1 : 0) | (at[j][i + 1] > 0 ? 2 : 0) | (at[j + 1][i + 1] > 0 ? 4 : 0) | (at[j + 1][i] > 0 ? 8 : 0);
      if (code === 0 || code === 15) continue;
      const [bottom, east, top, west] = [() => cross(i, j, 0), () => cross(i + 1, j, 1), () => cross(i, j + 1, 0), () => cross(i, j, 1)];
      // Sempre com o lado cheio à esquerda de quem anda.
      const paths: Record<number, (() => number)[][]> = {
        1: [[bottom, west]], 2: [[east, bottom]], 3: [[east, west]], 4: [[top, east]], 5: [[bottom, west], [top, east]], 6: [[top, bottom]], 7: [[top, west]],
        8: [[west, top]], 9: [[bottom, top]], 10: [[east, bottom], [west, top]], 11: [[east, top]], 12: [[west, east]], 13: [[bottom, east]], 14: [[west, bottom]],
      };
      for (const [from, to] of paths[code]) next.set(from(), to());
    }
  }
  const [outers, inners]: [Ring[], Ring[]] = [[], []];
  while (next.size) {
    const start = next.keys().next().value!;
    const ring: Ring = [];
    for (let key: number | undefined = start; key !== undefined && next.has(key); ) {
      ring.push(spot.get(key)!);
      const after: number = next.get(key)!;
      next.delete(key);
      key = after;
    }
    let twice = 0;
    ring.forEach(([ax, ay], i) => {
      const [bx, by] = ring[(i + 1) % ring.length];
      twice += ax * by - bx * ay;
    });
    if (Math.abs(twice) > 0.3) (twice > 0 ? outers : inners).push(ring);
  }
  const boxed = outers
    .map((outer) => ({ poly: { outer, holes: [] as Ring[] }, left: Math.min(...outer.map((p) => p[0])), right: Math.max(...outer.map((p) => p[0])), low: Math.min(...outer.map((p) => p[1])), high: Math.max(...outer.map((p) => p[1])) }))
    .sort((a, b) => (a.right - a.left) * (a.high - a.low) - (b.right - b.left) * (b.high - b.low));
  for (const hole of inners) {
    const [x, y] = hole[0];
    boxed
      .find((box) => {
        if (x < box.left || x > box.right || y < box.low || y > box.high) return false;
        let inside = false;
        box.poly.outer.forEach(([ax, ay], i, ring) => {
          const [bx, by] = ring[(i + 1) % ring.length];
          if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
        });
        return inside;
      })
      ?.poly.holes.push(hole);
  }
  return boxed.map((box) => box.poly);
}

/** O traço da textura na parede aberta, entre as duas alturas. `x` é zero na frente da caneca. */
export function skinInk(key: string, span: [number, number], low: (x: number) => number, high: (x: number) => number, reach: [number, number]): Poly[] {
  const { relief, ink } = skinOf(key);
  if (!ink) return [];
  const { below, above } = ink;
  return contours(
    (x, z) => {
      const height = relief(AROUND / 2 - x, z);
      // Fora da faixa o valor cai devagar, para a borda sair lisa.
      return Math.min(below !== undefined ? below - height : height - above!, z - low(x), high(x) - z);
    },
    span,
    reach,
    0.7,
  );
}

/** Amostra para o seletor: a textura iluminada de cima, à direita. Devolve os pixels em RGBA. */
export function skinSample(relief: Relief, hex: string, width: number, height: number, scale: number): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(width * height * 4);
  const color = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  // Cor muito escura ganha um pouco de luz, senão o relevo some.
  const lift = Math.max(0, 70 - Math.max(...color));
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const [x, z] = [column / scale, 60 + (height - row) / scale];
      const [sx, sz] = [relief(x + 0.25, z) - relief(x - 0.25, z), relief(x, z + 0.25) - relief(x, z - 0.25)].map((d) => d / 0.5);
      const light = (-0.45 * sx - 0.6 * sz + 0.95) / Math.hypot(sx, sz, 1) / 1.21;
      const tone = 0.35 + 0.8 * Math.max(0, light);
      const shine = 60 * Math.max(0, light) ** 14;
      const at = (row * width + column) * 4;
      for (let c = 0; c < 3; c++) out[at + c] = (color[c] + lift) * tone + shine;
      out[at + 3] = 255;
    }
  }
  return out;
}
