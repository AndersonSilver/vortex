import type { PersonalizedOption, PersonalizedSize } from "./types";

/** Só o que entra na conta. Serve tanto para o DTO quanto para a entidade da API. */
export interface PersonalizedPricing {
  basePrice: number;
  sizes: PersonalizedSize[];
  options: PersonalizedOption[];
}

const cents = (value: number) => Math.round(Number(value) * 100);

/**
 * Preço de uma personalização: o tamanho escolhido (ou o preço base, se o produto não tem
 * tamanhos) mais os adicionais marcados. O site usa para mostrar o valor na hora e a API usa
 * de novo ao gravar a encomenda, então o valor salvo nunca depende do que o navegador mandou.
 * Devolve null quando o tamanho ou algum adicional não existe no produto.
 */
export function personalizedPrice(
  product: PersonalizedPricing,
  sizeLabel: string | null | undefined,
  optionLabels: string[] = [],
): number | null {
  let total: number;
  if (product.sizes.length > 0) {
    const size = product.sizes.find((item) => item.label === sizeLabel);
    if (!size) return null;
    total = cents(size.price);
  } else {
    total = cents(product.basePrice);
  }
  for (const label of new Set(optionLabels)) {
    const option = product.options.find((item) => item.label === label);
    if (!option) return null;
    total += cents(option.price);
  }
  return total / 100;
}

/** Menor preço possível do produto: o "a partir de" da vitrine. */
export function personalizedFromPrice(product: PersonalizedPricing): number {
  if (product.sizes.length === 0) return Number(product.basePrice);
  return Math.min(...product.sizes.map((size) => Number(size.price)));
}

/** Código que o cliente manda no WhatsApp e o dono procura no painel. */
export function personalizedOrderCode(number: number): string {
  return `P-${String(number).padStart(4, "0")}`;
}

/** Tira quebras de linha e espaços repetidos do texto digitado. */
export function cleanPersonalizedText(value: string): string {
  return value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Largura da peça em milímetros para um tamanho: o valor cadastrado ou, na falta dele, o
 * primeiro número do rótulo ("15 cm" → 150, "80mm" → 80, "8 x 8 cm" → 80). Sem unidade, lê
 * como centímetros, que é como a loja escreve os tamanhos. Devolve null se não achar número.
 */
export function personalizedSizeWidthMm(size: Pick<PersonalizedSize, "label" | "widthMm">): number | null {
  if (size.widthMm && size.widthMm > 0) return size.widthMm;
  const match = /(\d+(?:[.,]\d+)?)\s*(mm|cm|m)?/i.exec(size.label);
  if (!match) return null;
  const value = parseFloat(match[1].replace(",", "."));
  if (!(value > 0)) return null;
  const unit = (match[2] ?? "cm").toLowerCase();
  return unit === "mm" ? value : unit === "m" ? value * 1000 : value * 10;
}
