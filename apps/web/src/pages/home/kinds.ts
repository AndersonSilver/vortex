import type { ReadyPiece } from "../../studio/ready";

/** As peças que a abertura do site sabe imprimir com o nome digitado. A primeira é a capa. */
export interface Kind {
  slug: string;
  label: string;
  piece: Omit<ReadyPiece, "title" | "text">;
  /** Nome da demonstração, enquanto ninguém digitou. */
  sample: string;
  /** Time da caneca: cores e escudo. */
  team?: string;
  /** Ângulo da câmera, quando o do modelo não serve para a capa. */
  view?: { elevation: number; azimuth: number };
}

export const KINDS: Kind[] = [
  { slug: "caneca-com-alca", label: "Caneca de time", piece: { template: "mug" }, sample: "Lucas", team: "São Paulo", view: { elevation: 0.16, azimuth: 1.28 } },
  { slug: "letra-grande-com-nome", label: "Letra grande", piece: { template: "big_letter", look: "sky" }, sample: "Theo" },
  { slug: "topo-de-bolo", label: "Topo de bolo", piece: { template: "cake_topper", look: "sea" }, sample: "Helena" },
  { slug: "chaveiro-de-nome", label: "Chaveiro", piece: { template: "name_keychain", look: "hearts" }, sample: "Rafa" },
];
