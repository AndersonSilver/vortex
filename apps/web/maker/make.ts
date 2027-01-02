/**
 * Da receita ao arquivo de impressão. Roda só no servidor: o site manda a receita e recebe o arquivo
 * pronto, já cobrado. A montagem das peças é a mesma da tela, importada de `src`.
 */
import type { PersonalizationFontDTO, PersonalizedProductDetailDTO, PersonalizedProductDTO } from "@vortex/shared";
import { MATERIALS, type MaterialKey } from "../src/lib/bambu-project";
import { fileNameFor } from "../src/lib/three-mf";
import { placeCrest, teamCrest, type Crest } from "../src/studio/crests";
import { DEFAULT_BED, ensureFont, requireFonts } from "../src/studio/design";
import { renamed } from "../src/studio/hand";
import { KITS, type Kit } from "../src/studio/kit-list";
import { choiceOf, classOf, kitParts, type KitChoice, type KitPart } from "../src/studio/kits";
import type { PrintItem } from "../src/studio/mesh";
import { MODELS, type StudioModel } from "../src/studio/models";
import { TEAMS } from "../src/studio/models-mug";
import { batches, MAX_PIECES, type NameRow } from "../src/studio/names";
import { buildReady, hasText, listOf, loadFonts, perFileOf, pieceFrom, teamsOf, titleOf, type Project, type Subject } from "../src/studio/produce";
import { READY } from "../src/studio/ready";
import { crestOf, projectOf } from "../src/studio/recipe";
import { Refusal } from "../src/studio/refusal";
import { TESTS } from "../src/studio/tests";
import { TOOL_BUILDS } from "../src/studio/workshop/builds";
import { TOOL_FONT } from "../src/studio/workshop/kit";
import { preparing, stopIfHeavy } from "./lane";
import { lighterReady } from "./lighter";
import { openingOf, variantsOf } from "./prepare";
import { buildStudioFile, bundle, type StudioPrintFile } from "./write-3mf";

export interface MakeOrder {
  /** "modelo", "kit/…", "pronto/…", "teste/…" ou "ferramenta/…". */
  slug: string;
  recipe: unknown;
  material: string;
  /** O que o cadastro da loja tem: o produto do modelo, ou todos os produtos e fontes para um kit. */
  product?: PersonalizedProductDetailDTO;
  products?: PersonalizedProductDTO[];
  fonts?: PersonalizationFontDTO[];
}

export interface Made {
  /** O nome do modelo, do kit ou da coleção. */
  modelName: string;
  title: string;
  fileName: string;
  /** "3 objetos, 2 cores". */
  summary: string;
  /** O que a pessoa precisa saber antes de imprimir. Vazio quando está tudo certo. */
  caution: string;
  bytes: Uint8Array;
}
type File = Omit<Made, "modelName">;
type Crests = Record<string, Crest | undefined>;

/** As peças de um arquivo. O nome só aparece quando saem vários. */
type Sheet = { name?: string; make: () => PrintItem[] };

/** Espera as malhas esculpidas de todas as peças. */
const carved = (items: PrintItem[]) => Promise.all(items.flatMap((item) => item.built.objects.flatMap((object) => object.slabs.map((slab) => slab.ready?.()))));

