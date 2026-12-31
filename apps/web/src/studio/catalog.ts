import type { PersonalizedProductDTO, PreviewTemplate } from "@vortex/shared";

/** Grupos da lista de modelos, na ordem em que aparecem. A chave vai no endereço da página. */
export const GROUPS = {
  natal: "Natal",
  chaveiros: "Chaveiros",
  letreiros: "Letreiros e placas",
  "letra-grande": "Letra grande",
  confeitaria: "Confeitaria",
  aniversario: "Aniversário e festa",
  lembrancinhas: "Lembrancinhas",
  "qr-code": "QR Code e negócios",
  times: "Times",
  pets: "Pets",
  vasos: "Vasos",
  casa: "Casa e decoração",
  luminarias: "Luminárias",
  fios: "Moldura com fios",
  escritorio: "Escritório",
  marcadores: "Marcadores de página",
  gamer: "Gamer e jogos",
  colorir: "Colorir e brincar",
  botton: "Botton e testes",
} as const;
export type Group = keyof typeof GROUPS;
export const GROUP_KEYS = Object.keys(GROUPS) as Group[];
export const isGroup = (key: string | null): key is Group => (GROUP_KEYS as (string | null)[]).includes(key);

/** Seções da tela de modelos. Cada grupo mora em uma só. */
export const FAMILIES: { key: string; name: string; about: string; groups: Group[] }[] = [
  { key: "festas", name: "Festas e datas", about: "Do topo do bolo à lembrancinha.", groups: ["aniversario", "confeitaria", "lembrancinhas", "natal"] },
  { key: "nomes", name: "Nomes e letras", about: "O nome da pessoa vira a peça.", groups: ["letreiros", "letra-grande", "chaveiros", "marcadores"] },
  { key: "lar", name: "Para a casa", about: "Vasos, luz e o que organiza o dia.", groups: ["vasos", "casa", "luminarias", "fios", "pets"] },
  { key: "negocio", name: "Loja e escritório", about: "Balcão, mesa e sinalização.", groups: ["qr-code", "escritorio", "botton"] },
  { key: "diversao", name: "Diversão", about: "Jogos, times e peças para pintar.", groups: ["times", "gamer", "colorir"] },
];

/**
 * Em que grupos cada tipo de peça aparece. Pode ser mais de um: o topo de bolo serve a quem procura
 * confeitaria e a quem procura festa. O primeiro grupo é o rótulo do card.
 */
