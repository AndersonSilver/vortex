import { MigrationInterface, QueryRunner } from "typeorm";

/** [slug, nome, descrição, tipo de peça, texto de exemplo, ordem] */
const PRODUCTS: [string, string, string, string, string, number][] = [
  ["caneca-barril", "Caneca barril", "Tábuas com veio, aros de metal com rebites, placa com o nome e espuma escorrendo pela borda.", "barrel_mug", "Marcelo", 256],
  ["caneca-terno", "Caneca terno", "Paletó, lapela, gravata ou borboleta, flor e lenço. Para o noivo, os padrinhos e a festa.", "suit_mug", "Marcelo", 257],
  ["caneca-camisa-de-time", "Caneca camisa de time", "Escudo no peito, nome e número nas costas, listras e gola à escolha.", "jersey_mug", "Marcelo", 258],
  ["caneca-jaqueta-puffer", "Caneca jaqueta puffer", "Casaco acolchoado de gomos cheios, com gola alta, zíper e o nome no peito.", "puffer_mug", "Rafael", 259],
  ["caneca-jaqueta-college", "Caneca jaqueta college", "Jaqueta de colégio com botões de pressão, mangas de outra cor, listras e a inicial no peito.", "varsity_mug", "Rafael", 260],
  ["caneca-moletom", "Caneca moletom", "Moletom com capuz, cordões, zíper e mãos no bolso, com o seu nome e a sua figura.", "hoodie_mug", "Rafael", 261],
];

/** A categoria Canecas: roupas e barril que vestem a lata. */
export class StudioMugs1785640000000 implements MigrationInterface {
  name = "StudioMugs1785640000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const [slug, name, description, template, example, order] of PRODUCTS) {
      await queryRunner.query(
        `INSERT INTO "personalized_products"
           (slug, name, description, preview_template, text_fields, font_ids, color_ids, sort_order)
         SELECT $1::varchar, $2, $3, $4, $5::jsonb,
           (SELECT COALESCE(jsonb_agg(f.id ORDER BY f.sort_order), '[]'::jsonb) FROM "personalization_fonts" f),
           (SELECT COALESCE(jsonb_agg(c.id ORDER BY c.sort_order), '[]'::jsonb) FROM "personalization_colors" c),
           $6::int
         WHERE NOT EXISTS (SELECT 1 FROM "personalized_products" WHERE slug = $1::varchar)`,
        [slug, name, description, template, JSON.stringify([{ label: "Nome", maxLength: 40, placeholder: example }]), order],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "personalized_products" WHERE slug = ANY($1::text[])`, [PRODUCTS.map(([slug]) => slug)]);
  }
}
