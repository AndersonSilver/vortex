import { lazy, Suspense } from "react";
import { Outlet, Route, Routes } from "react-router-dom";
import { Navbar } from "./components/Navbar";
import { HomePage } from "./pages/HomePage";
import { ProductDetailPage } from "./pages/ProductDetailPage";
import { CartPage } from "./pages/CartPage";
import { CheckoutPage } from "./pages/CheckoutPage";
import { PaymentPage } from "./pages/PaymentPage";
import { SuccessPage } from "./pages/SuccessPage";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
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
const PersonalizedShowcasePage = lazy(() => import("./pages/PersonalizedShowcasePage"));
const StudioPage = lazy(() => import("./studio/StudioPage"));
const KitPage = lazy(() => import("./studio/KitPage"));

function StorefrontLayout() {
  return (
    <div className="app-shell">
      <Outlet />
    </div>
  );
}

export function App() {
  return (
    <>
      <Navbar />
      <Routes>
        <Route element={<StorefrontLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/produtos/:slug" element={<ProductDetailPage />} />
          {/* Estúdio: aberto a todos, sem login. O cadastro dos modelos segue só no admin. */}
          <Route
            path="/personalizados"
            element={
              <Suspense fallback={<p className="pz-empty">Carregando modelos...</p>}>
                <PersonalizedShowcasePage />
              </Suspense>
            }
          />
          <Route
            path="/personalizados/kit/:kit"
            element={
              <Suspense fallback={<p className="pz-empty">Abrindo o kit...</p>}>
                <KitPage />
              </Suspense>
            }
          />
          <Route
            path="/personalizados/:slug"
            element={
              <Suspense fallback={<p className="pz-empty">Abrindo o estúdio...</p>}>
                <StudioPage />
              </Suspense>
            }
          />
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
          <Route path="/entrar" element={<LoginPage />} />
          <Route path="/cadastrar" element={<RegisterPage />} />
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
    </>
  );
}
