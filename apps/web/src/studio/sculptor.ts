/**
 * Quem encomenda as malhas esculpidas. A malha fina leva alguns segundos de conta: os andares da peça
 * vão para vários trabalhadores ao mesmo tempo e a tela mostra a foto do modelo, ou a última malha da
 * mesma peça, até ela chegar. A da tela e a do arquivo são a mesma.
 */
import type { Poly } from "./geometry";
import type { Shell } from "./mug";
import { relief, type Bend } from "./relief";
import { lit, surface, type Storey } from "./sculpt";
import { hostOf, volumeOf, type FormKey, type Spec } from "./forms";
import type { VaseKey } from "./vases";

export type Order =
  | { kind: "body"; key: VaseKey; /** No tamanho de desenho, em mm. */ wall: number; floor: number; drain: number }
  /** Peça de medidas livres, do forms.ts. `cell` é a grade, em mm; `storeys`, em quantos pedaços a conta é dividida. */
  | { kind: "form"; key: FormKey; spec: Spec; cell?: number; storeys?: number; careful?: boolean; pieces?: boolean }
  | { kind: "relief"; key: VaseKey | FormKey; spec?: Spec; scale: number; region: Poly[]; height: number; /** Placa e nome são relevos da mesma peça: um não dispensa o outro. */ slot?: string; bend?: Bend };

export type Task =
  | { type: "storey"; order: Exclude<Order, { kind: "relief" }>; cell: number; error: number; index: number; count: number; careful: boolean }
  | { type: "stitch"; parts: Storey[]; /** Guarda todos os pedaços soltos: os dois olhos, as bolinhas. */ pieces: boolean }
  | { type: "relief"; order: Extract<Order, { kind: "relief" }>; cell: number; error: number };

export type TaskResult = { type: "storey"; part: Storey } | { type: "shell"; shell: Shell; shown: Shell; closed: boolean };

/** Grade fina, em mm: mais ou menos o dobro do que o bico de 0,4 consegue mostrar. */
const BODY = { cell: 0.95, error: 0.025 };
const RELIEF = { cell: 0.5, error: 0.015 };
const STOREYS = 8;
/** Quantas malhas ficam guardadas. O bichinho articulado usa umas doze de uma vez. */
const KEEP = 36;
/** Vasos cuja função salta em algum ponto: a conta rápida deixaria buraco, então já começam pela cuidadosa. */
const JUMPY = new Set<VaseKey>(["vase_capybara", "vase_padlock", "vase_rock", "vase_turtle"]);

export interface Sculpture {
  /** Ainda não há malha que preste para mostrar. */
  pending: () => boolean;
  /** Encomenda a malha fina para a tela e larga a encomenda anterior. */
  order: () => void;
  /** A malha para a tela: a melhor que houver agora. */
  shown: () => Shell;
  /** A malha do arquivo. Se a encomenda não ficou pronta, faz a conta na hora. */
  exact: () => Shell;
  ready: () => Promise<void>;
  /** Largura, profundidade e altura, sem escala. */
  size: () => [number, number, number];
}

// ---- Aviso para a tela ----

let version = 0;
let working = false;
const listeners = new Set<() => void>();
const announce = () => listeners.forEach((listener) => listener());
export const onSculpted = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
/** Sobe a cada malha pronta: quem guardou a peça montada sabe que há uma melhor. */
export const sculptVersion = () => version;
export const isSculpting = () => working;
/** Quanto falta, de 0 a 1, contado em pedaços da conta. */
export const sculptProgress = () => (asked ? answered / asked : 0);
let [asked, answered] = [0, 0];

// ---- Trabalhadores ----

interface Queued {
  task: Task;
  owner: Job;
  done: (result: TaskResult) => void;
  failed: (error: Error) => void;
}
const idle: Worker[] = [];
let hired = 0;
let queue: Queued[] = [];
const canWork = typeof Worker !== "undefined";
const LIMIT = canWork ? Math.min(6, Math.max(1, (navigator.hardwareConcurrency || 4) - 1)) : 0;

