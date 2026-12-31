/** Esculpe fora da tela. */
import { buffersOf, carve } from "./carve";
import type { Task } from "./sculptor";

self.onmessage = async ({ data }: MessageEvent<Task>) => {
  try {
    const result = await carve(data, (faces) => self.postMessage({ tick: faces }));
    self.postMessage({ result }, { transfer: buffersOf(result) });
  } catch (error) {
    self.postMessage({ failed: error instanceof Error ? error.message : String(error) });
  }
};
