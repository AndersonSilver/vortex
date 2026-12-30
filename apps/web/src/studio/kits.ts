/**
 * Kits: várias peças que combinam, feitas de uma escolha só. A pessoa dá o nome e o time (ou o
 * estilo) e cada modelo recebe as cores, a letra e o escudo do jeito dele.
 */
import type { PersonalizationFontDTO, PersonalizedProductDTO } from "@vortex/shared";
import { crestObjects, placeCrest, type Crest } from "./crests";
import type { Design } from "./design";
import { renameFirstText } from "./design";
import { initialProject, LOOKS, lookParams, restyle } from "./looks";
import { MODELS, type Params, type StudioModel } from "./models";
import { TEAMS } from "./models-mug";
import { FACES } from "./models-teams";

export interface KitPiece {
  /** Endereço do modelo no estúdio. */
  slug: string;
  /** Quantas saem no arquivo, no começo. */
  count: number;
  /** Fica fora até a pessoa marcar. */
  extra?: boolean;
  /** De que cor do estilo saem as cores que o modelo tem a mais: a corpo, b letras, c fundo, p estampa. */
  tint?: Partial<Record<"colorC" | "colorD" | "colorE", "a" | "b" | "c" | "p">>;
}

export interface Kit {
  key: string;
  name: string;
  description: string;
  /** O que combina as peças: o time ou um dos estilos prontos. */
  by: "team" | "look";
  start: string;
  example: string;
  pieces: KitPiece[];
}

export const KITS: Kit[] = [
  {
    key: "torcedor",
    name: "Kit do torcedor",
    description: "Caneca, porta-copos, abridor e chaveiro do mesmo time, com o mesmo nome.",
    by: "team",
    start: "Palmeiras",
    example: "Rafael",
    pieces: [
      { slug: "caneca-com-alca", count: 1 },
      { slug: "porta-copo-de-time", count: 1 },
      { slug: "abridor-de-time", count: 1 },
      { slug: "chaveiro-icone-e-nome", count: 1 },
      { slug: "caixa-de-presente-para-caneca", count: 1, extra: true },
    ],
  },
  {
    key: "festa",
    name: "Kit festa",
    description: "Topo de bolo, bandeirinhas, porta-guardanapo e etiquetas no mesmo tema.",
    by: "look",
    start: "party",
    example: "Helena",
    pieces: [
      { slug: "topo-de-bolo", count: 1 },
      { slug: "bandeirinhas-com-letras", count: 1 },
      { slug: "porta-guardanapo", count: 4 },
      { slug: "etiqueta-de-presente", count: 6 },
      { slug: "caixa-que-dobra", count: 1, extra: true },
      { slug: "chaveiro-de-nome", count: 1, extra: true },
    ],
  },
  {
    key: "pet",
    name: "Kit do pet",
    description: "Comedouro, plaquinha da coleira e chaveiro do tutor com o nome do bichinho.",
    by: "look",
    start: "pets",
    example: "Thor",
    pieces: [
      { slug: "comedouro-de-pet", count: 1, tint: { colorC: "p", colorD: "p", colorE: "c" } },
      { slug: "plaquinha-de-pet", count: 1 },
      { slug: "chaveiro-de-bichinho", count: 1 },
      { slug: "ima-de-geladeira", count: 1, extra: true },
    ],
  },
  {
    key: "quarto",
    name: "Kit do quarto",
    description: "Letra grande, placa de maçaneta, porta-canetas e cofrinho para o quarto da criança.",
    by: "look",
    start: "stars",
    example: "Bento",
    pieces: [
      { slug: "letra-grande-com-nome", count: 1 },
      { slug: "placa-de-macaneta", count: 1 },
      { slug: "porta-canetas", count: 1 },
      { slug: "cofrinho-com-nome", count: 1, extra: true, tint: { colorC: "p", colorE: "c" } },
      { slug: "chaveiro-de-nome", count: 1, extra: true },
    ],
  },
  {
    key: "mesa",
    name: "Kit da mesa de trabalho",
    description: "Suporte de celular, porta-canetas, porta-copo e marcador de página com o seu nome.",
    by: "look",
    start: "gold",
    example: "Marina",
    pieces: [
      { slug: "suporte-de-celular", count: 1, tint: { colorC: "p", colorD: "c", colorE: "a" } },
      { slug: "porta-canetas", count: 1 },
      { slug: "porta-copo", count: 2 },
      { slug: "marcador-de-pagina", count: 1 },
      { slug: "placa-de-mesa-profissao", count: 1, extra: true },
    ],
  },
  {
    key: "natal",
    name: "Kit de Natal",
    description: "Enfeite com nome, floco de neve, árvore de encaixe e etiquetas para os presentes.",
    by: "look",
    start: "noel",
    example: "Clara",
    pieces: [
      { slug: "enfeite-de-natal-com-nome", count: 2 },
      { slug: "enfeite-floco-de-neve", count: 2 },
      { slug: "arvore-de-natal-de-encaixe", count: 1 },
      { slug: "etiqueta-de-presente", count: 6 },
    ],
  },
];

/** O que a pessoa escolheu, igual para todas as peças. */
export interface KitChoice {
  name: string;
  /** Time (`by: "team"`) ou chave do estilo. */
  theme: string;
  /** Cores trocadas à mão, por cima das do tema. */
  colors: Partial<Record<"colorA" | "colorB" | "colorC", string>>;
  /** Quantas de cada, pelo endereço do modelo. 0 tira do kit. */
  counts: Record<string, number>;
}

