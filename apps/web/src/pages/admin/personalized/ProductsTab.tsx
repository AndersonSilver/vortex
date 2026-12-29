import { useRef, useState } from "react";
import {
  PERSONALIZATION_FONT_STYLE_LABELS,
  PREVIEW_TEMPLATES,
  PREVIEW_TEMPLATE_LABELS,
  type PersonalizedProductDTO,
  type PersonalizedProductInput,
  type PreviewTemplate,
} from "@vortex/shared";
import {
  useDeletePersonalizedProduct,
  usePersonalizationColors,
  usePersonalizationFonts,
  usePersonalizedProducts,
  useSavePersonalizedProduct,
} from "../../../hooks/usePersonalization";
import { useUploadProductImage } from "../../../hooks/useMedia";
import { Modal } from "../../../components/Modal";
import { useToast } from "../../../components/Toast";
import { extractErrorMessage } from "../../../lib/api-client";
import { cssFontFamily } from "../../../lib/personalization";

/** O que o formulário edita. O resto do cadastro (tamanhos, preços) fica como está no banco. */
interface ProductForm {
  id?: string;
  name: string;
  description: string;
  imageUrl: string | null;
  previewTemplate: PreviewTemplate;
  /** Texto com que o desenho do modelo começa no estúdio. */
  exampleText: string;
  fontIds: string[];
  colorIds: string[];
  active: boolean;
  sortOrder: string;
}

function emptyForm(): ProductForm {
  return {
    name: "",
    description: "",
    imageUrl: null,
    previewTemplate: "string_art",
    exampleText: "Maria",
    fontIds: [],
    colorIds: [],
    active: true,
    sortOrder: "0",
  };
}

function formFrom(product: PersonalizedProductDTO): ProductForm {
  return {
    id: product.id,
    name: product.name,
    description: product.description,
    imageUrl: product.imageUrl,
    previewTemplate: product.previewTemplate,
    exampleText: product.textFields[0]?.placeholder ?? "",
    fontIds: product.fontIds,
    colorIds: product.colorIds,
    active: product.active,
    sortOrder: String(product.sortOrder),
  };
}

/**
 * O cadastro ainda guarda tamanhos, preços e campos de texto do tempo em que o produto era
 * encomendado pelo site. O estúdio não usa nada disso, mas a API exige os campos: o que já
 * existe é mantido, e produto novo entra com o mínimo.
 */
function toInput(form: ProductForm, existing?: PersonalizedProductDTO): PersonalizedProductInput {
  const example = form.exampleText.trim() || "Maria";
  const [first, ...others] = existing?.textFields ?? [];
  return {
    name: form.name,
    description: form.description,
    imageUrl: form.imageUrl,
    previewTemplate: form.previewTemplate,
    basePrice: existing?.basePrice ?? 0,
    sizes: existing?.sizes ?? [],
    textFields: [{ label: first?.label ?? "Texto", maxLength: first?.maxLength ?? 40, placeholder: example }, ...others],
    options: existing?.options ?? [],
    fontIds: form.fontIds,
    colorIds: form.colorIds,
    active: form.active,
    sortOrder: parseInt(form.sortOrder, 10) || 0,
  };
}

const toggled = (list: string[], id: string) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);

