import { MigrationInterface, QueryRunner } from "typeorm";

/** Desenhos do estúdio que abrem por link. É da loja: nenhum painel próprio enxerga. */
export class SharedDesigns1785500000000 implements MigrationInterface {
  name = "SharedDesigns1785500000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "shared_designs" (
        "id" varchar(16) PRIMARY KEY,
        "slug" varchar(120) NOT NULL,
        "data" text NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "expires_at" TIMESTAMPTZ NOT NULL
      )`);
    await queryRunner.query(`CREATE INDEX "IDX_shared_designs_expires" ON "shared_designs" ("expires_at")`);
    const store = `current_setting('app.owner', true) = 'loja'`;
    await queryRunner.query(`CREATE POLICY "store_only" ON "shared_designs" TO vortex_app USING (${store}) WITH CHECK (${store})`);
    await queryRunner.query(`ALTER TABLE "shared_designs" ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON "shared_designs" TO vortex_app`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "shared_designs"`);
  }
}
