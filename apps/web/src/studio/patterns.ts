/**
 * Estampas: motivos repetidos que cobrem uma face da peça em relevo baixo, numa cor própria. São
 * calculadas em mm em volta do centro da mesa, então mudar o tamanho da peça revela mais ou
 * menos estampa, sem esticar o motivo.
 */
import { iconOutline } from "./design";
import { area, boundsOf, intersect, lighten, offset, rect, shape, strokeLines, subtract, transform, union, type Bounds, type Point, type Poly } from "./geometry";

export const PATTERN_LABELS = {
  none: "Lisa",
  stars: "Estrelas",
  clouds: "Nuvens",
  leopard: "Oncinha",
  space: "Foguetes",
  hearts: "Corações",
  flowers: "Flores",
  leaves: "Folhas",
  paws: "Patinhas",
  butterflies: "Borboletas",
  moons: "Lua e estrela",
  dots: "Bolinhas",
  confetti: "Confete",
  triangles: "Triângulos",
  snow: "Flocos de neve",
  pines: "Pinheiros",
  xmas: "Natal",
  waves: "Ondas",
  scales: "Escamas",
  zigzag: "Zigue-zague",
  stripes: "Listras",
  weave: "Trama",
  custom: "Minha estampa",
} as const;
export type PatternKind = keyof typeof PATTERN_LABELS;

/** Número de 0 a 1 que depende só da posição: a estampa sai sempre igual para a mesma peça. */
function noise(i: number, j: number, k: number): number {
  const value = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

type Motif = (i: number, j: number) => Poly[];

const lightMotifs = new WeakMap<Poly[], Poly[]>();

/** O motivo com poucos pontos: repetido centenas de vezes com 8 mm, o detalhe fino só pesa. */
function light(motif: Poly[]): Poly[] {
  let result = lightMotifs.get(motif);
  if (!result) {
    // Reduz já no tamanho de uso, 10 mm, e volta para largura 1.
    result = transform(lighten(transform(motif, 10, 0, 0, 0), 0.05), 0.1, 0, 0, 0);
    lightMotifs.set(motif, result);
  }
  return result;
}

/** Repete um motivo numa malha desencontrada, com giro e posição um pouco variados. */
function scatter(bounds: Bounds, step: number, sizes: number[], turn: number, motif: Motif): Poly[] {
  const out: Poly[] = [];
  const row = step * 0.86;
  for (let j = Math.floor(bounds.minY / row) - 1; j * row <= bounds.maxY + step; j++) {
    for (let i = Math.floor(bounds.minX / step) - 1; i * step <= bounds.maxX + step; i++) {
      const x = (i + (j & 1 ? 0.5 : 0) + (noise(i, j, 1) - 0.5) * 0.24) * step;
      const y = (j + (noise(i, j, 2) - 0.5) * 0.2) * row;
      const size = sizes[Math.floor(noise(i, j, 3) * sizes.length)] * step;
      out.push(...transform(light(motif(i, j)), size, (noise(i, j, 4) - 0.5) * 2 * turn, x, y));
    }
  }
  return out;
}

/** Linhas que atravessam a área toda, uma a cada `gap`, cada uma dada por uma função de x. */
function rows(bounds: Bounds, gap: number, width: number, stepX: number, curve: (x: number, row: number) => number): Poly[] {
  const lines: Point[][] = [];
  for (let j = Math.floor(bounds.minY / gap) - 1; j * gap <= bounds.maxY + gap; j++) {
    const line: Point[] = [];
    for (let i = Math.floor(bounds.minX / stepX) - 1; i * stepX <= bounds.maxX + stepX; i++) line.push([i * stepX, j * gap + curve(i, j)]);
    lines.push(line);
  }
  return strokeLines(lines, width);
}

const FLOWER = () => {
  const petals = Array.from({ length: 5 }, (_, i) => {
    const angle = Math.PI / 2 + (i / 5) * Math.PI * 2;
    return transform(shape("circle"), 42, 0, Math.cos(angle) * 27, Math.sin(angle) * 27);
  }).flat();
  // Em escala de 100, porque as operações entre polígonos têm precisão fixa em milímetros.
  return transform(subtract(union(petals), transform(shape("circle"), 27, 0, 0, 0)), 0.0105, 0, 0, 0);
};
const LEAF = () =>
  transform(subtract(transform(iconOutline("leaf"), 100, 0, 0, 0), strokeLines([[[0, -90], [0, 45]]], 9)), 0.01, 0, 0, 0);
/** Um objeto só, para a versão leve dele ser calculada uma vez. */
const SMALL_STAR = transform(shape("star"), 0.62, 0, 0, 0);
const DOT = transform(shape("circle"), 0.3, 0, 0, 0);
const XMAS = ["pine", "gift", "bell", "candy", "snowflake"];
let flower: Poly[] | null = null;
let leaf: Poly[] | null = null;

function leopard(bounds: Bounds, step: number): Poly[] {
  const lines: Point[][] = [];
  const dots: Poly[] = [];
  const row = step * 0.86;
  for (let j = Math.floor(bounds.minY / row) - 1; j * row <= bounds.maxY + step; j++) {
    for (let i = Math.floor(bounds.minX / step) - 1; i * step <= bounds.maxX + step; i++) {
      const cx = (i + (j & 1 ? 0.5 : 0) + (noise(i, j, 1) - 0.5) * 0.3) * step;
      const cy = (j + (noise(i, j, 2) - 0.5) * 0.3) * row;
      if (noise(i, j, 5) < 0.16) {
        dots.push(...transform(light(shape("circle")), step * 0.26, 0, cx, cy));
        continue;
      }
      const radius = step * (0.25 + noise(i, j, 3) * 0.08);
      const squash = 0.72 + noise(i, j, 6) * 0.3;
      const from = noise(i, j, 4) * Math.PI * 2;
      // Três pedaços de anel irregular com vãos entre eles: é o que lê como mancha de onça.
      for (let part = 0; part < 3; part++) {
        const start = from + (part * Math.PI * 2) / 3;
        const sweep = 1.15 + noise(i, j, 10 + part) * 0.55;
        lines.push(
          Array.from({ length: 5 }, (_, k) => {
            const angle = start + (sweep * k) / 4;
            const r = radius * (0.9 + noise(i + k, j, 20 + part) * 0.22);
            return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r * squash] as Point;
          }),
        );
      }
    }
  }
  return [...strokeLines(lines, step * 0.17), ...dots];
}

