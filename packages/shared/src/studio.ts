import { z } from "zod";
import type { PaymentStatus, PreviewTemplate } from "./enums";

/**
 * `grant`: dado ou tirado pelo admin. `download`: gasto num arquivo. `purchase`: comprado. `refund`: compra devolvida.
 * `plan`: créditos do mês de um plano. `expired`: créditos de plano que venceram.
 * `ai_hold`: reservado para uma geração em andamento. `ai`: geração que terminou. `ai_back`: reserva devolvida.
 * `ai_colors`: separação de cores de uma peça gerada. `first`: o primeiro arquivo da conta, grátis; não muda o saldo.
 */
export type CreditEntryKind = "grant" | "first" | "download" | "purchase" | "refund" | "plan" | "expired" | "ai_hold" | "ai" | "ai_back" | "ai_colors";

/** Quanto custa um arquivo de uma peça, e um que leva várias (lista de nomes ou kit). */
export const CREDITS_PER_FILE = 1;
export const CREDITS_PER_BATCH = 3;

/** Peças de calibração: baixar nunca gasta crédito. */
export const FREE_TEMPLATES: PreviewTemplate[] = ["fit_test", "button_test"];

/**
 * O custo sai do conteúdo do pedido, igual na tela e na API. `names`: a lista de nomes, soltos ou
 * colados de uma planilha, em que cada linha é uma peça e as outras colunas são cor, time e quantidade.
 */
export function downloadCost(slug: string, names: string | undefined): number {
  const cells = (names ?? "").split(/\r?\n/).flatMap((line) => (/[\t;]/.test(line) ? line.split(/[\t;]/, 1) : line.split(",")));
  const pieces = cells.filter((name) => name.trim()).length;
  return slug.startsWith("kit/") || pieces > 1 ? CREDITS_PER_BATCH : CREDITS_PER_FILE;
}

export interface CreditPack {
  key: string;
  credits: number;
  /** Em reais. */
  price: number;
}
/** O que a loja vende. O preço cobrado sai sempre daqui, nunca do que a tela manda. */
export const CREDIT_PACKS = [
  { key: "10", credits: 10, price: 17.9 },
  { key: "30", credits: 30, price: 47.9 },
  { key: "80", credits: 80, price: 109.9 },
] as const satisfies readonly CreditPack[];
export type CreditPackKey = (typeof CREDIT_PACKS)[number]["key"];

/** O número do cartão nunca passa por aqui: `token` é o que o Mercado Pago devolve no lugar dele. */
const cardSchema = z.object({
  token: z.string().min(8).max(100),
  paymentMethodId: z.string().min(2).max(40),
  issuerId: z.string().max(40).optional(),
  document: z.object({ type: z.enum(["CPF", "CNPJ"]), number: z.string().regex(/^\d{11}(\d{3})?$/, "Documento inválido.") }),
});
export type CardInput = z.infer<typeof cardSchema>;

export const creditPurchaseSchema = z.object({
  pack: z.enum(CREDIT_PACKS.map((pack) => pack.key) as [CreditPackKey, ...CreditPackKey[]]),
  /** Sem cartão, é Pix. */
  card: cardSchema.optional(),
});
export type CreditPurchaseInput = z.infer<typeof creditPurchaseSchema>;

export interface CreditPurchaseDTO {
  id: string;
  pack: string;
  credits: number;
  amount: number;
  method: "pix" | "card";
  status: PaymentStatus;
  /** Pix copia e cola, enquanto dá para pagar. */
  pixCode: string | null;
  expiresAt: string | null;
  /** Por que o cartão foi recusado, em português. */
  problem: string | null;
}

export type PlanCycle = "month" | "year";
export const CYCLE_MONTHS: Record<PlanCycle, number> = { month: 1, year: 12 };

export interface StudioPlan {
  key: string;
  name: string;
  about: string;
  /** Créditos por mês, nos dois ciclos. É também quanto pode passar de um mês para o outro. */
  credits: number;
  /** Em reais, por cobrança: uma por mês ou uma por ano. O ano custa dez meses. */
  price: Record<PlanCycle, number>;
}
export const STUDIO_PLANS = [
  { key: "camada", name: "Camada", about: "Para imprimir de vez em quando", credits: 15, price: { month: 19.9, year: 199 } },
  { key: "bobina", name: "Bobina", about: "Para dar presente o ano todo", credits: 40, price: { month: 39.9, year: 399 } },
  { key: "atelie", name: "Ateliê", about: "Para quem já aceita encomenda", credits: 90, price: { month: 74.9, year: 749 } },
  { key: "fabrica", name: "Fábrica", about: "Para impressora ligada todo dia", credits: 200, price: { month: 139.9, year: 1399 } },
] as const satisfies readonly StudioPlan[];
export type StudioPlanKey = (typeof STUDIO_PLANS)[number]["key"];
export const planOf = (key: string): StudioPlan | undefined => STUDIO_PLANS.find((plan) => plan.key === key);

