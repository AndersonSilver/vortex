import "reflect-metadata";
import { execFileSync } from "child_process";
import { gzipSync } from "zlib";
import type { Server } from "http";
import type { AddressInfo } from "net";
import { DataSource } from "typeorm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AI_DEFAULTS, type AiCreationDTO, type AiSettings } from "@vortex/shared";
import { createApp } from "../../app";
import { installDataScope, runInScope } from "../../config/data-scope";
import { AppDataSource as db } from "../../config/data-source";
import { AiCreation, User } from "../../entities";
import { issueTokens } from "../auth/auth.service";
import { demoModel, demoPicture } from "./demo";
import { GeneratorError, type Brief, type Look } from "./generator";
import { round } from "./studio-ai.service";

/** Banco só deste arquivo, ao lado do de teste: os dois rodam ao mesmo tempo. */
const url = vi.hoisted(() => {
  const target = process.env.TEST_DATABASE_URL;
  if (!target) return undefined;
  if (!new URL(target).pathname.includes("test")) throw new Error("TEST_DATABASE_URL precisa apontar para um banco com 'test' no nome: ele é apagado.");
  const own = new URL(target);
  own.pathname += "_ia";
  process.env.DATABASE_URL = own.href;
  process.env.TRIPO_API_KEY = "tsk_teste";
  return { target, own: own.href, name: own.pathname.slice(1) };
});

const files = vi.hoisted(() => new Map<string, Buffer>());
vi.mock("../../config/storage", async (original) => ({
  ...(await original<object>()),
  uploadQuoteFile: async (_: Buffer, name: string) => `https://arquivos/${name}`,
  putPrivate: async (key: string, body: Buffer) => void files.set(key, body),
  readPrivate: async (key: string) => files.get(key)!,
  getPrivate: async (key: string) => ({ body: (await import("stream")).Readable.from([files.get(key)!]), size: files.get(key)!.length, type: "model/gltf-binary" }),
  deletePrivate: async (keys: string[]) => keys.forEach((key) => files.delete(key)),
}));

/** Gerador de mentira: o teste diz o que ele responde. */
const fake = vi.hoisted(() => ({ briefs: [] as unknown[], balance: 50, refuse: null as unknown, look: null as unknown }));
vi.mock("./tripo", () => ({
  tripo: {
    demo: false,
    start: async (brief: Brief) => {
      fake.briefs.push(brief);
      if (fake.refuse) throw fake.refuse;
      return `tarefa-${fake.briefs.length}`;
    },
    look: async () => fake.look as Look,
    fetch: async (what: string) => what === "imagem" ? demoPicture() : what === "pdf" ? Buffer.from("%PDF") : demoModel("lisa"),
    balance: async () => fake.balance,
  },
}));

// Todos os testes pedem do mesmo endereço: o limite de pedidos por minuto pararia os últimos.
vi.mock("../../middleware/rate-limit", () => ({ rateLimit: () => (_req: unknown, _res: unknown, next: () => void) => next() }));

const INK = gzipSync("uma pintura");
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

