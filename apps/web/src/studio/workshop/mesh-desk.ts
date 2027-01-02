/** A porta da tela para o worker que guarda e trabalha a malha da pessoa. */
import { useEffect, useMemo } from "react";
import type { MaterialKey } from "../../lib/bambu-project";
import type { Bill, SplitRule, SplitView } from "./color-split";
import type { CutResult, Cuts, PinRule } from "./mesh-cut";
import type { Finder } from "./paint-find";
import type { Ink } from "./mesh-ink";
import type { Step, Tones } from "./mesh-tones";
import type { Marks, Paint, PlateMap, Sliced, Solid } from "./mesh-file";
import type { Axis, Report } from "./mesh-measure";
import type { PartView } from "./mesh-parts";
import type { Walls, Way } from "./mesh-stand";
import type { PlateCost } from "./mesh-print";
import type { Written } from "./mesh-write";
import type { Filament, Recipe } from "./recipe";

/** Qual peça do arquivo, virada e aumentada como. */
export interface Pose {
  item: number;
  turns: Axis[];
  scale: number;
  /** Giro livre, depois dos quartos de volta. */
  way?: Way;
  /** Quanto cortar embaixo para a base ficar plana, em mm. */
  flat?: number;
}
export interface Span {
  min: number[];
  max: number[];
}
/** O que a impressora vai encontrar. */
export interface Bench {
  grams: number;
  hours: number;
  /** Trocas de filamento. */
  changes: number;
  /** cm² que ficam no ar. */
  overhang: number;
  /** Bocas abertas na malha do gerador. */
  mouths: number;
  /** Quantas vezes a altura é maior que o lado do apoio na mesa, na peça menos firme. */
  lean: number;
  /** Partes que a base plana cortou por inteiro. */
  lost: number;
}
export interface Opened {
  items: { name: string; count: number; triangles: number; size: [number, number, number]; /** Os filamentos que ele usa. */ tints: number[]; own: Partial<Recipe> }[];
  sliced: Sliced | null;
  /** Vazio quando o arquivo não diz a cor. */
  filaments: Filament[];
  recipe: Partial<Recipe> | null;
  plates: PlateMap[];
}
export interface Shown {
  solid: Solid;
  paint: Paint | null;
  tint: number;
}
/** Como a pessoa quer imprimir: o que ela mudou por cima do que veio no arquivo. */
export interface Wish {
  filaments: Filament[];
  recipe: Partial<Recipe>;
}
export interface MeshTasks {
  open: { in: { name: string; bytes: ArrayBuffer }; out: Opened };
  view: { in: Pose; out: Shown };
  /** A peça sozinha na mesa. */
  measure: { in: Wish & { pose: Pose }; out: { report: Report; cost: PlateCost } };
  /** Todas as peças de uma placa do arquivo, para desenhar. */
  layout: { in: { plate: number }; out: { item: number; shown: Shown }[] };
  /** O que as peças gastam juntas. */
  plate: { in: Wish & { items: { item: number; count: number }[]; scale: number }; out: PlateCost };
  /** `paints` é a pintura de cada pedaço; vazio quando o arquivo não diz a cor. */
  cut: { in: { pose: Pose; cuts: Cuts; rule: PinRule | null }; out: CutResult & { paints: Paint[] } };
  /** As partes de cada cor. */
  split: { in: { pose: Pose; rule: SplitRule }; out: SplitView };
  /** O gasto da peça inteira e o das partes, para a mesma quantidade. */
  splitBill: { in: Wish & { pose: Pose; rule: SplitRule; copies: number; bed: number }; out: { before: Bill; after: Bill } };
  splitWrite: { in: Wish & { title: string; rule: SplitRule; copies: number; bed: number; material: MaterialKey; pose: Pose }; out: Written };
  /** O que a pintura precisa: achar triângulo depressa e a cor que ele já tem. */
  canvas: { in: Pose; out: { finder: Finder; marks: Marks | null } };
  /** `base` é a cor do corpo e `marks`, o que foi pintado por cima. */
  paintWrite: { in: { title: string; pose: Pose; colors: string[]; base: number; tints: number[]; marks: Map<number, string>; bed: number; material: MaterialKey; /** Ajustes do fatiador que a peça pede. */ process?: Record<string, string> }; out: Written };
  /** As partes de uma peça que já veio dividida, da maior para a menor, no tamanho do arquivo. */
  parts: { in: { item: number }; out: PartView[] };
  /** `tints` é a cor de cada parte. `loose`: cada parte sozinha na mesa, e uma placa para cada cor. */
  partsMeasure: { in: Wish & { pose: Pose; divided: boolean; tints: number[]; loose: boolean }; out: Bench };
  partsWrite: { in: { title: string; pose: Pose; divided: boolean; colors: string[]; tints: number[]; loose: boolean; bed: number; material: MaterialKey; process?: Record<string, string> }; out: Written };
  write: { in: { title: string; bed: number; material: MaterialKey }; out: Written };
  /** Cada parte da peça gerada pronta para receber tinta, no tamanho do arquivo. */
  easel: { in: { divided: boolean }; out: Slab[] };
  /** Abre a pintura guardada na conta, e ela passa a valer nas contas e no arquivo. */
  inkOpen: { in: { bytes: Uint8Array; divided: boolean }; out: Ink };
  /** A pintura da tela passa a valer, e volta do jeito que fica guardada. */
  inkKeep: { in: { ink: Ink; divided: boolean }; out: Uint8Array };
  inkMeasure: { in: Wish & { pose: Pose; loose: boolean }; out: Bench };
  /** Até onde a peça do arquivo vai em cada eixo, virada de cada um destes jeitos. */
  stance: { in: { ways: Way[] }; out: Span[] };
  /** A espessura das paredes, no tamanho do arquivo. */
  walls: { in: { divided: boolean }; out: Walls };
  /** Um corpo fechado para cada cor. `fused`: quantas partes não deram para dividir em sólidos e foram pintadas por cima. */
  inkWrite: { in: { title: string; pose: Pose; loose: boolean; bed: number; material: MaterialKey; process?: Record<string, string> }; out: Written & { fused: number } };
  /** As cores da textura, em até `most`. `bytes` é o GLB, que só precisa vir na primeira vez. */
  /** `pick`: até quantas cores, ou quais das achadas. */
  tones: { in: { bytes: ArrayBuffer | null; pick: number | number[] }; out: Ink & Pick<Tones, "kinds" | "keep"> };
}
/** Uma parte no cavalete. */
export interface Slab {
  solid: Solid;
  normals: Float32Array;
  finder: Finder;
}
export interface MeshTask {
  id: number;
  kind: keyof MeshTasks;
  input: unknown;
}

