/** Volta, depois do login, para a tela em que a pessoa estava. */
import type { UserDTO } from "@vortex/shared";
import { homePathFor } from "../state/auth-store";

const KEY = "vortex-voltar";

/** Só caminho deste site: um link de login não pode mandar a pessoa para outro lugar. */
const safe = (path: string | null): string | null => (path && /^\/(?![/\\])[\w\-./]*(\?[\w\-.=&%]*)?$/.test(path) ? path : null);

export const loginPath = (from: string) => `/entrar?voltar=${encodeURIComponent(from)}`;

/**
 * Guarda o destino. Fica na aba, porque o login com Google sai do site e volta sem ele no endereço.
 * Quem abre o login por outro caminho não herda o destino de antes.
 */
export function keepReturn(query: URLSearchParams) {
  const path = safe(query.get("voltar"));
  if (path) sessionStorage.setItem(KEY, path);
  else if (!query.has("googleError")) sessionStorage.removeItem(KEY);
}

/** O destino guardado, sem gastar. */
export const returnPath = (): string | null => safe(sessionStorage.getItem(KEY));

/** O destino guardado, uma vez só, ou a entrada de sempre. */
export function takeReturn(user: UserDTO): string {
  const path = returnPath();
  sessionStorage.removeItem(KEY);
  return path ?? homePathFor(user);
}
