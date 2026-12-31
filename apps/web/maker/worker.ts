/** A thread que monta os arquivos. Quem abre, vigia e fecha é a API (modules/studio/maker.ts). */
import { CARVER } from "./shims";
import { readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parentPort, workerData } from "node:worker_threads";
import { buffersOf, carve } from "../src/studio/carve";
import { readFontsWith } from "../src/studio/font-file";
import { Refusal } from "../src/studio/refusal";
import { keepShellsOn } from "../src/studio/sculptor";
import type { Task } from "../src/studio/sculptor";
import { make, type MakeOrder } from "./make";
import { diskShelf } from "./shell-shelf";

if (workerData === CARVER) startCarver();
else startMaker(workerData as { storage: { shown: string; real: string } });

/** Uma das ajudantes, abertas pelo `shims.ts`: só esculpe. */
function startCarver() {
  parentPort!.on("message", async (task: Task) => {
    try {
      const result = await carve(task);
      parentPort!.postMessage({ result }, buffersOf(result) as ArrayBuffer[]);
    } catch (error) {
      parentPort!.postMessage({ failed: String(error) });
    }
  });
}

function startMaker({ storage }: { storage: { shown: string; real: string } }) {
  /** Este arquivo roda de `maker/dist`. */
  const PUBLIC = fileURLToPath(new URL("../../public/", import.meta.url));
  const FONTS = resolve(PUBLIC, "fonts") + sep;
  keepShellsOn(diskShelf(fileURLToPath(new URL("./shells/", import.meta.url)), fileURLToPath(import.meta.url)));

  readFontsWith(async (url) => {
    if (url.startsWith("/")) {
      const path = resolve(PUBLIC, `.${url}`);
      if (!path.startsWith(FONTS)) throw new Error("Fonte fora da pasta.");
      const file = await readFile(path);
      return file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer;
    }
    // As fontes enviadas pelo admin ficam no MinIO, que daqui atende em outro endereço.
    if (!url.startsWith(`${storage.shown}/`)) throw new Error("Fonte de endereço desconhecido.");
    const answer = await fetch(storage.real + url.slice(storage.shown.length), { signal: AbortSignal.timeout(10_000) });
    if (!answer.ok) throw new Error(`A fonte ${url} não abriu.`);
    return answer.arrayBuffer();
  });

  parentPort!.on("message", async (order: MakeOrder) => {
    try {
      const { bytes, ...rest } = await make(order);
      // Cópia do tamanho exato: o buffer do compactador pode ter sobra.
      const file = bytes.slice();
      parentPort!.postMessage({ made: { ...rest, bytes: file } }, [file.buffer]);
    } catch (error) {
      parentPort!.postMessage(error instanceof Refusal ? { refused: error.message } : { failed: error instanceof Error ? (error.stack ?? error.message) : String(error) });
    }
  });
}
