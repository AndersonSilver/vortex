import { Router, type Request, type Response } from "express";
import {
  creditGrantSchema,
  creditPurchaseSchema,
  planChangeSchema,
  STUDIO_FILE_HEADER,
  STUDIO_TICKET_HEADER,
  studioAgainSchema,
  studioDownloadSchema,
  studioPrepareSchema,
  subscriptionSchema,
  type CreditGrantInput,
  type CreditPurchaseInput,
  type PlanChangeInput,
  type StudioAccountDTO,
  type StudioDownloadDTO,
  type StudioDownloadInput,
  type StudioFileInfo,
  type StudioPrepareInput,
  type SubscriptionInput,
} from "@vortex/shared";
import { AppDataSource } from "../../config/data-source";
import { CreditEntry, StudioDownload } from "../../entities";
import { optionalAuth, requireAuth, requireRole } from "../../middleware/auth";
import { clientIp, rateLimit } from "../../middleware/rate-limit";
import { validateBody } from "../../middleware/validate";
import { asyncHandler, HttpError } from "../../utils/async-handler";
import { getSettingsEntity } from "../settings/settings.service";
import { reservedOf } from "../studio-ai/studio-ai.service";
import { buyCredits, findPurchase, refreshOpenPurchases, toPurchaseDTO } from "./purchases.service";
import { placeOf, readView, type Made } from "./maker";
import { deliverDownload, grantCredits, hasFirstFree, isMember, prepareDrawing, remake, type Asker } from "./studio.service";
import { cancelSubscription, changePlan, lookSubscription, readAccount, refreshWaitingSubscription, subscribe } from "./subscriptions.service";

/** A conta da pessoa no estúdio: o que ela baixou e os créditos dela. */
export const studioRouter = Router();

/** Gerar ocupa a máquina: o limite vale para o arquivo novo e para o que sai de novo da estante. */
const makingLimit = rateLimit({ windowMs: 10 * 60 * 1000, max: 120, message: "Muitos arquivos em pouco tempo. Espere alguns minutos e tente de novo." });
const askerOf = (req: Request): Asker => ({ userId: req.auth?.userId ?? null, admin: req.auth?.role === "admin", key: req.auth?.userId ?? clientIp(req), ticket: req.get(STUDIO_TICKET_HEADER)?.slice(0, 64) });

function sendFile(res: Response, { fileName, summary, caution, bytes }: Made, charged: number, balance: number | null, first = false) {
  const info: StudioFileInfo = { fileName, summary, caution, charged, first, balance };
  res.status(201).set({ "Content-Type": "application/octet-stream", "Content-Length": String(bytes.length), "Cache-Control": "no-store", [STUDIO_FILE_HEADER]: encodeURIComponent(JSON.stringify(info)) });
  res.end(bytes);
}

/** O arquivo de um desenho. Aberto a quem não tem conta: com a cobrança ligada, o serviço pede para entrar. */
studioRouter.post(
  "/downloads",
  optionalAuth,
  makingLimit,
  validateBody(studioDownloadSchema),
  asyncHandler(async (req, res) => {
    // Entrada vencida não vira visita: a tela renova e repete, e o arquivo fica guardado na conta.
    if (req.headers.authorization && !req.auth) throw new HttpError(401, "Token de autenticação inválido ou expirado.");
    const done = await deliverDownload(askerOf(req), req.body as StudioDownloadInput, () => res.destroyed);
    if (done) sendFile(res, done.made, done.charged, done.balance, done.first);
  }),
);

/** Em que pé está um pedido de arquivo. Só quem fez o pedido conhece a senha. */
studioRouter.get("/queue/:ticket", (req, res) => {
  const place = placeOf(req.params.ticket);
  if (place) res.set("Cache-Control", "no-store").json(place);
  else res.status(204).end();
});

const SHELL = /^[0-9a-f]{64}$/;
/** A malha de tela que o servidor já tem. Sem ela, 204: o navegador esculpe a peça. */
studioRouter.get(
  "/shells/:name",
  asyncHandler(async (req, res) => {
    const view = SHELL.test(req.params.name) ? await readView(req.params.name) : null;
    if (!view) return void res.status(204).set("Cache-Control", "no-store").end();
    res.set({ "Content-Type": "application/octet-stream", "Content-Encoding": "gzip", "Content-Length": String(view.length), "Cache-Control": "public, max-age=3600, stale-while-revalidate=604800" });
    res.end(view);
  }),
);

studioRouter.post(
  "/prepare",
  optionalAuth,
  rateLimit({ windowMs: 10 * 60 * 1000, max: 60, message: "Muitos desenhos em pouco tempo." }),
  validateBody(studioPrepareSchema),
  asyncHandler(async (req, res) => {
    await prepareDrawing(req.body as StudioPrepareInput, askerOf(req));
    res.status(202).end();
  }),
);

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
    const [settings, reserved, firstFree, member, entries] = await Promise.all([
      getSettingsEntity(),
      reservedOf(userId),
      hasFirstFree(userId),
      isMember(userId),
      AppDataSource.getRepository(CreditEntry).find({ where: { userId }, order: { createdAt: "DESC" }, take: 50 }),
    ]);
    const account: StudioAccountDTO = {
      charging: settings.creditsEnabled,
      exempt: role === "admin",
      balance,
      reserved,
      firstFree: settings.creditsEnabled && role !== "admin" && firstFree,
      member,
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
  "/downloads/:id/file",
  makingLimit,
  validateBody(studioAgainSchema),
  asyncHandler(async (req, res) => {
    const found = await findMine(req.params.id, req.auth!.userId, true);
    const made = await remake(found, (req.body as { material: string }).material, askerOf(req), () => res.destroyed);
    if (made) sendFile(res, made, 0, null);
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
