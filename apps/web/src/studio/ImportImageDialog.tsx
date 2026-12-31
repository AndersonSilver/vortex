import { useEffect, useMemo, useRef, useState } from "react";
import type { ImageLayer } from "./design";
import { boundsOf, toSvgPath, type Poly } from "./geometry";
import { analyze, prepareImage, toHex, vectorize, type Analysis, type TraceSource, type TracedLayer } from "./trace";

const COLOR_CHOICES = [1, 4, 8, 12];
const MAX_COLORS = 12;

export interface ImportedImage {
  name: string;
  /** A silhueta inteira, com largura 1. */
  polys: Poly[];
  layers: ImageLayer[];
}

/** Uma linha da lista de cores: as cores da análise que ela reúne e a cor com que sai. */
interface Row {
  id: number;
  clusters: number[];
  hex: string;
}

interface Result {
  layers: TracedLayer[];
  silhouette: Poly[];
}

/**
 * Tela de importar imagem: separa a figura em poucas cores chapadas e mostra como vai ficar
 * antes de entrar no desenho. Dá para escolher quantas cores, o quanto arredondar, tirar o
 * fundo, trocar uma cor, juntar duas e excluir as que não interessam.
 */
export function ImportImageDialog({
  file,
  pieceColor,
  title = "Importar imagem",
  action = "Adicionar ao design",
  onCancel,
  onAdd,
}: {
  file: File;
  /** Cor do desenho na bancada: é com ela que sai a imagem de uma cor só. */
  pieceColor: string;
  title?: string;
  /** O que o botão de confirmar diz. */
  action?: string;
  onCancel: () => void;
  onAdd: (image: ImportedImage) => void;
}) {
  // Sem o foco aqui dentro, o Esc não chega nesta tela.
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => panel.current?.focus(), []);
  const [source, setSource] = useState<TraceSource | null>(null);
  const [count, setCount] = useState(4);
  const [smooth, setSmooth] = useState(1);
  const [removeBackground, setRemoveBackground] = useState(true);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(true);
  const [tab, setTab] = useState<"vector" | "original">("vector");
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    let cancelled = false;
    prepareImage(file)
      .then((prepared) => !cancelled && setSource(prepared))
      .catch((reason: Error) => !cancelled && setError(reason.message));
    return () => {
      cancelled = true;
    };
  }, [file]);

  // Separar em cores: refaz quando muda a quantidade de cores ou o fundo.
  useEffect(() => {
    if (!source) return;
    setWorking(true);
    // Um instante para a tela pintar o "Vetorizando..." antes da conta, que trava a página.
    const handle = window.setTimeout(() => {
      try {
        const next = analyze(source, count, removeBackground);
        setAnalysis(next);
        setRows(next.palette.map((color, index) => ({ id: index, clusters: [index], hex: toHex(color) })));
        setError(null);
      } catch (reason) {
        setAnalysis(null);
        setResult(null);
        setWorking(false);
        setError(reason instanceof Error ? reason.message : "Não consegui separar as cores dessa imagem.");
      }
    }, 30);
    return () => window.clearTimeout(handle);
  }, [source, count, removeBackground]);

  // Contornar: refaz quando muda a suavização ou a lista de cores (juntar, excluir). Trocar só
  // a cor de uma linha não muda os grupos, então não refaz.
  const groupsKey = rows.map((row) => row.clusters.join("+")).join("|");
  useEffect(() => {
    if (!analysis) return;
    if (rows.length === 0) {
      setResult(null);
      setWorking(false);
      setError("Todas as cores foram excluídas. Deixe pelo menos uma.");
      return;
    }
    setWorking(true);
    const handle = window.setTimeout(() => {
      try {
        setResult(vectorize(analysis, rows.map((row) => row.clusters), smooth));
        setError(null);
      } catch (reason) {
        setResult(null);
        setError(reason instanceof Error ? reason.message : "Não consegui contornar essa imagem.");
      } finally {
        setWorking(false);
      }
    }, 120);
    return () => window.clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analysis, groupsKey, smooth]);

  const single = rows.length === 1 && count === 1;
  const colorOf = (row: Row) => (single ? pieceColor : row.hex);

  function mergeInto(from: Row, targetId: number) {
    setRows((prev) =>
      prev
        .filter((row) => row.id !== from.id)
        .map((row) => (row.id === targetId ? { ...row, clusters: [...row.clusters, ...from.clusters] } : row)),
    );
  }

  const view = useMemo(() => {
    const bounds = result ? boundsOf(result.silhouette) : null;
    if (!result || !bounds) return null;
    const pad = 0.03;
    return {
      box: `${bounds.minX - pad} ${-bounds.maxY - pad} ${bounds.maxX - bounds.minX + pad * 2} ${bounds.maxY - bounds.minY + pad * 2}`,
      paths: result.layers.map((layer) => toSvgPath(layer.polys)),
    };
  }, [result]);

  function handleAdd() {
    // Entre mexer na lista de cores e a prévia refazer, as duas ficam fora de passo por um instante.
    if (!result || result.layers.length !== rows.length) return;
    onAdd({
      name: file.name.replace(/\.[a-z0-9]+$/i, ""),
      polys: result.silhouette,
      layers: result.layers.map((layer, index) => ({ hex: single ? null : rows[index].hex, polys: layer.polys })),
    });
  }

  return (
    <div
      className="st-dialog-overlay"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
      onKeyDown={(event) => {
        // Os atalhos do editor valem na janela inteira; o que é digitado aqui não pode chegar neles.
        event.stopPropagation();
        if (event.key === "Escape") onCancel();
      }}
    >
      <div ref={panel} tabIndex={-1} className="st-import" role="dialog" aria-modal="true" aria-label={title}>
        <header>
          <h2>{title}</h2>
          <button type="button" className="st-import-close" onClick={onCancel} aria-label="Fechar">
            ✕
          </button>
        </header>

        <div className="st-import-body">
          <div className="st-import-options">
            <div className="st-import-row">
              <span>Cores</span>
              <div className="st-segment">
                {COLOR_CHOICES.map((choice) => (
                  <button
                    key={choice}
                    type="button"
                    className={count === choice ? "active" : ""}
                    aria-pressed={count === choice}
                    onClick={() => setCount(choice)}
                  >
                    {choice}
                  </button>
                ))}
              </div>
            </div>

            <label className="st-import-row">
              <span>Suavização</span>
              <input
                type="range"
                min={0}
                max={2}
                step={0.25}
                value={smooth}
                onChange={(event) => setSmooth(Number(event.target.value))}
              />
              <output>{smooth.toString().replace(".", ",")}</output>
            </label>

            <label className="st-import-row st-toggle">
              <span>Remover fundo</span>
              <input type="checkbox" checked={removeBackground} onChange={(event) => setRemoveBackground(event.target.checked)} />
            </label>

            <h3>Cores detectadas</h3>
            <p className="st-muted">
              {single
                ? "Com uma cor só, a imagem vira silhueta e segue a cor do desenho escolhida na bancada."
                : "Troque a cor clicando no quadrado, junte duas cores parecidas ou exclua as que não interessam."}
            </p>
            <ul className="st-import-colors">
              {rows.map((row, index) => {
                const share = result?.layers[index]?.share;
                return (
                  <li key={row.id}>
                    {single ? (
                      <span className="st-import-swatch" style={{ background: pieceColor }} />
                    ) : (
                      <input
                        type="color"
                        className="st-import-swatch"
                        value={row.hex}
                        aria-label={`Cor ${index + 1}`}
                        onChange={(event) =>
                          setRows((prev) => prev.map((item) => (item.id === row.id ? { ...item, hex: event.target.value.toUpperCase() } : item)))
                        }
                      />
                    )}
                    <strong>{index + 1}</strong>
                    <span className="st-import-share">{share === undefined ? "…" : `${Math.round(share * 100)}%`}</span>
                    {rows.length > 1 && (
                      <select
                        value=""
                        aria-label={`Juntar a cor ${index + 1} com outra`}
                        onChange={(event) => mergeInto(row, Number(event.target.value))}
                      >
                        <option value="">Juntar com…</option>
                        {rows
                          .filter((other) => other.id !== row.id)
                          .map((other) => (
                            <option key={other.id} value={other.id}>
                              cor {rows.indexOf(other) + 1}
                            </option>
                          ))}
                      </select>
                    )}
                    {rows.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Excluir a cor ${index + 1}`}
                        title="Excluir esta cor da peça"
                        onClick={() => setRows((prev) => prev.filter((item) => item.id !== row.id))}
                      >
                        ✕
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
            {count < MAX_COLORS && (
              <button type="button" className="st-import-add" onClick={() => setCount(count + 1)}>
                + Adicionar cor
              </button>
            )}

            {analysis?.photoLike && (
              <p className="st-warning">
                Esta imagem parece foto ou degradê, que não separam bem em cores chapadas. Desenho de cores sólidas
                funciona melhor.
              </p>
            )}
            {error && <p className="st-warning">{error}</p>}
          </div>

          <div className="st-import-preview">
            <div className="st-import-bar">
              <div className="st-segment">
                <button type="button" className={tab === "original" ? "active" : ""} onClick={() => setTab("original")}>
                  Original
                </button>
                <button type="button" className={tab === "vector" ? "active" : ""} onClick={() => setTab("vector")}>
                  Prévia vetorizada
                </button>
              </div>
              <span className="st-muted">{working ? "Vetorizando..." : ""}</span>
            </div>
            <div className="st-import-stage">
              <div className="st-import-zoomed" style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}>
                {tab === "original" && source && <img src={source.dataUrl} alt="Imagem original" />}
                {tab === "vector" && view && (
                  <svg viewBox={view.box} role="img" aria-label="Prévia da imagem separada em cores">
                    <g transform="scale(1,-1)" fillRule="evenodd">
                      {view.paths.map((path, index) => (
                        <path key={rows[index]?.id ?? index} d={path} fill={rows[index] ? colorOf(rows[index]) : "#000"} />
                      ))}
                    </g>
                  </svg>
                )}
              </div>
              {tab === "vector" && source && (
                <figure className="st-import-original">
                  <figcaption>Original</figcaption>
                  <img src={source.dataUrl} alt="" />
                </figure>
              )}
              <div className="st-zoom">
                <button type="button" onClick={() => setZoom((value) => Math.max(1, value / 1.25))} aria-label="Afastar">
                  −
                </button>
                <span>{Math.round(zoom * 100)}%</span>
                <button type="button" onClick={() => setZoom((value) => Math.min(5, value * 1.25))} aria-label="Aproximar">
                  +
                </button>
              </div>
            </div>
          </div>
        </div>

        <footer>
          <button type="button" className="st-secondary" onClick={onCancel}>
            Cancelar
          </button>
          <button type="button" className="st-primary" disabled={!result || working} onClick={handleAdd}>
            {action}
          </button>
        </footer>
      </div>
    </div>
  );
}
