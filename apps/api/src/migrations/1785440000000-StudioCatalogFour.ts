import { MigrationInterface, QueryRunner } from "typeorm";

/** [slug, nome, descrição, tipo de peça, texto de exemplo, ordem] */
const PRODUCTS: [string, string, string, string, string, number][] = [
  ["letra-floral", "Letra floral", "Inicial funda com folhas e flores por dentro e o nome na frente.", "floral_letter", "Helena", 79],
  ["letra-luminaria", "Letra luminária com nome", "Letra oca para fita de LED de 5 V, com frente translúcida e o nome contra a luz.", "lamp_letter", "Elisa", 80],
  ["letra-com-nome-rebaixado", "Letra com nome rebaixado", "O nome fica afundado na letra, em outra cor, e aceita resina.", "sunken_letter", "Rafael", 81],
  ["letra-para-resina", "Letra com borda para resina", "Letra e nome com bordinha alta para encher de resina colorida.", "resin_letter", "Gabriel", 82],
  ["letra-dados-do-nascimento", "Letra com dados do nascimento", "Inicial, nome e cartões de encaixe com data, hora, peso e altura.", "birth_letter", "Elisa", 83],
  ["letra-com-fundo-de-eva", "Letra com fundo de EVA ou papel", "Contorno fundo com tampa atrás que prende EVA com glitter, papel ou tecido.", "shell_letter", "Clara", 84],
  ["letra-com-brilho", "Letra com brilho por dentro", "Compartimento fechado para purpurina, com janela de acetato e o nome por cima.", "glitter_letter", "Aline", 85],
  ["letreiro-de-duas-palavras", "Letreiro de duas palavras", "Uma palavra grande em pé e outra encaixada na frente.", "overlap_sign", "Mãe", 86],
  ["desenho-de-linhas-em-pe", "Desenho de linhas em pé", "Um desenho só de traços, em pé numa base com o nome.", "line_art", "Para você", 87],
  ["marcador-com-nome-para-fora", "Marcador com nome para fora", "Cartão estampado que fica no livro, com a frase aparecendo na beira.", "side_bookmark", "Boa leitura", 88],
  ["ejetor-de-doce-arredondado", "Ejetor de doce arredondado", "O doce sai abaulado em cima, com o desenho marcado.", "dome_ejector", "Maria", 89],
  ["porta-pente-de-cilios", "Porta-pente de cílios", "Estojo fino com tampa de rosca e furo para argola.", "lash_case", "Studio Bia", 90],
  ["porta-batom", "Porta-batom", "Estojo com tampa de rosca e o seu desenho em volta.", "lipstick_case", "Maria", 91],
  ["pote-com-tampa-de-rosca", "Pote com tampa de rosca", "Do potinho de miçanga ao pote alto, com o desenho na parede.", "screw_pot", "Laços", 92],
  ["carimbos-de-massinha", "Pote com carimbos de massinha", "Pote de rosca com carimbos de dois lados dentro.", "dough_stamps", "Theo", 93],
  ["caixa-de-lencos-redonda", "Caixa de lenços redonda", "Caixa ripada para um rolo de papel, com furo na tampa.", "tissue_box", "com carinho", 94],
  ["organizador-de-botton", "Organizador de insumos de botton", "Tubo com janela na frente e tampa que fecha com um giro curto.", "button_tube", "Frente 44 mm", 95],
  ["teste-de-encaixe-e-rosca", "Teste de encaixe e rosca", "Descubra a folga da sua impressora antes de imprimir peças de encaixe.", "fit_test", "Folga", 96],
  ["quadro-de-tule", "Quadro de tule", "O desenho parece flutuar: é impresso direto sobre o tule.", "fabric_frame", "Elisa", 97],
  ["cartao-de-visita-com-tule", "Cartão de visita com tule", "Cartão com janela de tecido e as letras presas nela.", "fabric_card", "Studio Bia", 98],
  ["marcador-com-tule", "Marcador de página com tule", "Tira de tule com o desenho preso nela e furo para fita.", "fabric_bookmark", "Sonhe", 99],
  ["marcador-vitral", "Marcador vitral", "Base translúcida com contornos pretos, como vitral.", "stained_bookmark", "Maria", 100],
  ["marcador-dupla-face", "Marcador dupla face", "Desenho e estampa embutidos dos dois lados.", "double_bookmark", "Marina", 101],
  ["topo-de-bolo-com-brilho", "Topo de bolo com brilho", "Globo com purpurina atrás do acetato, o nome e a idade.", "glitter_topper", "Elisa", 102],
  ["enfeite-de-biscoito", "Enfeite com cara de biscoito", "Qualquer desenho vira biscoito decorado com glacê.", "cookie_ornament", "Maria", 103],
  ["caixa-de-figurinhas", "Caixa de figurinhas", "Caixa com suporte e tampa, na medida da figurinha.", "sticker_box", "Álbum", 104],
  ["colorir-em-duas-partes", "Colorir em duas partes", "Pinte a base e encaixe as linhas por cima no final.", "coloring_two", "Alice", 105],
  ["colorir-com-desenho-afundado", "Colorir com desenho afundado", "Espaços rebaixados: a tinta não escorre.", "coloring_sunken", "Bento", 106],
  ["moldura-com-fios-em-raio", "Moldura com fios em raio", "Os fios se encontram no centro, atrás do desenho.", "radial_art", "Mia", 107],
  ["placa-de-arroba-com-fios", "Placa de @ com fios", "Seu @ suspenso por fios numa moldura comprida.", "string_handle", "@suamarca", 108],
  ["placa-em-camadas", "Placa em camadas", "Placa lisa na frente e outra de ripas ou palhinha atrás.", "layered_plaque", "Studio Bia", 109],
  ["placa-em-camadas-com-qr-codes", "Placa em camadas com QR codes", "Lista de QR codes na frente, com ripas ou palhinha atrás.", "layered_qr", "Bem-vindo", 110],
  ["quadro-em-camadas", "Quadro em camadas", "Cada cor é uma folha recortada, empilhada sobre a anterior.", "layered_art", "Serra", 111],
  ["imagem-em-pecas-de-encaixe", "Imagem em peças de encaixe", "Cada cor da imagem vira peças que se encaixam numa base.", "multipart_image", "Maria", 112],
  ["chaveiro-para-resina", "Chaveiro com borda para resina", "Desenho cercado por uma parede alta, para encher de resina.", "resin_keychain", "Lia", 113],
  ["letras-de-parede", "Letras de parede com gabarito", "Letras soltas e uma placa que marca o lugar de cada uma na parede.", "wall_text", "Família", 114],
  ["letreiro-de-letras-separadas", "Letreiro de letras separadas", "Cada letra é uma peça: o nome pode ser maior que a mesa.", "split_letters", "Elisa", 115],
  ["molde-de-carimbo-de-eva", "Molde de carimbo de EVA", "Aperte a massa de EVA no molde e ela vira carimbo.", "eva_stamp", "Feito à mão", 116],
  ["ima-de-natal-para-botton", "Ímã de Natal para botton", "Guirlanda com laço para a foto em botton, com dois ímãs atrás.", "button_magnet", "Natal", 117],
  ["chaveiro-de-rosa", "Chaveiro de rosa com texto", "Rosa com folhas e a frase em arco.", "rose_keychain", "Melhor mãe do mundo", 118],
  ["rosa-para-elastico", "Rosa para elástico de cabelo", "Rosa em camadas com passador atrás.", "rose_scrunchie", "Rosa", 119],
  ["molde-de-termoformagem", "Molde de termoformagem", "Macho e fêmea para dar volume a uma placa fina aquecida.", "thermo_mold", "Amor", 120],
  ["mini-microfone", "Mini microfone com logo", "O transmissor sem fio vai dentro do cubo, com três faces trocáveis.", "mini_mic", "Vortex", 121],
  ["cortador-em-grade", "Cortador de retângulos em grade", "Corta vários retângulos iguais de uma vez.", "grid_cutter", "Grade", 122],
  ["suporte-de-palito", "Suporte de palito", "Base para palito, haste de balão ou bandeirinha ficar em pé.", "stick_stand", "Maria", 123],
  ["mini-azulejos", "Mini azulejos de metrô", "Paredinha de azulejos com rejunte de outra cor, com ou sem nome.", "mini_tiles", "NOAH", 124],
  ["painel-de-palhinha", "Painel de palhinha", "Trama para móvel ou parede, em partes que se encaixam.", "rattan_panel", "Painel", 125],
  ["chaveiro-de-cenoura", "Chaveiro de cenoura com nome", "Cenourinha com o nome na vertical, para a Páscoa.", "carrot_keychain", "Laura", 126],
  ["contador-de-metas", "Contador de metas", "Tire uma pastilha a cada passo até a meta.", "scratch_counter", "Minha meta", 127],
  ["teste-de-botton", "Teste de tamanho de botton", "Cinco anéis para achar a medida certa do seu botton.", "button_test", "44", 128],
];

/** Mais 50 modelos do estúdio, com rosca, tule, resina e camadas, com todas as fontes e cores do catálogo. */
export class StudioCatalogFour1785440000000 implements MigrationInterface {
  name = "StudioCatalogFour1785440000000";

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
