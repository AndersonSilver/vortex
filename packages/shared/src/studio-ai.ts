import { z } from "zod";

/** O que se pede: uma peça (de uma foto, de um texto ou de várias fotos) ou só a imagem que depois vira peça. */
export const AI_MODES = ["photo", "text", "photos", "image"] as const;
export type AiMode = (typeof AI_MODES)[number];

/** Os dois geradores. O H3.5 acerta mais detalhe e custa mais. */
export const AI_MODELS = ["h31", "h35"] as const;
export type AiModel = (typeof AI_MODELS)[number];

/** Os lados que uma geração com várias fotos aceita, na ordem em que o gerador os espera. */
export const AI_SIDES = ["front", "left", "back", "right"] as const;
export type AiSide = (typeof AI_SIDES)[number];
/** Com menos que isto, o modo de várias fotos não tem o que comparar. */
export const AI_MIN_PHOTOS = 2;

const price = z.number().int("Use um número inteiro de créditos.").min(0).max(100);
const byModel = z.object({ h31: price, h35: price });
/** O que o admin muda. Os preços são em créditos; os limites, em dólares, como o gerador cobra. */
export const aiSettingsSchema = z.object({
  prices: z.object({
    /** Uma foto ou um texto. */
    single: byModel,
    photos: byModel,
    /** Soma ao preço da forma. */
    texture: price,
    /** Gerar a peça já dividida em partes. Soma ao preço da forma. */
    parts: price,
    /** Uma imagem de referência. */
    image: price,
    /** Separar as cores da textura numa pintura. Uma vez por peça: refazer não custa. */
    colors: price,
  }),
  /** Quanto o site pode gastar com o gerador num dia. Zero pausa a geração. */
  dailyCapUsd: z.number().min(0).max(1000),
  /** Saldo no gerador abaixo do qual o admin é avisado. */
  lowBalanceUsd: z.number().min(0).max(1000),
});
export type AiSettings = z.infer<typeof aiSettingsSchema>;

export const AI_DEFAULTS: AiSettings = {
  prices: { single: { h31: 3, h35: 4 }, photos: { h31: 4, h35: 5 }, texture: 2, parts: 2, image: 1, colors: 2 },
  dailyCapUsd: 10,
  lowBalanceUsd: 5,
};

export interface AiChoice {
  mode: AiMode;
  model: AiModel;
  texture: boolean;
  /** Dividida em partes. O gerador não faz isto junto com textura. */
  parts: boolean;
}
/** O custo em créditos, igual na tela e na API. */
export const aiCost = (prices: AiSettings["prices"], { mode, model, texture, parts }: AiChoice): number =>
  mode === "image" ? prices.image : (mode === "photos" ? prices.photos : prices.single)[model] + (texture ? prices.texture : 0) + (parts ? prices.parts : 0);

export const AI_PROMPT_MIN = 3;
export const AI_PROMPT_MAX = 600;
const flag = z.enum(["true", "false"]).transform((value) => value === "true");
/** O pedido vai como formulário, por causa das fotos: tudo chega como texto. */
export const aiRequestSchema = z
  .object({
    mode: z.enum(AI_MODES),
    model: z.enum(AI_MODELS),
    texture: flag,
    parts: flag,
    prompt: z.string().trim().max(AI_PROMPT_MAX, `Use no máximo ${AI_PROMPT_MAX} letras na descrição.`).default(""),
    /** Quanto a tela mostrou. Se o preço mudou no meio, nada é cobrado sem a pessoa ver o novo. */
    credits: z.coerce.number().int().min(0),
  })
  .refine(({ mode, prompt }) => (mode !== "text" && mode !== "image") || prompt.length >= AI_PROMPT_MIN, "Descreva a peça em algumas palavras.")
  .refine(({ texture, parts }) => !texture || !parts, "Em partes, a peça sai sem textura. Escolha uma das duas.")
  .refine(({ mode, texture, parts }) => mode !== "image" || (!texture && !parts), "A imagem não tem textura nem partes.");
export type AiRequest = z.infer<typeof aiRequestSchema>;

export const aiPatchSchema = z.object({
  title: z.string().trim().min(1, "Dê um nome à peça.").max(80).optional(),
  thumb: z
    .string()
    .max(90_000)
    .regex(/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$/, "Foto inválida.")
    .optional(),
});
export type AiPatch = z.infer<typeof aiPatchSchema>;

/** O que a tela precisa para mostrar preços e saber se dá para gerar agora. */
export interface AiOfferDTO {
  prices: AiSettings["prices"];
  open: boolean;
  /** Sem chave do gerador, no computador de quem desenvolve: a peça é sempre a mesma. */
  demo: boolean;
}

/** `waiting`: na fila. `working`: o gerador está trabalhando. */
export type AiStatus = "waiting" | "working" | "done" | "failed";
export interface AiCreationDTO extends AiChoice {
  id: string;
  title: string;
  prompt: string;
  /** Quantas fotos há: as que a pessoa enviou ou, no modo de imagem, a que foi gerada. */
  photos: number;
  status: AiStatus;
  /** De 0 a 100. */
  progress: number;
  /** Por que não saiu, em português. */
  problem: string | null;
  credits: number;
  thumb: string | null;
  sizeBytes: number;
  /** O arquivo já foi baixado uma vez: baixar de novo não custa. */
  released: boolean;
  /** Qual é a pintura guardada, que muda a cada vez que é salva. `null`: peça sem pintura. */
  painting: string | null;
  /** A separação de cores desta peça já foi paga. */
  separated: boolean;
  createdAt: string;
}
export interface AiCreationPage {
  items: AiCreationDTO[];
  total: number;
  pageSize: number;
}
export interface AiReleaseDTO {
  charged: number;
  balance: number;
}

/** Até quanto pesa uma pintura, em bytes, já comprimida. */
export const AI_PAINTING_MAX = 4 * 1024 * 1024;
/** A pintura que saiu da separação de cores, já guardada e paga. */
export interface AiSeparationDTO {
  creation: AiCreationDTO;
  charged: number;
  balance: number;
}

/** A mesa de controle do admin. */
export interface AiControlDTO {
  settings: AiSettings;
  /** Há chave do gerador no servidor? */
  connected: boolean;
  demo: boolean;
  /** Quanto resta no gerador. `null`: não deu para perguntar. */
  balanceUsd: number | null;
  spentTodayUsd: number;
  madeToday: number;
  alert: { at: string; text: string } | null;
}
