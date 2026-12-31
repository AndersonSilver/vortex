import { useCallback, useEffect, useMemo, useState } from "react";
import { useToast } from "../../components/Toast";
import { downloadBlob } from "../../lib/three-mf";
import { useDelivery, useMaking } from "../../studio/account";
import { ensureFont, newId } from "../../studio/design";
import { MaterialSelect, useMaterial } from "../../studio/MaterialSelect";
import { has, record, TOOL_FONT } from "../../studio/workshop/kit";
import { blankLabel, LABEL_SIZES, labelArt, labelItems, labelsPdf, labelsPerPage, labelSvg, MATERIAL_HEAT, readLabel, restLink, type Label, type LabelSize } from "../../studio/workshop/label";
import { Check, Choice, ColorField, NumField, Part, useKept } from "./bench";
import { itemsGroup, Stage3D } from "./stage";
import { ToolFrame } from "./ToolFrame";

interface Shelf {
  labels: Label[];
  size: LabelSize;
  code: boolean;
}
const MOST = 60;
function readShelf(raw: unknown): Shelf {
  const from = record(raw);
  const labels = (Array.isArray(from.labels) ? from.labels.slice(0, MOST) : []).map(readLabel);
  return { labels: labels.length ? labels : [blankLabel(newId())], size: has(LABEL_SIZES, from.size) ? (from.size as LabelSize) : "card", code: from.code !== false };
}
/** O código impresso precisa abrir em qualquer celular: endereço da própria máquina não serve. */
const ORIGIN = /^(localhost|127\.|192\.168\.|10\.)/.test(window.location.hostname) ? "https://vortex3d.com.br" : window.location.origin;

