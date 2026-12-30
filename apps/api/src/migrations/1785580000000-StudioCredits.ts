import { MigrationInterface, QueryRunner } from "typeorm";

const TABLES = ["studio_downloads", "credit_entries"];

/** Downloads do estúdio por conta e o extrato de créditos. A cobrança nasce desligada. */
export class StudioCredits1785580000000 implements MigrationInterface {
  name = "StudioCredits1785580000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "studio_downloads" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "slug" varchar(120) NOT NULL,
        "title" varchar(160) NOT NULL,
        "model_name" varchar(160) NOT NULL,
        "fingerprint" varchar(64) NOT NULL,
        "data" text NOT NULL,
        "thumb" text,
        "summary" varchar(200) NOT NULL,
        "size_bytes" int NOT NULL DEFAULT 0,
        "credits" int NOT NULL DEFAULT 0,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_studio_downloads_same_file" UNIQUE ("user_id", "fingerprint")
      )`);
    await queryRunner.query(`CREATE INDEX "IDX_studio_downloads_user" ON "studio_downloads" ("user_id", "created_at" DESC)`);
    // O saldo é a soma do extrato: não existe número guardado à parte para sair de passo com ele.
    await queryRunner.query(`
      CREATE TABLE "credit_entries" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "amount" int NOT NULL CHECK ("amount" <> 0),
        "kind" varchar(20) NOT NULL,
        "note" varchar(200) NOT NULL,
        "created_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now()
      )`);
    await queryRunner.query(`CREATE INDEX "IDX_credit_entries_user" ON "credit_entries" ("user_id", "created_at" DESC)`);
    const store = `current_setting('app.owner', true) = 'loja'`;
    for (const table of TABLES) {
      await queryRunner.query(`CREATE POLICY "store_only" ON "${table}" TO vortex_app USING (${store}) WITH CHECK (${store})`);
      await queryRunner.query(`ALTER TABLE "${table}" ENABLE ROW LEVEL SECURITY`);
      await queryRunner.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON "${table}" TO vortex_app`);
    }
    await queryRunner.query(`ALTER TABLE "store_settings" ADD "credits_enabled" boolean NOT NULL DEFAULT false`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "store_settings" DROP COLUMN "credits_enabled"`);
    for (const table of TABLES) await queryRunner.query(`DROP TABLE "${table}"`);
  }
}
