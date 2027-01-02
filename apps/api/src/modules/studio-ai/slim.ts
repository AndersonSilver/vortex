/** Alivia a peça que veio do gerador, numa thread à parte: a conta leva segundos e não pode parar a loja. */
import { resolve } from "node:path";
import { Worker } from "node:worker_threads";

/** O mesmo caminho vale a partir de `src` e de `dist`. */
const BUNDLE = resolve(__dirname, "../../../../web/maker/dist/slimmer.mjs");
/** Peça menor que isto nem chega perto do limite de triângulos. */
const SMALL_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 2 * 60_000;

/** Uma de cada vez: duas malhas grandes juntas pesam demais na memória. */
let last: Promise<unknown> = Promise.resolve();

/** A peça já foi paga: se a conta não sair, ela é guardada como veio. */
export function slim(bytes: Buffer): Promise<Buffer> {
  if (bytes.length < SMALL_BYTES) return Promise.resolve(bytes);
  const turn = last.then(() => work(bytes)).catch((error: Error) => {
    console.error("[estúdio ia] A peça ficou com a malha que veio:", error.message);
    return bytes;
  });
  last = turn;
  return turn;
}

function work(bytes: Buffer): Promise<Buffer> {
  return new Promise((done, failed) => {
    const worker = new Worker(BUNDLE, { execArgv: [], workerData: new Uint8Array(bytes), resourceLimits: { maxOldGenerationSizeMb: 1024 } });
    const timer = setTimeout(() => {
      failed(new Error(`Passou de ${TIMEOUT_MS / 1000} s.`));
      void worker.terminate();
    }, TIMEOUT_MS);
    worker.once("message", (lighter: Uint8Array | null) => {
      done(lighter ? Buffer.from(lighter.buffer, lighter.byteOffset, lighter.byteLength) : bytes);
      void worker.terminate();
    });
    worker.once("error", failed);
    worker.once("exit", () => {
      clearTimeout(timer);
      failed(new Error("A conta parou no meio."));
    });
  });
}
