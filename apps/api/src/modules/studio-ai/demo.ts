/**
 * Gerador de demonstração, para testar as telas e os créditos sem chave nem gasto. Entrega sempre o mesmo vaso: liso,
 * pintado, em três partes (corpo, tampa e puxador) ou só a imagem dele.
 * Só existe no computador de quem desenvolve. Escreva "falhar" ou "sem saldo" na descrição para ver esses dois casos.
 */
import { deflateSync } from "zlib";
import { GeneratorError, type Generator, type Look } from "./generator";

const WAIT_MS = 2000;
const WORK_MS = 16_000;
const BALANCE_USD = 25;

const AROUND = 220;
type Profile = [number, number][];
/** O perfil do vaso: raio e altura, do centro do fundo até o centro do fundo por dentro. */
const PROFILE: Profile = [
  [0, 0], [0.2, 0], [0.245, 0.012], [0.29, 0.07], [0.345, 0.19], [0.37, 0.33], [0.352, 0.48], [0.295, 0.62], [0.235, 0.74], [0.215, 0.83], [0.24, 0.92], [0.285, 0.985], [0.283, 1],
  [0.262, 1], [0.222, 0.925], [0.19, 0.83], [0.208, 0.74], [0.266, 0.62], [0.322, 0.48], [0.34, 0.33], [0.315, 0.19], [0.255, 0.07], [0.18, 0.045], [0, 0.045],
];
/** Encosta na boca do vaso e entra um pouco nela. */
const LID: Profile = [
  [0, 0.945], [0.16, 0.945], [0.212, 0.95], [0.218, 0.97], [0.222, 1.002], [0.24, 1.004], [0.292, 1.004], [0.3, 1.018], [0.285, 1.036], [0.2, 1.07], [0.1, 1.09], [0, 1.095],
];
const KNOB: Profile = [
  [0, 1.096], [0.05, 1.096], [0.056, 1.11], [0.045, 1.135], [0.062, 1.165], [0.085, 1.2], [0.08, 1.24], [0.045, 1.265], [0, 1.27],
];
const STEPS = 8;

/** Curva lisa pelos pontos do perfil. */
function path(profile: Profile): Profile {
  const at = (i: number) => profile[Math.min(profile.length - 1, Math.max(0, i))];
  const out: Profile = [];
  for (let i = 0; i < profile.length - 1; i++) {
    for (let s = 0; s < STEPS; s++) {
      const t = s / STEPS;
      const curve = (k: 0 | 1) => {
        const [a, b, c, d] = [at(i - 1)[k], at(i)[k], at(i + 1)[k], at(i + 2)[k]];
        return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
      };
      out.push([Math.max(i === 0 && s === 0 ? 0 : 0.002, curve(0)), Math.max(profile[0][1], curve(1))]);
    }
  }
  return [...out, profile[profile.length - 1]];
}

interface Mesh {
  points: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  faces: Uint32Array;
}
/** Gira o perfil em volta do eixo. `lobed`: quanto os gomos do vaso aparecem. */
function turned(profile: Profile, lobed: number): Mesh {
  const rings = path(profile);
  const [points, uvs]: number[][] = [[], []];
  rings.forEach(([radius, height], row) => {
    for (let column = 0; column <= AROUND; column++) {
      // A última coluna repete a primeira, no mesmo ponto: a malha fecha.
      const angle = ((column % AROUND) / AROUND) * Math.PI * 2;
      const lobes = 1 + 0.085 * lobed * Math.min(1, radius / 0.2) * Math.cos(angle * 9 + height * 5.2);
      points.push(Math.cos(angle) * radius * lobes, height, Math.sin(angle) * radius * lobes);
      uvs.push(column / AROUND, row / (rings.length - 1));
    }
  });
  const faces: number[] = [];
  const wide = AROUND + 1;
  for (let row = 0; row < rings.length - 1; row++) {
    for (let column = 0; column < AROUND; column++) {
      const [a, b, c, d] = [row * wide + column, row * wide + column + 1, (row + 1) * wide + column, (row + 1) * wide + column + 1];
      // No centro do fundo, por fora e por dentro, os pontos da volta são um só: fica um triângulo em vez de dois.
      if (row > 0) faces.push(a, c, b);
      if (row < rings.length - 2) faces.push(b, c, d);
    }
  }
  // Normais macias: a soma das faces vizinhas, com as duas colunas da emenda juntas.
  const normals = new Float32Array(points.length);
  for (let i = 0; i < faces.length; i += 3) {
    const [a, b, c] = [faces[i] * 3, faces[i + 1] * 3, faces[i + 2] * 3];
    const [u, v] = [b, c].map((to) => [0, 1, 2].map((k) => points[to + k] - points[a + k]));
    const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const to of [a, b, c]) for (let k = 0; k < 3; k++) normals[to + k] += normal[k];
  }
  for (let row = 0; row < rings.length; row++) {
    const pole = row === 0 || row === rings.length - 1;
    const [first, last] = [row * wide * 3, (row * wide + AROUND) * 3];
    for (let k = 0; k < 3; k++) normals[first + k] = normals[last + k] = normals[first + k] + normals[last + k];
    for (let column = 0; column <= AROUND; column++) {
      const at = (row * wide + column) * 3;
      if (pole) normals.set([0, row === 0 ? -1 : 1, 0], at);
      const length = Math.hypot(normals[at], normals[at + 1], normals[at + 2]) || 1;
      for (let k = 0; k < 3; k++) normals[at + k] /= length;
    }
  }
  return { points: new Float32Array(points), normals, uvs: new Float32Array(uvs), faces: new Uint32Array(faces) };
}

