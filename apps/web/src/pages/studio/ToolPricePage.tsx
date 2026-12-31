import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { MmSlider } from "../../studio/parts";
import { CHANNELS, costsOf, priceFor, readQuote, ready, saleAt, type Channel, type Quote } from "../../studio/workshop/price";
import { Check, duration, grams, money, NumField, Part, plain, useKept } from "./bench";
import { ToolFrame } from "./ToolFrame";

/** Peça que veio de outra ferramenta com o peso e o tempo prontos. */
export interface PricedPiece {
  name: string;
  grams: number;
  hours: number;
  /** Quantas saem juntas nesse peso e tempo. */
  pieces?: number;
}

export default function ToolPricePage() {
  const [quote, setQuote] = useKept("vortex-oficina:preco", readQuote);
  const change = (next: Partial<Quote>) => setQuote((before) => ({ ...before, ...next }));
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    const piece = (location.state as { piece?: PricedPiece } | null)?.piece;
    if (!piece) return;
    change({ name: piece.name, grams: Math.round(piece.grams * 10) / 10, hours: Math.round(piece.hours * 100) / 100, pieces: piece.pieces ?? 1 });
    navigate(".", { replace: true, state: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [tried, setTried] = useState<number | null>(null);

  const costs = costsOf(quote);
  const channel = quote.channels.find(({ key }) => key === quote.channel)!;
  const known = ready(channel);
  const sale = known ? priceFor(costs.total, quote.margin, channel, quote.ninety) : null;
  const other = known && tried !== null && tried > 0 ? saleAt(tried, costs.total, channel) : null;
  const pieces = Math.max(1, quote.pieces ?? 1);
  const machine = (quote.hours ?? 0) / pieces;
  const slices = sale
    ? [
        { key: "filament", name: "Filamento", value: costs.filament },
        { key: "energy", name: "Energia", value: costs.energy },
        { key: "wear", name: "Desgaste da máquina", value: costs.wear },
        { key: "labour", name: "Seu trabalho", value: costs.labour },
        { key: "extras", name: "Embalagem e outros", value: costs.extras },
        { key: "fee", name: `Taxa de ${CHANNELS[channel.key]}`, value: sale.fee },
        { key: "profit", name: "Lucro", value: sale.profit },
      ].filter(({ value }) => value > 0.004)
    : [];
  const field = (key: "grams" | "hours" | "pieces" | "filament" | "waste" | "watts" | "energy" | "wear" | "minutes" | "labour" | "packing" | "other", label: string, unit?: string, max?: number) => <NumField label={label} unit={unit} max={max} value={quote[key]} onChange={(value) => change({ [key]: value })} />;
  const setChannel = (key: Channel["key"], next: Partial<Channel>) => change({ channels: quote.channels.map((item) => (item.key === key ? { ...item, ...next } : item)) });

  return (
    <ToolFrame title="Quanto cobrar" lead="O custo de verdade da peça e o preço que paga tudo isso, a taxa e o seu lucro. Os números ficam guardados neste navegador.">
      <div className="tool-two">
        <div className="tool-form">
          <Part title="A impressão">
            <label className="wb-text">
              <span>Peça</span>
              <input value={quote.name} maxLength={60} placeholder="Nome, se quiser" onChange={(event) => change({ name: event.target.value })} />
            </label>
            <div className="tool-pair">
              {field("grams", "Filamento", "g", 100_000)}
              {field("hours", "Tempo", "h", 5_000)}
              <NumField label="Peças que saem" value={quote.pieces} min={1} max={1000} digits={0} onChange={(value) => change({ pieces: value })} />
            </div>
            <p className="st-muted">Peso e tempo estão no fatiador depois de fatiar. Não fatiou ainda? O Raio-x do arquivo calcula os dois.</p>
          </Part>
          <Part title="Material e máquina">
            <div className="tool-pair">
              {field("filament", "Preço do filamento", "R$/kg", 5_000)}
              {field("waste", "Perda", "%", 200)}
            </div>
            <div className="tool-pair">
              {field("watts", "Consumo", "W", 5_000)}
              {field("energy", "Energia", "R$/kWh", 20)}
              {field("wear", "Desgaste", "R$/h", 1_000)}
            </div>
            <p className="st-muted">Estes são valores de partida: troque pelos da sua conta de luz e da sua impressora. A perda cobre peça que falhou e troca de cor.</p>
          </Part>
          <Part title="Trabalho e envio">
            <div className="tool-pair">
              {field("minutes", "Seu tempo", "min", 10_000)}
              {field("labour", "Sua hora", "R$/h", 5_000)}
            </div>
            <div className="tool-pair">
              {field("packing", "Embalagem", "R$", 10_000)}
              {field("other", "Outros custos", "R$", 10_000)}
            </div>
          </Part>
          <Part title="Lucro">
            <MmSlider label="Lucro sobre o preço" unit="%" value={quote.margin} range={[0, 80, 1]} onChange={(margin) => change({ margin })} />
            <Check checked={quote.ninety} onChange={(ninety) => change({ ninety })}>
              Fechar o preço em ,90
            </Check>
          </Part>
        </div>

        <div className="wb-result">
          <div className="wb-price">
            <p>{quote.name.trim() || "Preço de venda"}</p>
            {sale ? (
              <>
                <strong key={sale.price}>{money(sale.price)}</strong>
                <div className="wb-bar" role="img" aria-label={slices.map(({ name, value }) => `${name}: ${money(value)}`).join(", ")}>
                  {slices.map(({ key, value }) => (
                    <i key={key} className={key} style={{ flexGrow: value }} />
                  ))}
                </div>
                <ul className="wb-slices">
                  {slices.map(({ key, name, value }) => (
                    <li key={key}>
                      <i className={key} />
                      <span>{name}</span>
                      <b>{money(value)}</b>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <strong className="wb-price-none">{known ? "A taxa e o lucro juntos passam do preço inteiro. Baixe um dos dois." : `Escreva a taxa de ${CHANNELS[channel.key]} aqui embaixo.`}</strong>
            )}
          </div>
          <dl className="wb-figures">
            <div>
              <dt>Custo da peça</dt>
              <dd>{money(costs.total)}</dd>
            </div>
            <div>
              <dt>Lucro por peça</dt>
              <dd>{sale ? money(sale.profit) : "–"}</dd>
            </div>
            <div>
              <dt>Lucro por hora de máquina</dt>
              <dd>{sale && machine > 0 ? money(sale.profit / machine) : "–"}</dd>
            </div>
            <div>
              <dt>Por peça</dt>
              <dd>
                {grams((quote.grams ?? 0) / pieces)}
                {machine > 0 && <small> {duration(machine)}</small>}
              </dd>
            </div>
          </dl>

          <section className="wb-places" aria-label="Onde você vende">
            {quote.channels.map((item) => {
              const there = ready(item) ? priceFor(costs.total, quote.margin, item, quote.ninety) : null;
              return (
                <div key={item.key} className={item.key === quote.channel ? "on" : ""}>
                  <button type="button" aria-pressed={item.key === quote.channel} onClick={() => change({ channel: item.key })}>
                    <span>{CHANNELS[item.key]}</span>
                    <b>{there ? money(there.price) : "Falta a taxa"}</b>
                  </button>
                  <div className="tool-pair">
                    <NumField label="Taxa" unit="%" max={90} placeholder="0" value={item.fee} onChange={(fee) => setChannel(item.key, { fee })} />
                    <NumField label="Fixo" unit="R$" max={1000} placeholder="0" value={item.fixed} onChange={(fixed) => setChannel(item.key, { fixed })} />
                  </div>
                </div>
              );
            })}
          </section>
          <p className="st-muted">A taxa muda com a categoria, o plano e a faixa de preço, e as lojas mexem nela durante o ano. Copie a que aparece no seu painel de vendedor.</p>

          <div className="wb-try">
            <NumField label="E se eu vender por" unit="R$" value={tried} placeholder={sale ? plain(sale.price, 2) : "0"} onChange={setTried} />
            <p role="status">
              {!other
                ? "Escreva um preço e veja o que sobra."
                : other.profit >= 0
                  ? `Sobram ${money(other.profit)}, ${plain(other.margin, 1)}% do preço${machine > 0 ? `, ou ${money(other.profit / machine)} por hora de máquina` : ""}.`
                  : `Prejuízo de ${money(-other.profit)} por peça.`}
            </p>
          </div>
        </div>
      </div>
    </ToolFrame>
  );
}
