import { useState } from "react";
import {
  PERSONALIZATION_COLOR_FINISHES,
  PERSONALIZATION_COLOR_FINISH_LABELS,
  type PersonalizationColorDTO,
  type PersonalizationColorFinish,
} from "@vortex/shared";
import {
  useDeletePersonalizationColor,
  usePersonalizationColors,
  useSavePersonalizationColor,
} from "../../../hooks/usePersonalization";
import { Modal } from "../../../components/Modal";
import { useToast } from "../../../components/Toast";
import { extractErrorMessage } from "../../../lib/api-client";

interface ColorForm {
  id?: string;
  name: string;
  hex: string;
  finish: PersonalizationColorFinish;
  active: boolean;
  sortOrder: string;
}

const EMPTY: ColorForm = { name: "", hex: "#7B3FE4", finish: "solid", active: true, sortOrder: "0" };

export function ColorsTab() {
  const { data: colors = [], isLoading } = usePersonalizationColors(true);
  const saveColor = useSavePersonalizationColor();
  const deleteColor = useDeletePersonalizationColor();
  const { showToast } = useToast();
  const [form, setForm] = useState<ColorForm | null>(null);

  function edit(color: PersonalizationColorDTO) {
    setForm({ ...color, sortOrder: String(color.sortOrder) });
  }

  function save(target: ColorForm, done?: () => void) {
    saveColor.mutate(
      {
        id: target.id,
        input: {
          name: target.name,
          hex: target.hex,
          finish: target.finish,
          active: target.active,
          sortOrder: parseInt(target.sortOrder, 10) || 0,
        },
      },
      {
        onSuccess: () => {
          showToast("Cor salva.", "success");
          done?.();
        },
        onError: (error) => showToast(extractErrorMessage(error, "Não foi possível salvar a cor."), "error"),
      },
    );
  }

  function remove(color: PersonalizationColorDTO) {
    if (!window.confirm(`Excluir a cor ${color.name}?`)) return;
    deleteColor.mutate(color.id, {
      onSuccess: () => showToast("Cor excluída.", "success"),
      onError: (error) => showToast(extractErrorMessage(error, "Não foi possível excluir a cor."), "error"),
    });
  }

  return (
    <div>
      <div className="pz-tab-head">
        <p>Paleta de filamentos. Cada modelo escolhe quais destas cores aparecem na bancada.</p>
        <button className="btn-primary" onClick={() => setForm(EMPTY)}>
          + Nova cor
        </button>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Cor</th>
              <th>Código</th>
              <th>Acabamento</th>
              <th>Ordem</th>
              <th>Status</th>
              <th>Ações</th>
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
              colors.map((color) => (
                <tr key={color.id}>
                  <td>
                    <span className="pz-color-name">
                      <span className={`pz-swatch pz-swatch-${color.finish}`} style={{ background: color.hex }} />
                      <strong>{color.name}</strong>
                    </span>
                  </td>
                  <td>
                    <code>{color.hex.toUpperCase()}</code>
                  </td>
                  <td>{PERSONALIZATION_COLOR_FINISH_LABELS[color.finish]}</td>
                  <td>{color.sortOrder}</td>
                  <td>
                    <span className={`status-badge ${color.active ? "status-active" : "status-inactive"}`}>
                      {color.active ? "Ativa" : "Inativa"}
                    </span>
                  </td>
                  <td>
                    <button className="action-btn" onClick={() => edit(color)}>
                      ✏️ Editar
                    </button>
                    <button
                      className="action-btn"
                      onClick={() => save({ ...color, sortOrder: String(color.sortOrder), active: !color.active })}
                    >
                      {color.active ? "⏸ Pausar" : "▶ Ativar"}
                    </button>
                    <button className="action-btn danger" onClick={() => remove(color)}>
                      🗑
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? "🎨 Editar cor" : "🎨 Nova cor"}>
        {form && (
          <>
            <div className="form-group">
              <label>Nome</label>
              <input
                className="admin-input"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Dourado"
              />
            </div>
            <div className="form-grid">
              <div className="form-group">
                <label>Cor</label>
                <div className="pz-color-input">
                  <input
                    type="color"
                    value={form.hex}
                    onChange={(e) => setForm({ ...form, hex: e.target.value })}
                    aria-label="Escolher cor"
                  />
                  <input
                    className="admin-input"
                    value={form.hex}
                    onChange={(e) => setForm({ ...form, hex: e.target.value })}
                    placeholder="#D4AF37"
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Acabamento</label>
                <select
                  className="admin-select"
                  value={form.finish}
                  onChange={(e) => setForm({ ...form, finish: e.target.value as PersonalizationColorFinish })}
                >
                  {PERSONALIZATION_COLOR_FINISHES.map((finish) => (
                    <option key={finish} value={finish}>
                      {PERSONALIZATION_COLOR_FINISH_LABELS[finish]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Ordem na lista</label>
                <input
                  className="admin-input"
                  type="number"
                  value={form.sortOrder}
                  onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                />
              </div>
              <label className="pz-check">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm({ ...form, active: e.target.checked })}
                />
                Ativa
              </label>
            </div>
            <button
              className="btn-primary"
              style={{ width: "100%", marginTop: "1rem" }}
              disabled={saveColor.isPending}
              onClick={() => save(form, () => setForm(null))}
            >
              💾 Salvar cor
            </button>
          </>
        )}
      </Modal>
    </div>
  );
}
