import { Router } from "express";
import { AppDataSource } from "../../config/data-source";
import { runInScope } from "../../config/data-scope";
import { User } from "../../entities";
import { requireAuth } from "../../middleware/auth";
import { asyncHandler, HttpError } from "../../utils/async-handler";
import { reportsRouter } from "../admin/reports.routes";
import { assetsRouter } from "../assets/assets.routes";
import { expenseCategoriesRouter } from "../expense-categories/expense-categories.routes";
import { expensesRouter } from "../expenses/expenses.routes";
import { filamentsRouter } from "../filaments/filaments.routes";
import { mediaRouter } from "../media/media.routes";
import { printJobsRouter } from "../print-jobs/print-jobs.routes";
import { printersRouter } from "../printers/printers.routes";
import { productCategoriesRouter } from "../product-categories/product-categories.routes";
import { productsRouter } from "../products/products.routes";
import { purchaseOrdersRouter } from "../purchase-orders/purchase-orders.routes";
import { recurringExpensesRouter } from "../recurring-expenses/recurring-expenses.routes";
import { settingsRouter } from "../settings/settings.routes";
import { suppliersRouter } from "../suppliers/suppliers.routes";
import { suppliesRouter } from "../supplies/supplies.routes";

/**
 * Painel próprio: as mesmas rotas de gestão do admin, no escopo de quem está logado. Só entra aqui o
 * que a pessoa pode ter; pedidos, clientes, cupons e o resto da loja ficam de fora.
 */
export const panelRouter = Router();

panelRouter.use(
  requireAuth,
  asyncHandler(async (req, _res, next) => {
    // Lê do banco a cada chamada, e não do token, para tirar o acesso valer na hora.
    const user = await AppDataSource.getRepository(User).findOneBy({ id: req.auth!.userId });
    if (!user?.panelEnabledAt) {
      throw new HttpError(403, "Seu painel não está liberado.");
    }
    runInScope(user.id, next);
  }),
);

panelRouter.use("/admin/reports", reportsRouter);
panelRouter.use("/assets", assetsRouter);
panelRouter.use("/expense-categories", expenseCategoriesRouter);
panelRouter.use("/expenses", expensesRouter);
panelRouter.use("/filaments", filamentsRouter);
// Foto e vídeo de produto, sim; fonte do estúdio é da loja.
panelRouter.post("/media/personalization/font", () => {
  throw new HttpError(403, "As fontes do estúdio são da loja.");
});
panelRouter.use("/media", mediaRouter);
panelRouter.use("/print-jobs", printJobsRouter);
panelRouter.use("/printers", printersRouter);
panelRouter.use("/product-categories", productCategoriesRouter);
panelRouter.use("/products", productsRouter);
panelRouter.use("/purchase-orders", purchaseOrdersRouter);
panelRouter.use("/recurring-expenses", recurringExpensesRouter);
panelRouter.use("/settings", settingsRouter);
panelRouter.use("/suppliers", suppliersRouter);
panelRouter.use("/supplies", suppliesRouter);
// Fecha aqui: rota desconhecida não pode seguir para as da loja com o escopo da pessoa.
panelRouter.use((req) => {
  throw new HttpError(404, `Rota não encontrada: ${req.method} ${req.originalUrl}`);
});
