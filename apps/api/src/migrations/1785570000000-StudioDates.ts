import { MigrationInterface, QueryRunner } from "typeorm";

/** [slug, nome, descrição, tipo de peça, texto de exemplo, ordem] */
const PRODUCTS: [string, string, string, string, string, number][] = [
  ["coelho-porta-ovo", "Coelho porta-ovo de Páscoa", "Coelhinho abraçado ao ovo de Páscoa, com faixa de nome na frente. Ajusta ao tamanho do ovo.", "easter_bunny", "Alice", 214],
  ["buque-com-nome-no-vaso", "Buquê com nome no vaso", "Flores que não murcham, em três camadas de profundidade, com o nome da mãe no vaso.", "flower_bouquet", "Helena", 215],
  ["suporte-do-pai", "Suporte do pai: ferramentas, latas ou churrasco", "Para as ferramentas, as latas ou os espetos: o mesmo suporte com o nome do pai na frente.", "dad_caddy", "Paulo", 216],
  ["abobora-luminaria", "Abóbora luminária de Halloween", "Abóbora de gomos com rosto vazado, tampa que abre e luz dentro, com o nome numa placa na frente.", "pumpkin_lamp", "Theo", 217],
  ["arraial-de-mesa", "Arraial de mesa para festa junina", "Fogueira, bandeirinhas, balões e milho em duas camadas, com a placa do arraial pendurada no meio.", "june_party", "Júlia", 218],
];

/** Páscoa, Dia das Mães, Dia dos Pais, Halloween e festa junina. */
export class StudioDates1785570000000 implements MigrationInterface {
  name = "StudioDates1785570000000";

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
