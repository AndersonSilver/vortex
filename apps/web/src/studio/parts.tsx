import { useEffect, useMemo, useState } from "react";
import { ensureFont, fontReady, formatOutline, objectOutline, type Design } from "./design";
import { boundsOf, offset, subtract, toSvgPath, union } from "./geometry";

/**
 * Garante que as fontes dos textos do desenho estejam na memória. Devolve um contador que muda
 * quando alguma termina de chegar, para quem depende dos contornos refazer a conta.
 */
export function useDesignFonts(design: Design | null): number {
  const [tick, setTick] = useState(0);
  const urls = useMemo(
    () => [...new Set((design?.objects ?? []).flatMap((object) => (object.kind === "text" ? [object.fontUrl] : [])))],
    [design],
  );
  useEffect(() => {
    let cancelled = false;
    const missing = urls.filter((url) => !fontReady(url));
    if (missing.length === 0) return;
    Promise.allSettled(missing.map(ensureFont)).then(() => {
      if (!cancelled) setTick((value) => value + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [urls]);
  return tick;
}

/** Miniatura do desenho: a moldura, a borda e os objetos, nas cores da peça. */
export function DesignThumb({
  design,
  frameWidth,
  frameColor,
  stringColor,
}: {
  design: Design;
  frameWidth: number;
  frameColor: string;
  stringColor: string;
}) {
  const fontTick = useDesignFonts(design);
  const paths = useMemo(() => {
    const outline = formatOutline(design);
    const bounds = boundsOf(outline);
    if (!bounds) return null;
    const drawn = union(design.objects.flatMap(objectOutline));
    return {
      bounds,
      frame: toSvgPath(subtract(outline, offset(outline, -frameWidth))),
      border: design.border.enabled ? toSvgPath(offset(drawn, design.border.width)) : "",
      drawn: toSvgPath(drawn),
    };
    // fontTick: os contornos de texto só existem depois que a fonte chega.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [design, frameWidth, fontTick]);

  if (!paths) return null;
  const { bounds } = paths;
  const pad = 4;
  return (
    <svg
      className="st-thumb"
      viewBox={`${bounds.minX - pad} ${-bounds.maxY - pad} ${bounds.maxX - bounds.minX + pad * 2} ${bounds.maxY - bounds.minY + pad * 2}`}
      aria-hidden="true"
    >
      <g transform="scale(1,-1)" fillRule="evenodd">
        <path d={paths.frame} fill={frameColor} />
        <path d={paths.border} fill={frameColor} />
        <path d={paths.drawn} fill={stringColor} stroke="rgba(0,0,0,.35)" strokeWidth={0.25} />
      </g>
    </svg>
  );
}

/** Ajuste em milímetros: campo numérico e régua, sempre dentro dos limites. */
export function MmSlider({
  label,
  hint,
  value,
  range: [min, max, step],
  onChange,
}: {
  label: string;
  hint?: string;
  value: number;
  range: readonly [number, number, number];
  onChange: (value: number) => void;
}) {
  const clamp = (raw: number) => Math.min(max, Math.max(min, Number.isFinite(raw) ? raw : min));
  return (
    <div className="st-slider">
      <label>
        <span>{label}</span>
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => onChange(clamp(parseFloat(event.target.value)))}
          aria-label={`${label}, em milímetros`}
        />
      </label>
      {hint && <p>{hint}</p>}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(clamp(parseFloat(event.target.value)))}
        aria-label={label}
      />
      <div className="st-slider-scale">
        <span>{min} mm</span>
        <span>{max} mm</span>
      </div>
    </div>
  );
}
