import cors from "cors";
import express from "express";
import { STUDIO_FILE_HEADER } from "@vortex/shared";
import { runInScope } from "./config/data-scope";
import { env } from "./config/env";
import { errorHandler, notFoundHandler } from "./middleware/error-handler";
import { authRouter } from "./modules/auth/auth.routes";
import { addressesRouter } from "./modules/addresses/addresses.routes";
import { productsRouter } from "./modules/products/products.routes";
import { productCategoriesRouter } from "./modules/product-categories/product-categories.routes";
import { cartRouter } from "./modules/cart/cart.routes";
import { couponsRouter } from "./modules/coupons/coupons.routes";
import { shippingRouter } from "./modules/shipping/shipping.routes";
import { ordersRouter } from "./modules/orders/orders.routes";
import { paymentsRouter } from "./modules/payments/payments.routes";
import { webhooksRouter } from "./modules/webhooks/webhooks.routes";
import { blingRouter } from "./modules/bling/bling.routes";
import { quotesRouter } from "./modules/quotes/quotes.routes";
import { mediaRouter } from "./modules/media/media.routes";
import { adminRouter } from "./modules/admin/admin.routes";
import { consignmentAdminRouter } from "./modules/consignment/consignment-admin.routes";
import { consignmentRouter } from "./modules/consignment/consignment.routes";
import { settingsRouter } from "./modules/settings/settings.routes";
import { filamentsRouter } from "./modules/filaments/filaments.routes";
import { printersRouter } from "./modules/printers/printers.routes";
import { printJobsRouter } from "./modules/print-jobs/print-jobs.routes";
import { suppliersRouter } from "./modules/suppliers/suppliers.routes";
import { purchaseOrdersRouter } from "./modules/purchase-orders/purchase-orders.routes";
import { expenseCategoriesRouter } from "./modules/expense-categories/expense-categories.routes";
import { suppliesRouter } from "./modules/supplies/supplies.routes";
import { assetsRouter } from "./modules/assets/assets.routes";
import { recurringExpensesRouter } from "./modules/recurring-expenses/recurring-expenses.routes";
import { expensesRouter } from "./modules/expenses/expenses.routes";
import { panelRouter } from "./modules/panel/panel.routes";
import { studioAiRouter } from "./modules/studio-ai/studio-ai.routes";
import { studioRouter } from "./modules/studio/studio.routes";
import { personalizationRouter } from "./modules/personalization/personalization.routes";

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.webOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error("Not allowed by CORS"));
        }
      },
      credentials: true,
      exposedHeaders: [STUDIO_FILE_HEADER],
    }),
  );
  // O desenho de um link pode levar a foto da litofania, que passa do limite comum de 100 KB.
  app.use("/personalization/shared", express.json({ limit: "1mb" }));
  app.use(["/studio/downloads", "/studio/prepare"], express.json({ limit: "4mb" }));
  // O retrato da peça vem junto com o nome.
  app.use("/studio/ia", express.json({ limit: "200kb" }));
  app.use(
    express.json({
      // Bling's webhook signature is HMAC'd over the exact request bytes — stash them before
      // body-parsing re-serializes anything (see webhooks.routes.ts's rawBodyOf).
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
      },
    }),
  );

  app.get("/health", (_req, res) => res.json({ status: "ok" }));

  // Tudo é da loja, menos o que entra por /painel, que troca para o escopo da pessoa.
  app.use((_req, _res, next) => runInScope(null, next));

  app.use("/painel", panelRouter);
  app.use("/auth", authRouter);
  app.use("/addresses", addressesRouter);
  app.use("/products", productsRouter);
  app.use("/product-categories", productCategoriesRouter);
  app.use("/cart", cartRouter);
  app.use("/coupons", couponsRouter);
  app.use("/shipping", shippingRouter);
  app.use("/orders", ordersRouter);
  app.use("/payments", paymentsRouter);
  app.use("/webhooks", webhooksRouter);
  app.use("/bling", blingRouter);
  app.use("/quotes", quotesRouter);
  app.use("/media", mediaRouter);
  // Antes de "/admin" para não passar pelo router genérico do admin primeiro.
  app.use("/admin/consignment", consignmentAdminRouter);
  app.use("/admin", adminRouter);
  app.use("/consignment", consignmentRouter);
  app.use("/settings", settingsRouter);
  app.use("/filaments", filamentsRouter);
  app.use("/printers", printersRouter);
  app.use("/print-jobs", printJobsRouter);
  app.use("/suppliers", suppliersRouter);
  app.use("/purchase-orders", purchaseOrdersRouter);
  app.use("/expense-categories", expenseCategoriesRouter);
  app.use("/supplies", suppliesRouter);
  app.use("/assets", assetsRouter);
  app.use("/recurring-expenses", recurringExpensesRouter);
  app.use("/expenses", expensesRouter);
  app.use("/personalization", personalizationRouter);
  app.use("/studio/ia", studioAiRouter);
  app.use("/studio", studioRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
