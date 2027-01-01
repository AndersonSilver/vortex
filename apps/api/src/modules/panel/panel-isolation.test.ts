import "reflect-metadata";
import { execFileSync } from "child_process";
import { randomUUID } from "crypto";
import type { Server } from "http";
import type { AddressInfo } from "net";
import { deflateRawSync } from "zlib";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { CLUB_EDITIONS, STUDIO_FILE_HEADER } from "@vortex/shared";
import { createApp } from "../../app";
import { installDataScope, runInScope } from "../../config/data-scope";
import { AppDataSource as db } from "../../config/data-source";
import { User } from "../../entities";
import { HttpError } from "../../utils/async-handler";
import { issueTokens } from "../auth/auth.service";

/**
 * Prova de isolamento entre a loja e dois painéis, pela API de verdade e num banco descartável:
 *   TEST_DATABASE_URL=postgres://vortex:vortex@localhost:5433/vortex_test pnpm test
 * Sem a variável estes testes são pulados. O banco precisa existir e é apagado a cada rodada.
 */
const url = vi.hoisted(() => {
  // Roda antes dos imports: o data-source lê DATABASE_URL ao carregar.
  const target = process.env.TEST_DATABASE_URL;
  if (target && !new URL(target).pathname.includes("test")) {
    throw new Error("TEST_DATABASE_URL precisa apontar para um banco com 'test' no nome: ele é apagado.");
  }
  if (target) process.env.DATABASE_URL = target;
  return target;
});

/** Mercado Pago de mentira: guarda as cobranças e deixa o teste mudar a situação delas. */
const mp = vi.hoisted(() => {
  const charges = new Map<string, Record<string, unknown>>();
  const state = { fail: null as unknown, next: "pending", detail: "" };
  return {
    charges,
    state,
    create: vi.fn(async ({ body }: { body: Record<string, unknown> }) => {
      if (state.fail) throw state.fail;
      const id = String(9000 + charges.size);
      const code = body.payment_method_id === "pix" ? { point_of_interaction: { transaction_data: { qr_code: `pix-${id}` } } } : {};
      charges.set(id, { id, status: state.next, status_detail: state.detail, external_reference: body.external_reference, transaction_amount: body.transaction_amount, ...code });
      return charges.get(id);
    }),
    get: vi.fn(async ({ id }: { id: string }) => charges.get(id)),
    search: vi.fn(async ({ options }: { options: { external_reference: string } }) => ({ results: [...charges.values()].filter((item) => item.external_reference === options.external_reference) })),
  };
});
/** Assinaturas de mentira: o teste acrescenta as cobranças e muda a situação delas. */
const plans = vi.hoisted(() => {
  const made = new Map<string, Record<string, any>>(); // eslint-disable-line @typescript-eslint/no-explicit-any
  const invoices: Record<string, any>[] = []; // eslint-disable-line @typescript-eslint/no-explicit-any
  const state = { fail: null as unknown };
  return {
    made,
    invoices,
    state,
    create: vi.fn(async ({ body }: { body: Record<string, unknown> }) => {
      if (state.fail) throw state.fail;
      const id = `sub-${made.size + 1}`;
      made.set(id, { ...body, id });
      return made.get(id);
    }),
    get: vi.fn(async ({ id }: { id: string }) => made.get(id)),
    update: vi.fn(async ({ id, body }: { id: string; body: Record<string, unknown> }) => {
      if (state.fail) throw state.fail;
      return Object.assign(made.get(id)!, body);
    }),
    search: vi.fn(async ({ options }: { options: { external_reference: string } }) => ({ results: [...made.values()].filter((item) => item.external_reference === options.external_reference) })),
  };
});
vi.mock("../payments/mercadopago.client", () => ({
  mpPaymentApi: mp,
  mpSubscriptionApi: plans,
  mpInvoiceApi: {
    get: async ({ id }: { id: string }) => plans.invoices.find((item) => item.id === id),
    search: async ({ options }: { options: { preapproval_id: string } }) => ({ results: plans.invoices.filter((item) => item.preapproval_id === options.preapproval_id) }),
  },
}));

/** Gerador de mentira: o título sai da receita. `fail` recusa o próximo; `slow` segura até o teste soltar. */
const maker = vi.hoisted(() => ({ fail: null as Error | null, slow: null as Promise<void> | null, orders: [] as Record<string, any>[] })); // eslint-disable-line @typescript-eslint/no-explicit-any
vi.mock("../studio/maker", () => ({
  makeFile: async (order: { slug: string; recipe: { design?: { text?: string } } }) => {
    maker.orders.push(order);
    await maker.slow;
    if (maker.fail) throw maker.fail;
    const title = order.recipe.design?.text ?? order.slug;
    return { modelName: "Topo de bolo", title, fileName: "topo.3mf", summary: "1 objeto, 2 cores", caution: "", bytes: new TextEncoder().encode(`arquivo ${title}`) };
  },
}));

type Json = any; // eslint-disable-line @typescript-eslint/no-explicit-any
interface Reply {
  status: number;
  body: Json;
}

