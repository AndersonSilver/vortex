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
  /** Peso e tempo desta peça em PLA, medidos por `studio/estimate.ts` com o nome da demonstração. */
  work: { grams: number; hours: number };
  /** Preço de exemplo, em reais. A pessoa troca pelo dela. */
  sale: number;
  /** Ângulo da câmera, quando o do modelo não serve para a capa. */
  view?: { elevation: number; azimuth: number };
}

export const KINDS: Kind[] = [
  { slug: "caneca-com-alca", label: "Caneca de time", piece: { template: "mug" }, work: { grams: 157, hours: 7.1 }, sale: 79.9, sample: "Lucas", team: "São Paulo", view: { elevation: 0.16, azimuth: 1.28 } },
  { slug: "letra-grande-com-nome", label: "Letra grande", piece: { template: "big_letter", look: "sky" }, work: { grams: 89, hours: 3.1 }, sale: 69.9, sample: "Theo" },
  { slug: "topo-de-bolo", label: "Topo de bolo", piece: { template: "cake_topper", look: "sea" }, work: { grams: 8.5, hours: 0.4 }, sale: 29.9, sample: "Helena" },
  { slug: "chaveiro-de-nome", label: "Chaveiro", piece: { template: "name_keychain", look: "hearts" }, work: { grams: 2.9, hours: 0.25 }, sale: 19.9, sample: "Rafa" },
];
