import { CYCLE_MONTHS, planOf } from "@vortex/shared";
import { Not, type EntityManager } from "typeorm";
import { CreditEntry, CreditSubscription } from "../../entities";

/** Quanto se espera por uma renovação atrasada antes de o crédito do plano vencer: o banco pode recusar e aprovar dias depois. */
const GRACE_DAYS = 10;

/** Soma meses sem pular de mês: 31 de janeiro mais um é 28 de fevereiro. */
export function addMonths(date: Date, months: number): Date {
  const next = new Date(date);
  next.setUTCDate(1);
  next.setUTCMonth(next.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return next;
}

/** Até quando se espera a renovação de uma assinatura ativa. */
export function graceEnd(subscription: CreditSubscription): number {
  return subscription.periodEnd!.getTime() + (subscription.status === "active" ? GRACE_DAYS * 24 * 3_600_000 : 0);
}

async function planLeft(manager: EntityManager, userId: string): Promise<number> {
  return Number((await manager.sum(CreditEntry, "planAmount", { userId })) ?? 0);
}

async function expire(manager: EntityManager, userId: string, amount: number, note: string): Promise<void> {
  if (amount > 0) await manager.insert(CreditEntry, { userId, amount: -amount, planAmount: -amount, kind: "expired", note });
}

/**
 * Põe em dia os créditos de plano da conta: entrega os meses já pagos que chegaram e vence o que
 * passou do prazo. Não há tarefa agendada: roda sempre que alguém vai olhar ou gastar o saldo.
 * Chamar com a linha da conta presa (`lockUser`). `fresh`: assinatura que acabou de começar, em que
 * tudo o que sobrou do plano anterior passa.
 */
export async function bringPlanUpToDate(manager: EntityManager, userId: string, fresh?: string): Promise<void> {
  const open = await manager.find(CreditSubscription, { where: { userId, status: Not("ended") }, order: { createdAt: "ASC" } });
  const now = Date.now();
  for (const item of open) {
    if (!item.periodStart || !item.periodEnd) continue;
    const months = CYCLE_MONTHS[item.cycle];
    const name = planOf(item.plan)?.name ?? item.plan;
    while (item.given < months && addMonths(item.periodStart, item.given).getTime() <= now) {
      if (item.id !== fresh) await expire(manager, userId, (await planLeft(manager, userId)) - item.credits, `Sobra acima de ${item.credits} no plano ${name}`);
      item.given += 1;
      await manager.insert(CreditEntry, {
        userId,
        amount: item.credits,
        planAmount: item.credits,
        kind: "plan",
        note: months === 1 ? `Plano ${name}` : `Plano ${name}, mês ${item.given} de ${months}`,
      });
    }
    if (now >= graceEnd(item)) {
      await expire(manager, userId, await planLeft(manager, userId), `Fim do plano ${name}`);
      if (item.status === "cancelled") item.status = "ended";
    }
    await manager.save(item);
  }
}
