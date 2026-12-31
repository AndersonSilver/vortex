import { CYCLE_MONTHS, planOf, STUDIO_PLANS, type SubscriptionDTO, type SubscriptionInput } from "@vortex/shared";
import { In, Not, type EntityManager } from "typeorm";
import { AppDataSource } from "../../config/data-source";
import { CreditEntry, CreditSubscription, CreditSubscriptionCharge, User } from "../../entities";
import { HttpError } from "../../utils/async-handler";
import { closeSubscription, findSubscription, openSubscription, readSubscription, repriceSubscription, subscriptionOfCharge, type PlanCharge } from "../payments/subscription-gateway";
import { getSettingsEntity } from "../settings/settings.service";
import { addMonths, bringPlanUpToDate, graceEnd } from "./plan-credits";
import { PROBLEMS, UUID } from "./purchases.service";
import { lockUser, walletOf } from "./studio.service";

const subscriptions = () => AppDataSource.getRepository(CreditSubscription);
/** Assinatura que o Mercado Pago não conhece depois deste tempo não nasceu. */
const LOST_MS = 15 * 60_000;
const day = (date: Date) => date.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

/** Faz algo com a conta presa, para nada mexer nos créditos dela ao mesmo tempo. */
function withAccount<T>(userId: string, work: (manager: EntityManager) => Promise<T>): Promise<T> {
  return AppDataSource.transaction(async (manager) => {
    await lockUser(manager, userId);
    return work(manager);
  });
}

/** Leva uma cobrança para a assinatura. Pode chegar repetida: cada uma só vale uma vez. */
async function settleCharge(manager: EntityManager, item: CreditSubscription, charge: PlanCharge): Promise<void> {
  const known = await manager.findOneBy(CreditSubscriptionCharge, { mpId: charge.id });
  if (known?.status === charge.status || known?.status === "refunded") return;

  if (charge.status === "approved") {
    // O plano é o que o valor cobrado paga: uma troca pode ter sido pedida ou desfeita com a cobrança já a caminho.
    const paid = charge.amount === Number(item.amount) ? null : STUDIO_PLANS.find(({ price }) => price[item.cycle] === charge.amount);
    if (paid) {
      Object.assign(item, { plan: paid.key, credits: paid.credits, amount: charge.amount, nextPlan: item.nextPlan === paid.key ? null : item.nextPlan });
    } else if (paid === undefined) {
      console.error(`Assinatura ${item.id}: cobrança ${charge.id} de ${charge.amount}, esperado ${item.amount}. Créditos não liberados.`);
      return;
    }
    const first = !item.periodEnd;
    // Renovação começa onde o período anterior acabou; depois de muito atraso, começa agora.
    const start = item.periodEnd && Date.now() < graceEnd(item) ? item.periodEnd : new Date();
    Object.assign(item, { periodStart: start, periodEnd: addMonths(start, CYCLE_MONTHS[item.cycle]), given: 0, problem: null });
    // Paga depois de encerrada: entrega o que foi pago, sem voltar a renovar.
    item.status = item.status === "pending" || item.status === "active" ? "active" : "cancelled";
    await manager.save(item);
    // O plano anterior, já cancelado, dá lugar a este.
    if (first) await manager.update(CreditSubscription, { userId: item.userId, id: Not(item.id), status: "cancelled" }, { status: "ended" });
    await bringPlanUpToDate(manager, item.userId, first ? item.id : undefined);
    Object.assign(item, await manager.findOneByOrFail(CreditSubscription, { id: item.id }));
  } else if (charge.status === "refunded" && known?.status === "approved") {
    const newest = await manager.findOne(CreditSubscriptionCharge, { where: { subscriptionId: item.id, status: "approved" }, order: { createdAt: "DESC" } });
    if (newest?.id === known.id) {
      // Quem já gastou fica devendo, como na compra de pacote.
      const amount = item.credits * item.given;
      const { plan } = await walletOf(item.userId, manager);
      await manager.insert(CreditEntry, { userId: item.userId, amount: -amount, planAmount: -Math.min(plan, amount), kind: "refund", note: `Plano ${planOf(item.plan)?.name ?? item.plan} devolvido` });
      Object.assign(item, { periodEnd: new Date(), given: CYCLE_MONTHS[item.cycle], status: "cancelled" });
      await manager.save(item);
      await bringPlanUpToDate(manager, item.userId);
      Object.assign(item, await manager.findOneByOrFail(CreditSubscription, { id: item.id }));
    }
  } else if (charge.status === "rejected") {
    item.problem = (charge.detail ?? "rejected").slice(0, 80);
  }
  await manager.save(known ? Object.assign(known, { status: charge.status }) : manager.create(CreditSubscriptionCharge, { subscriptionId: item.id, mpId: charge.id, amount: charge.amount, status: charge.status }));
}