describe.skipIf(!url)("painel próprio", () => {
  let server: Server;
  let base = "";
  const token: Record<string, string> = {};
  const id: Record<string, string> = {};

  async function call(who: string | null, method: string, path: string, body?: unknown): Promise<Reply> {
    const res = await fetch(base + path, {
      method,
      headers: {
        "content-type": "application/json",
        ...(who ? { authorization: `Bearer ${token[who]}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    const info = res.headers.get(STUDIO_FILE_HEADER);
    if (info) return { status: res.status, body: { ...JSON.parse(decodeURIComponent(info)), file: text } };
    return { status: res.status, body: text ? JSON.parse(text) : null };
  }

  /** Prefixo da API para cada pessoa: a loja usa a raiz, os outros usam /painel. */
  const root = (who: string) => (who === "loja" ? "" : "/painel");

  beforeAll(async () => {
    db.setOptions({ migrations: [] });
    await db.initialize();
    await db.query(`DROP SCHEMA public CASCADE`);
    await db.query(`CREATE SCHEMA public`);
    // Pela linha de comando, como no deploy.
    execFileSync("pnpm", ["migration:run"], { env: { ...process.env, DATABASE_URL: url }, stdio: "pipe" });
    installDataScope(db);
    await runInScope(null, async () => {
      for (const who of ["loja", "ana", "bia", "cliente"]) {
        const repo = db.getRepository(User);
        const user = await repo.save(
          repo.create({ name: who, email: `${who}@teste.local`, role: who === "loja" ? "admin" : "customer" }),
        );
        id[who] = user.id;
        token[who] = (await issueTokens(user)).accessToken;
      }
    });
    server = createApp().listen(0);
    await new Promise((ready) => server.once("listening", ready));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    for (const who of ["ana", "bia"]) {
      expect((await call("loja", "POST", `/admin/access/${id[who]}/panel`)).status).toBe(200);
    }
  }, 60_000);

  afterAll(async () => {
    server?.close();
    if (db.isInitialized) await db.destroy();
  });

  const supplier = (name: string) => ({ name, contactName: null, phone: null, email: null, notes: null, active: true });
  const filament = (brand: string, supplierId: string | null = null) => ({
    brand,
    material: "PLA",
    color: "Preto",
    colorHex: "#000000",
    spoolWeightGrams: 1000,
    remainingWeightGrams: 1000,
    costPerSpool: 100,
    lowStockThresholdGrams: 150,
    supplierId,
    notes: null,
    active: true,
  });
  const product = (name: string) => ({
    name,
    category: "decor",
    description: "Peça de teste",
    price: 10,
    material: "PLA",
    images: [],
    colors: ["#000000"],
    specs: {},
    sku: "IGUAL-1",
    stock: 1,
    emoji: "📦",
  });

  it("toda tabela tem RLS e política, menos a de migrations", async () => {
    const open = await runInScope(null, () =>
      db.query(`SELECT c.relname FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r'
                AND c.relname <> 'migrations'
                AND (NOT c.relrowsecurity OR NOT EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid))`),
    );
    expect(open).toEqual([]);
  });

  it("consulta sem escopo falha em vez de ver tudo", async () => {
    await expect(db.query("SELECT 1")).rejects.toThrow(/escopo/);
  });

  it("só entra quem foi liberado, e o painel não vira admin da loja", async () => {
    expect((await call(null, "GET", "/painel/filaments")).status).toBe(401);
    expect((await call("cliente", "GET", "/painel/filaments")).status).toBe(403);
    expect((await call("loja", "GET", "/painel/filaments")).status).toBe(403);
    for (const path of ["/filaments", "/admin/customers", "/admin/dashboard", "/admin/access", "/quotes", "/admin/consignment/stores"]) {
      expect((await call("ana", "GET", path)).status, path).toBe(403);
    }
    for (const path of ["/admin/customers", "/admin/dashboard", "/admin/access", "/orders", "/quotes", "/coupons", "/bling/import-orders"]) {
      expect((await call("ana", "GET", `/painel${path}`)).status, path).toBe(404);
    }
    expect((await call("ana", "POST", `/admin/access/${id.cliente}/panel`)).status).toBe(403);
    expect((await call("ana", "PUT", "/settings", {})).status).toBe(403);
  });

  it("cada um só lê, altera e apaga o que é seu, em toda rota de gestão", async () => {
    const rows: Record<string, Record<string, Json>> = {};
    for (const who of ["loja", "ana", "bia"]) {
      const r = root(who);
      const make = async (path: string, body: unknown): Promise<Json> => {
        const reply = await call(who, "POST", r + path, body);
        expect(reply.status, `${who} ${path} ${JSON.stringify(reply.body)}`).toBe(201);
        return reply.body;
      };
      const categories = (await call(who, "GET", `${r}/expense-categories`)).body as Json[];
      expect(categories).toHaveLength(17);
      const cat = (target: string) => categories.find((c) => c.target === target).id;
      const sup = await make("/suppliers", supplier(`Fornecedor ${who}`));
      const fil = await make("/filaments", filament(`Marca ${who}`, sup.id));
      const printer = await make("/printers", { name: `Impressora ${who}`, wattage: 150 });
      const supply = await make("/supplies", { name: `Caixa ${who}`, categoryId: cat("supply"), unit: "un", quantityOnHand: 5, avgUnitCost: 1, lowStockThreshold: 1 });
      const asset = await make("/assets", { name: `Ativo ${who}`, categoryId: cat("asset"), printerId: printer.id, acquiredAt: "2026-01-10", acquisitionCost: 1200, salvageValue: 0, usefulLifeMonths: 60, expectedHoursPerMonth: 100 });
      const recurring = await make("/recurring-expenses", { name: `Aluguel ${who}`, categoryId: cat("none"), amount: 100, period: "monthly", startDate: "2026-01-01" });
      const expense = await make("/expenses", { description: `Gasto ${who}`, categoryId: cat("none"), amount: 50, incurredAt: "2026-11-10" });
      const job = await make("/print-jobs", { label: `Print ${who}`, printerId: printer.id, filamentId: fil.id });
      const purchase = await make("/purchase-orders", { supplierId: sup.id, purchasedAt: "2026-11-05", items: [{ categoryId: cat("filament"), filamentId: fil.id, quantity: 1, unit: "un", totalCost: 90 }] });
      const prod = await make("/products", product("Vaso igual"));
      rows[who] = {
        "/suppliers": sup, "/filaments": fil, "/printers": printer, "/supplies": supply, "/assets": asset,
        "/recurring-expenses": recurring, "/expenses": expense, "/print-jobs": job, "/purchase-orders": purchase, "/products": prod,
      };
      expect(prod.slug).toBe("vaso-igual");
    }

    for (const who of ["loja", "ana", "bia"]) {
      for (const [path, own] of Object.entries(rows[who])) {
        const query = path === "/expenses" ? "?from=2026-01-01&to=2026-12-31" : "?includeInactive=true";
        const list = (await call(who, "GET", root(who) + path + query)).body as Json[];
        const ids = list.map((row) => row.id);
        expect(ids, `${who} ${path}`).toContain(own.id);
        for (const other of ["loja", "ana", "bia"].filter((o) => o !== who)) {
          expect(ids, `${who} vê ${path} de ${other}`).not.toContain(rows[other][path].id);
          const target = `${root(who)}${path}/${rows[other][path].id}`;
          const before = JSON.stringify(rows[other][path]);
          for (const method of ["PUT", "DELETE"]) {
            const reply = await call(who, method, target, { ...own });
            expect([400, 404], `${who} ${method} ${path} de ${other}: ${reply.status}`).toContain(reply.status);
          }
          const list2 = (await call(other, "GET", root(other) + path + query)).body as Json[];
          const after = list2.find((row) => row.id === rows[other][path].id);
          expect(JSON.stringify({ ...after, updatedAt: 0 })).toBe(JSON.stringify({ ...JSON.parse(before), updatedAt: 0 }));
        }
      }
    }

    // Recebimento, fechamento do mês e relatório andam em transação e em consulta montada à mão.
    const a = rows.ana;
    expect((await call("ana", "PATCH", `/painel/purchase-orders/${a["/purchase-orders"].id}/status`, { status: "received" })).status).toBe(200);
    expect((await call("ana", "POST", "/painel/expenses/post-month", { month: "2026-11" })).body.recurring).toBe(1);
    const report = async (who: string) =>
      (await call(who, "GET", `${root(who)}/admin/reports/profit-loss?from=2026-11-01&to=2026-11-30`)).body.totalExpenses as number;
    expect(await report("bia")).toBe(50);
    expect(await report("loja")).toBe(50);
    expect(await report("ana")).toBeGreaterThan(150);

    // Referência para registro dos outros é recusada, mesmo sabendo o id.
    const stolen = await call("ana", "POST", "/painel/filaments", filament("Marca X", rows.loja["/suppliers"].id));
    expect(stolen.status).toBe(400);
    expect(JSON.stringify(stolen.body)).not.toContain("Fornecedor loja");
  });

  it("no banco, nem consulta sem filtro alcança o dos outros", async () => {
    const tables: { relname: string; owned: boolean }[] = await runInScope(null, () =>
      db.query(`SELECT c.relname, EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'owner_id') AS owned
                FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r' AND c.relname <> 'migrations'`),
    );
    expect(tables.filter((t) => t.owned)).toHaveLength(17);
    for (const { relname, owned } of tables) {
      const seen = await runInScope(id.ana, () =>
        db.query(owned ? `SELECT count(*)::int AS n FROM "${relname}" WHERE owner_id IS DISTINCT FROM $1` : `SELECT count(*)::int AS n FROM "${relname}" WHERE $1::uuid IS NOT NULL`, [id.ana]),
      );
      expect(seen[0].n, relname).toBe(0);
    }
    const [, changed] = await runInScope(id.ana, () => db.query(`UPDATE suppliers SET notes = 'x' WHERE name <> 'Fornecedor ana'`));
    expect(changed).toBe(0);
    await expect(
      runInScope(id.ana, () => db.query(`INSERT INTO suppliers (name, owner_id) VALUES ('Intruso', NULL)`)),
    ).rejects.toThrow(/row-level security/);
  });

  it("a vitrine só mostra produto da loja", async () => {
    for (const who of [null, "ana"]) {
      const list = (await call(who, "GET", "/products?includeInactive=true")).body as Json[];
      expect(list).toHaveLength(1);
    }
  });

  it("configuração é separada", async () => {
    const before = (await call("bia", "GET", "/settings")).body;
    const mine = (await call("ana", "GET", "/painel/settings")).body;
    expect((await call("ana", "PUT", "/painel/settings", { ...mine, storeName: "Loja da Ana", laborCostPerHour: 77 })).status).toBe(200);
    expect((await call("bia", "GET", "/settings")).body).toEqual(before);
    expect((await call("bia", "GET", "/painel/settings")).body.laborCostPerHour).not.toBe(77);
    expect((await call("ana", "GET", "/painel/settings")).body.laborCostPerHour).toBe(77);
  });

  it("requisições simultâneas não trocam de escopo", async () => {
    const people = ["loja", "ana", "bia"];
    const replies = await Promise.all(
      Array.from({ length: 150 }, (_, i) => people[i % 3]).map(async (who) => ({
        who,
        names: ((await call(who, "GET", `${root(who)}/suppliers?includeInactive=true`)).body as Json[]).map((s) => s.name),
      })),
    );
    for (const { who, names } of replies) expect(names).toEqual([`Fornecedor ${who}`]);
  });

  it("tirar o acesso vale na hora e guarda os dados", async () => {
    expect((await call("loja", "DELETE", `/admin/access/${id.bia}/panel`)).status).toBe(200);
    expect((await call("bia", "GET", "/painel/suppliers")).status).toBe(403);
    expect((await call("loja", "POST", `/admin/access/${id.bia}/panel`)).status).toBe(200);
    expect((await call("bia", "GET", "/painel/suppliers")).body).toHaveLength(1);
    expect((await call("bia", "GET", "/painel/expense-categories")).body).toHaveLength(17);
  });

  it("admin não tira o próprio admin, e o de outra pessoa vira painel vazio", async () => {
    expect((await call("loja", "DELETE", `/admin/access/${id.loja}/admin`)).status).toBe(400);
    await runInScope(null, () => db.query(`UPDATE users SET role = 'admin' WHERE id = $1`, [id.cliente]));
    const reply = await call("loja", "DELETE", `/admin/access/${id.cliente}/admin`);
    expect(reply.body.role).toBe("customer");
    expect((await call("cliente", "GET", "/painel/suppliers")).body).toEqual([]);
    expect((await call("loja", "POST", `/admin/access/${randomUUID()}/panel`)).status).toBe(404);
  });

  describe("downloads e créditos do estúdio", () => {
    const recipe = (value: unknown) => deflateRawSync(JSON.stringify(value)).toString("base64url");
    const file = (text: string, more: object = {}) => ({
      slug: "topo-de-bolo",
      data: recipe({ design: { text }, ...more }),
      material: "petg",
      thumb: null,
    });
    const charge = async (creditsEnabled: boolean) => {
      const { body } = await call("loja", "GET", "/settings");
      expect((await call("loja", "PUT", "/settings", { ...body, creditsEnabled })).status).toBe(200);
    };
    const balance = async (who: string) => (await call(who, "GET", "/studio/me")).body.balance;

    it("sem login não entra, e receita que não é um desenho é recusada", async () => {
      expect((await call(null, "GET", "/studio/downloads")).status).toBe(401);
      expect((await call(null, "POST", `/studio/downloads/${randomUUID()}/file`, { material: "petg" })).status).toBe(401);
      expect((await call("ana", "POST", "/studio/downloads", { ...file("x"), data: "lixo" })).status).toBe(400);
      expect((await call("ana", "POST", "/studio/downloads", { ...file("x"), thumb: "javascript:alert(1)" })).status).toBe(400);
    });

    it("com a cobrança desligada, registra sem cobrar", async () => {
      const done = await call("ana", "POST", "/studio/downloads", file("livre"));
      expect(done).toMatchObject({ status: 201, body: { charged: 0, balance: 0, fileName: "topo.3mf", file: "arquivo livre" } });
      const list = (await call("ana", "GET", "/studio/downloads")).body;
      expect(list).toMatchObject({ total: 1, items: [{ title: "livre", summary: "1 objeto, 2 cores", sizeBytes: 13, credits: 0 }] });
      expect(list.items[0].data).toBeUndefined();
      expect((await call("ana", "GET", `/studio/downloads/${list.items[0].id}`)).body.data).toBe(file("livre").data);
      // Sem conta também baixa, e não fica guardado em lugar nenhum.
      expect(await call(null, "POST", "/studio/downloads", file("visita"))).toMatchObject({ status: 201, body: { charged: 0, balance: null, file: "arquivo visita" } });
      const [{ saved }] = await runInScope(null, () => db.query(`SELECT COUNT(*)::int AS saved FROM studio_downloads`));
      expect(saved).toBe(1);
    });

    it("entrada vencida não passa por visita, e modelo que não existe é recusado", async () => {
      token.vencida = "x.y.z";
      expect((await call("vencida", "POST", "/studio/downloads", file("x"))).status).toBe(401);
      expect((await call("ana", "POST", "/studio/downloads", { ...file("x"), slug: "nao-existe" })).status).toBe(404);
    });

    it("cada conta só vê e apaga o que é dela", async () => {
      const mine = (await call("ana", "GET", "/studio/downloads")).body.items[0].id;
      expect((await call("bia", "GET", "/studio/downloads")).body.total).toBe(0);
      expect((await call("bia", "GET", `/studio/downloads/${mine}`)).status).toBe(404);
      expect((await call("bia", "DELETE", `/studio/downloads/${mine}`)).status).toBe(404);
      expect((await call("bia", "POST", `/studio/downloads/${mine}/file`, { material: "petg" })).status).toBe(404);
      expect((await call("ana", "POST", `/studio/downloads/${mine}/file`, { material: "pla" })).body).toMatchObject({ charged: 0, file: "arquivo livre" });
      expect(maker.orders.at(-1)).toMatchObject({ slug: "topo-de-bolo", material: "pla", product: { slug: "topo-de-bolo" } });
      expect((await call("ana", "GET", "/studio/downloads/nao-e-id")).status).toBe(404);
      expect((await call("ana", "DELETE", `/studio/downloads/${mine}`)).status).toBe(204);
    });

    it("filtra a estante por origem e por nome, sem ligar para acento", async () => {
      const save = (slug: string, title: string) => call("ana", "POST", "/studio/downloads", { ...file(title), slug });
      await save("topo-de-bolo", "Topo João");
      await save("pronto/trio-de-vasos", "Trio de vasos");
      await save("kit/festa", "Festa 100%");
      // Peça de teste e ferramenta da Oficina não vão para a estante.
      expect((await save("teste/cubo", "Cubo")).body).toMatchObject({ charged: 0, balance: null });
      expect((await save("ferramenta/gaveta", "Gaveta")).body).toMatchObject({ charged: 0, balance: null });
      const list = async (query: string, who = "ana") => (await call(who, "GET", `/studio/downloads?${query}`)).body;
      const ids = (await list("")).items.map((item: Json) => item.id);
      expect(await list("")).toMatchObject({ total: 3, kinds: { modelos: 1, colecoes: 1, kits: 1 } });
      expect(await list("tipo=colecoes")).toMatchObject({ total: 1, items: [{ title: "Trio de vasos" }], kinds: { modelos: 1 } });
      expect(await list("busca=joao")).toMatchObject({ total: 1, items: [{ title: "Topo João" }] });
      expect((await list("busca=JO%C3%83O&tipo=kits")).total).toBe(0);
      expect((await list("busca=%25")).total).toBe(1);
      expect(await list("busca=joao", "bia")).toMatchObject({ total: 0, kinds: { modelos: 0 } });
      for (const id of ids) expect((await call("ana", "DELETE", `/studio/downloads/${id}`)).status).toBe(204);
    });

    it("só o admin dá créditos, e o saldo não fica negativo", async () => {
      expect((await call("ana", "POST", `/studio/credits/${id.ana}`, { amount: 5 })).status).toBe(403);
      expect((await call("loja", "POST", `/studio/credits/${id.ana}`, { amount: 5 })).body.balance).toBe(5);
      expect((await call("loja", "POST", `/studio/credits/${id.ana}`, { amount: -6 })).status).toBe(400);
      expect((await call("loja", "POST", `/studio/credits/${id.ana}`, { amount: 0 })).status).toBe(400);
      expect(await balance("ana")).toBe(5);
      expect(await balance("bia")).toBe(0);
    });

    it("ligada, o primeiro arquivo é grátis: um por conta, e só o de uma peça", async () => {
      // O que saiu com a cobrança desligada não conta.
      expect((await call("ana", "GET", "/studio/me")).body.firstFree).toBe(false);
      await charge(true);
      expect((await call("ana", "GET", "/studio/me")).body).toMatchObject({ firstFree: true, member: false });
      expect((await call("loja", "GET", "/studio/me")).body.firstFree).toBe(false);
      expect((await call("bia", "POST", "/studio/downloads", file("lista", { names: "Ana\nBia" }))).status).toBe(402);
      // O que não foi gerado não gasta o presente.
      maker.fail = new HttpError(422, "O desenho está vazio.");
      expect((await call("ana", "POST", "/studio/downloads", file("vazio"))).status).toBe(422);
      maker.fail = null;
      expect((await call("ana", "POST", "/studio/downloads", file("estreia"))).body).toMatchObject({ charged: 0, first: true, balance: 5 });
      expect((await call("ana", "POST", "/studio/downloads", file("estreia"))).body).toMatchObject({ charged: 0, first: false, balance: 5 });
      const { entries, firstFree } = (await call("ana", "GET", "/studio/me")).body;
      expect(firstFree).toBe(false);
      expect(entries[0]).toMatchObject({ kind: "first", amount: 0, note: "estreia" });
      // Apagar da estante não devolve o presente.
      const { items } = (await call("ana", "GET", "/studio/downloads?busca=estreia")).body;
      expect((await call("ana", "DELETE", `/studio/downloads/${items[0].id}`)).status).toBe(204);
      expect((await call("ana", "GET", "/studio/me")).body.firstFree).toBe(false);
    });

    it("ligada, cobra 1 por arquivo e 3 por lista; o mesmo arquivo de novo não custa", async () => {
      expect((await call("ana", "POST", "/studio/downloads", file("um"))).body).toMatchObject({ charged: 1, first: false, balance: 4 });
      expect((await call("ana", "POST", "/studio/downloads", file("um"))).body).toMatchObject({ charged: 0, balance: 4 });
      expect((await call("ana", "POST", "/studio/downloads", file("lista", { names: "Ana\nBia" }))).body).toMatchObject({ charged: 3, balance: 1 });
      expect((await call("ana", "POST", "/studio/downloads", file("planilha", { names: "Ana;Rosa;Palmeiras" }))).body).toMatchObject({ charged: 1, balance: 0 });
      const broke = await call("ana", "POST", "/studio/downloads", file("dois"));
      expect(broke.status).toBe(402);
      expect(broke.body.message).toContain("1 crédito");
      expect((await call("loja", "POST", "/studio/downloads", file("admin"))).body.charged).toBe(0);
    });

    it("ligada, sem crédito ou sem conta o gerador nem é chamado", async () => {
      const before = maker.orders.length;
      expect((await call("ana", "POST", "/studio/downloads", file("tres"))).body.file).toBeUndefined();
      const stranger = await call(null, "POST", "/studio/downloads", file("tres"));
      expect(stranger.status).toBe(401);
      expect(stranger.body.file).toBeUndefined();
      expect(maker.orders.length).toBe(before);
      // O que já foi pago sai de novo com o saldo zerado, e a peça de teste e a Oficina são de todos.
      expect((await call("ana", "POST", "/studio/downloads", file("um"))).body).toMatchObject({ charged: 0, file: "arquivo um" });
      expect((await call(null, "POST", "/studio/downloads", { ...file("x"), slug: "teste/cubo" })).status).toBe(201);
      expect((await call(null, "POST", "/studio/downloads", { ...file("x"), slug: "ferramenta/etiqueta" })).status).toBe(201);
    });

    it("o que não foi gerado ou não foi esperado não é cobrado", async () => {
      await call("loja", "POST", `/studio/credits/${id.ana}`, { amount: 1 });
      maker.fail = new HttpError(422, "O desenho está vazio.");
      expect(await call("ana", "POST", "/studio/downloads", file("vazio"))).toMatchObject({ status: 422, body: { message: "O desenho está vazio." } });
      maker.fail = null;
      expect(await balance("ana")).toBe(1);

      let release = () => {};
      maker.slow = new Promise((done) => (release = done));
      const stop = new AbortController();
      const count = maker.orders.length;
      const left = fetch(`${base}/studio/downloads`, { method: "POST", signal: stop.signal, headers: { "content-type": "application/json", authorization: `Bearer ${token.ana}` }, body: JSON.stringify(file("desistiu")) }).catch(() => "saiu");
      await vi.waitFor(() => expect(maker.orders.length).toBe(count + 1));
      stop.abort();
      expect(await left).toBe("saiu");
      await new Promise((done) => setTimeout(done, 100));
      release();
      maker.slow = null;
      await new Promise((done) => setTimeout(done, 100));
      expect(await balance("ana")).toBe(1);
      await call("loja", "POST", `/studio/credits/${id.ana}`, { amount: -1 });
    });

    it("dois pedidos ao mesmo tempo não gastam o mesmo crédito nem repetem o arquivo grátis", async () => {
      await call("loja", "POST", `/studio/credits/${id.bia}`, { amount: 2 });
      const replies = await Promise.all(["a", "b", "c", "d", "e"].map((text) => call("bia", "POST", "/studio/downloads", file(text))));
      expect(replies.map((reply) => reply.status).sort()).toEqual([201, 201, 201, 402, 402]);
      expect(replies.filter((reply) => reply.body.first)).toHaveLength(1);
      expect(await balance("bia")).toBe(0);
      await charge(false);
    });

    const buy = (who: string | null, body: Json) => call(who, "POST", "/studio/purchases", body);
    const look = async (who: string, purchase: string) => (await call(who, "GET", `/studio/purchases/${purchase}`)).body;
    const notify = (payment: string) => call(null, "POST", "/webhooks/mercadopago", { type: "payment", data: { id: payment } });
    const charged = (purchase: string) => [...mp.charges.values()].find((item) => item.external_reference === purchase)!;
    const card = { token: "token-de-teste", paymentMethodId: "master", document: { type: "CPF", number: "12345678909" } };

    it("com a cobrança desligada não vende crédito, e o preço não vem da tela", async () => {
      expect((await buy(null, { pack: "10" })).status).toBe(401);
      expect((await buy("ana", { pack: "10" })).status).toBe(409);
      expect((await buy("ana", { pack: "999" })).status).toBe(400);
      expect(mp.create).not.toHaveBeenCalled();
      await charge(true);
      expect((await buy("ana", { pack: "30", price: 0.01, amount: 0.01 })).body.amount).toBe(47.9);
      expect(mp.create.mock.calls[0][0].body.transaction_amount).toBe(47.9);
    });

    it("Pix: o crédito entra uma vez só, mesmo com avisos repetidos ao mesmo tempo", async () => {
      const before = await balance("ana");
      const { status, body } = await buy("ana", { pack: "10" });
      expect(status).toBe(201);
      expect(body).toMatchObject({ credits: 10, amount: 17.9, method: "pix", status: "pending", problem: null });
      expect(body.pixCode).toMatch(/^pix-/);
      // Pedir de novo devolve o mesmo Pix.
      expect((await buy("ana", { pack: "10" })).body.id).toBe(body.id);
      expect(await balance("ana")).toBe(before);
      expect((await call("bia", "GET", `/studio/purchases/${body.id}`)).status).toBe(404);

      const payment = charged(body.id);
      payment.status = "approved";
      const replies = await Promise.all([...Array(4)].map(() => notify(String(payment.id))));
      expect(replies.map((reply) => reply.status)).toEqual([200, 200, 200, 200]);
      expect(await look("ana", body.id)).toMatchObject({ status: "approved", pixCode: null });
      expect(await balance("ana")).toBe(before + 10);
      const { entries } = (await call("ana", "GET", "/studio/me")).body;
      expect(entries[0]).toMatchObject({ amount: 10, kind: "purchase", note: "Pacote de 10 créditos, Pix" });

      // Aviso atrasado não desfaz; devolução tira.
      payment.status = "in_process";
      await notify(String(payment.id));
      expect(await balance("ana")).toBe(before + 10);
      payment.status = "refunded";
      await notify(String(payment.id));
      await notify(String(payment.id));
      expect(await balance("ana")).toBe(before);
      expect((await look("ana", body.id)).status).toBe("refunded");
    });

    it("sem o aviso do Mercado Pago, a própria tela descobre que foi pago", async () => {
      const before = await balance("bia");
      const { body } = await buy("bia", { pack: "10" });
      charged(body.id).status = "approved";
      expect((await look("bia", body.id)).status).toBe("approved");
      expect(await balance("bia")).toBe(before + 10);
      // Fechou a tela: abrir qualquer página do estúdio confere as compras em aberto.
      const later = (await buy("bia", { pack: "10" })).body;
      charged(later.id).status = "approved";
      await balance("bia");
      await vi.waitFor(async () => expect(await balance("bia")).toBe(before + 20));
    });

    it("valor pago diferente do pacote não libera crédito", async () => {
      const before = await balance("bia");
      const { body } = await buy("bia", { pack: "80" });
      Object.assign(charged(body.id), { status: "approved", transaction_amount: 1 });
      expect((await look("bia", body.id)).status).toBe("pending");
      expect(await balance("bia")).toBe(before);
    });

    it("cartão: aprovado entra na hora; recusado explica e não dá crédito", async () => {
      const before = await balance("ana");
      expect((await buy("ana", { pack: "10", card: { ...card, document: { type: "CPF", number: "123" } } })).status).toBe(400);
      Object.assign(mp.state, { next: "rejected", detail: "cc_rejected_insufficient_amount" });
      const no = (await buy("ana", { pack: "10", card })).body;
      expect(no).toMatchObject({ status: "rejected", problem: "O cartão não tem limite para esta compra." });
      expect(await balance("ana")).toBe(before);
      Object.assign(mp.state, { next: "approved", detail: "accredited" });
      expect((await buy("ana", { pack: "10", card })).body).toMatchObject({ status: "approved", method: "card" });
      expect(await balance("ana")).toBe(before + 10);
      expect(mp.create.mock.calls.at(-1)![0].body).toMatchObject({ token: card.token, installments: 1, transaction_amount: 17.9 });
    });

    it("cobrança que falha: recusada fecha a compra; sem resposta, acha o pagamento depois", async () => {
      const before = await balance("bia");
      mp.state.fail = { status: 400, message: "invalid token" };
      expect((await buy("bia", { pack: "30", card })).status).toBe(502);
      mp.state.fail = new Error("timeout");
      expect((await buy("bia", { pack: "30", card })).status).toBe(504);
      mp.state.fail = null;
      const [lost] = await runInScope(null, () => db.query(`SELECT id FROM credit_purchases WHERE user_id = $1 AND status = 'pending' AND mp_payment_id IS NULL`, [id.bia]));
      mp.charges.set("7777", { id: "7777", status: "approved", external_reference: lost.id, transaction_amount: 47.9 });
      expect((await look("bia", lost.id)).status).toBe("approved");
      expect(await balance("bia")).toBe(before + 30);
      await charge(false);
      Object.assign(mp.state, { next: "pending", detail: "" });
    });

    const join = (who: string, plan: string, cycle = "month", over: Json = {}) => call(who, "POST", "/studio/subscription", { plan, cycle, card, ...over });
    const mine = async (who: string) => (await call(who, "GET", "/studio/subscription")).body;
    const account = async (who: string) => (await call(who, "GET", "/studio/me")).body;
    /** Uma cobrança da assinatura mais nova, avisada pelo Mercado Pago. */
    async function bill(sub: Json, amount: number, status = "approved", detail = "accredited") {
      const id = `inv-${plans.invoices.length + 1}`;
      plans.invoices.push({ id, preapproval_id: sub.id, transaction_amount: amount, status: "processed", debit_date: new Date(Date.now() + plans.invoices.length).toISOString(), payment: { id: `9${id}`, status, status_detail: detail } });
      await call(null, "POST", "/webhooks/mercadopago", { type: "subscription_authorized_payment", data: { id } });
      return plans.invoices.at(-1)!;
    }
    const newest = () => [...plans.made.values()].at(-1)!;
    /** Faz o tempo passar para a assinatura da pessoa. */
    const rewind = (who: string, by: string) =>
      runInScope(null, () => db.query(`UPDATE credit_subscriptions SET period_start = period_start - $2::interval, period_end = period_end - $2::interval WHERE user_id = $1 AND status <> 'ended'`, [id[who], by]));
    /** Zera a conta para o teste começar do nada, já sem o arquivo grátis. */
    const clear = (who: string) => runInScope(null, async () => { await db.query(`DELETE FROM credit_subscriptions WHERE user_id = $1`, [id[who]]); await db.query(`DELETE FROM credit_entries WHERE user_id = $1`, [id[who]]); await db.query(`INSERT INTO credit_entries (user_id, amount, kind, note) VALUES ($1, 0, 'first', '')`, [id[who]]); });

    it("plano: não vende com a cobrança desligada; o valor é o da tabela; os créditos esperam a cobrança passar", async () => {
      await clear("ana");
      expect((await join("ana", "bobina")).status).toBe(409);
      await charge(true);
      expect((await join("ana", "gratis")).status).toBe(400);
      expect((await call("ana", "POST", "/studio/subscription", { plan: "bobina", cycle: "month" })).status).toBe(400);
      const { status, body } = await join("ana", "bobina", "month", { amount: 1, price: 1 });
      expect(status).toBe(201);
      expect(body).toMatchObject({ plan: "bobina", cycle: "month", credits: 40, amount: 39.9, status: "pending", until: null });
      expect(newest()).toMatchObject({ card_token_id: card.token, status: "authorized", auto_recurring: { frequency: 1, frequency_type: "months", transaction_amount: 39.9, currency_id: "BRL" } });
      expect((await account("ana")).balance).toBe(0);
      expect((await join("ana", "fabrica")).status).toBe(409);
      expect(await mine("bia")).toBeNull();

      const paid = await bill(newest(), 39.9);
      await Promise.all([...Array(4)].map(() => call(null, "POST", "/webhooks/mercadopago", { type: "subscription_authorized_payment", data: { id: paid.id } })));
      expect(await account("ana")).toMatchObject({ balance: 40, subscription: { status: "active", left: 40, late: false } });
    });

    it("plano: gasta primeiro o do plano, sobra até um mês, e o comprado não vence", async () => {
      await call("loja", "POST", `/studio/credits/${id.ana}`, { amount: 5, note: "presente" });
      expect((await call("ana", "POST", "/studio/downloads", file("chaveiro", { text: "plano 1" }))).body.balance).toBe(44);
      expect((await account("ana")).subscription.left).toBe(39);
      // Mês seguinte pago: passam os 39 e entram 40.
      await rewind("ana", "1 month");
      await bill(newest(), 39.9);
      expect(await account("ana")).toMatchObject({ balance: 84, subscription: { left: 79 } });
      // Outro mês sem gastar: só 40 passam.
      await rewind("ana", "1 month");
      await bill(newest(), 39.9);
      expect(await account("ana")).toMatchObject({ balance: 85, subscription: { left: 80 } });
      // Renovação que não vem: espera uns dias e depois vence só o que é do plano.
      await rewind("ana", "1 month 3 days");
      expect(await account("ana")).toMatchObject({ balance: 85, subscription: { late: true } });
      await bill(newest(), 39.9, "rejected", "cc_rejected_insufficient_amount");
      expect((await mine("ana")).problem).toBe("O cartão não tem limite para esta compra.");
      await rewind("ana", "10 days");
      expect((await account("ana")).balance).toBe(5);
      // Pagou depois: volta a valer a partir de agora.
      await bill(newest(), 39.9);
      expect(await account("ana")).toMatchObject({ balance: 45, subscription: { status: "active", late: false, problem: null } });
    });

    it("plano: a troca vale na cobrança seguinte; cancelar mantém o que foi pago até o fim", async () => {
      expect((await call("ana", "PATCH", "/studio/subscription", { plan: "fabrica" })).body).toMatchObject({ plan: "bobina", nextPlan: "fabrica" });
      expect(newest().auto_recurring.transaction_amount).toBe(139.9);
      expect((await call("ana", "PATCH", "/studio/subscription", { plan: "bobina" })).body.nextPlan).toBeNull();
      await call("ana", "PATCH", "/studio/subscription", { plan: "fabrica" });
      await rewind("ana", "1 month");
      await bill(newest(), 139.9);
      expect(await account("ana")).toMatchObject({ balance: 245, subscription: { plan: "fabrica", credits: 200, amount: 139.9, nextPlan: null } });

      plans.state.fail = new Error("timeout");
      expect((await call("ana", "DELETE", "/studio/subscription")).status).toBe(502);
      expect((await mine("ana")).status).toBe("active");
      plans.state.fail = null;
      expect((await call("ana", "DELETE", "/studio/subscription")).body).toMatchObject({ status: "cancelled", left: 240 });
      expect(newest().status).toBe("cancelled");
      expect((await call("ana", "DELETE", "/studio/subscription")).status).toBe(404);
      // Assinar outro com o anterior ainda valendo: nada do que sobrou se perde na virada.
      await join("ana", "camada");
      await bill(newest(), 19.9);
      expect(await account("ana")).toMatchObject({ balance: 260, subscription: { plan: "camada", left: 255 } });
      await call("ana", "DELETE", "/studio/subscription");
      await rewind("ana", "1 month");
      expect(await account("ana")).toMatchObject({ balance: 5, subscription: null });
    });

    it("coleção do mês: só quem assina baixa, e cancelado vale até o fim do que foi pago", async () => {
      const editions = [
        { slug: "topo-de-bolo", name: "", month: "2000-01", occasion: "", day: "" },
        { slug: "chaveiro-de-nome", name: "", month: "2999-01", occasion: "", day: "" },
      ];
      CLUB_EDITIONS.push(...editions);
      try {
        await clear("bia");
        await call("loja", "POST", `/studio/credits/${id.bia}`, { amount: 5 });
        const refused = await call("bia", "POST", "/studio/downloads", file("clube"));
        expect(refused).toMatchObject({ status: 402, body: { message: expect.stringContaining("só para quem assina") } });
        expect((await call(null, "POST", "/studio/downloads", file("clube"))).status).toBe(401);
        // Ainda não abriu: nem quem assina. O admin confere antes.
        expect((await call("bia", "POST", "/studio/downloads", { ...file("cedo"), slug: "chaveiro-de-nome" })).body.message).toContain("1º de janeiro");
        expect((await call("loja", "POST", "/studio/downloads", { ...file("cedo"), slug: "chaveiro-de-nome" })).status).toBe(201);

        await join("bia", "camada");
        expect((await call("bia", "POST", "/studio/downloads", file("clube"))).status).toBe(402);
        await bill(newest(), 19.9);
        expect((await account("bia")).member).toBe(true);
        expect((await call("bia", "POST", "/studio/downloads", file("clube"))).body).toMatchObject({ charged: 1, balance: 19 });
        await call("bia", "DELETE", "/studio/subscription");
        expect((await call("bia", "POST", "/studio/downloads", file("clube 2"))).body).toMatchObject({ charged: 1 });
        await rewind("bia", "1 month");
        expect((await account("bia")).member).toBe(false);
        expect((await call("bia", "POST", "/studio/downloads", file("clube 3"))).status).toBe(402);
        // O que já foi pago continua saindo.
        expect((await call("bia", "POST", "/studio/downloads", file("clube"))).body).toMatchObject({ charged: 0 });
        // Com a cobrança desligada não há como assinar: fica aberta.
        await charge(false);
        expect((await call(null, "POST", "/studio/downloads", file("clube"))).status).toBe(201);
        await charge(true);
      } finally {
        CLUB_EDITIONS.splice(-editions.length);
      }
    });

    it("plano anual: cobra uma vez e entrega todo mês", async () => {
      await clear("bia");
      await join("bia", "camada", "year");
      expect(newest().auto_recurring).toMatchObject({ frequency: 12, transaction_amount: 199 });
      await bill(newest(), 199);
      expect((await account("bia")).balance).toBe(15);
      await rewind("bia", "1 month");
      expect((await account("bia")).balance).toBe(30);
      // Três meses sem entrar: chegam todos, e a sobra continua limitada a um mês.
      await rewind("bia", "3 months");
      const { balance: total, entries } = await account("bia");
      expect(total).toBe(30);
      expect(entries.filter((item: Json) => item.kind === "plan")).toHaveLength(5);
      // Cancelado, o que foi pago continua chegando e não dá para assinar por cima.
      await call("bia", "DELETE", "/studio/subscription");
      expect((await join("bia", "fabrica")).status).toBe(409);
      await rewind("bia", "1 month");
      expect((await account("bia")).entries.filter((item: Json) => item.kind === "plan")).toHaveLength(6);
      await rewind("bia", "7 months");
      expect(await account("bia")).toMatchObject({ balance: 0, subscription: null });
    });

    it("plano: cartão recusado, resposta perdida, valor errado e devolução", async () => {
      await clear("bia");
      plans.state.fail = { status: 400, message: "cc_rejected" };
      expect((await join("bia", "bobina")).status).toBe(422);
      expect(await mine("bia")).toBeNull();
      // Dois cliques ao mesmo tempo: uma assinatura só.
      plans.state.fail = null;
      const twice = await Promise.all([join("bia", "bobina"), join("bia", "bobina")]);
      expect(twice.map(({ status }) => status).sort()).toEqual([201, 409]);
      // A resposta se perdeu, mas a assinatura nasceu: a tela acha pela referência.
      await runInScope(null, () => db.query(`UPDATE credit_subscriptions SET mp_id = NULL WHERE user_id = $1`, [id.bia]));
      await bill(newest(), 1);
      expect(await mine("bia")).toMatchObject({ status: "pending" });
      expect((await account("bia")).balance).toBe(0);
      const good = await bill(newest(), 39.9);
      expect(await account("bia")).toMatchObject({ balance: 40, subscription: { status: "active" } });
      await call("bia", "POST", "/studio/downloads", file("chaveiro", { text: "antes da devolução" }));
      // Devolvido: saem os créditos, o que foi gasto vira dívida e a assinatura para de cobrar.
      good.payment.status = "refunded";
      mp.charges.set("8888", { id: "8888", status: "refunded", external_reference: newest().external_reference, transaction_amount: 39.9 });
      await notify("8888");
      await notify("8888");
      expect(await account("bia")).toMatchObject({ balance: -1, subscription: null });
      // Devendo, ainda pega de novo o que já pagou.
      expect((await call("bia", "POST", "/studio/downloads", file("chaveiro", { text: "antes da devolução" }))).status).toBe(201);
      expect(newest().status).toBe("cancelled");
      await charge(false);
    });
  });
});
