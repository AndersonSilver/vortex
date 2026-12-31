import { useEffect, useMemo, useRef, useState } from "react";
import { useToast } from "../components/Toast";
import { boundsOf, toSvgPath } from "./geometry";
import type { Field, Params } from "./models";
import { MmSlider } from "./parts";
import { cropOf, flipPhoto, importPhoto, packPhoto, photoOf, toneOf, turnPhoto } from "./photo";

/** Largura do quadro de enquadrar, em pontos. */
const WIDTH = 360;

/** Envia a foto e a enquadra: arrastar muda o lugar, a régua aproxima. O quadro mostra a peça acesa. */
export function PhotoField({ field, params, onChange }: { field: Extract<Field, { kind: "photo" }>; params: Params; onChange: (changes: Params) => void }) {
  const { showToast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const grab = useRef<{ x: number; y: number; photoX: number; photoY: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const outline = useMemo(() => field.frame(params), [field, params]);
  const bounds = boundsOf(outline)!;
  const [wide, tall] = [bounds.maxX - bounds.minX, bounds.maxY - bounds.minY];
  const aspect = wide / tall;
  const [width, height] = aspect >= 0.8 ? [WIDTH, Math.round(WIDTH / aspect)] : [Math.round(WIDTH * 1.25 * aspect), Math.round(WIDTH * 1.25)];

  useEffect(() => {
    const context = canvasRef.current?.getContext("2d");
    if (!context) return;
    const tone = toneOf(params, aspect);
    const image = context.createImageData(width, height);
    for (let j = 0; j < height; j++) {
      for (let i = 0; i < width; i++) {
        const light = tone((i + 0.5) / width, 1 - (j + 0.5) / height);
        image.data.set([40 + 215 * light, 24 + 212 * light, 14 + 186 * light, 255], (j * width + i) * 4);
      }
    }
    context.putImageData(image, 0, 0);
    // Fora do contorno da peça a foto some.
    context.globalCompositeOperation = "destination-in";
    context.setTransform(width / wide, 0, 0, -height / tall, (-bounds.minX * width) / wide, (bounds.maxY * height) / tall);
    context.fill(new Path2D(toSvgPath(outline)), "evenodd");
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.globalCompositeOperation = "source-over";
    // As medidas saem de `outline`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, outline, width, height]);

  const read = async (file: File) => {
    setBusy(true);
    try {
      onChange({ photo: packPhoto(await importPhoto(file)), photoX: 0.5, photoY: 0.5, photoZoom: 1 });
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Não consegui abrir essa foto.", "error");
    } finally {
      setBusy(false);
    }
  };

  const move = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const from = grab.current;
    if (!from) return;
    const photo = photoOf(params);
    const crop = cropOf(photo, params, aspect);
    const shown = event.currentTarget.getBoundingClientRect();
    // Guarda só até onde a foto alcança: passar do limite não pode criar um trecho morto na volta.
    const place = (start: number, by: number, size: number, own: number) => Math.min(1 - own / size / 2, Math.max(own / size / 2, start - (by * own) / size));
    onChange({
      photoX: place(from.photoX, (event.clientX - from.x) / shown.width, photo.width, crop.width),
      photoY: place(from.photoY, (event.clientY - from.y) / shown.height, photo.height, crop.height),
    });
  };

  const own = Boolean(params.photo);
  return (
    <div className="st-color">
      <span className="st-color-label">{field.label}</span>
      {field.hint && <p>{field.hint}</p>}
      <canvas
        ref={canvasRef}
        className="st-photo-crop"
        width={width}
        height={height}
        aria-label="Enquadramento da foto. Arraste para mudar de lugar."
        onPointerDown={(event) => {
          const photo = photoOf(params);
          const crop = cropOf(photo, params, aspect);
          event.currentTarget.setPointerCapture(event.pointerId);
          grab.current = { x: event.clientX, y: event.clientY, photoX: (crop.left + crop.width / 2) / photo.width, photoY: (crop.top + crop.height / 2) / photo.height };
        }}
        onPointerMove={move}
        onPointerUp={() => (grab.current = null)}
        onPointerCancel={() => (grab.current = null)}
      />
      <MmSlider label="Aproximar" value={Number(params.photoZoom)} range={[1, 4, 0.05]} unit="×" onChange={(photoZoom) => onChange({ photoZoom })} />
      <div className="st-photo-actions">
        <button type="button" className="st-mini" disabled={busy} onClick={() => fileRef.current?.click()}>
          {busy ? "Lendo…" : own ? "Trocar foto" : "Enviar foto"}
        </button>
        {own && (
          <>
            <button type="button" className="st-mini" onClick={() => onChange({ photo: packPhoto(turnPhoto(photoOf(params))), photoX: 0.5, photoY: 0.5 })}>
              Girar
            </button>
            <button type="button" className="st-mini" onClick={() => onChange({ photo: packPhoto(flipPhoto(photoOf(params))), photoX: 1 - Number(params.photoX) })}>
              Espelhar
            </button>
            <button type="button" className="st-mini" onClick={() => onChange({ photo: "", photoX: 0.5, photoY: 0.5, photoZoom: 1 })}>
              Tirar
            </button>
          </>
        )}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void read(file);
        }}
      />
    </div>
  );
}
