import { hashKey, type QueryKey } from "@tanstack/react-query";
import { useLocation } from "react-router-dom";
import { useAuthStore } from "../state/auth-store";

/**
 * Painel próprio (/painel): as telas de gestão do admin, com os dados de quem está logado. A API
 * serve essas rotas no prefixo /painel; o resto do site (carrinho, vitrine) segue na loja.
 */
export const PANEL_BASE = "/painel";

const PANEL_ROUTES =
  /^\/(admin\/reports|assets|expense-categories|expenses|filaments|media|print-jobs|printers|product-categories|products|purchase-orders|recurring-expenses|settings|suppliers|supplies)(\/|$|\?)/;

function isPanelPath(pathname: string): boolean {
  return pathname === PANEL_BASE || pathname.startsWith(`${PANEL_BASE}/`);
}

export function inPanel(): boolean {
  return isPanelPath(window.location.pathname);
}

export function useInPanel(): boolean {
  return isPanelPath(useLocation().pathname);
}

/** Caminho da API para a tela atual. */
export function panelUrl(url: string): string {
  return inPanel() && PANEL_ROUTES.test(url) ? PANEL_BASE + url : url;
}

/** Separa o cache do painel do da loja: as duas usam as mesmas chaves, como ["products"]. */
export function scopedQueryHash(key: QueryKey): string {
  const scope = inPanel() ? `painel:${useAuthStore.getState().user?.id}` : "loja";
  return `${scope}|${hashKey(key)}`;
}
