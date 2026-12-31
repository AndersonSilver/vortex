/** Grava um PDF de desenho, na medida exata e sem fonte embutida: cada página é uma lista de comandos em mm. */

export const n = (value: number) => (Math.round(value * 1000) / 1000).toString();

/** `drawings` são os desenhos diferentes; `pages` diz qual entra em cada página. Assim 200 folhas iguais pesam como uma. */
export function pdfOf([wide, tall]: readonly [number, number], drawings: string[], pages: number[]): Blob {
  const size = [wide, tall].map((mm) => ((mm * 72) / 25.4).toFixed(4)).join(" ");
  const first = 3 + drawings.length;
  const objects = [
    // PrintScaling None: a janela de imprimir já abre em "tamanho real".
    "<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>",
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${i + first} 0 R`).join(" ")}] /MediaBox [0 0 ${size}] /Resources << >> >>`,
    ...drawings.map((drawing) => {
      const stream = `${n(72 / 25.4)} 0 0 ${n(72 / 25.4)} 0 0 cm\n${drawing}`;
      return `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
    }),
    ...pages.map((drawing) => `<< /Type /Page /Parent 2 0 R /Contents ${drawing + 3} 0 R >>`),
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

/** Cor de preenchimento ou de traço, a partir do hexadecimal. */
export const inkOf = (hex: string) => [1, 3, 5].map((at) => n(parseInt(hex.slice(at, at + 2), 16) / 255)).join(" ");
