/** Quanto vale, em dinheiro, o crédito que o botão de baixar pede. Quem tem plano ou saldo já sabe. */
import { Link } from "react-router-dom";
import { CREDIT_PACKS, downloadCost, STUDIO_PLANS, type PreviewTemplate } from "@vortex/shared";
import { brl } from "../lib/format";
import { usePrice, useStudioAccount } from "./account";

const [SMALLEST] = CREDIT_PACKS;
const CHEAPEST = Math.min(...STUDIO_PLANS.map(({ price, credits }) => price.month / credits));

export function PriceNote({ slug, names, template }: { slug: string; names?: string; template?: PreviewTemplate }) {
  const priced = usePrice(slug, { names, template }) !== "";
  const { data: account } = useStudioAccount();
  if (!priced || account?.subscription || (account?.balance ?? 0) > 0) return null;
  const cost = downloadCost(slug, names);
  return (
    <p className="st-price-note">
      Sai por {brl((cost * SMALLEST.price) / SMALLEST.credits)} no pacote de {SMALLEST.credits}, ou a partir de {brl(cost * CHEAPEST)} num plano. <Link to="/planos">Ver planos</Link>
    </p>
  );
}
