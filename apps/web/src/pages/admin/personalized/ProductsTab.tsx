import { useRef, useState } from "react";
import {
  PERSONALIZATION_FONT_STYLE_LABELS,
  PREVIEW_TEMPLATES,
  PREVIEW_TEMPLATE_LABELS,
  personalizedSizeWidthMm,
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
import { brl } from "../../../lib/format";
import { cssFontFamily } from "../../../lib/personalization";

interface PricedRow {
  label: string;
  price: string;
}

interface SizeRow extends PricedRow {
  /** Largura real em mm. Vazio = sai do número do rótulo. */
  widthMm: string;
}

interface TextFieldRow {
  label: string;
  maxLength: string;
  placeholder: string;
}

/** Números ficam como texto enquanto o dono digita; viram número só na hora de salvar. */
interface ProductForm {
  id?: string;
  name: string;
  description: string;
  imageUrl: string | null;
  previewTemplate: PreviewTemplate;
  basePrice: string;
  sizes: SizeRow[];
  textFields: TextFieldRow[];
  options: PricedRow[];
  fontIds: string[];
  colorIds: string[];
  active: boolean;
  sortOrder: string;
}

const MAX_TEXT_FIELDS = 3;

const toNumber = (value: string) => parseFloat(value.replace(",", ".")) || 0;

function emptyForm(): ProductForm {
  return {
    name: "",
    description: "",
    imageUrl: null,
    previewTemplate: "text",
    basePrice: "0",
    sizes: [{ label: "", price: "", widthMm: "" }],
    textFields: [{ label: "Nome", maxLength: "12", placeholder: "" }],
    options: [],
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
    basePrice: product.basePrice.toFixed(2),
    sizes: product.sizes.map((size) => ({
      label: size.label,
      price: size.price.toFixed(2),
      widthMm: size.widthMm ? String(size.widthMm) : "",
    })),
    textFields: product.textFields.map((field) => ({ ...field, maxLength: String(field.maxLength) })),
    options: product.options.map((option) => ({ label: option.label, price: option.price.toFixed(2) })),
    fontIds: product.fontIds,
    colorIds: product.colorIds,
    active: product.active,
    sortOrder: String(product.sortOrder),
  };
}

function toInput(form: ProductForm): PersonalizedProductInput {
  // Linha deixada em branco é rascunho, não erro: sai fora em vez de travar o salvar.
  const priced = (rows: PricedRow[]) =>
    rows.filter((row) => row.label.trim() !== "").map((row) => ({ label: row.label.trim(), price: toNumber(row.price) }));
  return {
    name: form.name,
    description: form.description,
    imageUrl: form.imageUrl,
    previewTemplate: form.previewTemplate,
    basePrice: toNumber(form.basePrice),
    sizes: form.sizes
      .filter((row) => row.label.trim() !== "")
      .map((row) => ({
        label: row.label.trim(),
        price: toNumber(row.price),
        ...(toNumber(row.widthMm) > 0 ? { widthMm: toNumber(row.widthMm) } : {}),
      })),
    textFields: form.textFields
      .filter((field) => field.label.trim() !== "")
      .map((field) => ({
        label: field.label.trim(),
        maxLength: parseInt(field.maxLength, 10) || 1,
        placeholder: field.placeholder.trim(),
      })),
    options: priced(form.options),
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
          showToast("Produto salvo.", "success");
          done?.();
        },
        onError: (error) => showToast(extractErrorMessage(error, "Não foi possível salvar o produto."), "error"),
      },
    );
  }

  function handleSave() {
    if (!form) return;
    if (!form.name.trim()) {
      showToast("Informe o nome do produto.", "error");
      return;
    }
    save(toInput(form), form.id, () => setForm(null));
  }

  function toggleActive(product: PersonalizedProductDTO) {
    save({ ...toInput(formFrom(product)), active: !product.active }, product.id);
  }

  function remove(product: PersonalizedProductDTO) {
    if (!window.confirm(`Excluir ${product.name}? As encomendas já feitas continuam no painel.`)) return;
    deleteProduct.mutate(product.id, {
      onSuccess: () => showToast("Produto excluído.", "success"),
      onError: (error) => showToast(extractErrorMessage(error, "Não foi possível excluir o produto."), "error"),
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
        <p>Produtos que o cliente personaliza no site e encomenda pelo WhatsApp.</p>
        <button className="btn-primary" onClick={() => setForm(emptyForm())}>
          + Novo produto
        </button>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Produto</th>
              <th>Prévia</th>
              <th>A partir de</th>
              <th>Tamanhos</th>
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
            ) : products.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ color: "var(--text-muted)" }}>
                  Nenhum produto personalizável ainda.
                </td>
              </tr>
            ) : (
              products.map((product) => (
                <tr key={product.id}>
                  <td>
                    <span className="pz-product-cell">
                      {product.imageUrl ? <img src={product.imageUrl} alt="" /> : <span className="pz-thumb-empty">✨</span>}
                      <strong>{product.name}</strong>
                    </span>
                  </td>
                  <td>{PREVIEW_TEMPLATE_LABELS[product.previewTemplate]}</td>
                  <td>
                    <strong>{brl(product.fromPrice)}</strong>
                  </td>
                  <td>{product.sizes.map((size) => size.label).join(", ") || "Tamanho único"}</td>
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
                      👁 Ver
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

      <Modal
        open={!!form}
        onClose={() => setForm(null)}
        title={form?.id ? "✨ Editar produto" : "✨ Novo produto personalizável"}
        size="lg"
      >
        {form && (
          <>
            <div className="form-grid">
              <div className="form-group">
                <label>Nome</label>
                <input
                  className="admin-input"
                  value={form.name}
                  onChange={(e) => patch({ name: e.target.value })}
                  placeholder="Letreiro com nome"
                />
              </div>
              <div className="form-group">
                <label>Modelo da prévia 3D</label>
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
                placeholder="O que é, para que serve, do que é feito."
              />
            </div>
            <div className="form-group">
              <label>Foto da vitrine</label>
              <div className="upload-zone" style={{ padding: "1rem" }} onClick={() => imageInputRef.current?.click()}>
                {form.imageUrl && <img className="pz-upload-preview" src={form.imageUrl} alt="" />}
                <div className="upload-text" style={{ fontSize: ".8rem" }}>
                  {uploadImage.isPending
                    ? "Enviando..."
                    : form.imageUrl
                      ? "Clique para trocar a foto"
                      : "Clique para enviar uma foto. Sem foto, a vitrine mostra a prévia do produto."}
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
              <h3>Tamanhos e preços</h3>
              <p>
                O cliente paga o preço do tamanho que escolher. O menor vira o “a partir de” da vitrine. A largura
                em mm é a medida real da peça no arquivo de impressão; em branco, vale o número do nome (15 cm = 150
                mm).
              </p>
              {form.sizes.map((size, index) => (
                <div className="pz-row pz-row-size" key={index}>
                  <input
                    className="admin-input"
                    value={size.label}
                    placeholder="15 cm"
                    aria-label="Tamanho"
                    onChange={(e) =>
                      patch({ sizes: form.sizes.map((row, i) => (i === index ? { ...row, label: e.target.value } : row)) })
                    }
                  />
                  <input
                    className="admin-input"
                    type="number"
                    step="0.01"
                    min="0"
                    value={size.price}
                    placeholder="R$"
                    aria-label="Preço do tamanho"
                    onChange={(e) =>
                      patch({ sizes: form.sizes.map((row, i) => (i === index ? { ...row, price: e.target.value } : row)) })
                    }
                  />
                  <input
                    className="admin-input"
                    type="number"
                    min="1"
                    value={size.widthMm}
                    placeholder={String(personalizedSizeWidthMm({ label: size.label }) ?? "mm")}
                    aria-label="Largura em milímetros"
                    title="Largura real da peça, em mm"
                    onChange={(e) =>
                      patch({ sizes: form.sizes.map((row, i) => (i === index ? { ...row, widthMm: e.target.value } : row)) })
                    }
                  />
                  <button
                    className="action-btn danger"
                    aria-label="Remover tamanho"
                    onClick={() => patch({ sizes: form.sizes.filter((_, i) => i !== index) })}
                  >
                    ✕
                  </button>
                </div>
              ))}
              <button className="action-btn" onClick={() => patch({ sizes: [...form.sizes, { label: "", price: "", widthMm: "" }] })}>
                + Tamanho
              </button>
              {form.sizes.every((size) => size.label.trim() === "") && (
                <div className="form-group" style={{ marginTop: "1rem" }}>
                  <label>Preço único (R$), usado porque não há tamanhos</label>
                  <input
                    className="admin-input"
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.basePrice}
                    onChange={(e) => patch({ basePrice: e.target.value })}
                  />
                </div>
              )}
            </div>

            <div className="pz-form-block">
              <h3>Textos que o cliente digita</h3>
              <p>Uma linha por campo. O limite de caracteres é o que cabe na peça.</p>
              {form.textFields.map((field, index) => (
                <div className="pz-row pz-row-text" key={index}>
                  <input
                    className="admin-input"
                    value={field.label}
                    placeholder="Nome"
                    aria-label="Nome do campo"
                    onChange={(e) =>
                      patch({
                        textFields: form.textFields.map((row, i) => (i === index ? { ...row, label: e.target.value } : row)),
                      })
                    }
                  />
                  <input
                    className="admin-input"
                    type="number"
                    min="1"
                    max="60"
                    value={field.maxLength}
                    aria-label="Limite de caracteres"
                    title="Limite de caracteres"
                    onChange={(e) =>
                      patch({
                        textFields: form.textFields.map((row, i) =>
                          i === index ? { ...row, maxLength: e.target.value } : row,
                        ),
                      })
                    }
                  />
                  <input
                    className="admin-input"
                    value={field.placeholder}
                    placeholder="Exemplo: Maria"
                    aria-label="Texto de exemplo"
                    onChange={(e) =>
                      patch({
                        textFields: form.textFields.map((row, i) =>
                          i === index ? { ...row, placeholder: e.target.value } : row,
                        ),
                      })
                    }
                  />
                  <button
                    className="action-btn danger"
                    aria-label="Remover campo"
                    disabled={form.textFields.length === 1}
                    onClick={() => patch({ textFields: form.textFields.filter((_, i) => i !== index) })}
                  >
                    ✕
                  </button>
                </div>
              ))}
              {form.textFields.length < MAX_TEXT_FIELDS && (
                <button
                  className="action-btn"
                  onClick={() => patch({ textFields: [...form.textFields, { label: "", maxLength: "12", placeholder: "" }] })}
                >
                  + Campo de texto
                </button>
              )}
            </div>

            <div className="pz-form-block">
              <h3>Adicionais (opcional)</h3>
              <p>Extras que o cliente marca e somam no preço, como base de apoio ou embalagem para presente.</p>
              {form.options.map((option, index) => (
                <div className="pz-row" key={index}>
                  <input
                    className="admin-input"
                    value={option.label}
                    placeholder="Base de apoio"
                    aria-label="Adicional"
                    onChange={(e) =>
                      patch({ options: form.options.map((row, i) => (i === index ? { ...row, label: e.target.value } : row)) })
                    }
                  />
                  <input
                    className="admin-input"
                    type="number"
                    step="0.01"
                    min="0"
                    value={option.price}
                    placeholder="R$"
                    aria-label="Preço do adicional"
                    onChange={(e) =>
                      patch({ options: form.options.map((row, i) => (i === index ? { ...row, price: e.target.value } : row)) })
                    }
                  />
                  <button
                    className="action-btn danger"
                    aria-label="Remover adicional"
                    onClick={() => patch({ options: form.options.filter((_, i) => i !== index) })}
                  >
                    ✕
                  </button>
                </div>
              ))}
              <button className="action-btn" onClick={() => patch({ options: [...form.options, { label: "", price: "" }] })}>
                + Adicional
              </button>
            </div>

            <div className="pz-form-block">
              <div className="pz-block-title">
                <h3>Fontes permitidas</h3>
                <button
                  className="action-btn"
                  onClick={() =>
                    patch({ fontIds: form.fontIds.length === fonts.length ? [] : fonts.map((font) => font.id) })
                  }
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
                <h3>Cores disponíveis</h3>
                <button
                  className="action-btn"
                  onClick={() =>
                    patch({ colorIds: form.colorIds.length === colors.length ? [] : colors.map((color) => color.id) })
                  }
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

            <div className="form-grid" style={{ alignItems: "end" }}>
              <div className="form-group">
                <label>Ordem na vitrine</label>
                <input
                  className="admin-input"
                  type="number"
                  value={form.sortOrder}
                  onChange={(e) => patch({ sortOrder: e.target.value })}
                />
              </div>
              <label className="pz-check">
                <input type="checkbox" checked={form.active} onChange={(e) => patch({ active: e.target.checked })} />
                Ativo na vitrine
              </label>
            </div>
            <button
              className="btn-primary"
              style={{ width: "100%", marginTop: "1rem" }}
              disabled={saveProduct.isPending || uploadImage.isPending}
              onClick={handleSave}
            >
              💾 Salvar produto
            </button>
          </>
        )}
      </Modal>
    </div>
  );
}
