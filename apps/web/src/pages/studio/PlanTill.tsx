import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { planOf, type PlanCycle, type StudioPlan, type SubscriptionDTO } from "@vortex/shared";
import { useToast } from "../../components/Toast";
import { extractErrorMessage } from "../../lib/api-client";
import { brl } from "../../lib/format";
import { takesCard } from "../../lib/mercadopago";
import { plainCredits, useCancelPlan, useChangePlan, useStudioAccount, useSubscribe } from "../../studio/account";
import { CardForm } from "./CardForm";

const PER: Record<PlanCycle, string> = { month: "por mês", year: "por ano" };
const CYCLE: Record<PlanCycle, string> = { month: "mensal", year: "anual" };
const day = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
const nameOf = (key: string) => planOf(key)?.name ?? key;

/** O plano de quem já assina: o que vem pela frente, e cancelar. */
function MyPlan({ plan, back, onCancel, busy }: { plan: SubscriptionDTO; back?: string; onCancel: () => void; busy: boolean }) {
  const [asking, setAsking] = useState(false);
  const active = plan.status === "active";
  const next = plan.nextPlan ? planOf(plan.nextPlan) : undefined;
  return (
    <div className="cr-mine">
      <header>
        <h2>{nameOf(plan.plan)}</h2>
        <strong>{active ? "Seu plano" : "Cancelado"}</strong>
      </header>
      {plan.late && <p role="alert">{plan.problem ?? "A renovação ainda não passou."} O Mercado Pago vai tentar de novo; se não passar, os créditos do plano vencem.</p>}
      <dl>
        <div>
          <dt>Créditos do plano</dt>
          <dd>{plan.left}</dd>
        </div>
        {plan.nextCreditsAt && (
          <div>
            <dt>Entram mais {plan.credits} em</dt>
            <dd>{day(plan.nextCreditsAt)}</dd>
          </div>
        )}
        <div>
          <dt>{active ? (plan.late ? "Venceu em" : "Renova em") : "Vale até"}</dt>
          <dd>{day(plan.until!)}</dd>
        </div>
        {active && (
          <div>
            <dt>{next ? `Próxima cobrança, já no ${next.name}` : "Próxima cobrança"}</dt>
            <dd>{brl(next?.price[plan.cycle] ?? plan.amount)}</dd>
          </div>
        )}
      </dl>
      {asking ? (
        <div className="cr-ask" role="group" aria-label="Cancelar o plano">
          <p>
            O plano para de renovar e nada mais é cobrado. {plan.nextCreditsAt ? "Os créditos dos meses já pagos continuam entrando e valem" : "Os créditos do plano valem"} até {day(plan.until!)}.
          </p>
          <button type="button" className="key-line" disabled={busy} onClick={onCancel}>
            {busy ? "Cancelando…" : "Cancelar o plano"}
          </button>
          <button type="button" className="key" autoFocus onClick={() => setAsking(false)}>
            Continuar com ele
          </button>
        </div>
      ) : (
        <>
          <Link to={back ?? "/personalizados"} className="key">
            {back ? "Voltar ao meu desenho" : "Escolher um modelo"}
          </Link>
          {active && (
            <button type="button" className="cr-quit" onClick={() => setAsking(true)}>
              Cancelar plano
            </button>
          )}
        </>
      )}
    </div>
  );
}