/** Junta as peças num .3mf. Cada folha vira um arquivo; com mais de uma, saem num .zip. */
async function pack(title: string, sheets: Sheet[], bed: number, material: MaterialKey): Promise<File> {
  const files: { name: string; file: StudioPrintFile }[] = [];
  if (preparing()) {
    for (const sheet of sheets) await carved(sheet.make());
    return { title, fileName: "", summary: "", caution: "", bytes: new Uint8Array() };
  }
  await lighterReady();
  for (const [index, sheet] of sheets.entries()) {
    const items = sheet.make();
    await carved(items);
    stopIfHeavy();
    const label = sheets.length > 1 ? (sheet.name ?? `${title} parte ${index + 1}`) : title;
    files.push({ name: fileNameFor(label), file: buildStudioFile(label, items, bed, material) });
  }
  const sum = (key: "objects" | "plates") => files.reduce((total, { file }) => total + file[key], 0);
  const [objects, plates, colors] = [sum("objects"), sum("plates"), Math.max(...files.map(({ file }) => file.colors))];
  return {
    title,
    ...(files.length === 1
      ? { bytes: files[0].file.bytes, fileName: files[0].name }
      : { bytes: bundle(files.map(({ name, file }) => ({ name, bytes: file.bytes }))), fileName: fileNameFor(title).replace(/3mf$/, "zip") }),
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

/** A peça de uma linha da lista: o nome dela e, se vieram na planilha, a cor e o time. */
function pieceOf({ name, color, team }: NameRow, { design: base, params: current }: Project, model: StudioModel, crests: Crests): PrintItem {
  let named = renamed(model, base, name);
  let own = current;
  const option = teamsOf(model).find((item) => item.label === team);
  if (option) {
    own = { ...own, ...option.colors, team: option.label };
    if (model.crest) named = placeCrest(named, model.crest, crests[option.label] ?? teamCrest(option.label, option.crest), false);
  }
  if (color && "colorA" in own) own = { ...own, colorA: color };
  return { title: name, built: model.build(named, own)!, params: own };
}

function makeProject(subject: Subject, model: StudioModel, project: Project, crests: Crests, material: MaterialKey): Promise<File> {
  requireFonts(project.design);
  const bed = project.design.bed ?? DEFAULT_BED;
  const list = hasText(project.design) ? listOf(project.names ?? "", subject, model) : null;
  if (list && list.total > 0) {
    const groups = batches(
      list.rows.flatMap((row) => Array<NameRow>(row.count).fill(row)),
      perFileOf(model),
    );
    const sheets = groups.map(
      (rows): Sheet => ({
        make: () => {
          const ready = new Map<NameRow, PrintItem>();
          return rows.map((row) => {
            if (!ready.has(row)) ready.set(row, pieceOf(row, project, model, crests));
            return ready.get(row)!;
          });
        },
      }),
    );
    return pack(`${subject.name} ${list.total} nomes`, sheets, bed, material);
  }
  const title = titleOf(subject.name, project.design);
  return pack(title, [{ make: () => [{ title, built: pieceFrom(model, project), params: project.params }] }], bed, material);
}

/** Um conjunto para cada nome da lista. Cada modelo sai no próprio arquivo: quem imprime faz uma peça de cada vez. */
function packClass(kit: Kit, choice: KitChoice, parts: KitPart[], products: PersonalizedProductDTO[], fonts: PersonalizationFontDTO[], material: MaterialKey): Promise<File> {
  const { rows, total } = classOf(choice.names ?? "");
  if (!total) throw new Refusal("A lista está vazia. Cole os nomes, um por linha.");
  const each = parts.reduce((sum, { piece }) => sum + choice.counts[piece.slug], 0);
  if (each * total > MAX_PIECES) throw new Refusal(`São ${each * total} peças, e cabem ${MAX_PIECES} por vez. Tire um modelo ou divida a lista.`);
  const sheets = parts.flatMap(({ piece, product }) => {
    const model = MODELS[product.previewTemplate];
    const wanted = rows.flatMap((row) => Array<NameRow>(row.count * choice.counts[piece.slug]).fill(row));
    const groups = batches(wanted, perFileOf(model));
    return groups.map((group, index): Sheet => ({
      name: groups.length > 1 ? `${product.name} parte ${index + 1}` : product.name,
      make: () => {
        const ready = new Map<NameRow, PrintItem>();
        return group.map((row) => {
          if (!ready.has(row)) {
            const [{ project }] = kitParts({ ...kit, pieces: [piece] }, { ...choice, name: row.name }, null, products, fonts);
            ready.set(row, { title: row.name, built: pieceFrom(model, project), params: project.params });
          }
          return ready.get(row)!;
        });
      },
    }));
  });
  return pack(`${kit.name} ${total === 1 ? rows[0].name : `${total} nomes`}`, sheets, DEFAULT_BED, material);
}

async function makeKit(key: string, { recipe, products = [], fonts = [] }: MakeOrder, material: MaterialKey): Promise<Made> {
  const kit = KITS.find((item) => item.key === key);
  const choice = kit && choiceOf(kit, recipe);
  if (!choice) throw new Refusal("Este kit saiu do estúdio.");
  const team = TEAMS.find((item) => item.label === choice.theme) ?? TEAMS[0];
  const crest = kit.by === "team" ? (crestOf((recipe as { crest?: unknown }).crest) ?? teamCrest(team.label, team.crest)) : null;
  const parts = kitParts(kit, choice, crest, products, fonts).filter(({ piece }) => choice.counts[piece.slug] > 0);
  if (!parts.length) throw new Refusal("O kit está vazio. Ponha ao menos uma peça.");
  await loadFonts(parts.map(({ project }) => project.design));
  if (kit.list) return { modelName: kit.name, ...(await packClass(kit, choice, parts, products, fonts, material)) };
  const items = parts.flatMap(({ piece, product, project }) =>
    Array<PrintItem>(choice.counts[piece.slug]).fill({ title: product.name, built: pieceFrom(MODELS[product.previewTemplate], project), params: project.params }),
  );
  return { modelName: kit.name, ...(await pack(`${kit.name} ${choice.name}`.trim(), [{ make: () => items }], DEFAULT_BED, material)) };
}

async function makeReady(key: string, material: MaterialKey): Promise<Made> {
  const ready = READY.find((item) => item.slug === key);
  if (!ready) throw new Refusal("Esta coleção saiu do estúdio.");
  const items = await buildReady(ready);
  return { modelName: ready.name, ...(await pack(ready.name, [{ make: () => items }], ready.bed ?? DEFAULT_BED, material)) };
}

async function makeTest(key: string, material: MaterialKey): Promise<Made> {
  const test = TESTS.find((item) => item.key === key);
  if (!test?.build) throw new Refusal("Esta peça de teste saiu do estúdio.");
  await loadFonts([]);
  const title = `Teste ${test.name}`;
  return { modelName: title, ...(await pack(title, [{ make: () => [{ title, built: test.build!(), params: test.params }] }], DEFAULT_BED, material)) };
}

/** Ferramenta da Oficina: a receita são os números que a pessoa preencheu. */
async function makeTool(key: string, recipe: unknown, material: MaterialKey): Promise<Made> {
  const tool = Object.hasOwn(TOOL_BUILDS, key) ? TOOL_BUILDS[key] : undefined;
  if (!tool) throw new Refusal("Esta ferramenta saiu da Oficina.");
  await ensureFont(TOOL_FONT.url);
  const made = tool.build(recipe);
  if (!made) throw new Refusal("Não consegui entender este pedido. Recarregue a página e tente de novo.");
  if (!made.items.length) throw new Refusal("Não há nada para imprimir ainda.");
  return { modelName: tool.name, ...(await pack(made.title, [{ make: () => made.items }], made.bed, material)) };
}

export async function make(order: MakeOrder): Promise<Made> {
  const material = Object.hasOwn(MATERIALS, order.material) ? (order.material as MaterialKey) : "petg";
  const [kind, key] = order.slug.includes("/") ? order.slug.split("/") : ["", order.slug];
  if (kind === "pronto") return makeReady(key, material);
  if (kind === "teste") return makeTest(key, material);
  if (kind === "ferramenta") return makeTool(key, order.recipe, material);
  if (kind === "kit") return makeKit(key, order, material);
  const { product, recipe } = order;
  const model = product && MODELS[product.previewTemplate];
  if (!model) throw new Refusal("Este modelo saiu do estúdio.");
  const project = projectOf(
    recipe,
    model,
    product.fonts.map((font) => font.fileUrl),
  );
  if (!project) throw new Refusal("Não consegui abrir este desenho.");
  const sent = (recipe as { crests?: Record<string, unknown> }).crests ?? {};
  const crests: Crests = Object.fromEntries(teamsOf(model).flatMap(({ label }) => (Object.hasOwn(sent, label) ? [[label, crestOf(sent[label]) ?? undefined]] : [])));
  await loadFonts([project.design]);
  return { modelName: product.name, ...(await makeProject(product, model, project, crests, material)) };
}

/**
 * Esculpe um modelo antes de alguém pedir: do jeito que ele abre (`step` 0) ou com a opção `step` trocada.
 * Responde se ainda há opção pela frente.
 */
export async function prepareModel({ product }: MakeOrder, step: number): Promise<boolean> {
  const model = product && MODELS[product.previewTemplate];
  const opening = model && openingOf(product, model);
  if (!opening) return false;
  await loadFonts([opening.design]);
  const project = step ? variantsOf(model, opening)[step - 1] : opening;
  if (!project) return false;
  const { objects } = pieceFrom(model, project);
  await carved([{ title: "", built: { objects } as PrintItem["built"], params: project.params }]);
  // Quem não tem parte esculpida não ganha nada com as outras opções.
  return objects.some(({ slabs }) => slabs.some(({ ready }) => ready));
}
