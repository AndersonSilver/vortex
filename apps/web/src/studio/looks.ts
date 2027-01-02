/**
 * Estilos prontos: combinações de cores, estampa e letra que funcionam juntas. Um clique aplica
 * na peça sem mexer no texto nem nas medidas.
 */
import type { PreviewTemplate } from "@vortex/shared";
import type { Design } from "./design";
import { relaxed } from "./hand";
import { follow, NUMBER_FONT, type Params, type StudioModel } from "./model-kit";
import type { PatternKind } from "./patterns";

const file = (name: string, path: string) => ({ name, url: `/fonts/personalizados/${path}.ttf` });
/** Fontes que vão junto com o site, usadas pelos estilos e pela inicial da letra grande. */
export const FONTS = {
  slab: file("Alfa Slab One", "AlfaSlabOne-Regular"),
  leckerli: file("Leckerli One", "LeckerliOne-Regular"),
  hotel: file("Grand Hotel", "GrandHotel-Regular"),
  oleo: file("Oleo Script", "OleoScript-Bold"),
  kaushan: file("Kaushan Script", "KaushanScript-Regular"),
  shrikhand: file("Shrikhand", "Shrikhand-Regular"),
  chango: file("Chango", "Chango-Regular"),
  pacifico: file("Pacifico", "Pacifico-Regular"),
  lobster: file("Lobster", "Lobster-Regular"),
  titan: file("Titan One", "TitanOne-Regular"),
};

export interface Look {
  key: string;
  label: string;
  font: keyof typeof FONTS;
  pattern: PatternKind;
  /** a: corpo. b: letras. c: fundo, nos modelos de três camadas. p: estampa. */
  colors: { a: string; b: string; c: string; p: string };
}

const look = (key: string, label: string, font: Look["font"], pattern: PatternKind, a: string, b: string, p: string, c: string): Look => ({
  key,
  label,
  font,
  pattern,
  colors: { a, b, c, p },
});

export const LOOKS: Look[] = [
  look("sky", "Céu", "leckerli", "clouds", "#2F6FDB", "#FFFFFF", "#DCE9FF", "#173B7A"),
  look("stars", "Estrelinhas", "pacifico", "stars", "#C78F8B", "#FFFFFF", "#F8EAE5", "#8D5B5E"),
  look("safari", "Oncinha", "leckerli", "leopard", "#EDB93B", "#FFFFFF", "#99480F", "#5E2C0C"),
  look("rocket", "Foguete", "oleo", "space", "#8AA2EA", "#FFFFFF", "#34468F", "#26336B"),
  look("hearts", "Corações", "pacifico", "hearts", "#F4AFC2", "#FFFFFF", "#D84C76", "#A92F55"),
  look("garden", "Jardim", "hotel", "flowers", "#6FA98B", "#FFFFFF", "#FDF6E3", "#3F6B57"),
  look("jungle", "Folhagem", "kaushan", "leaves", "#2F6D50", "#FFF6E0", "#8FCBA5", "#173B2B"),
  look("sea", "Fundo do mar", "lobster", "scales", "#2AA5A0", "#FFFFFF", "#BDEBE5", "#0F5E66"),
  look("pets", "Patinhas", "chango", "paws", "#F2C88C", "#5A3920", "#A8713F", "#FFF6E8"),
  look("night", "Noite", "leckerli", "moons", "#2C2F5B", "#FFE9A8", "#F2C94C", "#15173A"),
  look("party", "Confete", "titan", "confetti", "#FFF4E4", "#6B49D6", "#FF7D5C", "#F2B632"),
  look("butterfly", "Borboletas", "hotel", "butterflies", "#B498E4", "#FFFFFF", "#7E57C2", "#4E3390"),
  look("rattan", "Palhinha", "oleo", "weave", "#E8D3B0", "#5C3A1E", "#B98B52", "#7A5730"),
  look("gold", "Preto e dourado", "shrikhand", "triangles", "#22232B", "#F4F1E8", "#D4AF37", "#D4AF37"),
  look("xmas", "Natal", "hotel", "snow", "#B3202C", "#FFFFFF", "#E9A7A2", "#1F5C3F"),
  look("pines", "Pinheiros", "lobster", "pines", "#1F5C3F", "#FFF6E0", "#69A880", "#B3202C"),
  look("candy", "Bengala doce", "pacifico", "stripes", "#FFFFFF", "#B3202C", "#F1A5A5", "#1F5C3F"),
  look("ginger", "Gengibre", "leckerli", "xmas", "#A9652F", "#FFFFFF", "#F3DDBF", "#6B3A17"),
  look("frost", "Geada", "hotel", "snow", "#2D5F93", "#FFFFFF", "#A9CDEB", "#17365A"),
  look("noel", "Natal dourado", "oleo", "snow", "#7A1522", "#F5E6BE", "#D4AF37", "#D4AF37"),
];

