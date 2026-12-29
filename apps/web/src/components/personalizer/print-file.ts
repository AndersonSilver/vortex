/**
 * Arquivo de impressão (.3mf) da peça personalizada. Usa os mesmos moldes da prévia, com curvas
 * mais lisas, e escreve a malha em milímetros. Entra na página por import() dinâmico, junto com
 * o motor da prévia.
 */
import { Box3, BufferGeometry, Material, Mesh, MeshBasicMaterial, Vector3 } from "three";
import { strToU8, zipSync } from "three/examples/jsm/libs/fflate.module.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { PreviewTemplate } from "@vortex/shared";
import { contrastOn } from "../../lib/personalization";
import { buildPiece, loadFont, splitByGlyphs } from "./engine";
import { isPrintable, type PreviewState } from "./types";

/**
 * Moldes que saem deitados na mesa, com a frente para cima: é como letreiro, topo e chaveiro
 * são impressos. Os demais têm base ou pé e saem em pé, do jeito que aparecem na prévia.
 */
const FLAT_ON_BED = new Set<PreviewTemplate>(["text", "cake_topper", "keychain"]);

/** Curvas 3 vezes mais divididas que as da prévia: na peça impressa o facetado aparece. */
const PRINT_DETAIL = 3;

interface Part {
  name: string;
  colorHex: string;
  /** x, y, z de cada vértice, em sequência, já em milímetros. */
  vertices: number[];
  /** Três índices de vértice por triângulo. */
  triangles: number[];
}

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

/**
 * Junta os vértices repetidos de uma malha. O three.js entrega triângulos soltos, cada um com
 * seus três vértices; o fatiador só entende que a peça é fechada se triângulos vizinhos
 * apontarem para o mesmo vértice.
 */
function weld(mesh: Mesh): BufferGeometry {
  mesh.updateMatrix();
  let geometry = mesh.geometry.clone().applyMatrix4(mesh.matrix);
  if (geometry.index) geometry = geometry.toNonIndexed();
  for (const name of Object.keys(geometry.attributes)) {
    if (name !== "position") geometry.deleteAttribute(name);
  }
  // Tolerância mínima de propósito: só junta vértices que são o mesmo ponto. Uma tolerância
  // folgada cola pontos vizinhos de cantos apertados das letras e cria arestas com quatro faces.
  return mergeVertices(geometry, 1e-6);
}

const escapeXml = (value: string) =>
  value.replace(/[<>&"']/g, (char) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[char]!);

const fmt = (value: number) => {
  const text = value.toFixed(4);
  // "-0.0000" confunde alguns leitores; vira "0".
  return /^-?0\.0+$/.test(text) ? "0" : text.replace(/\.?0+$/, "");
};

function modelXml(title: string, parts: Part[]): string {
  const out: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<model unit="millimeter" xml:lang="pt-BR" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">',
    `<metadata name="Title">${escapeXml(title)}</metadata>`,
    '<metadata name="Application">Vortex 3D</metadata>',
    "<resources>",
    '<basematerials id="1">',
    ...parts.map((part) => `<base name="${escapeXml(part.name)}" displaycolor="${part.colorHex.toUpperCase()}FF"/>`),
    "</basematerials>",
  ];
  parts.forEach((part, index) => {
    out.push(`<object id="${index + 2}" type="model" name="${escapeXml(part.name)}" pid="1" pindex="${index}">`, "<mesh>", "<vertices>");
    for (let i = 0; i < part.vertices.length; i += 3) {
      out.push(`<vertex x="${fmt(part.vertices[i])}" y="${fmt(part.vertices[i + 1])}" z="${fmt(part.vertices[i + 2])}"/>`);
    }
    out.push("</vertices>", "<triangles>");
    for (let i = 0; i < part.triangles.length; i += 3) {
      out.push(`<triangle v1="${part.triangles[i]}" v2="${part.triangles[i + 1]}" v3="${part.triangles[i + 2]}"/>`);
    }
    out.push("</triangles>", "</mesh>", "</object>");
  });
  // Um objeto só, com uma parte por cor: o fatiador abre como peça única e deixa escolher o
  // filamento de cada parte.
  const assemblyId = parts.length + 2;
  out.push(
    `<object id="${assemblyId}" type="model" name="${escapeXml(title)}">`,
    "<components>",
    ...parts.map((_, index) => `<component objectid="${index + 2}"/>`),
    "</components>",
    "</object>",
    "</resources>",
    `<build><item objectid="${assemblyId}"/></build>`,
    "</model>",
  );
  return out.join("\n");
}

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
</Types>`;

const RELS = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
</Relationships>`;

function fileNameFor(title: string): string {
  const slug = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return `${slug || "peca"}.3mf`;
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

  const byMaterial = new Map<Material, BufferGeometry[]>([
    [materials.body, []],
    [materials.accent, []],
  ]);
  const bounds = new Box3();
  built.group.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    // A argola do chaveiro é de metal comprado, não entra na impressão.
    const bucket = byMaterial.get(object.material as Material);
    if (bucket) {
      const geometry = weld(object);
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

  const parts: Part[] = [];
  const describe: [Material, string, string][] = [
    [materials.body, "Peça", state.colorHex],
    [materials.accent, "Texto", contrastOn(state.colorHex)],
  ];
  for (const [material, name, colorHex] of describe) {
    const geometries = byMaterial.get(material)!;
    if (geometries.length === 0) continue;
    const part: Part = { name, colorHex, vertices: [], triangles: [] };
    for (const geometry of geometries) {
      const offset = part.vertices.length / 3;
      const position = geometry.getAttribute("position");
      for (let i = 0; i < position.count; i++) {
        part.vertices.push(...place(position.getX(i), position.getY(i), position.getZ(i)));
      }
      const index = geometry.index!;
      for (let i = 0; i < index.count; i += 3) {
        const a = index.getX(i);
        const b = index.getX(i + 1);
        const c = index.getX(i + 2);
        // Triângulo que perdeu um vértice na junção não tem área; fora.
        if (a !== b && b !== c && a !== c) part.triangles.push(a + offset, b + offset, c + offset);
      }
      geometry.dispose();
    }
    parts.push(part);
  }
  for (const material of Object.values(materials)) material.dispose();

  const archive = zipSync({
    "[Content_Types].xml": strToU8(CONTENT_TYPES),
    "_rels/.rels": strToU8(RELS),
    "3D/3dmodel.model": strToU8(modelXml(options.title, parts)),
  });

  return {
    blob: new Blob([archive], { type: "model/3mf" }),
    fileName: fileNameFor(options.title),
    size: flat
      ? { x: extent.x * scale, y: extent.y * scale, z: extent.z * scale }
      : { x: extent.x * scale, y: extent.z * scale, z: extent.y * scale },
    colors: parts.length,
  };
}
