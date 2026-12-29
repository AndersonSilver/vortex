import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  MODEL_CATEGORIES,
  MODEL_CATEGORY_LABELS,
  PREVIEW_TEMPLATE_LABELS,
  TEMPLATE_CATEGORY,
  type ModelCategory,
  type PersonalizationFontDTO,
  type PersonalizedProductDTO,
} from "@vortex/shared";
import { usePersonalizationFonts, usePersonalizedProducts } from "../hooks/usePersonalization";
import { initialProject } from "../studio/looks";
import { MODELS } from "../studio/models";
import { QueuedThumb } from "../studio/parts";
import "../studio/studio.css";

const searchable = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/-/g, " ").toLowerCase();

/** Card do modelo. Sem foto cadastrada, mostra a própria peça, com o desenho com que ela abre. */
function ModelCard({ product, fonts }: { product: PersonalizedProductDTO; fonts: PersonalizationFontDTO[] }) {
  const model = MODELS[product.previewTemplate];
  const font = fonts.find((item) => product.fontIds.includes(item.id));
  const example = product.textFields[0]?.placeholder || "Maria";
  const opening = useMemo(
    () => (font ? initialProject(product.previewTemplate, model, { url: font.fileUrl, name: font.name }, example) : null),
    [product.previewTemplate, model, font, example],
  );

  return (
    <Link to={`/personalizados/${product.slug}`} className="product-card pz-card">
      <div className="product-img pz-card-thumb">
        {product.imageUrl ? <img src={product.imageUrl} alt="" /> : opening && <QueuedThumb model={model} design={opening.design} params={opening.params} />}
      </div>
      <div className="product-info">
        <div className="product-cat">{PREVIEW_TEMPLATE_LABELS[product.previewTemplate]}</div>
        <div className="product-name">{product.name}</div>
        <div className="product-desc">{product.description}</div>
        <div className="product-footer">
          <span className="pz-from">{product.active ? "" : "inativo"}</span>
          <span className="btn-cart">Personalizar</span>
        </div>
      </div>
    </Link>
  );
}

/** Lista de modelos do estúdio, por seção, com busca. */
export default function PersonalizedShowcasePage() {
  const { data: products = [], isLoading, isError } = usePersonalizedProducts();
  const { data: fonts = [] } = usePersonalizationFonts();
  const [category, setCategory] = useState<ModelCategory | "all">("all");
  const [search, setSearch] = useState("");

  const term = searchable(search.trim());
  const visible = products.filter(
    (product) =>
      (category === "all" || TEMPLATE_CATEGORY[product.previewTemplate] === category) &&
      searchable(`${product.name} ${product.description} ${PREVIEW_TEMPLATE_LABELS[product.previewTemplate]}`).includes(term),
  );
  const sections = MODEL_CATEGORIES.map((key) => ({
    key,
    items: visible.filter((product) => TEMPLATE_CATEGORY[product.previewTemplate] === key),
  })).filter((section) => section.items.length > 0);

  return (
    <div className="section pz-showcase">
      <div className="container">
        <div className="section-header">
          <div className="section-tag">Estúdio 3D</div>
          <h1 className="section-title">Escolha o modelo</h1>
          <p className="section-sub">
            Cada modelo abre uma bancada com a peça em 3D, o editor de desenho e o arquivo .3mf para imprimir.
          </p>
        </div>
        {isLoading ? (
          <p className="pz-empty">Carregando modelos...</p>
        ) : isError ? (
          <p className="pz-empty">Não foi possível carregar os modelos. Confira se a API está no ar.</p>
        ) : products.length === 0 ? (
          <p className="pz-empty">Nenhum modelo ativo. Ative ou cadastre um em Modelos do estúdio, no painel.</p>
        ) : (
          <>
            <div className="pz-filters">
              <input
                type="search"
                value={search}
                placeholder="Buscar modelo"
                aria-label="Buscar modelo"
                onChange={(event) => setSearch(event.target.value)}
              />
              <div className="pz-chips">
                {(["all", ...MODEL_CATEGORIES] as const).map((key) => (
                  <button
                    key={key}
                    type="button"
                    className={`pz-chip${category === key ? " active" : ""}`}
                    aria-pressed={category === key}
                    onClick={() => setCategory(key)}
                  >
                    {key === "all" ? "Todos" : MODEL_CATEGORY_LABELS[key]}
                  </button>
                ))}
              </div>
            </div>
            {sections.length === 0 && <p className="pz-empty">Nenhum modelo com esse filtro.</p>}
            {sections.map((section) => (
              <section key={section.key} className="pz-section">
                <h2>{MODEL_CATEGORY_LABELS[section.key]}</h2>
                <div className="product-grid">
                  {section.items.map((product) => (
                    <ModelCard key={product.id} product={product} fonts={fonts} />
                  ))}
                </div>
              </section>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
