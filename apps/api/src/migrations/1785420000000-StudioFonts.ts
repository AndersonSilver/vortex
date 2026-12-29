import { MigrationInterface, QueryRunner } from "typeorm";

const FONTS: [string, string, string][] = [
  ["Alfa Slab One", "bold", "AlfaSlabOne-Regular.ttf"],
  ["Leckerli One", "cursiva", "LeckerliOne-Regular.ttf"],
  ["Grand Hotel", "cursiva", "GrandHotel-Regular.ttf"],
  ["Oleo Script", "cursiva", "OleoScript-Bold.ttf"],
  ["Kaushan Script", "cursiva", "KaushanScript-Regular.ttf"],
  ["Shrikhand", "elegante", "Shrikhand-Regular.ttf"],
  ["Chango", "infantil", "Chango-Regular.ttf"],
  ["Bowlby One", "bold", "BowlbyOne-Regular.ttf"],
];

/** Oito fontes encorpadas, usadas pelos estilos prontos do estúdio, liberadas em todos os modelos. */
export class StudioFonts1785420000000 implements MigrationInterface {
  name = "StudioFonts1785420000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const [index, [name, style, file]] of FONTS.entries()) {
      await queryRunner.query(
        `INSERT INTO "personalization_fonts" (name, style, file_url, sort_order) VALUES ($1, $2, $3, $4)`,
        [name, style, `/fonts/personalizados/${file}`, 20 + index],
      );
    }
    await queryRunner.query(
      `UPDATE "personalized_products" SET font_ids = font_ids ||
         (SELECT jsonb_agg(id ORDER BY sort_order) FROM "personalization_fonts" WHERE file_url = ANY($1::text[]))`,
      [FONTS.map(([, , file]) => `/fonts/personalizados/${file}`)],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const urls = [FONTS.map(([, , file]) => `/fonts/personalizados/${file}`)];
    await queryRunner.query(
      `UPDATE "personalized_products" p SET font_ids = COALESCE(
         (SELECT jsonb_agg(item) FROM jsonb_array_elements(p.font_ids) item
           WHERE item #>> '{}' NOT IN (SELECT id::text FROM "personalization_fonts" WHERE file_url = ANY($1::text[]))), '[]'::jsonb)`,
      urls,
    );
    await queryRunner.query(`DELETE FROM "personalization_fonts" WHERE file_url = ANY($1::text[])`, urls);
  }
}
