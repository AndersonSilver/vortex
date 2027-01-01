/** Retrato de uma peça fora da tela, para os cards que não têm foto. */
import { PreviewEngine } from "../components/personalizer/engine";
import { THUMB } from "./account";
import { shelf } from "./arrange";
import { buildPreviewGroup, type PrintItem } from "./mesh";

const waiting: (() => void)[] = [];
let busy = false;

/** Um por vez: cada retrato abre uma cena 3D, e o navegador só aguenta umas poucas ao mesmo tempo. */
async function turn() {
  if (busy) await new Promise<void>((resolve) => waiting.push(resolve));
  busy = true;
}
function leave() {
  busy = false;
  waiting.shift()?.();
}

export async function portrait(items: PrintItem[], view: { elevation?: number; azimuth?: number } = {}): Promise<string | null> {
  await turn();
  let engine: PreviewEngine | undefined;
  try {
    engine = new PreviewEngine(document.createElement("div"), document.createElement("canvas"));
    const groups = items.map((item) => buildPreviewGroup(item.built, item.params));
    engine.show(groups.length === 1 ? groups[0] : shelf(groups), "retrato", view.elevation ?? 0.16, view.azimuth ?? -0.1, groups.length === 1 ? 0.95 : 0.8);
    return engine.snapshot(...THUMB);
  } catch {
    return null;
  } finally {
    engine?.dispose(true);
    leave();
  }
}
