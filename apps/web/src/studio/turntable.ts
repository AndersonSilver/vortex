import { Box3, Vector3 } from "three";
import type { PersonalizationFontDTO, PersonalizedProductDTO } from "@vortex/shared";
import { PreviewEngine } from "../components/personalizer/engine";
import { ensureFont } from "./design";
import { initialProject } from "./looks";
import { buildPreviewGroup } from "./mesh";
import { NUMBER_FONT } from "./model-kit";
import { buildPiece, MODELS } from "./models";

/** O mesmo modelo é aberto mais de uma vez: o desenho de abertura é montado uma vez só. */
const openings = new Map<string, ReturnType<typeof initialProject>>();

export function openingOf(product: PersonalizedProductDTO, fonts: PersonalizationFontDTO[]) {
  const font = fonts.find((item) => product.fontIds.includes(item.id));
  if (!font) return null;
  const example = product.textFields[0]?.placeholder || "Maria";
  const key = [product.previewTemplate, font.fileUrl, example].join("|");
  let opening = openings.get(key);
  if (!opening) {
    opening = initialProject(product.previewTemplate, MODELS[product.previewTemplate], { url: font.fileUrl, name: font.name }, example);
    openings.set(key, opening);
  }
  return opening;
}

/** A trama deste painel leva segundos para montar e travaria a lista: o card dele fica com a foto. */
const SLOW = new Set(["painel-de-palhinha"]);

/**
 * Prato giratório da lista: põe a peça de verdade no lugar da foto do card, no mesmo ângulo dela.
 * Um só prato vai de card em card, porque o navegador aguenta poucas cenas 3D ao mesmo tempo.
 */
export class Turntable {
  private box = document.createElement("div");
  private engine: PreviewEngine;
  private asked = 0;

  constructor() {
    this.box.className = "ct-live";
    const canvas = document.createElement("canvas");
    this.box.append(canvas);
    this.engine = new PreviewEngine(this.box, canvas);
    this.engine.floor = false;
  }

  /** Devolve se a peça entrou em cena; não entra se, enquanto montava, pediram outra. */
  async show(host: HTMLElement, product: PersonalizedProductDTO, fonts: PersonalizationFontDTO[], print = false): Promise<boolean> {
    const ticket = ++this.asked;
    if (SLOW.has(product.slug)) return false;
    const opening = openingOf(product, fonts);
    if (!opening) return false;
    const { design, params } = opening;
    const model = MODELS[product.previewTemplate];
    await Promise.all([NUMBER_FONT.url, ...design.objects.flatMap((object) => (object.kind === "text" ? [object.fontUrl] : []))].map(ensureFont));
    if (ticket !== this.asked) return false;
    const built = buildPiece(model, design, params);
    if (!built?.objects.length) return false;
    await Promise.all(built.objects.flatMap((object) => object.slabs.map((slab) => slab.ready?.())));
    if (ticket !== this.asked) return false;
    const group = buildPreviewGroup(built, params);
    const { x, y, z } = new Box3().setFromObject(group).getSize(new Vector3());
    // Peça fina é vista mais de lado, para a espessura aparecer. A mesma conta está em `tools/capas/render.py`.
    const azimuth = model.azimuth || (z < 0.16 * Math.max(x, y) ? -0.44 : 0.34);
    host.append(this.box);
    this.engine.show(group, product.slug, Math.max(0.16, model.elevation ?? 0), azimuth, "tight");
    if (print) this.engine.print(2800);
    return true;
  }

  face(event: { clientX: number; clientY: number }, host: HTMLElement) {
    const { left, top, width, height } = host.getBoundingClientRect();
    this.engine.face({ x: ((event.clientX - left) / width) * 2 - 1, y: ((event.clientY - top) / height) * 2 - 1 }, 0.95);
  }

  rest() {
    this.engine.face(null);
  }

  clear() {
    this.asked++;
    this.box.remove();
    this.engine.show(null, "");
  }

  dispose() {
    this.clear();
    this.engine.dispose();
  }
}
