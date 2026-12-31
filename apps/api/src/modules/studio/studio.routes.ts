import { Router } from "express";
import {
  creditGrantSchema,
  creditPurchaseSchema,
  planChangeSchema,
  studioDownloadSchema,
  subscriptionSchema,
  type CreditGrantInput,
  type CreditPurchaseInput,
  type PlanChangeInput,
  type StudioAccountDTO,
  type StudioDownloadDTO,
  type StudioDownloadInput,
  type SubscriptionInput,
} from "@vortex/shared";
import { AppDataSource } from "../../config/data-source";
import { CreditEntry, StudioDownload } from "../../entities";
import { requireAuth, requireRole } from "../../middleware/auth";
import { rateLimit } from "../../middleware/rate-limit";
import { validateBody } from "../../middleware/validate";
import { asyncHandler, HttpError } from "../../utils/async-handler";
import { getSettingsEntity } from "../settings/settings.service";
import { buyCredits, findPurchase, refreshOpenPurchases, toPurchaseDTO } from "./purchases.service";
import { grantCredits, registerDownload } from "./studio.service";
import { cancelSubscription, changePlan, lookSubscription, readAccount, refreshWaitingSubscription, subscribe } from "./subscriptions.service";

/** A conta da pessoa no estúdio: o que ela baixou e os créditos dela. */
export const studioRouter = Router();
studioRouter.use(requireAuth);

const PAGE = 24;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const downloads = () => AppDataSource.getRepository(StudioDownload);

const toDTO = (item: StudioDownload): StudioDownloadDTO => ({
  id: item.id,
  slug: item.slug,
  title: item.title,
  modelName: item.modelName,
  summary: item.summary,
  sizeBytes: item.sizeBytes,
  thumb: item.thumb,
  credits: item.credits,
  createdAt: item.createdAt.toISOString(),
});

/** Só o que é da própria conta. Id de outra pessoa responde igual a id que não existe. */
async function findMine(id: string, userId: string, withData = false): Promise<StudioDownload> {
  const query = downloads().createQueryBuilder("item").where("item.id = :id AND item.user_id = :userId", { id, userId });
  if (withData) query.addSelect("item.data");
  const found = UUID.test(id) ? await query.getOne() : null;
  if (!found) throw new HttpError(404, "Arquivo não encontrado.");
  return found;
}

studioRouter.get(
  "/me",
  asyncHandler(async (req, res) => {
    const { userId, role } = req.auth!;
    // Primeiro o plano: pôr em dia pode acrescentar linhas ao extrato.
    const { balance, subscription } = await readAccount(userId);
    const [settings, entries] = await Promise.all([
      getSettingsEntity(),
      AppDataSource.getRepository(CreditEntry).find({ where: { userId }, order: { createdAt: "DESC" }, take: 50 }),
    ]);
    const account: StudioAccountDTO = {
      charging: settings.creditsEnabled,
      exempt: role === "admin",
      balance,
      subscription,
      entries: entries.map(({ id, amount, kind, note, createdAt }) => ({ id, amount, kind, note, createdAt: createdAt.toISOString() })),
    };
    res.json(account);
    // Depois de responder: a tela não espera o Mercado Pago.
    refreshOpenPurchases(userId).catch((error: Error) => console.error("Compras de créditos em aberto:", error.message));
    refreshWaitingSubscription(userId).catch((error: Error) => console.error("Assinatura em aberto:", error.message));
  }),
);

/** O começo do endereço diz de onde o arquivo saiu: "pronto/" é coleção, "kit/" é kit e o resto é modelo. */
const KINDS: Record<string, string> = {
  modelos: "item.slug NOT LIKE '%/%'",
  colecoes: "item.slug LIKE 'pronto/%'",
  kits: "item.slug LIKE 'kit/%'",
};
const [ACCENTED, PLAIN] = ["áàâãäéêëíïóôõöúüç", "aaaaaeeeiioooouuc"];

