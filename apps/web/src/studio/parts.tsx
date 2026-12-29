import { useEffect, useMemo, useState } from "react";
import { ensureFont, fontReady, type Design } from "./design";
import { boundsOf, toSvgPath } from "./geometry";
import type { Params, StudioModel } from "./models";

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

/**
 * Miniatura da peça vista de cima, feita das mesmas fatias que viram o arquivo: o que aparece
 * aqui é o que sai da impressora, nas cores escolhidas.
 */
export function ModelThumb({ model, design, params }: { model: StudioModel; design: Design; params: Params }) {
  const fontTick = useDesignFonts(design);
  const drawing = useMemo(() => {
    const main = model.build(design, params)?.objects[0];
    const bounds = main ? boundsOf(main.slabs.flatMap((slab) => slab.region)) : null;
    if (!main || !bounds) return null;
    return {
      bounds,
      slabs: [...main.slabs].sort((a, b) => a.z1 - b.z1).map((slab) => ({ path: toSvgPath(slab.region), color: slab.color })),
    };
    // fontTick: os contornos de texto só existem depois que a fonte chega.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, design, params, fontTick]);

  if (!drawing) return <svg className="st-thumb" aria-hidden="true" />;
  const { bounds } = drawing;
  const pad = Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) * 0.04;
  const colors = { a: String(params.colorA), b: String(params.colorB) };
  return (
    <svg
      className="st-thumb"
      viewBox={`${bounds.minX - pad} ${-bounds.maxY - pad} ${bounds.maxX - bounds.minX + pad * 2} ${bounds.maxY - bounds.minY + pad * 2}`}
      aria-hidden="true"
    >
      <g transform="scale(1,-1)" fillRule="evenodd">
        {drawing.slabs.map((slab, index) => (
          <path key={index} d={slab.path} fill={colors[slab.color]} stroke="rgba(0,0,0,.3)" strokeWidth={0.6} vectorEffect="non-scaling-stroke" />
        ))}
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
