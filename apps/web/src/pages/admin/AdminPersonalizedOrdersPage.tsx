import { useMemo, useState } from "react";
import {
  PERSONALIZED_ORDER_STATUSES,
  PERSONALIZED_ORDER_STATUS_LABELS,
  type PersonalizedOrderDTO,
  type PersonalizedOrderStatus,
} from "@vortex/shared";
import {
  useDeletePersonalizedOrder,
  usePersonalizedOrders,
  useUpdatePersonalizedOrder,
} from "../../hooks/usePersonalization";
import { Modal } from "../../components/Modal";
import { useToast } from "../../components/Toast";
import { Preview25D } from "../../components/personalizer/Preview25D";
import { extractErrorMessage } from "../../lib/api-client";
import { brl } from "../../lib/format";
import { buildWhatsAppMessage, cssFontFamily } from "../../lib/personalization";

/** Reaproveita as cores de status que o painel de pedidos já tem. */
const STATUS_CLASS: Record<PersonalizedOrderStatus, string> = {
  new: "status-pending",
  in_contact: "status-printing",
  confirmed: "status-shipped",
  producing: "status-printing",
  done: "status-delivered",
  cancelled: "status-cancelled",
};

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

const textOf = (order: PersonalizedOrderDTO) =>
  order.texts
    .filter((text) => text.value !== "")
    .map((text) => text.value)
    .join(" / ");

