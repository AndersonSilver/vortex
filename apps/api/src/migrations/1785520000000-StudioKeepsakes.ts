import { MigrationInterface, QueryRunner } from "typeorm";

/** [slug, nome, descrição, tipo de peça, texto de exemplo, ordem] */
const PRODUCTS: [string, string, string, string, string, number][] = [
  ["mapa-das-estrelas", "Mapa das estrelas", "O céu de verdade na data e na cidade escolhidas, com nomes, frase e base de mesa.", "star_map", "Ana & Leo", 188],
  ["calendario-eterno", "Calendário eterno", "Discos que giram mostram o dia e o mês, com nome, figuras ou escudo na frente.", "perpetual_calendar", "Professora Lu", 189],
  ["camisa-de-time", "Camisa de time de mesa", "Miniatura da camisa com nome e número nas costas, escudo, listras do time e base.", "jersey", "Rafael", 190],
  ["quadro-de-rotina", "Quadro de rotina infantil", "Nome e tarefas do dia, com pecinhas que deslizam de falta fazer para já fiz.", "routine_board", "Helena", 191],
  ["luminaria-de-cena", "Luminária de cena em camadas", "Floresta, cidade, fundo do mar, espaço e mais: quatro camadas com LED atrás e o nome na frente.", "scene_lamp", "Miguel", 192],
  ["porta-lata", "Porta-lata personalizado", "Luva para lata ou long neck com escudo, nome, as texturas da caneca e alça se quiser.", "can_holder", "Marcelo", 193],
  ["vaso-de-rosto", "Vaso de rosto", "A planta vira o cabelo: rosto dormindo, sorrindo, barbudo, zen ou caveira, com nome na base.", "head_vase", "Frida", 194],
  ["miniatura-de-pet", "Miniatura de pet", "Monte o seu cachorro ou gato com raça, manchas, coleira e nome na base.", "pet_figure", "Thor", 195],
];

/** Mapa das estrelas, calendário, camisa, quadro de rotina, luminária de cena, porta-lata, vaso de rosto e miniatura de pet. */
export class StudioKeepsakes1785520000000 implements MigrationInterface {
  name = "StudioKeepsakes1785520000000";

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
