/** De onde saem as partículas do palco: a marca, as formas da casa, a foto da pessoa e a peça pronta. */
import { Box3, Mesh, Sphere, Vector3, type BufferAttribute, type Group } from "three";
import { SYMBOL_BOX, SYMBOL_MARKUP } from "../../lib/brand-mark";
import type { Form } from "./forms";

/** Um ponto por partícula. As que não são peça cabem numa caixa com 2 de altura e centro em zero. */
export interface Cloud {
  points: Float32Array;
  /** Cor de cada ponto, de 0 a 1. Sem ela, a cor é a das partículas. */
  colors: Float32Array | null;
  /** Metade da largura e da altura, para a câmera enquadrar. */
  half: [number, number];
  /** Só na peça pronta: o raio pelo qual o palco 3D a enquadra, para uma cair em cima da outra. */
  sphere?: number;
}

/** Sorteia `count` posições de uma lista, cada uma com o seu peso. */
function* draws(weights: Float32Array, count: number): Generator<number> {
  const sums = new Float64Array(weights.length);
  let total = 0;
  for (let i = 0; i < weights.length; i++) sums[i] = total += weights[i];
  for (let n = 0; n < count; n++) {
    const at = Math.random() * total;
    let [low, high] = [0, sums.length - 1];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (sums[middle] > at) high = middle;
      else low = middle + 1;
    }
    yield low;
  }
}

/** Largura e altura de uma figura que cabe em 2 de altura e, se for larga, em 2,5 de largura. */
const fit = (wide: number, tall: number) => {
  const scale = Math.min(2 / tall, 2.5 / wide);
  return { scale, half: [(wide * scale) / 2, (tall * scale) / 2] as [number, number] };
};

