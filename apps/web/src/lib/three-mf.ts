/**
 * Escritor de arquivo .3mf. Recebe malhas do three.js e devolve o arquivo pronto para o
 * fatiador. Só é importado pelos módulos que entram na página sob demanda (a prévia 3D e o
 * estúdio), então não pesa no carregamento da loja.
 */
import type { BufferGeometry } from "three";
import { strToU8, zipSync } from "three/examples/jsm/libs/fflate.module.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { BAMBU_VERSION, plateOrigin, projectSettings, type MaterialKey, type Packing, type Plate } from "./bambu-project";

/** Uma parte de cor única dentro de um objeto. */
export interface MfPart {
  name: string;
  colorHex: string;
  /** x, y, z de cada vértice, em sequência, em milímetros. */
  vertices: number[];
  /** Três índices de vértice por triângulo. */
  triangles: number[];
  /** Parte negativa: o fatiador tira este volume do objeto, sem suporte dentro. */
  hole?: boolean;
}

/** Um objeto da mesa. Com mais de uma parte, o fatiador deixa escolher o filamento de cada uma. */
export interface MfObject {
  name: string;
  parts: MfPart[];
  /** O objeto tem parte no ar e já vai com suporte em árvore ligado, só para ele. */
  support?: boolean;
  /** Altura de camada e tipo de parede só deste objeto. */
  print?: { layerHeight?: number; thinWalls?: boolean; /** Sem miolo oco: peça que a luz atravessa. */ solid?: boolean; /** Aba na mesa, para peça alta e fina não soltar. */ brim?: boolean };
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

/** As cores do arquivo, na ordem em que aparecem: a posição de cada uma é o número do filamento. */
const colorsOf = (objects: MfObject[]) => [...new Set(objects.flatMap((object) => object.parts.map((part) => part.colorHex.toUpperCase())))];

interface Numbered {
  id: number;
  object: MfObject;
  parts: { id: number; part: MfPart; filament: number }[];
}

/** Dá a cada parte e a cada objeto o número que os dois arquivos de dentro do .3mf usam. */
function numberObjects(objects: MfObject[], colors: string[]): Numbered[] {
  let nextId = 2;
  return objects.map((object) => {
    const parts = object.parts.map((part) => ({ id: nextId++, part, filament: colors.indexOf(part.colorHex.toUpperCase()) + 1 }));
    return { id: nextId++, object, parts };
  });
}

function modelXml(title: string, numbered: Numbered[], colors: string[], plates: Plate[], bed: number): string {
  const out: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<model unit="millimeter" xml:lang="pt-BR" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021">',
    // O Bambu Studio só abre como projeto o arquivo que se declara do formato dele.
    `<metadata name="Application">BambuStudio-${BAMBU_VERSION}</metadata>`,
    '<metadata name="BambuStudio:3mfVersion">1</metadata>',
    `<metadata name="Title">${escapeXml(title)}</metadata>`,
    '<metadata name="Description">Gerado pelo estúdio da Vortex 3D</metadata>',
    "<resources>",
    '<basematerials id="1">',
    ...colors.map((color, index) => `<base name="Cor ${index + 1}" displaycolor="${color}FF"/>`),
    "</basematerials>",
  ];
  for (const { id, object, parts } of numbered) {
    for (const { id: partId, part, filament } of parts) {
      out.push(`<object id="${partId}" type="model" name="${escapeXml(part.name)}" pid="1" pindex="${filament - 1}">`, "<mesh>", "<vertices>");
      for (let i = 0; i < part.vertices.length; i += 3) {
        out.push(`<vertex x="${fmt(part.vertices[i])}" y="${fmt(part.vertices[i + 1])}" z="${fmt(part.vertices[i + 2])}"/>`);
      }
      out.push("</vertices>", "<triangles>");
      for (let i = 0; i < part.triangles.length; i += 3) {
        out.push(`<triangle v1="${part.triangles[i]}" v2="${part.triangles[i + 1]}" v3="${part.triangles[i + 2]}"/>`);
      }
      out.push("</triangles>", "</mesh>", "</object>");
    }
    // Um objeto só, com uma parte por cor: o fatiador abre como peça única.
    out.push(
      `<object id="${id}" type="model" name="${escapeXml(object.name)}">`,
      "<components>",
      ...parts.map((part) => `<component objectid="${part.id}"/>`),
      "</components>",
      "</object>",
    );
  }
  out.push("</resources>", "<build>");
  plates.forEach((plate, index) => {
    const [originX, originY] = plateOrigin(index, plates.length, bed);
    for (const place of plate.placements) {
      out.push(`<item objectid="${numbered[place.item].id}" transform="1 0 0 0 1 0 0 0 1 ${fmt(originX + place.x)} ${fmt(originY + place.y)} 0"/>`);
    }
  });
  out.push("</build>", "</model>");
  return out.join("\n");
}

