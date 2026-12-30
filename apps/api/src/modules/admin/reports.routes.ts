import { Router } from "express";
import { requireAuth, requireRole } from "../../middleware/auth";
import { asyncHandler } from "../../utils/async-handler";
import { getProductProfitReport, getProfitLossReport, getSalesReport } from "./reports.service";

export const reportsRouter = Router();
reportsRouter.use(requireAuth, requireRole("admin"));

function parseReportRange(query: { from?: string; to?: string }): { from: Date; to: Date } {
  const to = query.to ? new Date(`${query.to}T23:59:59.999`) : new Date();
  const from = query.from
    ? new Date(`${query.from}T00:00:00`)
    : new Date(new Date(to).setDate(to.getDate() - 29));
  return { from, to };
}

reportsRouter.get(
  "/products",
  asyncHandler(async (req, res) => {
    const { from, to } = parseReportRange(req.query as { from?: string; to?: string });
    res.json(await getProductProfitReport(from, to));
  }),
);

reportsRouter.get(
  "/sales",
  asyncHandler(async (req, res) => {
    const { from, to } = parseReportRange(req.query as { from?: string; to?: string });
    res.json(await getSalesReport(from, to));
  }),
);

reportsRouter.get(
  "/profit-loss",
  asyncHandler(async (req, res) => {
    const { from, to } = parseReportRange(req.query as { from?: string; to?: string });
    res.json(await getProfitLossReport(from, to));
  }),
);
