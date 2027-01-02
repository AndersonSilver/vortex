import { MigrationInterface, QueryRunner } from "typeorm";

/** Endereço, nome, descrição, molde, letras no nome e exemplo. */
const MODELS: [slug: string, name: string, description: string, template: string, most: number, example: string][] = [
  ["quebra-cabeca-do-nome", "Quebra-cabeça do nome", "Cada letra do nome é uma peça que encaixa no lugar dela. Sete cores, tabuleiro em cinco formatos e furo para ímã.", "name_puzzle", 24, "Marina"],
  ["alfabeto-de-encaixe", "Alfabeto de encaixe com nome", "Alfabeto, vogais ou números soltos numa bandeja com o nome. Com ímã, formam palavras na geladeira.", "letter_tray", 24, "Marina"],
  ["numeros-de-contar", "Números de contar com pinos", "Um cartão para cada número, com os furos certos. A criança conta colocando um pino em cada um.", "count_cards", 24, "Marina"],
  ["barras-de-numeros", "Barras de números de 1 a 10", "Cada barra tem o comprimento do número: somar vira encostar uma na outra. Bandeja com o nome.", "number_bars", 24, "Marina"],
  ["tabuada-deslizante", "Tabuada deslizante", "Duas réguas correm sobre a tabela e mostram a resposta onde se cruzam. Multiplicação ou soma, com o nome.", "slide_table", 24, "Marina"],
  ["roda-das-silabas", "Roda das sílabas", "Gire o disco: cada vogal encosta numa consoante e forma cinco sílabas por vez. Com o nome no meio.", "syllable_wheel", 24, "Marina"],
  ["mapa-do-brasil-de-encaixe", "Mapa do Brasil de encaixe", "Estados ou regiões como peças de quebra-cabeça, com sigla e capital, numa bandeja com o nome.", "brazil_map", 24, "Marina"],
  ["placa-em-braille", "Placa com nome em Braille", "O nome em letra grande e em Braille, nas medidas de leitura. Para mochila, carteira ou porta.", "braille_tag", 24, "Marina"],
  ["regua-de-leitura", "Régua de leitura com nome", "A janela mostra uma linha por vez e esconde o resto do texto. Também serve de marcador de página.", "reading_guide", 24, "Marina"],
  ["jogo-da-memoria", "Jogo da memória com nome", "Pares de figuras de um lado e o nome da criança no outro. Você escolhe o tema e quantos pares.", "memory_game", 24, "Marina"],
  ["domino-com-nome", "Dominó com nome", "De pontos, de figuras ou de número com quantidade. O nome vai no verso de cada pedra.", "domino_set", 24, "Marina"],
  ["prende-lapis-de-caderno", "Prende-lápis de caderno", "Um clipe na capa e um tubo com o nome: o lápis vai e volta junto com o caderno.", "pencil_keeper", 24, "Marina"],
  ["porta-cartao-de-onibus", "Porta-cartão de ônibus e carteirinha", "Capa rígida com o nome para o bilhete, a carteirinha ou o crachá. Deitado ou em pé, com argola ou fita.", "pass_holder", 24, "Marina"],
  ["sol-de-lapis-de-cor", "Sol de lápis de cor", "Os lápis de cor viram os raios e ficam todos à vista na mesa. De 6 a 16 lápis, com o nome no meio.", "pencil_sun", 24, "Marina"],
  ["organizador-de-mesa-com-nome", "Organizador de mesa com nome", "Lápis atrás, recados e clipes na frente, e o nome numa placa que troca sem cola.", "desk_tidy", 24, "Marina"],
  ["mini-armario-escolar", "Mini armário escolar", "Armário de corredor em miniatura, com porta que abre, prateleiras e o nome. Até três portas.", "mini_locker", 24, "Marina"],
  ["porta-marcadores-de-quadro", "Porta-marcadores de quadro", "Gruda no quadro branco com ímã e guarda as canetas, com o nome da turma ou de quem ensina.", "marker_rail", 24, "2º ano B"],
  ["passe-da-sala", "Passe da sala", "Banheiro, bebedouro, biblioteca, ajudante do dia: um passe para cada saída, com o nome de quem ensina.", "hall_pass", 24, "Profª Carla"],
  ["moedas-de-recompensa", "Moedas de recompensa", "Elogio ou valor de um lado, nome de quem ensina do outro. Para juntar e trocar por um combinado.", "reward_coins", 24, "Profª Carla"],
  ["roleta-da-sala", "Roleta da sala", "Gire a seta e sorteie nomes, tarefas, prêmios ou números. Você escreve o que vai em cada casa.", "class_spinner", 24, "2º ano B"],
  ["placa-do-primeiro-dia-de-aula", "Placa do primeiro dia de aula", "Para a foto de todo ano: o nome fica, e as plaquinhas de série e de ano trocam.", "first_day", 24, "Marina"],
  ["mochilinha-porta-doces", "Mochilinha porta-doces", "Caixinha em forma de mochila com o nome no bolso. Lembrancinha de volta às aulas.", "backpack_box", 24, "Marina"],
];
const FIRST_ORDER = 267;

/** Segunda leva de volta às aulas: aprender brincando, mesa de estudo, mochila e sala de aula. */
export class StudioSchoolBatch1785720000000 implements MigrationInterface {
  name = "StudioSchoolBatch1785720000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const [index, [slug, name, description, template, most, example]] of MODELS.entries()) {
      await queryRunner.query(
        `INSERT INTO "personalized_products"
           (slug, name, description, preview_template, text_fields, font_ids, color_ids, sort_order)
         SELECT $1::varchar, $2, $3, $4, $5::jsonb,
           (SELECT COALESCE(jsonb_agg(f.id ORDER BY f.sort_order), '[]'::jsonb) FROM "personalization_fonts" f),
           (SELECT COALESCE(jsonb_agg(c.id ORDER BY c.sort_order), '[]'::jsonb) FROM "personalization_colors" c),
           $6
         WHERE NOT EXISTS (SELECT 1 FROM "personalized_products" WHERE slug = $1::varchar)`,
        [slug, name, description, template, JSON.stringify([{ label: "Nome", maxLength: most, placeholder: example }]), FIRST_ORDER + index],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "personalized_products" WHERE slug = ANY($1)`, [MODELS.map(([slug]) => slug)]);
  }
}
