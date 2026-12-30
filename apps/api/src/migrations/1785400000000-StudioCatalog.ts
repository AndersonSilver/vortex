import { MigrationInterface, QueryRunner } from "typeorm";

/** [slug, nome, descrição, tipo de peça, texto de exemplo, ordem] */
const PRODUCTS: [string, string, string, string, string, number][] = [
  ["cortador-de-biscoito", "Cortador de biscoito", "Corta a massa no formato escolhido e marca o nome ou o desenho com uma segunda peça.", "cookie_cutter", "Maria", 10],
  ["carimbo", "Carimbo com cabo", "Carimbo com o seu desenho em relevo, para massinha, argila ou doce.", "stamp", "Lia", 11],
  ["ejetor-de-doce", "Ejetor de doce", "Molda o doce no tubo, marca o desenho e empurra para fora.", "ejector", "Lia", 12],
  ["letra-grande-com-nome", "Letra grande com nome", "A inicial em pé, bem grossa, com o nome atravessado na frente.", "big_letter", "Maria", 13],
  ["desenho-para-colorir", "Desenho para colorir", "Placa com as linhas em relevo, para a criança pintar os espaços.", "coloring", "Maria", 14],
  ["marcador-de-pagina", "Marcador de página", "Tira fina com nome em relevo e furo para fita.", "bookmark", "Maria", 15],
  ["placa-de-qr-code", "Placa de QR code", "Placa de balcão com QR code e um texto de chamada.", "qr_plaque", "Aponte a câmera", 16],
  ["plaquinha-de-pet", "Plaquinha de pet", "Plaquinha de coleira em formato de osso, com o nome do bichinho.", "pet_tag", "Thor", 17],
];

/** Oito modelos novos do estúdio, com todas as fontes e cores do catálogo. */
export class StudioCatalog1785400000000 implements MigrationInterface {
  name = "StudioCatalog1785400000000";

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
        [slug, name, description, template, JSON.stringify([{ label: "Texto", maxLength: 40, placeholder: example }]), order],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "personalized_products" WHERE slug = ANY($1::text[])`, [PRODUCTS.map(([slug]) => slug)]);
  }
}
