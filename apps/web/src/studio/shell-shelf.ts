/**
 * A malha que alguém já esculpiu vem pronta do servidor em vez de ser calculada de novo aqui: uma caneca
 * abre em um ou dois segundos. Sem ela, ou sem resposta, a conta é feita no próprio navegador.
 */
import { API_URL } from "../lib/api-client";
import { keepShellsOn } from "./sculptor";
import { openView } from "./shell-view";

/** O servidor responde na hora se tem ou não. Passou disto, compensa começar a esculpir. */
const PATIENCE_MS = 4000;

let misses = 0;
const listeners = new Set<() => void>();
/** Sobe a cada malha que o servidor não tinha. */
export const shelfMisses = () => misses;
export const onShelfMiss = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** O nome da malha no servidor. */
async function nameOf(id: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(id));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

keepShellsOn({
  get: async (id) => {
    const patience = new AbortController();
    const timer = setTimeout(() => patience.abort(), PATIENCE_MS);
    try {
      const answer = await fetch(`${API_URL}/studio/shells/${await nameOf(id)}`, { signal: patience.signal });
      // Começou a chegar: aí vale esperar, mesmo em rede lenta.
      clearTimeout(timer);
      if (answer.status === 204) {
        misses++;
        listeners.forEach((listener) => listener());
      }
      return answer.status === 200 ? await openView(await answer.arrayBuffer()) : null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  },
});
