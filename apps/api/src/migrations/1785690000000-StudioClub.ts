import { MigrationInterface, QueryRunner } from "typeorm";

const KITS: [slug: string, name: string, description: string, template: string, order: number, example: string][] = [
  ["kit-caca-aos-ovos", "Kit caça aos ovos", "Placas de pista, molde de pegadas, fichas, ovos rendados, palitos de doce e a plaquinha da cesta, com o nome da criança.", "easter_set", 263, "Theo"],
  ["kit-dia-das-maes", "Kit Dia das Mães", "Chaveiro com o nome de cada filho, marcador de livro vazado, palito de vaso, tag, topo, porta-copo e vales de presente.", "mother_set", 264, "Helena"],
];

/** As duas primeiras coleções do mês e o primeiro arquivo grátis de cada conta. */
export class StudioClub1785690000000 implements MigrationInterface {
  name = "StudioClub1785690000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // O arquivo grátis entra no extrato valendo zero: é a marca de que a conta já usou o dela.
    await queryRunner.query(`ALTER TABLE "credit_entries" DROP CONSTRAINT "credit_entries_amount_check"`);
    await queryRunner.query(`ALTER TABLE "credit_entries" ADD CONSTRAINT "credit_entries_amount_check" CHECK ("amount" <> 0 OR "kind" = 'first')`);
    await queryRunner.query(`CREATE UNIQUE INDEX "UQ_credit_entries_first" ON "credit_entries" ("user_id") WHERE "kind" = 'first'`);
    for (const [slug, name, description, template, order, example] of KITS)
      await queryRunner.query(
        `INSERT INTO "personalized_products"
           (slug, name, description, preview_template, text_fields, font_ids, color_ids, sort_order)
         SELECT $1::varchar, $2, $3, $4, $5::jsonb,
           (SELECT COALESCE(jsonb_agg(f.id ORDER BY f.sort_order), '[]'::jsonb) FROM "personalization_fonts" f),
           (SELECT COALESCE(jsonb_agg(c.id ORDER BY c.sort_order), '[]'::jsonb) FROM "personalization_colors" c),
           $6
         WHERE NOT EXISTS (SELECT 1 FROM "personalized_products" WHERE slug = $1::varchar)`,
        [slug, name, description, template, JSON.stringify([{ label: "Nome", maxLength: 40, placeholder: example }]), order],
      );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "personalized_products" WHERE slug = ANY($1::varchar[])`, [KITS.map(([slug]) => slug)]);
    await queryRunner.query(`DROP INDEX "UQ_credit_entries_first"`);
    await queryRunner.query(`DELETE FROM "credit_entries" WHERE "kind" = 'first'`);
    await queryRunner.query(`ALTER TABLE "credit_entries" DROP CONSTRAINT "credit_entries_amount_check"`);
    await queryRunner.query(`ALTER TABLE "credit_entries" ADD CONSTRAINT "credit_entries_amount_check" CHECK ("amount" <> 0)`);
  }
}
