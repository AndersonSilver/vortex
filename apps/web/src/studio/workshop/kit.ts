/** O que as ferramentas que geram peça têm em comum: letra, cor e leitura do que vem de fora. */
import { boundsOf, transform, type Poly } from "../geometry";
import { letterOutlines, type TextObject } from "../design";
import { textAt } from "../model-kit";

export const TOOL_FONT = { name: "Poppins", url: "/fonts/oficina/Poppins-Bold.ttf" };

export const whole = (value: unknown, low: number, high: number, usual = low) => (Number.isFinite(Number(value)) && value !== null && value !== "" ? Math.min(high, Math.max(low, Math.round(Number(value)))) : usual);
/** Medida em mm, com duas casas. */
export const size = (value: unknown, low: number, high: number, usual = low) => (Number.isFinite(Number(value)) && value !== null && value !== "" ? Math.min(high, Math.max(low, Math.round(Number(value) * 100) / 100)) : usual);
export const hexOr = (value: unknown, usual: string) => (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value.toUpperCase() : usual);
export const words = (value: unknown, most: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, most) : "");
/** `key` é uma das opções de `options`? */
export const has = (options: object, key: unknown) => Object.prototype.hasOwnProperty.call(options, String(key));
export const record = (value: unknown): Record<string, unknown> => (typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {});

export function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** A tinta que se lê em cima da cor dada. */
export const inkOn = (hex: string) => (luminance(hex) > 0.3 ? "#15121D" : "#FFFFFF");

/** Uma linha escrita a partir de (x, y), a linha de base, com a maiúscula medindo `cap` mm. Encolhe se passar de `most`. */
export function writeLine(text: string, x: number, y: number, cap: number, most = Infinity, align: "left" | "center" | "right" = "left"): Poly[] {
  if (!text.trim()) return [];
  // A letra de guia dá a linha de base: sem ela, palavra com "p" ou "ç" sairia mais alta que as outras.
  const [guide, ...letters] = letterOutlines(textAt(TOOL_FONT, `H${text}`, 0, 0, 1) as TextObject);
  if (!guide) return [];
  const [foot, all] = [boundsOf(guide.polys)!, letters.flatMap((letter) => letter.polys)];
  const box = boundsOf(all);
  if (!box) return [];
  const scale = Math.min(cap / (foot.maxY - foot.minY), most / (box.maxX - box.minX));
  const wide = (box.maxX - box.minX) * scale;
  const start = align === "left" ? x : align === "center" ? x - wide / 2 : x - wide;
  return transform(all, scale, 0, start - box.minX * scale, y - foot.minY * scale);
}
