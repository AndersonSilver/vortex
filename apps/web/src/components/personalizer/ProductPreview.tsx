import { useEffect, useRef, useState } from "react";
import type { PreviewEngine } from "./engine";
import { Preview25D } from "./Preview25D";
import type { PreviewState } from "./types";

interface ProductPreviewProps {
  state: PreviewState;
  /** Descrição para leitor de tela, já que a peça é um desenho. */
  label: string;
  sizeLabel?: string | null;
  /** Mostra que o texto na tela é só um exemplo, não o que o cliente digitou. */
  isExample?: boolean;
  /** Caracteres digitados que a fonte escolhida não tem. */
  onMissingChars?: (chars: string[]) => void;
}

/**
 * Palco da prévia. Mostra a versão em CSS na hora e troca pela 3D quando o three.js termina de
 * baixar. Se o aparelho não tiver WebGL ou algo falhar no caminho, a versão em CSS fica.
 */
export function ProductPreview({ state, label, sizeLabel, isExample, onMissingChars }: ProductPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<PreviewEngine | null>(null);
  const [mode, setMode] = useState<"loading" | "3d" | "flat">("loading");
  const [drawn, setDrawn] = useState(false);
  const onMissingRef = useRef(onMissingChars);
  onMissingRef.current = onMissingChars;

  useEffect(() => {
    let cancelled = false;
    let engine: PreviewEngine | null = null;
    import("./engine")
      .then(({ PreviewEngine }) => {
        if (cancelled || !containerRef.current || !canvasRef.current) return;
        engine = new PreviewEngine(containerRef.current, canvasRef.current);
        engineRef.current = engine;
        setMode("3d");
      })
      .catch(() => {
        if (!cancelled) setMode("flat");
      });
    return () => {
      cancelled = true;
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  const linesKey = state.lines.join("\n");
  useEffect(() => {
    if (mode !== "3d") return;
    // Espera o cliente parar de digitar um instante antes de refazer a geometria.
    const handle = window.setTimeout(
      () => {
        engineRef.current
          ?.update(state)
          .then((result) => {
            setDrawn(true);
            onMissingRef.current?.(result.missing);
          })
          .catch(() => setMode("flat"));
      },
      drawn ? 120 : 0,
    );
    return () => window.clearTimeout(handle);
    // `state` muda de identidade a cada render; o que importa são os campos abaixo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, state.template, linesKey, state.fontUrl, state.colorHex, state.finish]);

  const showing3d = mode === "3d" && drawn;

  return (
    <div className="pz-stage" ref={containerRef}>
      {!showing3d && <Preview25D state={state} />}
      <canvas
        ref={canvasRef}
        className={`pz-canvas${showing3d ? " ready" : ""}`}
        role="img"
        aria-label={label}
      />
      {isExample && <span className="pz-stage-chip pz-stage-example">Exemplo</span>}
      {sizeLabel && <span className="pz-stage-chip pz-stage-size">📏 {sizeLabel}</span>}
      {showing3d && <span className="pz-stage-chip pz-stage-hint">Arraste para girar</span>}
    </div>
  );
}
