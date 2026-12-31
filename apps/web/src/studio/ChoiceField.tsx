import { boundsOf, toSvgPath, type Poly } from "./geometry";
import type { Field } from "./models";

function Art({ polys }: { polys: Poly[] }) {
  const bounds = boundsOf(polys);
  if (!bounds) return null;
  const side = Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) * 1.12;
  const [x, y] = [(bounds.minX + bounds.maxX) / 2, (bounds.minY + bounds.maxY) / 2];
  return (
    <svg viewBox={`${x - side / 2} ${-y - side / 2} ${side} ${side}`} aria-hidden="true">
      <path transform="scale(1,-1)" d={toSvgPath(polys)} fillRule="evenodd" />
    </svg>
  );
}

/** Botões de escolha única. Os que têm desenho saem em grade, com ele por cima do nome. */
export function ChoiceField({ field, value, onChange }: { field: Extract<Field, { kind: "choice" }>; value: string; onChange: (key: string) => void }) {
  const drawn = field.options.some((option) => option.art);
  const chosen = field.same?.[value] ?? value;
  return (
    <div className="st-color">
      <span className="st-color-label">{field.label}</span>
      {field.hint && <p>{field.hint}</p>}
      <div className={drawn ? "st-choice st-choice-art" : "st-choice"} role="radiogroup" aria-label={field.label}>
        {field.options.map((option) => (
          <button key={option.key} type="button" role="radio" aria-checked={option.key === chosen} className={option.key === chosen ? "active" : ""} onClick={() => onChange(option.key)}>
            {drawn && (option.art ? <Art polys={option.art()} /> : <i aria-hidden="true">—</i>)}
            <span>{option.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
