import { MigrationInterface, QueryRunner } from "typeorm";

/** Endereço, nome, descrição, molde, letras no nome e exemplo. */
const MODELS: [slug: string, name: string, description: string, template: string, most: number, example: string][] = [
  ["chaveiro-nome-com-laco", "Chaveiro nome com laço", "O nome numa plaquinha com um laço em cima, no estilo coquette. Para mochila, chave e bolsa.", "bow_keychain", 20, "Marina"],
  ["chaveiro-silhueta-de-carro", "Chaveiro silhueta de carro com nome", "Cinco silhuetas de carro, com o nome na lataria e o telefone atrás. Para quem acabou de tirar a carta ou de comprar o carro.", "car_keychain", 18, "Marina"],
  ["chaveiro-capacete-com-numero", "Chaveiro capacete com número", "Capacete de lado com a viseira em outra cor, o nome embaixo e o número da moto ou do kart em cima.", "helmet_keychain", 18, "Marina"],
  ["chaveiro-placa-de-prova", "Chaveiro placa de prova", "Miniatura da placa de número: motocross, kart, rali ou corrida de rua, com nome, prova e data.", "race_keychain", 18, "Marina"],
  ["organizador-de-cabo-com-nome", "Organizador de cabo com nome", "Enrole o cabo na cintura da peça e prenda a ponta no rasgo. O nome fica de fora, à vista.", "cable_wrap", 18, "Marina"],
  ["coracao-partido-do-casal", "Coração partido do casal", "Duas metades que se encaixam e formam um coração: uma para cada um, com nome e a data dividida atrás.", "broken_heart", 32, "Marina & Pedro"],
  ["topper-de-cupcake", "Topper de cupcake com nome ou idade", "Plaquinha no palito para espetar no doce, ou montada num anel que vira lembrança. Cole a lista e baixe a mesa inteira.", "cupcake_pick", 20, "Marina"],
  ["base-de-velas-em-numero", "Base de velas palito em número ou nome", "O número da idade, a inicial ou o nome deitado na mesa, com um furo para cada vela. Ele mesmo distribui as velas.", "candle_base", 12, "15"],
  ["enfeite-sagrada-familia", "Enfeite Sagrada Família com nome", "José, Maria e o Menino em silhueta lisa, com o sobrenome da família embaixo. Fica em pé na mesa.", "holy_family", 28, "Família Souza"],
  ["plaquinha-de-formatura", "Plaquinha de formatura com nome", "Capelo, nome, curso e ano. Em pé na mesa do bolo ou no palito, para a foto.", "grad_sign", 26, "Marina"],
  ["mexedor-de-drink-com-nome", "Mexedor de drink com nome", "Haste fina com o nome na ponta: cada convidado acha o copo dele. Ponta em remo para misturar.", "drink_stirrer", 18, "Marina"],
  ["peso-de-balao-com-nome", "Peso de balão com nome", "Segura o balão de gás na mesa, com o nome de quem faz festa. Atrás cabem moedas, para quem usa vários balões.", "balloon_weight", 20, "Marina"],
  ["leque-de-mao-com-nome", "Leque de mão com nome", "Leque leve de cabo curto, com nome e frase. Lembrança que se usa na própria festa, na missa e no show.", "hand_fan", 24, "Marina"],
  ["arvore-da-familia", "Árvore da família com nomes", "Tronco com o sobrenome e uma folha para cada pessoa, até doze. Vazada: pesa pouco e a parede aparece por trás.", "family_tree", 24, "Família Souza"],
  ["tag-de-cha-de-bebe", "Tag de chá de bebê com nome", "Etiqueta redonda para a lembrancinha: nome do bebê, figura e data. Saem dezenas numa mesa só.", "shower_tag", 20, "Marina"],
  ["ima-de-pezinhos", "Ímã de pezinhos com nome e data", "Os dois pezinhos do bebê com nome, data, peso e altura. Ímã atrás para a geladeira, ou lembrança de maternidade.", "feet_magnet", 20, "Marina"],
  ["moldura-de-ultrassom", "Moldura do ultrassom e do bebê", "Duas janelas lado a lado: o ultrassom e a primeira foto, com nome em cima e legenda embaixo de cada uma.", "scan_frame", 24, "Marina"],
  ["regua-de-crescimento", "Régua de crescimento de encaixe", "Gomos de 15 cm que se encaixam na parede, com número a cada 5 cm e o nome no de cima. Comece na altura que quiser.", "growth_ruler", 18, "Marina"],
  ["divisoria-de-cabideiro", "Divisória de cabideiro por tamanho", "Discos que separam as roupinhas por tamanho no cabideiro, um para cada etiqueta que você escrever, com o nome do bebê.", "closet_divider", 18, "Marina"],
  ["organizador-de-lacos", "Organizador de laços e presilhas", "Nome em cima e tiras onde as presilhas prendem, com barra para as tiaras. Pendura na parede do quarto.", "bow_hanger", 20, "Marina"],
  ["guirlanda-de-aniversarios", "Guirlanda de aniversários da família", "Placa com o sobrenome e doze plaquinhas de mês penduradas, com o nome e o dia de cada aniversário. Você escreve a lista.", "birthday_garland", 26, "Família Souza"],
  ["alca-de-copo-termico-com-nome", "Alça de copo térmico com nome", "Alça com o nome no cabo e dois aros que abraçam o copo. Você dá as medidas do seu, de 590 ml a 1,2 litro.", "tumbler_handle", 18, "Marina"],
  ["estacao-de-tamper", "Estação de tamper e distribuidor", "Um lugar para o tamper, o distribuidor e o porta-filtro da máquina de espresso, com o nome na frente.", "tamper_station", 24, "Marina"],
  ["etiqueta-clipe-de-prateleira", "Etiquetas clipe de prateleira", "Uma etiqueta para cada item da lista, com um clipe que morde a borda da prateleira. Despensa, loja e armário.", "shelf_label", 24, "Marina"],
  ["desfolhador-de-ervas", "Desfolhador de ervas com nome", "Passe o ramo no furo e puxe: as folhas ficam, o talo sai. Sete tamanhos, do tomilho à couve.", "herb_stripper", 20, "Marina"],
  ["quadro-de-tampinhas", "Quadro de tampinhas com nome", "A coleção de tampinhas de garrafa vira quadro: cada uma encaixa no seu lugar, no formato que você escolher.", "cap_board", 24, "Marina"],
  ["descanso-de-colher-com-nome", "Descanso de colher com nome", "Prato raso que segura a colher suja ao lado do fogão, com apoio para até três cabos e o nome no fundo.", "spoon_rest", 22, "Marina"],
  ["clipe-de-pacote-com-nome", "Clipe de pacote com nome do alimento", "Canaleta e vareta que fecham o pacote de ponta a ponta, com a etiqueta do que tem dentro e a validade.", "bag_seal", 20, "Arroz"],
  ["estojo-de-passaporte", "Estojo de passaporte com nome", "Caixa fina de tampa corrediça para um ou mais passaportes e os cartões de embarque, com nome e destino na tampa.", "passport_case", 24, "Marina"],
  ["organizador-de-comprimidos-da-semana", "Organizador de comprimidos da semana", "Sete vãos, com os dias em português na tampa que corre: abre um dia de cada vez. Até três horários por dia.", "pill_box", 24, "Marina"],
  ["estojo-de-chupeta", "Estojo de chupeta com nome", "Caixinha arejada com argola para prender na bolsa. A chupeta que cai no passeio tem reserva limpa.", "pacifier_case", 18, "Marina"],
  ["porta-saquinhos-para-passeio", "Porta-saquinhos para passeio", "O rolo de saquinhos fica dentro e sai um por vez pela fenda. Argola para a guia e o nome do pet na tampa.", "waste_bags", 16, "Thor"],
  ["estojo-de-palhetas", "Estojo de palhetas com nome", "Caixinha de bolso com dois ou três vãos para separar as palhetas por espessura.", "pick_case", 18, "Rafael"],
  ["caixa-de-iscas", "Caixa de iscas com nome", "Divisões para anzol, chumbada, girador e isca artificial pequena. Você escolhe quantas colunas e fileiras.", "bait_box", 22, "Rafael"],
  ["estojo-de-dados-de-rpg", "Estojo de dados de RPG com nome", "Um vão para cada dado do jogo de sete: não batem, não rolam e não somem. Nome do personagem e nível na tampa.", "dice_vault", 20, "Rafael"],
  ["caixa-de-cartoes-de-memoria", "Caixa de cartões SD e microSD", "Um vão raso para cada cartão, que não bate no outro. Você escolhe quantos SD e quantos microSD.", "card_vault", 20, "Marina"],
  ["caixa-de-parafusos", "Caixa de parafusos com etiquetas", "Um vão para cada medida da sua lista, com a etiqueta em alto-relevo na tampa. Parafuso, bucha, arruela, conta e botão.", "screw_box", 22, "Oficina"],
  ["comedouro-lento-com-nome", "Comedouro lento com nome", "Tigela com obstáculos no fundo: o bicho come devagar, engole menos ar e se distrai. Quatro desenhos e três portes.", "slow_feeder", 16, "Thor"],
  ["pata-na-mao-com-nome", "Pata na mão com nome", "A mão aberta e a patinha dentro dela, com nome e datas. Lembrança de quem foi, ou de quem acabou de chegar.", "paw_hand", 18, "Thor"],
  ["rolinho-de-petisco", "Rolinho de petisco com nome", "O bicho empurra, o rolinho gira e o petisco cai pelo furo. Abre de rosca para encher e lavar, com o nome na tampa.", "treat_barrel", 16, "Thor"],
  ["porta-guia-de-parede", "Porta-guia de parede", "Ganchos para guia, coleira e peitoral perto da porta, com o nome do pet. De dois a cinco ganchos.", "leash_rack", 18, "Thor"],
  ["arranhador-de-gato", "Arranhador de gato para papelão", "Moldura que segura tiras de papelão de caixa velha. Gastou, é só trocar o papelão: a moldura com o nome fica.", "cat_scratcher", 16, "Mia"],
  ["suporte-da-pazinha-de-areia", "Suporte da pazinha de areia", "A pá do banheiro do gato fica em pé, com a ponta escondida e os grãos caindo dentro. Lava fácil.", "scoop_stand", 16, "Mia"],
  ["comedouro-de-passaros", "Comedouro de pássaros de montar", "Bandejas que se empilham em quatro colunas, com telhado e furo para pendurar. Comece com uma e acrescente outras.", "bird_table", 26, "Família Souza"],
  ["suporte-de-secador-e-chapinha", "Suporte de secador e chapinha", "Dois garfos na parede: o secador num, a chapinha no outro. O nome do salão ou de quem usa fica em cima.", "hair_rack", 24, "Marina"],
  ["saboneteira-vazada-com-nome", "Saboneteira vazada com nome", "O sabonete fica no seco, em cima das frestas, e a água cai na bandeja de baixo, que sai para lavar.", "soap_tray", 20, "Marina"],
  ["porta-algodao-e-cotonete", "Porta-algodão e cotonete com nome", "Um tubo para a pilha de discos de algodão, com fenda para o dedo, e um vão para os cotonetes em pé.", "cotton_box", 20, "Marina"],
  ["expositor-de-esmaltes", "Expositor de esmaltes com nome", "Arquibancada para os vidrinhos, com um rebaixo para cada um. Para a penteadeira ou o balcão da manicure.", "polish_rack", 24, "Marina"],
  ["gancho-de-porta-com-inicial", "Gancho de porta com inicial", "Passa por cima da porta, sem furo, e segura a toalha. Um para cada pessoa da casa, com a inicial ou o nome.", "door_hook", 14, "Marina"],
  ["suporte-de-barbear", "Suporte de barbear com nome", "O aparelho em pé, o pincel e o pote de creme, cada um no seu lugar, com o nome na frente.", "shave_stand", 20, "Pedro"],
  ["estojo-de-escova-de-dentes", "Estojo de escova de dentes 2 em 1", "Dois vãos no mesmo estojo: a escova e o creme pequeno, ou duas escovas. Encaixa no meio, cabe na mesa de 180 mm e respira.", "brush_case", 18, "Marina"],
  ["escadinha-de-perfumes", "Escadinha de perfumes com nome", "Degraus largos para os frascos aparecerem todos, com uma bordinha que segura. Oca por baixo, gasta pouco.", "perfume_steps", 24, "Marina"],
  ["vaso-de-rede-para-hidroponia", "Vaso de rede para hidroponia", "Cestinho vazado que apoia na boca do pote ou do aquário, com uma aba para o nome da planta. Raiz na água, folha no seco.", "net_pot", 20, "Manjericão"],
  ["gotejador-de-garrafa-pet", "Gotejador de garrafa PET com nome", "Rosqueia na garrafa de refrigerante e espeta na terra: a planta bebe devagar enquanto você viaja. A aba diz qual planta é.", "bottle_dripper", 20, "Manjericão"],
  ["clipe-de-planta-para-aquario", "Clipe de planta para aquário", "Encaixa na borda do vidro e segura jiboia e outras mudas pelo caule, com a raiz na água. A plaquinha fica do lado de fora.", "aqua_clip", 18, "Jiboia"],
  ["sementeira-com-nome", "Sementeira com nome", "Nove células com furo de drenagem, para a muda sair inteira empurrando por baixo. O nome da planta vai na frente.", "seed_tray", 22, "Manjericão"],
  ["suporte-de-mangueira", "Suporte de mangueira com nome", "Três braços largos na parede, onde a mangueira enrola sem dobrar. Com a placa do quintal, da casa ou da horta.", "hose_rack", 24, "Família Souza"],
  ["tutor-de-tomate-de-montar", "Tutor de tomate de montar", "Módulos de 15 cm que se encaixam um no outro conforme o tomateiro cresce, com a placa do nome no de cima.", "plant_trellis", 20, "Tomate"],
  ["suporte-de-ferramentas-de-jardim", "Suporte de ferramentas de jardim", "Garfos na parede para pazinha, rastelinho e tesoura de poda, com o nome da horta em cima.", "garden_rack", 24, "Horta da Vó"],
  ["estacao-de-propagacao", "Estação de propagação com nome", "Base para tubos ou vidrinhos com água, onde o galho cria raiz à vista. De dois a seis lugares.", "cutting_bar", 22, "Jiboia"],
  ["organizador-do-banco-de-tras", "Organizador do banco de trás", "Porta-copo e vãos para lanche, lenço e brinquedo, com o nome da criança. Encaixa em outro igual pelos lados.", "seat_tidy", 20, "Marina"],
  ["clipe-de-oculos-para-quebra-sol", "Clipe de óculos para quebra-sol", "Morde o quebra-sol e segura a haste dos óculos, com o nome virado para você.", "visor_clip", 16, "Marina"],
  ["cestinha-de-porta-copos", "Cestinha de porta-copos do carro", "Encaixa no porta-copos e vira cesta para chave, moeda, controle do portão e álcool em gel.", "cup_basket", 18, "Marina"],
  ["suporte-de-botas-e-luvas", "Suporte de botas e luvas", "Dois braços longos para a bota secar de cabeça para baixo e dois ganchos para as luvas, com nome em cima.", "boot_rack", 24, "Marina"],
  ["cestinha-de-bike-infantil", "Cestinha de bike infantil com nome", "Cesta ripada para o guidão, com furos para duas tiras de velcro e o nome da criança na frente.", "bike_basket", 18, "Marina"],
  ["plaquinha-de-bike-infantil", "Plaquinha de bike infantil", "Placa de piloto para o guidão, com número e nome. Prende com abraçadeira, sem ferramenta.", "bike_plate", 18, "Theo"],
  ["porta-garrafinha-de-bike", "Porta-garrafinha de bike com nome", "Copo ripado que segura a garrafinha no quadro, com a furação padrão de dois parafusos.", "bottle_cage", 18, "Marina"],
  ["tigela-de-fio-para-trico", "Tigela de fio para tricô e crochê", "O novelo gira dentro e o fio sai pela fenda em gancho, sem pular nem embolar. Com o nome de quem tece.", "yarn_bowl", 18, "Marina"],
  ["rack-de-tintas", "Rack de tintas com nome", "Degraus com furo para cada frasco de tinta, conta-gotas ou pote. Escolha o diâmetro e quantas fileiras.", "paint_rack", 24, "Marina"],
  ["organizador-de-costura", "Organizador de costura com nome", "Pinos para carretel, furos para bobina e um vão para tesourinha, alfinete e fita métrica.", "sewing_tidy", 24, "Marina"],
  ["suporte-de-violao-de-parede", "Suporte de violão de parede", "Garfo largo para violão, guitarra, baixo ou cavaquinho, com o nome de quem toca na placa.", "guitar_hanger", 22, "Rafael"],
  ["organizador-de-linhas-de-bordado", "Organizador de linhas de bordado", "Uma cartela para cada meada, com o número da cor embaixo e o seu nome em cima. Cole a lista e saem todas.", "floss_cards", 18, "Marina"],
  ["organizador-de-capo-e-palhetas", "Organizador de capo, afinador e palhetas", "Um lugar em cima do amplificador ou da mesa para o que some na hora de tocar.", "gear_tidy", 20, "Rafael"],
  ["suporte-de-celular-tamanho-cartao", "Suporte de celular tamanho cartão", "Três peças finas que moram na carteira e montam um suporte de mesa. Bom brinde de empresa, com nome e telefone.", "phone_card", 22, "Marina"],
  ["suporte-de-relogio-inteligente", "Suporte de relógio inteligente", "Segura o carregador magnético em pé, com o cabo escondido atrás e o seu nome embaixo.", "watch_stand", 16, "Marina"],
  ["suporte-vertical-de-notebook", "Suporte vertical de notebook", "O notebook fechado fica em pé e libera a mesa. De um a três vãos, para notebook, tablet e teclado.", "laptop_dock", 20, "Marina"],
  ["organizador-de-cabos-usb", "Organizador de cabos USB com nome", "Cada cabo na sua fenda, com a ponta à mão e sem cair atrás da mesa. Etiqueta em relevo em cada vaga.", "cable_dock", 20, "Marina"],
  ["organizador-de-ferramentas-de-parede", "Organizador de ferramentas de parede", "Ganchos para chave e alicate e um garfo para o martelo, com o nome da oficina na placa.", "tool_rack", 24, "Oficina"],
  ["suporte-de-bits-hexagonais", "Suporte de bits hexagonais com nome", "Furo sextavado de 1/4 para cada bit, em degraus, com o tipo escrito no começo de cada fileira.", "bit_rack", 20, "Oficina"],
  ["porta-pilhas-aa-e-aaa", "Porta-pilhas AA e AAA com nome", "As pilhas em pé, cada uma no seu furo: você vê na hora quantas restam. Escolha quantas de cada.", "battery_rack", 22, "Família Souza"],
];
const FIRST_ORDER = 309;

/** Os outros 80, por categoria: viagem, cozinha, festa, bebê, pet, banheiro, jardim, carro e bike, hobby e oficina. */
export class StudioCategoryBatch1785740000000 implements MigrationInterface {
  name = "StudioCategoryBatch1785740000000";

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
