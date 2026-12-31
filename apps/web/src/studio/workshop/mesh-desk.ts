/** A porta da tela para o worker que guarda e trabalha a malha da pessoa. */
import { useEffect, useMemo } from "react";
import type { MaterialKey } from "../../lib/bambu-project";
import type { CutResult, Cuts, PinRule } from "./mesh-cut";
import type { Sliced, Solid } from "./mesh-file";
import type { Axis, Report } from "./mesh-measure";
import type { Written } from "./mesh-write";

/** Qual peça do arquivo, virada e aumentada como. */
export interface Pose {
  item: number;
  turns: Axis[];
  scale: number;
}
export interface Opened {
  items: { name: string; count: number; triangles: number; size: [number, number, number] }[];
  sliced: Sliced | null;
}
export interface MeshTasks {
  open: { in: { name: string; bytes: ArrayBuffer }; out: Opened };
  view: { in: Pose; out: Solid };
  measure: { in: { pose: Pose; material: MaterialKey; infill: number }; out: Report };
  cut: { in: { pose: Pose; cuts: Cuts; rule: PinRule | null }; out: CutResult };
  write: { in: { title: string; bed: number; material: MaterialKey }; out: Written };
}
export interface MeshTask {
  id: number;
  kind: keyof MeshTasks;
  input: unknown;
}

export class MeshDesk {
  private worker: Worker | null = null;
  private waiting = new Map<number, { resolve: (value: never) => void; reject: (reason: Error) => void }>();
  private last = 0;

  ask<Kind extends keyof MeshTasks>(kind: Kind, input: MeshTasks[Kind]["in"]): Promise<MeshTasks[Kind]["out"]> {
    if (!this.worker) {
      this.worker = new Worker(new URL("./mesh-worker.ts", import.meta.url), { type: "module" });
      this.worker.onmessage = ({ data }: MessageEvent<{ id: number; result?: unknown; failed?: string }>) => {
        const wait = this.waiting.get(data.id);
        this.waiting.delete(data.id);
        if (data.failed) wait?.reject(new Error(data.failed));
        else wait?.resolve(data.result as never);
      };
      this.worker.onerror = () => {
        for (const { reject } of this.waiting.values()) reject(new Error("Não consegui trabalhar com essa malha neste aparelho."));
        this.close();
      };
    }
    return new Promise((resolve, reject) => {
      const id = ++this.last;
      this.waiting.set(id, { resolve, reject });
      this.worker!.postMessage({ id, kind, input }, kind === "open" ? [(input as MeshTasks["open"]["in"]).bytes] : []);
    });
  }

  close() {
    this.worker?.terminate();
    this.worker = null;
    this.waiting.clear();
  }
}

export function useMeshDesk(): MeshDesk {
  const desk = useMemo(() => new MeshDesk(), []);
  useEffect(() => () => desk.close(), [desk]);
  return desk;
}
