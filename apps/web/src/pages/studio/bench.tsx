/** O que as ferramentas da Oficina dividem: campo de número, entrada de arquivo e os números grandes. O palco em 3D está em `stage.tsx`. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cutoutOf } from "../../studio/catalog";
import "./tools.css";

// ---- Números ----

export const plain = (value: number, digits = 0) => value.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: digits });
export const money = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const grams = (value: number) => (value < 10 ? `${plain(value, 1)} g` : value < 1000 ? `${plain(value)} g` : `${plain(value / 1000, 2)} kg`);
export function duration(hours: number) {
  // Em impressão longa o minuto exato seria precisão de mentira.
  const step = hours < 1 ? 1 : hours < 10 ? 5 : 30;
  const minutes = Math.max(1, Math.round((hours * 60) / step) * step);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`;
}
export const numberOf = (text: string): number | null => {
  const clean = text.trim().replace(/\s/g, "");
  if (!clean) return null;
  // "1.234,5" é brasileiro; "12.5" veio de teclado sem vírgula.
  const value = Number(clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : clean);
  return Number.isFinite(value) ? value : null;
};

/** Campo de número que aceita vírgula e pode ficar vazio. */
export function NumField({
  label,
  value,
  onChange,
  unit,
  min = 0,
  max = 1_000_000,
  digits = 2,
  placeholder,
  hint,
}: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  unit?: string;
  min?: number;
  max?: number;
  digits?: number;
  placeholder?: string;
  hint?: string;
}) {
  const write = (next: number | null) => (next === null ? "" : next.toLocaleString("pt-BR", { maximumFractionDigits: digits, useGrouping: false }));
  const [text, setText] = useState(() => write(value));
  // Mudou por fora: o campo acompanha. Enquanto a pessoa escreve, o texto é dela.
  useEffect(() => {
    if (numberOf(text) !== value) setText(write(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  const inside = (next: number) => Math.min(max, Math.max(min, next));
  return (
    <label className="wb-num">
      <span>{label}</span>
      <span className="wb-num-box">
        <input
          inputMode="decimal"
          value={text}
          placeholder={placeholder}
          onChange={(event) => {
            const typed = event.target.value.replace(/[^\d.,-]/g, "");
            setText(typed);
            const next = numberOf(typed);
            if (next === null) onChange(null);
            else if (next === inside(next)) onChange(next);
          }}
          onBlur={() => {
            const typed = numberOf(text);
            const next = typed === null ? value : inside(typed);
            if (next !== value) onChange(next);
            setText(write(next));
          }}
        />
        {unit && <i>{unit}</i>}
      </span>
      {hint && <small>{hint}</small>}
    </label>
  );
}

/** Menos e mais, para contagem pequena. */
export function Stepper({ label, value, min, max, onChange, show }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void; show?: (value: number) => string }) {
  return (
    <div className="wb-step" role="group" aria-label={label}>
      <span>{label}</span>
      <div>
        <button type="button" aria-label={`Diminuir ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(value - 1)}>
          −
        </button>
        <output>{show ? show(value) : value}</output>
        <button type="button" aria-label={`Aumentar ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(value + 1)}>
          +
        </button>
      </div>
    </div>
  );
}

export function Choice<Key extends string | number>({ label, value, options, onChange }: { label?: string; value: Key; options: readonly (readonly [Key, string])[]; onChange: (value: Key) => void }) {
  return (
    <div className="wb-choice" role="group" aria-label={label}>
      {label && <span>{label}</span>}
      <div className="st-segment">
        {options.map(([key, name]) => (
          <button key={key} type="button" className={value === key ? "active" : ""} aria-pressed={value === key} onClick={() => onChange(key)}>
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Check({ checked, onChange, children }: { checked: boolean; onChange: (checked: boolean) => void; children: ReactNode }) {
  return (
    <label className="tool-check">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

export function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (hex: string) => void }) {
  return (
    <label className="wb-color">
      <input type="color" value={value} onChange={(event) => onChange(event.target.value.toUpperCase())} />
      <span>{label}</span>
    </label>
  );
}

export function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="wb-part">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

/** Os números que a pessoa veio buscar, embaixo do palco. */
export function Figures({ lines, busy = false }: { lines: { label: string; value: string; note?: string }[]; busy?: boolean }) {
  return (
    <dl className={`wb-figures${busy ? " busy" : ""}`} aria-busy={busy}>
      {lines.map(({ label, value, note }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
          {note && <dd className="wb-note">{note}</dd>}
        </div>
      ))}
    </dl>
  );
}

// ---- Arquivo ----

/** Entrada de arquivo do tamanho da tela. Aceita arrastar, escolher e, com `paste`, colar. */
export function FileDrop({ accept, art, title, children, paste = false, busy, onFile }: { accept: string; art: string; title: string; children?: ReactNode; paste?: boolean; busy?: string; onFile: (file: File) => void }) {
  const [over, setOver] = useState(false);
  const latest = useRef(onFile);
  latest.current = onFile;
  useEffect(() => {
    if (!paste) return;
    const take = (event: ClipboardEvent) => {
      const file = event.clipboardData?.files[0];
      if (file) latest.current(file);
    };
    window.addEventListener("paste", take);
    return () => window.removeEventListener("paste", take);
  }, [paste]);
  return (
    <label
      className={`tool-drop${over ? " over" : ""}`}
      aria-busy={!!busy}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        const file = event.dataTransfer.files[0];
        if (file && !busy) onFile(file);
      }}
    >
      <input
        type="file"
        accept={accept}
        disabled={!!busy}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
      <img src={cutoutOf(art)} alt="" />
      <strong>{busy ?? title}</strong>
      {!busy && <span>{children}</span>}
    </label>
  );
}

/** Guarda no navegador o que a pessoa preencheu. `read` confere o que estava guardado. */
export function useKept<Value>(key: string, read: (raw: unknown) => Value): [Value, (change: Value | ((before: Value) => Value)) => void] {
  const [value, setValue] = useState<Value>(() => {
    try {
      return read(JSON.parse(localStorage.getItem(key) ?? "null"));
    } catch {
      return read(null);
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Navegador sem espaço ou em modo privado: vale só enquanto a tela está aberta.
    }
  }, [key, value]);
  return [value, setValue];
}
