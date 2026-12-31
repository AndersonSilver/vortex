/**
 * Coleções: pacotes fechados, sem nada para escolher. São os mesmos modelos do estúdio com o texto,
 * a letra e as cores já decididos; quem quiser mudar abre a peça na bancada.
 */
import type { PreviewTemplate } from "@vortex/shared";
import type { Design, DesignObject } from "./design";
import type { ShapeKind } from "./geometry";
import { FONTS, initialProject, LOOKS, lookParams, restyle } from "./looks";
import { fitText, follow, iconAt, type Params } from "./model-kit";
import { MODELS } from "./models";
import { praise, subjectText, SUBJECTS } from "./models-school";
import { traced } from "./models-trace";

export const READY_GROUPS = {
  escola: "Volta às aulas",
  festa: "Aniversário e festa",
  natal: "Natal",
  confeitaria: "Confeitaria",
  casa: "Casa",
  presentes: "Presentes",
  trabalho: "Escritório e loja",
  chaveiros: "Chaveiros",
  jogos: "Jogos e brinquedos",
  colorir: "Colorir",
} as const;
export type ReadyGroup = keyof typeof READY_GROUPS;

export interface ReadyPiece {
  template: PreviewTemplate;
  /** Nome da peça na lista do pacote e no fatiador. */
  title: string;
  text?: string;
  look?: string;
  params?: Params;
  edit?: (design: Design) => Design;
  /** Quantas saem no arquivo. */
  count?: number;
}

export interface ReadyPack {
  slug: string;
  name: string;
  groups: [ReadyGroup, ...ReadyGroup[]];
  description: string;
  pieces: ReadyPiece[];
  /** Lado da mesa, quando não cabe na de 180 mm. */
  bed?: number;
}

// ---- Mudanças no desenho de abertura ----

type Edit = (design: Design) => Design;
const all =
  (...edits: Edit[]): Edit =>
  (design) =>
    edits.reduce((current, edit) => edit(current), design);

/** Troca os textos na ordem. `null` mantém, "" tira. Com número, muda também a altura da letra. */
const say =
  (...texts: (string | null | [string, number])[]): Edit =>
  (design) => {
    let index = -1;
    return {
      ...design,
      objects: design.objects.flatMap((object): DesignObject[] => {
        if (object.kind !== "text") return [object];
        const next = texts[++index];
        if (next === undefined || next === null) return [object];
        const [text, size] = typeof next === "string" ? [next, object.size] : next;
        return text ? [{ ...object, text, size }] : [];
      }),
    };
  };

/** Troca os ícones na ordem. */
const icons =
  (...keys: string[]): Edit =>
  (design) => {
    let index = -1;
    return { ...design, objects: design.objects.map((object) => (object.kind === "icon" && keys[++index] ? { ...object, icon: keys[index] } : object)) };
  };

/** Altura de letra para o texto principal caber na peça, e quanto ele anda para o lado. */
const sized =
  (text: string, size: number, by = 0): Edit =>
  (design) => ({ ...design, objects: design.objects.map((object) => (object.kind === "text" && object.text === text ? { ...object, size, x: object.x + by } : object)) });

/** Desce os ícones: figura estreita embaixo não alcançaria a plaquinha. */
const lower =
  (by: number): Edit =>
  (design) => ({ ...design, objects: design.objects.map((object) => (object.kind === "icon" ? { ...object, y: object.y - by } : object)) });

const format =
  (kind: ShapeKind, size?: number): Edit =>
  (design) => ({ ...design, format: { kind, size: size ?? design.format.size } });

/** Um ícone no lugar do texto, no meio da peça. */
const only =
  (icon: string, size: number, y = 0): Edit =>
  (design) => ({ ...design, objects: [iconAt(icon, 0, y, size)] });

/** Duas linhas encostadas, para o recorte sair numa peça só. */
const twoLines =
  (first: string, second: string, width: number, overlap = 0.9): Edit =>
  (design) => {
    const base = design.objects.find((object) => object.kind === "text");
    if (base?.kind !== "text") return design;
    const [top, bottom] = [fitText(first, width, 40), fitText(second, width, 40)];
    const step = (top + bottom) * 0.5 * overlap + Math.min(top, bottom) * 0.22;
    return { ...design, objects: [{ ...base, text: first, size: top, y: base.y + step / 2 }, { ...base, id: `${base.id}2`, text: second, size: bottom, y: base.y - step / 2 }] };
  };

const lettered =
  (font: keyof typeof FONTS): Edit =>
  (design) => ({ ...design, objects: design.objects.map((object) => (object.kind === "text" ? { ...object, fontUrl: FONTS[font].url, fontName: FONTS[font].name } : object)) });

