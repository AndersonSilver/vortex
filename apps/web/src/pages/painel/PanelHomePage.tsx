import { Link } from "react-router-dom";
import { useExpenseSummary } from "../../hooks/useExpenses";
import { useFilaments } from "../../hooks/useFilaments";
import { usePrinters } from "../../hooks/usePrinters";
import { usePrintJobs } from "../../hooks/usePrintJobs";
import { useSupplies } from "../../hooks/useSupplies";
import { brl } from "../../lib/format";
import { useAuthStore } from "../../state/auth-store";

const FIRST_STEPS = [
  { to: "/painel/configuracoes", icon: "⚙️", title: "Seus custos", text: "Energia, hora de trabalho e margem que você quer." },
  { to: "/painel/producao", icon: "🏭", title: "Suas impressoras", text: "Cadastre as máquinas e monte a fila." },
  { to: "/painel/estoque", icon: "🧵", title: "Seus filamentos", text: "Rolo, cor, preço e quanto resta." },
  { to: "/painel/precificacao", icon: "🧮", title: "Preço da peça", text: "Calcule o custo e o preço de venda." },
];

function monthRange(): [string, string] {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const prefix = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
  return [`${prefix}-01`, `${prefix}-${pad(new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate())}`];
}

export function PanelHomePage() {
  const name = useAuthStore((s) => s.user?.name.split(" ")[0]);
  const { data: filaments = [] } = useFilaments();
  const { data: supplies = [] } = useSupplies();
  const { data: printers = [] } = usePrinters();
  const { data: jobs = [] } = usePrintJobs();
  const { data: expenses } = useExpenseSummary(...monthRange());

  const count = (status: string) => jobs.filter((job) => job.status === status).length;
  const low = [
    ...filaments
      .filter((f) => f.remainingWeightGrams <= f.lowStockThresholdGrams)
      .map((f) => ({ id: f.id, to: "/painel/estoque", name: `${f.brand} ${f.material} ${f.color}`, left: `${f.remainingWeightGrams} g` })),
    ...supplies
      .filter((s) => s.lowStock)
      .map((s) => ({ id: s.id, to: "/painel/insumos", name: s.name, left: `${s.quantityOnHand} ${s.unit}` })),
  ];
  const kpis = [
    { label: "Imprimindo agora", value: count("printing"), icon: "🖨️" },
    { label: "Na fila", value: count("queued"), icon: "⏳" },
    { label: "Impressoras", value: printers.length, icon: "🏭" },
    { label: "Gastos do mês", value: brl(expenses?.total ?? 0), icon: "💸" },
  ];

  return (
    <div>
      <div className="admin-header">
        <h1>Olá, {name}</h1>
        <span style={{ color: "var(--text-muted)", fontSize: ".85rem" }}>Seus dados ficam separados dos da loja</span>
      </div>
      <div className="kpi-grid">
        {kpis.map((kpi) => (
          <div className="kpi-card" key={kpi.label}>
            <div className="kpi-label">{kpi.label}</div>
            <div className="kpi-value">{kpi.value}</div>
            <div className="kpi-icon">{kpi.icon}</div>
          </div>
        ))}
      </div>

      {(printers.length === 0 || filaments.length === 0) && (
        <div className="panel-steps">
          {FIRST_STEPS.map((step) => (
            <Link to={step.to} className="panel-step" key={step.to}>
              <span>{step.icon}</span>
              <strong>{step.title}</strong>
              <small>{step.text}</small>
            </Link>
          ))}
        </div>
      )}

      <div className="admin-table-wrap">
        <div className="admin-table-header">
          <h3>Estoque baixo</h3>
        </div>
        {low.length === 0 ? (
          <p style={{ padding: "1.2rem 1.5rem", color: "var(--text-muted)" }}>Nada acabando por enquanto.</p>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Resta</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {low.map((item) => (
                <tr key={item.id}>
                  <td>{item.name}</td>
                  <td style={{ color: "var(--danger)" }}>{item.left}</td>
                  <td>
                    <Link to={item.to} className="action-btn">
                      Abrir
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
