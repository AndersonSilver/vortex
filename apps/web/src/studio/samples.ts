// Modelos prontos do editor para peças em que o nome mora numa faixa: barriga do cofrinho, placa do
// comedouro, frente do suporte, plaquinha da base. Os modelos gerais são quadrados e não cabem nela.

import type { DesignPreset } from "./design";
import { fitText, iconAt, textAt } from "./model-kit";
import { ANTON } from "./models-mug";

interface Band {
  /** Altura do centro da faixa na mesa do editor. */
  y: number;
  width: number;
  /** Maior altura de letra. */
  tall: number;
  /** Ícones oferecidos ao lado do nome. */
  icons: [icon: string, label: string][];
  /** Frases pequenas que entram em cima do nome, quando a faixa tem altura para duas linhas. */
  lines?: string[];
}

/** Largura que o texto ocupa na letra manuscrita, em mm. Serve só para encostar os ícones nele. */
const wide = (text: string, size: number) => [...text].length * 0.46 * size;

export function bandSamples({ y, width, tall, icons, lines = [] }: Band): DesignPreset[] {
  const mark = tall * 0.46;
  return [
    { key: "name", label: "Só o nome", objects: ({ font, text }) => [textAt(font, text, 0, y, fitText(text, width, tall))] },
    ...icons.map(([icon, label]): DesignPreset => ({
      key: `pair-${icon}`,
      label,
      objects: ({ font, text }) => {
        const size = fitText(text, width - mark * 2.6, tall * 0.86);
        const x = Math.min((width - mark) / 2, wide(text, size) / 2 + mark * 0.85);
        return [textAt(font, text, 0, y, size), iconAt(icon, -x, y, mark, 10), iconAt(icon, x, y, mark, -10)];
      },
    })),
    ...lines.map((line): DesignPreset => ({
      key: `line-${line}`,
      label: line.charAt(0) + line.slice(1).toLowerCase(),
      objects: ({ font, text }) => {
        const size = fitText(text, width, tall * 0.68);
        return [textAt(ANTON, line, 0, y + tall * 0.4, fitText(line, width * 0.8, tall * 0.42)), textAt(font, text, 0, y - tall * 0.22, size)];
      },
    })),
  ];
}
