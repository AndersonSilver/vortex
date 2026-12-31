/** A lista dos kits, sem a parte que monta as peças (`kits.ts`): a tela de modelos só precisa dela. */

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