/** Leva o desenho para o lugar que ele tem naquele formato da peça. */
const placed =
  (template: PreviewTemplate, params: Params): Edit =>
  (design) => {
    const { defaults } = MODELS[template];
    return follow(MODELS[template], design, defaults, { ...defaults, ...params });
  };

/** O projeto de uma peça do pacote, como o estúdio abriria. */
export function readyProject(piece: ReadyPiece): { design: Design; params: Params } {
  const model = MODELS[piece.template];
  let { design, params } = initialProject(piece.template, model, FONTS.pacifico, piece.text ?? "");
  const look = LOOKS.find((item) => item.key === piece.look);
  if (look) {
    params = { ...params, ...lookParams(model, look), ...model.opening };
    design = restyle(model, design, look);
  }
  return { design: piece.edit?.(design) ?? design, params: { ...params, ...piece.params } };
}

// ---- Os pacotes ----

/** Uma peça por palavra, revezando os estilos. */
const each = (template: PreviewTemplate, words: string[], looks: string[], more: (word: string, index: number) => Partial<ReadyPiece> = () => ({})): ReadyPiece[] =>
  words.map((word, index) => ({ template, title: word, text: word, look: looks[index % looks.length], ...more(word, index) }));

const LETTERS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];

// As coleções da escola repetem as mesmas cores para caber num AMS de quatro. Só as réguas passam.
const [BLUE, PINK, SUN, INK, WHITE] = ["#3E9BE0", "#F0558C", "#FFC93C", "#2B3A67", "#FFFFFF"];
/** Placa de traçar com a palavra embaixo. Duas cores de placa separam vogal de consoante, ou par de ímpar. */
const tracing = (char: string, word: string, first: boolean): ReadyPiece => ({
  template: "trace_letters",
  title: `${char} de ${word}`,
  text: char,
  params: { join: "loose", colorA: first ? PINK : BLUE, colorB: WHITE, colorC: INK, colorE: first ? BLUE : PINK },
  edit: (design) => ({ ...design, objects: traced(char, word) }),
});
const WORDS = "abelha bola casa dado estrela flor gato hipopótamo ilha joaninha kiwi lua maçã navio ovo pato queijo rato sol tatu uva vaca waffle xícara yakisoba zebra".split(" ");
const COUNTS = ["zero", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove"];

const stampOf = (title: string, icon: string, face: string, colors: Params): ReadyPiece => ({
  template: "teacher_stamp",
  title,
  params: { face, ...colors },
  edit: all((design) => ({ ...design, objects: praise(title.toLocaleUpperCase("pt-BR"), icon, "") }), placed("teacher_stamp", { face })),
});

export const READY: ReadyPack[] = [
  {
    slug: "alfabeto-de-tracar",
    name: "Alfabeto de traçar",
    groups: ["escola", "jogos"],
    description: "As 26 letras com sulco, seta e ordem dos traços, e uma palavra para cada uma. Vogais em rosa, consoantes em azul.",
    pieces: LETTERS.map((letter, index) => tracing(letter, WORDS[index], "AEIOU".includes(letter))),
  },
  {
    slug: "numeros-de-tracar",
    name: "Números de traçar",
    groups: ["escola", "jogos"],
    description: "De 0 a 9, com sulco e seta, e o nome do número embaixo. Pares numa cor, ímpares na outra.",
    pieces: COUNTS.map((word, value) => ({ ...tracing(String(value), word, value % 2 === 1), title: `Número ${value}` })),
  },
  {
    slug: "separadores-das-materias",
    name: "Separadores das matérias",
    groups: ["escola"],
    description: "Dez abas para o caderno de dez matérias ou o fichário, cada uma com a sua figura.",
    pieces: Object.entries(SUBJECTS)
      .slice(0, 10)
      .map(([title, [text, icon]], index) => ({
        template: "subject_clip" as const,
        title,
        params: { body: ["tab", "cloud", "book", "pencil"][index % 4], colorA: index % 2 ? PINK : BLUE, colorB: WHITE, colorC: SUN },
        edit: (design: Design) => ({ ...design, objects: subjectText(text, icon) }),
      })),
  },
  {
    slug: "carimbos-da-professora",
    name: "Carimbos da professora",
    groups: ["escola", "presentes"],
    description: "Quatro carimbos para corrigir caderno: Parabéns!, Muito bem!, Visto e Continue assim, com cabo de lápis.",
    pieces: [
      stampOf("Parabéns!", "star", "circle", { colorA: SUN, colorB: INK, colorC: PINK, colorD: WHITE }),
      stampOf("Muito bem!", "heart", "scallop", { colorA: PINK, colorB: INK, colorC: SUN, colorD: WHITE }),
      stampOf("Visto", "book", "square", { colorA: SUN, colorB: INK, colorC: PINK, colorD: WHITE }),
      stampOf("Continue assim", "rocket", "circle", { colorA: PINK, colorB: INK, colorC: SUN, colorD: WHITE }),
    ],
  },
  {
    slug: "ponteiras-de-incentivo",
    name: "Ponteiras de incentivo",
    groups: ["escola"],
    description: "Seis ponteiras de lápis com recado para o dia de prova: Nota 10, Eu consigo, Foco e mais três.",
    pieces: (
      [
        ["Nota 10", "star", "contour"],
        ["Eu consigo", "rocket", "bar"],
        ["Foco", "bolt", "clouds"],
        ["Arrasei", "crown", "contour"],
        ["Sonhe alto", "heart", "clouds"],
        ["Bora!", "ball", "waves"],
      ] as const
    ).map(([text, icon, body], index) => ({
      template: "pencil_topper" as const,
      title: text,
      text,
      params: { body, ghost: false, colorA: [PINK, BLUE, INK][index % 3], colorB: WHITE },
      edit: icons(icon),
    })),
  },
  {
    slug: "trio-de-reguas",
    name: "Trio de réguas",
    groups: ["escola"],
    description: "Três réguas de 15 cm: lápis, dinossauro e nuvem. Duas têm formas vazadas para contornar.",
    pieces: [
      { template: "name_ruler", title: "Régua lápis", text: "Eu consigo", params: { body: "pencil", colorA: SUN, colorB: INK, colorC: PINK } },
      { template: "name_ruler", title: "Régua dinossauro", text: "Roar!", params: { body: "dino", shapes: true, colorA: BLUE, colorB: INK, colorC: SUN }, edit: all(icons("paw"), placed("name_ruler", { shapes: true })) },
      { template: "name_ruler", title: "Régua nuvem", text: "Sonhe", params: { body: "clouds", shapes: true, colorA: PINK, colorB: INK, colorC: SUN }, edit: all(icons("heart"), placed("name_ruler", { shapes: true })) },
    ],
  },
  {
    slug: "medalhas-da-turma",
    name: "Medalhas da turma",
    groups: ["escola", "festa"],
    description: "Aluno nota 10, Super leitor, Amigo da turma e Craque dos números, para o fim do bimestre.",
    pieces: ["ALUNO NOTA 10", "SUPER LEITOR", "AMIGO DA TURMA", "CRAQUE DOS NÚMEROS"].map((text) => ({
      template: "medal" as const,
      title: text.charAt(0) + text.slice(1).toLowerCase(),
      text,
      params: { metal: "gold" },
      edit: say(text, "PARABÉNS", "", ""),
    })),
  },
  {
    slug: "kit-de-matematica",
    name: "Kit de matemática",
    groups: ["escola", "jogos"],
    description: "Roda da tabuada, barras de fração, ábaco e esquadros com transferidor, nas mesmas cores.",
    pieces: [
      { template: "times_wheel", title: "Roda da tabuada", text: "Tabuada", params: { colorA: BLUE, colorB: WHITE, colorC: SUN, colorD: INK } },
      { template: "fraction_set", title: "Barras de fração", text: "Frações", params: { kind: "bars", ink: false, colorA: INK, colorB: WHITE } },
      { template: "place_abacus", title: "Ábaco", text: "Ábaco", params: { colorA: WHITE, colorB: INK, colorC: BLUE, colorD: PINK, colorE: SUN, colorP: INK } },
      { template: "geometry_set", title: "Esquadros e transferidor", text: "Geometria", params: { colorA: PINK, colorB: INK, colorC: SUN, colorD: BLUE }, edit: icons("ruler") },
    ],
  },
  {
    slug: "marcadores-vazados",
    name: "Marcadores vazados",
    groups: ["escola", "presentes"],
    description: "Cinco rendas finas para o livro: ramo de flores, escamas, colmeia, corações e estrelas.",
    pieces: (
      [
        ["Era uma vez", "branch", PINK],
        ["Só mais um", "scales", BLUE],
        ["Capítulo", "honey", INK],
        ["Amo ler", "hearts", PINK],
        ["Boa leitura", "stars", BLUE],
      ] as const
    ).map(([text, body, colorA]) => ({ template: "open_bookmark" as const, title: text, text, params: { body, colorA, colorB: WHITE, colorC: SUN } })),
  },
  {
    slug: "etiquetas-das-materias",
    name: "Etiquetas das matérias",
    groups: ["escola"],
    description: "Oito plaquinhas para colar na capa: Português, Matemática, Ciências, História e mais quatro.",
    pieces: ["Português", "Matemática", "Ciências", "História", "Geografia", "Inglês", "Arte", "Agenda"].map((text, index) => ({
      template: "notebook_label" as const,
      title: text,
      text,
      params: { body: ["classic", "clouds", "book", "bar"][index % 4], line: false, colorA: [WHITE, SUN][index % 2], colorB: INK, colorC: PINK },
      edit: all(say(null, "Caderno de", ""), placed("notebook_label", { body: ["classic", "clouds", "book", "bar"][index % 4] }), text === "Agenda" ? say(null, "") : (design) => design),
    })),
  },
  {
    slug: "gabaritos-de-desenho",
    name: "Gabaritos de desenho",
    groups: ["escola", "jogos"],
    description: "Cinco placas com oito figuras vazadas cada: formas, espaço, jardim, brincar e festa.",
    pieces: (
      [
        ["Formas", "shapes", "bar", "ruler"],
        ["Espaço", "space", "waves", "rocket"],
        ["Jardim", "garden", "clouds", "flower"],
        ["Brincar", "play", "bar", "ball"],
        ["Festa", "party", "clouds", "gift"],
      ] as const
    ).map(([text, set, body, icon], index) => ({ template: "shape_stencil" as const, title: text, text, params: { set, body, colorA: [BLUE, INK, PINK][index % 3], colorB: WHITE, colorC: SUN }, edit: icons(icon) })),
  },
  {
    slug: "placas-da-escola",
    name: "Placas da escola",
    groups: ["escola", "trabalho"],
    description: "Biblioteca, Laboratório, Sala de artes, Quadra e Secretaria, em quadro, caderno, lápis e nuvem.",
    pieces: (
      [
        ["Biblioteca", "Leia sem pressa", "notebook"],
        ["Laboratório", "Use os óculos", "board"],
        ["Artes", "Pode sujar a mão", "cloud"],
        ["Quadra", "Educação física", "pencil"],
        ["Secretaria", "Bem-vindos", "cloud"],
      ] as const
    ).map(([text, line, body], index) => ({
      template: "class_sign" as const,
      title: text,
      text: text.toLocaleUpperCase("pt-BR"),
      params: { body, hang: "none", ...(body === "notebook" ? { colorA: "#FFFDF6", colorB: INK, colorC: PINK, colorP: "#BFD6F0" } : body === "board" ? {} : { colorA: [PINK, BLUE][index % 2], colorB: WHITE, colorC: SUN }) },
      edit: all(say(null, line), placed("class_sign", { body })),
    })),
  },
  {
    slug: "alertas-de-lancheira",
    name: "Alertas de lancheira",
    groups: ["escola"],
    description: "Seis tags prontas: leite, amendoim, ovo, glúten, castanhas e frutos do mar. Escreva o telefone atrás com caneta permanente.",
    pieces: ["Leite", "Amendoim", "Ovo", "Glúten", "Castanhas", "Camarão"].map((food, index) => ({
      template: "lunch_tag" as const,
      title: `Sem ${food.toLowerCase()}`,
      text: "Alergia",
      params: { body: ["box", "apple", "bread"][index % 3], colorA: BLUE, colorB: WHITE, colorC: "#E23B3B", colorD: INK },
      edit: all(say(null, [`SEM ${food.toLocaleUpperCase("pt-BR")}`, fitText(`Sem ${food}`, 60, 9)]), placed("lunch_tag", { body: ["box", "apple", "bread"][index % 3] })),
    })),
  },
  {
    slug: "puxadores-de-mochila",
    name: "Puxadores de mochila",
    groups: ["escola", "chaveiros"],
    description: "Seis puxadores que dizem o que cada bolso leva: livros, lanche, estojo, casaco, chaves e agenda.",
    pieces: ["Livros", "Lanche", "Estojo", "Casaco", "Chaves", "Agenda"].map((text, index) => ({
      template: "zipper_pull" as const,
      title: text,
      text,
      params: { body: ["pencil", "pill", "clouds"][index % 3], colorA: [SUN, BLUE, PINK][index % 3], colorB: index % 3 ? WHITE : INK, colorC: [PINK, WHITE, WHITE][index % 3], colorD: WHITE },
    })),
  },
  {
    slug: "topos-de-aniversario",
    name: "Topos de aniversário",
    groups: ["festa", "confeitaria"],
    description: "Quatro topos de bolo para ter sempre à mão: Parabéns, Feliz aniversário, Viva! e Mais um ano.",
    pieces: [
      { template: "cake_topper", title: "Parabéns", text: "Parabéns", look: "party" },
      { template: "cake_topper", title: "Feliz aniversário", text: "Feliz", look: "hearts", edit: twoLines("Feliz", "aniversário", 150, 0.76) },
      { template: "cake_topper", title: "Viva!", text: "Viva!", look: "sea" },
      { template: "cake_topper", title: "Mais um ano", text: "Mais", look: "butterfly", edit: twoLines("Mais um", "ano", 130, 0.5) },
    ],
  },
  {
    slug: "topos-de-numero",
    name: "Topos de número",
    groups: ["festa", "confeitaria"],
    description: "Os números de 0 a 9 em topo de bolo. Junte dois para qualquer idade.",
    pieces: each("cake_topper", [..."0123456789"], ["party", "hearts", "sea", "rocket", "gold"], () => ({ params: { twoSticks: false }, edit: all(lettered("titan"), (design) => ({ ...design, objects: design.objects.map((object) => ({ ...object, size: 60 })) })) })),
  },
  {
    slug: "topos-de-celebracao",
    name: "Topos de celebração",
    groups: ["festa", "confeitaria"],
    description: "Topos para casamento, bodas, batizado, formatura e chá de bebê.",
    pieces: [
      { template: "cake_topper", title: "Recém-casados", text: "Recém", look: "gold", edit: twoLines("Recém", "casados", 130, 0.57) },
      { template: "cake_topper", title: "Bodas", text: "Bodas", look: "hearts" },
      { template: "cake_topper", title: "Batizado", text: "Batizado", look: "frost" },
      { template: "cake_topper", title: "Formatura", text: "Formatura", look: "night" },
      { template: "cake_topper", title: "Bem-vindo, bebê", text: "Bebê", look: "sky" },
    ],
  },
  {
    slug: "varal-feliz-aniversario",
    name: "Varal Feliz Aniversário",
    groups: ["festa"],
    description: "Bandeirinhas com as letras de FELIZ ANIVERSÁRIO, prontas para passar no barbante.",
    pieces: [{ template: "garland", title: "Bandeirinhas", text: "FELIZ ANIVERSÁRIO", look: "party", edit: lettered("titan") }],
  },
  {
    slug: "numeros-de-mesa",
    name: "Números de mesa",
    groups: ["festa"],
    description: "Números de 1 a 10 em pé sobre base, para casamento, buffet ou restaurante.",
    pieces: each("text_base", ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"], ["gold"], () => ({ edit: all(lettered("slab"), (design) => ({ ...design, objects: design.objects.map((object) => ({ ...object, size: 60 })) })) })),
  },
  {
    slug: "podio-de-medalhas",
    name: "Medalhas de pódio",
    groups: ["festa", "presentes"],
    description: "Ouro, prata e bronze com fita, para campeonato, gincana ou torneio da escola.",
    pieces: [
      { template: "medal", title: "Medalha de ouro", text: "CAMPEÃO", params: { metal: "gold" }, edit: say("CAMPEÃO", "1º LUGAR", "", "") },
      { template: "medal", title: "Medalha de prata", text: "VICE", params: { metal: "silver" }, edit: say("VICE-CAMPEÃO", "2º LUGAR", "", "") },
      { template: "medal", title: "Medalha de bronze", text: "BRONZE", params: { metal: "bronze" }, edit: say("TERCEIRO", "3º LUGAR", "", "") },
    ],
  },
  {
    slug: "arraial-de-mesa",
    name: "Arraial de mesa",
    groups: ["festa"],
    description: "Mastro com bandeirinhas, fogueira e milho para enfeitar a mesa de festa junina.",
    pieces: [{ template: "june_party", title: "Arraial", text: "São João", edit: say("Viva São João!") }],
  },

  {
    slug: "enfeites-de-natal",
    name: "Enfeites com palavras",
    groups: ["natal"],
    description: "Seis enfeites de árvore com Paz, Amor, Fé, Luz, Alegria e Esperança.",
    pieces: each("xmas_ornament", ["Esperança", "Luz", "Alegria", "Amor", "Fé", "Paz"], ["xmas", "pines", "noel", "frost", "candy", "ginger"], (word, index) => ({ edit: all(format((["bauble", "tree", "bell", "star", "stocking", "house"] as const)[index]), sized(word, [14.5, 20, 15.5, 16, 24, 28][index], word === "Fé" ? -9 : 0)) })),
  },
  {
    slug: "flocos-de-neve",
    name: "Flocos de neve",
    groups: ["natal"],
    description: "Três flocos com moldura para pendurar na árvore ou na janela.",
    pieces: [
      { template: "snowflake", title: "Floco redondo", look: "frost", edit: only("snowflake", 62) },
      { template: "snowflake", title: "Floco ondulado", look: "xmas", edit: all(format("scallop"), only("snowflake", 58)) },
      { template: "snowflake", title: "Floco hexagonal", look: "noel", edit: all(format("hexagon"), only("snowflake", 58)) },
    ],
  },
  {
    slug: "etiquetas-de-natal",
    name: "Etiquetas de Natal",
    groups: ["natal", "presentes"],
    description: "Doze etiquetas para amarrar nos presentes, em seis formatos.",
    pieces: (["tag", "bauble", "tree", "house", "heart", "scallop"] as const).map((kind, index) => ({
      template: "gift_tag" as const,
      title: `Etiqueta ${["clássica", "bola", "pinheiro", "casinha", "coração", "ondulada"][index]}`,
      look: ["xmas", "noel", "pines", "ginger", "candy", "frost"][index],
      count: 2,
      edit: all(format(kind), only(["gift", "bell", "star", "holly", "santahat", "snowflake"][index], kind === "tree" ? 15 : 22, kind === "tree" ? -8 : -3)),
    })),
  },
  {
    slug: "arvore-de-encaixe",
    name: "Árvore de Natal de encaixe",
    groups: ["natal"],
    description: "Árvore de mesa em duas peças que se cruzam, com base. Desmonta e guarda deitada.",
    pieces: [{ template: "xmas_tree", title: "Árvore", text: "Feliz Natal", look: "pines" }],
  },
  {
    slug: "varal-boas-festas",
    name: "Varal Boas Festas",
    groups: ["natal", "festa"],
    description: "Bandeirinhas em forma de bola de Natal com BOAS FESTAS.",
    pieces: [{ template: "garland", title: "Bandeirinhas", text: "BOAS FESTAS", look: "xmas", edit: all(format("bauble"), lettered("slab"), (design) => ({ ...design, objects: design.objects.map((object) => ({ ...object, y: object.y - 3, size: object.size * 0.82 })) })) }],
  },

  {
    slug: "cortadores-de-festa",
    name: "Cortadores de biscoito",
    groups: ["confeitaria"],
    description: "Quatro cortadores com marcador: coração, nuvem, plaquinha e hexágono.",
    pieces: [
      { template: "cookie_cutter", title: "Coração", edit: all(format("heart", 66), only("heart", 24)) },
      { template: "cookie_cutter", title: "Nuvem", edit: all(format("cloud", 72), only("star", 24)) },
      { template: "cookie_cutter", title: "Ondulado", edit: all(format("scallop", 66), only("flower", 30)) },
      { template: "cookie_cutter", title: "Hexágono", edit: all(format("hexagon", 66), only("paw", 30)) },
    ],
  },
  {
    slug: "carimbos-de-doce",
    name: "Carimbos para doces",
    groups: ["confeitaria"],
    description: "Quatro carimbos com cabo para biscoito e pasta americana: Com amor, Feito à mão, flor e coração.",
    pieces: [
      { template: "stamp", title: "Com amor", text: "Com amor", edit: twoLines("Com", "amor", 34, 1.05) },
      { template: "stamp", title: "Feito à mão", text: "Feito", edit: twoLines("Feito", "à mão", 34, 1.05) },
      { template: "stamp", title: "Flor", edit: all(format("scallop"), only("flower", 32)) },
      { template: "stamp", title: "Coração", edit: all(format("scallop"), only("heart", 28)) },
    ],
  },

  {
    slug: "placas-de-porta",
    name: "Placas para os cômodos",
    groups: ["casa"],
    description: "Letreiros de três camadas para Banheiro, Cozinha, Lavanderia e Escritório.",
    pieces: each("layered_sign", ["Banheiro", "Cozinha", "Lavanderia", "Escritório"], ["sea", "safari", "sky", "jungle"]),
  },
  {
    slug: "cantinho-do-cafe",
    name: "Cantinho do café",
    groups: ["casa"],
    description: "Placa em pé para a bancada e quatro porta-copos que combinam.",
    pieces: [
      { template: "plaque", title: "Placa Cantinho do café", text: "Cantinho", look: "rattan", edit: twoLines("Cantinho", "do café", 104, 1) },
      { template: "coaster", title: "Porta-copo Café", text: "Café", look: "rattan" },
      { template: "coaster", title: "Porta-copo Chá", text: "Chá", look: "jungle" },
      { template: "coaster", title: "Porta-copo com xícara", look: "rattan", edit: only("coffee", 46) },
      { template: "coaster", title: "Porta-copo com flor", look: "jungle", edit: only("flower", 46) },
    ],
  },
  {
    slug: "lar-doce-lar",
    name: "Lar doce lar",
    groups: ["casa"],
    description: "Letreiro de duas palavras sobrepostas para a entrada de casa.",
    pieces: [{ template: "overlap_sign", title: "Lar doce lar", text: "Lar", look: "garden", edit: say("Lar", "doce lar") }],
  },
  {
    slug: "molduras-de-palavra",
    name: "Molduras com palavras",
    groups: ["casa", "presentes"],
    description: "Fé, Amor e Paz suspensos por fios em molduras de coração, círculo e hexágono, com base.",
    pieces: [
      { template: "string_art", title: "Amor", text: "Amor", look: "hearts" },
      { template: "string_art", title: "Fé", text: "Fé", look: "gold", edit: format("circle", 140) },
      { template: "string_art", title: "Paz", text: "Paz", look: "garden", edit: format("hexagon", 145) },
    ],
  },
  {
    slug: "avisos-de-macaneta",
    name: "Avisos de maçaneta",
    groups: ["casa", "trabalho"],
    description: "Três avisos para pendurar na porta: Dormindo, Estudando e Em reunião.",
    pieces: [
      { template: "door_sign", title: "Dormindo", text: "Dormindo", look: "night", edit: all(say("Silêncio,"), sized("Dormindo", 13.5)) },
      { template: "door_sign", title: "Estudando", text: "Estudando", look: "rocket", edit: all(say("Não perturbe,"), sized("Estudando", 13.5), icons("book", "gradcap")) },
      { template: "door_sign", title: "Em reunião", text: "Reunião", look: "gold", edit: all(say("Estou em"), sized("Reunião", 14), icons("laptop", "coffee")) },
    ],
  },
  {
    slug: "trio-de-vasos",
    name: "Trio de vasos",
    groups: ["casa"],
    description: "Dunas, Origami e Redemoinho, três vasos que ficam bem juntos na estante.",
    bed: 256,
    pieces: [
      { template: "vase_dunes", title: "Vaso Dunas" },
      { template: "vase_origami", title: "Vaso Origami" },
      { template: "vase_ribbon", title: "Vaso Redemoinho" },
    ],
  },
  {
    slug: "imas-dos-dias",
    name: "Ímãs dos dias da semana",
    groups: ["casa", "trabalho"],
    description: "Sete ímãs para montar o cardápio ou a rotina na geladeira. Usa ímã redondo de 10 × 2 mm.",
    pieces: each("magnet", ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"], ["sea", "hearts", "garden", "butterfly", "safari", "party", "stars"], (word) => ({ params: { pattern: "none" }, edit: all(format("pill"), sized(word, word === "Sábado" ? 12 : 14.5)) })),
  },

  {
    slug: "trofeus-de-familia",
    name: "Troféus da família",
    groups: ["presentes"],
    description: "Melhor pai, Melhor mãe e Melhores avós do mundo.",
    pieces: [
      { template: "trophy", title: "Melhor pai", text: "Melhor pai", edit: say(null, "do mundo") },
      { template: "trophy", title: "Melhor mãe", text: "Melhor mãe", params: { colorA: "#D84C76" }, edit: all(say(null, "do mundo"), icons("heart"), lower(5)) },
      { template: "trophy", title: "Melhores avós", text: "Melhores avós", params: { colorA: "#3F6B57" }, edit: all(say(null, "do mundo"), icons("crown"), lower(8)) },
    ],
  },
  {
    slug: "caixinhas-de-presente",
    name: "Caixinhas de lembrança",
    groups: ["presentes", "festa"],
    description: "Três caixas que saem planas da impressora e dobram: Obrigado, Com carinho e Para você.",
    pieces: [
      { template: "folding_box", title: "Obrigado", text: "Obrigado", look: "garden" },
      { template: "folding_box", title: "Com carinho", text: "Carinho", look: "hearts", edit: twoLines("Com", "carinho", 40, 1) },
      { template: "folding_box", title: "Para você", text: "Você", look: "butterfly", edit: twoLines("Para", "você", 34, 1) },
    ],
  },
  {
    slug: "marcadores-de-leitura",
    name: "Marcadores para quem lê",
    groups: ["presentes", "trabalho", "escola"],
    description: "Quatro marcadores de página com ícone: livro, café, gato e lua.",
    pieces: [
      { template: "bookmark", title: "Só mais um", text: "Só mais um", look: "jungle", edit: icons("book") },
      { template: "bookmark", title: "Café e livro", text: "Café e livro", look: "rattan", edit: icons("coffee") },
      { template: "bookmark", title: "Era uma vez", text: "Era uma vez", look: "butterfly", edit: icons("crown") },
      { template: "bookmark", title: "Boa noite", text: "Boa noite", look: "night", edit: icons("moon") },
    ],
  },

  {
    slug: "aberto-e-fechado",
    name: "Placa Aberto e Fechado",
    groups: ["trabalho"],
    description: "Placa dupla face para a porta da loja: um lado avisa que está aberto, o outro que já volta.",
    pieces: [{ template: "open_sign", title: "Aberto e fechado", text: "BEM-VINDOS" }],
  },
  {
    slug: "clipes-de-papel",
    name: "Clipes com ícone",
    groups: ["trabalho", "escola"],
    description: "Oito clipes para agenda e papelada.",
    pieces: ["heart", "star", "flower", "moon", "cloud", "paw", "crown", "bolt"].map((icon, index) => ({
      template: "paper_clip" as const,
      title: `Clipe ${["coração", "estrela", "flor", "lua", "nuvem", "pata", "coroa", "raio"][index]}`,
      look: ["hearts", "party", "garden", "night", "sky", "pets", "gold", "rocket"][index],
      edit: (design: Design) => ({ ...design, objects: [iconAt(icon, 0, 26, 17)] }),
    })),
  },

  {
    slug: "chaveiros-do-alfabeto",
    name: "Alfabeto em chaveiros",
    groups: ["chaveiros"],
    description: "As 26 letras em chaveiro, para vender por inicial ou marcar mochila e mala.",
    pieces: each("keychain", LETTERS, ["hearts", "sky", "garden", "butterfly", "party", "sea"], () => ({ edit: all(format("scallop", 38), lettered("titan"), (design) => ({ ...design, objects: design.objects.map((object) => ({ ...object, size: 17 })) })) })),
  },
  {
    slug: "chaveiros-de-profissao",
    name: "Chaveiros de profissão",
    groups: ["chaveiros", "trabalho"],
    description: "Oito profissões com o ícone de cada uma.",
    pieces: (
      [
        ["Enfermagem", "stethoscope", "sea"],
        ["Odonto", "tooth", "sky"],
        ["Direito", "scales", "gold"],
        ["Pedagogia", "book", "party"],
        ["Beleza", "scissors", "hearts"],
        ["Chef", "chefhat", "safari"],
        ["Fotografia", "camera", "night"],
        ["Educação física", "dumbbell", "jungle"],
      ] as const
    ).map(([text, icon, look]) => ({ template: "icon_keychain" as const, title: text, text, look, params: { pattern: "none" }, edit: all(icons(icon), sized("Pedagogia", 9.5)) })),
  },
  {
    slug: "pingentes",
    name: "Pingentes",
    groups: ["chaveiros", "presentes"],
    description: "Nove pingentes pequenos para pulseira, zíper e bolsa.",
    pieces: ["heart", "star", "flower", "butterfly", "paw", "moon", "crown", "rocket", "note"].map((icon, index) => ({
        template: "charm" as const,
        title: `Pingente ${["coração", "estrela", "flor", "borboleta", "pata", "lua", "coroa", "foguete", "nota"][index]}`,
        look: ["hearts", "party", "garden", "butterfly", "pets", "night", "gold", "rocket", "sea"][index],
        edit: icons(icon),
      })),
  },

  {
    slug: "jogo-da-velha",
    name: "Jogo da velha",
    groups: ["jogos", "presentes"],
    description: "Tabuleiro com caixa e peças de coração e estrela.",
    pieces: [{ template: "board_game", title: "Jogo da velha", text: "Velha", params: { game: "tictactoe" } }],
  },
  {
    slug: "damas",
    name: "Damas",
    groups: ["jogos", "presentes"],
    description: "Tabuleiro de damas completo, com as pedras.",
    pieces: [{ template: "board_game", title: "Damas", text: "Damas", params: { game: "checkers" } }],
  },
  {
    slug: "piao-e-labirinto",
    name: "Pião e labirinto",
    groups: ["jogos"],
    description: "Pião com lançador e labirinto de bolinha redondo, bons para sacolinha de festa.",
    pieces: [
      { template: "spin_top", title: "Pião", text: "TURBO" },
      { template: "ball_maze", title: "Labirinto", text: "Desafio", params: { shape: "circle" } },
    ],
  },
  {
    slug: "torre-de-dados-castelo",
    name: "Torre de dados Castelo",
    groups: ["jogos"],
    description: "Torre com tijolos, bandeja e dados para a mesa de RPG.",
    pieces: [{ template: "dice_tower", title: "Torre de dados", text: "RPG", edit: say(["RPG", 13], "ROLE OS DADOS") }],
  },

  {
    slug: "safari-e-dinossauros",
    name: "Safári e dinossauros para colorir",
    groups: ["colorir", "jogos"],
    description: "Duas coleções em relevo para pintar com canetinha ou tinta.",
    pieces: [
      { template: "coloring_safari", title: "Safári" },
      { template: "coloring_dinos", title: "Dinossauros" },
    ],
  },
  {
    slug: "mar-e-espaco",
    name: "Fundo do mar e espaço para colorir",
    groups: ["colorir", "jogos"],
    description: "Bichos do mar, foguete e planetas em relevo para pintar.",
    pieces: [
      { template: "coloring_sea", title: "Fundo do mar" },
      { template: "coloring_space", title: "Espaço" },
    ],
  },
];
