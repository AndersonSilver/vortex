import { MigrationInterface, QueryRunner } from "typeorm";

/** [slug, nome, descrição, tipo de peça, texto de exemplo, ordem] */
const PRODUCTS: [string, string, string, string, string, number][] = [
  ["caixa-de-alianca", "Caixa de aliança", "A pergunta aparece quando a tampa abre. Almofada para anel ou par de alianças e nomes por fora.", "proposal_box", "Ana & Leo", 194],
  ["topo-de-bolo-com-bonecos", "Topo de bolo com bonecos", "Monte o casal ou a família com roupa, cabelo e pele de cada pessoa, e os nomes na faixa.", "family_topper", "Ana & Leo", 195],
  ["numero-com-porta-doces", "Número com porta-doces", "Número grande com o nome, em pé numa bandeja com lugar para os docinhos da festa.", "candy_number", "Sofia", 196],
  ["chocalho-de-maternidade", "Chocalho de maternidade", "Enfeite em forma de chocalho com nome, bichinho e laço, para a porta, a mesa ou a lembrancinha.", "baby_rattle", "Aurora", 197],
  ["livro-com-foto-e-mensagem", "Livro com foto e mensagem", "Livrinho de capa dura que abre: foto de um lado, presa nas cantoneiras, e mensagem do outro.", "photo_book", "Ana & Leo", 198],
];

/** Caixa de aliança, topo de bolo com bonecos, número com porta-doces, chocalho e livro com foto. */
export class StudioParty1785530000000 implements MigrationInterface {
  name = "StudioParty1785530000000";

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