/** A estampa cobrindo a caixa dada, sem recorte. `scale` 1 dá motivos de uns 8 mm. */
function cover(kind: PatternKind, bounds: Bounds, scale: number, tile: Poly[]): Poly[] {
  const s = scale;
  const line = Math.max(0.8, 0.9 * Math.sqrt(s));
  switch (kind) {
    case "stars":
      return scatter(bounds, 10 * s, [0.62, 0.42, 0.3], 30, () => shape("star"));
    case "hearts":
      return scatter(bounds, 10.5 * s, [0.6, 0.44, 0.34], 24, () => iconOutline("heart"));
    case "flowers":
      flower ??= FLOWER();
      return scatter(bounds, 12 * s, [0.76, 0.52], 40, () => flower!);
    case "leaves":
      leaf ??= LEAF();
      return scatter(bounds, 11 * s, [0.44, 0.36], 80, () => leaf!);
    case "paws":
      return scatter(bounds, 12 * s, [0.66, 0.5], 35, () => iconOutline("paw"));
    case "butterflies":
      return scatter(bounds, 14 * s, [0.72, 0.5], 30, () => iconOutline("butterfly"));
    case "leopard":
      return leopard(bounds, 10 * s);
    case "clouds": {
      const clouds = scatter(bounds, 21 * s, [0.8, 0.62], 6, () => iconOutline("cloud"));
      return subtract(offset(clouds, line / 2), offset(clouds, -line / 2));
    }
    case "space":
      return scatter(bounds, 15 * s, [0.62, 0.52], 25, (i, j) => {
        const pick = (((i + j * 2) % 3) + 3) % 3;
        return pick === 0 ? iconOutline("rocket") : pick === 1 ? SMALL_STAR : iconOutline("planet");
      });
    case "moons":
      return scatter(bounds, 13 * s, [0.58, 0.46], 18, (i, j) => ((i + j) & 1 ? SMALL_STAR : iconOutline("moon")));
    case "snow":
      return scatter(bounds, 13 * s, [0.8, 0.6, 0.36], 30, (i, j) => (noise(i, j, 7) < 0.3 ? DOT : iconOutline("snowflake")));
    case "pines":
      return scatter(bounds, 12 * s, [0.6, 0.46], 8, (i, j) => (noise(i, j, 7) < 0.22 ? SMALL_STAR : iconOutline("pine")));
    case "xmas":
      return scatter(bounds, 14 * s, [0.72, 0.6], 16, (i, j) => iconOutline(XMAS[(((i + j * 3) % XMAS.length) + XMAS.length) % XMAS.length]));
    case "dots":
      return scatter(bounds, 8.5 * s, [0.5, 0.36], 0, () => shape("circle"));
    case "triangles":
      return scatter(bounds, 9 * s, [0.6, 0.44], 180, () => shape("triangle"));
    case "confetti": {
      const lines: Point[][] = [];
      for (let j = Math.floor(bounds.minY / (6 * s)) - 1; j * 6 * s <= bounds.maxY + 6; j++) {
        for (let i = Math.floor(bounds.minX / (7 * s)) - 1; i * 7 * s <= bounds.maxX + 7; i++) {
          const angle = noise(i, j, 4) * Math.PI;
          const half = s * (0.3 + noise(i, j, 3) * 1.6);
          const x = (i + (j & 1 ? 0.5 : 0) + (noise(i, j, 1) - 0.5) * 0.6) * 7 * s;
          const y = (j + (noise(i, j, 2) - 0.5) * 0.6) * 6 * s;
          lines.push([[x - Math.cos(angle) * half, y - Math.sin(angle) * half], [x + Math.cos(angle) * half, y + Math.sin(angle) * half]]);
        }
      }
      return strokeLines(lines, 1.3 * Math.sqrt(s));
    }
    case "waves":
      return rows(bounds, 5.5 * s, line, 0.8 * s, (i) => Math.sin(i * 0.42) * 1.3 * s);
    case "zigzag":
      return rows(bounds, 6 * s, line * 1.2, 4 * s, (i) => (i & 1 ? 1.7 : -1.7) * s);
    case "stripes": {
      const reach = Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) + 20;
      const lines: Point[][] = [];
      for (let k = -Math.ceil(reach / (5 * s)); k * 5 * s <= reach; k++) lines.push([[k * 5 * s - reach, -reach], [k * 5 * s + reach, reach]]);
      return strokeLines(lines, 1.7 * s);
    }
    case "scales": {
      const lines: Point[][] = [];
      const w = 9 * s;
      for (let j = Math.floor(bounds.minY / (w / 2)) - 2; j * (w / 2) <= bounds.maxY + w; j++) {
        for (let i = Math.floor(bounds.minX / w) - 1; i * w <= bounds.maxX + w; i++) {
          const cx = (i + (j & 1 ? 0.5 : 0)) * w;
          lines.push(Array.from({ length: 13 }, (_, k) => [cx + Math.cos((k / 12) * Math.PI) * (w / 2), j * (w / 2) + Math.sin((k / 12) * Math.PI) * (w / 2)] as Point));
        }
      }
      return strokeLines(lines, line);
    }
    case "weave": {
      // Pares de traços que se alternam na horizontal e na vertical, como palhinha.
      const lines: Point[][] = [];
      const w = 7 * s;
      for (let j = Math.floor(bounds.minY / w) - 1; j * w <= bounds.maxY + w; j++) {
        for (let i = Math.floor(bounds.minX / w) - 1; i * w <= bounds.maxX + w; i++) {
          for (const side of [-0.24, 0, 0.24]) {
            const [x, y] = [i * w, j * w];
            lines.push((i + j) & 1 ? [[x - w * 0.36, y + side * w], [x + w * 0.36, y + side * w]] : [[x + side * w, y - w * 0.36], [x + side * w, y + w * 0.36]]);
          }
        }
      }
      return strokeLines(lines, Math.max(0.8, 0.95 * s));
    }
    case "custom":
      return tile.length ? scatter(bounds, 14 * s, [0.74, 0.58], 15, () => tile) : [];
    default:
      return [];
  }
}

