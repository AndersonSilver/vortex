/**
 * As regras do Estúdio IA: preço, reserva de crédito, limite do dia e a fila de gerações.
 *
 * O crédito sai do saldo na hora do pedido, como reserva, e só vira gasto quando a peça fica pronta. Se a geração
 * falha, volta pelo extrato. Ao contrário do download, gerar cobra mesmo com a cobrança da loja desligada: cada peça
 * custa dinheiro de verdade no gerador.
 */
import { randomUUID } from "crypto";
import { In, IsNull, Not, type EntityManager } from "typeorm";
import { AI_DEFAULTS, AI_MIN_PHOTOS, AI_MODES, aiCost, aiSettingsSchema, CREDITS_PER_FILE, type AiControlDTO, type AiCreationDTO, type AiCreationPage, type AiOfferDTO, type AiPatch, type AiReleaseDTO, type AiRequest, type AiSeparationDTO, type AiSettings, type AiStatus } from "@vortex/shared";
import { AppDataSource } from "../../config/data-source";
import { runInScope } from "../../config/data-scope";
import { env } from "../../config/env";
import { deletePrivate, putPrivate, readPrivate } from "../../config/storage";
import { AiCreation, CreditEntry, StoreSettings } from "../../entities";
import { HttpError } from "../../utils/async-handler";
import { getSettingsEntity } from "../settings/settings.service";
import { bringPlanUpToDate } from "../studio/plan-credits";
import { lockUser, walletOf } from "../studio/studio.service";
import { demo } from "./demo";
import { costCents, GeneratorError, photoKind, type Generator } from "./generator";
import { slim } from "./slim";
import { tripo } from "./tripo";

const OPEN: AiStatus[] = ["waiting", "working"];
/** Quantas uma pessoa pode ter em andamento. */
const PER_USER = 2;
/** O Tripo aceita 10 peças ao mesmo tempo nos dois geradores; sobra folga para o que ele ainda não deu por encerrado. Imagem, só uma. */
const AT_ONCE = { piece: 8, image: 1 };
const lineOf = ({ mode }: Pick<AiCreation, "mode">) => (mode === "image" ? "image" : "piece");
const ROUND_MS = 2000;
/** Depois disto a peça não vem mais. */
const GIVE_UP_MS = 25 * 60_000;
const PAGE = 24;
const DAY_KEY = 7_340_021;
const UNAVAILABLE = "Geração temporariamente indisponível. Nenhum crédito foi usado. Tente de novo mais tarde.";

const creations = () => AppDataSource.getRepository(AiCreation);

/** Em produção, sem chave, não há gerador. A demonstração nunca vai ao ar. */
export function generatorNow(): Generator | null {
  if (env.tripo.apiKey) return tripo;
  return env.nodeEnv === "production" ? null : demo;
}

// ---- Preços, limite e avisos ----

export async function readAiSettings(): Promise<AiSettings> {
  const saved = (await getSettingsEntity()).aiSettings;
  // Preço que ainda não existia quando o admin salvou entra com o valor padrão, sem perder os dele.
  return aiSettingsSchema.safeParse({ ...AI_DEFAULTS, ...saved, prices: { ...AI_DEFAULTS.prices, ...saved?.prices } }).data ?? AI_DEFAULTS;
}

export async function saveAiSettings(settings: AiSettings): Promise<void> {
  await AppDataSource.getRepository(StoreSettings).update({ id: (await getSettingsEntity()).id }, { aiSettings: settings });
}

async function setAlert(text: string | null): Promise<void> {
  const { id, aiAlert } = await getSettingsEntity();
  if ((aiAlert?.text ?? null) === text) return;
  if (text) console.error(`[estúdio ia] AVISO AO ADMIN: ${text}`);
  await AppDataSource.getRepository(StoreSettings).update({ id }, { aiAlert: text ? { at: new Date().toISOString(), text } : null });
}