/** Encomendas geradas no personalizador: o que cada cliente montou antes de chamar no WhatsApp. */
export function AdminPersonalizedOrdersPage() {
  const { data: orders = [], isLoading } = usePersonalizedOrders();
  const updateOrder = useUpdatePersonalizedOrder();
  const deleteOrder = useDeletePersonalizedOrder();
  const { showToast } = useToast();

  const [filter, setFilter] = useState<PersonalizedOrderStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [notes, setNotes] = useState("");

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const order of orders) map.set(order.status, (map.get(order.status) ?? 0) + 1);
    return map;
  }, [orders]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return orders.filter(
      (order) =>
        (filter === "all" || order.status === filter) &&
        (term === "" ||
          `${order.code} ${order.productName} ${textOf(order)}`.toLowerCase().includes(term)),
    );
  }, [orders, filter, search]);

  const unseen = orders.filter((order) => !order.viewedAt).length;
  const open = orders.find((order) => order.id === openId) ?? null;

  function update(id: string, input: Parameters<typeof updateOrder.mutate>[0]["input"], message?: string) {
    updateOrder.mutate(
      { id, input },
      {
        onSuccess: () => message && showToast(message, "success"),
        onError: (error) => showToast(extractErrorMessage(error, "Não foi possível atualizar a encomenda."), "error"),
      },
    );
  }

  function openOrder(order: PersonalizedOrderDTO) {
    setOpenId(order.id);
    setNotes(order.notes ?? "");
    if (!order.viewedAt) update(order.id, { viewed: true });
  }

  function remove(order: PersonalizedOrderDTO) {
    if (!window.confirm(`Excluir a encomenda ${order.code}? Não dá para desfazer.`)) return;
    deleteOrder.mutate(order.id, {
      onSuccess: () => {
        setOpenId(null);
        showToast("Encomenda excluída.", "success");
      },
      onError: (error) => showToast(extractErrorMessage(error, "Não foi possível excluir a encomenda."), "error"),
    });
  }

  async function copySummary(order: PersonalizedOrderDTO) {
    try {
      await navigator.clipboard.writeText(buildWhatsAppMessage(order));
      showToast("Resumo copiado.", "success");
    } catch {
      showToast("O navegador não deixou copiar.", "error");
    }
  }

  return (
    <div>
      <div className="admin-header">
        <h1>Encomendas personalizadas</h1>
        <div className="search-wrap" style={{ flex: "1 1 260px" }}>
          <span className="search-icon">🔍</span>
          <input
            placeholder="Buscar por código, produto ou texto..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>
      <p className="pz-orders-hint">
        Cada linha é um cliente que montou a peça e tocou em “Encomendar no WhatsApp”. O código vem na mensagem
        dele.{unseen > 0 && <strong> {unseen} ainda sem abrir.</strong>}
      </p>

      <div className="tabs">
        <button className={`tab-btn${filter === "all" ? " active" : ""}`} onClick={() => setFilter("all")}>
          Todas ({orders.length})
        </button>
        {PERSONALIZED_ORDER_STATUSES.map((status) => (
          <button
            key={status}
            className={`tab-btn${filter === status ? " active" : ""}`}
            onClick={() => setFilter(status)}
          >
            {PERSONALIZED_ORDER_STATUS_LABELS[status]} ({counts.get(status) ?? 0})
          </button>
        ))}
      </div>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Código</th>
              <th>Data</th>
              <th>Produto</th>
              <th>Texto</th>
              <th>Cor</th>
              <th>Valor</th>
              <th>Status</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={8} style={{ color: "var(--text-muted)" }}>
                  Carregando...
                </td>
              </tr>
            ) : visible.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ color: "var(--text-muted)" }}>
                  {orders.length === 0
                    ? "Nenhuma encomenda ainda. Elas aparecem aqui quando um cliente encomenda pelo site."
                    : "Nenhuma encomenda com esse filtro."}
                </td>
              </tr>
            ) : (
              visible.map((order) => (
                <tr key={order.id}>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <strong>{order.code}</strong>
                    {!order.viewedAt && <span className="pz-new-badge">NOVO</span>}
                  </td>
                  <td style={{ fontSize: ".82rem", whiteSpace: "nowrap" }}>{dateTime(order.createdAt)}</td>
                  <td>
                    {order.productName}
                    <span className="pz-order-sub">{order.sizeLabel ?? "Tamanho único"}</span>
                  </td>
                  <td>
                    <span
                      className="pz-order-text"
                      style={{ fontFamily: order.fontFileUrl ? cssFontFamily(order.fontFileUrl) : undefined }}
                    >
                      {textOf(order)}
                    </span>
                    <span className="pz-order-sub">{order.fontName}</span>
                  </td>
                  <td>
                    <span className="pz-color-name">
                      <span className={`pz-swatch pz-swatch-${order.colorFinish}`} style={{ background: order.colorHex }} />
                      {order.colorName}
                    </span>
                  </td>
                  <td>
                    <strong>{brl(order.price)}</strong>
                  </td>
                  <td>
                    <span className={`status-badge ${STATUS_CLASS[order.status]}`}>
                      {PERSONALIZED_ORDER_STATUS_LABELS[order.status]}
                    </span>
                  </td>
                  <td>
                    <button className="action-btn" style={{ whiteSpace: "nowrap" }} onClick={() => openOrder(order)}>
                      👁 Abrir
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal open={!!open} onClose={() => setOpenId(null)} title={open ? `Encomenda ${open.code}` : ""} size="lg">
        {open && (
          <>
            {open.fontFileUrl && (
              <div className="pz-order-preview">
                <Preview25D
                  state={{
                    template: open.previewTemplate,
                    lines: open.texts.map((text) => text.value),
                    fontUrl: open.fontFileUrl,
                    colorHex: open.colorHex,
                    finish: open.colorFinish,
                  }}
                />
              </div>
            )}
            <dl className="pz-order-details">
              <div>
                <dt>Produto</dt>
                <dd>{open.productName}</dd>
              </div>
              {open.texts.map((text) => (
                <div key={text.label}>
                  <dt>{text.label}</dt>
                  <dd>{text.value || "—"}</dd>
                </div>
              ))}
              <div>
                <dt>Fonte</dt>
                <dd>{open.fontName}</dd>
              </div>
              <div>
                <dt>Cor</dt>
                <dd>
                  <span className="pz-color-name">
                    <span className={`pz-swatch pz-swatch-${open.colorFinish}`} style={{ background: open.colorHex }} />
                    {open.colorName}
                  </span>
                </dd>
              </div>
              <div>
                <dt>Tamanho</dt>
                <dd>{open.sizeLabel ?? "Único"}</dd>
              </div>
              <div>
                <dt>Adicionais</dt>
                <dd>
                  {open.options.length
                    ? open.options.map((option) => `${option.label} (+ ${brl(option.price)})`).join(", ")
                    : "Nenhum"}
                </dd>
              </div>
              <div>
                <dt>Valor</dt>
                <dd>
                  <strong>{brl(open.price)}</strong>
                </dd>
              </div>
              <div>
                <dt>Recebida em</dt>
                <dd>{dateTime(open.createdAt)}</dd>
              </div>
            </dl>

            <div className="form-grid">
              <div className="form-group">
                <label>Status</label>
                <select
                  className="admin-select"
                  value={open.status}
                  onChange={(e) =>
                    update(open.id, { status: e.target.value as PersonalizedOrderStatus }, "Status atualizado.")
                  }
                >
                  {PERSONALIZED_ORDER_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {PERSONALIZED_ORDER_STATUS_LABELS[status]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="form-group">
              <label>Anotações (só você vê)</label>
              <textarea
                className="admin-textarea"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Nome e telefone do cliente, combinado de entrega, sinal pago..."
              />
            </div>
            <div className="pz-order-actions">
              <button
                className="btn-primary"
                disabled={updateOrder.isPending || notes === (open.notes ?? "")}
                onClick={() => update(open.id, { notes }, "Anotações salvas.")}
              >
                💾 Salvar anotações
              </button>
              <button className="btn-outline" onClick={() => copySummary(open)}>
                📋 Copiar resumo
              </button>
              <button className="action-btn danger" onClick={() => remove(open)}>
                🗑 Excluir
              </button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
