/**
 * Arquivo de impressão (.3mf) da peça personalizada. Usa os mesmos moldes da prévia, com curvas
 * mais lisas, e escreve a malha em milímetros. Entra na página por import() dinâmico, junto com
 * o motor da prévia.
 */
import { Box3, Material, Mesh, MeshBasicMaterial, Vector3 } from "three";
import type { PreviewTemplate } from "@vortex/shared";
import { contrastOn } from "../../lib/personalization";
import { appendGeometry, build3mf, fileNameFor, weld, type MfPart } from "../../lib/three-mf";
import { buildPiece, loadFont, splitByGlyphs } from "./engine";
import { isPrintable, type PreviewState } from "./types";

/**
 * Moldes que saem deitados na mesa, com a frente para cima: é como letreiro, topo e chaveiro
 * são impressos. Os demais têm base ou pé e saem em pé, do jeito que aparecem na prévia.
 */
const FLAT_ON_BED = new Set<PreviewTemplate>(["text", "cake_topper", "keychain"]);

/** Curvas 3 vezes mais divididas que as da prévia: na peça impressa o facetado aparece. */
const PRINT_DETAIL = 3;

export interface PrintFile {
  blob: Blob;
  fileName: string;
  /** Medidas da peça no arquivo, em milímetros. */
  size: { x: number; y: number; z: number };
  /** Quantas partes de cor diferente o arquivo tem (1 ou 2). */
  colors: number;
}

export interface PrintFileOptions {
  /** Largura da peça pronta, em milímetros. Todas as outras medidas acompanham na proporção. */
  widthMm: number;
  /** Nome que aparece no fatiador e vira o nome do arquivo. */
  title: string;
}

/** Monta o .3mf da peça que está na prévia. Lança erro se não houver nada para imprimir. */
export async function buildPrintFile(state: PreviewState, options: PrintFileOptions): Promise<PrintFile> {
  if (!isPrintable(state.template)) {
    throw new Error("Este modelo ainda não gera arquivo de impressão.");
  }
  const font = await loadFont(state.fontUrl);
  const lines = state.lines.map((line) => splitByGlyphs(line, font).drawable);

  // Os materiais aqui só servem de etiqueta para saber de que cor é cada pedaço.
  const materials = { body: new MeshBasicMaterial(), accent: new MeshBasicMaterial(), metal: new MeshBasicMaterial() };
  const built = buildPiece(state, font, lines, materials, PRINT_DETAIL);
  if (!built) throw new Error("Digite um texto para gerar o arquivo.");

  const welded = new Map<Material, ReturnType<typeof weld>[]>([
    [materials.body, []],
    [materials.accent, []],
  ]);
  const bounds = new Box3();
  built.group.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    // A argola do chaveiro é de metal comprado, não entra na impressão.
    const bucket = welded.get(object.material as Material);
    if (bucket) {
      object.updateMatrix();
      const geometry = weld(object.geometry.clone().applyMatrix4(object.matrix));
      geometry.computeBoundingBox();
      bounds.union(geometry.boundingBox!);
      bucket.push(geometry);
    }
    object.geometry.dispose();
  });

  const extent = bounds.getSize(new Vector3());
  const scale = options.widthMm / extent.x;
  const flat = FLAT_ON_BED.has(state.template);
  // Na prévia, y é para cima e z vem na direção de quem olha. Deitada, a peça mantém os eixos
  // e z vira a altura na mesa. Em pé, o y da prévia vira a altura (giro de 90° em torno de x).
  const place = (x: number, y: number, z: number): [number, number, number] =>
    flat
      ? [(x - bounds.min.x) * scale, (y - bounds.min.y) * scale, (z - bounds.min.z) * scale]
      : [(x - bounds.min.x) * scale, (bounds.max.z - z) * scale, (y - bounds.min.y) * scale];

  const parts: MfPart[] = [];
  const describe: [Material, string, string][] = [
    [materials.body, "Peça", state.colorHex],
    [materials.accent, "Texto", contrastOn(state.colorHex)],
  ];
  for (const [material, name, colorHex] of describe) {
    const geometries = welded.get(material)!;
    if (geometries.length === 0) continue;
    const part: MfPart = { name, colorHex, vertices: [], triangles: [] };
    for (const geometry of geometries) {
      appendGeometry(part, geometry, place);
      geometry.dispose();
    }
    parts.push(part);
  }
  for (const material of Object.values(materials)) material.dispose();

  return {
    blob: build3mf(options.title, [{ name: options.title, parts }]),
    fileName: fileNameFor(options.title),
    size: flat
      ? { x: extent.x * scale, y: extent.y * scale, z: extent.z * scale }
      : { x: extent.x * scale, y: extent.z * scale, z: extent.y * scale },
    colors: parts.length,
  };
}
