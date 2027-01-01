import { MigrationInterface, QueryRunner } from "typeorm";

/** Estúdio IA: pintura guardada com a peça e separação de cores paga uma vez. */
export class StudioAiPainting1785670000000 implements MigrationInterface {
  name = "StudioAiPainting1785670000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "ai_creations" ADD "painting_key" varchar(200), ADD "separated_at" timestamptz`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "ai_creations" DROP COLUMN "painting_key", DROP COLUMN "separated_at"`);
  }
}