const CRC = Array.from({ length: 256 }, (_, n) => {
  let value = n;
  for (let k = 0; k < 8; k++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});
function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  let crc = 0xffffffff;
  for (const byte of body) crc = CRC[(crc ^ byte) & 255] ^ (crc >>> 8);
  const [size, check] = [Buffer.alloc(4), Buffer.alloc(4)];
  size.writeUInt32BE(data.length);
  check.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([size, body, check]);
}
function png(side: number, colorAt: (x: number, y: number) => number[]): Buffer {
  const rows = Buffer.alloc((side * 3 + 1) * side);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) rows.set(colorAt(x, y), y * (side * 3 + 1) + 1 + x * 3);
  const head = Buffer.alloc(13);
  head.writeUInt32BE(side, 0);
  head.writeUInt32BE(side, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", head), chunk("IDAT", deflateSync(rows)), chunk("IEND", Buffer.alloc(0))]);
}

const [CLAY, CREAM, INK] = [[196, 98, 66], [233, 219, 197], [48, 44, 72]];
/** A pintura do vaso: terracota embaixo, creme em cima e uma faixa ondulada escura entre as duas. */
const skin = () =>
  png(512, (x, y) => {
    const [v, edge] = [y / 512, 0.235 + 0.018 * Math.sin((x / 512) * Math.PI * 18)];
    return v > 0.53 ? CREAM : Math.abs(v - edge) < 0.02 ? INK : v < edge ? CLAY : CREAM;
  });

/** O mesmo vaso em fundo branco, com luz e sombra: o que um gerador de imagem entregaria. */
export function demoPicture(): Buffer {
  const side = 1024;
  // Só o lado de fora, do fundo até a boca.
  const outline = path(PROFILE.slice(0, 13));
  const radiusAt = (height: number) => {
    const next = outline.findIndex(([, y]) => y >= height);
    if (next <= 0) return outline[Math.max(0, next)][0];
    const [[r, y], [R, Y]] = [outline[next - 1], outline[next]];
    return r + ((height - y) / (Y - y || 1)) * (R - r);
  };
  const scale = side * 0.72;
  const floor = side * 0.87;
  return png(side, (x, y) => {
    const [across, height] = [(x - side / 2) / scale, (floor - y) / scale];
    const radius = height > 0.004 && height < 1 ? radiusAt(height) : 0;
    if (Math.abs(across) < radius) {
      const turn = Math.asin(across / radius);
      const lobe = Math.cos(turn * 9 + height * 5.2);
      const light = 0.5 + 0.5 * Math.max(0, Math.cos(turn + 0.6 - 0.12 * lobe)) + 0.05 * lobe;
      const shine = 60 * Math.max(0, Math.cos(turn + 0.55)) ** 40;
      const edge = 0.5 + 0.012 * Math.sin(turn * 9);
      const color = Math.abs(height - edge) < 0.02 ? INK : height < edge ? CLAY : CREAM;
      return color.map((value) => Math.min(255, value * light + shine));
    }
    // A sombra no chão.
    const shade = Math.exp(-(((across / 0.34) ** 2 + ((height + 0.005) / 0.045) ** 2) ** 1.2));
    return [255, 255, 255].map((value) => value - 70 * shade);
  });
}

const raw = (view: Float32Array | Uint32Array) => Buffer.from(view.buffer, view.byteOffset, view.byteLength);
const padded = (bytes: Buffer, fill: number) => Buffer.concat([bytes, Buffer.alloc((4 - (bytes.length % 4)) % 4, fill)]);