const cache = new Map<string, Poly[]>();

/** Estampas com motivo de várias partes soltas. */
const IN_PARTS: PatternKind[] = ["paws", "space", "xmas", "butterflies", "flowers", "custom"];
/** Estampas de linha contínua: param na beira do desenho, em vez de perder o motivo inteiro. */
const LINEAR: PatternKind[] = ["waves", "scales", "zigzag", "stripes", "weave", "leopard"];

/** Tira os motivos que encostam em `avoid`: meio coração atrás do nome parece defeito. */
function dropTouched(motifs: Poly[], avoid: Poly[], join: number): Poly[] {
  const touches = intersect(motifs, avoid).map((poly) => poly.outer[0]);
  if (!touches.length) return motifs;
  const boxes = motifs.map((motif) => boundsOf([motif])!);
  const gone = boxes.map((box) => touches.some(([x, y]) => x >= box.minX - 0.01 && x <= box.maxX + 0.01 && y >= box.minY - 0.01 && y <= box.maxY + 0.01));
  // A patinha tem cinco partes e a bengala, várias: saindo uma, sai o motivo todo.
  const queue = join > 0 ? gone.flatMap((out, i) => (out ? [i] : [])) : [];
  for (let next = queue.pop(); next !== undefined; next = queue.pop()) {
    const a = boxes[next];
    boxes.forEach((b, i) => {
      if (gone[i] || b.minX > a.maxX + join || b.maxX < a.minX - join || b.minY > a.maxY + join || b.maxY < a.minY - join) return;
      gone[i] = true;
      queue.push(i);
    });
  }
  return motifs.filter((_, i) => !gone[i]);
}

