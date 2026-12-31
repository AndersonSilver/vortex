import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { DENSITIES, metresOf, readRoll, remainingOf, rollFromLink, SPOOLS, type Roll } from "../../studio/workshop/remaining";
import { Choice, grams, NumField, Part, plain, useKept } from "./bench";
import { ToolFrame } from "./ToolFrame";
import type { PricedPiece } from "./ToolPricePage";

const [HUB, CORE, FULL, FLANGE] = [26, 40, 88, 96];
/** O rolo de lado, com o filamento na altura certa. */
function Spool({ share, after }: { share: number; after: number | null }) {
  const at = (part: number) => Math.sqrt(CORE ** 2 + Math.max(0, part) * (FULL ** 2 - CORE ** 2));
  const radius = at(share);
  const wound = Array.from({ length: Math.max(0, Math.floor((radius - CORE) / 3.2)) }, (_, i) => CORE + (i + 1) * 3.2);
  return (
    <svg className="wb-spool" viewBox="-100 -100 200 200" role="img" aria-label={`Rolo com ${Math.round(share * 100)}% do filamento`}>
      <defs>
        <radialGradient id="wb-spool-fill" gradientUnits="userSpaceOnUse" cx="0" cy="0" r={FULL}>
          <stop offset="0.45" stopColor="#5a34d6" />
          <stop offset="0.8" stopColor="#7548f5" />
          <stop offset="1" stopColor="#a78bff" />
        </radialGradient>
      </defs>
      <circle r={FLANGE} fill="#221e2e" />
      <circle r={FLANGE - 0.6} fill="none" stroke="rgba(255,255,255,.16)" strokeWidth="1.2" />
      <circle className="wb-wound" r={radius} fill="url(#wb-spool-fill)" />
      <g fill="none" stroke="rgba(255,255,255,.13)" strokeWidth="0.5">
        {wound.map((r) => (
          <circle key={r} r={r} />
        ))}
      </g>
      {after !== null && after < share && <circle r={at(after)} fill="none" stroke="#fff" strokeWidth="1.3" strokeDasharray="4 4" />}
      <circle r={CORE} fill="#17141f" />
      <circle r={HUB} fill="#0b0a10" stroke="rgba(255,255,255,.2)" strokeWidth="1.2" />
      <g fill="#221e2e">
        {[0, 60, 120, 180, 240, 300].map((angle) => (
          <circle key={angle} r="3.4" cx={33 * Math.cos((angle * Math.PI) / 180)} cy={33 * Math.sin((angle * Math.PI) / 180)} />
        ))}
      </g>
    </svg>
  );
}