const planKey = z.enum(STUDIO_PLANS.map((plan) => plan.key) as [StudioPlanKey, ...StudioPlanKey[]]);
export const subscriptionSchema = z.object({ plan: planKey, cycle: z.enum(["month", "year"]), card: cardSchema });
export type SubscriptionInput = z.infer<typeof subscriptionSchema>;
export const planChangeSchema = z.object({ plan: planKey });
export type PlanChangeInput = z.infer<typeof planChangeSchema>;

export interface SubscriptionDTO {
  id: string;
  plan: string;
  cycle: PlanCycle;
  /** Créditos por mês e valor de cada cobrança, como foram contratados. */
  credits: number;
  amount: number;
  /** `pending`: a primeira cobrança ainda não passou. `cancelled`: não renova, mas vale até `until`. */
  status: "pending" | "active" | "cancelled";
  /** Até quando está pago. */
  until: string | null;
  /** Quando entram os créditos do próximo mês, se já estiverem pagos. */
  nextCreditsAt: string | null;
  /** Plano que passa a valer na próxima cobrança. */
  nextPlan: string | null;
  /** Quantos créditos do saldo são do plano. */
  left: number;
  /** Já devia ter sido pago de novo e não foi. */
  late: boolean;
  /** Por que a última cobrança não passou, em português. */
  problem: string | null;
}

const material = z.string().regex(/^[a-z0-9-]{1,20}$/, "Filamento inválido.");
/** O pedido de um arquivo. O nome, o custo e o conteúdo saem da receita, no servidor; nada disso vem da tela. */
export const studioDownloadSchema = z.object({
  /** O começo do endereço diz a origem: kit, coleção ("pronto/"), peça de teste ou ferramenta da Oficina. Sem ele, é um modelo. */
  slug: z.string().regex(/^((kit|pronto|teste|ferramenta)\/)?[a-z0-9-]{1,100}$/, "Modelo inválido."),
  /** A receita, comprimida em base64url. */
  data: z.string().min(2).max(3_000_000, "O desenho é grande demais.").regex(/^[A-Za-z0-9_-]+$/, "Desenho inválido."),
  material,
  /** Retrato para a estante. */
  thumb: z
    .string()
    .max(90_000)
    .regex(/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$/, "Foto inválida.")
    .nullable(),
});
export type StudioDownloadInput = z.infer<typeof studioDownloadSchema>;
export const studioAgainSchema = z.object({ material });

/** Um desenho que a pessoa tem na tela, para o servidor ir adiantando. */
export const studioPrepareSchema = studioDownloadSchema.pick({ slug: true, data: true });
export type StudioPrepareInput = z.infer<typeof studioPrepareSchema>;

/** A senha do pedido, criada pela tela: com ela se pergunta em que pé ele está. */
export const STUDIO_TICKET_HEADER = "X-Studio-Ticket";
export interface StudioQueueDTO {
  /** Na fila, montando o arquivo ou esculpindo uma malha que ainda não existia. */
  stage: "waiting" | "making" | "carving";
  /** Quantos pedidos saem antes. */
  ahead: number;
  /** Quanto falta, mais ou menos. */
  seconds: number;
}

/** O arquivo vai no corpo da resposta; o que se diz sobre ele vai neste cabeçalho, em JSON com escape de URL. */
export const STUDIO_FILE_HEADER = "X-Studio-File";
export interface StudioFileInfo {
  fileName: string;
  /** "3 objetos, 2 cores". */
  summary: string;
  /** O que a pessoa precisa saber antes de imprimir. Vazio quando está tudo certo. */
  caution: string;
  charged: number;
  /** Foi o arquivo grátis da conta. */
  first: boolean;
  /** Quanto sobrou. `null` para quem baixa sem conta. */
  balance: number | null;
}

export interface StudioDownloadDTO {
  id: string;
  slug: string;
  title: string;
  modelName: string;
  summary: string;
  sizeBytes: number;
  thumb: string | null;
  credits: number;
  createdAt: string;
}

export interface CreditEntryDTO {
  id: string;
  amount: number;
  kind: CreditEntryKind;
  note: string;
  createdAt: string;
}

export interface StudioAccountDTO {
  /** A loja está cobrando? Desligado, baixar é livre e o saldo não muda. */
  charging: boolean;
  /** Esta conta paga? O admin da loja nunca paga. */
  exempt: boolean;
  balance: number;
  /** Já fora do saldo, mas ainda não gastos: gerações em andamento. Se falharem, voltam. */
  reserved: number;
  /** Ainda tem o primeiro arquivo grátis. Vale para um arquivo de uma peça. */
  firstFree: boolean;
  /** Tem plano pago em dia: baixa a coleção do mês. */
  member: boolean;
  entries: CreditEntryDTO[];
  subscription: SubscriptionDTO | null;
}

export const creditGrantSchema = z.object({
  amount: z
    .number()
    .int()
    .min(-1000)
    .max(1000)
    .refine((amount) => amount !== 0, "Informe quantos créditos."),
  note: z.string().trim().max(200).default(""),
});
export type CreditGrantInput = z.infer<typeof creditGrantSchema>;
