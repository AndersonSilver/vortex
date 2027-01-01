/** O que as quatro telas do estúdio têm em comum: índice ao lado, cards na mesma superfície e a peça em 3D ao apontar. */
import { useEffect, useRef, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { calm, useSeen } from "./motion";
import type { Turntable } from "./turntable";
import "./gallery.css";

export const searchable = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/-/g, " ")
    .toLowerCase();

/** Cada palavra da busca aparece em algum lugar do texto, em qualquer ordem; no plural também vale. `text` já vem de `searchable`. */
export const hits = (text: string, search: string) =>
  searchable(search)
    .split(/\s+/)
    .every((word) => text.includes(word.length > 3 ? word.replace(/s$/, "") : word));

// ---- Índice ----

export interface IndexLine {
  to: string;
  label: string;
  count?: number;
  current?: boolean;
  /** Aparecem quando a linha, ou uma delas, está aberta. */
  inner?: IndexLine[];
}

export function SideIndex({ lines, label }: { lines: IndexLine[]; label: string }) {
  const nav = useRef<HTMLElement>(null);
  const here = lines.map(({ current, inner }) => `${current}${inner?.some((line) => line.current)}`).join();
  // Em tela estreita o índice é uma faixa: a linha aberta vem para o meio.
  useEffect(() => {
    const at = nav.current?.querySelector<HTMLElement>(".open > a, :scope > div > a[aria-current]");
    if (at) nav.current!.scrollLeft = at.offsetLeft - (nav.current!.clientWidth - at.offsetWidth) / 2;
  }, [here]);
  const line = ({ to, label: name, count, current }: IndexLine, hidden = false) => (
    <Link key={to} to={to} aria-current={current ? "page" : undefined} tabIndex={hidden ? -1 : undefined}>
      {name}
      {count !== undefined && <span>{count}</span>}
    </Link>
  );
  return (
    <nav ref={nav} className="ct-index" aria-label={label}>
      {lines.map((item) => {
        const open = !!item.inner && (!!item.current || item.inner.some(({ current }) => current));
        return (
          <div key={item.to} className={open ? "open" : ""}>
            {line(item)}
            {item.inner && (
              <div className="ct-index-in">
                <div>{item.inner.map((inside) => line(inside, !open))}</div>
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}

// ---- A peça de verdade no card ----

type Show = (table: Turntable, host: HTMLElement) => Promise<boolean>;

/** O prato dos cards é um só na página; o 3D só baixa quando alguém aponta para o primeiro. */
let table: Promise<Turntable> | undefined;
const sharedTable = () => (table ??= import("./turntable").then((module) => new module.Turntable()));

/** Apontou para o card: a foto dá lugar à peça em 3D, que acompanha o mouse. */
function useTurntable(show: Show | undefined) {
  const art = useRef<HTMLSpanElement>(null);
  const timer = useRef(0);
  const live = useRef<Turntable | null>(null);
  const leave = () => {
    window.clearTimeout(timer.current);
    art.current?.classList.remove("live");
    live.current?.clear();
    live.current = null;
  };
  useEffect(() => leave, []);
  if (!show) return { art };
  return {
    art,
    onPointerEnter: (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || calm()) return;
      timer.current = window.setTimeout(async () => {
        try {
          const turntable = await sharedTable();
          const host = art.current;
          if (!host?.closest(".ct-card")?.matches(":hover")) return;
          live.current = turntable;
          if (await show(turntable, host)) host.classList.add("live");
        } catch {
          // Sem WebGL ou sem a letra: o card fica com a foto.
        }
      }, 160);
    },
    onPointerMove: (event: PointerEvent) => {
      if (live.current && art.current) live.current.face(event, art.current);
    },
    onPointerLeave: leave,
  };
}

// ---- Cards ----

interface TileProps {
  /** Sem endereço, o card é um botão. */
  to?: string;
  state?: unknown;
  title: string;
  sub?: ReactNode;
  hint?: string;
  index?: number;
  className?: string;
  artClass?: string;
  show?: Show;
  onClick?: (event: MouseEvent<HTMLElement>) => void;
  children: ReactNode;
}

export function Tile({ to, state, title, sub, hint, index = 0, className = "", artClass = "", show, onClick, children }: TileProps) {
  const { art, ...pointer } = useTurntable(show);
  const shared = { className: `ct-card ${className}`, title: hint, style: { "--i": index % 12 } as CSSProperties, onClick, ...pointer };
  const inside = (
    <>
      <span ref={art} className={`ct-art ${artClass}`}>
        {children}
      </span>
      <strong>{title}</strong>
      {sub && <span className="ct-sub">{sub}</span>}
    </>
  );
  return to ? (
    <Link to={to} state={state} {...shared}>
      {inside}
    </Link>
  ) : (
    <button type="button" {...shared}>
      {inside}
    </button>
  );
}

export const Picture = ({ src }: { src: string | undefined }) => (src ? <img src={src} alt="" loading="lazy" decoding="async" draggable={false} /> : null);

export function Grid({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useSeen<HTMLDivElement>();
  return (
    <div ref={ref} className={`ct-grid ${className}`}>
      {children}
    </div>
  );
}

/**
 * Na grade `mosaic`, quantos dos primeiros cards ocupam dois lugares para a última fileira fechar
 * certinho. O número muda com as colunas de cada largura de tela, daí as três classes.
 */
export function spanOf(index: number, total: number): string {
  const doubled = (columns: number) => (columns - (total % columns)) % columns;
  return [4, 3, 2].flatMap((columns) => (index < doubled(columns) && doubled(columns) <= total ? [`w${columns}`] : [])).join(" ");
}

/** Título de uma parte da tela, com o que fazer nela à direita. */
export function Section({ id, title, lead, action, children }: { id?: string; title: string; lead?: string; action?: { to: string; label: string }; children: ReactNode }) {
  return (
    <section className="ct-family" id={id}>
      <header>
        <h2>{title}</h2>
        {action && (
          <Link to={action.to} className="key-line">
            {action.label}
          </Link>
        )}
        {lead && <p>{lead}</p>}
      </header>
      {children}
    </section>
  );
}

/** O destaque da tela: a peça se imprime quando a página abre e vira para o mouse. `show` precisa ser estável. */
export function Premiere({ to, title, text, action, show, art: picture, onClick }: { to: string; title: string; text: string; action: string; show: Show | null; art: ReactNode; onClick?: (event: MouseEvent<HTMLElement>) => void }) {
  const art = useRef<HTMLSpanElement>(null);
  const own = useRef<Turntable | null>(null);
  useEffect(() => {
    if (!show) return;
    let alive = true;
    void import("./turntable")
      .then(async ({ Turntable }) => {
        if (!alive || !art.current) return;
        const made = (own.current = new Turntable());
        if (await show(made, art.current)) art.current?.classList.add("live");
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      own.current?.dispose();
      own.current = null;
    };
  }, [show]);
  return (
    <Link to={to} className="ct-first" onClick={onClick} onPointerMove={(event) => event.pointerType === "mouse" && own.current?.face(event, event.currentTarget)} onPointerLeave={() => own.current?.rest()}>
      <span ref={art} className="ct-art">
        {picture}
      </span>
      <span className="ct-first-text">
        <strong>{title}</strong>
        <span>{text}</span>
        <em className="key">{action}</em>
      </span>
    </Link>
  );
}
