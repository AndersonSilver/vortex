import { MigrationInterface, QueryRunner } from "typeorm";

/** [slug, nome, descrição, tipo de peça, texto de exemplo, ordem] */
const PRODUCTS: [string, string, string, string, string, number][] = [
  ["engrenagens-com-nome", "Engrenagens com nome", "Uma engrenagem por letra: girou uma, giram todas, e o nome continua parado no lugar.", "gear_name", "Miguel", 204],
  ["piao-com-lancador", "Pião com lançador", "Pião com o nome em volta e um lançador de puxar: encaixe, puxe e solte girando.", "spin_top", "Miguel", 205],
  ["torre-de-dados", "Torre de dados para RPG", "Torre de castelo para rolar os dados, com rampas por dentro, bandeja murada e estandarte com nome.", "dice_tower", "Rafael", 206],
  ["porta-cartas-de-baralho", "Porta-cartas de baralho", "Segura a mão de cartas em leque, em degraus, com o nome de quem joga e os quatro naipes na frente.", "card_holder", "Família Souza", 207],
  ["labirinto-de-bolinha", "Labirinto de bolinha com nome", "Leve a bolinha até a chegada: cada número gera um labirinto diferente, com o nome embaixo.", "ball_maze", "Helena", 208],
];

/** Engrenagens com nome, pião, torre de dados, porta-cartas e labirinto. */
export class StudioPlay1785550000000 implements MigrationInterface {
  name = "StudioPlay1785550000000";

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
