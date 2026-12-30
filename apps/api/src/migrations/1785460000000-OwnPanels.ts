import { MigrationInterface, QueryRunner } from "typeorm";

/** Tabelas de gestão: cada linha tem dono. owner_id nulo é da loja. */
const OWNED = [
  "suppliers",
  "filaments",
  "filament_movements",
  "printers",
  "printer_maintenance_logs",
  "print_jobs",
  "supplies",
  "supply_movements",
  "assets",
  "expense_categories",
  "expense_entries",
  "recurring_expenses",
  "purchase_orders",
  "purchase_order_items",
  "products",
  "product_categories",
  "store_settings",
];

/** Tabelas só da loja: vitrine, vendas, contas e modelos do estúdio. */
const STORE_ONLY = [
  "users",
  "addresses",
  "bling_credentials",
  "cart_items",
  "coupons",
  "orders",
  "order_items",
  "payments",
  "custom_quote_requests",
  "consignment_stores",
  "consignment_stock",
  "consignment_movements",
  "consignment_payments",
  "consignment_requests",
  "consignment_request_items",
  "personalization_fonts",
  "personalization_colors",
  "personalized_products",
  "personalized_orders",
];

const ALL_TABLES = [...OWNED, ...STORE_ONLY];

/**
 * Painel próprio por pessoa. O isolamento é do banco (RLS): a API usa o papel vortex_app e informa
 * em app.owner de quem é a requisição ('loja' ou o id do usuário; ver config/data-scope.ts).
 *
 * Tabela nova precisa de GRANT para vortex_app, RLS e política, como abaixo. Sem o GRANT a API
 * recebe "permission denied", de propósito: tabela esquecida não vaza.
 */
