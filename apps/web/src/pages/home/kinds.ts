import type { ReadyPiece } from "../../studio/ready";

/** As peças que a abertura do site sabe imprimir com o nome digitado. */
export interface Kind {
  slug: string;
  label: string;
  piece: Omit<ReadyPiece, "title" | "text">;
  /** Nome da demonstração, enquanto ninguém digitou. */
  sample: string;
}

export const KINDS: Kind[] = [
  { slug: "letreiro-com-nome", label: "Letreiro", piece: { template: "text", look: "butterfly" }, sample: "Marina" },
  { slug: "letra-grande-com-nome", label: "Letra grande", piece: { template: "big_letter", look: "sky" }, sample: "Theo" },
  { slug: "topo-de-bolo", label: "Topo de bolo", piece: { template: "cake_topper", look: "sea" }, sample: "Helena" },
  { slug: "chaveiro-de-nome", label: "Chaveiro", piece: { template: "name_keychain", look: "hearts" }, sample: "Rafa" },
];
