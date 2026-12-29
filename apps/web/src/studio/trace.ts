/**
 * Transforma foto ou desenho (PNG, JPG) em áreas de cor chapada: separa a imagem em poucas cores
 * e contorna cada uma. Funciona bem com logo, personagem e desenho de cor sólida; foto e degradê
 * saem manchados, e a tela de importação avisa.
 */
import { boundsOf, normalize, offset, rect, signedArea, subtract, type Poly, type Ring } from "./geometry";

/** Lado máximo da imagem de trabalho. Mais que isso não melhora a peça e só pesa na conta. */
const MAX_SIDE = 260;
/** Distância entre duas cores (em RGB) abaixo da qual elas contam como a mesma. */
const SAME_COLOR = 26;
/** Tolerância para o fundo: o que estiver ligado à borda e for parecido com ela sai. */
const BACKGROUND_TOLERANCE = 46;

type Rgb = [number, number, number];

export interface TraceSource {
  /** A imagem já reduzida ao tamanho de trabalho. */
  dataUrl: string;
  width: number;
  height: number;
  pixels: Uint8ClampedArray;
}

/** A imagem já separada em cores: para cada ponto, a qual cor ele pertence (-1 = fundo). */
export interface Analysis {
  width: number;
  height: number;
  labels: Int16Array;
  palette: Rgb[];
  /** Quantos pontos tem cada cor. */
  counts: number[];
  /** A imagem tem muitos tons que não cabem em poucas cores: provavelmente foto ou degradê. */
  photoLike: boolean;
}

export interface TracedLayer {
  /** Contornos da cor, com a imagem inteira medindo 1 de largura e centrada em (0, 0). */
  polys: Poly[];
  /** Parte da imagem que esta cor ocupa, de 0 a 1. */
  share: number;
}

export const toHex = ([r, g, b]: Rgb) =>
  `#${[r, g, b].map((value) => Math.round(value).toString(16).padStart(2, "0")).join("")}`.toUpperCase();

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Não consegui abrir essa imagem."));
    image.src = src;
  });
}