export class OwnPanels1785460000000 implements MigrationInterface {
  name = "OwnPanels1785460000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" ADD "panel_enabled_at" TIMESTAMP`);

    // Papel vale para o servidor inteiro, então pode já existir por causa de outro banco.
    await queryRunner.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'vortex_app') THEN
          CREATE ROLE vortex_app NOLOGIN;
        END IF;
      END $$
    `);
    await queryRunner.query(`GRANT vortex_app TO CURRENT_USER`);
    await queryRunner.query(`GRANT USAGE ON SCHEMA public TO vortex_app`);

    await queryRunner.query(`
      CREATE FUNCTION app_owner() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT NULLIF(NULLIF(current_setting('app.owner', true), ''), 'loja')::uuid $$
    `);

    for (const table of OWNED) {
      // Sem ON DELETE: apagar a conta de quem tem painel tem que falhar, não passar os dados à loja.
      await queryRunner.query(
        `ALTER TABLE "${table}" ADD "owner_id" uuid DEFAULT app_owner() CONSTRAINT "FK_${table}_owner" REFERENCES "users"("id")`,
      );
      await queryRunner.query(`CREATE INDEX "IDX_${table}_owner" ON "${table}" ("owner_id")`);
      // Sem app.owner a comparação dá nulo e nenhuma linha passa.
      const mine = `CASE current_setting('app.owner', true) WHEN 'loja' THEN "owner_id" IS NULL ELSE "owner_id" = app_owner() END`;
      await queryRunner.query(`CREATE POLICY "own_rows" ON "${table}" TO vortex_app USING (${mine}) WITH CHECK (${mine})`);
    }
    for (const table of STORE_ONLY) {
      const store = `current_setting('app.owner', true) = 'loja'`;
      await queryRunner.query(`CREATE POLICY "store_only" ON "${table}" TO vortex_app USING (${store}) WITH CHECK (${store})`);
    }
    for (const table of ALL_TABLES) {
      await queryRunner.query(`ALTER TABLE "${table}" ENABLE ROW LEVEL SECURITY`);
      await queryRunner.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON "${table}" TO vortex_app`);
    }

    // Slug e SKU passam a ser únicos por dono: dois painéis podem ter o mesmo "vaso".
    await queryRunner.query(`DROP INDEX "IDX_464f927ae360106b783ed0b410"`);
    await queryRunner.query(`CREATE UNIQUE INDEX "UQ_products_owner_slug" ON "products" ("owner_id", "slug") NULLS NOT DISTINCT`);
    await queryRunner.query(`DROP INDEX "UQ_products_sku"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_products_owner_sku" ON "products" ("owner_id", "sku") NULLS NOT DISTINCT WHERE "sku" IS NOT NULL`,
    );
    await queryRunner.query(`DROP INDEX "IDX_product_categories_slug"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_product_categories_owner_slug" ON "product_categories" ("owner_id", "slug") NULLS NOT DISTINCT`,
    );

    // A checagem de chave estrangeira do Postgres ignora RLS: sem isto, um painel poderia gravar uma
    // referência a um registro de outra pessoa se soubesse o id. O gatilho lê pela política.
    await queryRunner.query(`
      CREATE FUNCTION check_visible_reference() RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE
        target uuid := (to_jsonb(NEW) ->> TG_ARGV[0])::uuid;
        found_id uuid;
      BEGIN
        IF target IS NULL THEN RETURN NEW; END IF;
        EXECUTE format('SELECT id FROM %I WHERE id = $1', TG_ARGV[1]) INTO found_id USING target;
        IF found_id IS NULL THEN
          RAISE EXCEPTION 'Referência inexistente em %.%', TG_TABLE_NAME, TG_ARGV[0] USING ERRCODE = 'foreign_key_violation';
        END IF;
        RETURN NEW;
      END $$
    `);
    const references: { tbl: string; col: string; ref: string }[] = await queryRunner.query(
      `SELECT c.conrelid::regclass::text AS tbl, a.attname AS col, c.confrelid::regclass::text AS ref
         FROM pg_constraint c
         JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
        WHERE c.contype = 'f' AND a.attname <> 'owner_id' AND c.conrelid = ANY ($1::regclass[])`,
      [OWNED],
    );
    for (const { tbl, col, ref } of references) {
      await queryRunner.query(
        `CREATE TRIGGER "visible_${col}" BEFORE INSERT OR UPDATE OF "${col}" ON ${tbl}
         FOR EACH ROW EXECUTE FUNCTION check_visible_reference('${col}', '${ref.replace(/"/g, "")}')`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Sem a coluna, os dados dos painéis cairiam no meio dos da loja. Só volta se não houver nenhum.
    for (const table of OWNED) {
      const [{ n }] = await queryRunner.query(`SELECT count(*)::int AS n FROM "${table}" WHERE "owner_id" IS NOT NULL`);
      if (n > 0) throw new Error(`Não dá para reverter: "${table}" tem ${n} linha(s) de painéis próprios.`);
    }
    await queryRunner.query(`DROP FUNCTION check_visible_reference() CASCADE`);
    await queryRunner.query(`DROP INDEX "UQ_product_categories_owner_slug"`);
    await queryRunner.query(`DROP INDEX "UQ_products_owner_sku"`);
    await queryRunner.query(`DROP INDEX "UQ_products_owner_slug"`);
    for (const table of ALL_TABLES) {
      await queryRunner.query(`REVOKE ALL ON "${table}" FROM vortex_app`);
      await queryRunner.query(`ALTER TABLE "${table}" DISABLE ROW LEVEL SECURITY`);
    }
    for (const table of STORE_ONLY) await queryRunner.query(`DROP POLICY "store_only" ON "${table}"`);
    for (const table of OWNED) {
      await queryRunner.query(`DROP POLICY "own_rows" ON "${table}"`);
      await queryRunner.query(`ALTER TABLE "${table}" DROP COLUMN "owner_id"`);
    }
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_product_categories_slug" ON "product_categories" ("slug")`);
    await queryRunner.query(`CREATE UNIQUE INDEX "UQ_products_sku" ON "products" ("sku") WHERE "sku" IS NOT NULL`);
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_464f927ae360106b783ed0b410" ON "products" ("slug")`);
    await queryRunner.query(`DROP FUNCTION app_owner()`);
    await queryRunner.query(`REVOKE USAGE ON SCHEMA public FROM vortex_app`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "panel_enabled_at"`);
  }
}
