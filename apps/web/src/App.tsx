import { lazy, Suspense, type ReactNode } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { Navbar } from "./components/Navbar";
import { PageGuard, Waiting } from "./components/PageGuard";
import { useRouteTitle } from "./lib/page-title";
import { ProductDetailPage } from "./pages/ProductDetailPage";
import { CartPage } from "./pages/CartPage";
import { CheckoutPage } from "./pages/CheckoutPage";
import { PaymentPage } from "./pages/PaymentPage";
import { SuccessPage } from "./pages/SuccessPage";
import { GoogleCallbackPage } from "./pages/GoogleCallbackPage";
import { AccountPage } from "./pages/AccountPage";
import { RequireAdmin, RequirePanel, RequireRole, RequireAuth } from "./components/ProtectedRoute";
import { AdminLayout } from "./pages/admin/AdminLayout";
import { AdminDashboardPage } from "./pages/admin/AdminDashboardPage";
import { AdminAccessPage } from "./pages/admin/AdminAccessPage";
import { AdminOrdersPage } from "./pages/admin/AdminOrdersPage";
import { AdminProductsPage } from "./pages/admin/AdminProductsPage";
import { AdminCouponsPage } from "./pages/admin/AdminCouponsPage";
import { AdminCustomersPage } from "./pages/admin/AdminCustomersPage";
import { AdminQuotesPage } from "./pages/admin/AdminQuotesPage";
import { AdminAiPage } from "./pages/admin/AdminAiPage";
import { AdminSettingsPage } from "./pages/admin/AdminSettingsPage";
import { AdminFilamentsPage } from "./pages/admin/AdminFilamentsPage";
import { AdminPricingCalculatorPage } from "./pages/admin/AdminPricingCalculatorPage";
import { AdminProductionPage } from "./pages/admin/AdminProductionPage";
import { AdminFinancialReportsPage } from "./pages/admin/AdminFinancialReportsPage";
import { AdminSuppliersPage } from "./pages/admin/AdminSuppliersPage";
import { AdminPurchaseOrdersPage } from "./pages/admin/AdminPurchaseOrdersPage";
import { AdminSuppliesPage } from "./pages/admin/AdminSuppliesPage";
import { AdminAssetsPage } from "./pages/admin/AdminAssetsPage";
import { AdminExpensesPage } from "./pages/admin/AdminExpensesPage";
import { AdminConsignmentStoresPage } from "./pages/admin/AdminConsignmentStoresPage";
import { AdminConsignmentStorePage } from "./pages/admin/AdminConsignmentStorePage";
import { AdminConsignmentRequestsPage } from "./pages/admin/AdminConsignmentRequestsPage";
import { AdminPersonalizedPage } from "./pages/admin/AdminPersonalizedPage";
import { PanelLayout } from "./pages/painel/PanelLayout";
import { PanelHomePage } from "./pages/painel/PanelHomePage";
import { ConsignadoLayout } from "./pages/consignado/ConsignadoLayout";
import { ConsignadoDashboardPage } from "./pages/consignado/ConsignadoDashboardPage";
import { ConsignadoProductsPage } from "./pages/consignado/ConsignadoProductsPage";
import { ConsignadoRequestsPage } from "./pages/consignado/ConsignadoRequestsPage";
import { ConsignadoFinancialPage } from "./pages/consignado/ConsignadoFinancialPage";
import { ConsignadoHistoryPage } from "./pages/consignado/ConsignadoHistoryPage";

