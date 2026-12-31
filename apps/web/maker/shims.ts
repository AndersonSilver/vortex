/**
 * O que o código da tela espera do navegador e o Node não tem. Precisa ser o primeiro import: o
 * `sculptor.ts` olha se há `Worker` assim que é lido.
 */
import { DOMParser } from "@xmldom/xmldom";
import { availableParallelism } from "node:os";
import { Worker } from "node:worker_threads";
import type { Task } from "../src/studio/sculptor";

/** Marca a thread que só esculpe. */
export const CARVER = "carver";
/** Quantas esculpem ao mesmo tempo. Com duas CPUs usam as duas: elas cedem a vez para a API (worker.ts). */
const CARVERS = Math.min(4, Math.max(2, availableParallelism() - 1));

/** O `Worker` do navegador, com as threads do Node. Todas rodam este mesmo módulo. */
class BrowserWorker {
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: ((event: { preventDefault: () => void }) => void) | null = null;
  private thread = new Worker(new URL(import.meta.url), { workerData: CARVER, resourceLimits: { maxOldGenerationSizeMb: 512 } });
  constructor() {
    this.thread.on("message", (data) => this.onmessage?.({ data }));
    this.thread.on("error", () => this.onerror?.({ preventDefault: () => undefined }));
  }
  postMessage(task: Task) {
    this.thread.postMessage(task);
  }
  terminate() {
    void this.thread.terminate();
  }
}

const world = { Worker: BrowserWorker, DOMParser, /* O `sculptor.ts` deixa duas de folga. */ navigator: { hardwareConcurrency: CARVERS + 2 } };
for (const [name, value] of Object.entries(world)) Object.defineProperty(globalThis, name, { value, configurable: true });
