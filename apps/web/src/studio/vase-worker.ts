/** Esculpe fora da tela: cada pedido é um andar de um vaso, um nome em relevo ou a costura dos andares. */
import type { Field } from "./field";
import { relief } from "./relief";
import { closed, lighten, lit, sculpt, stitch, storey, type Storey } from "./sculpt";
import type { Order, Task, TaskResult } from "./sculptor";
import { hollow, VASES, type Vase, type VaseKey } from "./vases";

const drawn = new Map<VaseKey, Vase>();
const vaseOf = (key: VaseKey): Vase => {
  if (!drawn.has(key)) drawn.set(key, VASES[key]());
  return drawn.get(key)!;
};

/** O volume pedido. O último fica na mão: os andares do mesmo vaso chegam em seguida. */
let last: { id: string; field: Field } | null = null;
function bodyOf(order: Extract<Order, { kind: "body" }>): Field {
  const id = JSON.stringify(order);
  if (last?.id !== id) last = { id, field: hollow(vaseOf(order.key), order.wall, order.floor, order.drain) };
  return last.field;
}

async function run(task: Task): Promise<TaskResult> {
  if (task.type === "storey") {
    const part = storey(bodyOf(task.order), vaseOf(task.order.key).box, task.cell, task.index, task.count, task.careful);
    return { type: "storey", part: await lighten(part, task.error) };
  }
  if (task.type === "stitch") {
    const shell = stitch(task.parts);
    return { type: "shell", shell, shown: lit(shell), closed: closed(shell.faces) };
  }
  const { volume, box } = relief(vaseOf(task.order.key), task.order.scale, task.order.region, task.order.height, task.cell);
  const shell = await sculpt(volume, box, task.cell, task.error, true);
  return { type: "shell", shell, shown: lit(shell), closed: true };
}

const buffersOf = (result: TaskResult): Transferable[] => {
  const lists: unknown[] = result.type === "storey" ? storeyLists(result.part) : [result.shell, result.shown].flatMap((shell) => [shell.points, shell.faces, shell.normals]);
  // O mesmo pedaço de memória não pode ir duas vezes.
  return [...new Set(lists.filter(ArrayBuffer.isView).map((list) => list.buffer as ArrayBuffer))];
};
const storeyLists = ({ points, normals, faces, seam }: Storey) => [points, normals, faces, seam.index, seam.key];

self.onmessage = async ({ data }: MessageEvent<Task>) => {
  try {
    const result = await run(data);
    self.postMessage({ result }, { transfer: buffersOf(result) });
  } catch (error) {
    self.postMessage({ failed: error instanceof Error ? error.message : String(error) });
  }
};
