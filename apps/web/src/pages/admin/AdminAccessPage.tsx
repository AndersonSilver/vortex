import { useState } from "react";
import type { AccountAccessDTO } from "@vortex/shared";
import { useToast } from "../../components/Toast";
import { useAccountAccess, useChangeAccess, type AccessChange } from "../../hooks/useAdmin";
import { extractErrorMessage } from "../../lib/api-client";
import { useAuthStore } from "../../state/auth-store";

const CONFIRM: Record<AccessChange, ((name: string) => string) | null> = {
  "grant-panel": null,
  "revoke-panel": (name) => `Tirar o painel de ${name}? Os dados ficam guardados e voltam se você liberar de novo.`,
  "admin-to-panel": (name) =>
    `${name} deixa de ver os dados da loja e passa a ter um painel próprio, vazio. Vale em até 15 minutos. Continuar?`,
};

const DONE: Record<AccessChange, (name: string) => string> = {
  "grant-panel": (name) => `Painel liberado para ${name}.`,
  "revoke-panel": (name) => `${name} não abre mais o painel.`,
  "admin-to-panel": (name) => `${name} agora tem painel próprio.`,
};

function statusOf(account: AccountAccessDTO): { label: string; className: string } {
  if (account.role === "admin") return { label: "Admin da loja", className: "status-pending" };
  if (account.panelEnabledAt) return { label: "Painel próprio", className: "status-active" };
  return { label: "Sem painel", className: "status-inactive" };
}

/** Quem tem mais acesso primeiro; no resto fica a ordem da API, da conta mais nova para a mais velha. */
const weight = (account: AccountAccessDTO) => (account.role === "admin" ? 0 : account.panelEnabledAt ? 1 : 2);

export function AdminAccessPage() {
  const { data: accounts = [], isLoading } = useAccountAccess();
  const changeAccess = useChangeAccess();
  const myId = useAuthStore((s) => s.user?.id);
  const { showToast } = useToast();
  const [search, setSearch] = useState("");

  const term = search.trim().toLowerCase();
  const visible = accounts
    .filter((a) => !term || a.name.toLowerCase().includes(term) || a.email.toLowerCase().includes(term))
    .sort((a, b) => weight(a) - weight(b));

  function run(account: AccountAccessDTO, change: AccessChange) {
    const question = CONFIRM[change]?.(account.name);
    if (question && !window.confirm(question)) return;
    changeAccess.mutate(
      { id: account.id, change },
      {
        onSuccess: () => showToast(DONE[change](account.name), "success"),
        onError: (error) => showToast(extractErrorMessage(error, "Não foi possível mudar o acesso."), "error"),
      },
    );
  }

  function actionFor(account: AccountAccessDTO) {
    if (account.id === myId) return <span style={{ color: "var(--text-muted)" }}>Você</span>;
    const [change, label]: [AccessChange, string] =
      account.role === "admin"
        ? ["admin-to-panel", "Trocar por painel próprio"]
        : account.panelEnabledAt
          ? ["revoke-panel", "Tirar painel"]
          : ["grant-panel", "Liberar painel"];
    return (
      <button className="action-btn" disabled={changeAccess.isPending} onClick={() => run(account, change)}>
        {label}
      </button>
    );
  }

  return (
    <div>
      <div className="admin-header">
        <h1>Acessos</h1>
      </div>
      <p style={{ color: "var(--text-muted)", marginBottom: "1.2rem", maxWidth: "70ch" }}>
        Libere um painel próprio para quem você quiser. A pessoa cuida do estoque, da produção e das despesas dela e não
        vê nada da sua loja. Ela precisa ter conta no site: se não aparecer aqui, peça para se cadastrar primeiro.
      </p>
      <input
        className="admin-input"
        style={{ maxWidth: "420px", marginBottom: "1.2rem" }}
        type="search"
        placeholder="Buscar por nome ou e-mail"
        aria-label="Buscar conta"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Nome</th>
              <th>E-mail</th>
              <th>Acesso</th>
              <th>Liberado em</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {isLoading || visible.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ color: "var(--text-muted)" }}>
                  {isLoading ? "Carregando..." : "Nenhuma conta encontrada."}
                </td>
              </tr>
            ) : (
              visible.map((account) => {
                const status = statusOf(account);
                return (
                  <tr key={account.id}>
                    <td>
                      <strong>{account.name}</strong>
                    </td>
                    <td style={{ color: "var(--text-muted)" }}>{account.email}</td>
                    <td>
                      <span className={`status-badge ${status.className}`}>{status.label}</span>
                    </td>
                    <td style={{ color: "var(--text-muted)", fontSize: ".82rem" }}>
                      {account.panelEnabledAt ? new Date(account.panelEnabledAt).toLocaleDateString("pt-BR") : "—"}
                    </td>
                    <td>{actionFor(account)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
