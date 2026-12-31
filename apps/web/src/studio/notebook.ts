/** Páginas de caderno para imprimir em papel. O PDF sai na medida exata, sem depender de escala. */

export const RULINGS = { grid: "Quadriculada", dots: "Pontilhada", lines: "Pautada", blank: "Lisa" } as const;
export type Ruling = keyof typeof RULINGS;

/** Em mm, em pé. */
export const PAPERS = { a4: ["A4", 210, 297], a5: ["A5", 148, 210], a6: ["A6", 105, 148], b5: ["B5", 176, 250], letter: ["Carta", 216, 279] } as const;

export interface Sheet {
  ruling: Ruling;
  width: number;
  height: number;
  /** Distância entre linhas ou pontos, em mm. */
  spacing: number;
  margin: number;
  /** A mais na esquerda, para furar ou encadernar. */
  binding: number;
  /** Espessura da linha ou diâmetro do ponto, em mm. */
  weight: number;
  color: string;
  /** Linha de título no alto da página. */
  heading: boolean;
  pages: number;
}

type Line = [x1: number, y1: number, x2: number, y2: number];
export interface Ruled {
  lines: Line[];
  dots: [number, number][];
}

/** As linhas e os pontos da página, em mm, com o (0, 0) no alto à esquerda. */
export function ruled({ ruling, width, height, spacing, margin, binding, heading }: Sheet): Ruled {
  const [left, right] = [margin + binding, width - margin];
  const top = margin + (heading ? 12 : 0);
  const out: Ruled = { lines: heading ? [[left, margin + 7, right, margin + 7]] : [], dots: [] };
  const [wide, tall] = [right - left, height - margin - top];
  if (ruling === "blank" || wide <= 0 || tall <= 0) return out;
  const [columns, rows] = [Math.floor(wide / spacing + 1e-6), Math.floor(tall / spacing + 1e-6)];
  // Só quadrado inteiro: a sobra se divide entre os dois lados.
  const x0 = left + (wide - columns * spacing) / 2;
  const y0 = top + (tall - rows * spacing) / 2;
  const [x1, y1] = [x0 + columns * spacing, y0 + rows * spacing];
  for (let row = 0; row <= rows; row++) {
    const y = y0 + row * spacing;
    if (ruling === "lines") out.lines.push([left, y, right, y]);
    else if (ruling === "grid") out.lines.push([x0, y, x1, y]);
    else for (let column = 0; column <= columns; column++) out.dots.push([x0 + column * spacing, y]);
  }
  if (ruling === "grid") for (let column = 0; column <= columns; column++) out.lines.push([x0 + column * spacing, y0, x0 + column * spacing, y1]);
  return out;
}

const A4 = [210, 297] as const;

/** Quantas páginas cabem numa folha A4 e como ela fica melhor: em pé ou deitada. */
export function perA4({ width, height }: Pick<Sheet, "width" | "height">): { columns: number; rows: number; paper: readonly [number, number] } {
  const fit = (paper: readonly [number, number]) => ({ paper, columns: Math.floor(paper[0] / width + 0.01), rows: Math.floor(paper[1] / height + 0.01) });
  const [upright, lying] = [fit(A4), fit([A4[1], A4[0]])];
  return lying.columns * lying.rows > upright.columns * upright.rows ? lying : upright;
}

const n = (value: number) => (Math.round(value * 1000) / 1000).toString();

/** `together`: várias páginas em cada folha A4, com linha de corte. */
export function notebookPdf(sheet: Sheet, together: boolean): Blob {
  const { lines, dots } = ruled(sheet);
  const [r, g, b] = [1, 3, 5].map((at) => n(parseInt(sheet.color.slice(at, at + 2), 16) / 255));
  const grid = together ? perA4(sheet) : { columns: 1, rows: 1, paper: [sheet.width, sheet.height] as const };
  const each = Math.max(1, grid.columns * grid.rows);
  const [wide, tall] = grid.paper;
  // No PDF o y cresce para cima.
  const page = [
    `${r} ${g} ${b} RG ${n(sheet.weight)} w`,
    ...lines.map(([x1, y1, x2, y2]) => `${n(x1)} ${n(sheet.height - y1)} m ${n(x2)} ${n(sheet.height - y2)} l S`),
    // Traço de comprimento zero com ponta redonda é um ponto.
    ...(dots.length ? ["1 J", ...dots.map(([x, y]) => `${n(x)} ${n(sheet.height - y)} m ${n(x)} ${n(sheet.height - y)} l S`)] : []),
  ].join("\n");
  const [startX, startY] = [(wide - grid.columns * sheet.width) / 2, (tall - grid.rows * sheet.height) / 2];
  const placed = Array.from({ length: each }, (_, i) => `q 1 0 0 1 ${n(startX + (i % grid.columns) * sheet.width)} ${n(startY + (grid.rows - 1 - Math.floor(i / grid.columns)) * sheet.height)} cm\n${page}\nQ`);
  const cuts =
    each > 1
      ? [
          "0.75 G 0.1 w [2 2] 0 d",
          ...Array.from({ length: grid.columns + 1 }, (_, i) => startX + i * sheet.width).map((x) => `${n(x)} 0 m ${n(x)} ${n(tall)} l S`),
          ...Array.from({ length: grid.rows + 1 }, (_, i) => startY + i * sheet.height).map((y) => `0 ${n(y)} m ${n(wide)} ${n(y)} l S`),
        ]
      : [];
  const stream = [`${n(72 / 25.4)} 0 0 ${n(72 / 25.4)} 0 0 cm`, ...placed, ...cuts].join("\n");

  const count = Math.ceil(sheet.pages / each);
  const size = [wide, tall].map((mm) => ((mm * 72) / 25.4).toFixed(4)).join(" ");
  const objects = [
    // PrintScaling None: a janela de imprimir já abre em "tamanho real".
    "<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>",
    `<< /Type /Pages /Count ${count} /Kids [${Array.from({ length: count }, (_, i) => `${i + 4} 0 R`).join(" ")}] /MediaBox [0 0 ${size}] /Resources << >> >>`,
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    // Todas as páginas são iguais e apontam para o mesmo desenho: 200 folhas pesam quase o mesmo que uma.
    ...Array.from({ length: count }, () => "<< /Type /Page /Parent 2 0 R /Contents 3 0 R >>"),
  ];
  let text = "%PDF-1.6\n";
  const offsets = objects.map((body, index) => {
    const at = text.length;
    text += `${index + 1} 0 obj\n${body}\nendobj\n`;
    return at;
  });
  const start = text.length;
  text += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((at) => `${String(at).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
  return new Blob([text], { type: "application/pdf" });
}
