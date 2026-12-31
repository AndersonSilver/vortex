import type { PaymentStatus } from "@vortex/shared";

/** A situação do pagamento, com os nomes do Mercado Pago traduzidos para os nossos. */
export function mapMpStatus(mpStatus: string | undefined): PaymentStatus {
  switch (mpStatus) {
    case "approved":
      return "approved";
    case "rejected":
      return "rejected";
    case "cancelled":
      return "cancelled";
    case "refunded":
    case "charged_back":
      return "refunded";
    default:
      return "pending";
  }
}
