/** O que vale a pena esculpir antes de alguém pedir: cada modelo como ele abre e com uma opção trocada. */
import type { PersonalizedProductDetailDTO } from "@vortex/shared";
import { initialProject } from "../src/studio/looks";
import type { Project } from "../src/studio/produce";
import { follow, type Params } from "../src/studio/model-kit";
import type { StudioModel } from "../src/studio/models";

/** O desenho com que a bancada abre. */
export function openingOf(product: PersonalizedProductDetailDTO, model: StudioModel): Project | null {
  const [font] = product.fonts;
  return font ? initialProject(product.previewTemplate, model, { url: font.fileUrl, name: font.name }, product.textFields[0]?.placeholder || "Maria") : null;
}

/** Uma opção trocada de cada vez. Cor e régua ficam de fora: a cor não muda a malha e a régua tem posição demais. */
export function variantsOf(model: StudioModel, { design, params }: Project): Project[] {
  const changes = model.groups
    .flatMap(({ fields }) => fields)
    .filter((field) => !("when" in field && field.when && !field.when(params)))
    .flatMap((field): Params[] => {
      if (field.kind === "toggle") return [{ [field.key]: params[field.key] !== true }];
      if (field.kind !== "choice" && field.kind !== "skin") return [];
      return field.options.filter(({ key }) => key !== params[field.key]).map(({ key }) => ({ [field.key]: key }));
    });
  return changes.map((change) => {
    const next = { ...params, ...change };
    return { design: follow(model, design, params, next), params: next };
  });
}