function pixelsOf(image: CanvasImageSource, width: number, height: number): ImageData {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(image, 0, 0, width, height);
  return context.getImageData(0, 0, width, height);
}
async function load(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

export async function brandCloud(count: number): Promise<Cloud> {
  const [, , wide, tall] = SYMBOL_BOX.split(" ").map(Number);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${SYMBOL_BOX}" width="${wide}" height="${tall}">${SYMBOL_MARKUP.replace(/@/g, "n")}</svg>`;
  const { data } = pixelsOf(await load(`data:image/svg+xml,${encodeURIComponent(svg)}`), wide, tall);
  const weights = new Float32Array(wide * tall);
  for (let i = 0; i < weights.length; i++) weights[i] = data[i * 4 + 3] > 127 ? 1 : 0;
  const { scale, half } = fit(wide, tall);
  const [points, colors] = [new Float32Array(count * 3), new Float32Array(count * 3)];
  let n = 0;
  for (const at of draws(weights, count)) {
    const [x, y] = [(at % wide) + Math.random(), Math.floor(at / wide) + Math.random()];
    points.set([(x - wide / 2) * scale, (tall / 2 - y) * scale, (Math.random() - 0.5) * 0.2], n * 3);
    colors.set([data[at * 4] / 255, data[at * 4 + 1] / 255, data[at * 4 + 2] / 255], n * 3);
    n++;
  }
  return { points, colors, half };
}

export function formCloud({ radius, open }: Form, count: number): Cloud {
  const points = new Float32Array(count * 3);
  let widest = 0;
  for (let t = 0; t <= 1; t += 0.02) for (let angle = 0; angle < 6.28; angle += 0.1) widest = Math.max(widest, radius(t, angle));
  for (let n = 0; n < count; ) {
    const [t, angle] = [Math.random(), Math.random() * Math.PI * 2];
    const r = radius(t, angle);
    // Onde é mais larga há mais superfície, e por isso mais pontos.
    if (Math.random() * widest > r) continue;
    const share = open && Math.random() < 0.2 ? 0.88 : 1;
    points.set([Math.cos(angle) * r * share * 2, t * 2 - 1, Math.sin(angle) * r * share * 2], n++ * 3);
  }
  return { points, colors: null, half: [widest * 2, 1] };
}

/** Pó no chão: a geração que não deu certo. */
export function dustCloud(count: number): Cloud {
  const points = new Float32Array(count * 3);
  for (let n = 0; n < count; n++) {
    const [angle, r] = [Math.random() * Math.PI * 2, 1.15 * Math.sqrt(Math.random()) * (0.55 + 0.45 * Math.random())];
    points.set([Math.cos(angle) * r, -0.82 + 0.2 * Math.random() ** 3 * (1.2 - r), Math.sin(angle) * r * 0.8], n * 3);
  }
  return { points, colors: null, half: [1.1, 1] };
}

// ---- A foto ----

/** Lado maior em que a foto é lida. Os pontos são milhares: mais do que isto não aparece. */
const LOOK = 240;
/** Diferença de cor, até 441, que ainda é o mesmo fundo. Baixa: tênis branco em fundo branco é objeto. */
const SAME = 9;
const STEPS = [-1, 1, 0, 0];
const STEPS_Y = [0, 0, -1, 1];

/** Visita os vizinhos a partir de `start`, enquanto `enter` deixar. */
function flood(width: number, height: number, start: number[], enter: (to: number, from: number) => boolean) {
  const line = start.slice();
  for (let head = 0; head < line.length; head++) {
    const from = line[head];
    const [x, y] = [from % width, Math.floor(from / width)];
    for (let side = 0; side < 4; side++) {
      const [nx, ny] = [x + STEPS[side], y + STEPS_Y[side]];
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const to = ny * width + nx;
      if (enter(to, from)) line.push(to);
    }
  }
  return line;
}

/** O que é objeto e o que é fundo. `null` quando não dá para separar: fundo cheio de coisa. */
function cutOut({ data, width, height }: ImageData): Uint8Array | null {
  const total = width * height;
  const mask = new Uint8Array(total);
  let clear = 0;
  for (let i = 0; i < total; i++) if (data[i * 4 + 3] < 128) clear++;
  if (clear > total * 0.03) for (let i = 0; i < total; i++) mask[i] = data[i * 4 + 3] >= 128 ? 1 : 0;
  else {
    const gap = (a: number, r: number, g: number, b: number) => Math.hypot(data[a * 4] - r, data[a * 4 + 1] - g, data[a * 4 + 2] - b);
    const edge: number[] = [];
    for (let x = 0; x < width; x++) edge.push(x, (height - 1) * width + x);
    for (let y = 0; y < height; y++) edge.push(y * width, y * width + width - 1);
    // O fundo é a cor do meio da borda: o objeto que encosta nela não muda a conta.
    const [r, g, b] = [0, 1, 2].map((channel) => edge.map((i) => data[i * 4 + channel]).sort((one, other) => one - other)[edge.length >> 1]);
    mask.fill(1);
    const start = edge.filter((i) => mask[i] && gap(i, r, g, b) < SAME && !(mask[i] = 0));
    if (start.length < edge.length * 0.35) return null;
    flood(width, height, start, (to, from) => {
      if (!mask[to]) return false;
      const away = gap(to, r, g, b);
      // Sombra e degradê mudam aos poucos; o contorno do objeto muda de uma vez.
      if (away > SAME && (away > 105 || gap(to, data[from * 4], data[from * 4 + 1], data[from * 4 + 2]) > 3)) return false;
      mask[to] = 0;
      return true;
    });
  }
  // Ficam o pedaço maior e os que não são cisco perto dele.
  const seen = new Uint8Array(total);
  const parts: number[][] = [];
  for (let i = 0; i < total; i++) {
    if (!mask[i] || seen[i]) continue;
    seen[i] = 1;
    parts.push(flood(width, height, [i], (to) => !!mask[to] && !seen[to] && !!(seen[to] = 1)));
  }
  const largest = Math.max(0, ...parts.map((part) => part.length));
  let kept = 0;
  for (const part of parts) {
    if (part.length < largest * 0.05) for (const i of part) mask[i] = 0;
    else kept += part.length;
  }
  return kept > total * 0.03 && kept < total * 0.94 ? mask : null;
}

/** Distância de cada ponto de dentro até o contorno, em pontos. */
function depths(mask: Uint8Array, width: number, height: number): Float32Array {
  const far = new Float32Array(mask.length);
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= width || y >= height ? 0 : far[y * width + x]);
  for (let i = 0; i < mask.length; i++) far[i] = mask[i] ? 1e6 : 0;
  const pass = (x: number, y: number, way: number) => {
    const i = y * width + x;
    if (far[i]) far[i] = Math.min(far[i], at(x - way, y) + 1, at(x, y - way) + 1, at(x - way, y - way) + Math.SQRT2, at(x + way, y - way) + Math.SQRT2);
  };
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) pass(x, y, 1);
  for (let y = height - 1; y >= 0; y--) for (let x = width - 1; x >= 0; x--) pass(x, y, -1);
  return far;
}

/**
 * A foto em volume: o contorno do objeto, estufado como um boneco. Há mais pontos na beirada, que é onde a superfície
 * vira, e nos traços de dentro, que é o que faz a pessoa reconhecer a foto. Foto sem contorno vira um relevo.
 */