studioRouter.get(
  "/downloads",
  asyncHandler(async (req, res) => {
    const { userId } = req.auth!;
    const page = Math.max(0, Math.trunc(Number(req.query.page) || 0));
    const kind = KINDS[String(req.query.tipo ?? "")];
    const term = String(req.query.busca ?? "")
      .slice(0, 80)
      .trim()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    const mine = () => downloads().createQueryBuilder("item").where("item.user_id = :userId", { userId });
    const list = mine().orderBy("item.createdAt", "DESC").addOrderBy("item.id", "ASC").skip(page * PAGE).take(PAGE);
    if (kind) list.andWhere(kind);
    // `strpos` e não LIKE: "%" e "_" na busca valem como texto.
    if (term) list.andWhere(`strpos(translate(lower(item.title || ' ' || item.model_name), '${ACCENTED}', '${PLAIN}'), :term) > 0`, { term });
    const [[items, total], ...counts] = await Promise.all([list.getManyAndCount(), ...Object.values(KINDS).map((only) => mine().andWhere(only).getCount())]);
    res.json({ items: items.map(toDTO), total, pageSize: PAGE, kinds: Object.fromEntries(Object.keys(KINDS).map((key, index) => [key, counts[index]])) });
  }),
);

studioRouter.post(
  "/downloads",
  rateLimit({ windowMs: 10 * 60 * 1000, max: 120, message: "Muitos arquivos em pouco tempo. Espere alguns minutos e tente de novo." }),
  validateBody(studioDownloadSchema),
  asyncHandler(async (req, res) => {
    const { userId, role } = req.auth!;
    const { download, charged, balance } = await registerDownload(userId, role === "admin", req.body as StudioDownloadInput);
    res.status(201).json({ id: download.id, charged, balance });
  }),
);

studioRouter.get(
  "/downloads/:id",
  asyncHandler(async (req, res) => {
    const found = await findMine(req.params.id, req.auth!.userId, true);
    res.json({ ...toDTO(found), data: found.data });
  }),
);

studioRouter.delete(
  "/downloads/:id",
  asyncHandler(async (req, res) => {
    await downloads().remove(await findMine(req.params.id, req.auth!.userId));
    res.status(204).send();
  }),
);

studioRouter.post(
  "/credits/:userId",
  requireRole("admin"),
  validateBody(creditGrantSchema),
  asyncHandler(async (req, res) => {
    if (!UUID.test(req.params.userId)) throw new HttpError(404, "Conta não encontrada.");
    const { amount, note } = req.body as CreditGrantInput;
    res.status(201).json({ balance: await grantCredits(req.params.userId, amount, note, req.auth!.userId) });
  }),
);

studioRouter.post(
  "/purchases",
  rateLimit({ windowMs: 10 * 60 * 1000, max: 20, message: "Muitas tentativas de compra. Espere alguns minutos e tente de novo." }),
  validateBody(creditPurchaseSchema),
  asyncHandler(async (req, res) => {
    const { userId, role } = req.auth!;
    res.status(201).json(toPurchaseDTO(await buyCredits(userId, role === "admin", req.body as CreditPurchaseInput)));
  }),
);

studioRouter.get(
  "/purchases/:id",
  asyncHandler(async (req, res) => {
    res.json(toPurchaseDTO(await findPurchase(req.auth!.userId, req.params.id)));
  }),
);

studioRouter.get(
  "/subscription",
  asyncHandler(async (req, res) => {
    res.json(await lookSubscription(req.auth!.userId));
  }),
);

studioRouter.post(
  "/subscription",
  rateLimit({ windowMs: 10 * 60 * 1000, max: 20, message: "Muitas tentativas de assinatura. Espere alguns minutos e tente de novo." }),
  validateBody(subscriptionSchema),
  asyncHandler(async (req, res) => {
    const { userId, role } = req.auth!;
    res.status(201).json(await subscribe(userId, role === "admin", req.body as SubscriptionInput));
  }),
);

studioRouter.patch(
  "/subscription",
  rateLimit({ windowMs: 10 * 60 * 1000, max: 20, message: "Muitas trocas em pouco tempo. Espere alguns minutos e tente de novo." }),
  validateBody(planChangeSchema),
  asyncHandler(async (req, res) => {
    res.json(await changePlan(req.auth!.userId, (req.body as PlanChangeInput).plan));
  }),
);

studioRouter.delete(
  "/subscription",
  asyncHandler(async (req, res) => {
    res.json(await cancelSubscription(req.auth!.userId));
  }),
);