/**
 * A estampa recortada na região e fora de `avoid`. Migalhas que sobram no recorte ficam de fora:
 * não imprimem.
 */
export function patternIn(region: Poly[], bounds: Bounds, kind: PatternKind, scale: number, tileJson = "", avoid: Poly[] = []): Poly[] {
  if (kind === "none" || region.length === 0) return [];
  const key = [kind, scale, tileJson, ...[bounds.minX, bounds.minY, bounds.maxX, bounds.maxY].map(Math.round)].join("|");
  let whole = cache.get(key);
  if (!whole) {
    let tile: Poly[] = [];
    try {
      tile = tileJson ? (JSON.parse(tileJson) as Poly[]) : [];
    } catch {
      // Estampa própria ilegível conta como nenhuma.
    }
    whole = lighten(union(cover(kind, bounds, scale, tile)), 0.04);
    if (cache.size > 60) cache.clear();
    cache.set(key, whole);
  }
  const free = !avoid.length ? whole : LINEAR.includes(kind) ? subtract(whole, avoid) : dropTouched(whole, avoid, IN_PARTS.includes(kind) ? 0.3 * scale : 0);
  return intersect(free, region).filter((poly) => area([poly]) > 0.5);
}

/** Amostra para o seletor: um pedaço de 34 × 24 mm. */
export const patternSample = (kind: PatternKind, tileJson = ""): Poly[] =>
  patternIn([rect(-17, -12, 17, 12)], { minX: -17, minY: -12, maxX: 17, maxY: 12 }, kind, 1, tileJson);