const DEFAULT_LOOK: Partial<Record<PreviewTemplate, string>> = {
  big_letter: "sky",
  text: "hearts",
  text_base: "garden",
  layered_sign: "gold",
  plaque: "rattan",
  box: "butterfly",
  keychain: "rocket",
  name_keychain: "sea",
  nfc_keychain: "night",
  pet_tag: "pets",
  can_opener: "safari",
  bookmark: "jungle",
  puzzle: "party",
  tray: "stars",
  pot: "garden",
  pen_holder: "rocket",
  cake_topper: "hearts",
  string_art: "butterfly",
  folding_box: "stars",
  cookie_cutter: "hearts",
  stamp: "sea",
  ejector: "stars",
  roller: "garden",
  overlay_keychain: "hearts",
  color3_keychain: "butterfly",
  icon_keychain: "rocket",
  animal_keychain: "butterfly",
  mirror_keychain: "xmas",
  button_keychain: "garden",
  charm: "night",
  family_pendant: "rattan",
  spool_keychain: "night",
  magnet: "party",
  tube_case: "hearts",
  snowflake: "xmas",
  spinning_snowflake: "noel",
  xmas_ornament: "xmas",
  xmas_button: "ginger",
  photo_ornament: "pines",
  countdown: "pines",
  advent_calendar: "xmas",
  xmas_tree: "pines",
  gift_tag: "noel",
  garland: "party",
  napkin_ring: "garden",
  cake_stand: "hearts",
  bowl: "stars",
  trophy: "gold",
  rose_name: "hearts",
  desk_sign: "rattan",
  framed_sign: "night",
  slat_sign: "sky",
  rattan_letter: "garden",
  social_sign: "sea",
  business_card: "gold",
  nail_display: "hearts",
  door_sign: "night",
  photo_holder: "safari",
  photo_frame: "stars",
  coaster: "sea",
  paper_clip: "party",
  floral_letter: "garden",
  lamp_letter: "hearts",
  sunken_letter: "jungle",
  resin_letter: "butterfly",
  birth_letter: "butterfly",
  shell_letter: "rattan",
  glitter_letter: "gold",
  overlap_sign: "hearts",
  line_art: "rattan",
  side_bookmark: "safari",
  dome_ejector: "hearts",
  lash_case: "hearts",
  lipstick_case: "night",
  screw_pot: "garden",
  dough_stamps: "party",
  tissue_box: "butterfly",
  button_tube: "hearts",
  fit_test: "sky",
  fabric_frame: "hearts",
  fabric_card: "hearts",
  fabric_bookmark: "night",
  stained_bookmark: "sky",
  double_bookmark: "sea",
  glitter_topper: "hearts",
  cookie_ornament: "ginger",
  sticker_box: "sky",
  radial_art: "night",
  string_handle: "garden",
  layered_plaque: "rattan",
  layered_qr: "rattan",
  layered_art: "sky",
  multipart_image: "garden",
  resin_keychain: "butterfly",
  wall_text: "rattan",
  split_letters: "rocket",
  eva_stamp: "sea",
  button_magnet: "xmas",
  rose_keychain: "hearts",
  rose_scrunchie: "hearts",
  thermo_mold: "hearts",
  mini_mic: "night",
  grid_cutter: "hearts",
  stick_stand: "stars",
  mini_tiles: "gold",
  rattan_panel: "rattan",
  carrot_keychain: "safari",
  scratch_counter: "party",
  button_test: "sky",
  overlap_keychain: "sky",
  round_stamp: "sky",
  coloring_safari: "party",
  coloring_dinos: "party",
  coloring_farm: "party",
  coloring_sea: "party",
  coloring_fruits: "party",
  coloring_space: "party",
  coloring_vehicles: "party",
  coloring_kingdom: "party",
  coloring_board: "party",
  coloring_puzzle: "party",
  coloring_village: "party",
  coloring_easter: "party",
};

