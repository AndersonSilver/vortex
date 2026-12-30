import { z } from "zod";
import type { PreviewTemplate } from "./enums";

/** `grant`: dado ou tirado pelo admin. `download`: gasto num arquivo. */
export type CreditEntryKind = "grant" | "download";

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

export const studioDownloadSchema = z.object({
  slug: z.string().regex(/^((kit|pronto)\/)?[a-z0-9-]{1,100}$/, "Modelo inválido."),
  title: z.string().trim().min(1).max(160),
  modelName: z.string().trim().min(1).max(160),
  summary: z.string().max(200),
  sizeBytes: z.number().int().min(0).max(500_000_000),
  data: z.string().min(2).max(900_000, "O desenho é grande demais para guardar.").regex(/^[A-Za-z0-9_-]+$/, "Desenho inválido."),
  thumb: z
    .string()
    .max(90_000)
    .regex(/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$/, "Foto inválida.")
    .nullable(),
});
export type StudioDownloadInput = z.infer<typeof studioDownloadSchema>;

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
  entries: CreditEntryDTO[];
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
