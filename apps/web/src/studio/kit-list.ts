/** A lista dos kits, sem a parte que monta as peças (`kits.ts`): a tela de modelos só precisa dela. */

/** O que o kit pergunta além do nome. Em branco, não sai na peça. */
export const KIT_LINES = {
  line: { label: "Turma", placeholder: "2º ano B", max: 16, type: "text" },
  phone: { label: "Telefone no verso da tag", placeholder: "(11) 90000-0000", max: 20, type: "tel" },
} as const;
export type KitLine = keyof typeof KIT_LINES;

export interface KitPiece {
  /** Endereço do modelo no estúdio. */
  slug: string;
  /** Quantas saem no arquivo, no começo. */
  count: number;
  /** Fica fora até a pessoa marcar. */
  extra?: boolean;
  /** De que cor do estilo saem as cores que o modelo tem a mais: a corpo, b letras, c fundo, p estampa. */
  tint?: Partial<Record<"colorC" | "colorD" | "colorE", "a" | "b" | "c" | "p">>;
  /** Que texto do desenho recebe cada resposta, e o ajuste que desliga quando ela fica em branco. */
  lines?: Partial<Record<KitLine, { text: number; toggle?: string }>>;
}

export interface Kit {
  key: string;
  name: string;
  description: string;
  /** O que combina as peças: o time ou um dos estilos prontos. */
  by: "team" | "look";
  start: string;
  example: string;
  /** Uma lista de nomes no lugar de um só: sai um conjunto para cada pessoa, um arquivo por modelo. */
  list?: boolean;
  asks?: KitLine[];
  pieces: KitPiece[];
}

const TAG_LINES: KitPiece["lines"] = { line: { text: 1 }, phone: { text: 3, toggle: "verso" } };

export const KITS: Kit[] = [
  {
    key: "volta-as-aulas",
    name: "Kit volta às aulas",
    description: "Tag da mochila, estojo, régua, garrafinha e ponteiras de lápis no mesmo estilo, com o mesmo nome.",
    by: "look",
    start: "sky",
    example: "Marina",
    asks: ["line", "phone"],
    pieces: [
      { slug: "tag-de-mochila-com-nome", count: 1, lines: TAG_LINES },
      { slug: "estojo-com-nome", count: 1 },
      { slug: "ponteira-de-lapis-com-nome", count: 3 },
      { slug: "regua-com-nome", count: 1 },
      { slug: "identificador-de-garrafinha", count: 1 },
      { slug: "separador-de-materia", count: 1, extra: true },
      { slug: "chaveiro-icone-e-nome", count: 1, extra: true },
      { slug: "porta-canetas", count: 1, extra: true },
    ],
  },
  {
    key: "turma",
    name: "Kit da turma",
    description: "Cole a lista de chamada e baixe tudo de uma vez: um conjunto com o nome de cada aluno, até 40.",
    by: "look",
    start: "rocket",
    example: "Ana",
    list: true,
    asks: ["line"],
    pieces: [
      { slug: "ponteira-de-lapis-com-nome", count: 1 },
      { slug: "identificador-de-garrafinha", count: 1 },
      { slug: "tag-de-mochila-com-nome", count: 1, lines: TAG_LINES },
      { slug: "separador-de-materia", count: 1, extra: true },
      { slug: "regua-com-nome", count: 1, extra: true },
      { slug: "chaveiro-icone-e-nome", count: 1, extra: true },
    ],
  },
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
    description: "Letra grande, placa de maçaneta e porta-canetas para o quarto da criança. Dá para somar cofrinho e chaveiro.",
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
