import { MigrationInterface, QueryRunner } from "typeorm";

/** [slug, nome, descrição, tipo de peça, texto de exemplo, ordem] */
const PRODUCTS: [string, string, string, string, string, number][] = [
  ["chaveiro-com-sobreposicao", "Chaveiro com sobreposição", "Letra ou palavra grossa atrás e o nome claro por cima, sem contorno. MÃE te amo, PAI te amo, inicial com nome.", "overlap_keychain", "Aline", 131],
  ["carimbo-circular-de-imagem", "Carimbo circular de imagem", "Carimbo curto com pega de ioiô, numa peça só, para o seu logo ou desenho.", "round_stamp", "Aline", 132],
  ["safari-para-colorir", "Safári para colorir", "Seis bichos do safári soltos, com linhas em relevo para pintar, e o nome da criança.", "coloring_safari", "Helena", 133],
  ["dinossauros-para-colorir", "Dinossauros para colorir", "Seis dinossauros soltos para pintar, um deles saindo do ovo.", "coloring_dinos", "Miguel", 134],
  ["fazendinha-para-colorir", "Fazendinha para colorir", "Vaca, porco, ovelha, galinha, pato e celeiro para pintar.", "coloring_farm", "Theo", 135],
  ["fundo-do-mar-para-colorir", "Fundo do mar para colorir", "Peixe, polvo, baleia, tartaruga, caranguejo e estrela para pintar.", "coloring_sea", "Alice", 136],
  ["frutinhas-para-colorir", "Frutinhas para colorir", "Seis frutas sorridentes para pintar e brincar de feira.", "coloring_fruits", "Laura", 137],
  ["espaco-para-colorir", "Espaço para colorir", "Foguete, astronauta, planeta, disco voador, estrela e lua para pintar.", "coloring_space", "Davi", 138],
  ["veiculos-para-colorir", "Veículos para colorir", "Carro, ônibus, avião, trem, barco e trator para pintar.", "coloring_vehicles", "Pedro", 139],
  ["reino-encantado-para-colorir", "Reino encantado para colorir", "Castelo, princesa, cavaleiro, dragão, unicórnio e coroa para pintar.", "coloring_kingdom", "Sofia", 140],
  ["tabuleiro-de-encaixe-para-pintar", "Tabuleiro de encaixe para pintar", "As figuras saem do tabuleiro para pintar e voltam cada uma para o seu lugar.", "coloring_board", "Bento", 141],
  ["quebra-cabeca-para-colorir", "Quebra-cabeça para colorir", "Pinte a cena do safári, separe as peças e monte de novo na bandeja.", "coloring_puzzle", "Lucas", 142],
  ["mandala-para-colorir", "Mandala para colorir", "Quatro mandalas de pétalas com a inicial no centro.", "coloring_mandala", "Marina", 143],
  ["nome-para-colorir", "Nome para colorir", "Cada letra do nome com uma textura diferente para pintar.", "coloring_name", "Alice", 144],
  ["vila-a-noite-para-colorir", "Vila à noite para colorir", "Casinhas, pinheiros e lua em duas peças: pinta a base e encaixa as linhas.", "coloring_village", "Vila", 145],
  ["cesta-de-pascoa-para-colorir", "Cesta de Páscoa para colorir", "Coelho, pintinho e cesta de ovos com os espaços rebaixados.", "coloring_easter", "Páscoa", 146],
];

/** Chaveiro com sobreposição, carimbo circular de imagem e a coleção de colorir, com todas as fontes e cores do catálogo. */
export class StudioColoring1785470000000 implements MigrationInterface {
  name = "StudioColoring1785470000000";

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
