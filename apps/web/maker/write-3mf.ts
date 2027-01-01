/**
 * Escritor de arquivo .3mf: das malhas prontas ao arquivo que o fatiador abre. Fica fora de `src` de
 * propósito: o site não leva este código.
 */
import { BAMBU_VERSION, plateOrigin, projectSettings, type MaterialKey, type Packing, type Plate } from "../src/lib/bambu-project";
import type { MfObject, MfPart } from "../src/lib/three-mf";
import { layOut, type PrintItem } from "../src/studio/mesh";
import { lighter } from "./lighter";
import { zip } from "./zip";

const escapeXml = (value: string) =>
  value.replace(/[<>&"']/g, (char) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[char]!);

/** Quatro casas, sem zeros sobrando. Somar 0 tira o sinal do "-0", que confunde alguns leitores. */
const fmt = (value: number, scale = 1e4) => String(Math.round(value * scale) / scale + 0);

/** Quantas linhas viram um texto só. Uma caneca tem mais de um milhão delas, e uma lista desse tamanho pesa. */
const BLOCK = 4096;
/** Uma linha para cada três valores de uma lista. */
function rows(out: string[], values: ArrayLike<number>, line: (a: number, b: number, c: number) => string) {
  for (let from = 0; from < values.length; from += BLOCK * 3) {
    let text = "";
    for (let i = from; i < Math.min(values.length, from + BLOCK * 3); i += 3) text += line(values[i], values[i + 1], values[i + 2]);
    out.push(text);
  }
}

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
      const { vertices, triangles, places } = lighter(part);
      const scale = 10 ** places;
      out.push(`<object id="${partId}" type="model" name="${escapeXml(part.name)}" pid="1" pindex="${filament - 1}">`, "<mesh>", "<vertices>");
      rows(out, vertices, (x, y, z) => `<vertex x="${fmt(x, scale)}" y="${fmt(y, scale)}" z="${fmt(z, scale)}"/>\n`);
      out.push("</vertices>", "<triangles>");
      rows(out, triangles, (a, b, c) => `<triangle v1="${a}" v2="${b}" v3="${c}"/>\n`);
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

const CORES = {
  light: [["sparse_infill_density", "15%"], ["sparse_infill_pattern", "lightning"]],
  firm: [["sparse_infill_density", "8%"], ["sparse_infill_pattern", "adaptivecubic"]],
} as const;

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
      // O miolo leve só segura os tetos: numa peça de parede dupla é ele que mais economiza.
      ...(object.print?.core ? CORES[object.print.core].map(([key, value]) => meta(key, value)) : []),
      // O que se perde na troca de cor vira recheio da peça.
      ...(object.print?.purgeInside ? [meta("flush_into_infill", 1)] : []),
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
export function build3mf(title: string, objects: MfObject[], packing: Packing, bed: number, material: MaterialKey): Uint8Array {
  const { plates } = packing;
  const colors = colorsOf(objects);
  const numbered = numberObjects(objects, colors);
  return zip({
    "[Content_Types].xml": CONTENT_TYPES,
    "_rels/.rels": RELS,
    "3D/3dmodel.model": modelXml(title, numbered, colors, plates, bed),
    "Metadata/model_settings.config": modelSettings(numbered, plates),
    "Metadata/project_settings.config": projectSettings(colors, packing, bed, material),
  });
}

/** Junta vários arquivos de impressão num .zip. Eles já saem comprimidos. */
export const bundle = (files: { name: string; bytes: Uint8Array }[]): Uint8Array => zip(Object.fromEntries(files.map(({ name, bytes }) => [name, bytes])), true);

export interface StudioPrintFile {
  bytes: Uint8Array;
  /** Quantos objetos separados o arquivo leva para a mesa. */
  objects: number;
  /** Quantas cores a peça usa. */
  colors: number;
  /** Em quantas mesas os objetos foram distribuídos. */
  plates: number;
  /** Todas as peças cabem na mesa? */
  fits: boolean;
  /** O projeto vai com a torre de limpeza ligada? */
  tower: boolean;
}

export function buildStudioFile(title: string, items: PrintItem[], bed: number, material: MaterialKey): StudioPrintFile {
  const { objects, packing } = layOut(items, bed);
  return {
    bytes: build3mf(title, objects, packing, bed, material),
    objects: objects.length,
    colors: new Set(objects.flatMap((object) => object.parts.map((part) => part.colorHex.toUpperCase()))).size,
    plates: packing.plates.length,
    fits: packing.fits,
    tower: packing.tower || packing.bare,
  };
}
