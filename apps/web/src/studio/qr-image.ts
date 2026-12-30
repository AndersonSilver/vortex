/** O desenho de um QR code fora do 3D: SVG e PNG com a margem clara que os leitores pedem. */
import { qrRuns } from "./design";

/** Margem em volta, em quadradinhos. Com menos de 4 muito leitor não acha o código. */
const QUIET = 4;

export interface QrImage {
  /** Lado do desenho, em quadradinhos, já com a margem. */
  side: number;
  path: string;
  /** `paper` nulo deixa o fundo transparente. */
  svg: (dark: string, paper: string | null) => Blob;
  png: (dark: string, paper: string | null, pixels: number) => Promise<Blob | null>;
}

/** Lança erro quando o texto não cabe num QR code. */
export function qrImage(text: string): QrImage {
  const { count, runs } = qrRuns(text);
  const side = count + QUIET * 2;
  const path = runs.map(({ row, from, to }) => `M${from + QUIET} ${row + QUIET}h${to - from}v1h${from - to}z`).join("");
  return {
    side,
    path,
    svg: (dark, paper) =>
      new Blob([`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}" shape-rendering="crispEdges">${paper ? `<rect width="${side}" height="${side}" fill="${paper}"/>` : ""}<path fill="${dark}" d="${path}"/></svg>\n`], {
        type: "image/svg+xml",
      }),
    png: (dark, paper, pixels) => {
      // Quadradinho de tamanho inteiro: sem borda borrada, que atrapalha a leitura.
      const cell = Math.max(1, Math.round(pixels / side));
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = cell * side;
      const context = canvas.getContext("2d")!;
      if (paper) {
        context.fillStyle = paper;
        context.fillRect(0, 0, canvas.width, canvas.height);
      }
      context.fillStyle = dark;
      for (const { row, from, to } of runs) context.fillRect((from + QUIET) * cell, (row + QUIET) * cell, (to - from) * cell, cell);
      return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    },
  };
}
