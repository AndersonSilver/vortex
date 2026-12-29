import type { PersonalizationColorFinish, PreviewTemplate } from "@vortex/shared";

/** O que a miniatura em CSS da vitrine precisa para desenhar o exemplo do produto. */
export interface PreviewState {
  template: PreviewTemplate;
  /** Uma entrada por linha de texto, já sem as vazias. */
  lines: string[];
  fontUrl: string;
  colorHex: string;
  finish: PersonalizationColorFinish;
}
