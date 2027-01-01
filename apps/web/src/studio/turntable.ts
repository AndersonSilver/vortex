import { Box3, Group, Matrix4, Vector3 } from "three";
import type { PersonalizationFontDTO, PersonalizedProductDTO } from "@vortex/shared";
import { PreviewEngine } from "../components/personalizer/engine";
import { shelf } from "./arrange";
import { ensureFont, qrToPolys } from "./design";
import { FONTS, initialProject } from "./looks";
import { buildPreviewGroup, PREVIEW_SCALE, type PrintItem } from "./mesh";
import { NUMBER_FONT } from "./model-kit";
import { buildPiece, MODELS } from "./models";
import POSES from "./pack-poses.json";
import { buildReady } from "./produce";
import type { ReadyPack } from "./ready";
import type { TestFile } from "./tests";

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

/** Peças já montadas das coleções e dos testes, para o segundo passar do mouse não refazer a conta. */
const built = new Map<string, Promise<PrintItem[]>>();
function once(key: string, make: () => Promise<PrintItem[]>) {
  let items = built.get(key);
  if (!items) {
    items = make();
    items.catch(() => built.delete(key));
    built.set(key, items);
  }
  return items;
}

/**
 * As peças na posição em que saíram no recorte. `pack-poses.json` vem do Blender (`tools/capas/recortes.py`,
 * com "poses"): número da peça e as três primeiras linhas da matriz dela, coluna por coluna, em mm.
 */
function posed(slug: string, items: PrintItem[]): Group | null {
  const poses = (POSES as Record<string, number[][]>)[slug];
  if (!poses?.every(([index]) => items[index])) return null;
  const all = new Group();
  for (const [index, ...m] of poses) {
    const piece = buildPreviewGroup(items[index].built, items[index].params);
    piece.matrixAutoUpdate = false;
    piece.matrix.copy(new Matrix4().makeScale(PREVIEW_SCALE, PREVIEW_SCALE, PREVIEW_SCALE)).multiply(new Matrix4().set(m[0], m[3], m[6], m[9], m[1], m[4], m[7], m[10], m[2], m[5], m[8], m[11], 0, 0, 0, 1));
    all.add(piece);
  }
  // A peça gira em torno do meio dela.
  all.position.copy(new Box3().setFromObject(all).getCenter(new Vector3())).negate();
  return new Group().add(all);
}

/** Ângulo da câmera do recorte. */
const CUTOUT_ELEVATION = 0.157;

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
    const piece = buildPiece(model, design, params);
    if (!piece?.objects.length || !(await this.ready(ticket, [{ title: "", built: piece, params }]))) return false;
    const group = buildPreviewGroup(piece, params);
    const { x, y, z } = new Box3().setFromObject(group).getSize(new Vector3());
    // Peça fina é vista mais de lado, para a espessura aparecer. A mesma conta está em `tools/capas/render.py`.
    const azimuth = model.azimuth || (z < 0.16 * Math.max(x, y) ? -0.44 : 0.34);
    return this.place(host, group, product.slug, Math.max(0.16, model.elevation ?? 0), azimuth, print);
  }

  /** Uma coleção inteira, arrumada como no recorte dela. */
  showPack(host: HTMLElement, pack: ReadyPack, print = false) {
    return this.showItems(host, pack.slug, () => buildReady({ ...pack, pieces: pack.pieces.map((piece) => ({ ...piece, count: 1 })) }), print);
  }

  showTest(host: HTMLElement, test: TestFile) {
    return this.showItems(host, `teste-${test.key}`, async () => {
      await ensureFont(NUMBER_FONT.url);
      return [{ title: test.name, built: test.build!(), params: test.params }];
    });
  }

  private async showItems(host: HTMLElement, key: string, make: () => Promise<PrintItem[]>, print = false): Promise<boolean> {
    const ticket = ++this.asked;
    const items = await once(key, make);
    if (!(await this.ready(ticket, items))) return false;
    return this.place(host, posed(key, items) ?? shelf(items.map((item) => buildPreviewGroup(item.built, item.params))), key, CUTOUT_ELEVATION, 0, print);
  }

  /** A placa com o QR code de um texto. Texto novo troca só o código: a câmera fica onde está. */
  async showQr(host: HTMLElement, text: string, print = false): Promise<boolean> {
    const ticket = ++this.asked;
    const model = MODELS.qr_plaque;
    const { design, params: usual } = initialProject("qr_plaque", model, FONTS.pacifico, "Aponte a câmera");
    // Um tom abaixo do branco: com a luz de frente, o branco puro perde a borda.
    const params = { ...usual, colorA: "#CFC8E2" as const };
    const polys = qrToPolys(text);
    await Promise.all(design.objects.flatMap((object) => (object.kind === "text" ? [ensureFont(object.fontUrl)] : [])));
    if (ticket !== this.asked) return false;
    const piece = buildPiece(model, { ...design, objects: design.objects.map((object) => (object.kind === "qr" ? { ...object, text, polys } : object)) }, params);
    if (!piece?.objects.length) return false;
    return this.place(host, buildPreviewGroup(piece, params), "qr", 0.16, -0.36, print);
  }

  /** Espera as malhas que são esculpidas fora da página. */
  private async ready(ticket: number, items: PrintItem[]) {
    if (ticket !== this.asked) return false;
    await Promise.all(items.flatMap((item) => item.built.objects.flatMap((object) => object.slabs.map((slab) => slab.ready?.()))));
    return ticket === this.asked;
  }

  private place(host: HTMLElement, group: Group, key: string, elevation: number, azimuth: number, print: boolean) {
    if (this.box.parentElement !== host) host.append(this.box);
    this.engine.show(group, key, elevation, azimuth, "tight");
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
    this.engine.dispose(true);
  }
}
