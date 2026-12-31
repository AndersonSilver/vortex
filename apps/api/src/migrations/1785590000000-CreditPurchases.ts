import { MigrationInterface, QueryRunner } from "typeorm";

/** Venda de créditos por Pix e cartão. */
export class CreditPurchases1785590000000 implements MigrationInterface {
  name = "CreditPurchases1785590000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "credit_purchases" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "pack" varchar(20) NOT NULL,
        "credits" int NOT NULL CHECK ("credits" > 0),
        "amount" numeric(10,2) NOT NULL CHECK ("amount" > 0),
        "method" varchar(10) NOT NULL,
        "status" varchar(20) NOT NULL DEFAULT 'pending',
        "status_detail" varchar(80),
        "mp_payment_id" varchar(40) UNIQUE,
        "pix_code" text,
        "expires_at" TIMESTAMPTZ,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now()
      )`);
    await queryRunner.query(`CREATE INDEX "IDX_credit_purchases_user" ON "credit_purchases" ("user_id", "created_at" DESC)`);
    const store = `current_setting('app.owner', true) = 'loja'`;
    await queryRunner.query(`CREATE POLICY "store_only" ON "credit_purchases" TO vortex_app USING (${store}) WITH CHECK (${store})`);
    await queryRunner.query(`ALTER TABLE "credit_purchases" ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON "credit_purchases" TO vortex_app`);
    await queryRunner.query(`ALTER TABLE "credit_entries" ADD "purchase_id" uuid REFERENCES "credit_purchases"("id") ON DELETE CASCADE`);
    // Aviso repetido do Mercado Pago não pode dar o mesmo crédito duas vezes.
    await queryRunner.query(`CREATE UNIQUE INDEX "UQ_credit_entries_purchase" ON "credit_entries" ("purchase_id", "kind") WHERE "purchase_id" IS NOT NULL`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "credit_entries" DROP COLUMN "purchase_id"`);
    await queryRunner.query(`DROP TABLE "credit_purchases"`);
  }
}
