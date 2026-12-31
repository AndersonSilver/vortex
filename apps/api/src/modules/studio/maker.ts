/**
 * Encomenda os arquivos .3mf ao gerador (apps/web/maker), que roda em threads separadas: uma peça
 * pesada leva segundos de conta e não pode parar a loja. Aqui ficam a fila, os limites e a vigilância.
 */
import { statSync } from "node:fs";
import { availableParallelism } from "node:os";
import { resolve } from "node:path";
import { Worker } from "node:worker_threads";
import type { PersonalizationFontDTO, PersonalizedProductDetailDTO, PersonalizedProductDTO } from "@vortex/shared";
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
/** `refused` traz um aviso escrito para a pessoa; `failed`, um erro do código, que só vai para o log. */
type Answer = { made: Made } | { refused: string } | { failed: string };

/** O mesmo caminho vale a partir de `src` e de `dist`. */
const BUNDLE = resolve(__dirname, "../../../../web/maker/dist/maker.mjs");
/** Cada uma pode ocupar perto de 1 GB numa peça grande. */
const SEATS = availableParallelism() > 3 ? 2 : 1;
const MAX_WAITING = 20;
/** Quantos pedidos da mesma pessoa podem estar na fila ou em andamento. */
const MAX_EACH = 3;
const TIMEOUT_MS = 3 * 60_000;
/** Parada este tempo, a thread fecha e devolve a memória. */
const REST_MS = 5 * 60_000;
/** Depois de tantos arquivos a thread é trocada: as fontes e malhas que ela guarda não crescem para sempre. */
const JOBS_PER_THREAD = 60;

interface Job {
  order: MakeOrder;
  owner: string;
  gone: () => boolean;
  done: (made: Made | null) => void;
  failed: (error: Error) => void;
}
interface Seat {
  worker: Worker;
  /** De quando é o gerador que ela carregou: em desenvolvimento ele muda. */
  version: number;
  jobs: number;
  job: Job | null;
  timer?: NodeJS.Timeout;
}

const seats = new Set<Seat>();
const waiting: Job[] = [];
const BROKEN = "Não consegui gerar este arquivo. Nada foi cobrado. Tente de novo em instantes.";

function close(seat: Seat) {
  clearTimeout(seat.timer);
  seats.delete(seat);
  void seat.worker.terminate();
}

function finish(seat: Seat, settle: (job: Job) => void) {
  const { job } = seat;
  if (!job) return;
  seat.job = null;
  settle(job);
}

function open(version: number): Seat {
  const { publicEndpoint, endpoint } = env.minio;
  const worker = new Worker(BUNDLE, { execArgv: [], workerData: { storage: { shown: publicEndpoint, real: endpoint } }, resourceLimits: { maxOldGenerationSizeMb: 1536 } });
  const seat: Seat = { worker, version, jobs: 0, job: null };
  worker.on("message", (answer: Answer) => {
    clearTimeout(seat.timer);
    finish(seat, (job) => {
      if ("made" in answer) return job.done(answer.made);
      if ("refused" in answer) return job.failed(new HttpError(422, answer.refused));
      console.error(`[estúdio] Falha ao gerar ${job.order.slug}:`, answer.failed);
      job.failed(new HttpError(500, BROKEN));
    });
    if (seat.jobs >= JOBS_PER_THREAD) close(seat);
    else seat.timer = setTimeout(() => close(seat), REST_MS).unref();
    dispatch();
  });
  // Faltou memória, ou o gerador nem abriu.
  worker.on("error", (error) => {
    console.error(`[estúdio] O gerador caiu em ${seat.job?.order.slug ?? "repouso"}:`, error.message);
    close(seat);
    finish(seat, (job) => job.failed(new HttpError(500, BROKEN)));
    dispatch();
  });
  worker.unref();
  seats.add(seat);
  return seat;
}

function freeSeat(): Seat | null {
  const version = statSync(BUNDLE, { throwIfNoEntry: false })?.mtimeMs;
  if (!version) throw new HttpError(503, "O gerador de arquivos não está pronto. Tente de novo em instantes.");
  for (const seat of [...seats]) if (!seat.job && seat.version !== version) close(seat);
  return [...seats].find((seat) => !seat.job) ?? (seats.size < SEATS ? open(version) : null);
}

function dispatch() {
  while (waiting.length) {
    if (waiting[0].gone()) {
      waiting.shift()!.done(null);
      continue;
    }
    let seat: Seat | null;
    try {
      seat = freeSeat();
    } catch (error) {
      waiting.shift()!.failed(error as Error);
      continue;
    }
    if (!seat) return;
    const [job, taken] = [waiting.shift()!, seat];
    clearTimeout(taken.timer);
    taken.job = job;
    taken.jobs++;
    taken.timer = setTimeout(() => {
      console.error(`[estúdio] ${job.order.slug} passou de ${TIMEOUT_MS / 1000} s.`);
      close(taken);
      finish(taken, () => job.failed(new HttpError(422, "Este arquivo ficou pesado demais para gerar. Tire detalhes ou peças e tente de novo. Nada foi cobrado.")));
      dispatch();
    }, TIMEOUT_MS);
    taken.worker.postMessage(job.order);
  }
}

/** Gera um arquivo, esperando a vez. Se a pessoa desistir na fila, a resposta é nula. */
export function makeFile(order: MakeOrder, owner: string, gone: () => boolean): Promise<Made | null> {
  const mine = [...waiting, ...[...seats].flatMap(({ job }) => job ?? [])].filter((job) => job.owner === owner && !job.gone()).length;
  if (mine >= MAX_EACH) throw new HttpError(429, "Espere os outros arquivos ficarem prontos e tente de novo.");
  if (waiting.length >= MAX_WAITING) throw new HttpError(503, "Muita gente gerando arquivo agora. Tente de novo em um minuto.");
  return new Promise((done, failed) => {
    waiting.push({ order, owner, gone, done, failed });
    dispatch();
  });
}