// O estúdio traz o three.js e a biblioteca de polígonos; só baixa para quem abre a tela.
const CatalogPage = lazy(() => import("./pages/CatalogPage"));
const HomePage = lazy(() => import("./pages/HomePage"));
const PersonalizedShowcasePage = lazy(() => import("./pages/PersonalizedShowcasePage"));
const StudioPage = lazy(() => import("./studio/StudioPage"));
const KitPage = lazy(() => import("./studio/KitPage"));
const StudioShell = lazy(() => import("./studio/StudioShell").then((module) => ({ default: module.StudioShell })));
const LoginPage = lazy(() => import("./pages/LoginPage").then((module) => ({ default: module.LoginPage })));
const RegisterPage = lazy(() => import("./pages/RegisterPage").then((module) => ({ default: module.RegisterPage })));
const CollectionsPage = lazy(() => import("./pages/studio/CollectionsPage"));
const CollectionPage = lazy(() => import("./pages/studio/CollectionPage"));
const SchoolPage = lazy(() => import("./pages/studio/SchoolPage"));
const ClubPage = lazy(() => import("./pages/studio/ClubPage"));
const ShelfPage = lazy(() => import("./pages/studio/ShelfPage"));
const CreditsPage = lazy(() => import("./pages/studio/CreditsPage"));
const AiPage = lazy(() => import("./pages/studio/AiPage"));
const WorkshopPage = lazy(() => import("./pages/studio/WorkshopPage"));
const ToolSvgPage = lazy(() => import("./pages/studio/ToolSvgPage"));
const ToolQrPage = lazy(() => import("./pages/studio/ToolQrPage"));
const ToolNotebookPage = lazy(() => import("./pages/studio/ToolNotebookPage"));
const ToolTestsPage = lazy(() => import("./pages/studio/ToolTestsPage"));
const ToolPricePage = lazy(() => import("./pages/studio/ToolPricePage"));
const ToolXrayPage = lazy(() => import("./pages/studio/ToolXrayPage"));
const ToolDrawerPage = lazy(() => import("./pages/studio/ToolDrawerPage"));
const ToolCutPage = lazy(() => import("./pages/studio/ToolCutPage"));
const ToolPaintPage = lazy(() => import("./pages/studio/ToolPaintPage"));
const ToolSplitPage = lazy(() => import("./pages/studio/ToolSplitPage"));
const ToolReliefPage = lazy(() => import("./pages/studio/ToolReliefPage"));
const ToolGlowPage = lazy(() => import("./pages/studio/ToolGlowPage"));
const ToolLabelPage = lazy(() => import("./pages/studio/ToolLabelPage"));
const ToolRestPage = lazy(() => import("./pages/studio/ToolRestPage"));

/** Tela que só baixa quando alguém abre. */
const later = (page: ReactNode, waiting = "Carregando...") => <Suspense fallback={<Waiting>{waiting}</Waiting>}>{page}</Suspense>;

function RollLink() {
  return <Navigate to={{ pathname: "/oficina/quanto-resta", search: useLocation().search }} replace />;
}

/** O endereço antigo dos planos segue valendo: o Mercado Pago ainda devolve para ele quem assinou antes. */
function OldPlansPath() {
  const { search, state } = useLocation();
  return <Navigate to={{ pathname: "/planos", search }} state={state} replace />;
}

function StorefrontLayout() {
  return (
    <div className="app-shell">
      <Outlet />
    </div>
  );
}