/** Pergunta ao Mercado Pago como está a assinatura e leva a resposta para a conta. */
export async function refreshSubscription(found: CreditSubscription): Promise<void> {
  const mpId = found.mpId ?? (await findSubscription(found.id));
  if (!mpId) {
    if (found.status === "pending" && Date.now() - found.createdAt.getTime() > LOST_MS) await subscriptions().update({ id: found.id, status: "pending" }, { status: "ended" });
    return;
  }
  const { over, charges } = await readSubscription(mpId);
  const refunded = await withAccount(found.userId, async (manager) => {
    const item = await manager.findOneBy(CreditSubscription, { id: found.id });
    if (!item) return false;
    item.mpId = mpId;
    const was = item.status;
    for (const charge of charges) await settleCharge(manager, item, charge);
    const returned = was === "active" && item.status !== "active";
    if (over && (item.status === "pending" || item.status === "active")) item.status = item.periodEnd ? "cancelled" : "ended";
    await manager.save(item);
    return returned && !over;
  });
  // Dinheiro devolvido e assinatura de pé cobraria de novo no ciclo seguinte.
  if (refunded) await closeSubscription(mpId);
}

/** Aviso do Mercado Pago sobre uma assinatura ou uma cobrança dela. */
export async function handleSubscriptionNotification(type: string, id: string): Promise<void> {
  try {
    const mpId = type === "subscription_preapproval" ? id : await subscriptionOfCharge(id);
    const found = mpId && (await subscriptions().findOneBy({ mpId }));
    if (found) await refreshSubscription(found);
  } catch (error) {
    console.error(`Aviso de assinatura (${type} ${id}): ${(error as Error).message}`);
  }
}

/** Pagamento avulso que o Mercado Pago avisou e pode ser de uma assinatura: é assim que chega a devolução. */
export async function refreshFromPayment(payment: { external_reference?: string }): Promise<void> {
  const id = payment.external_reference ?? "";
  const found = UUID.test(id) ? await subscriptions().findOneBy({ id }) : null;
  if (!found) return;
  try {
    await refreshSubscription(found);
  } catch (error) {
    console.error(`Assinatura ${id}: não consegui consultar o Mercado Pago: ${(error as Error).message}`);
  }
}

/** A assinatura que a tela mostra: a que está valendo ou, senão, a que ainda tem tempo pago. */
export async function currentSubscription(userId: string): Promise<CreditSubscription | null> {
  const open = await subscriptions().find({ where: { userId, status: Not("ended") }, order: { createdAt: "DESC" } });
  return open.find((item) => item.status !== "cancelled") ?? open[0] ?? null;
}

const isLate = (item: CreditSubscription) => item.status === "active" && item.periodEnd!.getTime() <= Date.now();

export function toSubscriptionDTO(item: CreditSubscription, left: number): SubscriptionDTO {
  return {
    id: item.id,
    plan: item.plan,
    cycle: item.cycle,
    credits: item.credits,
    amount: Number(item.amount),
    status: item.status as SubscriptionDTO["status"],
    until: item.periodEnd?.toISOString() ?? null,
    nextCreditsAt: item.periodStart && item.given < CYCLE_MONTHS[item.cycle] ? addMonths(item.periodStart, item.given).toISOString() : null,
    nextPlan: item.nextPlan,
    left,
    late: isLate(item),
    problem: item.problem ? (PROBLEMS[item.problem] ?? "O banco não aprovou a cobrança.") : null,
  };
}

/** Os créditos da conta, já com o plano em dia. */
export async function readAccount(userId: string): Promise<{ balance: number; subscription: SubscriptionDTO | null }> {
  if (await subscriptions().existsBy({ userId, status: Not("ended") })) await withAccount(userId, (manager) => bringPlanUpToDate(manager, userId));
  const [{ balance, plan }, current] = await Promise.all([walletOf(userId), currentSubscription(userId)]);
  return { balance, subscription: current && toSubscriptionDTO(current, Math.max(0, plan)) };
}

/** O aviso do Mercado Pago pode se perder: confere a assinatura que espera cobrança. */
export async function refreshWaitingSubscription(userId: string): Promise<void> {
  const current = await currentSubscription(userId);
  if (current && (current.status === "pending" || isLate(current))) await refreshSubscription(current);
}

async function answer(userId: string): Promise<SubscriptionDTO | null> {
  return (await readAccount(userId)).subscription;
}

/** A assinatura da conta, conferida na hora se ainda espera a primeira cobrança. */
export async function lookSubscription(userId: string): Promise<SubscriptionDTO | null> {
  await refreshWaitingSubscription(userId).catch((error: Error) => console.error(`Assinatura em aberto: ${error.message}`));
  return answer(userId);
}

