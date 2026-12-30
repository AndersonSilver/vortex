import { MigrationInterface, QueryRunner } from "typeorm";

/** [slug, nome, descrição, tipo de peça, texto de exemplo, ordem] */
const PRODUCTS: [string, string, string, string, string, number][] = [
  ["letreiro-tres-camadas", "Letreiro de três camadas", "Fundo, contorno e letras em três cores e três alturas.", "layered_sign", "Maria", 20],
  ["chaveiro-de-nome", "Chaveiro de nome", "O nome recortado, com contorno e argola. Bom para lembrancinha: gera vários nomes de uma vez.", "name_keychain", "Ana", 21],
  ["chaveiro-com-nfc", "Chaveiro com NFC", "Encoste o celular e abre o link. A etiqueta NFC fica fechada dentro da peça.", "nfc_keychain", "Toque", 22],
  ["placa-pix", "Placa Pix", "Placa de balcão que gera o QR code do Pix a partir da sua chave, com ou sem valor.", "pix_plaque", "Pague com Pix", 23],
  ["placa-de-wifi", "Placa de Wi-Fi", "Aponte a câmera e conecte, sem digitar a senha.", "wifi_plaque", "Wi-Fi grátis", 24],
  ["pote-com-tampa", "Pote com tampa", "Pote redondo, coração ou quadrado, com o desenho embutido na tampa.", "pot", "Maria", 25],
  ["bandeja", "Bandeja", "Bandeja para joias, chaves ou lembrancinhas, com o nome no fundo.", "tray", "Maria", 26],
  ["porta-canetas", "Porta-canetas", "Cilindro com o nome ou o desenho em relevo em volta.", "pen_holder", "Maria", 27],
  ["rolo-de-textura", "Rolo de textura", "Rolo que repete o seu desenho na massa ou na argila.", "roller", "Maria", 28],
  ["luminaria-de-led", "Luminária de LED", "Caixa de luz com o nome ou o desenho na frente, para fita de LED de baixa tensão.", "lamp", "Maria", 29],
  ["quebra-cabeca", "Quebra-cabeça", "O nome ou a imagem cortada em peças de encaixe, com bandeja.", "puzzle", "Maria", 30],
  ["abridor-de-latinha", "Abridor de latinha", "Chaveiro que levanta o anel da lata sem machucar a unha.", "can_opener", "Ana", 31],
  ["caixa-que-dobra", "Caixa que dobra", "Caixinha que imprime plana e dobra nos vincos, com o nome na tampa.", "folding_box", "Maria", 32],
];

/** Mais treze modelos do estúdio, com todas as fontes e cores do catálogo. */
export class StudioCatalogTwo1785410000000 implements MigrationInterface {
  name = "StudioCatalogTwo1785410000000";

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
