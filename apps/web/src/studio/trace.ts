/**
 * Transforma foto ou desenho (PNG, JPG) em silhueta: o que é escuro, ou o que não é
 * transparente, vira área de peça. Não é vetorização fina; serve para logo, ícone, desenho de
 * traço cheio e foto em alto contraste.
 */
import { fitWidth, normalize, offset, rect, signedArea, union, type Poly, type Ring } from "./geometry";

/** Lado máximo da imagem de trabalho. Mais que isso não melhora a peça e só pesa na conta. */
const MAX_SIDE = 220;

export interface TraceSource {
  /** A imagem já reduzida, para guardar junto do objeto. */
  dataUrl: string;
  /** Tem transparência de verdade? Então a silhueta sai da transparência, não do tom. */
  hasAlpha: boolean;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Não consegui abrir essa imagem."));
    image.src = src;
  });
}

const pixelCache = new Map<string, ImageData>();

async function pixelsOf(dataUrl: string): Promise<ImageData> {
  const cached = pixelCache.get(dataUrl);
  if (cached) return cached;
  const image = await loadImage(dataUrl);
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(image, 0, 0);
  const data = context.getImageData(0, 0, canvas.width, canvas.height);
  pixelCache.set(dataUrl, data);
  return data;
}

/** Lê o arquivo, reduz para o tamanho de trabalho e devolve a imagem pronta para traçar. */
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
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let transparent = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] < 128) transparent++;
    return {
      dataUrl: canvas.toDataURL("image/png"),
      // Um ou outro ponto transparente na borda não conta; precisa ser parte visível da imagem.
      hasAlpha: transparent > data.length / 4 / 50,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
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
  const visit = (from: number, to: number) => {
    const [x1, y1] = ring[from];
    const [x2, y2] = ring[to];
    const length = Math.hypot(x2 - x1, y2 - y1) || 1;
    let worst = -1;
    let distance = tolerance;
    for (let i = (from + 1) % ring.length; i !== to; i = (i + 1) % ring.length) {
      const d = Math.abs((x2 - x1) * (y1 - ring[i][1]) - (x1 - ring[i][0]) * (y2 - y1)) / length;
      if (d > distance) {
        distance = d;
        worst = i;
      }
    }
    if (worst >= 0) {
      keep[worst] = 1;
      visit(from, worst);
      visit(worst, to);
    }
  };
  visit(a, b);
  visit(b, a);
  return ring.filter((_, index) => keep[index]);
}

/** Corta os cantos uma vez (Chaikin): arredonda o que sobrou de serrilhado. */
function smooth(ring: Ring): Ring {
  const out: Ring = [];
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    out.push([x1 * 0.75 + x2 * 0.25, y1 * 0.75 + y2 * 0.25], [x1 * 0.25 + x2 * 0.75, y1 * 0.25 + y2 * 0.75]);
  }
  return out;
}

/**
 * Silhueta da imagem, com largura 1. `threshold` vai de 0 a 255: sem transparência, ponto mais
 * escuro que o limiar é peça; com transparência, ponto mais opaco que o limiar é peça. Lança
 * erro se a imagem inteira ficar de um lado só do limiar.
 */
export async function traceImage(dataUrl: string, threshold: number, invert: boolean, hasAlpha: boolean): Promise<Poly[]> {
  const { data, width, height } = await pixelsOf(dataUrl);
  const runs: Poly[] = [];
  let ink = 0;
  for (let y = 0; y < height; y++) {
    let start = -1;
    for (let x = 0; x <= width; x++) {
      let dark = false;
      if (x < width) {
        const i = (y * width + x) * 4;
        const alpha = data[i + 3];
        const luminance = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        dark = hasAlpha ? alpha > 255 - threshold : alpha > 40 && luminance < threshold;
        if (invert) dark = !dark;
        if (dark) ink++;
      }
      if (dark && start < 0) start = x;
      if (!dark && start >= 0) {
        runs.push(rect(start, height - y - 1, x, height - y));
        start = -1;
      }
    }
  }
  if (ink === 0 || ink === width * height) {
    throw new Error("Com esse limiar a imagem fica toda vazia ou toda cheia. Mude o limiar ou inverta.");
  }

  const tidy = (ring: Ring) => smooth(simplify(ring, 0.75));
  // Pontos em diagonal se tocam só pela ponta, o que deixa a malha com defeito. Engordar um
  // terço de ponto funde esses toques e já tira parte do serrilhado.
  const polys = offset(runs, 0.3)
    // Ilhas de poucos pontos são sujeira da foto, não desenho.
    .filter((poly) => signedArea(poly.outer) > 6)
    .map((poly) =>
      normalize(
        tidy(poly.outer),
        poly.holes.filter((hole) => Math.abs(signedArea(hole)) > 6).map(tidy),
      ),
    )
    .filter((poly) => poly.outer.length >= 3);
  if (polys.length === 0) throw new Error("Não sobrou nenhuma área aproveitável nessa imagem.");
  // Unir de novo resolve qualquer cruzamento que o arredondamento tenha criado.
  return fitWidth(union(polys), 1);
}
