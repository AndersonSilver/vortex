import { useState } from "react";
import { Modal } from "../../components/Modal";
import { useToast } from "../../components/Toast";
import { useAdminCustomers, useGrantCredits, type CustomerRow } from "../../hooks/useAdmin";
import { extractErrorMessage } from "../../lib/api-client";
import { brl } from "../../lib/format";

function CreditsForm({ customer, onClose }: { customer: CustomerRow; onClose: () => void }) {
  const grant = useGrantCredits();
  const { showToast } = useToast();
  const [amount, setAmount] = useState("10");
  const [note, setNote] = useState("");
  const value = Number(amount);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    grant.mutate(
      { userId: customer.id, amount: value, note },
      {
        onSuccess: ({ balance }) => {
          showToast(`${customer.name} agora tem ${balance === 1 ? "1 crédito" : `${balance} créditos`}.`, "success");
          onClose();
        },
        onError: (error) => showToast(extractErrorMessage(error, "Não foi possível mudar os créditos."), "error"),
      },
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      <p style={{ color: "var(--text-muted)", marginBottom: "1rem", lineHeight: 1.6 }}>
        {customer.name} tem {customer.credits === 1 ? "1 crédito" : `${customer.credits} créditos`}. Use número negativo para tirar.
      </p>
      <div className="form-group">
        <label htmlFor="credits-amount">Quantos créditos</label>
        <input id="credits-amount" className="admin-input" type="number" step={1} min={-1000} max={1000} value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus required />
      </div>
      <div className="form-group">
        <label htmlFor="credits-note">Motivo (aparece no extrato da pessoa)</label>
        <input id="credits-note" className="admin-input" maxLength={200} value={note} placeholder="Ex.: pacote de 10 pago por Pix" onChange={(e) => setNote(e.target.value)} />
      </div>
      <button className="btn-primary" type="submit" disabled={grant.isPending || !Number.isInteger(value) || value === 0}>
        {value < 0 ? "Tirar créditos" : "Dar créditos"}
      </button>
    </form>
  );
}

export function AdminCustomersPage() {
  const { data: customers = [], isLoading } = useAdminCustomers();
  const [chosen, setChosen] = useState<CustomerRow | null>(null);

  return (
    <div>
      <div className="admin-header">
        <h1>Clientes</h1>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Nome</th>
              <th>E-mail</th>
              <th>Pedidos</th>
              <th>Total Gasto</th>
              <th>Créditos</th>
              <th>Cadastro</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={6} style={{ color: "var(--text-muted)" }}>
                  Carregando...
                </td>
              </tr>
            ) : (
              customers.map((c) => (
                <tr key={c.id}>
                  <td>
                    <strong>{c.name}</strong>
                  </td>
                  <td style={{ color: "var(--text-muted)" }}>{c.email}</td>
                  <td>
                    <span style={{ fontFamily: "Orbitron, monospace", color: "var(--purple)" }}>{c.ordersCount}</span>
                  </td>
                  <td>
                    <strong>{brl(c.totalSpent)}</strong>
                  </td>
                  <td>
                    <button type="button" className="btn-ghost" title="Dar ou tirar créditos do estúdio" onClick={() => setChosen(c)}>
                      {c.credits} 🪙
                    </button>
                  </td>
                  <td style={{ color: "var(--text-muted)", fontSize: ".82rem" }}>
                    {new Date(c.createdAt).toLocaleDateString("pt-BR")}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <Modal open={chosen !== null} onClose={() => setChosen(null)} title="Créditos do estúdio">
        {chosen && <CreditsForm customer={chosen} onClose={() => setChosen(null)} />}
      </Modal>
    </div>
  );
}
