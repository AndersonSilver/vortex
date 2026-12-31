import { MigrationInterface, QueryRunner } from "typeorm";

/** Planos de créditos por assinatura, mensal e anual. */
export class CreditSubscriptions1785600000000 implements MigrationInterface {
  name = "CreditSubscriptions1785600000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "credit_subscriptions" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "plan" varchar(20) NOT NULL,
        "cycle" varchar(10) NOT NULL CHECK ("cycle" IN ('month', 'year')),
        "credits" int NOT NULL CHECK ("credits" > 0),
        "amount" numeric(10,2) NOT NULL CHECK ("amount" > 0),
        "status" varchar(20) NOT NULL DEFAULT 'pending',
        "next_plan" varchar(20),
        "mp_id" varchar(60) UNIQUE,
        "period_start" TIMESTAMPTZ,
        "period_end" TIMESTAMPTZ,
        "given" int NOT NULL DEFAULT 0,
        "problem" varchar(80),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now()
      )`);
    await queryRunner.query(`CREATE INDEX "IDX_credit_subscriptions_user" ON "credit_subscriptions" ("user_id", "created_at" DESC)`);
    // Dois cliques ao mesmo tempo não podem virar duas assinaturas cobrando.
    await queryRunner.query(`CREATE UNIQUE INDEX "UQ_credit_subscriptions_live" ON "credit_subscriptions" ("user_id") WHERE "status" IN ('pending', 'active')`);
    await queryRunner.query(`
      CREATE TABLE "credit_subscription_charges" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "subscription_id" uuid NOT NULL REFERENCES "credit_subscriptions"("id") ON DELETE CASCADE,
        "mp_id" varchar(60) NOT NULL UNIQUE,
        "amount" numeric(10,2) NOT NULL,
        "status" varchar(20) NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now()
      )`);
    await queryRunner.query(`CREATE INDEX "IDX_credit_subscription_charges" ON "credit_subscription_charges" ("subscription_id", "created_at")`);
    const store = `current_setting('app.owner', true) = 'loja'`;
    for (const table of ["credit_subscriptions", "credit_subscription_charges"]) {
      await queryRunner.query(`CREATE POLICY "store_only" ON "${table}" TO vortex_app USING (${store}) WITH CHECK (${store})`);
      await queryRunner.query(`ALTER TABLE "${table}" ENABLE ROW LEVEL SECURITY`);
      await queryRunner.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON "${table}" TO vortex_app`);
    }
    await queryRunner.query(`ALTER TABLE "credit_entries" ADD "plan_amount" int NOT NULL DEFAULT 0`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "credit_entries" DROP COLUMN "plan_amount"`);
    await queryRunner.query(`DROP TABLE "credit_subscription_charges"`);
    await queryRunner.query(`DROP TABLE "credit_subscriptions"`);
  }
}
