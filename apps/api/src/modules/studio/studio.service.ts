import { createHash } from "node:crypto";
import { inflateRawSync } from "node:zlib";
import type { EntityManager } from "typeorm";
import { downloadCost, FREE_TEMPLATES, type StudioDownloadInput } from "@vortex/shared";
import { AppDataSource } from "../../config/data-source";
import { CreditEntry, PersonalizedProduct, StudioDownload, User } from "../../entities";
import { HttpError } from "../../utils/async-handler";
import { getSettingsEntity } from "../settings/settings.service";
import { bringPlanUpToDate } from "./plan-credits";

/** Desenho aberto maior que isto não é de uso normal; protege de arquivo feito para estourar a memória. */
const MAX_OPEN_BYTES = 12_000_000;

/** Abre a receita. Além de conferir que é JSON, dá a impressão digital que não depende do navegador. */
function readRecipe(data: string): { text: string; names?: string } {
  try {
    const text = inflateRawSync(Buffer.from(data, "base64url"), { maxOutputLength: MAX_OPEN_BYTES }).toString("utf8");
    const value: unknown = JSON.parse(text);
    if (typeof value !== "object" || value === null) throw new Error("sem conteúdo");
    const { names } = value as { names?: unknown };
    return { text, names: typeof names === "string" ? names : undefined };
  } catch {
    throw new HttpError(400, "Não consegui ler o desenho enviado.");
  }
}

/** O saldo da conta e quanto dele é de plano. */
export async function walletOf(userId: string, manager: EntityManager = AppDataSource.manager): Promise<{ balance: number; plan: number }> {
  const row = await manager
    .createQueryBuilder(CreditEntry, "entry")
    .select("COALESCE(SUM(entry.amount), 0)", "balance")
    .addSelect("COALESCE(SUM(entry.plan_amount), 0)", "plan")
    .where("entry.user_id = :userId", { userId })
    .getRawOne<{ balance: string; plan: string }>();
  return { balance: Number(row?.balance ?? 0), plan: Number(row?.plan ?? 0) };
}

/** Segura a linha da conta: dois pedidos ao mesmo tempo não gastam o mesmo crédito. */
export async function lockUser(manager: EntityManager, userId: string): Promise<void> {
  const user = await manager.findOne(User, { where: { id: userId }, select: { id: true }, lock: { mode: "pessimistic_write" } });
  if (!user) throw new HttpError(404, "Conta não encontrada.");
}

/**
 * Registra o download e, com a cobrança ligada, desconta os créditos. O mesmo desenho já baixado
 * antes não custa de novo.
 */
export async function registerDownload(userId: string, exempt: boolean, input: StudioDownloadInput) {
  const recipe = readRecipe(input.data);
  const fingerprint = createHash("sha256").update(`${input.slug}\n${recipe.text}`).digest("hex");
  const charging = (await getSettingsEntity()).creditsEnabled;

  return AppDataSource.transaction(async (manager) => {
    await lockUser(manager, userId);
    await bringPlanUpToDate(manager, userId);
    const before = await manager.findOneBy(StudioDownload, { userId, fingerprint });
    if (before) return { download: before, charged: 0, balance: (await walletOf(userId, manager)).balance };

    let cost = 0;
    if (charging && !exempt) {
      const product = await manager.findOneBy(PersonalizedProduct, { slug: input.slug });
      cost = product && FREE_TEMPLATES.includes(product.previewTemplate) ? 0 : downloadCost(input.slug, recipe.names);
    }
    const { balance, plan } = await walletOf(userId, manager);
    if (cost > balance) {
      throw new HttpError(402, `Este arquivo custa ${cost === 1 ? "1 crédito" : `${cost} créditos`} e você tem ${balance}.`);
    }
    const download = await manager.save(manager.create(StudioDownload, { ...input, userId, fingerprint, credits: cost }));
    if (cost > 0) {
      await manager.insert(CreditEntry, { userId, amount: -cost, planAmount: -Math.min(cost, plan), kind: "download", note: input.title });
    }
    return { download, charged: cost, balance: balance - cost };
  });
}

/** O admin dá (ou, com número negativo, tira) créditos. O saldo nunca fica abaixo de zero. */
export async function grantCredits(userId: string, amount: number, note: string, createdBy: string): Promise<number> {
  return AppDataSource.transaction(async (manager) => {
    await lockUser(manager, userId);
    await bringPlanUpToDate(manager, userId);
    const { balance, plan } = await walletOf(userId, manager);
    if (balance + amount < 0) throw new HttpError(400, `Esta conta só tem ${balance} para tirar.`);
    await manager.insert(CreditEntry, {
      userId,
      amount,
      // Tirando, sai primeiro o que não é de plano.
      planAmount: Math.min(0, amount + Math.max(0, balance - plan)),
      kind: "grant",
      note: note || (amount > 0 ? "Créditos dados pela loja" : "Ajuste da loja"),
      createdBy,
    });
    return balance + amount;
  });
}
