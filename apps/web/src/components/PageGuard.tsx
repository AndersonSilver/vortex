import { Component, type ReactNode } from "react";

/** Espera de uma página: sempre no meio da tela e com movimento, para ninguém ver uma tela vazia. */
export function Waiting({ children }: { children: ReactNode }) {
  return (
    <div className="page-wait" role="status">
      <i aria-hidden="true" />
      {children}
    </div>
  );
}

const RELOADED = "vortex:recarregou";

/**
 * Cada página é um arquivo com nome próprio, e um deploy troca esses nomes: quem estava com a aba
 * aberta pede um arquivo que não existe mais. Recarregar resolve. Uma vez por minuto no máximo, para
 * não ficar em círculo quando o problema é a internet.
 */
export function reloadWhenStale() {
  window.addEventListener("vite:preloadError", (event) => {
    const last = Number(sessionStorage.getItem(RELOADED));
    if (Date.now() - last < 60_000) return;
    event.preventDefault();
    sessionStorage.setItem(RELOADED, String(Date.now()));
    window.location.reload();
  });
}

/** Erro numa página vira um aviso com saída, em vez de derrubar o site inteiro. `at`: o endereço; mudar de página tenta de novo. */
export class PageGuard extends Component<{ at: string; children: ReactNode }, { failedAt: string | null }> {
  state = { failedAt: null as string | null };

  static getDerivedStateFromProps({ at }: { at: string }, { failedAt }: { failedAt: string | null }) {
    return failedAt !== null && failedAt !== "" && failedAt !== at ? { failedAt: null } : null;
  }

  componentDidCatch(error: Error) {
    console.error(error);
    this.setState({ failedAt: this.props.at });
  }

  static getDerivedStateFromError() {
    return { failedAt: "" };
  }

  render() {
    if (this.state.failedAt === null) return this.props.children;
    return (
      <div className="page-wait" role="alert">
        <p>Esta página não abriu. O que você desenhou continua guardado.</p>
        <button type="button" className="btn-primary" onClick={() => window.location.reload()}>
          Tentar de novo
        </button>
      </div>
    );
  }
}