const usd = (value: number) => `US$ ${value.toFixed(2).replace(".", ",")}`;
const BALANCE_TTL_MS = 60_000;
let known: { at: number; of: Generator; usd: number } | null = null;
/** Saldo no gerador, perguntado no máximo uma vez por minuto. `null`: não deu para saber. */
async function balanceOf(generator: Generator, fresh = false): Promise<number | null> {
  if (!fresh && known && known.of === generator && Date.now() - known.at < BALANCE_TTL_MS) return known.usd;
  try {
    known = { at: Date.now(), of: generator, usd: await generator.balance() };
  } catch (error) {
    known = null;
    if (error instanceof GeneratorError && error.kind === "broke") await setAlert("O Tripo recusou a chave do servidor. Confira a TRIPO_API_KEY.");
    else console.error("[estúdio ia] Saldo do gerador:", (error as Error).message);
    return null;
  }
  const { lowBalanceUsd } = await readAiSettings();
  await setAlert(known.usd < lowBalanceUsd ? `O saldo no Tripo está em ${usd(known.usd)}. Recarregue para o Estúdio IA não parar.` : null);
  return known.usd;
}

/** O que foi gasto hoje, no dia de São Paulo. Conta o que está em andamento e o que a pessoa já apagou. */
async function spentToday(manager: EntityManager = AppDataSource.manager): Promise<{ cents: number; made: number }> {
  const row = await manager
    .createQueryBuilder(AiCreation, "item")
    .select("COALESCE(SUM(item.cost_cents), 0)", "cents")
    .addSelect("COUNT(*) FILTER (WHERE item.status = 'done')", "made")
    .where("item.created_at >= date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo'")
    .getRawOne<{ cents: string; made: string }>();
  return { cents: Number(row?.cents ?? 0), made: Number(row?.made ?? 0) };
}

/** A peça mais barata: com menos que isto, não adianta abrir. */
const CHEAPEST_CENTS = costCents({ mode: "text", model: "h31", texture: false, parts: false });
export async function readOffer(): Promise<AiOfferDTO> {
  const generator = generatorNow();
  const settings = await readAiSettings();
  const balance = generator && (await balanceOf(generator));
  const open = !!generator && (balance === null || balance * 100 >= CHEAPEST_CENTS) && (await spentToday()).cents + CHEAPEST_CENTS <= settings.dailyCapUsd * 100;
  return { prices: settings.prices, open, demo: !!generator?.demo };
}

export async function readControl(): Promise<AiControlDTO> {
  const generator = generatorNow();
  const balanceUsd = generator && (await balanceOf(generator, true));
  const [settings, { aiAlert }, { cents, made }] = await Promise.all([readAiSettings(), getSettingsEntity(), spentToday()]);
  return { settings, connected: !!generator && !generator.demo, demo: !!generator?.demo, balanceUsd, spentTodayUsd: cents / 100, madeToday: made, alert: aiAlert };
}

// ---- Pedir ----

export const toCreationDTO = ({ id, mode, model, texture, parts, title, prompt, photos, status, progress, problem, credits, thumb, sizeBytes, releasedAt, paintingKey, separatedAt, createdAt }: AiCreation): AiCreationDTO => ({
  id,
  mode,
  model,
  texture,
  parts,
  title,
  prompt,
  photos: photos.filter(Boolean).length,
  status,
  progress,
  problem,
  credits,
  thumb,
  sizeBytes,
  released: !!releasedAt,
  painting: paintingKey && paintingKey.slice(paintingKey.lastIndexOf("/") + 1),
  separated: !!separatedAt,
  createdAt: createdAt.toISOString(),
});

const NAMES: Record<(typeof AI_MODES)[number], string> = { photo: "Peça da foto", text: "Peça do texto", photos: "Peça de várias fotos", image: "Imagem" };
const titleOf = ({ mode, prompt }: AiRequest) => {
  // A foto só traz descrição quando é uma imagem que a pessoa criou aqui.
  if (!prompt) return NAMES[mode];
  const line = prompt.replace(/\s+/g, " ");
  return line.length <= 60 ? line : `${line.slice(0, 60).replace(/\s+\S*$/, "")}…`;
};

