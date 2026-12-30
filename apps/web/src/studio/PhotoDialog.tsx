import { useEffect, useRef, useState } from "react";
import type { Group } from "three";
import { useToast } from "../components/Toast";
import { downloadBlob, fileNameFor } from "../lib/three-mf";
import { FRAMES, PhotoStudio, SCENES, type FrameKey, type SceneKey, type Shot } from "./scene";

/** Quadros somados em cada foto. Mais que isto não muda o que se vê. */
const SAMPLES = 144;
const SHOT_KEY = "vortex-studio:foto";

function loadPick(): Pick<Shot, "scene" | "frame"> {
  try {
    const saved = JSON.parse(localStorage.getItem(SHOT_KEY) ?? "{}") as Partial<Shot>;
    return { scene: saved.scene && saved.scene in SCENES ? saved.scene : "wood", frame: saved.frame && saved.frame in FRAMES ? saved.frame : "square" };
  } catch {
    return { scene: "wood", frame: "square" };
  }
}

/** Foto da peça num cenário, para mostrar a quem compra. `piece` monta a peça de novo a cada foto. */
export function PhotoDialog({ title, piece, view, onClose }: { title: string; piece: () => Group; view: { turn: number; height: number }; onClose: () => void }) {
  const { showToast } = useToast();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const studioRef = useRef<PhotoStudio | null>(null);
  const [shot, setShot] = useState<Shot>(() => ({ ...loadPick(), turn: Math.round(view.turn), height: Math.round(Math.min(60, Math.max(4, view.height))), zoom: 1 }));
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState(false);
  const change = (next: Partial<Shot>) => setShot((current) => ({ ...current, ...next }));

  useEffect(() => {
    if (!canvasRef.current) return;
    try {
      studioRef.current = new PhotoStudio(canvasRef.current);
    } catch {
      setFailed(true);
    }
    closeRef.current?.focus();
    return () => {
      studioRef.current?.dispose();
      studioRef.current = null;
    };
  }, []);

  useEffect(() => {
    localStorage.setItem(SHOT_KEY, JSON.stringify({ scene: shot.scene, frame: shot.frame }));
    setProgress(0);
    const timer = window.setTimeout(() => {
      studioRef.current?.shoot(piece, shot, SAMPLES, setProgress).catch(() => setFailed(true));
    }, 140);
    return () => {
      window.clearTimeout(timer);
      studioRef.current?.stop();
    };
  }, [shot, piece]);

  async function save() {
    try {
      const blob = await studioRef.current!.toBlob();
      const name = fileNameFor(title).replace(/3mf$/, "jpg");
      const file = new File([blob], name, { type: "image/jpeg" });
      if (window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title });
        return;
      }
      downloadBlob(blob, name);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      showToast("Não consegui gerar a imagem.", "error");
    }
  }

  const slider = (label: string, key: "turn" | "height" | "zoom", min: number, max: number, step: number, unit: string) => (
    <label className="st-photo-slider">
      <span>
        {label}
        <output>
          {key === "zoom" ? Math.round(shot[key] * 100) : shot[key]}
          {unit}
        </output>
      </span>
      <input type="range" min={min} max={max} step={step} value={shot[key]} onChange={(event) => change({ [key]: Number(event.target.value) })} />
    </label>
  );
  const { width, height } = FRAMES[shot.frame];

  return (
    <div
      className="st-dialog-overlay"
      onPointerDown={(event) => event.target === event.currentTarget && onClose()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape") onClose();
      }}
    >
      <div className="st-photo" role="dialog" aria-modal="true" aria-label="Foto da peça">
        <div className="st-photo-view">
          <canvas ref={canvasRef} style={{ aspectRatio: `${width} / ${height}` }} role="img" aria-label={`Foto de ${title}`} />
          {progress < 1 && !failed && <i className="st-photo-bar" style={{ transform: `scaleX(${Math.max(0.02, progress)})` }} />}
          {failed && <p className="st-warning">Este navegador não conseguiu montar a cena.</p>}
        </div>
        <div className="st-photo-side">
          <header>
            <h2>Foto da peça</h2>
            <button ref={closeRef} type="button" aria-label="Fechar" onClick={onClose}>
              ×
            </button>
          </header>
          <span className="st-color-label">Cenário</span>
          <div className="st-photo-picks">
            {(Object.keys(SCENES) as SceneKey[]).map((key) => (
              <button key={key} type="button" className={key === shot.scene ? "active" : ""} aria-pressed={key === shot.scene} onClick={() => change({ scene: key })}>
                {SCENES[key]}
              </button>
            ))}
          </div>
          <span className="st-color-label">Formato</span>
          <div className="st-photo-picks three">
            {(Object.keys(FRAMES) as FrameKey[]).map((key) => (
              <button key={key} type="button" className={key === shot.frame ? "active" : ""} aria-pressed={key === shot.frame} onClick={() => change({ frame: key })}>
                {FRAMES[key].label}
                <small>{FRAMES[key].hint}</small>
              </button>
            ))}
          </div>
          {slider("Girar", "turn", -180, 180, 1, "°")}
          {slider("Altura da câmera", "height", 2, 80, 1, "°")}
          {slider("Aproximar", "zoom", 0.6, 1.8, 0.05, "%")}
          <button type="button" className="st-download" disabled={progress < 1 || failed} onClick={() => void save()}>
            {progress < 1 && !failed ? `Revelando… ${Math.round(progress * 100)}%` : "⬇ Baixar foto"}
          </button>
        </div>
      </div>
    </div>
  );
}
