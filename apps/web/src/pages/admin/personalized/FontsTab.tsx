import { useRef, useState } from "react";
import {
  PERSONALIZATION_FONT_STYLES,
  PERSONALIZATION_FONT_STYLE_LABELS,
  type PersonalizationFontDTO,
  type PersonalizationFontStyle,
} from "@vortex/shared";
import {
  useDeletePersonalizationFont,
  usePersonalizationFonts,
  useSavePersonalizationFont,
  useUploadPersonalizationFont,
} from "../../../hooks/usePersonalization";
import { Modal } from "../../../components/Modal";
import { useToast } from "../../../components/Toast";
import { extractErrorMessage } from "../../../lib/api-client";
import { cssFontFamily } from "../../../lib/personalization";

interface FontForm {
  id?: string;
  name: string;
  style: PersonalizationFontStyle;
  fileUrl: string;
  active: boolean;
  sortOrder: string;
}

const EMPTY: FontForm = { name: "", style: "cursiva", fileUrl: "", active: true, sortOrder: "0" };

const fileNameOf = (url: string) => decodeURIComponent(url.split("/").pop() ?? url);

export function FontsTab() {
  const { data: fonts = [], isLoading } = usePersonalizationFonts(true);
  const saveFont = useSavePersonalizationFont();
  const deleteFont = useDeletePersonalizationFont();
  const uploadFont = useUploadPersonalizationFont();
  const { showToast } = useToast();
  const [form, setForm] = useState<FontForm | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function save(target: FontForm, done?: () => void) {
    if (!target.fileUrl) {
      showToast("Envie o arquivo da fonte.", "error");
      return;
    }
    saveFont.mutate(
      {
        id: target.id,
        input: {
          name: target.name,
          style: target.style,
          fileUrl: target.fileUrl,
          active: target.active,
          sortOrder: parseInt(target.sortOrder, 10) || 0,
        },
      },
      {
        onSuccess: () => {
          showToast("Fonte salva.", "success");
          done?.();
        },
        onError: (error) => showToast(extractErrorMessage(error, "Não foi possível salvar a fonte."), "error"),
      },
    );
  }

  function remove(font: PersonalizationFontDTO) {
    if (!window.confirm(`Excluir a fonte ${font.name}?`)) return;
    deleteFont.mutate(font.id, {
      onSuccess: () => showToast("Fonte excluída.", "success"),
      onError: (error) => showToast(extractErrorMessage(error, "Não foi possível excluir a fonte."), "error"),
    });
  }

  function handleFile(file: File | undefined) {
    if (!file || !form) return;
    uploadFont.mutate(file, {
      onSuccess: (url) =>
        setForm((prev) =>
          prev ? { ...prev, fileUrl: url, name: prev.name || file.name.replace(/[-_]?Regular|\.(ttf|otf)$/gi, "") } : prev,
        ),
      onError: (error) => showToast(extractErrorMessage(error, "Não foi possível enviar a fonte."), "error"),
    });
  }

  return (
    <div>
      <div className="pz-tab-head">
        <p>
          Letras que o cliente pode escolher. Prefira fontes cheias: traço muito fino quebra na impressão.
        </p>
        <button className="btn-primary" onClick={() => setForm(EMPTY)}>
          + Nova fonte
        </button>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Fonte</th>
              <th>Amostra</th>
              <th>Estilo</th>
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
              fonts.map((font) => (
                <tr key={font.id}>
                  <td>
                    <strong>{font.name}</strong>
                  </td>
                  <td>
                    <span className="pz-font-sample" style={{ fontFamily: cssFontFamily(font.fileUrl) }}>
                      Maria & João 2027
                    </span>
                  </td>
                  <td>{PERSONALIZATION_FONT_STYLE_LABELS[font.style]}</td>
                  <td>{font.sortOrder}</td>
                  <td>
                    <span className={`status-badge ${font.active ? "status-active" : "status-inactive"}`}>
                      {font.active ? "Ativa" : "Inativa"}
                    </span>
                  </td>
                  <td>
                    <button
                      className="action-btn"
                      onClick={() => setForm({ ...font, sortOrder: String(font.sortOrder) })}
                    >
                      ✏️ Editar
                    </button>
                    <button
                      className="action-btn"
                      onClick={() => save({ ...font, sortOrder: String(font.sortOrder), active: !font.active })}
                    >
                      {font.active ? "⏸ Pausar" : "▶ Ativar"}
                    </button>
                    <button className="action-btn danger" onClick={() => remove(font)}>
                      🗑
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? "🔤 Editar fonte" : "🔤 Nova fonte"}>
        {form && (
          <>
            <div className="form-group">
              <label>Arquivo da fonte (TTF ou OTF)</label>
              <div className="upload-zone" style={{ padding: "1rem" }} onClick={() => fileInputRef.current?.click()}>
                {form.fileUrl ? (
                  <>
                    <div className="pz-font-sample" style={{ fontFamily: cssFontFamily(form.fileUrl), fontSize: "1.6rem" }}>
                      Maria & João
                    </div>
                    <div className="upload-text" style={{ marginTop: ".4rem", fontSize: ".78rem" }}>
                      {uploadFont.isPending ? "Enviando..." : `${fileNameOf(form.fileUrl)} · clique para trocar`}
                    </div>
                  </>
                ) : (
                  <div className="upload-text">
                    {uploadFont.isPending ? "Enviando..." : "Clique para enviar o arquivo da fonte"}
                  </div>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".ttf,.otf"
                className="hidden"
                onChange={(e) => {
                  handleFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </div>
            <div className="form-group">
              <label>Nome que o cliente vê</label>
              <input
                className="admin-input"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Pacifico"
              />
            </div>
            <div className="form-grid">
              <div className="form-group">
                <label>Estilo</label>
                <select
                  className="admin-select"
                  value={form.style}
                  onChange={(e) => setForm({ ...form, style: e.target.value as PersonalizationFontStyle })}
                >
                  {PERSONALIZATION_FONT_STYLES.map((style) => (
                    <option key={style} value={style}>
                      {PERSONALIZATION_FONT_STYLE_LABELS[style]}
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
            </div>
            <label className="pz-check">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm({ ...form, active: e.target.checked })}
              />
              Ativa no site
            </label>
            <button
              className="btn-primary"
              style={{ width: "100%", marginTop: "1rem" }}
              disabled={saveFont.isPending || uploadFont.isPending}
              onClick={() => save(form, () => setForm(null))}
            >
              💾 Salvar fonte
            </button>
          </>
        )}
      </Modal>
    </div>
  );
}
