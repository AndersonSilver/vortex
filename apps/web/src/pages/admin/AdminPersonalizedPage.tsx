import { useState } from "react";
import { ProductsTab } from "./personalized/ProductsTab";
import { FontsTab } from "./personalized/FontsTab";
import { ColorsTab } from "./personalized/ColorsTab";

const TABS = [
  { key: "products", label: "Produtos" },
  { key: "fonts", label: "Fontes" },
  { key: "colors", label: "Cores" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

/** Cadastro do que o cliente pode personalizar: produtos, e o catálogo de fontes e cores que eles usam. */
export function AdminPersonalizedPage() {
  const [tab, setTab] = useState<TabKey>("products");

  return (
    <div>
      <div className="admin-header">
        <h1>Personalizados</h1>
      </div>
      <div className="tabs">
        {TABS.map((item) => (
          <button
            key={item.key}
            className={`tab-btn${tab === item.key ? " active" : ""}`}
            onClick={() => setTab(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {tab === "products" && <ProductsTab />}
      {tab === "fonts" && <FontsTab />}
      {tab === "colors" && <ColorsTab />}
    </div>
  );
}