/** As fotos chegam na ordem de AI_SIDES, com `null` no lado que falta. */
function checkPhotos(mode: AiRequest["mode"], photos: (Buffer | null)[]): (Buffer | null)[] {
  if (mode === "text" || mode === "image") return [];
  if (!photos[0]) throw new HttpError(400, mode === "photo" ? "Escolha a foto da peça." : "A foto da frente é obrigatória.");
  const used = mode === "photo" ? [photos[0]] : photos;
  if (mode === "photos" && used.filter(Boolean).length < AI_MIN_PHOTOS) throw new HttpError(400, "Envie pelo menos duas fotos: a da frente e mais um lado.");
  if (used.some((photo) => photo && !photoKind(photo))) throw new HttpError(400, "Use fotos em JPG ou PNG.");
  return used;
}

export async function startCreation(userId: string, admin: boolean, request: AiRequest, sent: (Buffer | null)[]): Promise<{ creation: AiCreation; balance: number }> {
  const photos = checkPhotos(request.mode, sent);
  const generator = generatorNow();
  const settings = await readAiSettings();
  const price = aiCost(settings.prices, request);
  if (request.credits !== price) throw new HttpError(409, `O preço mudou para ${price === 1 ? "1 crédito" : `${price} créditos`}. Confira e peça de novo.`);
  const cents = costCents(request);
  const balance = generator && (await balanceOf(generator));
  if (!generator || (balance !== null && balance * 100 < cents)) throw new HttpError(503, UNAVAILABLE);

  const id = randomUUID();
  const keys = photos.map((photo, side) => (photo ? `ia/${id}/foto-${side}.${photoKind(photo)![1]}` : ""));
  try {
    await Promise.all(photos.map((photo, side) => photo && putPrivate(keys[side], photo, photoKind(photo)![0])));
    const made = await AppDataSource.transaction(async (manager) => {
      await lockUser(manager, userId);
      await bringPlanUpToDate(manager, userId);
      if ((await manager.countBy(AiCreation, { userId, status: In(OPEN) })) >= PER_USER) throw new HttpError(409, `Você já tem ${PER_USER} gerações em andamento. Espere uma terminar.`);
      // Um pedido de cada vez olha o gasto do dia: dois juntos não passam do limite.
      await manager.query("SELECT pg_advisory_xact_lock($1)", [DAY_KEY]);
      if ((await spentToday(manager)).cents + cents > settings.dailyCapUsd * 100) {
        console.error("[estúdio ia] O limite de gasto do dia foi atingido.");
        throw new HttpError(503, UNAVAILABLE);
      }
      const wallet = await walletOf(userId, manager);
      const credits = admin ? 0 : price;
      if (credits > wallet.balance) throw new HttpError(402, `Esta geração custa ${credits === 1 ? "1 crédito" : `${credits} créditos`} e você tem ${wallet.balance}.`);
      const creation = await manager.save(manager.create(AiCreation, { id, userId, mode: request.mode, model: request.model, texture: request.texture, parts: request.parts, prompt: request.prompt, title: titleOf(request), photos: keys, credits, costCents: cents }));
      if (credits > 0) await manager.insert(CreditEntry, { userId, creationId: id, amount: -credits, planAmount: -Math.min(credits, Math.max(0, wallet.plan)), kind: "ai_hold", note: noteOf(creation) });
      return { creation, balance: wallet.balance - credits };
    });
    wake();
    return made;
  } catch (error) {
    await deletePrivate(keys.filter(Boolean)).catch((problem: Error) => console.error("[estúdio ia] Fotos que sobraram:", problem.message));
    throw error;
  }
}

const noteOf = ({ title }: AiCreation) => `Estúdio IA: ${title}`.slice(0, 200);

// ---- Terminar ----

/** Trava a criação e só segue se ela ainda estiver aberta: terminar duas vezes não cobra nem devolve em dobro. */
async function close(id: string, finish: (manager: EntityManager, creation: AiCreation) => Promise<Partial<AiCreation>>): Promise<void> {
  await AppDataSource.transaction(async (manager) => {
    const creation = await manager.findOne(AiCreation, { where: { id, status: In(OPEN) }, lock: { mode: "pessimistic_write" } });
    if (!creation) return;
    await manager.update(AiCreation, { id }, { ...(await finish(manager, creation)), finishedAt: new Date() });
    // Nos dois casos a reserva acaba. Se a peça falhou, a devolução já entrou ao lado dela.
    await manager.update(CreditEntry, { creationId: id, kind: "ai_hold" }, { kind: "ai" });
  });
}

