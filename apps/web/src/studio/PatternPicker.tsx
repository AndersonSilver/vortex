import { useMemo, useRef, useState } from "react";
import { useToast } from "../components/Toast";
import { svgToPolys } from "./design";
import { toSvgPath, type Poly } from "./geometry";
import { PATTERN_LABELS, patternSample, type PatternKind } from "./patterns";
import { analyze, prepareImage, vectorize } from "./trace";

/** Escolha da estampa, com amostra de cada uma nas cores da peça e envio de uma própria. */
export function PatternPicker({
  value,
  tile,
  color,
  background,
  onChange,
}: {
  value: string;
  /** O motivo próprio, em JSON de polígonos. Vazio quando não há. */
  tile: string;
  color: string;
  background: string;
  onChange: (pattern: PatternKind, tile?: string) => void;
}) {
  const { showToast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const samples = useMemo(
    () => (Object.keys(PATTERN_LABELS) as PatternKind[]).map((kind) => ({ kind, path: toSvgPath(patternSample(kind, tile)) })),
    [tile],
  );

  /** SVG entra como está; PNG e JPG viram silhueta de uma cor, sem o fundo. */
  async function upload(file: File | undefined) {
    if (!file) return;
    setReading(true);
    try {
      let polys: Poly[];
      if (/\.svg$/i.test(file.name)) polys = svgToPolys(await file.text());
      else polys = vectorize(analyze(await prepareImage(file), 1, true), [[0]], 1).silhouette;
      onChange("custom", JSON.stringify(polys));
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Não consegui ler esse arquivo.", "error");
    } finally {
      setReading(false);
    }
  }

  return (
    <div>
      <div className="st-patterns">
        {samples.map(({ kind, path }) => (
          <button
            key={kind}
            type="button"
            className={value === kind ? "active" : ""}
            aria-pressed={value === kind}
            onClick={() => (kind === "custom" && !tile ? fileRef.current?.click() : onChange(kind))}
          >
            <svg viewBox="-17 -12 34 24" style={{ background }} aria-hidden="true">
              {kind === "custom" && !tile ? (
                <text x="0" y="4" textAnchor="middle" fontSize="13" fill={color}>
                  +
                </text>
              ) : (
                <path d={path} fill={color} fillRule="evenodd" transform="scale(1,-1)" />
              )}
            </svg>
            <span>{PATTERN_LABELS[kind]}</span>
          </button>
        ))}
      </div>
      {tile && (
        <button type="button" className="st-link" onClick={() => fileRef.current?.click()}>
          {reading ? "Lendo..." : "Trocar o desenho da minha estampa"}
        </button>
      )}
      <input
        ref={fileRef}
        type="file"
        accept=".svg,.png,.jpg,.jpeg,.webp"
        className="hidden"
        onChange={(event) => {
          void upload(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
    </div>
  );
}
