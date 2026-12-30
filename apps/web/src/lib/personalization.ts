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