function dispatch() {
  while (queue.length) {
    const worker = idle.pop() ?? (hired < LIMIT ? (hired++, new Worker(new URL("./vase-worker.ts", import.meta.url), { type: "module" })) : null);
    if (!worker) return;
    const { task, done, failed } = queue.shift()!;
    const release = (alive: boolean) => {
      worker.onmessage = worker.onerror = null;
      if (alive) idle.push(worker);
      else {
        worker.terminate();
        hired--;
      }
      dispatch();
    };
    worker.onmessage = ({ data }: MessageEvent<{ result?: TaskResult; failed?: string }>) => {
      release(true);
      answered++;
      announce();
      if (data.result) done(data.result);
      else failed(new Error(data.failed));
    };
    worker.onerror = (event) => {
      event.preventDefault();
      release(false);
      answered++;
      failed(new Error("O trabalhador que esculpe a peça parou."));
    };
    worker.postMessage(task);
  }
}

const ask = <T extends TaskResult["type"]>(owner: Job, task: Task) =>
  new Promise<Extract<TaskResult, { type: T }>>((done, failed) => {
    asked++;
    queue.push({ task, owner, done: done as Queued["done"], failed });
    dispatch();
  });

// ---- Encomendas ----

interface Job {
  /** Só uma encomenda de cada família interessa: a última. */
  family: string;
  /** Vai para o arquivo: não pode ser largada no meio. */
  held: boolean;
  promise: Promise<void>;
}
interface Made {
  shell: Shell;
  shown: Shell;
}
class Dropped extends Error {}

/** Onde as malhas esculpidas ficam de um dia para o outro. Só o servidor tem: a conta é a mesma para todo mundo. */
export interface ShellShelf {
  get: (id: string) => Promise<Shell | null>;
  put: (id: string, shell: Shell) => Promise<void>;
}
let shelf: ShellShelf | null = null;
export const keepShellsOn = (next: ShellShelf) => {
  shelf = next;
};

const jobs = new Map<string, Job>();
const made = new Map<string, Made>();
/** Encomenda que falhou não é repetida a cada quadro da tela. */
const broken = new Set<string>();
/** A última malha fina de cada vaso, para a régua de parede não voltar ao esboço. */
const latest = new Map<string, Made>();
const familyOf = (order: Order) => (order.kind === "form" ? `form|${order.key}|${order.spec.part ?? ""}` : order.kind === "body" ? `body|${order.key}` : `relief|${order.slot ?? ""}`);
const drafts = new Map<string, Shell>();

function remember<T>(store: Map<string, T>, id: string, value: T, limit: number): T {
  store.delete(id);
  store.set(id, value);
  if (store.size > limit) store.delete(store.keys().next().value!);
  return value;
}

/** Larga o que a tela pediu antes e já não interessa. O que já começou termina e fica guardado. */
function dropStale(order: Order, keep: string) {
  const family = familyOf(order);
  for (const [id, job] of jobs) {
    // Vaso novo na tela dispensa o vaso anterior, seja qual for.
    if (job.held || id === keep || (order.kind === "body" ? !job.family.startsWith("body") : job.family !== family)) continue;
    const waiting = queue.filter(({ owner }) => owner === job);
    queue = queue.filter(({ owner }) => owner !== job);
    asked -= waiting.length;
    for (const { failed } of waiting) failed(new Dropped());
  }
}

async function make(order: Order, job: Job): Promise<Made> {
  if (order.kind === "relief") return ask<"shell">(job, { type: "relief", order, ...RELIEF });
  const form = order.kind === "form" ? order : null;
  const count = form?.storeys ?? STOREYS;
  const cell = form?.cell ?? BODY.cell;
  for (const careful of form?.careful || (!form && JUMPY.has(order.key as VaseKey)) ? [true] : [false, true]) {
    const parts = await Promise.all(Array.from({ length: count }, (_, index) => ask<"storey">(job, { type: "storey", order, cell, error: BODY.error, index, count, careful })));
    const whole = await ask<"shell">(job, { type: "stitch", parts: parts.map(({ part }) => part), pieces: form?.pieces ?? false });
    if (whole.closed) return whole;
  }
  throw new Error("A malha da peça não fechou.");
}

