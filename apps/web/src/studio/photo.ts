/**
 * A foto da litofania: uma imagem em tons de cinza guardada nos próprios ajustes da peça, para o
 * projeto salvo no navegador abrir igual. Quem não enviou foto vê uma paisagem desenhada aqui.
 */
import { chance, clamp, mix, noise, smooth } from "./field";
import type { Params } from "./model-kit";

export interface Gray {
  width: number;
  height: number;
  /** De 0 (preto) a 255, linha a linha, de cima para baixo. */
  data: Uint8Array;
}

/** Lado maior da foto guardada, em pontos: a trama da impressora não mostra mais que isto. */
const SIDE = 480;

// ---- Guardar e ler ----

const DIGITS = 0x8000;
export function packPhoto({ width, height, data }: Gray): string {
  let raw = "";
  for (let i = 0; i < data.length; i += DIGITS) raw += String.fromCharCode(...data.subarray(i, i + DIGITS));
  return `${width}|${height}|${btoa(raw)}`;
}

interface Ready extends Gray {
  /** A mesma foto borrada: a diferença entre as duas é o que a nitidez reforça. */
  soft: Float32Array;
  /** Os tons que viram preto e branco. */
  low: number;
  high: number;
}

/** Média numa janela de `reach` pontos para cada lado, na horizontal e na vertical. */
function blur({ width, height, data }: Gray, reach: number): Float32Array {
  let grid = Float32Array.from(data);
  for (const [step, other, count, lines] of [[1, width, width, height], [width, 1, height, width]]) {
    const next = new Float32Array(grid.length);
    for (let line = 0; line < lines; line++) {
      for (let i = 0; i < count; i++) {
        let sum = 0;
        for (let k = -reach; k <= reach; k++) sum += grid[line * other + clamp(i + k, 0, count - 1) * step];
        next[line * other + i * step] = sum / (reach * 2 + 1);
      }
    }
    grid = next;
  }
  return grid;
}

function prepare(gray: Gray): Ready {
  const counts = new Uint32Array(256);
  for (const value of gray.data) counts[value]++;
  const level = (share: number) => {
    let left = share * gray.data.length;
    let value = 0;
    while (value < 255 && (left -= counts[value]) > 0) value++;
    return value;
  };
  const [low, high] = [level(0.01), level(0.99)];
  return { ...gray, soft: blur(gray, 3), low, high: Math.max(high, low + 24) };
}

const cache = new Map<string, Ready>();
function read(text: string): Ready {
  let ready = cache.get(text);
  if (!ready) {
    const [width, height, body] = text.split("|");
    ready = prepare(body ? { width: Number(width), height: Number(height), data: Uint8Array.from(atob(body), (char) => char.charCodeAt(0)) } : landscape());
    if (cache.size > 2) cache.delete(cache.keys().next().value!);
    cache.set(text, ready);
  }
  return ready;
}
export const photoOf = (params: Params): Gray => read(String(params.photo ?? ""));

/** Lê o arquivo enviado e o reduz a tons de cinza. */
export async function importPhoto(file: File): Promise<Gray> {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => {
    throw new Error("Não consegui abrir essa foto. Use JPG, PNG ou WebP.");
  });
  const scale = Math.min(1, SIDE / Math.max(image.width, image.height));
  const [width, height] = [Math.max(8, Math.round(image.width * scale)), Math.max(8, Math.round(image.height * scale))];
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [width, height];
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  // Parte transparente vira branco: é por onde a luz passa.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, width, height);
  image.close();
  const pixels = context.getImageData(0, 0, width, height).data;
  return { width, height, data: Uint8Array.from({ length: width * height }, (_, i) => pixels[i * 4] * 0.299 + pixels[i * 4 + 1] * 0.587 + pixels[i * 4 + 2] * 0.114) };
}

export const turnPhoto = ({ width, height, data }: Gray): Gray => ({
  width: height,
  height: width,
  data: data.map((_, i) => data[(height - 1 - (i % height)) * width + Math.floor(i / height)]),
});
export const flipPhoto = ({ width, height, data }: Gray): Gray => ({ width, height, data: data.map((_, i) => data[Math.floor(i / width) * width + width - 1 - (i % width)]) });

// ---- Enquadrar ----

export interface Crop {
  /** Canto de cima à esquerda e lados do pedaço usado, em pontos da foto. */
  left: number;
  top: number;
  width: number;
  height: number;
}

/** O pedaço da foto que enche um quadro de proporção `aspect` (largura sobre altura). */
export function cropOf(gray: Gray, params: Params, aspect: number): Crop {
  const zoom = Math.max(1, Number(params.photoZoom ?? 1));
  const width = Math.min(gray.width, gray.height * aspect) / zoom;
  const height = width / aspect;
  return {
    width,
    height,
    left: clamp(Number(params.photoX ?? 0.5) * gray.width - width / 2, 0, gray.width - width),
    top: clamp(Number(params.photoY ?? 0.5) * gray.height - height / 2, 0, gray.height - height),
  };
}

