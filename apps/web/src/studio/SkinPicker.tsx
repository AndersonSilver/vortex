import { useEffect, useState } from "react";
import { SEAMS, skinSample, type Relief } from "./skins";

const [WIDTH, HEIGHT] = [136, 96];

function sample(relief: Relief, color: string, scale: number): string {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [WIDTH, HEIGHT];
  canvas.getContext("2d")!.putImageData(new ImageData(skinSample(relief, color, WIDTH, HEIGHT, scale), WIDTH, HEIGHT), 0, 0);
  return canvas.toDataURL();
}

/** As amostras prontas de cada textura, por cor e escala. */
const samples = new WeakMap<Relief, Map<string, string>>();
const MOST = 12;
/** As que faltam, uma por vez: juntas elas travariam a abertura da bancada por mais de um segundo. */
const queue: (() => void)[] = [];
let busy = false;
function work() {
  const next = queue.shift();
  busy = Boolean(next);
  if (!next) return;
  next();
  setTimeout(work, 12);
}

/** A amostra de uma textura. Enquanto a da cor nova não sai, fica a da cor anterior. */
function Swatch({ relief, color, scale }: { relief: Relief; color: string; scale: number }) {
  const key = `${color}|${scale}`;
  const ready = samples.get(relief)?.get(key);
  const [drawn, setDrawn] = useState(ready);
  useEffect(() => {
    if (ready) return setDrawn(ready);
    const job = () => {
      const own = samples.get(relief) ?? new Map<string, string>();
      const image = own.get(key) ?? sample(relief, color, scale);
      samples.set(relief, own.set(key, image));
      if (own.size > MOST) own.delete(own.keys().next().value!);
      setDrawn(image);
    };
    queue.push(job);
    if (!busy) {
      busy = true;
      setTimeout(work, 60);
    }
    return () => {
      const at = queue.indexOf(job);
      if (at >= 0) queue.splice(at, 1);
    };
  }, [relief, color, scale, key, ready]);
  const image = ready ?? drawn;
  return image ? <img src={image} alt="" /> : <i className="st-skin-wait" style={{ background: color }} />;
}

/** Escolha da textura, com uma amostra de cada uma em relevo, na cor da peça. */
export function SkinPicker({
  label,
  hint,
  options,
  value,
  color,
  scale,
  onChange,
}: {
  label: string;
  hint?: string;
  options: { key: string; label: string; relief: Relief }[];
  value: string;
  color: string;
  /** Pixels por milímetro da amostra. */
  scale: number;
  onChange: (key: string) => void;
}) {
  return (
    <div className="st-color">
      <span className="st-color-label">{label}</span>
      {hint && <p>{hint}</p>}
      <div className="st-patterns st-skins">
        {options.map((option) => (
          <button key={option.key} type="button" className={value === option.key ? "active" : ""} aria-pressed={value === option.key} onClick={() => onChange(option.key)}>
            <Swatch relief={option.relief} color={color} scale={scale} />
            <span>{option.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Escolha do encontro das duas partes: o contorno de cada um, nas cores de cima e de baixo. */
export function SeamPicker({ label, hint, value, above, below, onChange }: { label: string; hint?: string; value: string; above: string; below: string; onChange: (key: string) => void }) {
  return (
    <div className="st-color">
      <span className="st-color-label">{label}</span>
      {hint && <p>{hint}</p>}
      <div className="st-patterns st-skins">
        {Object.entries(SEAMS).map(([key, seam]) => {
          const line = Array.from({ length: 61 }, (_, i) => `${i - 30},${-seam.at(Math.PI - ((i - 30) / 30) * 2.1).toFixed(2)}`);
          return (
            <button key={key} type="button" className={value === key ? "active" : ""} aria-pressed={value === key} onClick={() => onChange(key)}>
              <svg viewBox="-30 -88 60 42" preserveAspectRatio="none" style={{ background: above }} aria-hidden="true">
                <polygon points={`-30,-40 ${line.join(" ")} 30,-40`} fill={below} />
              </svg>
              <span>{seam.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
