/** Quanto vale, em dinheiro, o crédito que o botão de baixar pede. Quem tem plano ou saldo já sabe. */
import { Link } from "react-router-dom";
import { CREDIT_PACKS, downloadCost, STUDIO_PLANS, type PreviewTemplate } from "@vortex/shared";
import { brl } from "../lib/format";
import { useAuthStore } from "../state/auth-store";
import { useFirst, useGate, usePrice, useStudioAccount } from "./account";

const [SMALLEST] = CREDIT_PACKS;
const CHEAPEST = Math.min(...STUDIO_PLANS.map(({ price, credits }) => price.month / credits));
/** A mensalidade mais barata. */
export const PLANS_FROM = Math.min(...STUDIO_PLANS.map(({ price }) => price.month));

export function PriceNote({ slug, names, template }: { slug: string; names?: string; template?: PreviewTemplate }) {
  const priced = usePrice(slug, { names, template }) !== "";
  const first = useFirst(slug, { names, template });
  const gate = useGate(slug);
  const signedIn = useAuthStore((state) => state.user !== null);
  const { data: account } = useStudioAccount();
  const plans = <Link to="/planos">Ver planos</Link>;
  if (gate)
    return (
      <p className="st-price-note">
        {gate.kind === "soon" ? "Esta coleção ainda não abriu. Já dá para montar a sua e ver como fica." : <>Coleção do mês, só para quem assina. Os planos começam em {brl(PLANS_FROM)} por mês.</>}
      </p>
    );
  const cost = downloadCost(slug, names);
  if (first)
    return (
      <p className="st-price-note">
        {signedIn ? "Este sai de graça: é o primeiro arquivo da sua conta." : "O primeiro arquivo é grátis: crie a conta e baixe, sem cartão."} Depois, a partir de {brl(cost * CHEAPEST)} num plano. {plans}
      </p>
    );
  if (!priced || account?.subscription || (account?.balance ?? 0) > 0) return null;
  return (
    <p className="st-price-note">
      Sai por {brl((cost * SMALLEST.price) / SMALLEST.credits)} no pacote de {SMALLEST.credits}, ou a partir de {brl(cost * CHEAPEST)} num plano. {plans}
    </p>
  );
}
