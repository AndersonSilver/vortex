import { useNavigate } from "react-router-dom";
import { SidebarLayout, type SidebarNavItem } from "../../components/SidebarLayout";

const NAV_ITEMS: SidebarNavItem[] = [
  { to: "/painel", icon: "📊", label: "Início", end: true },
  { to: "/painel/produtos", icon: "🖨️", label: "Produtos" },
  { to: "/personalizados", icon: "🎛️", label: "Estúdio 3D" },
  { to: "/painel/producao", icon: "🏭", label: "Produção" },
  { to: "/painel/precificacao", icon: "🧮", label: "Precificação" },
  { to: "/painel/estoque", icon: "🧵", label: "Estoque" },
  { to: "/painel/insumos", icon: "📦", label: "Insumos" },
  { to: "/painel/compras", icon: "🛒", label: "Compras" },
  { to: "/painel/fornecedores", icon: "🏢", label: "Fornecedores" },
  { to: "/painel/ativos", icon: "🏗️", label: "Ativos" },
  { to: "/painel/despesas", icon: "💸", label: "Despesas" },
  { to: "/painel/financeiro", icon: "💹", label: "Financeiro" },
  { to: "/painel/configuracoes", icon: "⚙️", label: "Configurações" },
];

export function PanelLayout() {
  const navigate = useNavigate();
  return (
    <SidebarLayout
      subtitle="Meu painel"
      items={NAV_ITEMS}
      footer={{ icon: "🏠", label: "Ver Loja", onClick: () => navigate("/") }}
    />
  );
}
