/**
 * Do projeto ao arquivo de impressão. A bancada, os kits, as coleções e a estante passam por
 * aqui: o mesmo projeto dá o mesmo arquivo, venha de onde vier.
 */
import type { PersonalizationFontDTO, PersonalizedProductDetailDTO, PersonalizedProductDTO } from "@vortex/shared";
import { api } from "../lib/api-client";
import type { MaterialKey } from "../lib/bambu-project";
import { bundle, fileNameFor } from "../lib/three-mf";
import { ownCrestOf, placeCrest, teamCrest, type Crest } from "./crests";
import { DEFAULT_BED, ensureFont, renameFirstText, type Design } from "./design";
import { KITS } from "./kit-list";
import { choiceOf, kitParts } from "./kits";
import { buildStudioFile, type PrintItem, type StudioPrintFile } from "./mesh";
import { NUMBER_FONT } from "./model-kit";
import { buildPiece, MODELS, type Built, type Params, type StudioModel } from "./models";
import { TEAMS } from "./models-mug";
import { batches, readNames, type NameList, type NameRow } from "./names";
import { requireFonts } from "./parts";
import { READY, readyProject, type ReadyPack } from "./ready";
import { projectOf } from "./share";

export interface Project {
  design: Design;
  params: Params;
  /** Nomes para gerar várias peças num arquivo só, separados por vírgula ou linha. */
  names?: string;
}

export interface Produced {
  title: string;
  blob: Blob;
  fileName: string;
  /** "3 objetos, 2 cores". */
  summary: string;
  /** O que a pessoa precisa saber antes de imprimir. Vazio quando está tudo certo. */
  caution: string;
}

/** Junta as peças num .3mf. Cada grupo vira um arquivo; com mais de um, saem num .zip. */
export async function pack(title: string, groups: (() => PrintItem[])[], bed: number, material: MaterialKey, onProgress?: (text: string) => void): Promise<Produced> {
  const files: { name: string; file: StudioPrintFile }[] = [];
  for (const [index, make] of groups.entries()) {
    if (groups.length > 1) onProgress?.(`Gerando ${index + 1} de ${groups.length}…`);
    // Um instante para o aviso aparecer antes da conta, que trava a página.
    await new Promise((resolve) => setTimeout(resolve, 30));
    const items = make();
    await Promise.all(items.flatMap((item) => item.built.objects.flatMap((object) => object.slabs.map((slab) => slab.ready?.()))));
    const label = groups.length > 1 ? `${title} parte ${index + 1}` : title;
    files.push({ name: fileNameFor(label), file: buildStudioFile(label, items, bed, material) });
  }
  const sum = (key: "objects" | "plates") => files.reduce((total, { file }) => total + file[key], 0);
  const [objects, plates, colors] = [sum("objects"), sum("plates"), Math.max(...files.map(({ file }) => file.colors))];
  return {
    title,
    ...(files.length === 1
      ? { blob: files[0].file.blob, fileName: files[0].name }
      : { blob: await bundle(files.map(({ name, file }) => ({ name, blob: file.blob }))), fileName: fileNameFor(title).replace(/3mf$/, "zip") }),
    summary: [
      objects === 1 ? "1 objeto" : `${objects} objetos`,
      colors === 1 ? "1 cor" : `${colors} cores`,
      ...(plates > 1 ? [`${plates} placas`] : []),
      ...(files.length > 1 ? [`${files.length} arquivos num .zip`] : []),
    ].join(", "),
    caution: files.some(({ file }) => !file.fits)
      ? `Há peça maior que a mesa de ${bed} mm.`
      : files.some(({ file }) => !file.tower)
        ? "Não sobrou lugar para a torre de limpeza, então ela vai desligada."
        : "",
  };
}

// ---- Um modelo do estúdio ----

/** Quantas peças de uma lista de nomes vão em cada arquivo sem pesar no navegador. */
const PER_FILE = 20;
export const perFileOf = (model: StudioModel) => model.maxNames ?? PER_FILE;

type Subject = Pick<PersonalizedProductDetailDTO, "name" | "colors">;

export const teamsOf = (model: StudioModel) => model.groups.flatMap((group) => group.fields).flatMap((field) => (field.kind === "palettes" ? field.options : []));

export const listOf = (text: string, { colors }: Subject, model: StudioModel): NameList =>
  readNames(
    text,
    colors,
    teamsOf(model).map((team) => team.label),
  );

export const hasText = (design: Design) => design.objects.some((object) => object.kind === "text");

/** Nome do arquivo: o produto mais o primeiro texto do desenho, que quase sempre é o nome de quem recebe. */
export function titleOf(productName: string, design: Design): string {
  const text = design.objects.find((object) => object.kind === "text");
  return `${productName} ${text?.kind === "text" ? text.text : ""}`.trim();
}

/** A peça de uma linha da lista: o nome dela e, se vieram na planilha, a cor e o time. */
function pieceOf({ name, color, team }: NameRow, { design: base, params: current }: Project, model: StudioModel): PrintItem {
  let named = (model.rename ?? renameFirstText)(base, name);
  let own = current;
  const option = teamsOf(model).find((item) => item.label === team);
  if (option) {
    own = { ...own, ...option.colors, team: option.label };
    if (model.crest) named = placeCrest(named, model.crest, ownCrestOf(option.label) ?? teamCrest(option.label, option.crest), false);
  }
  if (color && "colorA" in own) own = { ...own, colorA: color };
  return { title: name, built: model.build(named, own)!, params: own };
}

