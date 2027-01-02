import { MigrationInterface, QueryRunner } from "typeorm";

const SLUG = "kit-dia-dos-namorados";

/** A coleção de março: o kit do Dia dos Namorados. */
export class StudioCoupleSet1785700000000 implements MigrationInterface {
  name = "StudioCoupleSet1785700000000";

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
        "Kit Dia dos Namorados",
        "Coração de encaixe, calendário do dia do casal, par de porta-copos, topo, carta de presente, flor e vales, com os dois nomes.",
        "couple_set",
        JSON.stringify([{ label: "Nome", maxLength: 40, placeholder: "Ana" }]),
        265,
      ],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "personalized_products" WHERE slug = $1`, [SLUG]);
  }
}
