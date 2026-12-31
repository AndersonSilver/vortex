import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuthStore, useHasPanel, useIsAdmin, useIsConsignado } from "../state/auth-store";
import { useMe } from "../hooks/useAuth";
import { PANEL_BASE } from "../lib/panel";
import { useCartCount } from "../hooks/useCart";
import { Logo } from "./Logo";

/** Início e telas do estúdio: ele põe o próprio menu no meio da barra (`StudioShell`). */
const STUDIO = /^\/($|personalizados|colecoes|oficina|estante|planos|creditos|volta-as-aulas)(\/|$)/;

export function Navbar() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const isAdmin = useIsAdmin();
  const isConsignado = useIsConsignado();
  const hasPanel = useHasPanel();
  useMe();
  const cartCount = useCartCount();
  const inStudio = STUDIO.test(useLocation().pathname);

  return (
    <nav className={inStudio ? "app-nav in-studio" : "app-nav"}>
      <Link to="/" className="nav-logo">
        <Logo />
      </Link>
      {!inStudio && (
        <div className="nav-links">
          <Link to="/">Início</Link>
          <a href="/#catalog">Catálogo</a>
          <a href="/#custom">Personalizado</a>
          <a href="/#how">Como funciona</a>
          <Link to="/personalizados">Estúdio 3D</Link>
          <Link to="/planos">Planos</Link>
        </div>
      )}
      <div className="nav-actions">
        {user ? (
          <>
            <Link to="/conta" className="btn-ghost nav-greeting">
              <span className="nav-greeting-icon" aria-hidden="true">
                👤
              </span>
              <span className="nav-text">Olá, {user.name.split(" ")[0]}</span>
            </Link>
            <button
              className="btn-ghost"
              onClick={() => {
                logout();
                navigate("/");
              }}
            >
              Sair
            </button>
          </>
        ) : (
          <Link to="/entrar" className="btn-ghost">
            Entrar
          </Link>
        )}
        {(!inStudio || cartCount > 0) && (
          <button className="cart-btn" onClick={() => navigate("/carrinho")}>
            🛒 <span className="nav-text">Carrinho</span> <span className="cart-badge">{cartCount}</span>
          </button>
        )}
        {isAdmin && (
          <button className="btn-admin" onClick={() => navigate("/admin")}>
            ⚡ <span className="nav-text">Admin</span>
          </button>
        )}
        {hasPanel && !isAdmin && (
          <button className="btn-admin" onClick={() => navigate(PANEL_BASE)}>
            ⚡ <span className="nav-text">Meu painel</span>
          </button>
        )}
        {isConsignado && (
          <button className="btn-admin" onClick={() => navigate("/consignado")}>
            🏪 <span className="nav-text">Minha loja</span>
          </button>
        )}
      </div>
    </nav>
  );
}
