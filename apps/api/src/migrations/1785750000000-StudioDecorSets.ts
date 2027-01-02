import { MigrationInterface, QueryRunner } from "typeorm";

/** Endereço, nome, descrição, molde, letras no nome e exemplo. */
const MODELS: [slug: string, name: string, description: string, template: string, most: number, example: string][] = [
  ["conjunto-decorativo-gratidao", "Conjunto decorativo Gratidão", "A palavra grossa em pé, um vasinho com folhagem e a bandeja canelada. Troque a palavra, o vaso, o ramo e as cores.", "decor_gratitude", 24, "Gratidão"],
  ["conjunto-decorativo-deus-e-bom", "Conjunto decorativo Deus é bom", "Palavra em bloco, cursiva dourada por cima e cruz com ramo de trigo, tudo numa bandeja oval.", "decor_god", 26, "Deus é bom"],
  ["conjunto-decorativo-fe", "Conjunto decorativo Fé com frase", "Letras altas com a frase atravessada em dourado e uma cruz ao lado. Para a sala, o altar ou de presente.", "decor_faith", 26, "Fé inabalável"],
  ["conjunto-decorativo-lar-doce-lar", "Conjunto decorativo Lar doce lar", "Duas linhas em bloco com “doce” em cursiva no meio, vasinho em espiral e ramo de trigo.", "decor_home", 26, "Lar doce lar"],
  ["conjunto-decorativo-amor", "Conjunto decorativo Amor", "Letras redondas, vaso ondulado e lavanda. Troque pelo nome do casal ou de quem vai ganhar.", "decor_love", 24, "Amor"],
  ["conjunto-decorativo-ore-e-confie", "Conjunto decorativo Ore e confie", "Frase em dois tempos, com vaso facetado e ramo de oliveira numa bandeja de frisos.", "decor_pray", 26, "Ore e confie"],
  ["conjunto-decorativo-da-familia", "Conjunto decorativo com sobrenome da família", "O sobrenome em bloco, “família” em cursiva e a casinha com coração na janela. Bom presente de casa nova.", "decor_family", 28, "Família Souza"],
  ["conjunto-de-mesa-com-nome-e-profissao", "Conjunto de mesa com nome e profissão", "O nome em pé, a profissão por cima e um porta-canetas, para consultório, salão e recepção.", "decor_desk", 28, "Marina Psicóloga"],
  ["gaveta-discreta-com-nome", "Gaveta discreta com nome", "Caixa canelada com gaveta que corre, para absorvente, remédio ou maquiagem. Escolha o tamanho e as divisórias.", "discreet_drawer", 20, "Marina"],
  ["vaso-lapidado-com-inicial", "Vaso lapidado com inicial", "Cortado como pedra preciosa, com a inicial em cada face ou o nome dando a volta. Acompanha pratinho.", "gem_planter", 12, "Marina"],
  ["vaso-autoirrigavel-com-nome", "Vaso autoirrigável com nome", "A água fica no pote de fora e sobe pela terra: regue uma vez por semana. Oito texturas e o nome na frente.", "wick_planter", 16, "Marina"],
  ["vaso-de-parede-com-nome", "Vaso de parede com nome", "Meia cuia canelada com as costas em arco. Dois parafusos e a planta sobe para a parede.", "wall_planter", 16, "Marina"],
  ["torre-de-vasos-de-montar", "Torre de vasos de montar com nome", "Andares que empilham e giram, cada um com um vasinho do lado, e porta-canetas no alto.", "tower_planter", 14, "Marina"],
  ["vaso-moldura-com-trelica", "Vaso moldura com treliça e nome", "Um arco em volta da planta, com treliça para ela subir, pote que sai para regar e o nome na frente.", "frame_planter", 16, "Marina"],
];
const FIRST_ORDER = 389;

/** Conjuntos decorativos de bandeja, gaveta discreta e vasos de montar. */
export class StudioDecorSets1785750000000 implements MigrationInterface {
  name = "StudioDecorSets1785750000000";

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
