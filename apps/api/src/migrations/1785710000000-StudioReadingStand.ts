import { MigrationInterface, QueryRunner } from "typeorm";

const SLUG = "suporte-de-livro";

/** Suporte de livro que muda de inclinação e fecha plano. */
export class StudioReadingStand1785710000000 implements MigrationInterface {
  name = "StudioReadingStand1785710000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `INSERT INTO "personalized_products"
         (slug, name, description, preview_template, text_fields, font_ids, color_ids, sort_order)
       SELECT $1::varchar, $2, $3, $4, $5::jsonb,
         (SELECT COALESCE(jsonb_agg(f.id ORDER BY f.sort_order), '[]'::jsonb) FROM "personalization_fonts" f),
         (SELECT COALESCE(jsonb_agg(c.id ORDER BY c.sort_order), '[]'::jsonb) FROM "personalization_colors" c),
         $6
       WHERE NOT EXISTS (SELECT 1 FROM "personalized_products" WHERE slug = $1::varchar)`,
      [
        SLUG,
        "Suporte de livro dobrável",
        "Segura o livro aberto em quatro inclinações, fecha plano e leva o nome na frente. Do romance ao caderno de dez matérias.",
        "reading_stand",
        JSON.stringify([{ label: "Nome", maxLength: 40, placeholder: "Marina" }]),
        266,
      ],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "personalized_products" WHERE slug = $1`, [SLUG]);
  }
}
