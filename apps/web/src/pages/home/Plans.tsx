import { useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { CREDIT_PACKS, CREDITS_PER_BATCH, CYCLE_MONTHS, STUDIO_PLANS, type PlanCycle } from "@vortex/shared";
import { useStoreSettings } from "../../hooks/useSettings";
import { brl } from "../../lib/format";
import { useStudioAccount } from "../../studio/account";
import { cutoutOf } from "../../studio/catalog";
import { useSeen } from "../../studio/motion";
import "./plans.css";

const CHEAPEST = Math.min(...STUDIO_PLANS.map(({ price }) => price.month));
const LOOSE = CREDIT_PACKS.map(({ price, credits }) => price / credits);
const CYCLES: { key: PlanCycle; mode: string; label: string; note?: string }[] = [
  { key: "month", mode: "mensal", label: "Mensal" },
  { key: "year", mode: "anual", label: "Anual", note: "2 meses grátis" },
];

/** Cada plano ocupa um quarto da régua, do primeiro arquivo que o anterior não cobre até o último dele. */
const SPANS = STUDIO_PLANS.map((plan, index) => ({ from: index ? STUDIO_PLANS[index - 1].credits + 1 : 1, to: plan.credits }));
const STEP = 100;
const filesAt = (mark: number) => {
  const index = Math.min(SPANS.length - 1, Math.floor(mark / STEP));
  const { from, to } = SPANS[index];
  return { index, files: Math.round(from + ((mark - index * STEP) / (STEP - 1)) * (to - from)) };
};

/** Quem já assina não precisa do convite. */
function useInvites(): boolean {
  const { data: account } = useStudioAccount();
  return !account?.exempt && !account?.subscription;
}

/** A chamada curta da abertura. Guarda o lugar enquanto não sabe se a cobrança está ligada: o título não pula. */
export function PlansCall() {
  const { data: settings } = useStoreSettings();
  if (!useInvites()) return null;
  return (
    <div className="hm-call" style={settings ? undefined : { visibility: "hidden" }}>
      <p>
        {settings?.creditsEnabled ? (
          <>
            <span className="wide">Assine e baixe todo mês arquivos prontos para a sua impressora, a partir de</span>
            <span className="narrow">Assine a partir de</span> <b>{brl(CHEAPEST)} por mês</b>.
          </>
        ) : (
          <>
            Baixar está <b>liberado</b> por enquanto. <span className="wide">Os planos vão começar em {brl(CHEAPEST)} por mês.</span>
          </>
        )}
      </p>
      <Link to="/planos" className="key-line">
        Ver os planos
      </Link>
    </div>
  );
}

/** Os planos na página inicial: a pessoa diz quanto imprime e a régua para embaixo do plano que cobre. */
export function Plans() {
  const { data: settings } = useStoreSettings();
  return useInvites() && settings ? <Board open={settings.creditsEnabled} /> : null;
}

function Board({ open }: { open: boolean }) {
  const [mark, setMark] = useState(STEP * 1.5);
  const [cycle, setCycle] = useState(CYCLES[0]);
  const ref = useSeen<HTMLUListElement>();
  const { index, files } = filesAt(mark);
  const plan = STUDIO_PLANS[index];
  const each = plan.price[cycle.key] / CYCLE_MONTHS[cycle.key] / plan.credits;
  const amount = `${files} ${files === 1 ? "arquivo" : "arquivos"} por mês`;
  return (
    <section className="hm-plans" id="planos">
      <header className="hm-head">
        <h2>Quantos arquivos você imprime por mês?</h2>
        <div className="field-groups" role="group" aria-label="Como pagar">
          {CYCLES.map((item) => (
            <button key={item.key} type="button" aria-pressed={item.key === cycle.key} onClick={() => setCycle(item)}>
              {item.label} {item.note && <small>{item.note}</small>}
              {item.key === cycle.key && <i />}
            </button>
          ))}
        </div>
      </header>
      <ul ref={ref}>
        {STUDIO_PLANS.map(({ key, name, credits, price }, at) => (
          <li key={key} style={{ "--i": at } as CSSProperties}>
            <button type="button" aria-pressed={at === index} onClick={() => setMark((at + 0.5) * STEP)}>
              <span className="pl-art">
                <img src={cutoutOf(`plano-${key}`)} alt="" loading="lazy" decoding="async" draggable={false} />
              </span>
              <strong>{name}</strong>
              <b>
                {brl(price[cycle.key])} <small>{cycle.key === "month" ? "por mês" : "por ano"}</small>
              </b>
              <em>até {credits} arquivos por mês</em>
            </button>
          </li>
        ))}
      </ul>
      <input
        type="range"
        min={0}
        max={STEP * SPANS.length - 1}
        value={mark}
        aria-label="Arquivos por mês"
        aria-valuetext={`${amount}, plano ${plan.name}`}
        style={{ "--at": mark / (STEP * SPANS.length - 1) } as CSSProperties}
        onChange={(event) => setMark(Number(event.target.value))}
      />
      <div className="pl-sum">
        <p className="pl-files">{amount}</p>
        <p>
          O {plan.name} cobre: cada arquivo sai por {brl(each)}. Avulso, sai de {brl(Math.min(...LOOSE))} a {brl(Math.max(...LOOSE))}. O que sobrar passa para o mês seguinte, e você cancela quando quiser. Kit e lista de nomes valem {CREDITS_PER_BATCH} arquivos.
        </p>
        <Link to={`/planos?modo=${cycle.mode}&plano=${plan.key}`} className="key">
          {open ? `Assinar o ${plan.name}` : `Ver o plano ${plan.name}`}
        </Link>
      </div>
    </section>
  );
}
