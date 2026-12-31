import { MigrationInterface, QueryRunner } from "typeorm";

/** [slug, nome, descrição, tipo de peça, texto de exemplo, ordem] */
const PRODUCTS: [string, string, string, string, string, number][] = [
  ["robo-articulado-com-nome", "Robô articulado com nome", "Boneco articulado de quinze peças que monta sem cola: faz pose, segura coisas e vem com base e nome.", "articulated_doll", "Theo", 219],
  ["porta-alianca-de-treino", "Porta-aliança de treino", "Kettlebell de bolso com tampa de rosca: a aliança fica guardada enquanto você treina.", "ring_keychain", "Rafa", 220],
  ["chaveiro-tenis-de-corrida", "Chaveiro tênis de corrida", "Tênis em camadas coloridas, com o nome na sola e a distância da prova no lado.", "shoe_keychain", "Bruno", 221],
  ["chaveiro-de-fe-com-nome", "Chaveiro de fé com nome", "Aparecida, cruz, pomba ou peixe em camadas, com o nome ou uma frase embaixo.", "faith_keychain", "Maria", 222],
  ["lote-de-chaveiros-com-logo", "Lote de chaveiros com logo", "A logo da empresa, do evento ou da turma em 5 a 50 chaveiros iguais, já arrumados nas placas.", "logo_batch", "Ateliê", 223],
  ["chaveiro-clicker-com-nome", "Chaveiro clicker com nome", "Uma tecla de verdade por letra: aperta e faz clique. Usa switch de teclado mecânico comum.", "clicker_keychain", "Theo", 224],
  ["giro-antiestresse-com-nome", "Giro antiestresse com nome", "Anéis que giram soltos um dentro do outro, com o nome no meio. Sai da mesa já montado.", "name_gyro", "Marina", 225],
  ["tag-de-mochila-com-nome", "Tag de mochila com nome", "Nome e turma na frente, telefone de quem cuida atrás. Mochila, lápis, ônibus, nuvem ou foguete.", "school_tag", "Valentina", 226],
  ["letreiro-neon-de-led", "Letreiro neon de LED", "Nome ou frase em linha de luz, com canal para neon flexível ou fita de LED. O grande sai em partes.", "neon_sign", "Júlia", 227],
  ["placa-porta-maternidade", "Placa porta-maternidade", "Cena em relevo, faixa com o nome do bebê e uma linha para data, peso e altura.", "maternity_sign", "Maria Eduarda", 228],
  ["plaquinhas-de-mesversario", "Plaquinhas de mesversário", "Doze plaquinhas, de 1 mês a 1 ano, e a base com o nome do bebê para a foto de cada mês.", "month_plaques", "Theo", 229],
  ["suporte-de-parede-para-controles", "Suporte de parede para controles", "Painel com o nome do jogador e apoio para o controle. De um a quatro no mesmo arquivo.", "controller_wall", "Theo", 230],
  ["brincos-com-inicial", "Brincos com inicial", "Par leve e vazado com a inicial ou uma figura, e a cartela da marca para vender pronto.", "name_earrings", "Bia", 231],
];

/** As peças que mais vendem nos marketplaces e que o estúdio ainda não tinha. */
export class StudioMarket1785610000000 implements MigrationInterface {
  name = "StudioMarket1785610000000";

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
