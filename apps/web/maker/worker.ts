/** A thread que monta os arquivos. Quem abre, vigia e fecha é a API (modules/studio/maker.ts). */
// Precisa vir antes de tudo: o `sculptor.ts` olha se há `Worker` assim que é lido.
import { CARVER } from "./shims";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { getPriority, setPriority } from "node:os";
import { resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parentPort, workerData } from "node:worker_threads";
import { buffersOf, carve } from "../src/studio/carve";
import { readFontsWith } from "../src/studio/font-file";
import { Refusal } from "../src/studio/refusal";
import { keepShellsOn } from "../src/studio/sculptor";
import type { Task } from "../src/studio/sculptor";
import { enter, Heavy, noteMiss, type Mode } from "./lane";
import { keepLightOn } from "./lighter";
import { make, prepareModel, type MakeOrder } from "./make";
import { diskShelf } from "./shell-shelf";

/** Quanto o gerador cede a vez para o resto do servidor, de 0 a 19. */
const NICE = 10;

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

/** `step`: no preparo de um modelo, qual opção trocar. */
export interface Wanted {
  order: MakeOrder;
  mode: Mode;
  step?: number;
}

function startMaker({ storage }: { storage: { shown: string; real: string } }) {
  /** Este arquivo roda de `maker/dist`. */
  const PUBLIC = fileURLToPath(new URL("../../public/", import.meta.url));
  const FONTS = resolve(PUBLIC, "fonts") + sep;
  // A loja vem primeiro. No Linux isto vale só para esta thread e para as ajudantes que ela abrir.
  // Se a API já roda com prioridade mais baixa, o sistema não deixa subir: fica a que está.
  setPriority(Math.max(NICE, getPriority()));
  const [shells, version] = [fileURLToPath(new URL("./shells/", import.meta.url)), readFileSync(new URL("./sculpt-version.txt", import.meta.url), "utf8")];
  keepShellsOn(diskShelf(shells, version, noteMiss));
  keepLightOn(shells, version);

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

  parentPort!.on("message", async ({ order, mode, step }: Wanted) => {
    try {
      enter(mode);
      if (step !== undefined) return parentPort!.postMessage({ prepared: true, more: await prepareModel(order, step) });
      const { bytes, ...rest } = await make(order);
      if (mode === "prepare") return parentPort!.postMessage({ prepared: true, more: false });
      // Cópia do tamanho exato: arquivo pequeno mora num pedaço de memória que o Node divide com outros.
      const file = new Uint8Array(bytes);
      parentPort!.postMessage({ made: { ...rest, bytes: file } }, [file.buffer]);
    } catch (error) {
      if (error instanceof Heavy) return parentPort!.postMessage({ heavy: true });
      parentPort!.postMessage(error instanceof Refusal ? { refused: error.message } : { failed: error instanceof Error ? (error.stack ?? error.message) : String(error) });
    }
  });
}