export function demoModel(look: "lisa" | "textura" | "partes"): Buffer {
  const texture = look === "textura";
  const parts: [string, Mesh][] = [["corpo", turned(PROFILE, 1)], ...(look === "partes" ? ([["tampa", turned(LID, 0)], ["puxador", turned(KNOB, 0)]] as [string, Mesh][]) : [])];
  const blobs = [...parts.flatMap(([, { points, normals, uvs, faces }]) => [raw(points), raw(normals), raw(uvs), raw(faces)]), ...(texture ? [skin()] : [])].map((blob) => padded(blob, 0));
  let offset = 0;
  const views = blobs.map((blob) => {
    const view = { buffer: 0, byteOffset: offset, byteLength: blob.length };
    offset += blob.length;
    return view;
  });
  const extremes = (points: Float32Array) => [0, 1, 2].map((k) => points.filter((_, i) => i % 3 === k).reduce(([low, high], value) => [Math.min(low, value), Math.max(high, value)], [Infinity, -Infinity]));
  const scene = {
    asset: { version: "2.0", generator: "Vortex demo" },
    scene: 0,
    scenes: [{ nodes: parts.map((_, i) => i) }],
    nodes: parts.map(([name], mesh) => ({ name, mesh })),
    meshes: parts.map((_, i) => ({ primitives: [{ attributes: { POSITION: i * 4, NORMAL: i * 4 + 1, TEXCOORD_0: i * 4 + 2 }, indices: i * 4 + 3, material: 0 }] })),
    materials: [{ pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.7, ...(texture ? { baseColorTexture: { index: 0 } } : { baseColorFactor: [0.8, 0.8, 0.8, 1] }) } }],
    ...(texture && { textures: [{ source: 0 }], images: [{ bufferView: 4, mimeType: "image/png" }] }),
    accessors: parts.flatMap(([, { points, faces }], i) => {
      const sides = extremes(points);
      return [
        { bufferView: i * 4, componentType: 5126, count: points.length / 3, type: "VEC3", min: sides.map(([low]) => low), max: sides.map(([, high]) => high) },
        { bufferView: i * 4 + 1, componentType: 5126, count: points.length / 3, type: "VEC3" },
        { bufferView: i * 4 + 2, componentType: 5126, count: points.length / 3, type: "VEC2" },
        { bufferView: i * 4 + 3, componentType: 5125, count: faces.length, type: "SCALAR" },
      ];
    }),
    bufferViews: views,
    buffers: [{ byteLength: offset }],
  };
  const json = padded(Buffer.from(JSON.stringify(scene)), 0x20);
  const part = (type: number, body: Buffer) => {
    const head = Buffer.alloc(8);
    head.writeUInt32LE(body.length, 0);
    head.writeUInt32LE(type, 4);
    return Buffer.concat([head, body]);
  };
  const body = Buffer.concat([part(0x4e4f534a, json), part(0x004e4942, Buffer.concat(blobs))]);
  const head = Buffer.alloc(12);
  head.write("glTF", 0, "latin1");
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(body.length + 12, 8);
  return Buffer.concat([head, body]);
}

/** A tarefa cabe no próprio número: quando começou, o que sai e se vai falhar. */
export const demo: Generator = {
  demo: true,
  async start({ mode, prompt, texture, parts }) {
    if (/sem saldo/i.test(prompt)) throw new GeneratorError("broke", "Demonstração de saldo esgotado.");
    return ["demo", Date.now(), mode === "image" ? "imagem" : parts ? "partes" : texture ? "textura" : "lisa", /falhar/i.test(prompt) ? "falha" : "pronta"].join("-");
  },
  async look(taskId): Promise<Look> {
    const [, began, what, end] = taskId.split("-");
    const passed = Date.now() - Number(began);
    if (passed < WAIT_MS) return { state: "waiting", progress: 0 };
    const progress = Math.round(((passed - WAIT_MS) / (what === "imagem" ? WORK_MS / 2 : WORK_MS)) * 100);
    if (end === "falha" && progress > 45) return { state: "failed", problem: "O gerador não conseguiu desta vez. Mude o pedido e tente de novo." };
    return progress < 100 ? { state: "working", progress } : { state: "done", url: what };
  },
  fetch: async (what) => (what === "imagem" ? demoPicture() : demoModel(what as Parameters<typeof demoModel>[0])),
  balance: async () => BALANCE_USD,
};
