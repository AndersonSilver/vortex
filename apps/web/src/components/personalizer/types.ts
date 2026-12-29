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

/**
 * A caixinha da prévia é um bloco maciço que só mostra como o texto fica na tampa. Não tem
 * parede, encaixe nem tampa solta, então o arquivo dela não serviria para imprimir.
 */
export function isPrintable(template: PreviewTemplate): boolean {
  return template !== "box";
}