/** Lê o arquivo e reduz para o tamanho de trabalho. */
export async function prepareImage(file: File): Promise<TraceSource> {
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return {
      dataUrl: canvas.toDataURL("image/png"),
      width: canvas.width,
      height: canvas.height,
      pixels: context.getImageData(0, 0, canvas.width, canvas.height).data,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

const distance = (a: Rgb, r: number, g: number, b: number) => Math.hypot(a[0] - r, a[1] - g, a[2] - b);

/**
 * Marca o fundo: tudo que é transparente e, se pedido, a área ligada à borda da imagem que tem
 * a cor da borda. O branco dos olhos de um personagem não está ligado à borda, então fica.
 */
function findBackground({ width, height, pixels }: TraceSource, removeBackground: boolean): Uint8Array {
  const background = new Uint8Array(width * height);
  let transparent = 0;
  for (let i = 0; i < background.length; i++) {
    if (pixels[i * 4 + 3] < 128) {
      background[i] = 1;
      transparent++;
    }
  }
  // Imagem que já vem recortada não precisa de adivinhação.
  if (!removeBackground || transparent > background.length / 50) return background;

  // A cor da borda é a que mais aparece na moldura de um ponto de largura.
  const votes = new Map<number, { count: number; sum: Rgb }>();
  const border: number[] = [];
  for (let x = 0; x < width; x++) border.push(x, (height - 1) * width + x);
  for (let y = 0; y < height; y++) border.push(y * width, y * width + width - 1);
  for (const i of border) {
    const r = pixels[i * 4];
    const g = pixels[i * 4 + 1];
    const b = pixels[i * 4 + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const vote = votes.get(key) ?? { count: 0, sum: [0, 0, 0] as Rgb };
    vote.count++;
    vote.sum[0] += r;
    vote.sum[1] += g;
    vote.sum[2] += b;
    votes.set(key, vote);
  }
  const winner = [...votes.values()].sort((a, b) => b.count - a.count)[0];
  const reference: Rgb = [winner.sum[0] / winner.count, winner.sum[1] / winner.count, winner.sum[2] / winner.count];
  const similar = (i: number) =>
    distance(reference, pixels[i * 4], pixels[i * 4 + 1], pixels[i * 4 + 2]) < BACKGROUND_TOLERANCE;

  // Inundação a partir da borda.
  const stack = border.filter((i) => !background[i] && similar(i));
  for (const i of stack) background[i] = 1;
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % width;
    for (const next of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
      if (next >= 0 && next < background.length && !background[next] && similar(next)) {
        background[next] = 1;
        stack.push(next);
      }
    }
  }
  return background;
}

/**
 * Separa a imagem em até `count` cores. Cores que saem quase iguais são fundidas, então o
 * resultado pode ter menos cores do que o pedido.
 */
export function analyze(source: TraceSource, count: number, removeBackground: boolean): Analysis {
  const { width, height, pixels } = source;
  const background = findBackground(source, removeBackground);
  const foreground: number[] = [];
  for (let i = 0; i < background.length; i++) if (!background[i]) foreground.push(i);
  if (foreground.length === 0) {
    throw new Error("Não sobrou nada da imagem depois de tirar o fundo. Desligue “Remover fundo”.");
  }

  // Amostra para achar as cores; a atribuição final passa por todos os pontos.
  const step = Math.max(1, Math.floor(foreground.length / 12000));
  const sample: number[] = [];
  for (let i = 0; i < foreground.length; i += step) sample.push(foreground[i]);
  const rgb = (i: number): Rgb => [pixels[i * 4], pixels[i * 4 + 1], pixels[i * 4 + 2]];

  // Começa pela cor média e vai acrescentando a cor mais distante das já escolhidas: espalha
  // bem os centros e dá sempre o mesmo resultado para a mesma imagem.
  const mean: Rgb = [0, 0, 0];
  for (const i of sample) {
    mean[0] += pixels[i * 4];
    mean[1] += pixels[i * 4 + 1];
    mean[2] += pixels[i * 4 + 2];
  }
  let centers: Rgb[] = [[mean[0] / sample.length, mean[1] / sample.length, mean[2] / sample.length]];
  const nearest = new Float32Array(sample.length).fill(Infinity);
  while (centers.length < count) {
    const last = centers[centers.length - 1];
    let farthest = 0;
    for (let s = 0; s < sample.length; s++) {
      const i = sample[s];
      nearest[s] = Math.min(nearest[s], distance(last, pixels[i * 4], pixels[i * 4 + 1], pixels[i * 4 + 2]));
      if (nearest[s] > nearest[farthest]) farthest = s;
    }
    if (nearest[farthest] < SAME_COLOR / 2) break;
    centers.push(rgb(sample[farthest]));
  }

  const closest = (i: number): number => {
    let best = 0;
    let bestDistance = Infinity;
    for (let c = 0; c < centers.length; c++) {
      const d = distance(centers[c], pixels[i * 4], pixels[i * 4 + 1], pixels[i * 4 + 2]);
      if (d < bestDistance) {
        bestDistance = d;
        best = c;
      }
    }
    return best;
  };

  for (let round = 0; round < 10; round++) {
    const sums = centers.map(() => [0, 0, 0, 0]);
    for (const i of sample) {
      const sum = sums[closest(i)];
      sum[0] += pixels[i * 4];
      sum[1] += pixels[i * 4 + 1];
      sum[2] += pixels[i * 4 + 2];
      sum[3]++;
    }
    centers = sums.filter((sum) => sum[3] > 0).map((sum) => [sum[0] / sum[3], sum[1] / sum[3], sum[2] / sum[3]]);
  }

  // Centros que acabaram quase na mesma cor viram um só.
  const merged: Rgb[] = [];
  for (const center of centers) {
    if (!merged.some((kept) => distance(kept, center[0], center[1], center[2]) < SAME_COLOR)) merged.push(center);
  }
  centers = merged;

  const labels = new Int16Array(width * height).fill(-1);
  for (const i of foreground) labels[i] = closest(i);

  // Entre duas cores chapadas sempre há uma fileira de pontos de cor misturada, que a separação
  // enxerga como uma cor a mais e que sairia como um contorno fino em volta de tudo. Uma cor
  // assim é reconhecida por dois sinais juntos: quase todos os pontos dela encostam em outra
  // cor, e o tom dela fica no meio do caminho entre dois tons vizinhos. Um detalhe pequeno de
  // verdade (um pingente branco) é cheio por dentro e não cai no primeiro.
  if (centers.length > 2) {
    const size = centers.map(() => 0);
    const onEdge = centers.map(() => 0);
    for (const i of foreground) {
      const label = labels[i];
      const x = i % width;
      size[label]++;
      const touches = [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width].some(
        (next) => next >= 0 && next < labels.length && labels[next] >= 0 && labels[next] !== label,
      );
      if (touches) onEdge[label]++;
    }
    const between = (c: number): boolean => {
      const p = centers[c];
      for (let a = 0; a < centers.length; a++) {
        for (let b = a + 1; b < centers.length; b++) {
          if (a === c || b === c) continue;
          const [ax, ay, az] = centers[a];
          const [bx, by, bz] = centers[b];
          const length2 = (bx - ax) ** 2 + (by - ay) ** 2 + (bz - az) ** 2 || 1;
          const t = ((p[0] - ax) * (bx - ax) + (p[1] - ay) * (by - ay) + (p[2] - az) * (bz - az)) / length2;
          if (t > 0.1 && t < 0.9 && distance(p, ax + t * (bx - ax), ay + t * (by - ay), az + t * (bz - az)) < 24) {
            return true;
          }
        }
      }
      return false;
    };
    const blended = centers.map((_, c) => size[c] > 0 && onEdge[c] / size[c] > 0.7 && between(c));
    if (blended.some(Boolean) && blended.some((flag) => !flag)) {
      centers = centers.filter((_, c) => !blended[c]);
      for (const i of foreground) labels[i] = closest(i);
    }
  }

  const counts = centers.map(() => 0);
  let error = 0;
  for (const i of foreground) {
    const label = labels[i];
    counts[label]++;
    error += distance(centers[label], pixels[i * 4], pixels[i * 4 + 1], pixels[i * 4 + 2]);
  }

  // Da cor mais presente para a menos presente.
  const order = centers.map((_, index) => index).sort((a, b) => counts[b] - counts[a]);
  const rank = new Int16Array(centers.length);
  order.forEach((old, position) => (rank[old] = position));
  for (const i of foreground) labels[i] = rank[labels[i]];

  return {
    width,
    height,
    labels,
    palette: order.map((old) => centers[old]),
    counts: order.map((old) => counts[old]),
    // Sobra muito erro mesmo com as cores pedidas: a imagem tem tons demais.
    photoLike: count > 1 && error / foreground.length > 17,
  };
}

/** Tira os degraus de pixel: descarta pontos que quase não mudam o contorno. */
function simplify(ring: Ring, tolerance: number): Ring {
  if (ring.length < 8) return ring;
  const keep = new Uint8Array(ring.length);
  // Começa pelos dois pontos mais afastados no eixo x, que com certeza são do contorno.
  let a = 0;
  let b = 0;
  ring.forEach(([x], index) => {
    if (x < ring[a][0]) a = index;
    if (x > ring[b][0]) b = index;
  });
  keep[a] = keep[b] = 1;
  // Pilha em vez de recursão: contorno comprido estouraria a pilha de chamadas.
  const pending: [number, number][] = [
    [a, b],
    [b, a],
  ];
  while (pending.length) {
    const [from, to] = pending.pop()!;
    const [x1, y1] = ring[from];
    const [x2, y2] = ring[to];
    const length = Math.hypot(x2 - x1, y2 - y1) || 1;
    let worst = -1;
    let worstDistance = tolerance;
    for (let i = (from + 1) % ring.length; i !== to; i = (i + 1) % ring.length) {
      const d = Math.abs((x2 - x1) * (y1 - ring[i][1]) - (x1 - ring[i][0]) * (y2 - y1)) / length;
      if (d > worstDistance) {
        worstDistance = d;
        worst = i;
      }
    }
    if (worst >= 0) {
      keep[worst] = 1;
      pending.push([from, worst], [worst, to]);
    }
  }
  return ring.filter((_, index) => keep[index]);
}

/** Corta os cantos uma vez (Chaikin): arredonda o que sobrou de serrilhado. */
function chaikin(ring: Ring): Ring {
  const out: Ring = [];
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    out.push([x1 * 0.75 + x2 * 0.25, y1 * 0.75 + y2 * 0.25], [x1 * 0.25 + x2 * 0.75, y1 * 0.25 + y2 * 0.75]);
  }
  return out;
}

/** Contorno dos pontos marcados na máscara, em coordenadas de ponto com y para cima. */
function outline(mask: Uint8Array, width: number, height: number, smooth: number): Poly[] {
  const runs: Poly[] = [];
  for (let y = 0; y < height; y++) {
    let start = -1;
    for (let x = 0; x <= width; x++) {
      const filled = x < width && mask[y * width + x] === 1;
      if (filled && start < 0) start = x;
      if (!filled && start >= 0) {
        runs.push(rect(start, height - y - 1, x, height - y));
        start = -1;
      }
    }
  }
  const tolerance = 0.45 + smooth * 0.55;
  const rounds = smooth >= 1.6 ? 2 : smooth >= 0.6 ? 1 : 0;
  const tidy = (ring: Ring) => {
    let out = simplify(ring, tolerance);
    for (let i = 0; i < rounds; i++) out = chaikin(out);
    return out;
  };
  // Pontos em diagonal se tocam só pela ponta, o que deixa a malha com defeito. Engordar um
  // terço de ponto funde esses toques e já tira parte do serrilhado.
  return offset(runs, 0.3)
    // Ilhas de poucos pontos são sujeira da imagem, não desenho.
    .filter((poly) => signedArea(poly.outer) > 5)
    .map((poly) => normalize(tidy(poly.outer), poly.holes.filter((hole) => Math.abs(signedArea(hole)) > 5).map(tidy)))
    .filter((poly) => poly.outer.length >= 3);
}

/** Troca cada ponto pela cor que mais aparece em volta dele: some o chuvisco de pontos isolados. */
function majority(labels: Int16Array, width: number, height: number, groups: number): Int16Array {
  const out = new Int16Array(labels.length);
  const votes = new Int32Array(groups + 1);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      votes.fill(0);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          const label = nx < 0 || ny < 0 || nx >= width || ny >= height ? -1 : labels[ny * width + nx];
          votes[label + 1]++;
        }
      }
      let best = labels[y * width + x] + 1;
      for (let v = 0; v <= groups; v++) if (votes[v] > votes[best]) best = v;
      out[y * width + x] = best - 1;
    }
  }
  return out;
}

