/**
 * Grava pedaços de uma peça da própria pessoa num .3mf de uma cor, já repartido em placas. É feito
 * aqui, e não no servidor, porque o arquivo dela não sai do navegador.
 */
import { strToU8, zipSync } from "three/examples/jsm/libs/fflate.module.js";
import { BAMBU_VERSION, packPlates, plateOrigin, projectSettings, type MaterialKey } from "../../lib/bambu-project";
import { extent, type Solid } from "./mesh-file";

export interface Written {
  bytes: Uint8Array;
  plates: number;
  fits: boolean;
}

const COLOR = "#7C5CFF";
const escape = (text: string) => text.replace(/[<>&"]/g, (char) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[char]!);
const n = (value: number) => String(Math.round(value * 1e4) / 1e4);
const meta = (key: string, value: string | number) => `<metadata key="${key}" value="${escape(String(value))}"/>`;

const TYPES = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
<Default Extension="config" ContentType="text/xml"/>
</Types>`;
const RELS = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
</Relationships>`;

export function writeSolids(title: string, solids: { name: string; solid: Solid }[], bed: number, material: MaterialKey): Written {
  const boxes = solids.map(({ solid }) => extent(solid.points));
  const order = solids.map((_, i) => i).sort((a, b) => boxes[b].max[1] - boxes[b].min[1] - (boxes[a].max[1] - boxes[a].min[1]));
  const packing = packPlates(
    order.map((i) => ({ width: boxes[i].max[0] - boxes[i].min[0], depth: boxes[i].max[1] - boxes[i].min[1], colors: [COLOR], touches: () => true })),
    bed,
  );
  const { plates, fits } = packing;
  const model: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<model unit="millimeter" xml:lang="pt-BR" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021">',
    `<metadata name="Application">BambuStudio-${BAMBU_VERSION}</metadata>`,
    '<metadata name="BambuStudio:3mfVersion">1</metadata>',
    `<metadata name="Title">${escape(title)}</metadata>`,
    "<resources>",
  ];
  const settings: string[] = ['<?xml version="1.0" encoding="UTF-8"?>', "<config>"];
  order.forEach((i, slot) => {
    const { name, solid } = solids[i];
    const { min } = boxes[i];
    const [part, id] = [slot * 2 + 1, slot * 2 + 2];
    model.push(`<object id="${part}" type="model" name="${escape(name)}"><mesh><vertices>`);
    for (let k = 0; k < solid.points.length; k += 3) model.push(`<vertex x="${n(solid.points[k] - min[0])}" y="${n(solid.points[k + 1] - min[1])}" z="${n(solid.points[k + 2] - min[2])}"/>`);
    model.push("</vertices><triangles>");
    for (let k = 0; k < solid.faces.length; k += 3) model.push(`<triangle v1="${solid.faces[k]}" v2="${solid.faces[k + 1]}" v3="${solid.faces[k + 2]}"/>`);
    model.push("</triangles></mesh></object>", `<object id="${id}" type="model" name="${escape(name)}"><components><component objectid="${part}"/></components></object>`);
    settings.push(`<object id="${id}">`, meta("name", name), meta("extruder", 1), `<part id="${part}" subtype="normal_part">`, meta("name", name), meta("extruder", 1), "</part>", "</object>");
  });
  model.push("</resources>", "<build>");
  plates.forEach((plate, index) => {
    const [x, y] = plateOrigin(index, plates.length, bed);
    settings.push("<plate>", meta("plater_id", index + 1), meta("plater_name", ""), meta("locked", "false"));
    for (const place of plate.placements) {
      const id = place.item * 2 + 2;
      model.push(`<item objectid="${id}" transform="1 0 0 0 1 0 0 0 1 ${n(x + place.x)} ${n(y + place.y)} 0"/>`);
      settings.push("<model_instance>", meta("object_id", id), meta("instance_id", 0), "</model_instance>");
    }
    settings.push("</plate>");
  });
  model.push("</build>", "</model>");
  settings.push("</config>");
  return {
    bytes: zipSync({
      "[Content_Types].xml": strToU8(TYPES),
      "_rels/.rels": strToU8(RELS),
      "3D/3dmodel.model": strToU8(model.join("\n")),
      "Metadata/model_settings.config": strToU8(settings.join("\n")),
      "Metadata/project_settings.config": strToU8(projectSettings([COLOR], packing, bed, material)),
    }),
    plates: plates.length,
    fits,
  };
}
