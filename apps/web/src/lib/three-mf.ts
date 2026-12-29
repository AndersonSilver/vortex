/**
 * Escritor de arquivo .3mf. Recebe malhas do three.js e devolve o arquivo pronto para o
 * fatiador. Só é importado pelos módulos que entram na página sob demanda (a prévia 3D e o
 * estúdio), então não pesa no carregamento da loja.
 */
import type { BufferGeometry } from "three";
import { strToU8, zipSync } from "three/examples/jsm/libs/fflate.module.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Uma parte de cor única dentro de um objeto. */
export interface MfPart {
  name: string;
  colorHex: string;
  /** x, y, z de cada vértice, em sequência, em milímetros. */
  vertices: number[];
  /** Três índices de vértice por triângulo. */
  triangles: number[];
}

/** Um objeto da mesa. Com mais de uma parte, o fatiador deixa escolher o filamento de cada uma. */
export interface MfObject {
  name: string;
  parts: MfPart[];
}

/**
 * Junta os vértices repetidos de uma malha. O three.js entrega triângulos soltos, cada um com
 * seus três vértices; o fatiador só entende que a peça é fechada se triângulos vizinhos
 * apontarem para o mesmo vértice. Devolve uma cópia; a original não é alterada.
 */
export function weld(source: BufferGeometry): BufferGeometry {
  let geometry = source.index ? source.toNonIndexed() : source.clone();
  for (const name of Object.keys(geometry.attributes)) {
    if (name !== "position") geometry.deleteAttribute(name);
  }
  // Tolerância mínima de propósito: só junta vértices que são o mesmo ponto. Uma tolerância
  // folgada cola pontos vizinhos de cantos apertados das letras e cria arestas com quatro faces.
  geometry = mergeVertices(geometry, 1e-6);
  return geometry;
}

/** Acrescenta uma malha já soldada à parte, passando cada vértice por `place`. */
export function appendGeometry(
  part: MfPart,
  geometry: BufferGeometry,
  place: (x: number, y: number, z: number) => [number, number, number],
): void {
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
}

const escapeXml = (value: string) =>
  value.replace(/[<>&"']/g, (char) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[char]!);

const fmt = (value: number) => {
  const text = value.toFixed(4);
  // "-0.0000" confunde alguns leitores; vira "0".
  return /^-?0\.0+$/.test(text) ? "0" : text.replace(/\.?0+$/, "");
};

function modelXml(title: string, objects: MfObject[]): string {
  const colors = [...new Set(objects.flatMap((object) => object.parts.map((part) => part.colorHex.toUpperCase())))];
  const out: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<model unit="millimeter" xml:lang="pt-BR" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">',
    `<metadata name="Title">${escapeXml(title)}</metadata>`,
    '<metadata name="Application">Vortex 3D</metadata>',
    "<resources>",
    '<basematerials id="1">',
    ...colors.map((color, index) => `<base name="Cor ${index + 1}" displaycolor="${color}FF"/>`),
    "</basematerials>",
  ];
  let nextId = 2;
  const buildIds: number[] = [];
  for (const object of objects) {
    const partIds: number[] = [];
    for (const part of object.parts) {
      const id = nextId++;
      partIds.push(id);
      out.push(
        `<object id="${id}" type="model" name="${escapeXml(part.name)}" pid="1" pindex="${colors.indexOf(part.colorHex.toUpperCase())}">`,
        "<mesh>",
        "<vertices>",
      );
      for (let i = 0; i < part.vertices.length; i += 3) {
        out.push(`<vertex x="${fmt(part.vertices[i])}" y="${fmt(part.vertices[i + 1])}" z="${fmt(part.vertices[i + 2])}"/>`);
      }
      out.push("</vertices>", "<triangles>");
      for (let i = 0; i < part.triangles.length; i += 3) {
        out.push(`<triangle v1="${part.triangles[i]}" v2="${part.triangles[i + 1]}" v3="${part.triangles[i + 2]}"/>`);
      }
      out.push("</triangles>", "</mesh>", "</object>");
    }
    // Um objeto só, com uma parte por cor: o fatiador abre como peça única e deixa escolher o
    // filamento de cada parte.
    const assemblyId = nextId++;
    buildIds.push(assemblyId);
    out.push(
      `<object id="${assemblyId}" type="model" name="${escapeXml(object.name)}">`,
      "<components>",
      ...partIds.map((id) => `<component objectid="${id}"/>`),
      "</components>",
      "</object>",
    );
  }
  out.push("</resources>", "<build>", ...buildIds.map((id) => `<item objectid="${id}"/>`), "</build>", "</model>");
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

/** Monta o arquivo .3mf com os objetos dados. Parte sem triângulo é ignorada. */
export function build3mf(title: string, objects: MfObject[]): Blob {
  const filled = objects
    .map((object) => ({ ...object, parts: object.parts.filter((part) => part.triangles.length > 0) }))
    .filter((object) => object.parts.length > 0);
  const archive = zipSync({
    "[Content_Types].xml": strToU8(CONTENT_TYPES),
    "_rels/.rels": strToU8(RELS),
    "3D/3dmodel.model": strToU8(modelXml(title, filled)),
  });
  return new Blob([archive], { type: "model/3mf" });
}

/** Nome de arquivo sem acento nem espaço, a partir do título da peça. */
export function fileNameFor(title: string): string {
  const slug = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return `${slug || "peca"}.3mf`;
}

/** Entrega o arquivo ao navegador como download. */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  // O navegador precisa de um instante para começar o download antes de a URL sumir.
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
