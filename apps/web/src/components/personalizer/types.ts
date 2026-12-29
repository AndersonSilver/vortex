import type { PersonalizationColorFinish, PreviewTemplate } from "@vortex/shared";

/** Tudo que a prévia precisa para desenhar a peça. */
export interface PreviewState {
  template: PreviewTemplate;
  /** Uma entrada por linha de texto, já sem as vazias. */
  lines: string[];
  fontUrl: string;
  colorHex: string;
  finish: PersonalizationColorFinish;
}