/** Relevo é de cada nome e sai rápido; o resto se repete e vale guardar. */
async function fetchOrMake(id: string, order: Order, job: Job): Promise<Made> {
  if (!shelf || order.kind === "relief") return make(order, job);
  const kept = await shelf.get(id);
  if (kept) return { shell: kept, shown: kept };
  const result = await make(order, job);
  await shelf.put(id, result.shell);
  return result;
}

function start(id: string, order: Order, held: boolean): Job | null {
  if (!canWork || made.has(id) || (broken.has(id) && !held)) return null;
  let job = jobs.get(id);
  if (!job) {
    job = { family: familyOf(order), held, promise: Promise.resolve() };
    const mine = job;
    jobs.set(id, mine);
    mine.promise = fetchOrMake(id, order, mine)
      .then((result) => {
        const { shell, shown } = result;
        remember(made, id, { shell, shown }, KEEP);
        broken.delete(id);
        if (order.kind !== "relief") remember(latest, familyOf(order), { shell, shown }, KEEP);
        version++;
      })
      .catch((error) => {
        if (!(error instanceof Dropped)) broken.add(id);
        throw error;
      })
      .finally(() => {
        jobs.delete(id);
        working = jobs.size > 0;
        if (!working) asked = answered = 0;
        announce();
      });
    // A tela não espera a promessa: a falha dela aparece como esboço que não melhora.
    mine.promise.catch(() => undefined);
  }
  job.held ||= held;
  if (!working) {
    working = true;
    // Fora do desenho da tela em curso.
    queueMicrotask(announce);
  }
  return job;
}

const quick = (order: Order, fine: boolean): Shell => {
  if (order.kind !== "relief") {
    const { field, box } = volumeOf(order);
    const cell = order.kind === "form" ? (order.cell ?? BODY.cell) : BODY.cell;
    return surface(field, box, cell * (fine ? 1.35 : 2.9), order.kind === "form" && order.pieces);
  }
  const { volume, box } = relief(hostOf(order), order.scale, order.region, order.height, fine ? 0.6 : 1.1, order.bend);
  return surface(volume, box, fine ? 0.6 : 1.1, true);
};

export function sculpture(order: Order, mark = ""): Sculpture {
  const { region: _, ...plain } = order as Order & { region?: Poly[] };
  const id = order.kind + JSON.stringify(plain) + mark;
  let kept: Made | undefined;
  const best = () => (kept ??= made.get(id));
  const good = () => best()?.shown ?? (order.kind === "relief" ? undefined : latest.get(familyOf(order))?.shown);
  // O esboço só aparece onde não há trabalhador, ou se ele falhar.
  const draft = (): Shell => good() ?? drafts.get(id) ?? remember(drafts, id, lit(quick(order, false)), KEEP);
  return {
    pending: () => canWork && !broken.has(id) && !good(),
    order: () => {
      if (best()) return;
      dropStale(order, id);
      start(id, order, false);
    },
    shown: draft,
    exact: () => best()?.shell ?? quick(order, true),
    ready: async () => {
      if (best()) return;
      // Sem trabalhador, ou se ele falhar, o `exact` faz a conta aqui mesmo.
      await start(id, order, true)?.promise.catch(() => undefined);
      best();
    },
    size: () => {
      const { points } = draft();
      const [low, high] = [[Infinity, Infinity, 0], [-Infinity, -Infinity, 0]];
      for (let i = 0; i < points.length; i++) {
        if (points[i] < low[i % 3]) low[i % 3] = points[i];
        if (points[i] > high[i % 3]) high[i % 3] = points[i];
      }
      return [high[0] - low[0], high[1] - low[1], high[2]];
    },
  };
}
