import { useMemo, useState } from "react";
import { ProductCard } from "../components/ProductCard";
import { useProductCategories } from "../hooks/useProductCategories";
import { onDisplay, useProducts } from "../hooks/useProducts";
import { Masthead } from "./studio/Masthead";
import "./catalog.css";

/** Peças prontas, para quem pede o catálogo na cidade. Abre só pelo link: nada no site aponta para cá. */
export default function CatalogPage() {
  const [category, setCategory] = useState("all");
  const { data: listed, isLoading, isError } = useProducts();
  const all = useMemo(() => (listed ?? []).filter(onDisplay), [listed]);
  const products = category === "all" ? all : all.filter((product) => product.category === category);
  // Pede a lista toda (inativa em uso vem junto, para o card do produto ter o rótulo)
  // e mostra como filtro só a ativa que tem peça.
  const { data: categories = [] } = useProductCategories(true);
  const filters = categories.filter((item) => item.active && all.some((product) => product.category === item.slug));
  return (
    <section className="shop">
      <Masthead title="Catálogo" lead="Peças impressas aqui, prontas para levar." />
      {filters.length > 0 && (
        <div className="field-groups" role="group" aria-label="Categoria">
          {[{ slug: "all", name: "Tudo" }, ...filters].map((item) => (
            <button key={item.slug} type="button" aria-pressed={category === item.slug} onClick={() => setCategory(item.slug)}>
              {item.name}
              {category === item.slug && <i />}
            </button>
          ))}
        </div>
      )}
      {isLoading ? (
        <p className="pz-empty">Carregando peças...</p>
      ) : isError || products.length === 0 ? (
        <p className="pz-empty">{isError ? "Não foi possível carregar as peças agora." : "Nenhuma peça por aqui ainda."}</p>
      ) : (
        <div className="product-grid">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </section>
  );
}
