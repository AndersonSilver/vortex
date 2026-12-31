/** Para onde vai o filamento: peça, suporte, purga e torre, cor por cor. */
import type { PlateCost, Share } from "../../studio/workshop/mesh-print";
import type { Filament } from "../../studio/workshop/recipe";
import { grams, plain } from "./bench";

const USES = [
  ["piece", "Peça"],
  ["support", "Suporte"],
  ["purge", "Purga"],
  ["tower", "Torre"],
] as const;
type Use = (typeof USES)[number][0];
const small = (value: number) => (value < 0.05 ? "–" : grams(value));

export function Spend({ cost, filaments, busy }: { cost: PlateCost; filaments: Filament[]; busy: boolean }) {
  const total = (use: Use) => cost.shares.reduce((sum, share) => sum + share[use], 0);
  const all = (share: Share) => share.piece + share.support + share.purge + share.tower;
  const used = USES.filter(([use]) => total(use) > 0.05);
  const wasted = total("purge") + total("tower");
  return (
    <section className={`wb-spend${busy ? " busy" : ""}`} aria-busy={busy}>
      <h3>Para onde vai o filamento</h3>
      <div className="wb-spend-bar" aria-hidden="true">
        {used.map(([use]) => (
          <i key={use} className={use} style={{ flexGrow: total(use) }} />
        ))}
      </div>
      <table>
        <thead>
          <tr>
            <th scope="col">Filamento</th>
            {used.map(([use, name]) => (
              <th key={use} scope="col">
                <i className={use} />
                {name}
              </th>
            ))}
            <th scope="col">Total</th>
          </tr>
        </thead>
        <tbody>
          {cost.shares.map((share) => (
            <tr key={share.tint}>
              <th scope="row">
                <i className="wb-swatch" style={{ background: filaments[share.tint].hex }} />
                {filaments.length > 1 ? `${share.tint + 1}. ` : ""}
                {filaments[share.tint].kind || "Filamento"}
              </th>
              {used.map(([use]) => (
                <td key={use}>{small(share[use])}</td>
              ))}
              <td>{grams(all(share))}</td>
            </tr>
          ))}
        </tbody>
        {cost.shares.length > 1 && (
          <tfoot>
            <tr>
              <th scope="row">Tudo</th>
              {used.map(([use]) => (
                <td key={use}>{small(total(use))}</td>
              ))}
              <td>{grams(cost.grams)}</td>
            </tr>
          </tfoot>
        )}
      </table>
      {wasted > 0.05 && (
        <p className="st-muted">
          Purga e torre somam {grams(wasted)}, {plain((wasted / cost.grams) * 100)}% do filamento: é o que sai do bico para limpar uma cor antes da outra.
        </p>
      )}
    </section>
  );
}
