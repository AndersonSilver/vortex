import { afterEach, describe, expect, it, vi } from "vitest";
import { demoModel } from "./demo";
import { costCents, type GeneratorError } from "./generator";
import { tripo } from "./tripo";

vi.hoisted(() => void (process.env.TRIPO_API_KEY = "tsk_teste"));

const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
const sent: { url: string; init: RequestInit }[] = [];
const answer = (...replies: [number, unknown][]) => {
  sent.length = 0;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    sent.push({ url, init });
    const [status, body] = replies[Math.min(sent.length, replies.length) - 1];
    return new Response(JSON.stringify(body), { status });
  });
};
const brief = { mode: "text" as const, model: "h31" as const, texture: false, parts: false, prompt: "um vaso", photos: [] };
const bodyOf = (at: number) => JSON.parse(String(sent[at].init.body));

afterEach(() => vi.unstubAllGlobals());

describe("cliente do Tripo", () => {
  it("pede texto sem textura desligando também o PBR, que a traria de volta", async () => {
    answer([200, { code: 0, data: { task_id: "t1" } }]);
    expect(await tripo.start(brief)).toBe("t1");
    expect(sent[0].url).toBe("https://openapi.tripo3d.ai/v3/generation/text-to-model");
    expect(bodyOf(0)).toEqual({ model: "v3.1-20260211", texture: false, pbr: false, prompt: "um vaso" });
    expect(new Headers(sent[0].init.headers).get("authorization")).toBe("Bearer tsk_teste");
  });

  it("várias fotos vão na ordem frente, esquerda, costas e direita, com vazio no lado que falta", async () => {
    answer([200, { code: 0, data: { file_token: "f", task_id: "t2" } }]);
    await tripo.start({ ...brief, mode: "photos", model: "h35", texture: true, photos: [JPG, null, JPG, null] });
    expect(sent).toHaveLength(3);
    expect(bodyOf(2)).toMatchObject({ model: "v3.5-20261108", texture: true, inputs: ["f", "", "f", ""] });
  });

  it("em partes vai sem textura, que o Tripo não faz junto", async () => {
    answer([200, { code: 0, data: { file_token: "f", task_id: "t3" } }]);
    await tripo.start({ ...brief, mode: "photo", parts: true, photos: [JPG] });
    expect(bodyOf(1)).toEqual({ model: "v3.1-20260211", texture: false, pbr: false, generate_parts: true, input: "f" });
  });

  it("imagem leva o texto da pessoa e o pedido de objeto inteiro em fundo branco", async () => {
    answer([200, { code: 0, data: { task_id: "t4" } }]);
    await tripo.start({ ...brief, mode: "image" });
    expect(sent[0].url).toBe("https://openapi.tripo3d.ai/v3/generation/text-to-image");
    expect(bodyOf(0)).toEqual({ model: "seedream_v5", output_format: "jpeg", prompt: expect.stringMatching(/^um vaso\n\n.*plain white background/) });
    answer([200, { code: 0, data: { status: "success", output: { generated_image_url: "https://x/y.jpg" } } }]);
    expect(await tripo.look("t4")).toEqual({ state: "done", url: "https://x/y.jpg" });
  });

  it("separa falta de saldo, fila cheia, pedido recusado e resposta perdida", async () => {
    const kind = async (status: number, code: number) => {
      answer([status, { code, message: "x" }]);
      return tripo.start(brief).catch((error: GeneratorError) => error.kind);
    };
    expect(await kind(403, 2010)).toBe("broke");
    expect(await kind(401, 1002)).toBe("broke");
    expect(await kind(429, 2000)).toBe("busy");
    expect(await kind(400, 2008)).toBe("refused");
    expect(await kind(500, 1001)).toBe("lost");
    vi.stubGlobal("fetch", async () => Promise.reject(new Error("rede")));
    expect(await tripo.start(brief).catch((error: GeneratorError) => error.kind)).toBe("lost");
  });

  it("lê o andamento, o fim e a falha", async () => {
    answer([200, { code: 0, data: { status: "running", progress: 31 } }]);
    expect(await tripo.look("t")).toEqual({ state: "working", progress: 31 });
    answer([200, { code: 0, data: { status: "success", output: { model_url: "https://x/y.glb" } } }]);
    expect(await tripo.look("t")).toEqual({ state: "done", url: "https://x/y.glb" });
    answer([200, { code: 0, data: { status: "failed", error_code: 20081 } }]);
    expect(await tripo.look("t")).toMatchObject({ state: "failed", problem: expect.stringContaining("marca") });
    answer([200, { code: 0, data: { balance: 1250, frozen: 0 } }]);
    expect(await tripo.balance()).toBe(12.5);
  });

  it("não manda a chave para o endereço de onde a peça é baixada", async () => {
    answer([200, {}]);
    await tripo.fetch("https://storage/x.glb");
    expect(new Headers(sent[0].init.headers).has("authorization")).toBe(false);
  });

  it("conhece o que cada geração custa", () => {
    expect(costCents({ mode: "text", model: "h31", texture: false, parts: false })).toBe(10);
    expect(costCents({ mode: "photos", model: "h35", texture: true, parts: false })).toBe(40);
    expect(costCents({ mode: "photo", model: "h31", texture: false, parts: true })).toBe(40);
    expect(costCents({ mode: "image", model: "h35", texture: false, parts: false })).toBe(5);
  });
});

it.each(["textura", "partes"] as const)("a peça de demonstração (%s) é fechada: em cada parte, cada aresta tem exatamente duas faces", (look) => {
  const file = demoModel(look);
  const json = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString());
  const start = 20 + file.readUInt32LE(12) + 8;
  const view = (index: number) => file.subarray(start + json.bufferViews[index].byteOffset, start + json.bufferViews[index].byteOffset + json.bufferViews[index].byteLength);
  expect(json.meshes).toHaveLength(look === "partes" ? 3 : 1);
  for (const { primitives: [{ attributes, indices }] } of json.meshes) {
    const [points, faces] = [view(attributes.POSITION), view(indices)];
    const at = (i: number) => points.subarray(i * 12, i * 12 + 12).toString("hex").replaceAll("00000080", "00000000");
    const edges = new Map<string, number>();
    let volume = 0;
    for (let i = 0; i < json.accessors[indices].count; i += 3) {
      const seats = [0, 1, 2].map((k) => faces.readUInt32LE((i + k) * 4));
      const corners = seats.map(at);
      const [[a, b, c], [d, e, f], [g, h, l]] = seats.map((seat) => [0, 4, 8].map((k) => points.readFloatLE(seat * 12 + k)));
      volume += a * (e * l - f * h) - b * (d * l - f * g) + c * (d * h - e * g);
      for (let k = 0; k < 3; k++) {
        const [from, to] = [corners[k], corners[(k + 1) % 3]];
        edges.set(`${from}|${to}`, (edges.get(`${from}|${to}`) ?? 0) + 1);
      }
    }
    const open = [...edges].filter(([edge, count]) => count !== 1 || edges.get(edge.split("|").reverse().join("|")) !== 1);
    expect(open).toEqual([]);
    expect(volume).toBeGreaterThan(0);
  }
});
