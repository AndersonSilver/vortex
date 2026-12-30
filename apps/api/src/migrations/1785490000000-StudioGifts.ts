import { MigrationInterface, QueryRunner } from "typeorm";

/** [slug, nome, descrição, tipo de peça, texto de exemplo, ordem] */
const PRODUCTS: [string, string, string, string, string, number][] = [
  ["litofania-com-foto", "Litofania com foto", "Sua foto escondida no relevo branco: ela aparece quando a luz acende.", "lithophane", "Para sempre", 174],
  ["suporte-de-celular", "Suporte de celular", "Base esculpida, encosto do formato que quiser e o nome de pé na frente.", "phone_stand", "Marina", 175],
  ["porta-copo-de-time", "Porta-copo de time", "Jogo de porta-copos com o escudo do time e suporte para guardar.", "team_coaster", "Aqui é torcida", 176],
  ["abridor-de-time", "Abridor de garrafa de time", "Abridor com o escudo do time e uma moeda como dente de metal.", "team_opener", "Rafael", 177],
  ["comedouro-de-pet", "Comedouro de pet", "Suporte com orelhas e o nome do pet, para pote de inox removível.", "pet_feeder", "Thor", 178],
  ["cofrinho-com-nome", "Cofrinho com nome", "Bichinho gordinho com o nome na barriga e tampa de rosca embaixo.", "piggy_bank", "Bento", 179],
];

/** Litofania, suporte de celular, peças de time, comedouro e cofrinho, com todas as fontes e cores do catálogo. */
export class StudioGifts1785490000000 implements MigrationInterface {
  name = "StudioGifts1785490000000";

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
