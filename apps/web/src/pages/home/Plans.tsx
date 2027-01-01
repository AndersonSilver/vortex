import { useMemo, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { CREDIT_PACKS, CREDITS_PER_BATCH, STUDIO_PLANS, type PlanCycle } from "@vortex/shared";
import { useStoreSettings } from "../../hooks/useSettings";
import { brl } from "../../lib/format";
import { useAuthStore } from "../../state/auth-store";
import { useStudioAccount } from "../../studio/account";
import { cutoutOf } from "../../studio/catalog";
import { useSeen } from "../../studio/motion";
import { costOf, looseCost, packFor, rangesOf } from "./plan-choice";
import "./plans.css";

const CHEAPEST = Math.min(...STUDIO_PLANS.map(({ price }) => price.month));
const CYCLES: { key: PlanCycle; mode: string; label: string; note?: string }[] = [
  { key: "month", mode: "mensal", label: "Mensal" },
  { key: "year", mode: "anual", label: "Anual", note: "2 meses grátis" },
];

/** Cada escolha ocupa um pedaço igual da régua, do primeiro ao último uso em que ela é a mais barata. */
const STEP = 100;
type Ranges = ReturnType<typeof rangesOf>;
const filesAt = (ranges: Ranges, mark: number) => {
  const index = Math.min(ranges.length - 1, Math.floor(mark / STEP));
  const { from, to } = ranges[index];
  return { index, files: Math.round(from + ((mark - index * STEP) / (STEP - 1)) * (to - from)) };
};
const markOf = (ranges: Ranges, files: number) => {
  const index = ranges.findIndex(({ to }) => files <= to);
  const { from, to } = ranges[index];
  return Math.round(index * STEP + ((files - from) / Math.max(1, to - from)) * (STEP - 1));
};
const filesLabel = (files: number) => `${files} ${files === 1 ? "arquivo" : "arquivos"}`;

/** Quanto tempo o pacote dura neste uso. */
function lasting(credits: number, files: number): string {
  const months = Math.floor(credits / files);
  return `${credits % files === 0 ? "dura" : "dura mais de"} ${months} ${months === 1 ? "mês" : "meses"}`;
}

/** Quem já assina não precisa do convite. */
function useInvites(): boolean {
  const { data: account } = useStudioAccount();
  return !account?.exempt && !account?.subscription;
}

/** A chamada curta da abertura. Guarda o lugar enquanto não sabe se a cobrança está ligada: o título não pula. */
export function PlansCall() {
  const { data: settings } = useStoreSettings();
  const user = useAuthStore((state) => state.user);
  const { data: account } = useStudioAccount();
  const first = !user || account?.firstFree;
  if (!useInvites()) return null;
  return (
    <div className="hm-call" style={settings ? undefined : { visibility: "hidden" }}>
      <p>
        {settings?.creditsEnabled ? (
          <>
            {first ? (
              <>
                <b>Primeiro arquivo grátis</b>, sem cartão. <span className="wide">Depois, planos a partir de {brl(CHEAPEST)} por mês.</span>
              </>
            ) : (
              <>
                <span className="wide">Assine e baixe todo mês arquivos prontos para a sua impressora, a partir de</span>
                <span className="narrow">Assine a partir de</span> <b>{brl(CHEAPEST)} por mês</b>.
              </>
            )}
          </>
        ) : (
          <>
            Baixar está <b>liberado</b> por enquanto. <span className="wide">Os planos vão começar em {brl(CHEAPEST)} por mês.</span>
          </>
        )}
      </p>
      {settings?.creditsEnabled && !user ? (
        <Link to="/cadastrar" className="key-line">
          Criar conta grátis
        </Link>
      ) : (
        <Link to="/planos" className="key-line">
          Ver os planos
        </Link>
      )}
    </div>
  );
}

/** Os planos na página inicial: a pessoa diz quanto imprime e a régua para embaixo do que sai mais barato. */
export function Plans() {
  const { data: settings } = useStoreSettings();
  return useInvites() && settings ? <Board open={settings.creditsEnabled} /> : null;
}

function Board({ open }: { open: boolean }) {
  const [cycle, setCycle] = useState(CYCLES[0]);
  const ranges = useMemo(() => rangesOf(cycle.key), [cycle]);
  const [mark, setMark] = useState(() => markOf(ranges, 28));
  const ref = useSeen<HTMLUListElement>();
  const { index, files } = filesAt(ranges, mark);
  const plan = ranges[index].choice;
  const total = costOf(plan, files, cycle.key);
  const pack = packFor(files);
  const extra = plan ? Math.max(0, files - plan.credits) : 0;
  const next = ranges[index + 1];
  const amount = `${filesLabel(files)} por mês`;
  return (
    <section className="hm-plans" id="planos">
      <header className="hm-head">
        <h2>Quantos arquivos você imprime por mês?</h2>
        <div className="field-groups" role="group" aria-label="Como pagar">
          {CYCLES.map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={item.key === cycle.key}
              onClick={() => {
                // As faixas mudam com o preço; o uso que a pessoa marcou fica.
                setMark(markOf(rangesOf(item.key), files));
                setCycle(item);
              }}
            >
              {item.label} {item.note && <small>{item.note}</small>}
              {item.key === cycle.key && <i />}
            </button>
          ))}
        </div>
      </header>
      <ul ref={ref}>
        {ranges.map(({ choice, from }, at) => (
          <li key={choice?.key ?? "avulso"} style={{ "--i": at } as CSSProperties}>
            <button type="button" aria-pressed={at === index} onClick={() => setMark((at + 0.5) * STEP)}>
              <span className="pl-art">
                <img src={cutoutOf(choice ? `plano-${choice.key}` : "creditos-10")} alt="" loading="lazy" decoding="async" draggable={false} />
              </span>
              <strong>{choice?.name ?? "Avulso"}</strong>
              <b>
                {brl(choice ? choice.price[cycle.key] : CREDIT_PACKS[0].price)} <small>{!choice ? `${CREDIT_PACKS[0].credits} arquivos` : cycle.key === "month" ? "por mês" : "por ano"}</small>
              </b>
              <em>{choice ? `${choice.credits} arquivos por mês` : "sem mensalidade, não vence"}</em>
              <em className="pl-from">{choice ? `compensa a partir de ${from} por mês` : `melhor até ${ranges[0].to} por mês`}</em>
            </button>
          </li>
        ))}
      </ul>
      <input
        type="range"
        min={0}
        max={STEP * ranges.length - 1}
        value={mark}
        aria-label="Arquivos por mês"
        aria-valuetext={`${amount}, ${plan ? `plano ${plan.name}` : "avulso"}`}
        style={{ "--at": mark / (STEP * ranges.length - 1) } as CSSProperties}
        onChange={(event) => setMark(Number(event.target.value))}
      />
      <div className="pl-sum">
        <p className="pl-files">
          {amount}
          <span>{brl(total / files)} por arquivo</span>
        </p>
        <p>
          {plan ? (
            <>
              {extra > 0
                ? `O ${plan.name} cobre ${plan.credits} e ${extra === 1 ? "o que falta sai avulso" : `os outros ${extra} saem avulsos`}: ${brl(total)} por mês no total.`
                : `O ${plan.name} cobre tudo por ${brl(total)} por mês.`}{" "}
              Só no avulso seriam cerca de {brl(looseCost(files))}. {extra === 0 && "O que sobrar passa para o mês seguinte. "}Você cancela quando quiser.
            </>
          ) : (
            <>
              Para esse uso, compre avulso: o pacote de {pack.credits} custa {brl(pack.price)}, {lasting(pack.credits, files)} e não vence. A partir de {next.from} por mês, o {next.choice!.name} já sai mais barato.
            </>
          )}{" "}
          Kit e lista de nomes valem {CREDITS_PER_BATCH} arquivos.
        </p>
        <Link to={plan ? `/planos?modo=${cycle.mode}&plano=${plan.key}` : `/planos?modo=avulso&pacote=${pack.key}`} className="key">
          {plan ? (open ? `Assinar o ${plan.name}` : `Ver o plano ${plan.name}`) : open ? "Comprar avulso" : "Ver os pacotes avulsos"}
        </Link>
      </div>
    </section>
  );
}
