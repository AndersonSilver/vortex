import type { PersonalizedOption, PersonalizedOrderText } from "@vortex/shared";
import { brl } from "./format";

/** Nome CSS de uma fonte do personalizador. Único por arquivo, para duas fontes nunca colidirem. */
export function fontFamilyFor(fileUrl: string): string {
  let hash = 0;
  for (let i = 0; i < fileUrl.length; i++) hash = (hash * 31 + fileUrl.charCodeAt(i)) | 0;
  return `pz-${(hash >>> 0).toString(36)}`;
}

const registered = new Set<string>();

/**
 * Registra o TTF como fonte da página e devolve o nome para usar em font-family. O navegador só
 * baixa o arquivo quando algum texto usa a fonte, e o mesmo arquivo em cache serve a prévia 3D.
 */
export function cssFontFamily(fileUrl: string | null | undefined): string {
  if (!fileUrl) return "inherit";
  const family = fontFamilyFor(fileUrl);
  if (!registered.has(family) && typeof FontFace !== "undefined") {
    registered.add(family);
    const face = new FontFace(family, `url("${fileUrl}")`, { display: "swap" });
    document.fonts.add(face);
  }
  return `"${family}", cursive`;
}

export interface WhatsAppOrder {
  code?: string | null;
  productName: string;
  texts: PersonalizedOrderText[];
  fontName: string;
  colorName: string;
  sizeLabel: string | null;
  options: PersonalizedOption[];
  price: number;
}

/** Mensagem pronta do pedido. Os asteriscos viram negrito no WhatsApp. */
export function buildWhatsAppMessage(order: WhatsAppOrder): string {
  const filled = order.texts.filter((text) => text.value !== "");
  const lines = [
    "Olá! Quero encomendar um personalizado:",
    "",
    `*${order.productName}*${order.code ? ` (encomenda ${order.code})` : ""}`,
    // Um campo só dispensa o rótulo; com dois ou mais, o rótulo diz qual texto é qual.
    ...(filled.length === 1
      ? [`• Texto: ${filled[0].value}`]
      : filled.map((text) => `• ${text.label}: ${text.value}`)),
    `• Fonte: ${order.fontName}`,
    `• Cor: ${order.colorName}`,
    ...(order.sizeLabel ? [`• Tamanho: ${order.sizeLabel}`] : []),
    ...(order.options.length ? [`• Adicionais: ${order.options.map((option) => option.label).join(", ")}`] : []),
    `• Valor: ${brl(order.price)}`,
  ];
  return lines.join("\n");
}

export function whatsAppUrl(number: string, message: string): string {
  return `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
}

/** Brilho percebido da cor, de 0 (preto) a 255 (branco). */
export function luminance(hex: string): number {
  const value = parseInt(hex.slice(1), 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return (r * 299 + g * 587 + b * 114) / 1000;
}

/** Branco ou quase preto, o que der mais contraste sobre a cor da peça. */
export function contrastOn(hex: string): string {
  return luminance(hex) > 150 ? "#1d1d21" : "#f4f4f2";
}
