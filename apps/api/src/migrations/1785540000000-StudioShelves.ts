import { MigrationInterface, QueryRunner } from "typeorm";

/** [slug, nome, descrição, tipo de peça, texto de exemplo, ordem] */
const PRODUCTS: [string, string, string, string, string, number][] = [
  ["aparador-de-livros", "Aparador de livros", "Um par com bichinho e nome de cada lado, ou um bicho só, partido ao meio pelos livros.", "bookends", "Bento", 199],
  ["porta-controle-remoto", "Porta-controle remoto", "Caixinha em degraus para os controles da sala, com nome, frase ou escudo na frente.", "remote_holder", "Família Lima", 200],
  ["porta-temperos", "Porta-temperos com etiqueta", "Escadinha para os potes, com o nome de cada tempero numa etiqueta que dá para trocar.", "spice_rack", "Temperos", 201],
  ["prateleira-nuvem", "Prateleira nuvem infantil", "Prateleira de parede com o nome, beirada para os brinquedos e pinos em forma de gota, estrela ou coração.", "cloud_shelf", "Liz", 202],
  ["porta-papel-divertido", "Porta-papel higiênico divertido", "Suporte de papel para a parede com frase engraçada, nome ou escudo em cima do rolo.", "paper_holder", "Tio Beto", 203],
];

/** Aparador de livros, porta-controle, porta-temperos, prateleira nuvem e porta-papel. */
export class StudioShelves1785540000000 implements MigrationInterface {
  name = "StudioShelves1785540000000";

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