export const freshChoice = (kit: Kit): KitChoice => ({
  name: kit.example,
  theme: kit.start,
  colors: {},
  counts: Object.fromEntries(kit.pieces.map((piece) => [piece.slug, piece.extra ? 0 : piece.count])),
});

const themeColors = (kit: Kit, theme: string): Params => {
  if (kit.by === "look") return { ...(LOOKS.find((look) => look.key === theme) ?? LOOKS[0]).colors };
  const { colorA, colorB, colorC } = (FACES.find((face) => face.label === theme) ?? FACES[0]).colors;
  return { a: colorA!, b: colorB!, c: colorC! };
};
/** As três cores que a pessoa pode trocar no kit inteiro. */
export const kitColors = (kit: Kit, choice: KitChoice) => {
  const { a, b, c } = themeColors(kit, choice.theme);
  return { colorA: String(a), colorB: String(b), colorC: String(c), ...choice.colors };
};

/** As cores do time num modelo que não foi feito para time: corpo, letras e fundo. */
function plainTeam(model: StudioModel, colors: Params): Params {
  const wanted: Params = { colorA: colors.colorD, colorB: colors.colorB, colorC: colors.colorA, colorP: colors.colorE, pattern: "none" };
  return Object.fromEntries(Object.entries(wanted).filter(([key]) => key in model.defaults));
}

/** Onde o modelo comum tem um ícone, entra o escudo do time, do mesmo tamanho. */
function crestForIcon(design: Design, crest: Crest): Design {
  return {
    ...design,
    objects: design.objects.map((object) =>
      object.kind === "icon" ? { ...crestObjects(crest, { xs: [object.x], y: object.y, width: object.size * 1.1, height: object.size * 1.2, inside: () => true })[0], id: object.id } : object,
    ),
  };
}

/** O projeto de uma peça do kit, pronto para o modelo montar ou para abrir no estúdio. */
export function kitProject(kit: Kit, piece: KitPiece, product: PersonalizedProductDTO, font: PersonalizationFontDTO, choice: KitChoice, crest: Crest | null): { design: Design; params: Params } {
  const template = product.previewTemplate;
  const model = MODELS[template];
  const start = initialProject(template, model, { url: font.fileUrl, name: font.name }, choice.name);
  let { design } = start;
  let params = start.params;
  if (kit.by === "team") {
    const field = model.groups.flatMap((group) => group.fields).find((item) => item.kind === "palettes");
    const option = field?.kind === "palettes" ? field.options.find((item) => item.label === choice.theme) : undefined;
    const face = FACES.find((item) => item.label === choice.theme) ?? FACES[0];
    params = { ...params, ...(option ? { ...option.colors, team: option.label } : plainTeam(model, face.colors as Params)) };
    if (crest) design = model.crest ? placeCrest(design, model.crest, crest, false) : crestForIcon(design, crest);
  } else {
    const look = LOOKS.find((item) => item.key === choice.theme) ?? LOOKS[0];
    const tint = Object.fromEntries(Object.entries(piece.tint ?? {}).map(([key, from]) => [key, look.colors[from]]));
    params = { ...params, ...lookParams(model, look), ...tint };
    design = restyle(model, design, look);
  }
  design = (model.rename ?? renameFirstText)(design, choice.name);
  const colors = Object.fromEntries(Object.entries(choice.colors).filter(([key]) => key in model.defaults));
  return { design, params: { ...params, ...colors } };
}

export const MAX_COUNT = 30;
export const MAX_NAME = 24;

/** Confere uma escolha guardada ou recebida por link: só entra o que o kit conhece. */
export function choiceOf(kit: Kit, value: unknown): KitChoice | null {
  const saved = value as Partial<KitChoice> | null;
  if (typeof saved?.name !== "string" || typeof saved.theme !== "string" || typeof saved.counts !== "object") return null;
  const fresh = freshChoice(kit);
  const themes = kit.by === "team" ? TEAMS.map((team) => team.label) : LOOKS.map((look) => look.key);
  const counts = saved.counts as Record<string, unknown>;
  return {
    name: saved.name.slice(0, MAX_NAME),
    theme: themes.includes(saved.theme) ? saved.theme : fresh.theme,
    colors: Object.fromEntries(Object.entries(saved.colors ?? {}).filter(([key, hex]) => /^color[ABC]$/.test(key) && /^#[0-9a-f]{6}$/i.test(String(hex)))),
    counts: Object.fromEntries(Object.entries(fresh.counts).map(([slug, count]) => [slug, Number.isInteger(counts[slug]) ? Math.min(MAX_COUNT, Math.max(0, Number(counts[slug]))) : count])),
  };
}

export interface KitPart {
  piece: KitPiece;
  product: PersonalizedProductDTO;
  project: { design: Design; params: Params };
}

/** As peças do kit que a loja tem no cadastro, cada uma com o projeto montado. */
export function kitParts(kit: Kit, { name, theme, colors }: Omit<KitChoice, "counts">, crest: Crest | null, products: PersonalizedProductDTO[], fonts: PersonalizationFontDTO[]): KitPart[] {
  const choice: KitChoice = { name: name.trim() || kit.example, theme, colors, counts: {} };
  return kit.pieces.flatMap((piece) => {
    const product = products.find((item) => item.slug === piece.slug);
    const font = product && fonts.find((item) => product.fontIds.includes(item.id));
    return product && font ? [{ piece, product, project: kitProject(kit, piece, product, font, choice, crest) }] : [];
  });
}
