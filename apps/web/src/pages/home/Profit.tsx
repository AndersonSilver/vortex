/** Quanto sobra vendendo a peça da abertura. É a mesma conta de "Quanto cobrar", com os valores de exemplo de lá. */
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { brl } from "../../lib/format";
import { costsOf, QUOTE_START, saleAt } from "../../studio/workshop/price";
import type { Kind } from "./kinds";

const DIRECT = QUOTE_START.channels[0];
const numberOf = (text: string) => Number(text.replace(/\./g, "").replace(",", ".")) || 0;
const plain = (value: number) => value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function Profit({ kind }: { kind: Kind }) {
  /** O preço que a pessoa escreveu, um para cada tipo de peça. */
  const [asked, setAsked] = useState<Record<string, string>>({});
  // O tempo de quem vende fica de fora: cada um põe o seu na ferramenta.
  const cost = useMemo(() => costsOf({ ...QUOTE_START, ...kind.work, minutes: 0 }).total, [kind]);
  const text = asked[kind.slug] ?? plain(kind.sale);
  const { profit } = saleAt(numberOf(text), cost, DIRECT);
  return (
    <div className="hm-sum">
      <dl key={kind.slug}>
        <div>
          <dt>Você gasta</dt>
          <dd>{brl(cost)}</dd>
        </div>
        <div>
          <dt>
            <label htmlFor="hm-sale">Vende por</label>
          </dt>
          <dd>
            <span aria-hidden="true">R$</span>
            <input
              id="hm-sale"
              inputMode="decimal"
              autoComplete="off"
              maxLength={7}
              value={text}
              style={{ width: `${Math.max(3, text.length) * 0.58 + 0.3}em` }}
              onFocus={(event) => event.target.select()}
              onChange={(event) => setAsked({ ...asked, [kind.slug]: event.target.value.replace(/[^\d,.]/g, "") })}
            />
          </dd>
        </div>
        <div className="left">
          <dt>{profit < 0 ? "Falta" : "Sobra"}</dt>
          <dd>{brl(Math.abs(profit))}</dd>
        </div>
      </dl>
      <p>
        Exemplo <span className="wide">desta peça: filamento a {brl(QUOTE_START.filament!)} o quilo, luz, máquina e embalagem.</span>
        <span className="narrow">com filamento, luz e embalagem.</span> <Link to="/oficina/quanto-cobrar">Fazer a minha conta</Link>
      </p>
    </div>
  );
}