describe.skipIf(!url)("Estúdio IA", () => {
  let server: Server;
  let base = "";
  const token: Record<string, string> = {};
  const id: Record<string, string> = {};

  async function call(who: string | null, method: string, path: string, body?: unknown) {
    const form = body instanceof FormData;
    const res = await fetch(`${base}/studio${path}`, {
      method,
      headers: { ...(!form && { "content-type": "application/json" }), ...(who ? { authorization: `Bearer ${token[who]}` } : {}) },
      body: body === undefined ? undefined : form ? body : JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, body: text.startsWith("{") ? JSON.parse(text) : text };
  }
  async function paint(who: string, method: string, path: string, ink: Buffer) {
    const res = await fetch(`${base}/studio${path}`, { method, headers: { "content-type": "application/octet-stream", authorization: `Bearer ${token[who]}` }, body: new Uint8Array(ink) });
    return { status: res.status, body: (await res.json()) as AiCreationDTO & { charged: number; balance: number } };
  }
  function ask(who: string, fields: Record<string, string> = {}, photos: Record<string, Buffer> = {}) {
    const form = new FormData();
    for (const [key, value] of Object.entries({ mode: "text", model: "h31", texture: "false", parts: "false", prompt: "um dragão dormindo", credits: "3", ...fields })) form.append(key, value);
    for (const [key, photo] of Object.entries(photos)) form.append(key, new Blob([new Uint8Array(photo)]), "foto.jpg");
    return call(who, "POST", "/ia/creations", form);
  }
  const money = async (who: string) => {
    const { balance, reserved } = (await call(who, "GET", "/me")).body;
    return { balance, reserved };
  };
  const turn = () => runInScope(null, round);
  const read = async (who: string, creation: string) => (await call(who, "GET", `/ia/creations/${creation}`)).body as AiCreationDTO;
  const settle = async () => {
    // A própria API acorda a fila a cada pedido; aqui só se espera ela sossegar. A pausa deixa terminar o envio que ela começou: com o computador ocupado, três rodadas seguidas passavam por cima dele.
    for (let i = 0; i < 4; i++) {
      await turn();
      await new Promise((done) => setTimeout(done, 30));
    }
  };
  const control = (change: Partial<AiSettings>) => call("loja", "PUT", "/ia/control", { ...AI_DEFAULTS, ...change });

  beforeAll(async () => {
    const { target, own, name } = url!;
    const client = await new DataSource({ type: "postgres", url: target }).initialize();
    await client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await client.query(`CREATE DATABASE "${name}"`);
    await client.destroy();
    execFileSync("pnpm", ["migration:run"], { env: { ...process.env, DATABASE_URL: own }, stdio: "pipe" });
    db.setOptions({ migrations: [] });
    await db.initialize();
    installDataScope(db);
    await runInScope(null, async () => {
      for (const who of ["loja", "ana", "bia"]) {
        const user = await db.getRepository(User).save({ name: who, email: `${who}@teste.local`, role: who === "loja" ? "admin" : "customer" } as User);
        id[who] = user.id;
        token[who] = (await issueTokens(user)).accessToken;
      }
    });
    server = createApp().listen(0);
    await new Promise((ready) => server.once("listening", ready));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  }, 60_000);

  afterAll(async () => {
    server?.close();
    if (db.isInitialized) await db.destroy();
  });

  beforeEach(async () => {
    Object.assign(fake, { briefs: [], balance: 50, refuse: null, look: { state: "working", progress: 40 } });
    files.clear();
    await runInScope(null, async () => {
      await db.query(`DELETE FROM "credit_entries"`);
      await db.query(`DELETE FROM "ai_creations"`);
      await db.query(`UPDATE "store_settings" SET "ai_settings" = NULL, "ai_alert" = NULL, "credits_enabled" = false`);
    });
    await call("loja", "POST", `/credits/${id.ana}`, { amount: 10 });
    // O saldo do gerador fica guardado por um minuto: a mesa do admin pergunta de novo.
    await call("loja", "GET", "/ia/control");
  });

  it("reserva no pedido e só gasta quando a peça fica pronta", async () => {
    const asked = await ask("ana");
    expect(asked).toMatchObject({ status: 201, body: { balance: 7, creation: { status: "waiting", credits: 3, title: "um dragão dormindo" } } });
    expect(await money("ana")).toEqual({ balance: 7, reserved: 3 });
    await settle();
    expect(await read("ana", asked.body.creation.id)).toMatchObject({ status: "working", progress: 40 });
    expect(await money("ana")).toEqual({ balance: 7, reserved: 3 });

    fake.look = { state: "done", url: "x" };
    await settle();
    expect(await read("ana", asked.body.creation.id)).toMatchObject({ status: "done", progress: 100 });
    expect(await money("ana")).toEqual({ balance: 7, reserved: 0 });
    expect((await call("ana", "GET", `/ia/creations/${asked.body.creation.id}/model`)).body.slice(0, 4)).toBe("glTF");
    expect(fake.briefs).toHaveLength(1);
  });

  it("devolve tudo quando a geração falha, uma vez só", async () => {
    const { body } = await ask("ana");
    fake.look = { state: "failed", problem: "Não deu." };
    await Promise.all([settle(), settle()]);
    expect(await read("ana", body.creation.id)).toMatchObject({ status: "failed", problem: "Não deu." });
    expect(await money("ana")).toEqual({ balance: 10, reserved: 0 });
    expect((await call("loja", "GET", "/ia/control")).body.spentTodayUsd).toBe(0);
  });

  it("sem saldo no gerador: não cobra, avisa a pessoa e o admin", async () => {
    fake.balance = 0.01;
    await call("loja", "GET", "/ia/control");
    expect(await ask("ana")).toMatchObject({ status: 503, body: { message: expect.stringContaining("temporariamente indisponível") } });
    expect((await call(null, "GET", "/ia/offer")).body.open).toBe(false);
    expect((await call("loja", "GET", "/ia/control")).body.alert.text).toContain("US$ 0,01");

    // Acabou no meio, depois do pedido aceito.
    fake.balance = 50;
    await call("loja", "GET", "/ia/control");
    fake.refuse = new GeneratorError("broke", "2010");
    const { body } = await ask("ana");
    await settle();
    expect((await read("ana", body.creation.id)).problem).toContain("temporariamente indisponível");
    expect(await money("ana")).toEqual({ balance: 10, reserved: 0 });
  });

  it("gerador ocupado espera; pedido recusado devolve e diz por quê", async () => {
    fake.refuse = new GeneratorError("busy", "429");
    const { body } = await ask("ana");
    await settle();
    expect((await read("ana", body.creation.id)).status).toBe("waiting");
    fake.refuse = new GeneratorError("refused", "Mude a foto.");
    await settle();
    expect(await read("ana", body.creation.id)).toMatchObject({ status: "failed", problem: "Mude a foto." });
    expect(await money("ana")).toEqual({ balance: 10, reserved: 0 });
  });

  it("servidor que caiu no meio do pedido não pede duas vezes", async () => {
    await runInScope(null, () => db.getRepository(AiCreation).save({ userId: id.ana, mode: "text", model: "h31", title: "Meio", credits: 0, costCents: 10, sentAt: new Date() } as AiCreation));
    await settle();
    expect(fake.briefs).toHaveLength(0);
    // Pode ter sido cobrado: conta no gasto do dia.
    expect((await call("loja", "GET", "/ia/control")).body.spentTodayUsd).toBe(0.1);
  });

  it("cobra o preço do admin, mesmo com a cobrança da loja desligada", async () => {
    await control({ prices: { single: { h31: 3, h35: 9 }, photos: { h31: 4, h35: 5 }, texture: 1, parts: 2, image: 1, colors: 2 } });
    expect((await ask("ana", { model: "h35", texture: "true", credits: "6" })).status).toBe(409);
    expect((await ask("ana", { model: "h35", texture: "true", credits: "10" })).body.balance).toBe(0);
    expect(await ask("ana")).toMatchObject({ status: 402 });
    expect((await ask("bia", {}, {})).status).toBe(402);
    // O admin não gasta crédito, mas gasta o limite do dia.
    expect((await ask("loja")).body.creation.credits).toBe(0);
  });

  it("para no limite de gasto do dia e em duas peças por pessoa", async () => {
    await control({ dailyCapUsd: 0.15 });
    const both = await Promise.all([ask("ana"), ask("loja")]);
    expect(both.map(({ status }) => status).sort()).toEqual([201, 503]);
    await control({ dailyCapUsd: 10 });
    await ask("loja");
    await ask("loja");
    expect((await ask("loja")).status).toBe(409);
  });

  it("as fotos vão para o lado certo e só a dona as alcança", async () => {
    expect((await ask("ana", { mode: "photo", prompt: "" })).status).toBe(400);
    expect((await ask("ana", { mode: "photo" }, { front: Buffer.from("<svg>") })).status).toBe(400);
    expect((await ask("ana", { mode: "photos", credits: "4" }, { front: JPG })).status).toBe(400);
    const { body } = await ask("ana", { mode: "photos", prompt: "", credits: "4" }, { front: JPG, back: JPG });
    await settle();
    expect((fake.briefs[0] as Brief).photos.map(Boolean)).toEqual([true, false, true, false]);
    const path = `/ia/creations/${body.creation.id}`;
    expect((await call("ana", "GET", `${path}/photo`)).status).toBe(200);
    for (const [who, method, end] of [["bia", "GET", ""], ["bia", "GET", "/photo"], ["bia", "GET", "/model"], ["bia", "PATCH", ""], ["bia", "DELETE", ""], ["bia", "POST", "/release"]]) expect((await call(who, method, path + end, method === "GET" ? undefined : {})).status).toBe(404);
    expect((await call(null, "GET", path)).status).toBe(401);
    expect((await call("ana", "GET", "/ia/control")).status).toBe(403);
  });

  it("o arquivo custa uma vez; apagar leva as fotos e mantém o gasto do dia", async () => {
    const { body } = await ask("ana", { mode: "photo", prompt: "" }, { front: JPG });
    const path = `/ia/creations/${body.creation.id}`;
    expect((await call("ana", "DELETE", path)).status).toBe(409);
    expect((await call("ana", "POST", `${path}/release`)).status).toBe(404);
    fake.look = { state: "done", url: "x" };
    await settle();
    await runInScope(null, () => db.query(`UPDATE "store_settings" SET "credits_enabled" = true`));
    expect((await call("ana", "POST", `${path}/release`)).body).toEqual({ charged: 1, balance: 6 });
    expect((await call("ana", "POST", `${path}/release`)).body).toEqual({ charged: 0, balance: 6 });
    expect((await call("ana", "PATCH", path, { title: "Meu bule" })).body).toMatchObject({ title: "Meu bule", released: true });
    expect(files.size).toBe(2);
    expect((await call("ana", "DELETE", path)).status).toBe(204);
    expect(files.size).toBe(0);
    expect((await call("ana", "GET", "/ia/creations")).body.total).toBe(0);
    expect((await call("loja", "GET", "/ia/control")).body).toMatchObject({ spentTodayUsd: 0.2, madeToday: 1 });
  });

  it("a imagem custa 1, fica guardada, vira foto de uma peça e não tem arquivo para imprimir", async () => {
    expect((await ask("ana", { mode: "image", prompt: "" })).status).toBe(400);
    expect((await ask("ana", { mode: "image", texture: "true", credits: "1" })).status).toBe(400);
    const { body } = await ask("ana", { mode: "image", credits: "1" });
    expect(body).toMatchObject({ balance: 9, creation: { title: "um dragão dormindo", photos: 0 } });
    fake.look = { state: "done", url: "imagem" };
    await settle();
    const path = `/ia/creations/${body.creation.id}`;
    expect(await read("ana", body.creation.id)).toMatchObject({ status: "done", photos: 1 });
    expect((await call("ana", "GET", `${path}/photo`)).status).toBe(200);
    expect((await call("ana", "GET", `${path}/model`)).status).toBe(404);
    expect((await call("ana", "POST", `${path}/release`)).status).toBe(404);
    expect((await call("loja", "GET", "/ia/control")).body.spentTodayUsd).toBe(0.05);
    const next = await ask("ana", { mode: "photo" }, { front: [...files.values()][0] });
    expect(next.body).toMatchObject({ balance: 6, creation: { title: "um dragão dormindo", photos: 1 } });
    expect((await call("ana", "DELETE", path)).status).toBe(204);
    expect(await money("ana")).toEqual({ balance: 6, reserved: expect.any(Number) });
  });

  it("imagem que falha ou vem errada devolve o crédito; só sai uma por vez no gerador", async () => {
    const { body } = await ask("ana", { mode: "image", credits: "1" });
    await ask("loja", { mode: "image", credits: "1" });
    await ask("loja");
    await settle();
    expect((fake.briefs as Brief[]).map(({ mode }) => mode).sort()).toEqual(["image", "text"]);
    fake.look = { state: "done", url: "pdf" };
    await settle();
    expect((await read("ana", body.creation.id)).status).toBe("failed");
    expect(await money("ana")).toEqual({ balance: 10, reserved: 0 });
    expect(fake.briefs).toHaveLength(3);
  });

  it("em partes soma ao preço e não aceita textura junto", async () => {
    expect((await ask("ana", { parts: "true", texture: "true", credits: "7" })).status).toBe(400);
    expect((await ask("ana", { parts: "true" })).status).toBe(409);
    expect((await ask("ana", { parts: "true", credits: "5" })).body).toMatchObject({ balance: 5, creation: { parts: true } });
    await settle();
    expect((fake.briefs[0] as Brief).parts).toBe(true);
    expect((await call("loja", "GET", "/ia/control")).body.spentTodayUsd).toBe(0.3);
  });

  it("a pintura é de graça, troca de nome a cada vez e só a dona alcança", async () => {
    const { body } = await ask("ana");
    const path = `/ia/creations/${body.creation.id}`;
    expect((await paint("ana", "PUT", `${path}/painting`, INK)).status).toBe(404);
    fake.look = { state: "done", url: "x" };
    await settle();
    expect((await paint("ana", "PUT", `${path}/painting`, Buffer.from("isto não é uma pintura guardada"))).status).toBe(400);
    expect((await paint("ana", "PUT", `${path}/painting`, Buffer.concat([INK, Buffer.alloc(4 * 1024 * 1024)]))).status).toBe(413);
    expect((await paint("bia", "PUT", `${path}/painting`, INK)).status).toBe(404);
    const first = (await paint("ana", "PUT", `${path}/painting`, INK)).body.painting;
    const second = (await paint("ana", "PUT", `${path}/painting`, INK)).body.painting;
    expect(first).toMatch(/^pintura-/);
    expect(second).not.toBe(first);
    // A peça e uma pintura só: a antiga saiu.
    expect(files.size).toBe(2);
    expect((await call("ana", "GET", `${path}/painting`)).status).toBe(200);
    for (const [method, end] of [["GET", "/painting"], ["DELETE", "/painting"]]) expect((await call("bia", method, path + end)).status).toBe(404);
    expect((await call("ana", "DELETE", `${path}/painting`)).body.painting).toBeNull();
    expect((await call("ana", "GET", `${path}/painting`)).status).toBe(404);
    expect(await money("ana")).toEqual({ balance: 7, reserved: 0 });
    await paint("ana", "PUT", `${path}/painting`, INK);
    await call("ana", "DELETE", path);
    expect(files.size).toBe(0);
  });

  it("separar as cores custa uma vez, só com a pintura guardada e só em peça com textura", async () => {
    const plain = (await ask("ana")).body.creation.id;
    const { body } = await ask("ana", { texture: "true", credits: "5" });
    fake.look = { state: "done", url: "x" };
    await settle();
    const path = `/ia/creations/${body.creation.id}`;
    expect((await paint("ana", "POST", `/ia/creations/${plain}/colors?credits=2`, INK)).status).toBe(400);
    expect((await paint("ana", "POST", `${path}/colors?credits=1`, INK)).status).toBe(409);
    expect((await paint("ana", "POST", `${path}/colors?credits=2`, Buffer.from("nada"))).status).toBe(400);
    expect((await paint("bia", "POST", `${path}/colors?credits=2`, INK)).status).toBe(404);
    expect(await money("ana")).toEqual({ balance: 2, reserved: 0 });
    expect(files.size).toBe(2);

    // Dois cliques: um paga, o outro vê que o preço agora é zero.
    const both = await Promise.all([0, 1].map(() => paint("ana", "POST", `${path}/colors?credits=2`, INK)));
    expect(both.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(await money("ana")).toEqual({ balance: 0, reserved: 0 });
    expect(await read("ana", body.creation.id)).toMatchObject({ separated: true, painting: expect.stringMatching(/^pintura-/) });
    expect((await paint("ana", "POST", `${path}/colors?credits=0`, INK)).body).toMatchObject({ charged: 0, balance: 0 });
    expect(files.size).toBe(3);
  });

  it("sem crédito, a separação não muda nada", async () => {
    await control({ prices: { ...AI_DEFAULTS.prices, colors: 9 } });
    const { body } = await ask("ana", { texture: "true", credits: "5" });
    fake.look = { state: "done", url: "x" };
    await settle();
    const answer = await paint("ana", "POST", `/ia/creations/${body.creation.id}/colors?credits=9`, INK);
    expect(answer).toMatchObject({ status: 402, body: { message: expect.stringContaining("você tem 5") } });
    expect(await read("ana", body.creation.id)).toMatchObject({ separated: false, painting: null });
    expect(files.size).toBe(1);
  });

  it("preço novo entra com o valor padrão sem perder os que o admin já tinha mudado", async () => {
    const old = { ...AI_DEFAULTS, prices: { single: { h31: 7, h35: 8 }, photos: { h31: 9, h35: 10 }, texture: 3 } };
    await runInScope(null, () => db.query(`UPDATE "store_settings" SET "ai_settings" = $1`, [JSON.stringify(old)]));
    expect((await call(null, "GET", "/ia/offer")).body.prices).toEqual({ ...old.prices, parts: 2, image: 1, colors: 2 });
  });

  it("o pedido de orçamento, que também envia arquivo, chega ao banco", async () => {
    const form = new FormData();
    for (const [key, value] of Object.entries({ material: "PLA", color: "Preto", qty: "1", email: "ana@teste.local" })) form.append(key, value);
    form.append("file", new Blob(["solid a"]), "a.stl");
    const res = await fetch(`${base}/quotes`, { method: "POST", body: form });
    expect([res.status, await res.json()]).toMatchObject([201, { fileUrl: "https://arquivos/a.stl" }]);
  });
});
