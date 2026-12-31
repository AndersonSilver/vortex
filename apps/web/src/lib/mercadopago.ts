import { initMercadoPago } from "@mercadopago/sdk-react";

const publicKey = import.meta.env.VITE_MERCADOPAGO_PUBLIC_KEY;
let initialized = false;

/** Sem a chave pública o formulário de cartão não abre. */
export const takesCard = !!publicKey;

export function ensureMercadoPagoInitialized(): void {
  if (initialized) return;
  if (!publicKey) return;
  initMercadoPago(publicKey, { locale: "pt-BR" });
  initialized = true;
}