const complete = (id: string, made: Pick<AiCreation, "sizeBytes"> & Partial<Pick<AiCreation, "modelKey" | "photos">>) => close(id, async () => ({ ...made, status: "done", progress: 100, problem: null }));

/** `charged`: o gerador pode ter cobrado mesmo assim, e isso segue contando no gasto do dia. */
const fail = (id: string, problem: string, charged = false) =>
  close(id, async (manager, creation) => {
    const hold = await manager.findOneBy(CreditEntry, { creationId: id, kind: "ai_hold" });
    if (hold) await manager.insert(CreditEntry, { userId: creation.userId, creationId: id, amount: -hold.amount, planAmount: -hold.planAmount, kind: "ai_back", note: `Devolvido, a geração não saiu: ${creation.title}`.slice(0, 200) });
    return { status: "failed", problem, ...(!charged && { costCents: 0 }) };
  });

// ---- A fila ----

const LATE = "A geração demorou demais e foi interrompida.";
const late = ({ createdAt, sentAt }: AiCreation) => Date.now() - (sentAt ?? createdAt).getTime() > GIVE_UP_MS;

/** Pedidos saindo agora deste servidor. Marcado e fora daqui é sobra de um servidor que caiu. */
const sending = new Set<string>();

async function send(generator: Generator, creation: AiCreation): Promise<void> {
  const { id } = creation;
  const photos = await Promise.all(creation.photos.map((key) => (key ? readPrivate(key) : null)));
  // Quem marca é quem pede: nunca sai duas vezes.
  if (!(await creations().update({ id, sentAt: IsNull() }, { sentAt: new Date() })).affected) return;
  try {
    const taskId = await generator.start({ ...creation, photos });
    await creations().update({ id }, { taskId });
  } catch (error) {
    if (!(error instanceof GeneratorError)) throw error;
    if (error.kind === "refused") return fail(id, error.message);
    console.error("[estúdio ia]", error.message);
    if (error.kind === "busy") return void (await creations().update({ id }, { sentAt: null }));
    if (error.kind === "broke") {
      known = null;
      await setAlert("O Tripo recusou uma geração por falta de saldo ou chave inválida. Recarregue ou confira a TRIPO_API_KEY.");
      return fail(id, "Geração temporariamente indisponível. Tente de novo mais tarde.");
    }
    return fail(id, "O gerador não respondeu. Tente de novo.", true);
  }
}

async function look(generator: Generator, creation: AiCreation): Promise<void> {
  const { id, taskId } = creation;
  if (late(creation)) return fail(id, LATE, true);
  const seen = await generator.look(taskId!);
  if (seen.state === "failed") return fail(id, seen.problem);
  if (seen.state !== "done") {
    // Entre uma pergunta e outra o número não volta.
    const progress = Math.max(creation.progress, Math.min(99, Math.round(seen.progress)));
    if (progress !== creation.progress || creation.status !== seen.state) await creations().update({ id, status: In(OPEN) }, { status: seen.state, progress });
    return;
  }
  const bytes = await generator.fetch(seen.url);
  if (creation.mode === "image") {
    const kind = photoKind(bytes);
    if (!kind) return fail(id, "A imagem veio num formato que não abrimos.", true);
    const key = `ia/${id}/imagem.${kind[1]}`;
    await putPrivate(key, bytes, kind[0]);
    return complete(id, { photos: [key], sizeBytes: bytes.length });
  }
  if (bytes.subarray(0, 4).toString("latin1") !== "glTF") return fail(id, "A peça veio num formato que não abrimos.", true);
  const key = `ia/${id}/peca.glb`;
  const piece = await slim(bytes);
  await putPrivate(key, piece, "model/gltf-binary");
  await complete(id, { modelKey: key, sizeBytes: piece.length });
}

