import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuthStore, useHasPanel, useIsAdmin, useIsConsignado } from "../state/auth-store";
import { useMe } from "../hooks/useAuth";
import { PANEL_BASE } from "../lib/panel";
import { useCartCount } from "../hooks/useCart";
import { forgetDownloads } from "../studio/recent";
import { Logo } from "./Logo";

/** Os painéis têm menu próprio, na lateral. No resto do site, `StudioShell` põe o menu no meio da barra. */
const PANELS = /^\/(admin|painel|consignado)(\/|$)/;
/** Onde se compra peça pronta, o carrinho aparece mesmo vazio. */
const SHOP = /^\/(catalogo|produtos|carrinho)(\/|$)/;

export function Navbar() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const isAdmin = useIsAdmin();
  const isConsignado = useIsConsignado();
  const hasPanel = useHasPanel();
  useMe();
  const cartCount = useCartCount();
  const { pathname } = useLocation();

  return (
    <nav className={PANELS.test(pathname) ? "app-nav" : "app-nav in-studio"}>
      <Link to="/" className="nav-logo">
        <Logo />
      </Link>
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
                forgetDownloads();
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
        {(SHOP.test(pathname) || cartCount > 0) && (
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