/** Diz ao Bambu Studio o nome e o filamento de cada parte, e em que placa cada objeto está. */
function modelSettings(numbered: Numbered[], plates: Plate[]): string {
  const meta = (key: string, value: string | number) => `<metadata key="${key}" value="${escapeXml(String(value))}"/>`;
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    "<config>",
    ...numbered.flatMap(({ id, object, parts }) => [
      `<object id="${id}">`,
      meta("name", object.name),
      meta("extruder", parts[0].filament),
      ...(object.support ? [meta("enable_support", 1), meta("support_type", "tree(auto)"), meta("support_on_build_plate_only", 1)] : []),
      ...(object.print?.layerHeight ? [meta("layer_height", object.print.layerHeight)] : []),
      // Parede fina sai em linhas inteiras, sem remendo no meio.
      ...(object.print?.thinWalls ? [meta("wall_generator", "arachne")] : []),
      ...(object.print?.solid ? [meta("sparse_infill_density", "100%"), meta("sparse_infill_pattern", "zig-zag")] : []),
      ...(object.print?.brim ? [meta("brim_type", "outer_only"), meta("brim_width", 6)] : []),
      ...parts.flatMap(({ id: partId, part, filament }) => [
        `<part id="${partId}" subtype="${part.hole ? "negative_part" : "normal_part"}">`,
        meta("name", part.name),
        meta("extruder", filament),
        "</part>",
      ]),
      "</object>",
    ]),
    ...plates.flatMap((plate, index) => [
      "<plate>",
      meta("plater_id", index + 1),
      meta("plater_name", ""),
      meta("locked", "false"),
      ...plate.placements.flatMap((place) => [
        "<model_instance>",
        meta("object_id", numbered[place.item].id),
        meta("instance_id", 0),
        "</model_instance>",
      ]),
      "</plate>",
    ]),
    "</config>",
  ].join("\n");
}

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
<Default Extension="config" ContentType="text/xml"/>
</Types>`;

const RELS = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
</Relationships>`;

/**
 * Monta o arquivo .3mf como projeto do Bambu Studio. Cada objeto vem com o canto em (0, 0); quem
 * diz onde ele fica são as placas, que apontam para a posição do objeto na lista.
 */
export function build3mf(title: string, objects: MfObject[], packing: Packing, bed: number, material: MaterialKey): Blob {
  const { plates } = packing;
  const colors = colorsOf(objects);
  const numbered = numberObjects(objects, colors);
  const archive = zipSync({
    "[Content_Types].xml": strToU8(CONTENT_TYPES),
    "_rels/.rels": strToU8(RELS),
    "3D/3dmodel.model": strToU8(modelXml(title, numbered, colors, plates, bed)),
    "Metadata/model_settings.config": strToU8(modelSettings(numbered, plates)),
    "Metadata/project_settings.config": strToU8(projectSettings(colors, packing, bed, material)),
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

/** Junta vários arquivos de impressão num .zip. Eles já saem comprimidos. */
export async function bundle(files: { name: string; blob: Blob }[]): Promise<Blob> {
  const entries = await Promise.all(files.map(async ({ name, blob }) => [name, new Uint8Array(await blob.arrayBuffer())] as const));
  return new Blob([zipSync(Object.fromEntries(entries), { level: 0 })], { type: "application/zip" });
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
