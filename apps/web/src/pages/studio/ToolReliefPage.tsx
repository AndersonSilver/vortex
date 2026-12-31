import { type CSSProperties, useCallback, useDeferredValue, useMemo, useState } from "react";
import { useToast } from "../../components/Toast";
import { useDelivery, useMaking } from "../../studio/account";
import { ImportImageDialog } from "../../studio/ImportImageDialog";
import { MaterialSelect, useMaterial } from "../../studio/MaterialSelect";
import { MmSlider } from "../../studio/parts";
import { BASE_SHAPES, layersOfSvg, level, pack, RELIEF_RANGE, RELIEF_STYLES, reliefItems, reliefNotes, reliefSize, type BaseShape, type Relief, type ReliefStyle } from "../../studio/workshop/relief";
import { Check, Choice, ColorField, duration, Figures, FileDrop, grams, Part, plain } from "./bench";
import { itemsGroup, Stage3D, useWeighed } from "./stage";
import { ToolFrame } from "./ToolFrame";
import { isPicture } from "./ToolSvgPage";

const FILES = ".svg,image/svg+xml,image/png,image/jpeg,image/webp";
/** O exemplo: uma montanha com sol, em quatro cores. */
const SAMPLE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 150"><circle cx="138" cy="48" r="26" fill="#F2B84B"/><path fill="#7548F5" d="M4 146 74 24l70 122z"/><path fill="#F4F1FB" d="M74 24 52.500 61.500 63 71l11-9 12 10 9.500-10.500z"/><path fill="#3B2A78" d="m84 146 52-78 60 78z"/></svg>`.replace(/\.500/g, ".5");

const DEFAULTS: Omit<Relief, "name" | "layers"> = { width: 90, style: "raised", base: "contour", baseHex: "#1B1726", margin: 3, thick: 2, ring: false };
/** Cada cor um degrau acima da outra: já abre com relevo. */
const reliefOf = (name: string, drawn: { hex: string; polys: Parameters<typeof pack>[0] }[], before: Relief | null): Relief => ({
  ...(before ?? DEFAULTS),
  name: name.slice(0, 60) || "Desenho",
  layers: drawn.slice(0, 16).map(({ hex, polys }, index) => ({ hex, shape: pack(polys), height: Math.min(3, Math.round((0.8 + index * 0.4) * 10) / 10) })),
});
const HEAVIEST = 4 * 1024 * 1024;

