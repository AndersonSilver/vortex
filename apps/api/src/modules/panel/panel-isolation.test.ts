import "reflect-metadata";
import { execFileSync } from "child_process";
import { randomUUID } from "crypto";
import type { Server } from "http";
import type { AddressInfo } from "net";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../../app";
import { installDataScope, runInScope } from "../../config/data-scope";
import { AppDataSource as db } from "../../config/data-source";
import { User } from "../../entities";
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
});