/** Um passo de cada geração aberta. Devolve se ainda sobrou alguma. */
export async function round(): Promise<boolean> {
  const open = await creations().find({ where: { status: In(OPEN) }, order: { createdAt: "ASC" } });
  if (open.length === 0) return false;
  const generator = generatorNow();
  const busy = (line: keyof typeof AT_ONCE) => open.filter((creation) => creation.taskId && lineOf(creation) === line).length;
  const room = { piece: AT_ONCE.piece - busy("piece"), image: AT_ONCE.image - busy("image") };
  await Promise.all(
    open.map(async (creation) => {
      const { id, taskId, sentAt } = creation;
      try {
        // A chave saiu do servidor, ou a tarefa é da demonstração e agora há chave.
        if (!generator || (taskId && taskId.startsWith("demo-") !== generator.demo)) return await fail(id, LATE, !!taskId);
        if (taskId) return await look(generator, creation);
        // O servidor caiu entre pedir e guardar o número da tarefa: pedir outra vez poderia pagar duas.
        if (sending.has(id)) return;
        if (sentAt) return await fail(id, "A geração foi interrompida. Tente de novo.", true);
        if (late(creation)) return await fail(id, LATE);
        if (room[lineOf(creation)]-- > 0) {
          sending.add(id);
          await send(generator, creation).finally(() => sending.delete(id));
        }
      } catch (error) {
        // Rede ou armazenamento fora do ar: a próxima rodada tenta de novo, até o prazo.
        console.error(`[estúdio ia] Criação ${id}:`, (error as Error).message);
      }
    }),
  );
  return true;
}

let turning = false;
let again = false;
/** Põe a fila para andar. Para sozinha quando não há o que gerar. */
export function wake(): void {
  again = true;
  if (turning) return;
  turning = true;
  void runInScope(null, async () => {
    for (;;) {
      again = false;
      const more = await round().catch((error: Error) => (console.error("[estúdio ia] Fila:", error.message), true));
      if (!more && !again) break;
      await new Promise((resolve) => setTimeout(resolve, ROUND_MS));
    }
    turning = false;
  });
}

// ---- O que é da pessoa ----

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
/** Id de outra pessoa responde igual a id que não existe. */
export async function findCreation(id: string, userId: string): Promise<AiCreation> {
  const found = UUID.test(id) ? await creations().findOneBy({ id, userId, deletedAt: IsNull() }) : null;
  if (!found) throw new HttpError(404, "Peça não encontrada.");
  return found;
}

export async function listCreations(userId: string, page: number): Promise<AiCreationPage> {
  const [items, total] = await creations().findAndCount({ where: { userId, deletedAt: IsNull() }, order: { createdAt: "DESC", id: "ASC" }, skip: page * PAGE, take: PAGE });
  return { items: items.map(toCreationDTO), total, pageSize: PAGE };
}

export async function patchCreation(id: string, userId: string, patch: AiPatch): Promise<AiCreation> {
  await findCreation(id, userId);
  if (Object.keys(patch).length) await creations().update({ id }, patch);
  return findCreation(id, userId);
}

/** Some da tela e leva junto as fotos, o texto e a peça. Fica só a linha do gasto. */
export async function deleteCreation(id: string, userId: string): Promise<void> {
  const { status, photos, modelKey, paintingKey } = await findCreation(id, userId);
  if (OPEN.includes(status)) throw new HttpError(409, "Espere a geração terminar para apagar.");
  await deletePrivate([...photos.filter(Boolean), ...(modelKey ? [modelKey] : []), ...(paintingKey ? [paintingKey] : [])]);
  await creations().update({ id }, { deletedAt: new Date(), photos: [], prompt: "", thumb: null, modelKey: null, paintingKey: null });
}

/** Libera o arquivo. O primeiro custa como qualquer download da loja; os outros, nada. */
export async function releaseCreation(id: string, userId: string, admin: boolean): Promise<AiReleaseDTO> {
  const { creditsEnabled } = await getSettingsEntity();
  return AppDataSource.transaction(async (manager) => {
    await lockUser(manager, userId);
    await bringPlanUpToDate(manager, userId);
    const creation = await manager.findOneBy(AiCreation, { id: UUID.test(id) ? id : randomUUID(), userId, status: "done", modelKey: Not(IsNull()), deletedAt: IsNull() });
    if (!creation) throw new HttpError(404, "Peça não encontrada.");
    const { balance, plan } = await walletOf(userId, manager);
    const cost = creation.releasedAt || admin || !creditsEnabled ? 0 : CREDITS_PER_FILE;
    if (cost > balance) throw new HttpError(402, `Este arquivo custa 1 crédito e você tem ${balance}.`);
    if (!creation.releasedAt) await manager.update(AiCreation, { id }, { releasedAt: new Date() });
    if (cost > 0) await manager.insert(CreditEntry, { userId, creationId: id, amount: -cost, planAmount: -Math.min(cost, Math.max(0, plan)), kind: "download", note: creation.title });
    return { charged: cost, balance: balance - cost };
  });
}

