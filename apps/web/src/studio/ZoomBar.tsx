/** Afastar, aproximar e voltar ao enquadramento, embaixo da peça. A rodinha e a pinça passam pelo motor. */
import { useEffect, useState } from "react";
import { ZOOM_MAX, ZOOM_MIN, type PreviewEngine } from "../components/personalizer/engine";

const STEP = 1.35;

export function ZoomBar({ engine }: { engine: PreviewEngine | null }) {
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    if (!engine) return;
    engine.allowZoom();
    engine.onZoom = setZoom;
    return () => {
      engine.onZoom = null;
    };
  }, [engine]);
  return (
    <div className="st-zoom st-zoom-stage" role="group" aria-label="Zoom da peça">
      <button type="button" disabled={zoom <= ZOOM_MIN * 1.001} onClick={() => engine?.zoomBy(1 / STEP)} aria-label="Afastar" title="Afastar">
        −
      </button>
      <button type="button" className="st-zoom-home" onClick={() => engine?.zoomTo(1)} aria-label={`Zoom em ${Math.round(zoom * 100)}%. Voltar a 100%`} title="Ver a peça inteira">
        {Math.round(zoom * 100)}%
      </button>
      <button type="button" disabled={zoom >= ZOOM_MAX * 0.999} onClick={() => engine?.zoomBy(STEP)} aria-label="Aproximar" title="Aproximar">
        +
      </button>
    </div>
  );
}
