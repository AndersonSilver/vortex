import type { CardInput, PaymentStatus } from "@vortex/shared";
import { env } from "../../config/env";
import { mpInvoiceApi, mpPaymentApi, mpSubscriptionApi } from "./mercadopago.client";
import { mapMpStatus } from "./mp-status";

/** Uma cobrança de assinatura, só com o que interessa aqui. */
export interface PlanCharge {
  id: string;
  status: PaymentStatus;
  detail: string | null;
  amount: number;
  at: string;
}
interface NewSubscription {
  reference: string;
  email: string;
  card: CardInput;
  price: number;
  months: number;
  reason: string;
}

/**
 * O Mercado Pago não aceita assinatura com credencial de teste. No computador de quem desenvolve,
 * e só nele, a assinatura vira um pagamento de teste avulso: dá para ver a tela inteira, menos a
 * renovação. Fora do localhost isto nunca liga, porque daria crédito sem cobrar.
 */
const REHEARSAL = env.nodeEnv === "development" && env.webOrigin.startsWith("http://localhost") && env.mercadoPago.accessToken.startsWith("TEST-");
const rehearsalOf = (id: string) => (REHEARSAL && id.startsWith("ensaio-") ? id.slice("ensaio-".length) : null);

export async function openSubscription({ reference, email, card, price, months, reason }: NewSubscription): Promise<string> {
  if (REHEARSAL) {
    const payment = await mpPaymentApi.create({
      body: { transaction_amount: price, description: reason, external_reference: reference, token: card.token, installments: 1, payment_method_id: card.paymentMethodId, payer: { email, identification: card.document } } as never,
      requestOptions: { idempotencyKey: reference },
    });
    return `ensaio-${payment.id}`;
  }
  const made = await mpSubscriptionApi.create({
    body: {
      reason,
      external_reference: reference,
      payer_email: email,
      card_token_id: card.token,
      auto_recurring: { frequency: months, frequency_type: "months", transaction_amount: price, currency_id: "BRL" },
      back_url: `${env.webOrigin}/creditos`,
      status: "authorized",
    },
    requestOptions: { idempotencyKey: reference },
  });
  return made.id!;
}

/** Acha a assinatura cuja resposta se perdeu. */
export async function findSubscription(reference: string): Promise<string | null> {
  if (REHEARSAL) {
    const { results } = await mpPaymentApi.search({ options: { external_reference: reference } });
    return results?.[0]?.id ? `ensaio-${results[0].id}` : null;
  }
  const { results } = await mpSubscriptionApi.search({ options: { external_reference: reference } as never });
  return results?.find((item) => String(item.external_reference) === reference)?.id ?? null;
}

/** A assinatura ainda vai cobrar? E o que ela já cobrou, da cobrança mais antiga para a mais nova. */
export async function readSubscription(id: string): Promise<{ over: boolean; charges: PlanCharge[] }> {
  const rehearsal = rehearsalOf(id);
  if (rehearsal) {
    const payment = await mpPaymentApi.get({ id: rehearsal });
    return { over: false, charges: [{ id: String(payment.id), status: mapMpStatus(payment.status), detail: payment.status_detail ?? null, amount: Number(payment.transaction_amount), at: payment.date_created ?? "" }] };
  }
  const [subscription, invoices] = await Promise.all([mpSubscriptionApi.get({ id }), mpInvoiceApi.search({ options: { preapproval_id: id } })]);
  const charges = (invoices.results ?? [])
    // Sem pagamento é cobrança só agendada. "processed" não quer dizer aprovada: quem diz é o pagamento.
    .filter((item) => item.payment?.id && String(item.preapproval_id) === id)
    .map((item) => ({ id: String(item.id), status: mapMpStatus(item.payment!.status), detail: item.payment!.status_detail ?? null, amount: Number(item.transaction_amount), at: item.debit_date ?? item.date_created ?? "" }))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  return { over: subscription.status === "cancelled", charges };
}

/** De qual assinatura é uma cobrança. */
export async function subscriptionOfCharge(chargeId: string): Promise<string | null> {
  return (await mpInvoiceApi.get({ id: chargeId })).preapproval_id ?? null;
}

/** Muda o valor das próximas cobranças. */
export async function repriceSubscription(id: string, price: number): Promise<void> {
  if (rehearsalOf(id)) return;
  await mpSubscriptionApi.update({ id, body: { auto_recurring: { transaction_amount: price, currency_id: "BRL" } } as never });
}

export async function closeSubscription(id: string): Promise<void> {
  if (rehearsalOf(id)) return;
  try {
    await mpSubscriptionApi.update({ id, body: { status: "cancelled" } });
  } catch (error) {
    // Já cancelada responde com erro; aí não há o que fazer.
    if ((await mpSubscriptionApi.get({ id })).status !== "cancelled") throw error;
  }
}
