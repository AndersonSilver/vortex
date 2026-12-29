import type { CSSProperties } from "react";
import { contrastOn, cssFontFamily } from "../../lib/personalization";
import type { PreviewState } from "./types";

/** Mistura a cor com preto: é a lateral "em sombra" que dá a impressão de espessura. */
function shade(hex: string, amount: number): string {
  const value = parseInt(hex.slice(1), 16);
  const channel = (shift: number) => Math.round(((value >> shift) & 255) * (1 - amount));
  return `rgb(${channel(16)}, ${channel(8)}, ${channel(0)})`;
}

const PLATE_TEMPLATES = new Set([
  "keychain",
  "plaque",
  "box",
  "cookie_cutter",
  "stamp",
  "ejector",
  "coloring",
  "bookmark",
  "qr_plaque",
  "pet_tag",
]);

/**
 * Prévia em CSS, sem WebGL: o texto na fonte e na cor escolhidas, com sombra em camadas para dar
 * profundidade. Aparece na hora enquanto a prévia 3D carrega, substitui a 3D em aparelho sem
 * WebGL e serve de miniatura na vitrine e no painel de encomendas.
 */
export function Preview25D({ state }: { state: PreviewState }) {
  const lines = state.lines.filter((line) => line.trim() !== "");
  const longest = Math.max(3, ...lines.map((line) => [...line].length));
  const onPlate = PLATE_TEMPLATES.has(state.template);
  // Os estilos de placa existem para três moldes; os demais usam o da placa comum.
  const look = onPlate && !["keychain", "box"].includes(state.template) ? "plaque" : state.template;
  const side = shade(state.colorHex, 0.45);

  const style = {
    "--pz-color": state.colorHex,
    "--pz-side": side,
    "--pz-ink": onPlate ? contrastOn(state.colorHex) : state.colorHex,
    // Encolhe conforme o texto cresce, para a linha mais longa caber na largura.
    fontSize: `min(${onPlate ? 3.2 : 4.2}rem, ${Math.round((onPlate ? 110 : 150) / longest)}cqw)`,
    fontFamily: cssFontFamily(state.fontUrl),
  } as CSSProperties;

  return (
    <div className="pz-flat" aria-hidden="true">
      <div className={`pz-flat-piece pz-flat-${look} pz-flat-${state.finish}`} style={style}>
        {lines.map((line, index) => (
          <span key={index}>{line}</span>
        ))}
      </div>
    </div>
  );
}