/** O caixa dos planos: assinar, acompanhar, trocar e cancelar. */
export function PlanTill({ plan, cycle, onShowMine }: { plan: StudioPlan; cycle: PlanCycle; onShowMine: () => void }) {
  const { showToast } = useToast();
  const back = (useLocation().state as { from?: string } | null)?.from;
  const { data: account } = useStudioAccount();
  const subscribe = useSubscribe();
  const change = useChangePlan();
  const cancel = useCancelPlan();
  const mine = account?.subscription;
  if (!account) return <p className="cr-loading">Abrindo a sua conta…</p>;

  const complain = (fallback: string) => ({ onError: (error: unknown) => showToast(extractErrorMessage(error, fallback), "error") });
  const quit = () => cancel.mutate(undefined, complain("Não consegui cancelar. Tente de novo em instantes."));
  const head = (
    <header>
      <h2>{plan.name}</h2>
      <strong>
        {brl(plan.price[cycle])} <small>{PER[cycle]}</small>
      </strong>
    </header>
  );

  if (mine?.status === "pending") {
    return (
      <div className="cr-state">
        <h2>{mine.problem ? "Pagamento não aprovado" : `Plano ${nameOf(mine.plan)} a caminho`}</h2>
        {mine.problem ? (
          <p>{mine.problem} Nenhum crédito entrou.</p>
        ) : (
          <p className="cr-wait" role="status">
            <i aria-hidden="true" />
            Cartão aceito. Os créditos entram quando a primeira cobrança passar. Pode fechar esta tela.
          </p>
        )}
        <button type="button" className={mine.problem ? "key" : "key-line"} disabled={cancel.isPending} onClick={quit}>
          {cancel.isPending ? "Um instante…" : mine.problem ? "Tentar de novo" : "Desistir"}
        </button>
      </div>
    );
  }

  const same = mine?.plan === plan.key && mine.cycle === cycle;
  if (mine && same && (mine.status === "active" || mine.nextCreditsAt)) return <MyPlan plan={mine} back={back} onCancel={quit} busy={cancel.isPending} />;

  if (mine?.status === "active" && mine.cycle === cycle) {
    const booked = mine.nextPlan === plan.key;
    const swap = (key: string) => change.mutate(key, complain("Não consegui trocar o plano. Tente de novo em instantes."));
    return (
      <>
        {head}
        <div className="cr-pay">
          <p>
            {booked ? "Troca marcada. " : ""}Você está no {nameOf(mine.plan)}. O {plan.name} passa a valer na próxima cobrança, em {day(mine.until!)}, com {plainCredits(plan.credits)} por mês. Até lá nada muda e nada é cobrado.
          </p>
          <button type="button" className={booked ? "key-line" : "key"} disabled={change.isPending} onClick={() => swap(booked ? mine.plan : plan.key)}>
            {change.isPending ? "Um instante…" : booked ? `Continuar no ${nameOf(mine.plan)}` : `Trocar para o ${plan.name}`}
          </button>
          <button type="button" className="cr-quit" onClick={onShowMine}>
            Ver meu plano
          </button>
        </div>
      </>
    );
  }
  if (mine && (mine.status === "active" || mine.nextCreditsAt)) {
    return (
      <>
        {head}
        <div className="cr-pay">
          <p>
            Você tem o {nameOf(mine.plan)} {CYCLE[mine.cycle]}, pago até {day(mine.until!)}.{" "}
            {mine.cycle === "month" ? `Para passar ao anual, cancele o mensal e assine em seguida. O que você tem de crédito continua na conta.` : `Dá para assinar outro quando ele acabar. Se precisar de mais créditos antes, compre um pacote avulso.`}
          </p>
          <button type="button" className="key" onClick={onShowMine}>
            Ver meu plano
          </button>
        </div>
      </>
    );
  }
  return (
    <>
      {head}
      {mine && (
        <p className="cr-note">
          Seu {nameOf(mine.plan)} foi cancelado e vale até {day(mine.until!)}. Assinando agora, o que sobrou dele continua na conta.
        </p>
      )}
      {takesCard ? (
        <div className="cr-card">
          <CardForm amount={plan.price[cycle]} recurring onPay={(card) => subscribe.mutateAsync({ plan: plan.key as never, cycle, card })} />
          <p>
            Renova sozinho a cada {cycle === "month" ? "mês" : "ano"}, só no cartão de crédito. Cancele quando quiser, nesta página. Os dados do cartão vão direto para o Mercado Pago.
          </p>
        </div>
      ) : (
        <p className="cr-note">A assinatura está fora do ar no momento. Os pacotes avulsos funcionam com Pix.</p>
      )}
    </>
  );
}
