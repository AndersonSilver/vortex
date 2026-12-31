/**
 * Encomenda os arquivos .3mf ao gerador (apps/web/maker), que roda em threads separadas: uma peça
 * pesada leva segundos de conta e não pode parar a loja. Aqui ficam as filas, os limites e a vigilância.
 *
 * São duas pistas. Todo pedido começa na rápida, que só monta o arquivo. Se a malha da peça ainda não
 * existe, ele passa para a de esculpir, e quem pediu um chaveiro não espera a caneca do vizinho. Na folga,
 * a pista de esculpir adianta as malhas que devem ser pedidas.
 */
import { statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { availableParallelism } from "node:os";
import { resolve } from "node:path";
import { Worker } from "node:worker_threads";
import type { PersonalizationFontDTO, PersonalizedProductDetailDTO, PersonalizedProductDTO, StudioQueueDTO } from "@vortex/shared";
import { env } from "../../config/env";
import { HttpError } from "../../utils/async-handler";

export interface MakeOrder {
  slug: string;
  recipe: unknown;
  material: string;
  product?: PersonalizedProductDetailDTO;
  products?: PersonalizedProductDTO[];
  fonts?: PersonalizationFontDTO[];
}
export interface Made {
  modelName: string;
  title: string;
  fileName: string;
  summary: string;
  caution: string;
  bytes: Uint8Array;
}
/**
 * `refused` traz um aviso escrito para a pessoa; `failed`, um erro do código, que só vai para o log.
 * `heavy`: falta esculpir. `prepared`: a malha ficou guardada, e `more` diz se o modelo tem outras opções.
 */
type Answer = { made: Made } | { refused: string } | { failed: string } | { heavy: true } | { prepared: true; more: boolean };
type LaneName = "quick" | "carve";

/** O mesmo caminho vale a partir de `src` e de `dist`. */
const DIST = resolve(__dirname, "../../../../web/maker/dist");
const BUNDLE = resolve(DIST, "maker.mjs");
/** Quantos podem esperar em cada pista. A de esculpir anda devagar: mais gente que isto esperaria demais. */
const ROOM: Record<LaneName, number> = { quick: 150, carve: 12 };
/** Quantos pedidos da mesma pessoa podem estar na fila ou em andamento. */
const MAX_EACH = 3;
const TIMEOUT_MS = 4 * 60_000;
/** Parada este tempo, a thread fecha e devolve a memória. */
const REST_MS = 5 * 60_000;
/** Depois de tantos arquivos a thread é trocada: as fontes e malhas que ela guarda não crescem para sempre. */
const JOBS_PER_THREAD = 60;
/** Quanto um pedido demora enquanto não se sabe. */
const GUESS_MS: Record<LaneName, number> = { quick: 2000, carve: 30_000 };
/** Um pedido leve passa na frente de um pesado, desde que o pesado não esteja esperando há este múltiplo da própria demora. */
const PATIENCE = 3;

interface Job {
  order: MakeOrder;
  owner: string;
  /** O que a tela usa para perguntar em que pé está. */
  ticket?: string;
  gone: () => boolean;
  done: (made: Made | null) => void;
  failed: (error: Error) => void;
  /** Quando entrou na pista. */
  since: number;
}
/** Malha adiantada na folga. Ninguém está esperando por ela. */
interface Chore {
  order: MakeOrder;
  /** Quem está com este desenho na tela. Sem dono, é da lista de modelos da loja. */
  owner?: string;
  step?: number;
  tries: number;
  done?: (more: boolean) => void;
}
interface Seat {
  lane: Lane;
  worker: Worker;
  /** De quando é o gerador que ela carregou: em desenvolvimento ele muda. */
  version: number;
  jobs: number;
  job: Job | null;
  chore: Chore | null;
  since: number;
  timer?: NodeJS.Timeout;
}
interface Lane {
  name: LaneName;
  limit: number;
  seats: Set<Seat>;
  waiting: Job[];
}

const lane = (name: LaneName, limit: number): Lane => ({ name, limit, seats: new Set(), waiting: [] });
const lanes: Record<LaneName, Lane> = { quick: lane("quick", availableParallelism() > 3 ? 2 : 1), carve: lane("carve", 1) };
let chores: Chore[] = [];
/** Pedidos de tela que cabem na lista da folga. O mais antigo dá lugar. */
const MAX_CHORES = 10;
const BROKEN = "Não consegui gerar este arquivo. Nada foi cobrado. Tente de novo em instantes.";
const BUSY = "Muita gente gerando arquivo agora. Tente de novo em alguns minutos. Nada foi cobrado.";

/** Quanto cada modelo costuma demorar em cada pista e, sem nome de modelo, a média da pista. */
const paces = new Map<string, number>();
const paceOf = (name: LaneName, { slug }: MakeOrder) => paces.get(`${name} ${slug}`) ?? paces.get(name) ?? GUESS_MS[name];
function learn(name: LaneName, { slug }: MakeOrder, took: number) {
  for (const key of [`${name} ${slug}`, name]) {
    const before = paces.get(key);
    paces.set(key, before === undefined ? took : before * 0.7 + took * 0.3);
  }
}

function close(seat: Seat) {
  clearTimeout(seat.timer);
  seat.lane.seats.delete(seat);
  void seat.worker.terminate();
}

function finish(seat: Seat, settle: (job: Job) => void) {
  const { job, chore } = seat;
  seat.job = seat.chore = null;
  if (job) settle(job);
  // Malha que não saiu na folga não faz falta: quem pedir o arquivo tenta de novo.
  chore?.done?.(false);
}

/** Põe a fila na ordem. Refeita a cada demora aprendida: quem entrou antes de se saber que era leve também passa na frente. */
function arrange({ name, waiting }: Lane) {
  const turn = (job: Job) => job.since + (name === "quick" ? PATIENCE * paceOf(name, job.order) : 0);
  waiting.sort((a, b) => turn(a) - turn(b));
}

function enqueue(to: Lane, job: Job) {
  to.waiting.push(job);
  arrange(to);
}

/** A malha não existe: o pedido muda de pista e, se preciso, interrompe o que se fazia por folga. */
function sendToCarve(job: Job) {
  const { carve } = lanes;
  if (carve.waiting.length >= ROOM.carve) {
    // Fica na lista da folga: quando a pessoa tentar de novo, a malha pode já estar pronta.
    prepareSoon(job.order, job.owner);
    return job.failed(new HttpError(503, BUSY));
  }
  enqueue(carve, { ...job, since: Date.now() });
  for (const seat of [...carve.seats]) {
    const { chore } = seat;
    // Se é justamente o desenho desta pessoa que está sendo adiantado, esperar sai mais barato.
    if (!chore || (chore.owner === job.owner && chore.order.slug === job.order.slug)) continue;
    seat.chore = null;
    close(seat);
    if (chore.tries < 3) chores.unshift({ ...chore, tries: chore.tries + 1 });
    else chore.done?.(false);
  }
}

function open(home: Lane, version: number): Seat {
  const { publicEndpoint, endpoint } = env.minio;
  const worker = new Worker(BUNDLE, { execArgv: [], workerData: { storage: { shown: publicEndpoint, real: endpoint } }, resourceLimits: { maxOldGenerationSizeMb: 1536 } });
  const seat: Seat = { lane: home, worker, version, jobs: 0, job: null, chore: null, since: 0 };
  worker.on("message", (answer: Answer) => {
    clearTimeout(seat.timer);
    const { job, chore } = seat;
    if ("prepared" in answer) {
      seat.chore = null;
      chore?.done?.(answer.more);
    } else if ("heavy" in answer) {
      seat.job = null;
      if (job) sendToCarve(job);
    } else {
      const order = job?.order ?? chore?.order;
      if (job && "made" in answer) {
        learn(home.name, job.order, Date.now() - seat.since);
        arrange(home);
      }
      if ("failed" in answer) console.error(`[estúdio] Falha ao gerar ${order?.slug}:`, answer.failed);
      finish(seat, (own) => {
        if ("made" in answer) return own.done(answer.made);
        own.failed("refused" in answer ? new HttpError(422, answer.refused) : new HttpError(500, BROKEN));
      });
    }
    if (seat.jobs >= JOBS_PER_THREAD) close(seat);
    else seat.timer = setTimeout(() => close(seat), REST_MS).unref();
    dispatch();
  });
  // Faltou memória, ou o gerador nem abriu.
  worker.on("error", (error) => {
    console.error(`[estúdio] O gerador caiu em ${(seat.job ?? seat.chore)?.order.slug ?? "repouso"}:`, error.message);
    close(seat);
    finish(seat, (job) => job.failed(new HttpError(500, BROKEN)));
    dispatch();
  });
  worker.unref();
  home.seats.add(seat);
  return seat;
}

function freeSeat(home: Lane): Seat | null {
  const version = statSync(BUNDLE, { throwIfNoEntry: false })?.mtimeMs;
  if (!version) throw new HttpError(503, "O gerador de arquivos não está pronto. Tente de novo em instantes.");
  for (const seat of [...home.seats]) if (!seat.job && !seat.chore && seat.version !== version) close(seat);
  return [...home.seats].find((seat) => !seat.job && !seat.chore) ?? (home.seats.size < home.limit ? open(home, version) : null);
}

function work(seat: Seat, order: MakeOrder, message: { mode: "quick" | "carve" | "prepare"; step?: number }) {
  clearTimeout(seat.timer);
  seat.jobs++;
  seat.since = Date.now();
  seat.timer = setTimeout(() => {
    console.error(`[estúdio] ${order.slug} passou de ${TIMEOUT_MS / 1000} s.`);
    close(seat);
    finish(seat, (job) => job.failed(new HttpError(422, "Este arquivo ficou pesado demais para gerar. Tire detalhes ou peças e tente de novo. Nada foi cobrado.")));
    dispatch();
  }, TIMEOUT_MS);
  seat.worker.postMessage({ order, ...message });
}

function serve(home: Lane) {
  while (home.waiting.length) {
    if (home.waiting[0].gone()) {
      home.waiting.shift()!.done(null);
      continue;
    }
    let seat: Seat | null;
    try {
      seat = freeSeat(home);
    } catch (error) {
      home.waiting.shift()!.failed(error as Error);
      continue;
    }
    if (!seat) return;
    seat.job = home.waiting.shift()!;
    work(seat, seat.job.order, { mode: home.name });
  }
}

function dispatch() {
  serve(lanes.quick);
  serve(lanes.carve);
  if (!chores.length || lanes.quick.waiting.length || lanes.carve.waiting.length) return;
  let seat: Seat | null = null;
  try {
    seat = freeSeat(lanes.carve);
  } catch {
    // Sem gerador não há o que adiantar.
  }
  if (!seat) return;
  seat.chore = chores.shift()!;
  work(seat, seat.chore.order, { mode: "prepare", step: seat.chore.step });
}

const active = () => Object.values(lanes).flatMap(({ waiting, seats }) => [...waiting, ...[...seats].flatMap(({ job }) => job ?? [])]);

/** Gera um arquivo, esperando a vez. Se a pessoa desistir na fila, a resposta é nula. */
export function makeFile(order: MakeOrder, owner: string, gone: () => boolean, ticket?: string): Promise<Made | null> {
  const mine = active().filter((job) => job.owner === owner && !job.gone()).length;
  if (mine >= MAX_EACH) throw new HttpError(429, "Espere os outros arquivos ficarem prontos e tente de novo.");
  const { quick } = lanes;
  // Quem fechou a página não guarda lugar.
  for (const job of quick.waiting.filter((item) => item.gone())) job.done(null);
  quick.waiting = quick.waiting.filter((item) => !item.gone());
  if (quick.waiting.length >= ROOM.quick) throw new HttpError(503, BUSY);
  return new Promise((done, failed) => {
    enqueue(quick, { order, owner, ticket, gone, done, failed, since: Date.now() });
    dispatch();
  });
}

/** Em que pé está um pedido. Nulo quando ele já saiu ou não existe. */
export function placeOf(ticket: string): StudioQueueDTO | null {
  for (const { name, seats, waiting, limit } of Object.values(lanes)) {
    const left = [...seats].flatMap(({ job, chore, since }) => {
      const order = job?.order ?? chore?.order;
      return order ? [Math.max(1000, paceOf(name, order) - (Date.now() - since))] : [];
    });
    const running = [...seats].find(({ job }) => job?.ticket === ticket);
    const seconds = (ms: number) => Math.max(1, Math.round(ms / 1000));
    if (running) return { stage: name === "quick" ? "making" : "carving", ahead: 0, seconds: seconds(paceOf(name, running.job!.order) - (Date.now() - running.since)) };
    const place = waiting.findIndex((job) => job.ticket === ticket);
    if (place < 0) continue;
    const before = waiting.slice(0, place).reduce((sum, job) => sum + paceOf(name, job.order), 0);
    return { stage: "waiting", ahead: place + left.length, seconds: seconds((before + left.reduce((sum, ms) => sum + ms, 0)) / limit + paceOf(name, waiting[place].order)) };
  }
  return null;
}

/** A pessoa está com um desenho que ninguém esculpiu. Na folga, a malha dele fica pronta para quando ela baixar. */
export function prepareSoon(order: MakeOrder, owner: string) {
  const kept = chores.filter((chore) => chore.owner !== owner);
  const asked = kept.filter((chore) => chore.owner);
  if (asked.length >= MAX_CHORES) kept.splice(kept.indexOf(asked[asked.length - 1]), 1);
  chores = [{ order, owner, tries: 0 }, ...kept];
  dispatch();
}

/** Quantas opções de cada modelo a folga adianta. */
const MAX_STEPS = 60;
/** Na folga, esculpe todos os modelos como abrem e, depois, com cada opção trocada. O que já existe passa direto. */
export async function prepareShop(orders: MakeOrder[]) {
  const began = Date.now();
  let open = orders;
  for (let step = 0; open.length && step <= MAX_STEPS; step++) {
    const more = await Promise.all(
      open.map(
        (order) =>
          new Promise<boolean>((done) => {
            chores.push({ order, step, tries: 0, done });
            dispatch();
          }),
      ),
    );
    open = open.filter((_, index) => more[index]);
    if (step === 0) console.log(`[estúdio] ${open.length} modelos esculpidos prontos para abrir na hora, em ${Math.round((Date.now() - began) / 1000)} s.`);
  }
}

/** A malha de tela de uma peça, já comprimida em gzip. `name` é a marca da encomenda. */
export async function readView(name: string): Promise<Buffer | null> {
  try {
    const version = await readFile(resolve(DIST, "sculpt-version.txt"), "utf8");
    return await readFile(resolve(DIST, "shells", `${name}.${version}.view`));
  } catch {
    return null;
  }
}