export const TEMPLATE_GROUPS: Record<PreviewTemplate, [Group, ...Group[]]> = {
  text: ["letreiros"],
  text_base: ["aniversario"],
  cake_topper: ["confeitaria", "aniversario"],
  keychain: ["chaveiros"],
  plaque: ["letreiros"],
  box: ["lembrancinhas"],
  string_art: ["fios"],
  cookie_cutter: ["confeitaria"],
  stamp: ["confeitaria"],
  ejector: ["confeitaria"],
  coloring: ["colorir"],
  bookmark: ["marcadores"],
  big_letter: ["letra-grande"],
  qr_plaque: ["qr-code"],
  pet_tag: ["chaveiros", "pets"],
  layered_sign: ["letreiros"],
  name_keychain: ["chaveiros"],
  nfc_keychain: ["chaveiros"],
  pix_plaque: ["qr-code"],
  wifi_plaque: ["qr-code"],
  pot: ["casa"],
  tray: ["confeitaria", "casa"],
  pen_holder: ["escritorio"],
  roller: ["confeitaria"],
  lamp: ["luminarias"],
  puzzle: ["colorir"],
  can_opener: ["chaveiros"],
  folding_box: ["aniversario", "lembrancinhas"],
  overlay_keychain: ["chaveiros"],
  color3_keychain: ["chaveiros"],
  icon_keychain: ["chaveiros"],
  animal_keychain: ["chaveiros"],
  mirror_keychain: ["chaveiros"],
  button_keychain: ["chaveiros", "botton"],
  charm: ["chaveiros", "lembrancinhas"],
  family_pendant: ["casa"],
  spool_keychain: ["chaveiros"],
  magnet: ["lembrancinhas", "casa"],
  tube_case: ["escritorio"],
  snowflake: ["natal"],
  spinning_snowflake: ["natal"],
  xmas_ornament: ["natal"],
  xmas_button: ["natal", "botton"],
  photo_ornament: ["natal"],
  countdown: ["natal"],
  advent_calendar: ["natal"],
  xmas_tree: ["natal"],
  gift_tag: ["natal", "lembrancinhas"],
  garland: ["aniversario"],
  napkin_ring: ["aniversario", "lembrancinhas"],
  cake_stand: ["confeitaria", "aniversario"],
  bowl: ["lembrancinhas", "casa"],
  trophy: ["aniversario"],
  rose_name: ["lembrancinhas"],
  desk_sign: ["letreiros", "escritorio"],
  framed_sign: ["letreiros"],
  slat_sign: ["letreiros"],
  rattan_letter: ["letra-grande"],
  qr_list: ["qr-code"],
  social_sign: ["qr-code"],
  business_card: ["qr-code", "escritorio"],
  nail_display: ["qr-code"],
  door_sign: ["letreiros"],
  photo_holder: ["casa"],
  photo_frame: ["casa"],
  coaster: ["casa", "escritorio"],
  paper_clip: ["escritorio", "marcadores"],
  floral_letter: ["letra-grande"],
  lamp_letter: ["letra-grande", "luminarias"],
  sunken_letter: ["letra-grande"],
  resin_letter: ["letra-grande"],
  birth_letter: ["letra-grande"],
  shell_letter: ["letra-grande"],
  glitter_letter: ["letra-grande"],
  overlap_sign: ["letreiros"],
  line_art: ["casa"],
  side_bookmark: ["marcadores"],
  dome_ejector: ["confeitaria"],
  lash_case: ["lembrancinhas"],
  lipstick_case: ["lembrancinhas"],
  screw_pot: ["casa"],
  dough_stamps: ["colorir"],
  tissue_box: ["casa"],
  button_tube: ["botton"],
  fit_test: ["botton"],
  fabric_frame: ["casa"],
  fabric_card: ["qr-code"],
  fabric_bookmark: ["marcadores"],
  stained_bookmark: ["marcadores"],
  double_bookmark: ["marcadores"],
  glitter_topper: ["confeitaria", "aniversario"],
  cookie_ornament: ["natal"],
  sticker_box: ["colorir"],
  coloring_two: ["colorir"],
  coloring_sunken: ["colorir"],
  radial_art: ["fios"],
  string_handle: ["qr-code", "fios"],
  layered_plaque: ["letreiros"],
  layered_qr: ["qr-code"],
  layered_art: ["casa"],
  multipart_image: ["colorir"],
  resin_keychain: ["chaveiros"],
  wall_text: ["letreiros"],
  split_letters: ["letreiros"],
  eva_stamp: ["colorir"],
  button_magnet: ["natal", "botton"],
  rose_keychain: ["chaveiros"],
  rose_scrunchie: ["lembrancinhas"],
  thermo_mold: ["lembrancinhas"],
  mini_mic: ["aniversario"],
  grid_cutter: ["confeitaria"],
  stick_stand: ["aniversario"],
  mini_tiles: ["letreiros", "casa"],
  rattan_panel: ["casa"],
  carrot_keychain: ["chaveiros"],
  scratch_counter: ["escritorio"],
  button_test: ["botton"],
  mug: ["casa", "times", "lembrancinhas"],
  gift_box: ["lembrancinhas", "times", "aniversario"],
  overlap_keychain: ["chaveiros"],
  round_stamp: ["confeitaria", "lembrancinhas"],
  coloring_safari: ["colorir"],
  coloring_dinos: ["colorir"],
  coloring_farm: ["colorir"],
  coloring_sea: ["colorir"],
  coloring_fruits: ["colorir"],
  coloring_space: ["colorir"],
  coloring_vehicles: ["colorir"],
  coloring_kingdom: ["colorir"],
  coloring_board: ["colorir"],
  coloring_puzzle: ["colorir"],
  coloring_mandala: ["colorir"],
  coloring_name: ["colorir"],
  coloring_village: ["colorir"],
  coloring_easter: ["colorir", "lembrancinhas"],
  vase_nautilus: ["vasos", "casa"],
  vase_ribbon: ["vasos", "casa"],
  vase_dunes: ["vasos", "casa"],
  vase_basalt: ["vasos", "casa"],
  vase_origami: ["vasos", "casa"],
  vase_rock: ["vasos", "casa"],
  vase_crystals: ["vasos", "casa"],
  vase_artichoke: ["vasos", "casa"],
  vase_shell: ["vasos", "casa"],
  vase_stones: ["vasos", "casa"],
  vase_stump: ["vasos", "casa"],
  vase_pineapple: ["vasos", "casa"],
  vase_turtle: ["vasos", "casa"],
  vase_owl: ["vasos", "casa"],
  vase_octopus: ["vasos", "casa"],
  vase_elephant: ["vasos", "casa"],
  vase_snake: ["vasos", "casa"],
  vase_armadillo: ["vasos", "casa"],
  vase_whale: ["vasos", "casa"],
  vase_capybara: ["vasos", "casa"],
  vase_cat: ["vasos", "casa"],
  vase_castle: ["vasos", "casa"],
  vase_padlock: ["vasos", "casa"],
  vase_camera: ["vasos", "casa"],
  vase_helmet: ["vasos", "casa"],
  vase_teapot: ["vasos", "casa"],
  vase_robot: ["vasos", "casa"],
  lithophane: ["luminarias", "casa", "lembrancinhas"],
  phone_stand: ["escritorio", "casa"],
  team_coaster: ["times", "casa"],
  team_opener: ["times", "chaveiros"],
  pet_feeder: ["pets", "casa"],
  piggy_bank: ["casa", "lembrancinhas"],
  house_number: ["letreiros", "casa"],
  key_holder: ["casa", "times"],
  wall_clock: ["casa", "times"],
  gamer_stand: ["gamer", "escritorio", "times"],
  board_game: ["gamer", "colorir", "lembrancinhas"],
  medal: ["lembrancinhas", "times", "aniversario"],
  jewelry_box: ["casa", "lembrancinhas"],
  flexi_pet: ["colorir", "lembrancinhas"],
  star_map: ["casa", "lembrancinhas"],
  perpetual_calendar: ["escritorio", "casa", "times"],
  jersey: ["times", "lembrancinhas"],
  routine_board: ["casa", "colorir"],
  scene_lamp: ["luminarias", "casa"],
  can_holder: ["times", "casa", "lembrancinhas"],
  proposal_box: ["lembrancinhas", "casa"],
  family_topper: ["confeitaria", "aniversario", "lembrancinhas"],
  candy_number: ["aniversario", "confeitaria"],
  baby_rattle: ["lembrancinhas", "aniversario"],
  photo_book: ["lembrancinhas", "casa"],
  bookends: ["casa", "escritorio"],
  remote_holder: ["casa", "times"],
  spice_rack: ["casa"],
  cloud_shelf: ["casa", "lembrancinhas"],
  paper_holder: ["casa", "times"],
  gear_name: ["lembrancinhas", "letreiros"],
  spin_top: ["lembrancinhas", "gamer"],
  dice_tower: ["gamer"],
  card_holder: ["gamer", "casa"],
  ball_maze: ["lembrancinhas", "aniversario"],
  earring_stand: ["escritorio"],
  card_stand: ["escritorio"],
  open_sign: ["escritorio", "casa"],
  clinic_hook: ["escritorio"],
  job_trophy: ["lembrancinhas", "escritorio"],
  easter_bunny: ["lembrancinhas", "confeitaria"],
  flower_bouquet: ["lembrancinhas", "casa"],
  dad_caddy: ["lembrancinhas", "casa"],
  pumpkin_lamp: ["luminarias", "lembrancinhas"],
  june_party: ["aniversario", "lembrancinhas"],
};

