import { MigrationInterface, QueryRunner } from "typeorm";

/** [slug, nome, descrição, tipo de peça, texto de exemplo, ordem] */
const PRODUCTS: [string, string, string, string, string, number][] = [
  ["placa-da-sala-de-aula", "Placa da sala de aula", "Quadro verde com moldura e maçã, caderno, lápis ou nuvem, com a turma e quem ensina.", "class_sign", "2º ano B", 239],
  ["abaco-de-casas", "Ábaco de unidade, dezena e centena", "Quatro hastes e 36 argolas coloridas para montar qualquer número até 9.999.", "place_abacus", "Marina", 240],
  ["relogio-de-aprender", "Relógio de aprender as horas", "Ponteiros que giram com o dedo, horas grandes no meio e minutos em volta. Fica em pé na mesa.", "learning_clock", "Marina", 241],
  ["fracoes-para-montar", "Frações para montar", "Discos ou barras repartidos em meios, terços e quartos, com uma bandeja para comparar.", "fraction_set", "Marina", 242],
  ["roda-da-tabuada", "Roda da tabuada", "Gire até o número e a janela mostra a tabuada dele inteira, do 1 ao 10.", "times_wheel", "Marina", 243],
  ["cavalete-de-livro", "Cavalete de livro com nome", "Livro, apostila ou tablet em pé para copiar a lição. Peças planas que encaixam sem cola.", "book_stand", "Marina", 244],
  ["apoio-de-pagina", "Apoio de página para o polegar", "Segura o livro aberto com uma mão só. O dedo entra no anel e os lados prendem as páginas.", "page_holder", "Marina", 245],
  ["marcador-de-livro-vazado", "Marcador de livro vazado", "Renda de flores, escamas, corações ou colmeia, com o nome no pé. Fino como cartão.", "open_bookmark", "Marina", 246],
  ["etiqueta-de-caderno", "Etiqueta de caderno em relevo", "Matéria, nome e turma numa plaquinha fina, para colar na capa.", "notebook_label", "Marina", 247],
  ["gancho-de-mesa-para-mochila", "Gancho de mesa para mochila", "Apoia na carteira e segura a mochila fora do chão, com o nome na tampa.", "bag_hook", "Marina", 248],
  ["tag-de-lancheira", "Tag de lancheira com alerta", "O nome e uma tarja com o que a criança não pode comer, para quem serve o lanche ver.", "lunch_tag", "Marina", 249],
  ["puxador-de-ziper", "Puxador de zíper com nome", "Grande o bastante para a mão pequena, em forma de lápis, nuvem ou dinossauro.", "zipper_pull", "Marina", 250],
  ["gabarito-de-desenho", "Gabarito de desenho com nome", "Oito figuras vazadas para contornar: formas, espaço, jardim, brincar ou festa.", "shape_stencil", "Marina", 251],
  ["esquadros-e-transferidor", "Esquadros e transferidor com nome", "Dois esquadros e um transferidor de 180 graus, com escala embutida e o nome em cada um.", "geometry_set", "Marina", 252],
  ["luva-de-borracha", "Luva de borracha com nome", "Capinha que veste a borracha, deixa a mão limpa e mostra de quem é.", "eraser_sleeve", "Marina", 253],
  ["porta-lapis-com-nome-grande", "Porta-lápis com nome grande", "O nome em letras grandes na frente do copo, numa placa que corre no trilho.", "name_cup", "Marina", 254],
  ["estojo-em-forma-de-lapis", "Estojo em forma de lápis", "Um lápis gigante que guarda os lápis de verdade. A ponta é a tampa, com rosca.", "pencil_tube", "Marina", 255],
];

/** As outras peças de volta às aulas: estojo, mochila, caderno, lição e sala. */
export class StudioSchoolMore1785630000000 implements MigrationInterface {
  name = "StudioSchoolMore1785630000000";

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
