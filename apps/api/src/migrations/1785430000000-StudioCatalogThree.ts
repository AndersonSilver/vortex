import { MigrationInterface, QueryRunner } from "typeorm";

/** [slug, nome, descrição, tipo de peça, texto de exemplo, ordem] */
const PRODUCTS: [string, string, string, string, string, number][] = [
  ["chaveiro-inicial-com-nome", "Chaveiro inicial com nome", "A inicial grossa com o nome cursivo por cima. Serve também palavra curta, como MÃE.", "overlay_keychain", "Ana", 40],
  ["chaveiro-de-nome-3-cores", "Chaveiro de nome em três cores", "Nome com dois contornos em degraus e coraçõezinhos.", "color3_keychain", "Elisa", 41],
  ["chaveiro-icone-e-nome", "Chaveiro com ícone e nome", "Tira com ícone e nome, para mochila, estojo e mala.", "icon_keychain", "Laura", 42],
  ["chaveiro-de-bichinho", "Chaveiro de bichinho", "Coelho, urso ou gato com o nome na frente.", "animal_keychain", "Bento", 43],
  ["chaveiro-com-espelho", "Chaveiro com espelho", "Espelhinho redondo com a frase em arco em volta.", "mirror_keychain", "Melhor mãe do mundo", 44],
  ["chaveiro-para-botton", "Chaveiro para botton", "Moldura com argola em volta do seu botton.", "button_keychain", "Maria", 45],
  ["pingente", "Pingente", "Seu desenho vira pingente de pulseira, zíper ou bolsa.", "charm", "Maria", 46],
  ["pingente-da-familia", "Pingente da família", "Uma plaquinha por nome, ligadas por elos. Para pendurar na porta ou na parede.", "family_pendant", "Família", 47],
  ["chaveiro-de-carretel", "Chaveiro de carretel", "Carretel de filamento em miniatura com o seu nome na tampa.", "spool_keychain", "Vortex 3D", 48],
  ["ima-de-geladeira", "Ímã de geladeira", "Plaquinha com encaixe atrás para um ou dois ímãs.", "magnet", "Maria", 49],
  ["estojo-com-tampa", "Estojo com tampa", "Tubo para batom, pincel ou agulha, com o nome em relevo na vertical.", "tube_case", "Maria", 50],
  ["enfeite-floco-de-neve", "Enfeite floco de neve", "Floco com o nome no centro, vazado ou com fundo colorido.", "snowflake", "Aline", 51],
  ["enfeite-que-gira", "Enfeite que gira", "O anel com o nome gira dentro da guirlanda. Sai montado da impressora.", "spinning_snowflake", "Elisa", 52],
  ["enfeite-de-natal-com-nome", "Enfeite de Natal com nome", "Bola, pinheiro, sino, meia ou biscoito com o nome em relevo.", "xmas_ornament", "Maria", 53],
  ["enfeite-de-natal-para-botton", "Enfeite de Natal para botton", "Casinha de gengibre, estrela ou bola com o seu botton no centro.", "xmas_button", "Maria", 54],
  ["enfeite-porta-retrato", "Enfeite porta-retrato", "Guirlanda de azevinho com laço em volta da foto.", "photo_ornament", "2026", 55],
  ["contagem-regressiva-de-natal", "Contagem regressiva de Natal", "Gire o disco todo dia: a janelinha mostra quantos dias faltam.", "countdown", "Natal", 56],
  ["calendario-do-advento", "Calendário do advento", "Casinha com 24 gavetas numeradas para os docinhos.", "advent_calendar", "Feliz Natal", 57],
  ["arvore-de-natal-de-encaixe", "Árvore de Natal de encaixe", "Duas folhas que se cruzam e param em pé, com o nome na base.", "xmas_tree", "Família Souza", 58],
  ["etiqueta-de-presente", "Etiqueta de presente", "Etiqueta fina com o nome de quem ganha. Faz a lista inteira de uma vez.", "gift_tag", "Leo", 59],
  ["bandeirinhas-com-letras", "Bandeirinhas com letras", "Varal em que cada letra é uma bandeirinha.", "garland", "Festa", 60],
  ["porta-guardanapo", "Porta-guardanapo", "Anel de guardanapo com o nome do convidado.", "napkin_ring", "Clara", 61],
  ["suporte-de-bolo", "Suporte de bolo", "Prato com pé pregueado e o nome embutido no tampo.", "cake_stand", "Maria", 62],
  ["cumbuca", "Cumbuca", "Tigela em coração, nuvem ou bichinho, para doces e lembrancinhas.", "bowl", "Maria", 63],
  ["trofeu", "Troféu", "Figura em cima, plaquinha com o texto e base de encaixe.", "trophy", "Marina", 64],
  ["flor-com-nome", "Flor com nome", "Lembrancinha com uma tulipa e o nome na mesma haste.", "rose_name", "Aline", 65],
  ["placa-de-mesa-profissao", "Placa de mesa com profissão", "Ícone e nome em pé sobre a barra com o cargo.", "desk_sign", "LUANA", 66],
  ["quadro-com-moldura", "Quadro com moldura", "Quadro em relevo com moldura de outra cor e base de apoio.", "framed_sign", "Elisa", 67],
  ["placa-ripada", "Placa ripada", "Ripas verticais com o texto por cima e base de apoio.", "slat_sign", "Papai", 68],
  ["letra-de-palhinha", "Letra de palhinha", "Inicial com trama de palhinha e o nome por cima.", "rattan_letter", "Noah", 69],
  ["placa-varios-qr-codes", "Placa com vários QR codes", "Wi-Fi, cardápio e avaliação na mesma placa de balcão.", "qr_list", "Seja bem-vindo", 70],
  ["placa-de-arroba", "Placa de @ da rede social", "Seu @ em três camadas, para o balcão ou o fundo dos vídeos.", "social_sign", "vortex3d", 71],
  ["cartao-de-visita", "Cartão de visita", "Cartão fino com nome, contato e QR code.", "business_card", "Vortex 3D", 72],
  ["placa-para-unhas", "Placa para foto de unhas", "Placa do salão com recortes para apoiar os dedos na foto.", "nail_display", "Studio Bia", 73],
  ["placa-de-macaneta", "Placa de maçaneta", "Pendura na porta do quarto, com o nome e a lua.", "door_sign", "Theo", 74],
  ["suporte-de-foto-com-nome", "Suporte de foto com nome", "O nome em pé na frente e a foto na fenda de trás.", "photo_holder", "Maria", 75],
  ["porta-retrato-de-pendurar", "Porta-retrato de pendurar", "Moldura para foto com nome e flores aplicados.", "photo_frame", "Mãe", 76],
  ["porta-copo", "Porta-copo", "Base para copo com o nome ou o desenho em relevo.", "coaster", "Café", 77],
  ["clipe-de-papel", "Clipe de papel", "Clipe com nome ou desenho na ponta. Marca página também.", "paper_clip", "Ana", 78],
];

/** Mais 39 modelos do estúdio, com a seção de Natal, com todas as fontes e cores do catálogo. */
export class StudioCatalogThree1785430000000 implements MigrationInterface {
  name = "StudioCatalogThree1785430000000";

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
