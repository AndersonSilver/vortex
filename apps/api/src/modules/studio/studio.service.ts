import { createHash } from "node:crypto";
import { inflateRawSync } from "node:zlib";
import { In, Not, type EntityManager } from "typeorm";
import { clubEdition, clubOpening, CREDITS_PER_FILE, downloadCost, isClubOpen, FREE_TEMPLATES, type StudioDownloadInput, type StudioPrepareInput } from "@vortex/shared";
import { AppDataSource } from "../../config/data-source";
import { runInScope } from "../../config/data-scope";
import { CreditEntry, CreditSubscription, StudioDownload, User } from "../../entities";
import { HttpError } from "../../utils/async-handler";
import { listFonts, listProducts, readProduct } from "../personalization/catalog";
import { getSettingsEntity } from "../settings/settings.service";
import { makeFile, prepareShop, prepareSoon, type Made, type MakeOrder } from "./maker";
import { bringPlanUpToDate, graceEnd } from "./plan-credits";

/** Desenho aberto maior que isto não é de uso normal; protege de arquivo feito para estourar a memória. */
const MAX_OPEN_BYTES = 12_000_000;

interface Recipe {
  value: unknown;
  names?: string;
  fingerprint: string;
}

/** Abre a receita. Além de conferir que é JSON, dá a impressão digital que não depende do navegador. */
function readRecipe(slug: string, data: string): Recipe {
  try {
    const text = inflateRawSync(Buffer.from(data, "base64url"), { maxOutputLength: MAX_OPEN_BYTES }).toString("utf8");
    const value: unknown = JSON.parse(text);
    if (typeof value !== "object" || value === null) throw new Error("sem conteúdo");
    const { names } = value as { names?: unknown };
    return { value, names: typeof names === "string" ? names : undefined, fingerprint: createHash("sha256").update(`${slug}\n${text}`).digest("hex") };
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

/** O que o gerador precisa do cadastro. A regra de quem vê o quê é a mesma da tela. */
async function orderOf(slug: string, recipe: unknown, material: string, admin: boolean): Promise<MakeOrder> {
  const order = { slug, recipe, material };
  if (slug.startsWith("kit/")) {
    const [products, fonts] = await Promise.all([listProducts(), listFonts()]);
    return { ...order, products, fonts };
  }
  if (slug.includes("/")) return order;
  const product = await readProduct(slug, admin);
  if (!product) throw new HttpError(404, "Este modelo saiu do estúdio.");
  return { ...order, product };
}

/** Quem pediu. Sem conta, `userId` é nulo. `key` separa um pedido de outro na fila. */
export interface Asker {
  userId: string | null;
  admin: boolean;
  key: string;
  /** A senha com que a tela acompanha a fila. */
  ticket?: string;
}

/**
 * O primeiro arquivo de uma peça é grátis, uma vez por conta. A marca fica no extrato: apagar o arquivo
 * da estante não a devolve, e quem já gastou crédito não é mais novo.
 */
export async function hasFirstFree(userId: string, manager: EntityManager = AppDataSource.manager): Promise<boolean> {
  return !(await manager.existsBy(CreditEntry, { userId, kind: In(["first", "download"]) }));
}

/** Tem plano pago em dia? Cancelado vale até o fim do que foi pago. */
export async function isMember(userId: string, manager: EntityManager = AppDataSource.manager): Promise<boolean> {
  const open = await manager.findBy(CreditSubscription, { userId, status: Not("ended") });
  return open.some((item) => item.periodEnd !== null && Date.now() < graceEnd(item));
}

/** Confere se a pessoa pode pagar. O mesmo desenho já baixado antes não custa de novo. `club`: é da coleção do mês. */
async function settle(manager: EntityManager, userId: string, fingerprint: string, price: number, club: boolean) {
  await lockUser(manager, userId);
  await bringPlanUpToDate(manager, userId);
  const before = await manager.findOneBy(StudioDownload, { userId, fingerprint });
  const { balance, plan } = await walletOf(userId, manager);
  if (club && price > 0 && !before && !(await isMember(userId, manager))) throw new HttpError(402, "A coleção do mês é só para quem assina. Qualquer plano abre.");
  const first = !before && price === CREDITS_PER_FILE && (await hasFirstFree(userId, manager));
  const cost = before || first ? 0 : price;
  // Quem deve, por uma compra devolvida, ainda baixa o que é grátis ou já foi pago.
  if (cost > 0 && cost > balance) {
    throw new HttpError(402, `Este arquivo custa ${cost === 1 ? "1 crédito" : `${cost} créditos`} e você tem ${balance}.`);
  }
  return { before, first, cost, balance, plan };
}

/**
 * Gera um arquivo e, com a cobrança ligada, desconta os créditos. Confere o saldo antes de gerar e
 * cobra depois: quem não tem crédito não ocupa o gerador, e quem não consegue gerar não paga.
 * `gone`: a pessoa desistiu no meio; nada é cobrado e a resposta é nula.
 */
export async function deliverDownload({ userId, admin, key, ticket }: Asker, { slug, data, material, thumb }: StudioDownloadInput, gone: () => boolean): Promise<{ made: Made; charged: number; first: boolean; balance: number | null } | null> {
  const edition = clubEdition(slug);
  if (edition && !admin && !isClubOpen(edition)) throw new HttpError(403, `Esta coleção abre em ${clubOpening(edition)}.`);
  const recipe = readRecipe(slug, data);
  const order = await orderOf(slug, recipe.value, material, admin);
  // Peça de teste e ferramenta da Oficina: grátis, e não vão para a estante.
  const workshop = /^(teste|ferramenta)\//.test(slug);
  const free = workshop || admin || (order.product && FREE_TEMPLATES.includes(order.product.previewTemplate)) || !(await getSettingsEntity()).creditsEnabled;
  const price = free ? 0 : downloadCost(slug, recipe.names);
  if (price > 0) {
    if (!userId) throw new HttpError(401, "Entre na sua conta para baixar.");
    await AppDataSource.transaction((manager) => settle(manager, userId, recipe.fingerprint, price, !!edition));
  }

  const made = await makeFile(order, key, gone, ticket);
  if (!made || gone()) return null;
  if (!userId || workshop) return { made, charged: 0, first: false, balance: null };

  return AppDataSource.transaction(async (manager) => {
    const { before, first, cost, balance, plan } = await settle(manager, userId, recipe.fingerprint, price, !!edition);
    if (!before) {
      const title = made.title.slice(0, 160);
      await manager.insert(StudioDownload, { slug, data, thumb, userId, fingerprint: recipe.fingerprint, title, modelName: made.modelName.slice(0, 160), summary: made.summary.slice(0, 200), sizeBytes: made.bytes.length, credits: cost });
      if (cost > 0) await manager.insert(CreditEntry, { userId, amount: -cost, planAmount: -Math.min(cost, plan), kind: "download", note: title });
      if (first) await manager.insert(CreditEntry, { userId, amount: 0, planAmount: 0, kind: "first", note: title });
    }
    return { made, charged: cost, first, balance: balance - cost };
  });
}

/** Gera de novo o que está na estante da pessoa. Já foi pago. */
export async function remake({ slug, data }: StudioDownload, material: string, { admin, key, ticket }: Asker, gone: () => boolean): Promise<Made | null> {
  return makeFile(await orderOf(slug, readRecipe(slug, data).value, material, admin), key, gone, ticket);
}

/** Adianta a malha de um desenho aberto na tela. */
export async function prepareDrawing({ slug, data }: StudioPrepareInput, { admin, key }: Asker): Promise<void> {
  prepareSoon(await orderOf(slug, readRecipe(slug, data).value, "petg", admin), key);
}

/** Deixa esculpidos os modelos da loja, um de cada vez e só na folga. */
export async function prepareModels(): Promise<void> {
  const orders = await runInScope(null, async () => {
    const list: MakeOrder[] = [];
    for (const { slug } of await listProducts()) list.push(await orderOf(slug, null, "petg", false));
    return list;
  });
  await prepareShop(orders);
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
