/** Do projeto às peças: o que a tela e o servidor (apps/web/maker), que escreve o arquivo, têm em comum. */
import type { PersonalizedProductDetailDTO } from "@vortex/shared";
import { ownCrestOf, type Crest } from "./crests";
import { ensureFont, requireFonts, type Design } from "./design";
import type { PrintItem } from "./mesh";
import { NUMBER_FONT } from "./model-kit";
import { buildPiece, MODELS, type Built, type Params, type StudioModel } from "./models";
import { readNames, type NameList } from "./names";
import { readyProject, type ReadyPack } from "./ready";
import { Refusal } from "./refusal";

export interface Project {
  design: Design;
  params: Params;
  /** Nomes para gerar várias peças num arquivo só, separados por vírgula ou linha. */
  names?: string;
}

/** Quantas peças de uma lista de nomes vão em cada arquivo sem pesar no fatiador. */
const PER_FILE = 20;
export const perFileOf = (model: StudioModel) => model.maxNames ?? PER_FILE;

export type Subject = Pick<PersonalizedProductDetailDTO, "name" | "colors">;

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

/** Os escudos que a pessoa enviou para os times da lista: eles moram no navegador dela e vão com o pedido. */
export function crestsIn(list: NameList): Record<string, Crest> | undefined {
  const own = list.rows.flatMap(({ team }): [string, Crest][] => {
    const crest = team && ownCrestOf(team);
    return crest ? [[team, crest]] : [];
  });
  return own.length ? Object.fromEntries(own) : undefined;
}

export function pieceFrom(model: StudioModel, { design, params }: Project): Built {
  const built = buildPiece(model, design, params);
  if (!built || built.objects.length === 0) throw new Refusal("O desenho está vazio.");
  return built;
}

export async function loadFonts(designs: Design[]) {
  const urls = designs.flatMap((design) => design.objects.flatMap((object) => (object.kind === "text" ? [object.fontUrl] : [])));
  await Promise.allSettled([...new Set([NUMBER_FONT.url, ...urls])].map(ensureFont));
  designs.forEach(requireFonts);
}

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

/** As peças de uma coleção, montadas. */
export async function buildReady(ready: ReadyPack): Promise<PrintItem[]> {
  const parts = ready.pieces.map((item) => ({ item, project: readyProject(item) }));
  await loadFonts(parts.map(({ project }) => project.design));
  return parts.flatMap(({ item, project }) => Array<PrintItem>(item.count ?? 1).fill({ title: item.title, built: pieceFrom(MODELS[item.template], project), params: project.params }));
}
