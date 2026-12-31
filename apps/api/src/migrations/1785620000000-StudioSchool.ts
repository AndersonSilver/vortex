import { MigrationInterface, QueryRunner } from "typeorm";

/** [slug, nome, descrição, tipo de peça, texto de exemplo, ordem] */
const PRODUCTS: [string, string, string, string, string, number][] = [
  ["separador-de-materia", "Separador de matéria", "Aba que prende na página do caderno, com o nome da matéria e a figura dela. Também leva o nome do aluno.", "subject_clip", "Matemática", 232],
  ["letras-e-numeros-de-tracar", "Letras e números de traçar", "Placas com sulco para o dedo ou o lápis seguir, com a ordem e o sentido de cada traço.", "trace_letters", "ANA", 233],
  ["carimbo-da-professora", "Carimbo da professora", "Carimbo de caderno com recado, figura e nome da professora, e cabo em forma de lápis.", "teacher_stamp", "Profª Carla", 234],
  ["regua-com-nome", "Régua com nome", "Régua de 10, 15 ou 20 cm com o nome em relevo, em forma de lápis, nuvem, onda ou dinossauro.", "name_ruler", "Marina", 235],
  ["identificador-de-garrafinha", "Identificador de garrafinha", "Cinta com botões que se ajusta à garrafa, ou passador para a alça, com o nome bem grande.", "bottle_tag", "Marina", 236],
  ["ponteira-de-lapis-com-nome", "Ponteira de lápis com nome", "O nome inteiro ao longo do lápis. Encaixa no lápis comum e no triangular grosso.", "pencil_topper", "Marina", 237],
  ["estojo-com-nome", "Estojo com nome", "Estojo com tampa que desliza no trilho, nome na tampa e puxador de coração, estrela ou nuvem.", "pencil_case", "Marina", 238],
];

/** As peças de volta às aulas. */
export class StudioSchool1785620000000 implements MigrationInterface {
  name = "StudioSchool1785620000000";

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