export async function subscribe(userId: string, isAdmin: boolean, { plan: key, cycle, card }: SubscriptionInput): Promise<SubscriptionDTO | null> {
  if (!isAdmin && !(await getSettingsEntity()).creditsEnabled) throw new HttpError(409, "Baixar está liberado agora: não precisa de plano.");
  const plan = planOf(key)!;
  const user = await AppDataSource.getRepository(User).findOneBy({ id: userId });
  if (!user) throw new HttpError(404, "Conta não encontrada.");

  const item = await withAccount(userId, async (manager) => {
    await bringPlanUpToDate(manager, userId);
    const open = await manager.find(CreditSubscription, { where: { userId, status: Not("ended") } });
    if (open.some(({ status }) => status !== "cancelled")) throw new HttpError(409, "Você já tem um plano. Para mudar, troque ou cancele o atual.");
    const paid = open.find(({ cycle, given }) => given < CYCLE_MONTHS[cycle]);
    if (paid) throw new HttpError(409, `Seu plano ${planOf(paid.plan)?.name ?? ""} está pago até ${day(paid.periodEnd!)} e ainda vai entregar créditos. Depois disso dá para assinar outro.`);
    return manager.save(manager.create(CreditSubscription, { userId, plan: plan.key, cycle, credits: plan.credits, amount: plan.price[cycle] }));
  });

  try {
    item.mpId = await openSubscription({ reference: item.id, email: user.email, card, price: plan.price[cycle], months: CYCLE_MONTHS[cycle], reason: `Plano ${plan.name} ${cycle === "month" ? "mensal" : "anual"}, Vórtex 3D` });
  } catch (error) {
    // Só o motivo: o erro inteiro traz o e-mail de quem assinou.
    const { message, status } = error as { message?: string; status?: number };
    console.error(`Assinatura ${item.id}: o Mercado Pago recusou o pedido (${status ?? "sem resposta"}): ${message}`);
    if (!status) throw new HttpError(504, "O Mercado Pago demorou a responder. Se a assinatura passou, ela aparece aqui em alguns minutos; confira antes de tentar de novo.");
    await subscriptions().update(item.id, { status: "ended" });
    throw new HttpError(status < 500 ? 422 : 502, status < 500 ? "O cartão não foi aceito para assinatura e nada foi cobrado. Confira os dados ou use outro cartão de crédito." : "O Mercado Pago não respondeu direito e nada foi cobrado. Tente de novo em instantes.");
  }
  await subscriptions().update(item.id, { mpId: item.mpId });
  return lookSubscription(userId);
}

async function findLive(userId: string): Promise<CreditSubscription> {
  const found = await subscriptions().findOneBy({ userId, status: In(["pending", "active"]) });
  if (!found) throw new HttpError(404, "Você não tem plano ativo.");
  return found;
}

/** Troca de plano no mesmo ciclo. Vale a partir da próxima cobrança; pedir o plano atual desfaz a troca. */
export async function changePlan(userId: string, key: string): Promise<SubscriptionDTO | null> {
  const item = await findLive(userId);
  if (item.status !== "active" || !item.mpId) throw new HttpError(409, "Espere a primeira cobrança do plano para trocar.");
  const back = key === item.plan;
  try {
    await repriceSubscription(item.mpId, back ? Number(item.amount) : planOf(key)!.price[item.cycle]);
  } catch (error) {
    console.error(`Assinatura ${item.id}: não consegui trocar o plano: ${(error as Error).message}`);
    throw new HttpError(502, "O Mercado Pago não aceitou a troca agora, e seu plano continua o mesmo. Tente de novo em instantes.");
  }
  await subscriptions().update(item.id, { nextPlan: back ? null : key });
  return answer(userId);
}

/** Para de renovar. O que já foi pago continua valendo até o fim do período. */
export async function cancelSubscription(userId: string): Promise<SubscriptionDTO | null> {
  const item = await findLive(userId);
  if (!item.mpId) {
    await refreshSubscription(item).catch(() => undefined);
    item.mpId = (await subscriptions().findOneByOrFail({ id: item.id })).mpId;
  }
  if (!item.mpId) throw new HttpError(409, "A assinatura ainda está sendo criada no Mercado Pago. Espere alguns minutos e tente de novo.");
  try {
    await closeSubscription(item.mpId);
  } catch (error) {
    console.error(`Assinatura ${item.id}: não consegui cancelar: ${(error as Error).message}`);
    throw new HttpError(502, "O Mercado Pago não respondeu e o plano continua ativo. Tente cancelar de novo em instantes.");
  }
  await withAccount(userId, async (manager) => {
    const current = await manager.findOneByOrFail(CreditSubscription, { id: item.id });
    if (current.status === "pending" || current.status === "active") await manager.update(CreditSubscription, item.id, { status: current.periodEnd ? "cancelled" : "ended", nextPlan: null });
    await bringPlanUpToDate(manager, userId);
  });
  return answer(userId);
}