export default function ToolReliefPage() {
  const { showToast } = useToast();
  const [relief, setRelief] = useState<Relief | null>(null);
  const [picture, setPicture] = useState<File | null>(null);
  const [bed, setBed] = useState(180);
  const [material, setMaterial] = useMaterial();
  const deliver = useDelivery();
  const making = useMaking();
  const [saving, setSaving] = useState(false);
  const change = (next: Partial<Relief>) => setRelief((before) => before && { ...before, ...next });

  async function take(file: File) {
    if (isPicture(file)) return setPicture(file);
    if (!/\.svg$/i.test(file.name) && file.type !== "image/svg+xml") return showToast("Use um SVG ou uma imagem PNG, JPG ou WebP.", "error");
    if (file.size > HEAVIEST) return showToast("Este SVG passa de 4 MB. Simplifique o desenho e tente de novo.", "error");
    try {
      setRelief(reliefOf(file.name.replace(/\.svg$/i, ""), layersOfSvg(await file.text()), relief));
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Não consegui ler este SVG.", "error");
    }
  }

  // A régua anda solta e a peça alcança quando dá.
  const shown = useDeferredValue(relief);
  const items = useMemo(() => (shown ? reliefItems(shown) : null), [shown]);
  const notes = useMemo(() => (shown ? reliefNotes(shown, bed) : []), [shown, bed]);
  const [wide, tall] = useMemo(() => (shown ? reliefSize(shown) : [0, 0]), [shown]);
  const { weighed, stale } = useWeighed(items, bed, material);
  const make = useCallback(() => (items ? itemsGroup(items) : null), [items]);
  const layer = (index: number, next: Partial<Relief["layers"][number]>) => relief && change({ layers: relief.layers.map((item, i) => (i === index ? { ...item, ...next } : item)) });
  const high = relief ? (relief.style === "flush" ? relief.thick : Math.max(...relief.layers.map(({ height }) => height)) + (relief.style === "raised" ? relief.thick : 0)) : 0;

  return (
    <ToolFrame title="Logo vira peça" lead="Cada cor do desenho vira uma camada com a altura que você quiser. Serve para placa, chaveiro, ímã e letreiro pequeno.">
      {!relief ? (
        <>
          <FileDrop accept={FILES} art="logo-3d" title="Solte o logo aqui ou clique para escolher" paste onFile={(file) => void take(file)}>
            SVG sai mais limpo. PNG, JPG e WebP também servem, de preferência com cores chapadas.
          </FileDrop>
          <div className="wb-after">
            <button type="button" className="key-line" onClick={() => setRelief(reliefOf("Montanha", layersOfSvg(SAMPLE), null))}>
              Experimentar com um exemplo
            </button>
          </div>
        </>
      ) : (
        <div className="tool-two">
          <div className="tool-form">
            <Part title="O desenho">
              <label className="wb-swap">
                <span>{relief.name}</span>
                <em className="key-line">Trocar</em>
                <input
                  type="file"
                  accept={FILES}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void take(file);
                  }}
                />
              </label>
              <MmSlider label="Largura do desenho" value={relief.width} range={[RELIEF_RANGE.width[0], RELIEF_RANGE.width[1], 1]} onChange={(width) => change({ width })} />
              <Choice label="Como sai" value={relief.style} options={Object.entries(RELIEF_STYLES) as [ReliefStyle, string][]} onChange={(style) => change({ style })} />
            </Part>
            <Part title={relief.layers.length === 1 ? "A cor" : `As ${relief.layers.length} cores`}>
              <ul className="wb-layers">
                {relief.layers.map(({ hex, height }, index) => (
                  <li key={index}>
                    <input type="color" value={hex} aria-label={`Cor ${index + 1}`} onChange={(event) => layer(index, { hex: event.target.value.toUpperCase() })} />
                    {relief.style === "flush" ? (
                      <span>Cor {index + 1}</span>
                    ) : (
                      <>
                        <input type="range" min={RELIEF_RANGE.height[0]} max={8} step={0.2} value={Math.min(8, height)} style={{ "--at": `${((Math.min(8, height) - RELIEF_RANGE.height[0]) / (8 - RELIEF_RANGE.height[0])) * 100}%` } as CSSProperties} aria-label={`Altura da cor ${index + 1}, em milímetros`} onChange={(event) => layer(index, { height: Number(event.target.value) })} />
                        <b>{plain(height, 1)} mm</b>
                      </>
                    )}
                    {relief.layers.length > 1 && (
                      <button type="button" aria-label={`Tirar a cor ${index + 1}`} onClick={() => change({ layers: relief.layers.filter((_, i) => i !== index) })}>
                        ×
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              {relief.style !== "flush" && relief.layers.length > 1 && (
                <div className="wb-row">
                  <button type="button" className="st-mini" onClick={() => change({ layers: relief.layers.map((item) => ({ ...item, height: 1 })) })}>
                    Todas iguais
                  </button>
                  <button type="button" className="st-mini" onClick={() => change({ layers: relief.layers.map((item, index) => ({ ...item, height: Math.round((0.8 + index * 0.4) * 10) / 10 })) })}>
                    Em degraus
                  </button>
                </div>
              )}
            </Part>
            {relief.style !== "loose" && (
              <Part title="A base">
                <Choice label="Formato" value={relief.base} options={Object.entries(BASE_SHAPES) as [BaseShape, string][]} onChange={(base) => change({ base })} />
                <MmSlider label="Sobra em volta" value={relief.margin} range={[RELIEF_RANGE.margin[0], RELIEF_RANGE.margin[1], 0.5]} onChange={(margin) => change({ margin })} />
                <MmSlider label="Espessura" value={relief.thick} range={[RELIEF_RANGE.thick[0], RELIEF_RANGE.thick[1], 0.2]} onChange={(thick) => change({ thick })} />
                <ColorField label="Cor da base" value={relief.baseHex} onChange={(baseHex) => change({ baseHex })} />
                <Check checked={relief.ring} onChange={(ring) => change({ ring })}>
                  Argola em cima, para chaveiro
                </Check>
              </Part>
            )}
            <Part title="Impressão">
              <Choice
                label="Mesa"
                value={bed}
                options={[
                  [180, "A1 mini"],
                  [256, "A1, P1S e X1C"],
                ]}
                onChange={setBed}
              />
              <MaterialSelect value={material} onChange={setMaterial} />
            </Part>
            <button
              type="button"
              className="key"
              disabled={saving || relief.layers.length === 0}
              onClick={async () => {
                setSaving(true);
                await deliver({ slug: "ferramenta/logo-3d", recipe: { ...relief, bed }, material });
                setSaving(false);
              }}
            >
              {saving ? making : "Baixar .3mf"}
            </button>
          </div>
          <div className="wb-result">
            <Stage3D make={make} view={`logo|${relief.name}`} label={`Prévia 3D de ${relief.name}`} elevation={0.18} azimuth={0.35} />
            <Figures
              busy={stale}
              lines={[
                { label: "Tamanho", value: `${plain(wide, 1)} × ${plain(tall, 1)} × ${plain(high, 1)} mm` },
                { label: "Filamento", value: weighed ? grams(weighed.grams) : "–", note: weighed && weighed.wasted > 1 ? `${grams(weighed.wasted)} vão na troca de cor` : undefined },
                { label: "Tempo", value: weighed ? duration(weighed.hours) : "–" },
              ]}
            />
            {notes.map((note) => (
              <p key={note} className="st-warning">
                {note}
              </p>
            ))}
          </div>
        </div>
      )}
      {picture && (
        <ImportImageDialog
          file={picture}
          pieceColor="#7548F5"
          title="Separar as cores"
          action="Usar na peça"
          onCancel={() => setPicture(null)}
          onAdd={(image) => {
            setRelief(
              reliefOf(
                image.name,
                level(image.layers.map(({ hex, polys }) => ({ hex: (hex ?? "#7548F5").toUpperCase(), polys }))),
                relief,
              ),
            );
            setPicture(null);
          }}
        />
      )}
    </ToolFrame>
  );
}
