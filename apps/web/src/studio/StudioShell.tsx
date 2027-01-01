/** Moldura das telas do site, fora os painéis: o menu fica no meio da barra do site e, em tela estreita, flutua embaixo. */
import type { CSSProperties, ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useStudioAccount } from "./account";
import { Plate } from "./Plate";
import "./shell.css";

const icon = (children: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

const ITEMS = [
  { to: "/personalizados", label: "Modelos", art: icon(<><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" /><path d="M4 7.5l8 4.5 8-4.5M12 12v9" /></>) },
  { to: "/colecoes", label: "Coleções", art: icon(<><path d="M12 12c0-1.4 2.2-1.4 2.2.4 0 2.6-4.6 2.8-4.9-.5C9 7.6 15.8 6.8 17 11.6c1.3 5.4-7 8.4-11 4.4" /><circle cx="6.5" cy="7" r="1.6" /></>) },
  { to: "/estudio-ia", label: "Estúdio IA", art: icon(<><path d="M11 4l1.9 5.1L18 11l-5.1 1.9L11 18l-1.9-5.100L4 11l5.1-1.900z" /><path d="M18.5 15.500v5M16 18h5M18.5 3v3M17 4.500h3" /></>) },
  { to: "/oficina", label: "Oficina", art: icon(<path d="M14.6 6.4a4.2 4.2 0 0 1 5.3-1.2l-2.9 2.9.3 1.6 1.6.3 2.4-2.4a4.2 4.2 0 0 1-5.8 5.2L8.2 20.1a2.05 2.05 0 0 1-2.9-2.9l7.3-7.3a4.2 4.2 0 0 1 2-3.5z" />) },
  { to: "/estante", label: "Estante", art: icon(<><path d="M3 11h18M3 20.5h18M6 11V5.5h3.5V11M13 11l1.6-6 3.2.9L16.4 11M7 20.5V15h6v5.5" /></>) },
  { to: "/planos", label: "Planos", art: icon(<><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="2.6" /><path d="M12 3.5v5.9M19.4 16.2l-5.1-2.9M4.6 16.2l5.1-2.9" /></>) },
];

/** Na bancada, em tela estreita, o menu cobriria o botão de baixar. */
const BENCH = /^\/(personalizados|colecoes)\/./;

export function StudioShell() {
  const { pathname } = useLocation();
  const { data: account } = useStudioAccount();
  const credits = account && !account.exempt && (account.charging || account.balance > 0) ? account.balance : null;
  const at = ITEMS.findIndex(({ to }) => pathname.startsWith(to));
  return (
    <div className={`sh${BENCH.test(pathname) ? " sh-bench" : ""}`}>
      {!BENCH.test(pathname) && <Plate />}
      <nav className="sh-dock" aria-label="Principal">
        <div className={`sh-tabs${at < 0 ? " none" : ""}`} style={{ "--at": at, "--tabs": ITEMS.length } as CSSProperties}>
          {ITEMS.map(({ to, label, art }) => (
            <NavLink key={to} to={to}>
              {art}
              {label}
            </NavLink>
          ))}
        </div>
        {credits !== null && (
          <Link to="/planos" className="sh-credits">
            <strong>{credits}</strong> {credits === 1 ? "crédito" : "créditos"}
          </Link>
        )}
      </nav>
      <main className="sh-main">
        <Outlet />
      </main>
    </div>
  );
}
