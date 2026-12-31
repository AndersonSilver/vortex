import { CREDIT_PACKS, type CreditPurchaseDTO, type CreditPurchaseInput } from "@vortex/shared";
import { IsNull, MoreThan, Not } from "typeorm";
import { AppDataSource } from "../../config/data-source";
import { CreditEntry, CreditPurchase, User } from "../../entities";
import { HttpError } from "../../utils/async-handler";
import { mpPaymentApi } from "../payments/mercadopago.client";
import { mapMpStatus } from "../payments/mp-status";
import { getSettingsEntity } from "../settings/settings.service";

const purchases = () => AppDataSource.getRepository(CreditPurchase);
export const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
/** Quanto tempo o Pix fica valendo. */
const PIX_MINUTES = 30;
/** Pix com menos que isto pela frente não é reaproveitado: a pessoa não teria tempo de pagar. */
const REUSE_MS = 5 * 60_000;
/** Compra aberta há mais que isto já teve o aviso do Mercado Pago ou não vai ter. */
const WATCH_MS = 3 * 24 * 3_600_000;

/** O que o Mercado Pago responde sobre um pagamento; só o que se usa aqui. */
interface MpPayment {
  id?: number | string;
  status?: string;
  status_detail?: string;
  external_reference?: string;
  transaction_amount?: number;
  point_of_interaction?: { transaction_data?: { qr_code?: string } };
}

export const PROBLEMS: Record<string, string> = {
  cc_rejected_insufficient_amount: "O cartão não tem limite para esta compra.",
  cc_rejected_bad_filled_security_code: "O código de segurança não confere.",
  cc_rejected_bad_filled_date: "A validade do cartão não confere.",
  cc_rejected_bad_filled_card_number: "O número do cartão não confere.",
  cc_rejected_bad_filled_other: "Algum dado do cartão não confere.",
  cc_rejected_call_for_authorize: "O banco pede que você autorize esta compra. Fale com ele e tente de novo.",
  cc_rejected_card_disabled: "O cartão está desativado. Fale com o banco para ativar.",
  cc_rejected_duplicated_payment: "Você já fez um pagamento igual há pouco. Confira antes de tentar de novo.",
  cc_rejected_max_attempts: "Foram muitas tentativas com este cartão. Use outro ou pague com Pix.",
};

export const toPurchaseDTO = (item: CreditPurchase): CreditPurchaseDTO => ({
  id: item.id,
  pack: item.pack,
  credits: item.credits,
  amount: Number(item.amount),
  method: item.method,
  status: item.status,
  pixCode: item.status === "pending" ? item.pixCode : null,
  expiresAt: item.expiresAt?.toISOString() ?? null,
  problem: item.status === "rejected" ? (PROBLEMS[item.statusDetail ?? ""] ?? "O banco não aprovou esta compra. Tente outro cartão ou pague com Pix.") : null,
});

/**
 * Leva para a compra a situação do pagamento. Aprovado, os créditos entram; devolvido depois, saem.
 * Pode ser chamada quantas vezes for: a linha da compra fica presa enquanto isso e cada entrada só
 * acontece uma vez. Devolve nulo se o pagamento não é de nenhuma compra de créditos.
 */
export async function settlePurchase(payment: MpPayment): Promise<CreditPurchase | null> {
  const id = payment.external_reference ?? "";
  if (!UUID.test(id)) return null;
  return AppDataSource.transaction(async (manager) => {
    const purchase = await manager.findOne(CreditPurchase, { where: { id }, lock: { mode: "pessimistic_write" } });
    if (!purchase) return null;
    const status = mapMpStatus(payment.status);
    if (status === "approved" && Number(payment.transaction_amount) !== Number(purchase.amount)) {
      console.error(`Compra de créditos ${id}: pago ${payment.transaction_amount}, esperado ${purchase.amount}. Créditos não liberados.`);
      return purchase;
    }
    const entered = await manager.existsBy(CreditEntry, { purchaseId: id, kind: "purchase" });
    // Aviso atrasado de "pendente" não desfaz o que já foi pago.
    if (!entered || status === "approved" || status === "refunded") purchase.status = status;
    purchase.statusDetail = payment.status_detail?.slice(0, 80) ?? null;
    if (payment.id) purchase.mpPaymentId = String(payment.id);
    purchase.pixCode = payment.point_of_interaction?.transaction_data?.qr_code ?? purchase.pixCode;
    await manager.save(purchase);

    const enter = (kind: "purchase" | "refund", amount: number, note: string) =>
      manager.createQueryBuilder().insert().into(CreditEntry).values({ userId: purchase.userId, amount, kind, note, purchaseId: id }).orIgnore().execute();
    const label = `Pacote de ${purchase.credits} créditos`;
    if (status === "approved" && !entered) await enter("purchase", purchase.credits, `${label}, ${purchase.method === "pix" ? "Pix" : "cartão"}`);
    // Quem já gastou fica devendo: o saldo negativo impede baixar até compensar.
    if (status === "refunded" && entered) await enter("refund", -purchase.credits, `${label} devolvido`);
    return purchase;
  });
}

