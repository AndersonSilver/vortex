import { MigrationInterface, QueryRunner } from "typeorm";

/** Estúdio IA: peça gerada já dividida em partes. */
export class StudioAiParts1785660000000 implements MigrationInterface {
  name = "StudioAiParts1785660000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "ai_creations" ADD "parts" boolean NOT NULL DEFAULT false`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "ai_creations" DROP COLUMN "parts"`);
  }
}