export default function ToolLabelPage() {
  const { showToast } = useToast();
  const [shelf, setShelf] = useKept("vortex-oficina:etiquetas", readShelf);
  const { labels, size, code } = shelf;
  const [open, setOpen] = useState(labels[0].id);
  const label = labels.find(({ id }) => id === open) ?? labels[0];
  const [view, setView] = useState<"paper" | "solid">("paper");
  const [material, setMaterial] = useMaterial();
  const deliver = useDelivery();
  const making = useMaking();
  const [saving, setSaving] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    ensureFont(TOOL_FONT.url)
      .then(() => setReady(true))
      .catch(() => showToast("Não consegui baixar a letra da etiqueta. Recarregue a página.", "error"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const change = (next: Partial<Label>) => setShelf((before) => ({ ...before, labels: before.labels.map((item) => (item.id === label.id ? { ...item, ...next } : item)) }));
  const sides = useMemo(() => [LABEL_SIZES[size][1], LABEL_SIZES[size][2]] as const, [size]);
  const linkOf = useCallback((item: Label) => (code ? restLink(ORIGIN, item) : null), [code]);
  const art = useMemo(() => (ready ? labelArt(label, sides, linkOf(label)) : null), [ready, label, sides, linkOf]);
  const recipe = useMemo(() => ({ label, size, link: linkOf(label), plate: label.hex }), [label, size, linkOf]);
  const items = useMemo(() => (ready && view === "solid" ? labelItems(recipe) : null), [ready, view, recipe]);
  const make = useCallback(() => (items ? itemsGroup(items) : null), [items]);
  const { columns, rows } = labelsPerPage(sides);

  function add(from?: Label) {
    if (labels.length >= MOST) return showToast(`Cabem até ${MOST} etiquetas na lista. Tire uma para pôr outra.`, "info");
    const next = from ? { ...from, id: newId() } : blankLabel(newId());
    setShelf((before) => ({ ...before, labels: [...before.labels, next] }));
    setOpen(next.id);
  }
  function remove() {
    const at = labels.indexOf(label);
    const left = labels.filter((item) => item !== label);
    const kept = left.length ? left : [blankLabel(newId())];
    setShelf((before) => ({ ...before, labels: kept }));
    setOpen(kept[Math.min(at, kept.length - 1)].id);
  }
  const text = (name: string, key: "material" | "color" | "brand" | "nozzle" | "bed", most: number, placeholder = "") => (
    <label className="wb-text">
      <span>{name}</span>
      <input value={label[key]} maxLength={most} placeholder={placeholder} onChange={(event) => change({ [key]: event.target.value })} />
    </label>
  );

  return (
    <ToolFrame title="Etiqueta de rolo" lead="Para achar o rolo certo sem abrir a caixa. O QR code abre o “Quanto resta” já com aquele filamento.">
      <div className="tool-two">
        <div className="tool-form">
          <Part title={labels.length === 1 ? "Seu rolo" : `Seus ${labels.length} rolos`}>
            <ul className="wb-list wb-rolls">
              {labels.map((item) => (
                <li key={item.id}>
                  <button type="button" aria-pressed={item.id === label.id} onClick={() => setOpen(item.id)}>
                    <span>
                      <i style={{ background: item.hex }} />
                      {item.material} {item.color}
                    </span>
                    <small>{item.brand}</small>
                  </button>
                </li>
              ))}
            </ul>
            <div className="wb-row">
              <button type="button" className="st-mini" onClick={() => add()}>
                Novo rolo
              </button>
              <button type="button" className="st-mini" onClick={() => add(label)}>
                Copiar este
              </button>
              <button type="button" className="st-mini" onClick={remove}>
                Tirar
              </button>
            </div>
          </Part>
          <Part title="O que vai escrito">
            <Choice
              label="Material"
              value={label.material}
              options={Object.keys(MATERIAL_HEAT).map((key) => [key, key] as const)}
              onChange={(next) => change({ material: next, nozzle: MATERIAL_HEAT[next][0], bed: MATERIAL_HEAT[next][1] })}
            />
            <div className="tool-pair">
              {text("Outro material", "material", 16)}
              {text("Marca", "brand", 24, "Opcional")}
            </div>
            <div className="tool-pair">
              {text("Cor", "color", 24)}
              <ColorField label="Tom" value={label.hex} onChange={(hex) => change({ hex })} />
            </div>
            <div className="tool-pair">
              {text("Bico, °C", "nozzle", 9)}
              {text("Mesa, °C", "bed", 9)}
              <NumField label="Carretel vazio" unit="g" max={2000} digits={0} placeholder="?" value={label.spool || null} onChange={(spool) => change({ spool: spool ?? 0 })} />
            </div>
            <p className="st-muted">As temperaturas são as do perfil genérico do Bambu Studio. A que está na caixa do rolo vale mais: troque aqui.</p>
          </Part>
          <Part title="A etiqueta">
            <Choice label="Tamanho" value={size} options={(Object.keys(LABEL_SIZES) as LabelSize[]).map((key) => [key, LABEL_SIZES[key][0]] as const)} onChange={(next) => setShelf((before) => ({ ...before, size: next }))} />
            <Check checked={code} onChange={(next) => setShelf((before) => ({ ...before, code: next }))}>
              QR code que abre o “Quanto resta” deste rolo
            </Check>
          </Part>
          <button type="button" className="key" disabled={!ready} onClick={() => downloadBlob(labelsPdf(labels.map((item) => ({ art: labelArt(item, sides, linkOf(item)), hex: item.hex })), sides), "etiquetas-de-rolo.pdf")}>
            {labels.length === 1 ? "Baixar PDF" : `Baixar PDF com as ${labels.length}`}
          </button>
          <p className="st-muted">
            Cabem {columns * rows} por folha A4, com linha de corte. Imprima em tamanho real.
          </p>
          <MaterialSelect value={material} onChange={setMaterial} />
          <button
            type="button"
            className="key-line"
            disabled={!ready || saving}
            onClick={async () => {
              setSaving(true);
              await deliver({ slug: "ferramenta/etiqueta", recipe, material });
              setSaving(false);
            }}
          >
            {saving ? making : "Baixar esta em 3D (.3mf)"}
          </button>
        </div>
        <div className="wb-result">
          <div className="wb-board">
            <div className="wb-stage-top">
              <Choice
                value={view}
                options={[
                  ["paper", "Papel"],
                  ["solid", "Em 3D"],
                ]}
                onChange={setView}
              />
              <span>
                {sides[0]} × {sides[1]} mm
              </span>
            </div>
            {view === "paper" ? (
              <div className="wb-paper">
                {art && (
                  <svg viewBox={`0 0 ${sides[0]} ${sides[1]}`} role="img" aria-label={`Etiqueta: ${label.material} ${label.color}, bico ${label.nozzle}, mesa ${label.bed}`}>
                    <g transform={`translate(0 ${sides[1]}) scale(1 -1)`} fillRule="evenodd">
                      {labelSvg(art, label.hex).map(({ d, fill }, index) => (
                        <path key={index} d={d} fill={fill} />
                      ))}
                    </g>
                  </svg>
                )}
              </div>
            ) : (
              <Stage3D make={make} view="etiqueta" label="Prévia 3D da etiqueta" elevation={0.12} azimuth={0.3} />
            )}
          </div>
          {view === "solid" && code && <p className="st-muted">Em 3D o código tem quadradinhos de {art ? art.dot.toFixed(2).replace(".", ",") : "–"} mm. No tamanho pequeno, prefira o papel ou desligue o QR code.</p>}
        </div>
      </div>
    </ToolFrame>
  );
}