/** Abre a compra e pede a cobrança ao Mercado Pago. */
export async function buyCredits(userId: string, isAdmin: boolean, { pack: key, card }: CreditPurchaseInput): Promise<CreditPurchase> {
  // Com a cobrança desligada baixar é livre, e crédito vendido não serviria para nada. O admin pode, para testar.
  if (!isAdmin && !(await getSettingsEntity()).creditsEnabled) throw new HttpError(409, "Baixar está liberado agora: não precisa de créditos.");
  const pack = CREDIT_PACKS.find((item) => item.key === key)!;
  const user = await AppDataSource.getRepository(User).findOneBy({ id: userId });
  if (!user) throw new HttpError(404, "Conta não encontrada.");

  if (!card) {
    const open = await purchases().findOne({
      where: { userId, pack: pack.key, amount: pack.price, method: "pix", status: "pending", pixCode: Not(IsNull()), expiresAt: MoreThan(new Date(Date.now() + REUSE_MS)) },
      order: { createdAt: "DESC" },
    });
    if (open) return open;
  }

  const expiresAt = card ? null : new Date(Date.now() + PIX_MINUTES * 60_000);
  const purchase = await purchases().save(
    purchases().create({ userId, pack: pack.key, credits: pack.credits, amount: pack.price, method: card ? "card" : "pix", expiresAt }),
  );
  const common = { transaction_amount: pack.price, description: `Pacote de ${pack.credits} créditos, Vórtex 3D`, external_reference: purchase.id };
  const [firstName, ...rest] = user.name.trim().split(/\s+/);
  const body = card
    ? {
        ...common,
        token: card.token,
        installments: 1,
        payment_method_id: card.paymentMethodId,
        ...(card.issuerId && { issuer_id: Number(card.issuerId) }),
        payer: { email: user.email, identification: card.document },
      }
    : {
        ...common,
        payment_method_id: "pix",
        // O Mercado Pago não aceita a hora terminada em "Z".
        date_of_expiration: expiresAt!.toISOString().replace("Z", "+00:00"),
        payer: { email: user.email, first_name: firstName, last_name: rest.join(" ") || firstName },
      };
  let payment: MpPayment;
  try {
    // A chave faz o Mercado Pago devolver a mesma cobrança se o pedido chegar repetido.
    payment = (await mpPaymentApi.create({ body: body as never, requestOptions: { idempotencyKey: purchase.id } })) as MpPayment;
  } catch (error) {
    // Só o motivo: o erro inteiro traz o e-mail de quem comprou.
    const { message, status } = error as { message?: string; status?: number };
    console.error(`Compra de créditos ${purchase.id}: o Mercado Pago recusou o pedido (${status ?? "sem resposta"}): ${message}`);
    // Sem resposta a cobrança pode ter nascido; aí a compra fica aberta à espera do aviso.
    if (!status) throw new HttpError(504, "O Mercado Pago demorou a responder. Se o pagamento passou, os créditos entram sozinhos em alguns minutos; confira antes de tentar de novo.");
    await purchases().update(purchase.id, { status: "cancelled" });
    throw new HttpError(502, "O Mercado Pago não aceitou o pedido e nada foi cobrado. Tente de novo em instantes.");
  }
  return (await settlePurchase({ ...payment, external_reference: purchase.id }))!;
}

/** Pergunta ao Mercado Pago como está uma compra ainda aberta. Se ele não responder, vale o que já se sabia. */
async function refresh(purchase: CreditPurchase): Promise<CreditPurchase> {
  if (purchase.status !== "pending") return purchase;
  try {
    // Sem número, a resposta da cobrança se perdeu: procura pela nossa referência.
    const payment = purchase.mpPaymentId
      ? await mpPaymentApi.get({ id: purchase.mpPaymentId })
      : (await mpPaymentApi.search({ options: { external_reference: purchase.id } })).results?.[0];
    return (payment && (await settlePurchase(payment as MpPayment))) || purchase;
  } catch (error) {
    console.error(`Compra de créditos ${purchase.id}: não consegui consultar o Mercado Pago: ${(error as Error).message}`);
    return purchase;
  }
}

export async function findPurchase(userId: string, id: string): Promise<CreditPurchase> {
  const found = UUID.test(id) ? await purchases().findOneBy({ id, userId }) : null;
  if (!found) throw new HttpError(404, "Compra não encontrada.");
  return refresh(found);
}

/** Quem pagou e fechou a tela recebe os créditos mesmo se o aviso do Mercado Pago se perder. */
export async function refreshOpenPurchases(userId: string): Promise<void> {
  const open = await purchases().find({
    where: { userId, status: "pending", createdAt: MoreThan(new Date(Date.now() - WATCH_MS)) },
    order: { createdAt: "DESC" },
    take: 3,
  });
  for (const purchase of open) await refresh(purchase);
}