/** A claridade da foto já ajustada, de 0 a 1. `u` vai da esquerda para a direita e `v`, de baixo para cima. */
export function toneOf(params: Params, aspect: number): (u: number, v: number) => number {
  const photo = read(String(params.photo ?? ""));
  const { width, height, data, soft, low, high } = photo;
  const crop = cropOf(photo, params, aspect);
  const [light, contrast, sharp] = [Number(params.bright ?? 0) / 100, 1 + Number(params.contrast ?? 0) / 100, Number(params.sharp ?? 40) / 50];
  const negative = params.negative === true;
  return (u, v) => {
    const x = clamp(crop.left + u * crop.width - 0.5, 0, width - 1.001);
    const y = clamp(crop.top + (1 - v) * crop.height - 0.5, 0, height - 1.001);
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [s, t] = [x - i, y - j];
    const at = j * width + i;
    const [right, down] = [Math.min(1, width - 1 - i), Math.min(1, height - 1 - j) * width];
    const pick = (grid: ArrayLike<number>) => mix(mix(grid[at], grid[at + right], s), mix(grid[at + down], grid[at + down + right], s), t);
    const plain = pick(data);
    const level = (plain + sharp * (plain - pick(soft)) - low) / (high - low);
    const tone = clamp((level - 0.5) * contrast + 0.5 + light);
    return negative ? 1 - tone : tone;
  };
}

// ---- Paisagem de abertura ----

/** Serra ao luar, com pinheiros e lago. Desenho do estúdio, para a peça não abrir vazia. */
function landscape(): Gray {
  const side = 420;
  const data = new Uint8Array(side * side);
  /** Contorno de serra: soma de ondas de passo cada vez menor. */
  const ridge = (x: number, seed: number, base: number, high: number) => {
    let y = 0;
    for (let k = 0, step = 2.2, size = 1; k < 6; k++, step *= 2.05, size *= 0.5) {
      const p = x * step + seed * 7.3;
      const i = Math.floor(p);
      y += size * mix(chance(i, seed + k), chance(i + 1, seed + k), p - i);
    }
    return base + (y / 1.97 - 0.5) * high;
  };
  const trees = Array.from({ length: 46 }, (_, i) => ({ x: i / 45 + (chance(i, 71) - 0.5) * 0.03, tall: (0.09 + 0.12 * chance(i, 72)) * (0.62 + 1.25 * Math.abs(i / 45 - 0.52)) }));
  const shore = (x: number) => 0.235 + 0.02 * Math.sin(x * 5 + 0.6) + 0.006 * Math.sin(x * 31);
  const [moonX, moonY, moonR] = [0.63, 0.735, 0.098];
  const above = (x: number, y: number): number => {
    const far = Math.hypot(x - moonX, y - moonY);
    let tone = 0.2 + 0.26 * smooth(1, 0.35, y) + 0.4 * Math.exp(-((far / 0.23) ** 2));
    // Nuvens finas, deitadas.
    const veil = noise(x * 3.2, y * 15, 7) + 0.5 * noise(x * 7, y * 34, 8);
    tone += 0.13 * smooth(0, 0.7, veil) * smooth(0.45, 0.65, y);
    if (far < moonR) {
      const spots = noise(x * 21 + 4, y * 21, 1) + 0.5 * noise(x * 48, y * 48, 2);
      tone = 1 - 0.17 * smooth(-0.05, 0.5, spots) - 0.12 * (far / moonR) ** 3;
    }
    for (const [seed, base, high, own, slope] of [[4, 0.6, 0.4, 0.6, 0.16], [2, 0.47, 0.3, 0.44, 0.15], [3, 0.375, 0.17, 0.3, 0.1]]) {
      const top = ridge(x, seed, base, high);
      if (y >= top) continue;
      // Vincos que descem dos cumes: um lado pega a lua, o outro fica na sombra. O pé some na névoa.
      const down = top - y;
      const crease = noise((x + down * 0.5) * 15, down * 5, seed) + 0.6 * noise((x - down * 0.7) * 31, down * 9, seed + 5);
      tone = own + slope * clamp(crease * 1.6, -1, 1) * smooth(0.16, 0.03, down) + 0.2 * smooth(0.03, 0.2, down);
    }
    for (const { x: at, tall } of trees) {
      const foot = shore(at) - 0.012;
      const up = (y - foot) / tall;
      if (up < 0 || up > 1) continue;
      const tier = up * 8;
      const half = tall * 0.24 * (1 - up) * (0.62 + 0.5 * (1 - (tier - Math.floor(tier)))) + 0.0016;
      if (Math.abs(x - at) < half) tone = Math.min(tone, 0.05 + 0.07 * smooth(half, 0, Math.abs(x - at - half * 0.4)));
    }
    return tone;
  };
  for (let j = 0; j < side; j++) {
    for (let i = 0; i < side; i++) {
      const [x, y] = [(i + 0.5) / side, 1 - (j + 0.5) / side];
      const edge = shore(x);
      let tone: number;
      if (y >= edge) tone = above(x, y);
      else {
        // Água: o mesmo céu de cabeça para baixo, com ondas que alongam o reflexo da lua.
        const depth = edge - y;
        const ripple = noise(x * 9, y * 130, 3) * (0.006 + depth * 0.09);
        tone = 0.86 * above(clamp(x + ripple), clamp(edge + depth * 2.35 + Math.abs(ripple) * 0.6, 0, 1)) + 0.03;
        tone += 0.34 * Math.exp(-(((x - moonX) / (0.05 + depth * 0.16)) ** 2)) * smooth(-0.1, 0.4, noise(x * 11, y * 105, 11));
        if (depth < 0.006) tone = 0.09;
      }
      data[j * side + i] = clamp(tone) * 255;
    }
  }
  return { width: side, height: side, data };
}
