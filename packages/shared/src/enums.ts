// "consignado" = usuário de uma loja física parceira que vende peças da Vortex em consignação.
// Fica ligado a uma ConsignmentStore e só enxerga o painel /consignado dela.
export const USER_ROLES = ["customer", "admin", "consignado"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const PRODUCT_BADGES = ["new", "hot", "sale"] as const;
export type ProductBadge = (typeof PRODUCT_BADGES)[number];

export const ORDER_STATUSES = [
  "pending",
  "printing",
  "shipped",
  "delivered",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Aguardando",
  printing: "Imprimindo",
  shipped: "Enviado",
  delivered: "Entregue",
  cancelled: "Cancelado",
};

// "bling" = pedido importado via Bling ERP, que centraliza os pedidos de qualquer loja/marketplace
// que o usuário conectar lá dentro (Shopee, TikTok Shop, Mercado Livre, etc) — ver Order.originLabel
// para saber de qual loja dentro do Bling o pedido veio.
export const ORDER_CHANNELS = ["site", "manual", "bling"] as const;
export type OrderChannel = (typeof ORDER_CHANNELS)[number];

export const ORDER_CHANNEL_LABELS: Record<OrderChannel, string> = {
  site: "Site",
  manual: "Manual",
  bling: "Bling",
};

export const PAYMENT_METHODS = ["pix", "card", "boleto"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = [
  "pending",
  "approved",
  "rejected",
  "refunded",
  "cancelled",
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

// "bling" = frete/rastreio controlado pela própria loja de origem (Shopee/TikTok/Mercado Livre etc),
// não pelos Correios/Melhor Envio do Vortex — usado nos pedidos importados via createMarketplaceOrder.
export const SHIPPING_METHODS = ["pac", "sedex", "pickup", "bling"] as const;
export type ShippingMethod = (typeof SHIPPING_METHODS)[number];

export const COUPON_TYPES = ["percent", "fixed", "free_shipping"] as const;
export type CouponType = (typeof COUPON_TYPES)[number];

export const DISCOUNT_TYPES = ["percent", "fixed"] as const;
export type DiscountType = (typeof DISCOUNT_TYPES)[number];

export const CUSTOM_QUOTE_STATUSES = ["pending", "quoted", "rejected"] as const;
export type CustomQuoteStatus = (typeof CUSTOM_QUOTE_STATUSES)[number];

export const FILAMENT_MATERIALS = [
  "PLA",
  "PETG",
  "ABS",
  "ABS_PLUS",
  "TPU",
  "NYLON",
  "RESIN",
  "OUTRO",
] as const;
export type FilamentMaterialType = (typeof FILAMENT_MATERIALS)[number];

export const FILAMENT_MATERIAL_LABELS: Record<FilamentMaterialType, string> = {
  PLA: "PLA",
  PETG: "PETG",
  ABS: "ABS",
  ABS_PLUS: "ABS+",
  TPU: "TPU",
  NYLON: "Nylon",
  RESIN: "Resina",
  OUTRO: "Outro",
};

export const FILAMENT_MOVEMENT_TYPES = ["purchase", "consumption", "adjustment", "waste"] as const;
export type FilamentMovementType = (typeof FILAMENT_MOVEMENT_TYPES)[number];

export const FILAMENT_MOVEMENT_TYPE_LABELS: Record<FilamentMovementType, string> = {
  purchase: "Compra",
  consumption: "Consumo",
  adjustment: "Ajuste",
  waste: "Perda",
};

export const PRINTER_STATUSES = ["idle", "printing", "maintenance", "offline"] as const;
export type PrinterStatus = (typeof PRINTER_STATUSES)[number];

export const PRINTER_STATUS_LABELS: Record<PrinterStatus, string> = {
  idle: "Ociosa",
  printing: "Imprimindo",
  maintenance: "Manutenção",
  offline: "Offline",
};

export const PRINT_JOB_STATUSES = ["queued", "printing", "done", "failed"] as const;
export type PrintJobStatus = (typeof PRINT_JOB_STATUSES)[number];

export const PRINT_JOB_STATUS_LABELS: Record<PrintJobStatus, string> = {
  queued: "Na fila",
  printing: "Imprimindo",
  done: "Concluído",
  failed: "Falhou",
};

export const PURCHASE_ORDER_STATUSES = ["pending", "received", "cancelled"] as const;
export type PurchaseOrderStatus = (typeof PURCHASE_ORDER_STATUSES)[number];

export const PURCHASE_ORDER_STATUS_LABELS: Record<PurchaseOrderStatus, string> = {
  pending: "Pendente",
  received: "Recebida",
  cancelled: "Cancelada",
};

// --- Controle de custos -------------------------------------------------------

/**
 * Comportamento do custo. Define para onde o gasto vai na formação de preço:
 * - direct_variable: entra no custo unitário do produto (filamento, embalagem);
 * - indirect_fixed: entra no overhead rateado por hora (aluguel, internet);
 * - capex: investimento em ativo, entra amortizado como depreciação mensal.
 */
export const EXPENSE_CATEGORY_KINDS = ["direct_variable", "indirect_fixed", "capex"] as const;
export type ExpenseCategoryKind = (typeof EXPENSE_CATEGORY_KINDS)[number];

export const EXPENSE_CATEGORY_KIND_LABELS: Record<ExpenseCategoryKind, string> = {
  direct_variable: "Custo variável",
  indirect_fixed: "Custo fixo",
  capex: "Investimento (ativo)",
};

/** O que a categoria movimenta quando a compra é recebida. */
export const EXPENSE_CATEGORY_TARGETS = ["none", "filament", "supply", "asset"] as const;
export type ExpenseCategoryTarget = (typeof EXPENSE_CATEGORY_TARGETS)[number];

export const EXPENSE_CATEGORY_TARGET_LABELS: Record<ExpenseCategoryTarget, string> = {
  none: "Nenhum (só despesa)",
  filament: "Estoque de filamento",
  supply: "Estoque de insumo",
  asset: "Ativo (equipamento/ferramenta)",
};

export const MEASUREMENT_UNITS = ["g", "kg", "un", "cx", "m", "L", "ml", "h"] as const;
export type MeasurementUnit = (typeof MEASUREMENT_UNITS)[number];

export const MEASUREMENT_UNIT_LABELS: Record<MeasurementUnit, string> = {
  g: "g",
  kg: "kg",
  un: "un",
  cx: "cx",
  m: "m",
  L: "L",
  ml: "ml",
  h: "h",
};

export const SUPPLY_MOVEMENT_TYPES = ["purchase", "consumption", "adjustment", "waste"] as const;
export type SupplyMovementType = (typeof SUPPLY_MOVEMENT_TYPES)[number];

export const SUPPLY_MOVEMENT_TYPE_LABELS: Record<SupplyMovementType, string> = {
  purchase: "Compra",
  consumption: "Consumo",
  adjustment: "Ajuste",
  waste: "Perda",
};

export const ASSET_STATUSES = ["active", "maintenance", "retired"] as const;
export type AssetStatus = (typeof ASSET_STATUSES)[number];

export const ASSET_STATUS_LABELS: Record<AssetStatus, string> = {
  active: "Em uso",
  maintenance: "Em manutenção",
  retired: "Baixado",
};

export const RECURRENCE_PERIODS = ["monthly", "yearly"] as const;
export type RecurrencePeriod = (typeof RECURRENCE_PERIODS)[number];

export const RECURRENCE_PERIOD_LABELS: Record<RecurrencePeriod, string> = {
  monthly: "Mensal",
  yearly: "Anual",
};

export const EXPENSE_PAYMENT_METHODS = ["pix", "card", "boleto", "cash", "transfer", "other"] as const;
export type ExpensePaymentMethod = (typeof EXPENSE_PAYMENT_METHODS)[number];

export const EXPENSE_PAYMENT_METHOD_LABELS: Record<ExpensePaymentMethod, string> = {
  pix: "Pix",
  card: "Cartão",
  boleto: "Boleto",
  cash: "Dinheiro",
  transfer: "Transferência",
  other: "Outro",
};

/** De onde o lançamento do livro de despesas veio. */
export const EXPENSE_SOURCES = ["purchase_order", "recurring", "depreciation", "manual"] as const;
export type ExpenseSource = (typeof EXPENSE_SOURCES)[number];

export const EXPENSE_SOURCE_LABELS: Record<ExpenseSource, string> = {
  purchase_order: "Compra",
  recurring: "Despesa fixa",
  depreciation: "Depreciação",
  manual: "Lançamento manual",
};

// --- Consignação ---------------------------------------------------------------

/**
 * Movimento do estoque de uma loja consignada:
 * - shipment: peças enviadas pela Vortex para a loja (entrada);
 * - sale: peças que a loja vendeu no balcão (saída, gera débito a repassar);
 * - return: peças devolvidas para a Vortex (saída);
 * - adjustment: correção de contagem feita pelo admin (entrada ou saída).
 */
export const CONSIGNMENT_MOVEMENT_TYPES = ["shipment", "sale", "return", "adjustment"] as const;
export type ConsignmentMovementType = (typeof CONSIGNMENT_MOVEMENT_TYPES)[number];

export const CONSIGNMENT_MOVEMENT_TYPE_LABELS: Record<ConsignmentMovementType, string> = {
  shipment: "Envio",
  sale: "Venda",
  return: "Devolução",
  adjustment: "Ajuste",
};

export const CONSIGNMENT_REQUEST_STATUSES = ["pending", "approved", "shipped", "rejected", "cancelled"] as const;
export type ConsignmentRequestStatus = (typeof CONSIGNMENT_REQUEST_STATUSES)[number];

export const CONSIGNMENT_REQUEST_STATUS_LABELS: Record<ConsignmentRequestStatus, string> = {
  pending: "Aguardando aprovação",
  approved: "Aprovado",
  shipped: "Enviado",
  rejected: "Recusado",
  cancelled: "Cancelado",
};

export const CONSIGNMENT_PAYMENT_METHODS = ["pix", "cash", "transfer", "other"] as const;
export type ConsignmentPaymentMethod = (typeof CONSIGNMENT_PAYMENT_METHODS)[number];

export const CONSIGNMENT_PAYMENT_METHOD_LABELS: Record<ConsignmentPaymentMethod, string> = {
  pix: "Pix",
  cash: "Dinheiro",
  transfer: "Transferência",
  other: "Outro",
};

// ---- Personalizados (produtos com nome/texto do cliente, encomendados pelo WhatsApp) ----

export const PERSONALIZATION_FONT_STYLES = ["cursiva", "bold", "infantil", "elegante"] as const;
export type PersonalizationFontStyle = (typeof PERSONALIZATION_FONT_STYLES)[number];

export const PERSONALIZATION_FONT_STYLE_LABELS: Record<PersonalizationFontStyle, string> = {
  cursiva: "Cursiva",
  bold: "Bold",
  infantil: "Infantil",
  elegante: "Elegante",
};

// Acabamento do filamento. Muda só como a prévia pinta a peça (brilho e transparência).
export const PERSONALIZATION_COLOR_FINISHES = ["solid", "metallic", "translucent"] as const;
export type PersonalizationColorFinish = (typeof PERSONALIZATION_COLOR_FINISHES)[number];

export const PERSONALIZATION_COLOR_FINISH_LABELS: Record<PersonalizationColorFinish, string> = {
  solid: "Fosco",
  metallic: "Metálico",
  translucent: "Translúcido",
};

// Modelo de peça do estúdio. Cada produto escolhe um; produto novo não precisa de modelo novo.
export const PREVIEW_TEMPLATES = [
  "text",
  "text_base",
  "cake_topper",
  "keychain",
  "plaque",
  "box",
  "string_art",
  "cookie_cutter",
  "stamp",
  "ejector",
  "coloring",
  "bookmark",
  "big_letter",
  "qr_plaque",
  "pet_tag",
  "layered_sign",
  "name_keychain",
  "nfc_keychain",
  "pix_plaque",
  "wifi_plaque",
  "pot",
  "tray",
  "pen_holder",
  "roller",
  "lamp",
  "puzzle",
  "can_opener",
  "folding_box",
  "overlay_keychain",
  "color3_keychain",
  "icon_keychain",
  "animal_keychain",
  "mirror_keychain",
  "button_keychain",
  "charm",
  "family_pendant",
  "spool_keychain",
  "magnet",
  "tube_case",
  "snowflake",
  "spinning_snowflake",
  "xmas_ornament",
  "xmas_button",
  "photo_ornament",
  "countdown",
  "advent_calendar",
  "xmas_tree",
  "gift_tag",
  "garland",
  "napkin_ring",
  "cake_stand",
  "bowl",
  "trophy",
  "rose_name",
  "desk_sign",
  "framed_sign",
  "slat_sign",
  "rattan_letter",
  "qr_list",
  "social_sign",
  "business_card",
  "nail_display",
  "door_sign",
  "photo_holder",
  "photo_frame",
  "coaster",
  "paper_clip",
  "floral_letter",
  "lamp_letter",
  "sunken_letter",
  "resin_letter",
  "birth_letter",
  "shell_letter",
  "glitter_letter",
  "overlap_sign",
  "line_art",
  "side_bookmark",
  "dome_ejector",
  "lash_case",
  "lipstick_case",
  "screw_pot",
  "dough_stamps",
  "tissue_box",
  "button_tube",
  "fit_test",
  "fabric_frame",
  "fabric_card",
  "fabric_bookmark",
  "stained_bookmark",
  "double_bookmark",
  "glitter_topper",
  "cookie_ornament",
  "sticker_box",
  "coloring_two",
  "coloring_sunken",
  "radial_art",
  "string_handle",
  "layered_plaque",
  "layered_qr",
  "layered_art",
  "multipart_image",
  "resin_keychain",
  "wall_text",
  "split_letters",
  "eva_stamp",
  "button_magnet",
  "rose_keychain",
  "rose_scrunchie",
  "thermo_mold",
  "mini_mic",
  "grid_cutter",
  "stick_stand",
  "mini_tiles",
  "rattan_panel",
  "carrot_keychain",
  "scratch_counter",
  "button_test",
  "mug",
  "gift_box",
  "overlap_keychain",
  "round_stamp",
  "coloring_safari",
  "coloring_dinos",
  "coloring_farm",
  "coloring_sea",
  "coloring_fruits",
  "coloring_space",
  "coloring_vehicles",
  "coloring_kingdom",
  "coloring_board",
  "coloring_puzzle",
  "coloring_mandala",
  "coloring_name",
  "coloring_village",
  "coloring_easter",
  "vase_nautilus",
  "vase_ribbon",
  "vase_dunes",
  "vase_basalt",
  "vase_origami",
  "vase_rock",
  "vase_crystals",
  "vase_artichoke",
  "vase_shell",
  "vase_stones",
  "vase_stump",
  "vase_pineapple",
  "vase_turtle",
  "vase_owl",
  "vase_octopus",
  "vase_elephant",
  "vase_snake",
  "vase_armadillo",
  "vase_whale",
  "vase_capybara",
  "vase_cat",
  "vase_castle",
  "vase_padlock",
  "vase_camera",
  "vase_helmet",
  "vase_teapot",
  "vase_robot",
  "lithophane",
  "phone_stand",
  "team_coaster",
  "team_opener",
  "pet_feeder",
  "piggy_bank",
  "house_number",
  "key_holder",
  "wall_clock",
  "gamer_stand",
  "board_game",
  "medal",
  "jewelry_box",
  "flexi_pet",
  "star_map",
  "perpetual_calendar",
  "jersey",
  "routine_board",
  "scene_lamp",
  "can_holder",
  "proposal_box",
  "family_topper",
  "candy_number",
  "baby_rattle",
  "photo_book",
  "bookends",
  "remote_holder",
  "spice_rack",
  "cloud_shelf",
  "paper_holder",
  "gear_name",
  "spin_top",
  "dice_tower",
  "card_holder",
  "ball_maze",
  "earring_stand",
  "card_stand",
  "open_sign",
  "clinic_hook",
  "job_trophy",
  "easter_bunny",
  "flower_bouquet",
  "dad_caddy",
  "pumpkin_lamp",
  "june_party",
  "clicker_keychain",
  "name_gyro",
  "school_tag",
  "ring_keychain",
  "shoe_keychain",
  "faith_keychain",
  "logo_batch",
  "name_earrings",
  "maternity_sign",
  "month_plaques",
  "neon_sign",
  "articulated_doll",
  "controller_wall",
  "pencil_topper",
  "name_ruler",
  "bottle_tag",
  "subject_clip",
  "teacher_stamp",
  "pencil_case",
  "trace_letters",
  "pencil_tube",
  "name_cup",
  "eraser_sleeve",
  "geometry_set",
  "shape_stencil",
  "zipper_pull",
  "lunch_tag",
  "bag_hook",
  "notebook_label",
  "open_bookmark",
  "page_holder",
  "book_stand",
  "times_wheel",
  "fraction_set",
  "learning_clock",
  "place_abacus",
  "class_sign",
  "school_set",
  "easter_set",
  "mother_set",
  "couple_set",
  "reading_stand",
  "name_puzzle",
  "letter_tray",
  "count_cards",
  "number_bars",
  "slide_table",
  "syllable_wheel",
  "brazil_map",
  "braille_tag",
  "reading_guide",
  "memory_game",
  "domino_set",
  "pencil_keeper",
  "pass_holder",
  "pencil_sun",
  "desk_tidy",
  "mini_locker",
  "marker_rail",
  "hall_pass",
  "reward_coins",
  "class_spinner",
  "first_day",
  "backpack_box",
  "plate_keychain",
  "luggage_tag",
  "parking_sign",
  "cup_adapter",
  "helmet_hook",
  "filter_holder",
  "capsule_holder",
  "glass_charms",
  "saint_topper",
  "place_card",
  "infinity_heart",
  "tooth_box",
  "paw_cleaner",
  "food_scoop",
  "brush_stand",
  "makeup_tidy",
  "plant_stake",
  "hummingbird_feeder",
  "deck_box",
  "medal_rack",
  "hoodie_mug",
  "varsity_mug",
  "puffer_mug",
  "jersey_mug",
  "suit_mug",
  "barrel_mug",
] as const;
export type PreviewTemplate = (typeof PREVIEW_TEMPLATES)[number];

export const PREVIEW_TEMPLATE_LABELS: Record<PreviewTemplate, string> = {
  string_art: "Moldura com fios e base",
  text: "Letreiro recortado",
  text_base: "Recorte em pé sobre base",
  cake_topper: "Topo de bolo",
  keychain: "Chaveiro com relevo",
  plaque: "Placa com relevo",
  box: "Tampa com relevo",
  cookie_cutter: "Cortador com marcador",
  stamp: "Carimbo com cabo",
  ejector: "Ejetor de doce",
  coloring: "Desenho para colorir",
  bookmark: "Marcador de página",
  big_letter: "Letra grande com nome",
  qr_plaque: "Placa de QR code",
  pet_tag: "Plaquinha de pet",
  layered_sign: "Letreiro de três camadas",
  name_keychain: "Chaveiro de nome",
  nfc_keychain: "Chaveiro com NFC",
  pix_plaque: "Placa Pix",
  wifi_plaque: "Placa de Wi-Fi",
  pot: "Pote com tampa",
  tray: "Bandeja",
  pen_holder: "Porta-canetas",
  roller: "Rolo de textura",
  lamp: "Luminária de LED",
  puzzle: "Quebra-cabeça",
  can_opener: "Abridor de latinha",
  folding_box: "Caixa que dobra",
  overlay_keychain: "Chaveiro com nome sobreposto",
  color3_keychain: "Chaveiro de nome em três cores",
  icon_keychain: "Chaveiro com ícone e nome",
  animal_keychain: "Chaveiro de bichinho",
  mirror_keychain: "Chaveiro com espelho",
  button_keychain: "Chaveiro para botton",
  charm: "Pingente",
  family_pendant: "Pingente da família",
  spool_keychain: "Chaveiro de carretel",
  magnet: "Ímã de geladeira",
  tube_case: "Estojo com tampa",
  snowflake: "Enfeite floco de neve",
  spinning_snowflake: "Enfeite que gira",
  xmas_ornament: "Enfeite de Natal com nome",
  xmas_button: "Enfeite de Natal para botton",
  photo_ornament: "Enfeite porta-retrato",
  countdown: "Contagem regressiva de Natal",
  advent_calendar: "Calendário do advento",
  xmas_tree: "Árvore de Natal de encaixe",
  gift_tag: "Etiqueta de presente",
  garland: "Bandeirinhas com letras",
  napkin_ring: "Porta-guardanapo",
  cake_stand: "Suporte de bolo",
  bowl: "Cumbuca",
  trophy: "Troféu",
  rose_name: "Flor com nome",
  desk_sign: "Placa de mesa com profissão",
  framed_sign: "Quadro com moldura",
  slat_sign: "Placa ripada",
  rattan_letter: "Letra de palhinha",
  qr_list: "Placa com vários QR codes",
  social_sign: "Placa de @ da rede social",
  business_card: "Cartão de visita",
  nail_display: "Placa para foto de unhas",
  door_sign: "Placa de maçaneta",
  photo_holder: "Suporte de foto com nome",
  photo_frame: "Porta-retrato de pendurar",
  coaster: "Porta-copo",
  paper_clip: "Clipe de papel",
  floral_letter: "Letra floral",
  lamp_letter: "Letra luminária",
  sunken_letter: "Letra com nome rebaixado",
  resin_letter: "Letra com borda para resina",
  birth_letter: "Letra com dados do nascimento",
  shell_letter: "Letra com fundo de EVA ou papel",
  glitter_letter: "Letra com brilho por dentro",
  overlap_sign: "Letreiro de duas palavras",
  line_art: "Desenho de linhas em pé",
  side_bookmark: "Marcador com nome para fora",
  dome_ejector: "Ejetor arredondado",
  lash_case: "Porta-pente de cílios",
  lipstick_case: "Porta-batom",
  screw_pot: "Pote com tampa de rosca",
  dough_stamps: "Pote com carimbos de massinha",
  tissue_box: "Caixa de lenços redonda",
  button_tube: "Organizador de botton",
  fit_test: "Teste de encaixe e rosca",
  fabric_frame: "Quadro de tule",
  fabric_card: "Cartão de visita com tule",
  fabric_bookmark: "Marcador com tule",
  stained_bookmark: "Marcador vitral",
  double_bookmark: "Marcador dupla face",
  glitter_topper: "Topo de bolo com brilho",
  cookie_ornament: "Enfeite com cara de biscoito",
  sticker_box: "Caixa de figurinhas",
  coloring_two: "Colorir em duas partes",
  coloring_sunken: "Colorir com desenho afundado",
  radial_art: "Moldura com fios em raio",
  string_handle: "Placa de @ com fios",
  layered_plaque: "Placa em camadas",
  layered_qr: "Placa em camadas com QR codes",
  layered_art: "Quadro em camadas",
  multipart_image: "Imagem em peças de encaixe",
  resin_keychain: "Chaveiro para resina",
  wall_text: "Letras de parede com gabarito",
  split_letters: "Letreiro de letras separadas",
  eva_stamp: "Molde de carimbo de EVA",
  button_magnet: "Ímã de Natal para botton",
  rose_keychain: "Chaveiro de rosa com texto",
  rose_scrunchie: "Rosa para elástico de cabelo",
  thermo_mold: "Molde de termoformagem",
  mini_mic: "Mini microfone com logo",
  grid_cutter: "Cortador em grade",
  stick_stand: "Suporte de palito",
  mini_tiles: "Mini azulejos de metrô",
  rattan_panel: "Painel de palhinha",
  carrot_keychain: "Chaveiro de cenoura",
  scratch_counter: "Contador de metas",
  button_test: "Teste de tamanho de botton",
  mug: "Caneca com alça",
  gift_box: "Caixa de presente para caneca",
  overlap_keychain: "Chaveiro com sobreposição",
  round_stamp: "Carimbo circular de imagem",
  coloring_safari: "Safári para colorir",
  coloring_dinos: "Dinossauros para colorir",
  coloring_farm: "Fazendinha para colorir",
  coloring_sea: "Fundo do mar para colorir",
  coloring_fruits: "Frutinhas para colorir",
  coloring_space: "Espaço para colorir",
  coloring_vehicles: "Veículos para colorir",
  coloring_kingdom: "Reino encantado para colorir",
  coloring_board: "Tabuleiro de encaixe para pintar",
  coloring_puzzle: "Quebra-cabeça para colorir",
  coloring_mandala: "Mandala para colorir",
  coloring_name: "Nome para colorir",
  coloring_village: "Vila à noite para colorir",
  coloring_easter: "Cesta de Páscoa para colorir",
  vase_nautilus: "Vaso náutilo",
  vase_ribbon: "Vaso redemoinho",
  vase_dunes: "Vaso dunas",
  vase_basalt: "Vaso basalto",
  vase_origami: "Vaso origami",
  vase_rock: "Vaso rocha partida",
  vase_crystals: "Vaso drusa",
  vase_artichoke: "Vaso alcachofra",
  vase_shell: "Vaso babado",
  vase_stones: "Vaso seixos",
  vase_stump: "Vaso toco",
  vase_pineapple: "Vaso abacaxi",
  vase_turtle: "Vaso tartaruga",
  vase_owl: "Vaso coruja",
  vase_octopus: "Vaso polvo",
  vase_elephant: "Vaso elefante",
  vase_snake: "Vaso cobra",
  vase_armadillo: "Vaso tatu",
  vase_whale: "Vaso baleia",
  vase_capybara: "Vaso capivara",
  vase_cat: "Vaso gato",
  vase_castle: "Vaso castelo",
  vase_padlock: "Vaso cadeado",
  vase_camera: "Vaso câmera",
  vase_helmet: "Vaso escafandro",
  vase_teapot: "Vaso bule",
  vase_robot: "Vaso robô",
  lithophane: "Litofania com foto",
  phone_stand: "Suporte de celular",
  team_coaster: "Porta-copo de time",
  team_opener: "Abridor de garrafa de time",
  pet_feeder: "Comedouro de pet",
  piggy_bank: "Cofrinho",
  house_number: "Número de casa",
  key_holder: "Porta-chaves de parede",
  wall_clock: "Relógio de parede",
  gamer_stand: "Suporte de controle e headset",
  board_game: "Jogo com caixinha",
  medal: "Medalha",
  jewelry_box: "Porta-joias",
  flexi_pet: "Bichinho articulado",
  star_map: "Mapa das estrelas",
  perpetual_calendar: "Calendário eterno",
  jersey: "Camisa de time",
  routine_board: "Quadro de rotina",
  scene_lamp: "Luminária de cena",
  can_holder: "Porta-lata",
  proposal_box: "Caixa de aliança",
  family_topper: "Topo de bolo com bonecos",
  candy_number: "Número com porta-doces",
  baby_rattle: "Chocalho de maternidade",
  photo_book: "Livro com foto e mensagem",
  bookends: "Aparador de livros",
  remote_holder: "Porta-controle remoto",
  spice_rack: "Porta-temperos com etiqueta",
  cloud_shelf: "Prateleira nuvem infantil",
  paper_holder: "Porta-papel divertido",
  gear_name: "Engrenagens com nome",
  spin_top: "Pião com lançador",
  dice_tower: "Torre de dados",
  card_holder: "Porta-cartas de baralho",
  ball_maze: "Labirinto de bolinha",
  earring_stand: "Expositor de brincos",
  card_stand: "Porta-cartão de visita",
  open_sign: "Placa aberto e fechado",
  clinic_hook: "Porta-jaleco e estetoscópio",
  job_trophy: "Troféu por profissão",
  easter_bunny: "Coelho porta-ovo",
  flower_bouquet: "Buquê com nome no vaso",
  dad_caddy: "Suporte do pai",
  pumpkin_lamp: "Abóbora luminária",
  june_party: "Arraial de mesa",
  clicker_keychain: "Chaveiro clicker com nome",
  name_gyro: "Giro antiestresse com nome",
  school_tag: "Tag de mochila",
  ring_keychain: "Porta-aliança de treino",
  shoe_keychain: "Chaveiro tênis de corrida",
  faith_keychain: "Chaveiro de fé",
  logo_batch: "Lote de chaveiros com logo",
  name_earrings: "Brincos com inicial",
  maternity_sign: "Placa porta-maternidade",
  month_plaques: "Plaquinhas de mesversário",
  neon_sign: "Letreiro neon de LED",
  articulated_doll: "Robô articulado com nome",
  controller_wall: "Suporte de parede para controles",
  pencil_topper: "Ponteira de lápis",
  name_ruler: "Régua com nome",
  bottle_tag: "Identificador de garrafinha",
  subject_clip: "Separador de matéria",
  teacher_stamp: "Carimbo da professora",
  pencil_case: "Estojo com nome",
  trace_letters: "Letras e números de traçar",
  pencil_tube: "Estojo em forma de lápis",
  name_cup: "Porta-lápis com nome grande",
  eraser_sleeve: "Luva de borracha",
  geometry_set: "Esquadros e transferidor",
  shape_stencil: "Gabarito de desenho",
  zipper_pull: "Puxador de zíper",
  school_set: "Kit escolar com nome",
  easter_set: "Kit caça aos ovos",
  mother_set: "Kit Dia das Mães",
  couple_set: "Kit Dia dos Namorados",
  reading_stand: "Suporte de livro dobrável",
  name_puzzle: "Quebra-cabeça do nome",
  letter_tray: "Alfabeto de encaixe com nome",
  count_cards: "Números de contar com pinos",
  number_bars: "Barras de números de 1 a 10",
  slide_table: "Tabuada deslizante",
  syllable_wheel: "Roda das sílabas",
  brazil_map: "Mapa do Brasil de encaixe",
  braille_tag: "Placa com nome em Braille",
  reading_guide: "Régua de leitura com nome",
  memory_game: "Jogo da memória com nome",
  domino_set: "Dominó com nome",
  pencil_keeper: "Prende-lápis de caderno",
  pass_holder: "Porta-cartão de ônibus e carteirinha",
  pencil_sun: "Sol de lápis de cor",
  desk_tidy: "Organizador de mesa com nome",
  mini_locker: "Mini armário escolar",
  marker_rail: "Porta-marcadores de quadro",
  hall_pass: "Passe da sala",
  reward_coins: "Moedas de recompensa",
  class_spinner: "Roleta da sala",
  first_day: "Placa do primeiro dia de aula",
  backpack_box: "Mochilinha porta-doces",
  plate_keychain: "Chaveiro placa de carro",
  luggage_tag: "Tag de mala",
  parking_sign: "Plaquinha de para-brisa",
  cup_adapter: "Adaptador de porta-copos",
  helmet_hook: "Suporte de capacete",
  filter_holder: "Porta-filtro de café",
  capsule_holder: "Porta-cápsulas de café",
  glass_charms: "Marcadores de taça",
  saint_topper: "Topo de bolo de fé",
  place_card: "Marcador de lugar",
  infinity_heart: "Coração infinito do casal",
  tooth_box: "Caixinha do primeiro dentinho",
  paw_cleaner: "Limpador de patas",
  food_scoop: "Colher dosadora de ração",
  brush_stand: "Porta-escovas da família",
  makeup_tidy: "Organizador de maquiagem",
  plant_stake: "Plaquinha de planta",
  hummingbird_feeder: "Bebedouro de beija-flor",
  deck_box: "Caixa de deck",
  medal_rack: "Porta-medalhas",
  lunch_tag: "Tag de lancheira",
  bag_hook: "Gancho de mesa para mochila",
  notebook_label: "Etiqueta de caderno",
  open_bookmark: "Marcador vazado",
  page_holder: "Apoio de página",
  book_stand: "Cavalete de livro",
  times_wheel: "Roda da tabuada",
  fraction_set: "Frações para montar",
  learning_clock: "Relógio de aprender",
  place_abacus: "Ábaco de casas",
  class_sign: "Placa da sala de aula",
  hoodie_mug: "Caneca moletom",
  varsity_mug: "Caneca jaqueta college",
  puffer_mug: "Caneca jaqueta puffer",
  jersey_mug: "Caneca camisa de time",
  suit_mug: "Caneca terno",
  barrel_mug: "Caneca barril",
};


export const PERSONALIZED_ORDER_STATUSES = [
  "new",
  "in_contact",
  "confirmed",
  "producing",
  "done",
  "cancelled",
] as const;
export type PersonalizedOrderStatus = (typeof PERSONALIZED_ORDER_STATUSES)[number];

export const PERSONALIZED_ORDER_STATUS_LABELS: Record<PersonalizedOrderStatus, string> = {
  new: "Nova",
  in_contact: "Em conversa",
  confirmed: "Confirmada",
  producing: "Produzindo",
  done: "Entregue",
  cancelled: "Cancelada",
};
