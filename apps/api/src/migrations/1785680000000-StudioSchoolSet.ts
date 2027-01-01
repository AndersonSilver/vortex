import { MigrationInterface, QueryRunner } from "typeorm";

const SLUG = "kit-escolar-com-nome";

/** O kit escolar num arquivo só: marcadores, réguas, chaveiros, tag de mochila, clipes e protetores de lápis. */
export class StudioSchoolSet1785680000000 implements MigrationInterface {
  name = "StudioSchoolSet1785680000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `INSERT INTO "personalized_products"
         (slug, name, description, preview_template, text_fields, font_ids, color_ids, sort_order)
       SELECT $1::varchar, $2, $3, 'school_set', $4::jsonb,
         (SELECT COALESCE(jsonb_agg(f.id ORDER BY f.sort_order), '[]'::jsonb) FROM "personalization_fonts" f),
         (SELECT COALESCE(jsonb_agg(c.id ORDER BY c.sort_order), '[]'::jsonb) FROM "personalization_colors" c),
         262
       WHERE NOT EXISTS (SELECT 1 FROM "personalized_products" WHERE slug = $1::varchar)`,
      [
        SLUG,
        "Kit escolar com nome",
        "Marcadores de matéria, duas réguas, chaveiros, tag de mochila, clipes e protetores de lápis num arquivo só, com o nome e o tema da criança.",
        JSON.stringify([{ label: "Nome", maxLength: 40, placeholder: "Maria" }]),
      ],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "personalized_products" WHERE slug = $1`, [SLUG]);
  }
}
