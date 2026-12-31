import { MigrationInterface, QueryRunner } from "typeorm";

/** [slug, nome, descrição, tipo de peça, texto de exemplo, ordem] */
const PRODUCTS: [string, string, string, string, string, number][] = [
  ["expositor-de-brincos", "Expositor de brincos com logo", "Painel com a marca da loja, furos para os pares e bandeja na base para anéis e cartões.", "earring_stand", "Lua Joias", 209],
  ["porta-cartao-de-visita", "Porta-cartão de visita", "Cartões na frente, a marca atrás numa placa e lugar para a caneta.", "card_stand", "Studio Bela", 210],
  ["placa-aberto-e-fechado", "Placa aberto e fechado", "O miolo gira dentro da moldura: de um lado Aberto, do outro Fechado, com o nome da loja em cima.", "open_sign", "Café Aurora", 211],
  ["porta-jaleco-e-estetoscopio", "Porta-jaleco e estetoscópio", "Placa de parede com nome e profissão, apoio redondo para o estetoscópio e ganchos largos para o jaleco.", "clinic_hook", "Marina", 212],
  ["trofeu-por-profissao", "Troféu por profissão", "Bonequinho da profissão com as ferramentas dela, louros atrás e plaquinha com nome no pedestal.", "job_trophy", "Prof. Clara", 213],
];

/** Expositor de brincos, porta-cartão, aberto e fechado, porta-jaleco e troféu por profissão. */
export class StudioShop1785560000000 implements MigrationInterface {
  name = "StudioShop1785560000000";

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
