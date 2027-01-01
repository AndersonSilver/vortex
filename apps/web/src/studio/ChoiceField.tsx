import { useEffect, useRef, useState } from "react";
import { listed } from "./model-kit";
import { boundsOf, toSvgPath, type Poly } from "./geometry";
import type { Field, Params } from "./models";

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

const gridOf = (drawn: boolean, count: number) => `st-choice${drawn ? " st-choice-art" : ""}${drawn && count > 24 ? " st-choice-long" : ""}`;

/** Várias opções ligadas ao mesmo tempo, com uma linha para a pessoa escrever as dela quando o campo deixa. */
export function PicksField({ field, params, onChange }: { field: Extract<Field, { kind: "picks" }>; params: Params; onChange: (value: string) => void }) {
  const [typed, setTyped] = useState("");
  const on = listed(params, field.key);
  const drawn = field.options.some((option) => option.art);
  const same = (one: string, other: string) => one.localeCompare(other, "pt-BR", { sensitivity: "base" }) === 0;
  const extra = on.filter((key) => !field.options.some((option) => option.key === key)).map((key) => ({ key, label: key, art: undefined }));
  const full = on.length >= field.most;
  // A ordem de quem liga é a ordem em que as peças saem.
  const toggle = (key: string) => onChange((on.includes(key) ? on.filter((item) => item !== key) : [...on, key]).join(","));
  const add = () => {
    const fresh = typed.split(",").map((item) => item.trim().slice(0, 40)).filter(Boolean).map((item) => field.options.find((option) => same(option.label, item))?.key ?? item);
    onChange([...on, ...fresh.filter((item, index) => !on.some((key) => same(key, item)) && fresh.indexOf(item) === index)].slice(0, field.most).join(","));
    setTyped("");
  };
  return (
    <div className="st-color">
      <span className="st-color-label">
        {field.label} <small>{on.length}</small>
      </span>
      {field.hint && <p>{field.hint}</p>}
      <div className={gridOf(drawn, field.options.length)} role="group" aria-label={field.label}>
        {[...field.options, ...extra].map((option) => {
          const active = on.includes(option.key);
          return (
            <button key={option.key} type="button" aria-pressed={active} className={active ? "active" : ""} disabled={!active && full} title={option.label} onClick={() => toggle(option.key)}>
              {drawn && option.art && <Art polys={option.art()} />}
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>
      {full && <p>Chegou ao limite de {field.most}. Desligue uma para trocar.</p>}
      {field.own !== undefined && !full && (
        <form
          className="st-own"
          onSubmit={(event) => {
            event.preventDefault();
            add();
          }}
        >
          <input value={typed} placeholder={field.own} aria-label={field.own} maxLength={200} autoComplete="off" onChange={(event) => setTyped(event.target.value)} />
          <button type="submit" disabled={!typed.trim()}>
            Incluir
          </button>
        </form>
      )}
    </div>
  );
}

/** Botões de escolha única. Os que têm desenho saem em grade, com ele por cima do nome. */
export function ChoiceField({ field, value, onChange }: { field: Extract<Field, { kind: "choice" }>; value: string; onChange: (key: string) => void }) {
  const drawn = field.options.some((option) => option.art);
  const chosen = field.same?.[value] ?? value;
  const list = useRef<HTMLDivElement>(null);
  // Na lista que rola, a opção ligada aparece sempre, também quando foi um tema que a trocou.
  useEffect(() => {
    const [box, active] = [list.current, list.current?.querySelector<HTMLElement>(".active")];
    if (!box || !active || box.scrollHeight <= box.clientHeight) return;
    if (active.offsetTop < box.scrollTop || active.offsetTop + active.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = active.offsetTop - (box.clientHeight - active.offsetHeight) / 2;
  }, [chosen]);
  return (
    <div className="st-color">
      <span className="st-color-label">{field.label}</span>
      {field.hint && <p>{field.hint}</p>}
      <div ref={list} className={gridOf(drawn, field.options.length)} role="radiogroup" aria-label={field.label}>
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
