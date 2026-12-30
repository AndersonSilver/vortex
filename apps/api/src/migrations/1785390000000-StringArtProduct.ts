import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Produto do modelo "moldura com fios e base", o primeiro feito para o estúdio (bancada 3D mais
 * editor de desenho). Entra em primeiro na lista, com todas as fontes e cores do catálogo.
 */
export class StringArtProduct1785390000000 implements MigrationInterface {
  name = "StringArtProduct1785390000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO "personalized_products"
        (slug, name, description, preview_template, sizes, text_fields, options, font_ids, color_ids, sort_order)
      SELECT
        'moldura-com-fios',
        'Moldura com fios e base',
        'Moldura em coração, círculo ou losango, com fios verticais que seguram o nome ou o desenho, e base de apoio.',
        'string_art',
        '[{"label": "15 cm", "price": 49.9}]'::jsonb,
        '[{"label": "Nome", "maxLength": 14, "placeholder": "Maria"}]'::jsonb,
        '[]'::jsonb,
        (SELECT COALESCE(jsonb_agg(f.id ORDER BY f.sort_order), '[]'::jsonb) FROM "personalization_fonts" f),
        (SELECT COALESCE(jsonb_agg(c.id ORDER BY c.sort_order), '[]'::jsonb) FROM "personalization_colors" c),
        0
      WHERE NOT EXISTS (SELECT 1 FROM "personalized_products" WHERE slug = 'moldura-com-fios')
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "personalized_products" WHERE slug = 'moldura-com-fios'`);
  }
}
