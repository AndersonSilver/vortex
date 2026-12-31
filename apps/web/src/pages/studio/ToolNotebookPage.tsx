import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { downloadBlob } from "../../lib/three-mf";
import { MmSlider } from "../../studio/parts";
import { notebookPdf, PAPERS, perA4, ruled, RULINGS, type Ruling, type Sheet } from "../../studio/notebook";
import { ToolFrame } from "./ToolFrame";

type Paper = keyof typeof PAPERS | "custom";

/** Medidas com que cada tipo costuma vir da papelaria. */
const USUAL: Record<Ruling, Pick<Sheet, "spacing" | "weight">> = {
  grid: { spacing: 5, weight: 0.15 },
  dots: { spacing: 5, weight: 0.5 },
  lines: { spacing: 8, weight: 0.2 },
  blank: { spacing: 5, weight: 0.15 },
};

const comma = (value: number) => value.toString().replace(".", ",");

export default function ToolNotebookPage() {
  const [query, setQuery] = useSearchParams();
  const asked = query.get("folha") as Ruling;
  const first: Ruling = asked in USUAL ? asked : "grid";
  const [paper, setPaper] = useState<Paper>("a5");
  const [together, setTogether] = useState(false);
  const [sheet, setSheet] = useState<Sheet>({ ruling: first, width: 148, height: 210, margin: 8, binding: 0, color: "#9A9AB8", heading: false, pages: 20, ...USUAL[first] });
  const change = (next: Partial<Sheet>) => setSheet((current) => ({ ...current, ...next }));
  // O índice ao lado e os botões da página trocam a pauta pelo endereço.
  useEffect(() => {
    if (asked in USUAL) setSheet((current) => (current.ruling === asked ? current : { ...current, ruling: asked, ...USUAL[asked] }));
  }, [asked]);
  const { lines, dots } = useMemo(() => ruled(sheet), [sheet]);
  const fit = perA4(sheet);
  const each = fit.columns * fit.rows;
  const packed = together && each > 1;
  const sheets = packed ? Math.ceil(sheet.pages / each) : sheet.pages;

  const number = (label: string, key: "width" | "height" | "pages", min: number, max: number) => (
    <label>
      {label}
      <input
        type="number"
        min={min}
        max={max}
        value={sheet[key] || ""}
        onChange={(event) => change({ [key]: Math.min(max, Math.max(0, Math.round(Number(event.target.value)))) })}
        onBlur={() => change({ [key]: Math.max(min, sheet[key]) })}
      />
    </label>
  );

  return (
    <ToolFrame title="Folhas de caderno" lead="Miolo para caderno, planner e fichário. O PDF sai em escala exata: na hora de imprimir, escolha “tamanho real”.">
      <div className="tool-two">
        <div className="tool-form">
          <div className="st-segment">
            {(Object.keys(RULINGS) as Ruling[]).map((key) => (
              <button key={key} type="button" className={sheet.ruling === key ? "active" : ""} aria-pressed={sheet.ruling === key} onClick={() => setQuery({ folha: key }, { replace: true })}>
                {RULINGS[key]}
              </button>
            ))}
          </div>
          <label>
            Tamanho da página
            <select
              value={paper}
              onChange={(event) => {
                const next = event.target.value as Paper;
                setPaper(next);
                if (next !== "custom") change({ width: PAPERS[next][1], height: PAPERS[next][2] });
              }}
            >
              {(Object.keys(PAPERS) as (keyof typeof PAPERS)[]).map((key) => (
                <option key={key} value={key}>
                  {PAPERS[key][0]} ({PAPERS[key][1]} × {PAPERS[key][2]} mm)
                </option>
              ))}
              <option value="custom">Outra medida</option>
            </select>
          </label>
          {paper === "custom" && (
            <div className="tool-pair">
              {number("Largura, em mm", "width", 40, 420)}
              {number("Altura, em mm", "height", 40, 594)}
            </div>
          )}
          {sheet.ruling !== "blank" && (
            <>
              <MmSlider label={sheet.ruling === "lines" ? "Distância entre linhas" : "Tamanho do quadrado"} value={sheet.spacing} range={[2, 15, 0.5]} onChange={(spacing) => change({ spacing })} />
              <MmSlider label={sheet.ruling === "dots" ? "Tamanho do ponto" : "Espessura da linha"} value={sheet.weight} range={sheet.ruling === "dots" ? [0.2, 1.2, 0.1] : [0.05, 0.6, 0.05]} onChange={(weight) => change({ weight })} />
            </>
          )}
          <MmSlider label="Margem" value={sheet.margin} range={[0, 30, 1]} onChange={(margin) => change({ margin })} />
          <MmSlider label="Espaço para furar ou encadernar" value={sheet.binding} range={[0, 25, 1]} onChange={(binding) => change({ binding })} />
          <div className="tool-pair">
            {number("Páginas", "pages", 1, 400)}
            <label>
              Cor
              <input type="color" value={sheet.color} onChange={(event) => change({ color: event.target.value })} />
            </label>
          </div>
          <label className="tool-check">
            <input type="checkbox" checked={sheet.heading} onChange={(event) => change({ heading: event.target.checked })} />
            Linha para título no alto
          </label>
          {each > 1 && (
            <label className="tool-check">
              <input type="checkbox" checked={together} onChange={(event) => setTogether(event.target.checked)} />
              {each} por folha A4, com linha de corte
            </label>
          )}
          <button
            type="button"
            className="key"
            disabled={sheet.width < 40 || sheet.height < 40 || sheet.pages < 1}
            onClick={() => downloadBlob(notebookPdf(sheet, packed), `caderno-${sheet.ruling === "grid" ? "quadriculado" : sheet.ruling === "dots" ? "pontilhado" : sheet.ruling === "lines" ? "pautado" : "liso"}-${sheet.width}x${sheet.height}.pdf`)}
          >
            Baixar PDF
          </button>
          <p className="st-muted">
            {sheets === 1 ? "1 folha" : `${sheets} folhas`} para imprimir{packed ? " em A4" : ""}. Muita impressora não chega à borda: deixe ao menos 5 mm de margem.
          </p>
        </div>
        <div className="tool-stage">
          <svg viewBox={`0 0 ${sheet.width} ${sheet.height}`} style={{ aspectRatio: `${sheet.width} / ${sheet.height}`, height: "58dvh" }} role="img" aria-label="Prévia da página">
            <rect width={sheet.width} height={sheet.height} fill="#fff" />
            <g stroke={sheet.color} strokeWidth={sheet.weight}>
              <path d={lines.map(([x1, y1, x2, y2]) => `M${x1} ${y1}L${x2} ${y2}`).join("")} fill="none" />
              {dots.length > 0 && <path d={dots.map(([x, y]) => `M${x} ${y}h0`).join("")} strokeLinecap="round" />}
            </g>
          </svg>
          <p>
            {comma(sheet.width)} × {comma(sheet.height)} mm
          </p>
        </div>
      </div>
    </ToolFrame>
  );
}