/**
 * Contorna as cores da imagem. `groups` diz quais cores da análise formam cada camada de saída
 * (cores juntadas pelo usuário ficam no mesmo grupo; cor excluída não aparece em nenhum).
 * `smooth` vai de 0 (fiel aos pontos) a 2 (bem arredondado).
 *
 * As camadas são contornadas empilhadas, da maior para a menor, e só depois recortadas uma da
 * outra. Contornar cada cor em separado deixaria frestas entre vizinhas, porque cada contorno
 * seria suavizado para um lado.
 */
export function vectorize(
  analysis: Analysis,
  groups: number[][],
  smooth: number,
): { layers: TracedLayer[]; silhouette: Poly[] } {
  const { width, height } = analysis;
  const groupOf = new Int16Array(analysis.palette.length).fill(-1);
  groups.forEach((members, index) => members.forEach((cluster) => (groupOf[cluster] = index)));

  let labels: Int16Array = new Int16Array(analysis.labels.length);
  for (let i = 0; i < labels.length; i++) labels[i] = analysis.labels[i] < 0 ? -1 : groupOf[analysis.labels[i]];
  for (let pass = 0; pass < Math.round(smooth); pass++) labels = majority(labels, width, height, groups.length);

  const counts = groups.map(() => 0);
  let total = 0;
  for (const label of labels) {
    if (label >= 0) {
      counts[label]++;
      total++;
    }
  }
  if (total === 0) throw new Error("Todas as cores foram excluídas. Deixe pelo menos uma.");

  // Da maior para a menor: a maior fica por baixo de todas.
  const order = groups.map((_, index) => index).sort((a, b) => counts[b] - counts[a]);
  const position = new Int16Array(groups.length);
  order.forEach((group, index) => (position[group] = index));

  const stacked: Poly[][] = [];
  const mask = new Uint8Array(labels.length);
  for (let level = 0; level < order.length; level++) {
    for (let i = 0; i < labels.length; i++) mask[i] = labels[i] >= 0 && position[labels[i]] >= level ? 1 : 0;
    stacked.push(outline(mask, width, height, smooth));
  }

  const bounds = boundsOf(stacked[0]);
  if (!bounds) throw new Error("Não sobrou nenhuma área aproveitável nessa imagem.");
  const scale = 1 / (bounds.maxX - bounds.minX || 1);
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;
  const fit = (polys: Poly[]): Poly[] =>
    polys.map((poly) => ({
      outer: poly.outer.map(([x, y]) => [(x - cx) * scale, (y - cy) * scale] as [number, number]),
      holes: poly.holes.map((hole) => hole.map(([x, y]) => [(x - cx) * scale, (y - cy) * scale] as [number, number])),
    }));

  const layers = groups.map((_, group) => {
    const level = position[group];
    // O recorte é feito ainda em coordenadas de ponto, antes de reduzir para largura 1: as
    // operações entre polígonos têm precisão fixa de milésimo e comeriam os detalhes.
    const own = level + 1 < stacked.length ? subtract(stacked[level], stacked[level + 1]) : stacked[level];
    return { polys: fit(own), share: counts[group] / total };
  });
  return { layers, silhouette: fit(stacked[0]) };
}
