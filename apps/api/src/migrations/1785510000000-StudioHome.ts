import { MigrationInterface, QueryRunner } from "typeorm";

/** [slug, nome, descrição, tipo de peça, texto de exemplo, ordem] */
const PRODUCTS: [string, string, string, string, string, number][] = [
  ["bichinho-articulado", "Bichinho articulado com nome", "Dragão, axolote, centopeia, salsicha ou polvo que sai da mesa mexendo, com uma letra do nome em cada gomo.", "flexi_pet", "Theo", 180],
  ["porta-chaves-com-nome", "Porta-chaves de parede", "Placa com o nome da família, ganchos de encaixe e lugar para o escudo do time ou o bichinho.", "key_holder", "Família Souza", 181],
  ["relogio-de-parede", "Relógio de parede", "Mostrador com escudo, nome ou foto em camadas e caixa que esconde o mecanismo.", "wall_clock", "Aqui é torcida", 182],
  ["suporte-gamer", "Suporte de controle e headset", "Base com o nome do jogador, berço para o controle e coluna para o headset.", "gamer_stand", "Player 1", 183],
  ["numero-de-casa", "Número de casa", "Placa de fachada com número grande, nome da rua ou da família e furos para parafuso.", "house_number", "128", 184],
  ["jogo-com-nome", "Jogo com nome", "Jogo da velha, dominó ou dama, com a caixinha e o nome de quem ganha o presente.", "board_game", "Helena", 185],
  ["medalha-personalizada", "Medalha", "Medalha de campeonato, escola ou corrida, com verso gravado e passador para a fita.", "medal", "Campeão", 186],
  ["porta-joias", "Porta-joias", "Gaveteiro, caixinha ou bandeja com o nome, texturas e lugar para anéis.", "jewelry_box", "Isabela", 187],
];

/** Peças de parede, jogos, medalha, porta-joias, suporte gamer e bichinho articulado, com todas as fontes e cores do catálogo. */
export class StudioHome1785510000000 implements MigrationInterface {
  name = "StudioHome1785510000000";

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