export function App() {
  const { pathname } = useLocation();
  useRouteTitle(pathname);
  return (
    <>
      <Navbar />
      <PageGuard at={pathname}>
        <Routes>
          <Route element={<StorefrontLayout />}>
            {/* O mesmo menu em todo o site. O estúdio é aberto a todos, sem login; o cadastro dos modelos segue só no admin. */}
            <Route element={later(<StudioShell />)}>
              <Route path="/" element={later(<HomePage />)} />
              <Route path="/personalizados" element={later(<PersonalizedShowcasePage />, "Carregando modelos...")} />
              <Route path="/personalizados/kit/:kit" element={later(<KitPage />, "Abrindo o kit...")} />
              <Route path="/personalizados/:slug" element={later(<StudioPage />, "Abrindo o estúdio...")} />
              <Route path="/colecoes" element={later(<CollectionsPage />)} />
              <Route path="/colecoes/:slug" element={later(<CollectionPage />, "Abrindo a coleção...")} />
              <Route path="/volta-as-aulas" element={later(<SchoolPage />)} />
              <Route path="/clube" element={later(<ClubPage />)} />
              <Route path="/estudio-ia" element={later(<AiPage />, "Abrindo o Estúdio IA...")} />
              <Route path="/estante" element={later(<ShelfPage />)} />
              <Route path="/planos" element={later(<CreditsPage />)} />
              <Route path="/creditos" element={<OldPlansPath />} />
              <Route path="/oficina" element={later(<WorkshopPage />)} />
              <Route path="/oficina/svg" element={later(<ToolSvgPage />)} />
              <Route path="/oficina/qr-code" element={later(<ToolQrPage />)} />
              <Route path="/oficina/caderno" element={later(<ToolNotebookPage />)} />
              <Route path="/oficina/testes" element={later(<ToolTestsPage />)} />
              <Route path="/oficina/quanto-cobrar" element={later(<ToolPricePage />)} />
              <Route path="/oficina/raio-x" element={later(<ToolXrayPage />)} />
              <Route path="/oficina/gaveta" element={later(<ToolDrawerPage />)} />
              <Route path="/oficina/cortar" element={later(<ToolCutPage />)} />
              <Route path="/oficina/pintar" element={later(<ToolPaintPage />)} />
              <Route path="/oficina/separar-cores" element={later(<ToolSplitPage />)} />
              <Route path="/oficina/logo-3d" element={later(<ToolReliefPage />)} />
              <Route path="/oficina/foto-que-acende" element={later(<ToolGlowPage />)} />
              <Route path="/oficina/etiqueta" element={later(<ToolLabelPage />)} />
              <Route path="/oficina/quanto-resta" element={later(<ToolRestPage />)} />
              {/* O QR code da etiqueta usa este endereço, curto para o código sair com menos quadradinhos. */}
              <Route path="/rolo" element={<RollLink />} />
              {/* Peças prontas: só por link direto, nada no site aponta para elas. */}
              <Route path="/catalogo" element={later(<CatalogPage />)} />
              <Route path="/produtos" element={<Navigate to="/catalogo" replace />} />
              <Route path="/produtos/:slug" element={<ProductDetailPage />} />
              <Route path="/carrinho" element={<CartPage />} />
              <Route
                path="/checkout"
                element={
                  <RequireAuth>
                    <CheckoutPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/pedido/:orderId/pagamento"
                element={
                  <RequireAuth>
                    <PaymentPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/pedido/:orderId/sucesso"
                element={
                  <RequireAuth>
                    <SuccessPage />
                  </RequireAuth>
                }
              />
              <Route path="/entrar" element={later(<LoginPage />)} />
              <Route path="/cadastrar" element={later(<RegisterPage />)} />
              <Route path="/auth/google/callback" element={<GoogleCallbackPage />} />
              <Route
                path="/conta"
                element={
                  <RequireAuth>
                    <AccountPage />
                  </RequireAuth>
                }
              />
            </Route>
          </Route>

          <Route
            path="/admin"
            element={
              <RequireAdmin>
                <AdminLayout />
              </RequireAdmin>
            }
          >
            <Route index element={<AdminDashboardPage />} />
            <Route path="pedidos" element={<AdminOrdersPage />} />
            <Route path="produtos" element={<AdminProductsPage />} />
            <Route path="cupons" element={<AdminCouponsPage />} />
            <Route path="clientes" element={<AdminCustomersPage />} />
            <Route path="acessos" element={<AdminAccessPage />} />
            <Route path="personalizados" element={<AdminPersonalizedPage />} />
            <Route path="orcamentos" element={<AdminQuotesPage />} />
            <Route path="estoque" element={<AdminFilamentsPage />} />
            <Route path="fornecedores" element={<AdminSuppliersPage />} />
            <Route path="compras" element={<AdminPurchaseOrdersPage />} />
            <Route path="insumos" element={<AdminSuppliesPage />} />
            <Route path="ativos" element={<AdminAssetsPage />} />
            <Route path="despesas" element={<AdminExpensesPage />} />
            <Route path="producao" element={<AdminProductionPage />} />
            <Route path="precificacao" element={<AdminPricingCalculatorPage />} />
            <Route path="financeiro" element={<AdminFinancialReportsPage />} />
            <Route path="estudio-ia" element={<AdminAiPage />} />
            <Route path="configuracoes" element={<AdminSettingsPage />} />
            <Route path="consignados" element={<AdminConsignmentStoresPage />} />
            <Route path="consignados/reposicoes" element={<AdminConsignmentRequestsPage />} />
            <Route path="consignados/:id" element={<AdminConsignmentStorePage />} />
          </Route>

          {/* Painel próprio: as telas de gestão do admin, com os dados de quem está logado. */}
          <Route
            path="/painel"
            element={
              <RequirePanel>
                <PanelLayout />
              </RequirePanel>
            }
          >
            <Route index element={<PanelHomePage />} />
            <Route path="produtos" element={<AdminProductsPage />} />
            <Route path="estoque" element={<AdminFilamentsPage />} />
            <Route path="fornecedores" element={<AdminSuppliersPage />} />
            <Route path="compras" element={<AdminPurchaseOrdersPage />} />
            <Route path="insumos" element={<AdminSuppliesPage />} />
            <Route path="ativos" element={<AdminAssetsPage />} />
            <Route path="despesas" element={<AdminExpensesPage />} />
            <Route path="producao" element={<AdminProductionPage />} />
            <Route path="precificacao" element={<AdminPricingCalculatorPage />} />
            <Route path="financeiro" element={<AdminFinancialReportsPage />} />
            <Route path="configuracoes" element={<AdminSettingsPage />} />
          </Route>

          <Route
            path="/consignado"
            element={
              <RequireRole roles={["consignado"]}>
                <ConsignadoLayout />
              </RequireRole>
            }
          >
            <Route index element={<ConsignadoDashboardPage />} />
            <Route path="produtos" element={<ConsignadoProductsPage />} />
            <Route path="reposicao" element={<ConsignadoRequestsPage />} />
            <Route path="financeiro" element={<ConsignadoFinancialPage />} />
            <Route path="historico" element={<ConsignadoHistoryPage />} />
          </Route>
        </Routes>
      </PageGuard>
    </>
  );
}