export default function ToolRestPage() {
  const [roll, setRoll] = useKept("vortex-oficina:rolo", readRoll);
  const change = (next: Partial<Roll>) => setRoll((before) => ({ ...before, ...next }));
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    const piece = (location.state as { piece?: PricedPiece } | null)?.piece;
    if (location.search) setRoll((before) => rollFromLink(location.search, before));
    if (piece) change({ piece: Math.ceil(piece.grams * 10) / 10, count: 1 });
    // O endereço da etiqueta fica: recarregar a página volta a este rolo.
    if (piece) navigate(".", { replace: true, state: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search]);

  const found = remainingOf(roll);
  const left = "grams" in found ? found : null;
  const count = Math.max(1, roll.count ?? 1);
  const wanted = (roll.piece ?? 0) * count;
  const spare = left ? left.grams - wanted : 0;
  const many = left && roll.piece ? Math.floor(left.grams / roll.piece) : 0;
  const field = (key: "total" | "spool" | "full" | "core" | "now" | "brim" | "piece", label: string, unit: string, max: number, hint?: string) => <NumField label={label} unit={unit} max={max} digits={1} value={roll[key]} hint={hint} onChange={(value) => change({ [key]: value })} />;
  const preset = SPOOLS.findIndex((item) => item.grams === roll.spool);

  return (
    <ToolFrame title="Quanto resta no rolo" lead="Pese o rolo, ou meça com a régua, e saiba se o filamento dá para a próxima peça antes de começar.">
      <div className="tool-two">
        <div className="tool-form">
          <Part title="O rolo">
            <Choice label="Material" value={roll.material} options={Object.keys(DENSITIES).map((key) => [key, key] as const)} onChange={(material) => change({ material })} />
            <Choice
              label="Como medir"
              value={roll.how}
              options={[
                ["scale", "Na balança"],
                ["ruler", "Com a régua"],
              ]}
              onChange={(how) => change({ how })}
            />
            {roll.how === "scale" ? (
              <>
                <div className="tool-pair">
                  {field("total", "Rolo na balança", "g", 20_000)}
                  {field("spool", "Carretel vazio", "g", 5_000)}
                </div>
                <label>
                  Não sabe o peso do carretel?
                  <select value={preset} onChange={(event) => Number(event.target.value) >= 0 && change({ spool: SPOOLS[Number(event.target.value)].grams })}>
                    <option value={-1}>Peso que eu escrevi</option>
                    {SPOOLS.map(({ name, grams: weight }, index) => (
                      <option key={name} value={index}>
                        {name}: cerca de {weight} g
                      </option>
                    ))}
                  </select>
                </label>
                <p className="st-muted">O peso do carretel muda de lote para lote, até 25 g para cada lado. Quando acabar um rolo, pese o vazio e use o número dele.</p>
              </>
            ) : (
              <>
                <div className="tool-pair">
                  {field("now", "Filamento agora", "mm", 500)}
                  {field("core", "Miolo", "mm", 500)}
                  {field("brim", "Rolo cheio", "mm", 500)}
                </div>
                <p className="st-muted">Meça de lado a lado, passando pelo centro: até onde o filamento chega hoje, o miolo onde ele começa e até onde chegava com o rolo novo. É menos exato que a balança.</p>
              </>
            )}
            {field("full", "Filamento do rolo novo", "g", 15_000)}
          </Part>
          <Part title="A próxima peça">
            <div className="tool-pair">
              {field("piece", "Gasta", "g", 15_000)}
              <NumField label="Quantas" value={roll.count} min={1} max={1000} digits={0} onChange={(value) => change({ count: value })} />
            </div>
            <p className="st-muted">O peso está no fatiador, ou no Raio-x do arquivo.</p>
          </Part>
        </div>

        <div className="wb-result">
          <div className="wb-roll">
            <Spool share={left?.share ?? 0} after={left && wanted > 0 && spare > 0 && roll.full ? spare / roll.full : null} />
            <div>
              <p>{["Resta de", roll.material, roll.color].filter(Boolean).join(" ")}</p>
              {left ? (
                <>
                  <strong>{grams(left.grams)}</strong>
                  <span>
                    {plain(metresOf(left.grams, roll.material))} metros, {Math.round(left.share * 100)}% do rolo
                  </span>
                </>
              ) : (
                <strong className="wb-price-none">{"problem" in found && found.problem}</strong>
              )}
            </div>
          </div>
          {left && wanted > 0 && (
            <div className={`wb-verdict${spare < 0 ? " no" : spare < left.grams * 0.05 ? " close" : ""}`} role="status">
              <strong>{spare < 0 ? `Não dá: faltam ${grams(-spare)}` : spare < left.grams * 0.05 ? "Dá, mas no limite" : `Dá, e sobram ${grams(spare)}`}</strong>
              <span>
                {spare < 0
                  ? many > 0
                    ? `Com o que resta saem ${many === 1 ? "1 peça" : `${many} peças`} desta.`
                    : "Troque o rolo antes de começar, ou deixe outro no AMS para continuar."
                  : spare < left.grams * 0.05
                    ? `Sobram só ${grams(spare)}. Deixe outro rolo por perto.`
                    : `Depois desta impressão ainda saem ${Math.floor(spare / roll.piece!)} iguais.`}
              </span>
            </div>
          )}
        </div>
      </div>
    </ToolFrame>
  );
}