export class MeshDesk {
  private worker: Worker | null = null;
  private waiting = new Map<number, { resolve: (value: never) => void; reject: (reason: Error) => void; onStep?: (step: Step) => void }>();
  private last = 0;

  /** `onStep`: o que o pedido demorado está fazendo agora. */
  ask<Kind extends keyof MeshTasks>(kind: Kind, input: MeshTasks[Kind]["in"], onStep?: (step: Step) => void): Promise<MeshTasks[Kind]["out"]> {
    if (!this.worker) {
      this.worker = new Worker(new URL("./mesh-worker.ts", import.meta.url), { type: "module" });
      this.worker.onmessage = ({ data }: MessageEvent<{ id: number; result?: unknown; failed?: string; step?: Step }>) => {
        const wait = this.waiting.get(data.id);
        if (data.step) return wait?.onStep?.(data.step);
        this.waiting.delete(data.id);
        if (data.failed) wait?.reject(new Error(data.failed));
        else wait?.resolve(data.result as never);
        if (this.leaving) this.leave();
      };
      this.worker.onerror = () => {
        for (const { reject } of this.waiting.values()) reject(new Error("Não consegui trabalhar com essa malha neste aparelho."));
        this.close();
      };
    }
    return new Promise((resolve, reject) => {
      const id = ++this.last;
      this.waiting.set(id, { resolve, reject, onStep });
      this.worker!.postMessage({ id, kind, input }, kind === "open" ? [(input as MeshTasks["open"]["in"]).bytes] : []);
    });
  }

  leaving = false;
  /** Fecha quando não houver mais pedido esperando resposta. */
  leave() {
    this.leaving = true;
    window.setTimeout(() => this.leaving && !this.waiting.size && this.close());
  }
  close() {
    this.worker?.terminate();
    this.worker = null;
    this.waiting.clear();
  }
}

/** `patient`: ao sair da página, termina antes o que já foi pedido, como guardar a pintura. */
export function useMeshDesk(patient = false): MeshDesk {
  const desk = useMemo(() => new MeshDesk(), []);
  useEffect(() => {
    desk.leaving = false;
    return () => (patient ? desk.leave() : desk.close());
  }, [desk, patient]);
  return desk;
}
