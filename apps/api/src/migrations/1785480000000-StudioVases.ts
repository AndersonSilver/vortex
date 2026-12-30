import { MigrationInterface, QueryRunner } from "typeorm";

/** [slug, nome, descrição, tipo de peça, texto de exemplo, ordem] */
const PRODUCTS: [string, string, string, string, string, number][] = [
  ["vaso-nautilo", "Vaso náutilo", "Concha em espiral que sobe e vira a boca do vaso.", "vase_nautilus", "Ana", 147],
  ["vaso-redemoinho", "Vaso redemoinho", "Ampulheta de dobras que giram da base à boca.", "vase_ribbon", "Ana", 148],
  ["vaso-dunas", "Vaso dunas", "Lâminas onduladas, como areia no vento.", "vase_dunes", "Ana", 149],
  ["vaso-basalto", "Vaso basalto", "Colunas de pedra em alturas diferentes, torcendo ao subir.", "vase_basalt", "Ana", 150],
  ["vaso-origami", "Vaso origami", "Facetas planas, como papel dobrado.", "vase_origami", "Ana", 151],
  ["vaso-rocha-partida", "Vaso rocha partida", "Placas de pedra, cada uma um pouco fora do lugar.", "vase_rock", "Ana", 152],
  ["vaso-drusa", "Vaso drusa", "Pontas de cristal brotando em volta da boca.", "vase_crystals", "Ana", 153],
  ["vaso-alcachofra", "Vaso alcachofra", "Folhas carnudas em fileiras, abertas na ponta.", "vase_artichoke", "Ana", 154],
  ["vaso-babado", "Vaso babado", "Taça de gomos que se abre em onda, mais alta atrás.", "vase_shell", "Ana", 155],
  ["vaso-seixos", "Vaso seixos", "Pedras de rio empilhadas em equilíbrio.", "vase_stones", "Ana", 156],
  ["vaso-toco", "Vaso toco", "Tronco com casca, raízes e galhos cortados.", "vase_stump", "Ana", 157],
  ["vaso-abacaxi", "Vaso abacaxi", "Casca de gomos com a coroa de folhas na boca.", "vase_pineapple", "Ana", 158],
  ["vaso-tartaruga", "Vaso tartaruga", "Tartaruga marinha com a planta no casco.", "vase_turtle", "Ana", 159],
  ["vaso-coruja", "Vaso coruja", "Coruja de olhos grandes, coberta de penas.", "vase_owl", "Ana", 160],
  ["vaso-polvo", "Vaso polvo", "A cabeça é o vaso e os oito braços se espalham na mesa.", "vase_octopus", "Ana", 161],
  ["vaso-elefante", "Vaso elefante", "Elefante sentado, de orelhas abertas.", "vase_elephant", "Ana", 162],
  ["vaso-cobra", "Vaso cobra", "Cobra enrolada, com escamas, de cabeça na boca do vaso.", "vase_snake", "Ana", 163],
  ["vaso-tatu", "Vaso tatu", "Tatu de perfil, com o casco em cintas.", "vase_armadillo", "Ana", 164],
  ["vaso-baleia", "Vaso baleia", "As flores saem pelo respiro, como o esguicho.", "vase_whale", "Ana", 165],
  ["vaso-capivara", "Vaso capivara", "Capivara deitada, com a tangerina na cabeça.", "vase_capybara", "Ana", 166],
  ["vaso-gato", "Vaso gato", "Gato sentado, com o rabo em volta dos pés.", "vase_cat", "Ana", 167],
  ["vaso-castelo", "Vaso castelo", "Quatro torres, ameias e portão com grade.", "vase_castle", "Ana", 168],
  ["vaso-cadeado", "Vaso cadeado", "Cadeado antigo, com as flores passando pela alça.", "vase_padlock", "Ana", 169],
  ["vaso-camera", "Vaso câmera", "Câmera de filme com a boca saindo do visor.", "vase_camera", "Ana", 170],
  ["vaso-escafandro", "Vaso escafandro", "Capacete de mergulho com vigias e parafusos.", "vase_helmet", "Ana", 171],
  ["vaso-bule", "Vaso bule", "Bule de gomos torcidos, com bico e alça em curva.", "vase_teapot", "Ana", 172],
  ["vaso-robo", "Vaso robô", "Robô de brinquedo: a planta é o cabelo.", "vase_robot", "Ana", 173],
];

/** Os vasos esculpidos, com todas as fontes e cores do catálogo. */
export class StudioVases1785480000000 implements MigrationInterface {
  name = "StudioVases1785480000000";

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
        [slug, name, description, template, JSON.stringify([{ label: "Nome (opcional)", maxLength: 40, placeholder: example }]), order],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "personalized_products" WHERE slug = ANY($1::text[])`, [PRODUCTS.map(([slug]) => slug)]);
  }
}
