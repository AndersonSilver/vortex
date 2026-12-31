import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CardPayment } from "@mercadopago/sdk-react";
import type { CardInput } from "@vortex/shared";
import { useToast } from "../../components/Toast";
import { extractErrorMessage } from "../../lib/api-client";
import { ensureMercadoPagoInitialized } from "../../lib/mercadopago";
import { useAuthStore } from "../../state/auth-store";

/** O formulário de cartão é do Mercado Pago; aqui entram só as cores da casa. */
const VISUAL = {
  hideFormTitle: true,
  style: {
    theme: "dark",
    customVariables: { baseColor: "#7548f5", baseColorFirstVariant: "#8b63ff", baseColorSecondVariant: "#5f35d8", buttonTextColor: "#ffffff", formBackgroundColor: "#16131e", inputBackgroundColor: "#1b1823", formPadding: "0px", borderRadiusMedium: "8px", borderRadiusLarge: "8px" },
  },
};
const ONCE = { paymentMethods: { maxInstallments: 1 }, visual: VISUAL };
/** Débito não aceita cobrança que se repete. */
const RECURRING = { paymentMethods: { maxInstallments: 1, types: { excluded: ["debit_card"] } }, visual: { ...VISUAL, texts: { formSubmit: "Assinar" } } };

interface MpForm {
  token: string;
  payment_method_id: string;
  issuer_id?: string;
  payer: { identification?: { type?: string; number?: string } };
}

/** `memo`: a tela em volta se redesenha a cada consulta do pagamento, e o formulário não pode recomeçar junto. */
const Brick = memo(CardPayment);

export function CardForm({ amount, recurring, onPay }: { amount: number; recurring?: boolean; onPay: (card: CardInput) => Promise<unknown> }) {
  const { showToast } = useToast();
  const email = useAuthStore((state) => state.user?.email);
  /** Muda a cada recusa: o cartão já usado não vale para outra tentativa, então o formulário recomeça. */
  const [attempt, setAttempt] = useState(0);
  useEffect(ensureMercadoPagoInitialized, []);
  // O Mercado Pago recria o formulário quando estes mudam; por isso ficam guardados.
  const initialization = useMemo(() => ({ amount, ...(email && { payer: { email } }) }), [amount, email]);
  const latest = useRef({ onPay, showToast });
  latest.current = { onPay, showToast };
  const submit = useCallback(async (form: MpForm) => {
    const { type, number } = form.payer.identification ?? {};
    try {
      await latest.current.onPay({
        token: form.token,
        paymentMethodId: form.payment_method_id,
        ...(form.issuer_id && { issuerId: String(form.issuer_id) }),
        document: { type: type === "CNPJ" ? "CNPJ" : "CPF", number: (number ?? "").replace(/\D/g, "") },
      });
    } catch (error) {
      latest.current.showToast(extractErrorMessage(error, "Não consegui concluir o pagamento."), "error");
      setAttempt((current) => current + 1);
    }
  }, []);
  const failed = useCallback((error: unknown) => console.error("Formulário de cartão do Mercado Pago:", error), []);
  return <Brick key={`${amount}-${attempt}`} initialization={initialization} customization={(recurring ? RECURRING : ONCE) as never} onSubmit={submit as never} onError={failed} />;
}