/** Os mais novos primeiro. Os que entraram juntos vêm do fim do cadastro para o começo. */
export const newestFirst = (products: PersonalizedProductDTO[]) =>
  [...products].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.sortOrder - a.sortOrder);

const DOWNLOADS_KEY = "vortex-studio:baixados";
const MAX_DOWNLOADS = 24;

/** Endereços dos últimos modelos baixados neste navegador, do mais recente para o mais antigo. */
export function recentDownloads(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(DOWNLOADS_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((slug): slug is string => typeof slug === "string") : [];
  } catch {
    return [];
  }
}

export function rememberDownload(slug: string) {
  try {
    const next = [slug, ...recentDownloads().filter((item) => item !== slug)].slice(0, MAX_DOWNLOADS);
    localStorage.setItem(DOWNLOADS_KEY, JSON.stringify(next));
  } catch {
    // Sem espaço no navegador: o arquivo já foi baixado, só não entra na lista de recentes.
  }
}

/** Capas prontas, uma por endereço de modelo. Foram feitas no Blender com a própria peça (`tools/capas`). */
const COVERS = import.meta.glob<string>("../assets/capas/*.webp", { eager: true, query: "?url", import: "default" });
export const coverOf = (slug: string): string | undefined => COVERS[`../assets/capas/${slug}.webp`];

/** O modelo solto, sem cenário, todos com a mesma luz (`tools/capas/render.py`, com "solta"). */
const PIECES = import.meta.glob<string>("../assets/soltas/*.webp", { eager: true, query: "?url", import: "default" });
export const pieceOf = (slug: string): string | undefined => PIECES[`../assets/soltas/${slug}.webp`];

/** Peças recortadas, sem fundo, para as coleções e a oficina (`tools/capas/recortes.py`). */
const CUTOUTS = import.meta.glob<string>("../assets/recortes/*.webp", { eager: true, query: "?url", import: "default" });
export const cutoutOf = (slug: string): string | undefined => CUTOUTS[`../assets/recortes/${slug}.webp`];
