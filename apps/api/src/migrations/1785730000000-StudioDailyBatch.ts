import { MigrationInterface, QueryRunner } from "typeorm";

/** Endereço, nome, descrição, molde, letras no nome e exemplo. */
const MODELS: [slug: string, name: string, description: string, template: string, most: number, example: string][] = [
  ["chaveiro-placa-de-carro", "Chaveiro placa de carro com nome", "Miniatura de placa no padrão Mercosul com o nome, o apelido ou a placa de verdade. De carro ou de moto, com recado atrás.", "plate_keychain", 18, "Marina"],
  ["tag-de-mala-com-qr", "Tag de mala com QR de contato", "Nome na frente; atrás, telefone, e-mail e um QR que abre a conversa com quem perdeu a mala.", "luggage_tag", 24, "Marina"],
  ["plaquinha-de-para-brisa", "Plaquinha de para-brisa com telefone", "“Precisa sair? Me ligue”: número grande, QR do WhatsApp e um verso para virar quando o carro anda.", "parking_sign", 24, "Marina"],
  ["porta-filtro-de-cafe", "Porta-filtro de café com nome", "Xícara que guarda os filtros de papel, com vapor em cima e pires. Nas medidas do seu filtro, na mesa ou na parede.", "filter_holder", 24, "Marina"],
  ["porta-capsulas-de-cafe", "Porta-cápsulas de café com nome", "As cápsulas descem no trilho: tira uma embaixo, a próxima desce. Escolha o tamanho, as colunas e as fileiras.", "capsule_holder", 24, "Marina"],
  ["marcador-de-taca-com-nome", "Marcadores de taça com nome", "Anel aberto que abraça a haste da taça. Cole a lista de convidados e baixe todos de uma vez.", "glass_charms", 24, "Marina"],
  ["topo-de-bolo-de-fe", "Topo de bolo de fé com nome", "Nossa Senhora Aparecida, cruz, pomba ou coração, com nome e frase. Para batizado, crisma e comunhão.", "saint_topper", 24, "Marina"],
  ["marcador-de-lugar", "Marcador de lugar com nome", "Plaquinha de mesa com pé, um nome por convidado. Tem linha para a mesa e furo para um ramo de verdade.", "place_card", 28, "Marina"],
  ["coracao-infinito-do-casal", "Coração infinito do casal", "Dois corações que viram um infinito, com os dois nomes dentro e a data embaixo. Na mesa ou na parede.", "infinity_heart", 32, "Marina & Pedro"],
  ["caixinha-do-primeiro-dentinho", "Caixinha do primeiro dentinho", "Guarda o primeiro dentinho e o primeiro cachinho, ou os vinte dentes de leite, com nome e data na tampa.", "tooth_box", 24, "Marina"],
  ["limpador-de-patas", "Limpador de patas com nome", "Copo com água e um miolo flexível de lâminas: a pata entra suja e sai limpa. Três tamanhos.", "paw_cleaner", 18, "Thor"],
  ["colher-dosadora-de-racao", "Colher dosadora de ração com nome", "A medida certa de cada refeição, com o nome do pet no cabo. Escolha o volume e ela se redimensiona.", "food_scoop", 18, "Thor"],
  ["porta-escovas-da-familia", "Porta-escovas com os nomes da família", "Um lugar para cada escova com o nome embaixo, vaga para a pasta e bandeja que recolhe a água.", "brush_stand", 28, "Família Souza"],
  ["organizador-de-maquiagem", "Organizador de maquiagem com nome", "Degraus para pincéis, paletas e batons, com o nome na frente. Três arrumações.", "makeup_tidy", 24, "Marina"],
  ["plaquinha-de-planta", "Plaquinha de planta com nome e data", "Estaca para vaso e canteiro: nome, dia da semeadura, quanto sol e quanta água a planta pede.", "plant_stake", 26, "Manjericão"],
  ["bebedouro-de-beija-flor", "Bebedouro de beija-flor com nome", "Prato fundo com tampa florida e poleiro em volta. Pendura por três cordões e abre inteiro para lavar.", "hummingbird_feeder", 26, "Família Souza"],
  ["adaptador-de-porta-copos", "Adaptador de porta-copos do carro", "O copo térmico grande passa a caber no porta-copos de fábrica. Você dá as duas medidas e o nome.", "cup_adapter", 20, "Marina"],
  ["suporte-de-capacete", "Suporte de parede para capacete", "Braço firme para o capacete, com o nome em destaque e ganchos para jaqueta, luva e chave.", "helmet_hook", 22, "Marina"],
  ["caixa-de-deck-com-nome", "Caixa de deck com nome", "Caixa para cartas de jogo no tamanho do seu deck, com protetor ou sem, e vão para dados e fichas.", "deck_box", 22, "Marina"],
  ["porta-medalhas-com-nome", "Porta-medalhas com nome", "Nome, esporte, prova e tempos na placa, com uma fila de ganchos para as medalhas.", "medal_rack", 24, "Marina"],
];
const FIRST_ORDER = 289;

/** O dia a dia com nome: carro, viagem, café, festa, pet, banheiro, jardim e coleção. */
export class StudioDailyBatch1785730000000 implements MigrationInterface {
  name = "StudioDailyBatch1785730000000";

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
