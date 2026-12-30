import {
  cleanPersonalizedText,
  personalizedPrice,
  type PersonalizationColorFinish,
  type PersonalizedOption,
  type PersonalizedOrderCreateInput,
  type PersonalizedOrderText,
  type PersonalizedSize,
  type PersonalizedTextField,
  type PreviewTemplate,
} from "@vortex/shared";

/** O que as regras precisam do produto. A entidade e os testes cabem aqui. */
export interface OrderableProduct {
  name: string;
  previewTemplate: PreviewTemplate;
  basePrice: number;
  sizes: PersonalizedSize[];
  textFields: PersonalizedTextField[];
  options: PersonalizedOption[];
  fontIds: string[];
  colorIds: string[];
  active: boolean;
}

export interface OrderableFont {
  id: string;
  name: string;
  fileUrl: string;
  active: boolean;
}

export interface OrderableColor {
  id: string;
  name: string;
  hex: string;
  finish: PersonalizationColorFinish;
  active: boolean;
}

export interface OrderSnapshot {
  productName: string;
  previewTemplate: PreviewTemplate;
  texts: PersonalizedOrderText[];
  fontName: string;
  fontFileUrl: string;
  colorName: string;
  colorHex: string;
  colorFinish: PersonalizationColorFinish;
  sizeLabel: string | null;
  options: PersonalizedOption[];
  price: number;
}

export class PersonalizationError extends Error {}

/**
 * Confere o pedido do personalizador contra o cadastro do produto e devolve a cópia que vai
 * para o banco. Nada do que o navegador mandou é aceito sem conferir: texto dentro do limite,
 * fonte e cor entre as permitidas, tamanho e adicionais existentes, e o preço é calculado aqui.
 */
export function buildOrderSnapshot(
  product: OrderableProduct,
  font: OrderableFont | null,
  color: OrderableColor | null,
  input: PersonalizedOrderCreateInput,
): OrderSnapshot {
  if (!product.active) {
    throw new PersonalizationError("Este produto não está mais disponível.");
  }

  if (input.texts.length !== product.textFields.length) {
    throw new PersonalizationError("Os textos enviados não batem com os campos do produto.");
  }
  const texts = product.textFields.map((field, index) => {
    const value = cleanPersonalizedText(input.texts[index]);
    // Conta por caractere visível, não por unidade UTF-16, para "ã" e emoji valerem 1.
    if ([...value].length > field.maxLength) {
      throw new PersonalizationError(`"${field.label}" aceita até ${field.maxLength} caracteres.`);
    }
    return { label: field.label, value };
  });
  if (texts.every((text) => text.value === "")) {
    throw new PersonalizationError("Digite o texto da personalização.");
  }

  if (!font || !font.active || !product.fontIds.includes(font.id)) {
    throw new PersonalizationError("A fonte escolhida não está disponível para este produto.");
  }
  if (!color || !color.active || !product.colorIds.includes(color.id)) {
    throw new PersonalizationError("A cor escolhida não está disponível para este produto.");
  }

  const sizeLabel = product.sizes.length > 0 ? (input.sizeLabel ?? null) : null;
  const optionLabels = [...new Set(input.optionLabels)];
  const price = personalizedPrice(product, sizeLabel, optionLabels);
  if (price === null) {
    throw new PersonalizationError("O tamanho ou um adicional escolhido não existe mais neste produto.");
  }

  return {
    productName: product.name,
    previewTemplate: product.previewTemplate,
    texts,
    fontName: font.name,
    fontFileUrl: font.fileUrl,
    colorName: color.name,
    colorHex: color.hex,
    colorFinish: color.finish,
    sizeLabel,
    options: product.options.filter((option) => optionLabels.includes(option.label)),
    price,
  };
}