// ---- Pintura ----

const dropFile = (key: string | null) => (key ? deletePrivate([key]).catch((error: Error) => console.error("[estúdio ia] Pintura que sobrou:", error.message)) : undefined);

/** Troca o arquivo da pintura. Cada uma tem o seu nome: a antiga só some depois que a nova está valendo. */
async function swapPainting<T>(id: string, userId: string, painting: Buffer | null, settle: (manager: EntityManager, creation: AiCreation) => Promise<T>): Promise<T> {
  if (painting && (painting.length < 20 || painting[0] !== 0x1f || painting[1] !== 0x8b)) throw new HttpError(400, "A pintura chegou incompleta. Tente de novo.");
  const { modelKey } = await findCreation(id, userId);
  if (!modelKey) throw new HttpError(404, "Peça não encontrada.");
  const key = painting && `ia/${id}/pintura-${randomUUID().slice(0, 8)}`;
  if (key) await putPrivate(key, painting, "application/octet-stream");
  try {
    const { result, old } = await AppDataSource.transaction(async (manager) => {
      await lockUser(manager, userId);
      const creation = await manager.findOneBy(AiCreation, { id, userId, deletedAt: IsNull() });
      if (!creation) throw new HttpError(404, "Peça não encontrada.");
      const result = await settle(manager, creation);
      await manager.update(AiCreation, { id }, { paintingKey: key });
      return { result, old: creation.paintingKey };
    });
    await dropFile(old);
    return result;
  } catch (error) {
    await dropFile(key);
    throw error;
  }
}

/** Guarda a pintura, ou tira com `null`. Não custa nada. */
export async function keepPainting(id: string, userId: string, painting: Buffer | null): Promise<AiCreation> {
  await swapPainting(id, userId, painting, async () => undefined);
  return findCreation(id, userId);
}

/**
 * A separação é calculada no navegador, a partir da textura que a pessoa já pagou, e ela vê o resultado antes.
 * O crédito só sai aqui, junto com a pintura guardada: se uma das duas falha, nenhuma vale. Refazer não custa.
 */
export async function separateColors(id: string, userId: string, admin: boolean, credits: number, painting: Buffer): Promise<AiSeparationDTO> {
  const { prices } = await readAiSettings();
  const { charged, balance } = await swapPainting(id, userId, painting, async (manager, creation) => {
    if (!creation.texture) throw new HttpError(400, "Esta peça não tem textura para separar.");
    await bringPlanUpToDate(manager, userId);
    const { balance, plan } = await walletOf(userId, manager);
    const price = creation.separatedAt ? 0 : prices.colors;
    if (credits !== price) throw new HttpError(409, `O preço mudou para ${price === 1 ? "1 crédito" : `${price} créditos`}. Confira e aplique de novo.`);
    const cost = admin ? 0 : price;
    if (cost > balance) throw new HttpError(402, `Separar as cores custa ${cost === 1 ? "1 crédito" : `${cost} créditos`} e você tem ${balance}.`);
    if (!creation.separatedAt) await manager.update(AiCreation, { id }, { separatedAt: new Date() });
    if (cost > 0) await manager.insert(CreditEntry, { userId, creationId: id, amount: -cost, planAmount: -Math.min(cost, Math.max(0, plan)), kind: "ai_colors", note: `Cores separadas: ${creation.title}`.slice(0, 200) });
    return { charged: cost, balance: balance - cost };
  });
  return { creation: toCreationDTO(await findCreation(id, userId)), charged, balance };
}

/** Quanto do extrato está só reservado. */
export async function reservedOf(userId: string): Promise<number> {
  return -((await AppDataSource.getRepository(CreditEntry).sum("amount", { userId, kind: "ai_hold" })) ?? 0);
}