/** `built`: a peça já montada, quando quem chama tem. */
export function produceProject(subject: Subject, model: StudioModel, project: Project, material: MaterialKey, more: { built?: Built; onProgress?: (text: string) => void } = {}): Promise<Produced> {
  requireFonts(project.design);
  const bed = project.design.bed ?? DEFAULT_BED;
  const list = hasText(project.design) ? listOf(project.names ?? "", subject, model) : null;
  if (list && list.total > 0) {
    const groups = batches(
      list.rows.flatMap((row) => Array<NameRow>(row.count).fill(row)),
      perFileOf(model),
    );
    const makers = groups.map((rows) => () => {
      const ready = new Map<NameRow, PrintItem>();
      return rows.map((row) => {
        if (!ready.has(row)) ready.set(row, pieceOf(row, project, model));
        return ready.get(row)!;
      });
    });
    return pack(`${subject.name} ${list.total} nomes`, makers, bed, material, more.onProgress);
  }
  const title = titleOf(subject.name, project.design);
  return pack(title, [() => [{ title, built: more.built ?? piece(model, project), params: project.params }]], bed, material, more.onProgress);
}

function piece(model: StudioModel, { design, params }: Project): Built {
  const built = buildPiece(model, design, params);
  if (!built || built.objects.length === 0) throw new Error("O desenho está vazio.");
  return built;
}

async function loadFonts(designs: Design[]) {
  const urls = designs.flatMap((design) => design.objects.flatMap((object) => (object.kind === "text" ? [object.fontUrl] : [])));
  await Promise.allSettled([...new Set([NUMBER_FONT.url, ...urls])].map(ensureFont));
  designs.forEach(requireFonts);
}

// ---- Baixar de novo ----

/** O que muda no arquivo e, por isso, conta como desenho novo. Sem os `id`, que são sorteados a cada abertura. */
export function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (typeof value !== "object" || value === null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key, item]) => key !== "id" && item !== undefined)
      .sort(([one], [other]) => (one < other ? -1 : 1))
      .map(([key, item]) => [key, canonical(item)]),
  );
}

/** O projeto guardado num download, conferido e pronto para montar. */
export async function savedProject(slug: string, recipe: unknown): Promise<{ product: PersonalizedProductDetailDTO; model: StudioModel; project: Project }> {
  const { data: product } = await api.get<PersonalizedProductDetailDTO>(`/personalization/products/${slug}`).catch(() => {
    throw new Error("Este modelo saiu do estúdio.");
  });
  const model = MODELS[product.previewTemplate];
  const project = projectOf(
    recipe,
    model,
    product.fonts.map((font) => font.fileUrl),
  );
  if (!project) throw new Error("Não consegui abrir este desenho.");
  return { product, model, project };
}

/** Gera de novo um arquivo que a pessoa já baixou, a partir da receita guardada na conta dela. */
export async function produceAgain(slug: string, recipe: unknown, material: MaterialKey, onProgress?: (text: string) => void): Promise<Produced> {
  const [kind, key] = slug.includes("/") ? slug.split("/") : ["", slug];
  if (kind === "pronto") {
    const ready = READY.find((item) => item.slug === key);
    if (!ready) throw new Error("Esta coleção saiu do estúdio.");
    return produceReady(ready, material);
  }
  if (kind === "kit") {
    const kit = KITS.find((item) => item.key === key);
    const choice = kit && choiceOf(kit, recipe);
    if (!choice) throw new Error("Este kit saiu do estúdio.");
    const team = TEAMS.find((item) => item.label === choice.theme) ?? TEAMS[0];
    const own = (recipe as { crest?: Crest }).crest;
    const [products, fonts] = await Promise.all([api.get<PersonalizedProductDTO[]>("/personalization/products"), api.get<PersonalizationFontDTO[]>("/personalization/fonts")]);
    const parts = kitParts(kit, choice, kit.by === "team" ? (own ?? teamCrest(team.label, team.crest)) : null, products.data, fonts.data).filter(({ piece: { slug: part } }) => choice.counts[part] > 0);
    await loadFonts(parts.map(({ project }) => project.design));
    const items = parts.flatMap(({ piece: { slug: part }, product, project }) =>
      Array<PrintItem>(choice.counts[part]).fill({ title: product.name, built: piece(MODELS[product.previewTemplate], project), params: project.params }),
    );
    return pack(`${kit.name} ${choice.name}`.trim(), [() => items], DEFAULT_BED, material);
  }
  const { product, model, project } = await savedProject(slug, recipe);
  await loadFonts([project.design]);
  return produceProject(product, model, project, material, { onProgress });
}

/** As peças de uma coleção, montadas. */
export async function buildReady(ready: ReadyPack): Promise<PrintItem[]> {
  const parts = ready.pieces.map((item) => ({ item, project: readyProject(item) }));
  await loadFonts(parts.map(({ project }) => project.design));
  return parts.flatMap(({ item, project }) => Array<PrintItem>(item.count ?? 1).fill({ title: item.title, built: piece(MODELS[item.template], project), params: project.params }));
}

export async function produceReady(ready: ReadyPack, material: MaterialKey): Promise<Produced> {
  const items = await buildReady(ready);
  return pack(ready.name, [() => items], ready.bed ?? DEFAULT_BED, material);
}