export function ProductsTab() {
  const { data: products = [], isLoading } = usePersonalizedProducts(true);
  const { data: fonts = [] } = usePersonalizationFonts(true);
  const { data: colors = [] } = usePersonalizationColors(true);
  const saveProduct = useSavePersonalizedProduct();
  const deleteProduct = useDeletePersonalizedProduct();
  const uploadImage = useUploadProductImage();
  const { showToast } = useToast();
  const [form, setForm] = useState<ProductForm | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  function patch(changes: Partial<ProductForm>) {
    setForm((prev) => (prev ? { ...prev, ...changes } : prev));
  }

  function save(input: PersonalizedProductInput, id: string | undefined, done?: () => void) {
    saveProduct.mutate(
      { id, input },
      {
        onSuccess: () => {
          showToast("Modelo salvo.", "success");
          done?.();
        },
        onError: (error) => showToast(extractErrorMessage(error, "Não foi possível salvar o modelo."), "error"),
      },
    );
  }

  function handleSave() {
    if (!form) return;
    if (!form.name.trim()) {
      showToast("Informe o nome do modelo.", "error");
      return;
    }
    save(toInput(form, products.find((product) => product.id === form.id)), form.id, () => setForm(null));
  }

  function toggleActive(product: PersonalizedProductDTO) {
    save({ ...toInput(formFrom(product), product), active: !product.active }, product.id);
  }

  function remove(product: PersonalizedProductDTO) {
    if (!window.confirm(`Excluir ${product.name}? O projeto guardado no navegador para ele deixa de abrir.`)) return;
    deleteProduct.mutate(product.id, {
      onSuccess: () => showToast("Modelo excluído.", "success"),
      onError: (error) => showToast(extractErrorMessage(error, "Não foi possível excluir o modelo."), "error"),
    });
  }

  function handleImage(file: File | undefined) {
    if (!file) return;
    uploadImage.mutate(file, {
      onSuccess: (url) => patch({ imageUrl: url }),
      onError: (error) => showToast(extractErrorMessage(error, "Não foi possível enviar a imagem."), "error"),
    });
  }

  return (
    <div>
      <div className="pz-tab-head">
        <p>
          Cada item é um modelo do estúdio: um tipo de peça, com as fontes e cores que ele oferece. Abrir um modelo
          leva à bancada 3D e ao editor de desenho.
        </p>
        <button className="btn-primary" onClick={() => setForm(emptyForm())}>
          + Novo modelo
        </button>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Modelo</th>
              <th>Tipo de peça</th>
              <th>Fontes</th>
              <th>Status</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={5} style={{ color: "var(--text-muted)" }}>
                  Carregando...
                </td>
              </tr>
            ) : products.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ color: "var(--text-muted)" }}>
                  Nenhum modelo ainda.
                </td>
              </tr>
            ) : (
              products.map((product) => (
                <tr key={product.id}>
                  <td>
                    <span className="pz-product-cell">
                      {product.imageUrl ? <img src={product.imageUrl} alt="" /> : <span className="pz-thumb-empty">🎛️</span>}
                      <strong>{product.name}</strong>
                    </span>
                  </td>
                  <td>{PREVIEW_TEMPLATE_LABELS[product.previewTemplate]}</td>
                  <td>{product.fontIds.length}</td>
                  <td>
                    <span className={`status-badge ${product.active ? "status-active" : "status-inactive"}`}>
                      {product.active ? "Ativo" : "Inativo"}
                    </span>
                  </td>
                  <td>
                    <button className="action-btn" onClick={() => setForm(formFrom(product))}>
                      ✏️ Editar
                    </button>
                    <a
                      className="action-btn"
                      href={`/personalizados/${product.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      style={{ textDecoration: "none", display: "inline-block" }}
                    >
                      🎛️ Abrir
                    </a>
                    <button className="action-btn" onClick={() => toggleActive(product)}>
                      {product.active ? "⏸ Pausar" : "▶ Ativar"}
                    </button>
                    <button className="action-btn danger" onClick={() => remove(product)}>
                      🗑
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? "🎛️ Editar modelo" : "🎛️ Novo modelo"} size="lg">
        {form && (
          <>
            <div className="form-grid">
              <div className="form-group">
                <label>Nome</label>
                <input
                  className="admin-input"
                  value={form.name}
                  onChange={(e) => patch({ name: e.target.value })}
                  placeholder="Moldura com fios e base"
                />
              </div>
              <div className="form-group">
                <label>Tipo de peça</label>
                <select
                  className="admin-select"
                  value={form.previewTemplate}
                  onChange={(e) => patch({ previewTemplate: e.target.value as PreviewTemplate })}
                >
                  {PREVIEW_TEMPLATES.map((template) => (
                    <option key={template} value={template}>
                      {PREVIEW_TEMPLATE_LABELS[template]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="form-group">
              <label>Descrição</label>
              <textarea
                className="admin-textarea"
                value={form.description}
                onChange={(e) => patch({ description: e.target.value })}
                placeholder="O que é, para que serve."
              />
            </div>
            <div className="form-grid">
              <div className="form-group">
                <label>Texto de exemplo</label>
                <input
                  className="admin-input"
                  value={form.exampleText}
                  maxLength={40}
                  onChange={(e) => patch({ exampleText: e.target.value })}
                  placeholder="Maria"
                />
              </div>
              <div className="form-group">
                <label>Ordem na lista</label>
                <input
                  className="admin-input"
                  type="number"
                  value={form.sortOrder}
                  onChange={(e) => patch({ sortOrder: e.target.value })}
                />
              </div>
            </div>
            <div className="form-group">
              <label>Foto da lista de modelos</label>
              <div className="upload-zone" style={{ padding: "1rem" }} onClick={() => imageInputRef.current?.click()}>
                {form.imageUrl && <img className="pz-upload-preview" src={form.imageUrl} alt="" />}
                <div className="upload-text" style={{ fontSize: ".8rem" }}>
                  {uploadImage.isPending
                    ? "Enviando..."
                    : form.imageUrl
                      ? "Clique para trocar a foto"
                      : "Clique para enviar uma foto. Sem foto, o card mostra o texto de exemplo."}
                </div>
              </div>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  handleImage(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              {form.imageUrl && (
                <button className="action-btn" style={{ alignSelf: "flex-start" }} onClick={() => patch({ imageUrl: null })}>
                  Tirar a foto
                </button>
              )}
            </div>

            <div className="pz-form-block">
              <div className="pz-block-title">
                <h3>Fontes do editor</h3>
                <button
                  className="action-btn"
                  onClick={() => patch({ fontIds: form.fontIds.length === fonts.length ? [] : fonts.map((font) => font.id) })}
                >
                  {form.fontIds.length === fonts.length ? "Desmarcar todas" : "Marcar todas"}
                </button>
              </div>
              <div className="pz-chips">
                {fonts.map((font) => (
                  <button
                    key={font.id}
                    className={`pz-chip${form.fontIds.includes(font.id) ? " active" : ""}`}
                    aria-pressed={form.fontIds.includes(font.id)}
                    title={`${PERSONALIZATION_FONT_STYLE_LABELS[font.style]}${font.active ? "" : " · inativa"}`}
                    style={{ fontFamily: cssFontFamily(font.fileUrl), opacity: font.active ? 1 : 0.5 }}
                    onClick={() => patch({ fontIds: toggled(form.fontIds, font.id) })}
                  >
                    {font.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="pz-form-block">
              <div className="pz-block-title">
                <h3>Cores da paleta</h3>
                <button
                  className="action-btn"
                  onClick={() => patch({ colorIds: form.colorIds.length === colors.length ? [] : colors.map((color) => color.id) })}
                >
                  {form.colorIds.length === colors.length ? "Desmarcar todas" : "Marcar todas"}
                </button>
              </div>
              <div className="pz-chips">
                {colors.map((color) => (
                  <button
                    key={color.id}
                    className={`pz-chip${form.colorIds.includes(color.id) ? " active" : ""}`}
                    aria-pressed={form.colorIds.includes(color.id)}
                    style={{ opacity: color.active ? 1 : 0.5 }}
                    onClick={() => patch({ colorIds: toggled(form.colorIds, color.id) })}
                  >
                    <span className={`pz-swatch pz-swatch-${color.finish}`} style={{ background: color.hex }} />
                    {color.name}
                  </button>
                ))}
              </div>
            </div>

            <label className="pz-check">
              <input type="checkbox" checked={form.active} onChange={(e) => patch({ active: e.target.checked })} />
              Ativo na lista de modelos
            </label>
            <button
              className="btn-primary"
              style={{ width: "100%", marginTop: "1rem" }}
              disabled={saveProduct.isPending || uploadImage.isPending}
              onClick={handleSave}
            >
              💾 Salvar modelo
            </button>
          </>
        )}
      </Modal>
    </div>
  );
}