export async function photoCloud(url: string, count: number): Promise<Cloud> {
  const image = await load(url);
  const shrink = LOOK / Math.max(image.naturalWidth, image.naturalHeight);
  const [width, height] = [Math.max(8, Math.round(image.naturalWidth * shrink)), Math.max(8, Math.round(image.naturalHeight * shrink))];
  const pixels = pixelsOf(image, width, height);
  const { data } = pixels;
  const mask = cutOut(pixels);
  const light = new Float32Array(width * height);
  for (let i = 0; i < light.length; i++) light[i] = (data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11) / 255;

  const lift = new Float32Array(width * height);
  const inside = mask ?? new Uint8Array(width * height).fill(1);
  if (mask) {
    const far = depths(mask, width, height);
    let deepest = 0;
    for (const depth of far) deepest = Math.max(deepest, depth);
    const round = Math.min(deepest, LOOK * 0.2);
    for (let i = 0; i < lift.length; i++) if (mask[i]) lift[i] = round * 0.85 * Math.sqrt(1 - (1 - Math.min(1, far[i] / round)) ** 2);
  } else for (let i = 0; i < lift.length; i++) lift[i] = light[i] * LOOK * 0.14;

  const weights = new Float32Array(width * height);
  const lines = new Float32Array(width * height);
  let [left, right, top, bottom] = [width, 0, height, 0];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (!inside[i]) continue;
      [left, right, top, bottom] = [Math.min(left, x), Math.max(right, x), Math.min(top, y), Math.max(bottom, y)];
      const [west, east, north, south] = [x ? i - 1 : i, x + 1 < width ? i + 1 : i, y ? i - width : i, y + 1 < height ? i + width : i];
      const slope = Math.hypot(lift[east] - lift[west], lift[south] - lift[north]) / 2;
      const whole = inside[west] && inside[east] && inside[north] && inside[south];
      lines[i] = whole ? Math.min(1, Math.hypot(light[east] - light[west], light[south] - light[north]) * 1.6) : 0;
      weights[i] = Math.min(4, Math.sqrt(1 + slope * slope)) + lines[i] * 4.5 + (mask ? 0 : light[i] * 1.5);
    }
  }
  const { scale, half } = fit(right - left + 1, bottom - top + 1);
  const [middleX, middleY] = [(left + right + 1) / 2, (top + bottom + 1) / 2];
  const [points, colors] = [new Float32Array(count * 3), new Float32Array(count * 3)];
  let n = 0;
  for (const at of draws(weights, count)) {
    const [x, y] = [(at % width) + Math.random(), Math.floor(at / width) + Math.random()];
    // Os traços são da frente; o resto se divide entre a frente e as costas.
    const front = !mask || Math.random() < 0.6 + lines[at] * 0.4;
    const z = (front ? lift[at] : -0.75 * lift[at]) * scale;
    points.set([(x - middleX) * scale, (middleY - y) * scale, mask ? z : z - LOOK * 0.07 * scale], n * 3);
    // Preto não aparece em luz: a cor escura sobe até dar para ver.
    const up = Math.max(0, 0.34 - light[at]);
    colors.set([data[at * 4] / 255 + up * 0.95, data[at * 4 + 1] / 255 + up * 0.86, data[at * 4 + 2] / 255 + up * 1.25], n * 3);
    n++;
  }
  return { points, colors, half };
}

/** A peça que chegou, no mesmo lugar e no mesmo tamanho em que o palco 3D vai mostrá-la. */
export function pieceCloud(group: Group, count: number): Cloud {
  group.updateMatrixWorld(true);
  const box = new Box3().setFromObject(group);
  const { center, radius } = box.getBoundingSphere(new Sphere());
  const meshes: Mesh[] = [];
  group.traverse((object) => object instanceof Mesh && meshes.push(object));
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  const corner = (mesh: Mesh, face: number) => {
    const { index } = mesh.geometry;
    const position = mesh.geometry.getAttribute("position") as BufferAttribute;
    [a, b, c].forEach((to, k) => to.fromBufferAttribute(position, index ? index.getX(face * 3 + k) : face * 3 + k).applyMatrix4(mesh.matrixWorld));
  };
  const faces = meshes.map(({ geometry }) => (geometry.index?.count ?? geometry.getAttribute("position").count) / 3);
  // Malha enorme: uma amostra das faces já dá a forma inteira.
  const all = faces.reduce((sum, more) => sum + more, 0);
  const stride = Math.max(1, Math.floor(all / 120_000));
  const picks: [number, number][] = [];
  meshes.forEach((_, which) => {
    for (let face = 0; face < faces[which]; face += stride) picks.push([which, face]);
  });
  const weights = new Float32Array(picks.length);
  picks.forEach(([which, face], i) => {
    corner(meshes[which], face);
    weights[i] = b.clone().sub(a).cross(c.clone().sub(a)).length();
  });
  const points = new Float32Array(count * 3);
  let n = 0;
  for (const at of draws(weights, count)) {
    corner(meshes[picks[at][0]], picks[at][1]);
    const root = Math.sqrt(Math.random());
    const other = Math.random();
    a.multiplyScalar(1 - root).addScaledVector(b, root * (1 - other)).addScaledVector(c, root * other).sub(center);
    points.set([a.x, a.y, a.z], n++ * 3);
  }
  const size = box.getSize(new Vector3());
  return { points, colors: null, half: [Math.max(size.x, size.z) / 2, size.y / 2], sphere: radius };
}