/** Os ajustes que o estilo muda neste modelo: só os que o modelo tem. */
export function lookParams(model: StudioModel, item: Look): Params {
  // Quando a estampa vai nas próprias letras, elas levam a cor cheia e o contorno, a clara:
  // estampa sobre letra branca não se lê.
  const onLetters = model.patternOn === "b";
  const wanted: Params = {
    colorA: onLetters ? item.colors.b : item.colors.a,
    colorB: onLetters ? item.colors.a : item.colors.b,
    colorC: item.colors.c,
    colorP: item.colors.p,
    pattern: item.pattern,
  };
  return Object.fromEntries(Object.entries(wanted).filter(([key]) => key in model.defaults));
}

/** Letras que não se ligam uma na outra. Num nome que passa da peça de trás, elas soltariam. */
const UNJOINED = new Set<Look["font"]>(["chango", "titan", "shrikhand", "lobster"]);

/**
 * Legenda pequena em letra cursiva tem traço mais fino que o bico e some na impressão. Vale para o
 * texto curvo e para o que acompanha um nome maior; o nome em si fica com a letra do estilo.
 */
function isCaption(design: Design, size: number, arc?: number): boolean {
  return size < 11.5 && (Boolean(arc) || design.objects.some((object) => object.kind === "text" && object.size > size * 1.3));
}

/** Troca a letra dos textos. Na letra grande, a inicial fica com a dela e o nome é sempre cursivo. */
export function restyle(model: StudioModel, design: Design, item: Look): Design {
  const own = model.keepsFonts ?? (model.keepsFirstFont ? [0] : []);
  const font = FONTS[own.length && UNJOINED.has(item.font) ? "leckerli" : item.font];
  return relaxed(design, {
    ...design,
    objects: design.objects.map((object, index) =>
      object.kind === "text" && !own.includes(index)
        ? isCaption(design, object.size, object.arc)
          ? { ...object, fontUrl: NUMBER_FONT.url, fontName: NUMBER_FONT.name }
          : { ...object, fontUrl: font.url, fontName: font.name }
        : object,
    ),
  });
}

/** Com o que o modelo abre pela primeira vez: o desenho dele já no estilo que combina. */
export function initialProject(template: PreviewTemplate, model: StudioModel, font: { url: string; name: string }, text: string): { design: Design; params: Params } {
  const design = follow(model, model.defaultDesign(font, text), null, { ...model.defaults, ...model.opening });
  const item = LOOKS.find((candidate) => candidate.key === DEFAULT_LOOK[template]);
  if (!item) return { design, params: { ...model.defaults, ...model.opening } };
  const params: Params = { ...model.defaults, ...lookParams(model, item), ...model.opening };
  // Em peça pequena o motivo de tamanho normal não cabe inteiro: sobrariam só pedaços.
  if ("patternScale" in params && model.formats && design.format.size < 80) params.patternScale = 0.6;
  return { design: restyle(model, design, item), params };
}
