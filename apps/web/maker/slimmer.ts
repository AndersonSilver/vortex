/** A thread que alivia uma peça do Estúdio IA. Quem abre e fecha é a API (modules/studio-ai/slim.ts). */
import { getPriority, setPriority } from "node:os";
import { parentPort, workerData } from "node:worker_threads";
import { slimGlb } from "./slim-glb";

// A loja vem primeiro. No Linux isto vale só para esta thread.
setPriority(Math.max(10, getPriority()));
void slimGlb(workerData as Uint8Array).then((slim) => parentPort!.postMessage(slim, slim ? [slim.buffer as ArrayBuffer] : []));
