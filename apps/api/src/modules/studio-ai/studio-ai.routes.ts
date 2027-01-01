import { raw, Router, type Response } from "express";
import multer, { MulterError } from "multer";
import { pipeline } from "stream/promises";
import { AI_PAINTING_MAX, AI_SIDES, aiPatchSchema, aiRequestSchema, aiSettingsSchema, type AiPatch, type AiRequest, type AiSettings } from "@vortex/shared";
import { keepScope } from "../../config/data-scope";
import { getPrivate } from "../../config/storage";
import { requireAuth, requireRole } from "../../middleware/auth";
import { rateLimit } from "../../middleware/rate-limit";
import { validateBody } from "../../middleware/validate";
import { asyncHandler, HttpError } from "../../utils/async-handler";
import { deleteCreation, findCreation, keepPainting, listCreations, patchCreation, readControl, readOffer, releaseCreation, saveAiSettings, separateColors, startCreation, toCreationDTO } from "./studio-ai.service";

/** Estúdio IA: pedir uma peça, acompanhar, baixar e guardar. */
export const studioAiRouter = Router();

studioAiRouter.get(
  "/offer",
  asyncHandler(async (_req, res) => {
    res.set("Cache-Control", "no-store").json(await readOffer());
  }),
);

studioAiRouter.use(requireAuth);

const photos = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: AI_SIDES.length, fieldSize: 8 * 1024 } }).fields(AI_SIDES.map((name) => ({ name, maxCount: 1 })));

studioAiRouter.get(
  "/creations",
  asyncHandler(async (req, res) => {
    res.json(await listCreations(req.auth!.userId, Math.max(0, Math.trunc(Number(req.query.page) || 0))));
  }),
);

studioAiRouter.post(
  "/creations",
  rateLimit({ windowMs: 10 * 60 * 1000, max: 20, message: "Muitas gerações em pouco tempo. Espere alguns minutos e tente de novo." }),
  keepScope((req, res, next) => photos(req, res, (error: unknown) => next(error instanceof MulterError ? new HttpError(400, error.code === "LIMIT_FILE_SIZE" ? "A foto é grande demais. Use até 10 MB." : "Não consegui ler as fotos enviadas.") : error))),
  validateBody(aiRequestSchema),
  asyncHandler(async (req, res) => {
    const { userId, role } = req.auth!;
    const files = (req.files ?? {}) as Record<string, Express.Multer.File[] | undefined>;
    const { creation, balance } = await startCreation(userId, role === "admin", req.body as AiRequest, AI_SIDES.map((side) => files[side]?.[0]?.buffer ?? null));
    res.status(201).json({ creation: toCreationDTO(creation), balance });
  }),
);

studioAiRouter.get(
  "/creations/:id",
  asyncHandler(async (req, res) => {
    res.json(toCreationDTO(await findCreation(req.params.id, req.auth!.userId)));
  }),
);

/** Um arquivo do armazenamento privado. Nunca muda, mas só o navegador da dona pode guardar. */
async function sendPrivate(res: Response, key: string | null | undefined) {
  if (!key) throw new HttpError(404, "Arquivo não encontrado.");
  const { body, size, type } = await getPrivate(key);
  res.set({ "Content-Type": type ?? "application/octet-stream", "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff", ...(size && { "Content-Length": String(size) }) });
  // A pessoa saiu da tela no meio: não há a quem avisar.
  await pipeline(body, res).catch(() => res.destroy());
}

studioAiRouter.get(
  "/creations/:id/model",
  asyncHandler(async (req, res) => {
    await sendPrivate(res, (await findCreation(req.params.id, req.auth!.userId)).modelKey);
  }),
);

studioAiRouter.get(
  "/creations/:id/photo",
  asyncHandler(async (req, res) => {
    await sendPrivate(res, (await findCreation(req.params.id, req.auth!.userId)).photos[0]);
  }),
);

// O nome da pintura muda a cada vez que ela é salva e vai no endereço: o que o navegador guardou nunca é o antigo.
studioAiRouter.get(
  "/creations/:id/painting",
  asyncHandler(async (req, res) => {
    await sendPrivate(res, (await findCreation(req.params.id, req.auth!.userId)).paintingKey);
  }),
);

const often = rateLimit({ windowMs: 10 * 60 * 1000, max: 240, message: "Muitas pinturas salvas em pouco tempo. Espere um minuto e tente de novo." });
const body = raw({ type: "application/octet-stream", limit: AI_PAINTING_MAX });
const painting = keepScope((req, res, next) => body(req, res, (error?: unknown) => next((error as { type?: string } | undefined)?.type === "entity.too.large" ? new HttpError(413, "A pintura ficou detalhada demais para guardar. Use um pincel maior ou o balde.") : error)));
const sent = (given: unknown) => (Buffer.isBuffer(given) ? given : Buffer.alloc(0));

studioAiRouter.put(
  "/creations/:id/painting",
  often,
  painting,
  asyncHandler(async (req, res) => {
    res.json(toCreationDTO(await keepPainting(req.params.id, req.auth!.userId, sent(req.body))));
  }),
);

studioAiRouter.delete(
  "/creations/:id/painting",
  asyncHandler(async (req, res) => {
    res.json(toCreationDTO(await keepPainting(req.params.id, req.auth!.userId, null)));
  }),
);

studioAiRouter.post(
  "/creations/:id/colors",
  often,
  painting,
  asyncHandler(async (req, res) => {
    const { userId, role } = req.auth!;
    res.json(await separateColors(req.params.id, userId, role === "admin", Number(req.query.credits), sent(req.body)));
  }),
);

studioAiRouter.patch(
  "/creations/:id",
  validateBody(aiPatchSchema),
  asyncHandler(async (req, res) => {
    res.json(toCreationDTO(await patchCreation(req.params.id, req.auth!.userId, req.body as AiPatch)));
  }),
);

studioAiRouter.delete(
  "/creations/:id",
  asyncHandler(async (req, res) => {
    await deleteCreation(req.params.id, req.auth!.userId);
    res.status(204).end();
  }),
);

studioAiRouter.post(
  "/creations/:id/release",
  asyncHandler(async (req, res) => {
    const { userId, role } = req.auth!;
    res.json(await releaseCreation(req.params.id, userId, role === "admin"));
  }),
);

studioAiRouter.get(
  "/control",
  requireRole("admin"),
  asyncHandler(async (_req, res) => {
    res.json(await readControl());
  }),
);

studioAiRouter.put(
  "/control",
  requireRole("admin"),
  validateBody(aiSettingsSchema),
  asyncHandler(async (req, res) => {
    await saveAiSettings(req.body as AiSettings);
    res.json(await readControl());
  }),
);
