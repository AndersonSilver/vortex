import { MigrationInterface, QueryRunner } from "typeorm";

/** Estúdio IA: as peças geradas, a reserva de créditos no extrato e os preços e limites do admin. */
export class StudioAi1785650000000 implements MigrationInterface {
  name = "StudioAi1785650000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "ai_creations" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "mode" varchar(20) NOT NULL,
        "model" varchar(20) NOT NULL,
        "texture" boolean NOT NULL DEFAULT false,
        "title" varchar(160) NOT NULL,
        "prompt" text NOT NULL DEFAULT '',
        "photos" jsonb NOT NULL DEFAULT '[]',
        "status" varchar(20) NOT NULL DEFAULT 'waiting' CHECK ("status" IN ('waiting', 'working', 'done', 'failed')),
        "progress" int NOT NULL DEFAULT 0,
        "problem" varchar(300),
        "credits" int NOT NULL DEFAULT 0 CHECK ("credits" >= 0),
        "cost_cents" int NOT NULL DEFAULT 0,
        "sent_at" TIMESTAMPTZ,
        "task_id" varchar(120),
        "model_key" varchar(200),
        "size_bytes" int NOT NULL DEFAULT 0,
        "thumb" text,
        "released_at" TIMESTAMPTZ,
        "finished_at" TIMESTAMPTZ,
        "deleted_at" TIMESTAMPTZ,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now()
      )`);
    await queryRunner.query(`CREATE INDEX "IDX_ai_creations_user" ON "ai_creations" ("user_id", "created_at" DESC)`);
    await queryRunner.query(`CREATE INDEX "IDX_ai_creations_open" ON "ai_creations" ("created_at") WHERE "status" IN ('waiting', 'working')`);
    await queryRunner.query(`CREATE INDEX "IDX_ai_creations_day" ON "ai_creations" ("created_at")`);
    const store = `current_setting('app.owner', true) = 'loja'`;
    await queryRunner.query(`CREATE POLICY "store_only" ON "ai_creations" TO vortex_app USING (${store}) WITH CHECK (${store})`);
    await queryRunner.query(`ALTER TABLE "ai_creations" ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON "ai_creations" TO vortex_app`);

    await queryRunner.query(`ALTER TABLE "credit_entries" ADD "creation_id" uuid REFERENCES "ai_creations"("id") ON DELETE SET NULL`);
    // Uma reserva, uma devolução e um download por criação: nem repetido nem em dobro.
    await queryRunner.query(`CREATE UNIQUE INDEX "UQ_credit_entries_creation" ON "credit_entries" ("creation_id", "kind") WHERE "creation_id" IS NOT NULL`);
    await queryRunner.query(`ALTER TABLE "store_settings" ADD "ai_settings" jsonb, ADD "ai_alert" jsonb`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "store_settings" DROP COLUMN "ai_settings", DROP COLUMN "ai_alert"`);
    await queryRunner.query(`ALTER TABLE "credit_entries" DROP COLUMN "creation_id"`);
    await queryRunner.query(`DROP TABLE "ai_creations"`);
  }
}
