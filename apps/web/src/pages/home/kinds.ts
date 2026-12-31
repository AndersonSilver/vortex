import type { ReadyPiece } from "../../studio/ready";

/** As peças que a abertura do site sabe imprimir com o nome digitado. A primeira é a capa. */
export interface Kind {
  slug: string;
  label: string;
  piece: Omit<ReadyPiece, "title" | "text">;
  /** Nome da demonstração, enquanto ninguém digitou. */
  sample: string;
  /** Para que cor a luz do fundo puxa enquanto a peça está em cena. */
  tone: string;
  /** Time da caneca: cores e escudo. */
  team?: string;
  /** Ângulo da câmera, quando o do modelo não serve para a capa. */
  view?: { elevation: number; azimuth: number };
}

export const KINDS: Kind[] = [
  { slug: "caneca-com-alca", label: "Caneca de time", piece: { template: "mug" }, sample: "Lucas", tone: "#ff3b52", team: "São Paulo", view: { elevation: 0.16, azimuth: 0.95 } },
  { slug: "letra-grande-com-nome", label: "Letra grande", piece: { template: "big_letter", look: "sky" }, sample: "Theo", tone: "#2f7bff" },
  { slug: "topo-de-bolo", label: "Topo de bolo", piece: { template: "cake_topper", look: "sea" }, sample: "Helena", tone: "#1fd0c4" },
  { slug: "chaveiro-de-nome", label: "Chaveiro", piece: { template: "name_keychain", look: "hearts" }, sample: "Rafa", tone: "#ff5fa8" },
];
