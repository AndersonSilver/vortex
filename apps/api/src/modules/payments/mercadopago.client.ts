import { Invoice, MercadoPagoConfig, Payment as MpPayment, PreApproval } from "mercadopago";
import { env } from "../../config/env";

export const mpClient = new MercadoPagoConfig({
  accessToken: env.mercadoPago.accessToken,
  options: { timeout: 8000 },
});

export const mpPaymentApi = new MpPayment(mpClient);
/** Assinaturas e as cobranças delas. */
export const mpSubscriptionApi = new PreApproval(mpClient);
export const mpInvoiceApi = new Invoice(mpClient);
