/** Do arquivo da fonte aos contornos das letras. Serve à tela e a quem monta o arquivo no servidor. */
import type { Vector2 } from "three";
import { Font } from "three/examples/jsm/loaders/FontLoader.js";
import { TTFLoader } from "three/examples/jsm/loaders/TTFLoader.js";

let read = async (url: string): Promise<ArrayBuffer> => {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`A fonte ${url} não abriu.`);
  return answer.arrayBuffer();
};
/** Troca de onde as fontes são lidas: no servidor, elas estão no disco. */
export const readFontsWith = (reader: typeof read) => {
  read = reader;
};

export async function loadFont(url: string): Promise<Font> {
  const loader = new TTFLoader();
  // Contorno de OTF (CFF) gira ao contrário do TTF; sem inverter, as letras saem ocas.
  loader.reversed = /\.otf(\?|$)/i.test(url);
  return new Font(loader.parse(await read(url)));
}

/** Pontos mais próximos que isto (em altura de letra) contam como o mesmo ponto. */
const SAME_POINT_SQ = 1e-3 ** 2;

/**
 * Tira de um contorno os pontos repetidos e as "agulhas" (vai a um ponto e volta pelo mesmo
 * caminho). Fonte desenhada à mão tem dessas sobras; na tela não aparecem, mas no arquivo de
 * impressão viram paredes de espessura zero que o fatiador acusa como malha com defeito.
 */
export function cleanRing(points: Vector2[]): Vector2[] {
  const ring = points.slice();
  let changed = true;
  while (changed && ring.length > 3) {
    changed = false;
    for (let i = 0; i < ring.length && ring.length > 3; i++) {
      const previous = ring[(i - 1 + ring.length) % ring.length];
      const next = ring[(i + 1) % ring.length];
      if (ring[i].distanceToSquared(next) < SAME_POINT_SQ || previous.distanceToSquared(next) < SAME_POINT_SQ) {
        ring.splice(i, 1);
        changed = true;
        i--;
      }
    }
  }
  return ring;
}
