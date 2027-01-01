/**
 * A tela de entrar e a de criar conta. De um lado uma peça sendo impressa, do outro o formulário. Quem veio de
 * uma bancada vê a peça em que estava.
 */
import { useEffect, useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { usePersonalizedProducts } from "../../hooks/usePersonalization";
import { useStoreSettings } from "../../hooks/useSettings";
import { API_URL } from "../../lib/api-client";
import { keepReturn, leftPiece, returnPath, type LeftPiece } from "../../lib/return-to";
import { pieceOf } from "../../studio/catalog";
import { Rising } from "../../studio/Rising";
import "./auth.css";

/** As peças que se revezam para quem chega sem nenhuma na mão. */
const SHOW = ["caneca-moletom", "vaso-basalto", "caneca-barril", "caneca-com-alca"];
const TURN_MS = 7000;

function Stage({ slug, own }: { slug: string | null; own: LeftPiece | null }) {
  const { data: products } = usePersonalizedProducts();
  const [turn, setTurn] = useState(0);
  const fixed = own !== null || slug !== null;
  const show = slug ? [slug] : SHOW;
  useEffect(() => {
    if (fixed || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setTurn((now) => now + 1), TURN_MS);
    return () => clearInterval(timer);
  }, [fixed]);
  const at = turn % show.length;
  // A que sai, a da vez e a próxima, que já vem carregando a imagem.
  const turns = fixed ? [0] : [turn - 1, turn, turn + 1].filter((one) => one >= 0);
  return (
    <aside className="au-stage" aria-hidden="true">
      {turns.map((one) => (
        <div key={one} className={one === turn ? "au-piece on" : "au-piece"}>
          <Rising images={[own?.image ?? pieceOf(show[one % show.length])!]} />
        </div>
      ))}
      <div className="au-plaque">
        <strong key={turn}>{own?.title ?? products?.find((product) => product.slug === show[at])?.name ?? "\u00a0"}</strong>
        {fixed ? (
          <span>O seu desenho continua guardado neste navegador.</span>
        ) : (
          <ol>
            {show.map((piece, i) => (
              <li key={piece + (i === at ? turn : "")} className={i < at ? "past" : i === at ? "on" : ""} />
            ))}
          </ol>
        )}
      </div>
    </aside>
  );
}

const GOOGLE = (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

export interface AuthScreenProps {
  title: string;
  /** Com a pessoa vindo de um modelo, `piece` é o nome dele. `download`: ela clicou em baixar. `free`: conta nova não paga pelo primeiro arquivo. */
  lead: (piece: string | null, download: boolean, free: boolean) => string;
  google: string;
  action: string;
  busy: boolean;
  error: string | null;
  onSubmit: () => void;
  /** O convite para a outra tela. */
  other: { ask: string; label: string; to: string };
  children: ReactNode;
}

export function AuthScreen({ title, lead, google, action, busy, error, onSubmit, other, children }: AuthScreenProps) {
  const [query] = useSearchParams();
  // Antes de desenhar: o palco já nasce com a peça certa.
  const [back] = useState(() => {
    keepReturn(query);
    return returnPath();
  });
  const [own] = useState(() => leftPiece(back));
  const { data: products } = usePersonalizedProducts();
  const { data: settings } = useStoreSettings();
  const slug = back?.match(/^\/personalizados\/([\w-]+)(?:\?|$)/)?.[1] ?? null;
  const known = slug && pieceOf(slug) ? slug : null;
  const piece = own?.title ?? products?.find((product) => product.slug === known)?.name ?? null;
  return (
    <div className="au">
      <Stage slug={known} own={own} />
      <section className="au-side">
        <div className="au-form">
          <h1>{title}</h1>
          <p className="au-lead">{lead(piece, own !== null, own ? own.free === true : settings?.creditsEnabled === true)}</p>
          <button type="button" className="au-google" onClick={() => window.location.assign(`${API_URL}/auth/google`)}>
            {GOOGLE}
            {google}
          </button>
          <p className="au-or">
            <span>ou com e-mail</span>
          </p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (!busy) onSubmit();
            }}
          >
            {children}
            <p className="au-error" role="alert">
              {error}
            </p>
            <button type="submit" className="key au-go" aria-busy={busy} disabled={busy}>
              {busy ? "Um instante…" : action}
            </button>
          </form>
          <p className="au-other">
            {other.ask} <Link to={{ pathname: other.to, search: back ? `?voltar=${encodeURIComponent(back)}` : "" }}>{other.label}</Link>
          </p>
        </div>
      </section>
    </div>
  );
}

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> & { label: string; hint?: string; onChange: (value: string) => void };

/** Campo com rótulo. A senha ganha o botão de mostrar. */
export function AuthField({ label, hint, type = "text", onChange, ...rest }: FieldProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const secret = type === "password";
  return (
    <div className={secret ? "au-field secret" : "au-field"}>
      <label htmlFor={id}>{label}</label>
      <div>
        <input {...rest} id={id} type={secret && open ? "text" : type} aria-describedby={hint ? `${id}-hint` : undefined} onChange={(event) => onChange(event.target.value)} required />
        {secret && (
          <button type="button" aria-pressed={open} aria-label={open ? "Esconder a senha" : "Mostrar a senha"} onClick={() => setOpen(!open)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
              <circle cx="12" cy="12" r="2.8" />
              {!open && <path d="M4 20L20 4" />}
            </svg>
          </button>
        )}
      </div>
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}
