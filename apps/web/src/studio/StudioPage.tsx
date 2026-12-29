import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { PersonalizedProductDetailDTO } from "@vortex/shared";
import { usePersonalizedProduct } from "../hooks/usePersonalization";
import { PreviewEngine } from "../components/personalizer/engine";
import { useToast } from "../components/Toast";
import { downloadBlob, fileNameFor } from "../lib/three-mf";
import { DEFAULT_BED, renameFirstText, type Design } from "./design";
import { initialProject, LOOKS, lookParams, restyle } from "./looks";
import { PatternPicker } from "./PatternPicker";
import { DesignEditor } from "./DesignEditor";
import { buildPreviewGroup, buildStudioFile, type PrintItem } from "./mesh";
import { buildPiece, MODELS, pieceSize, type Field, type Params } from "./models";
import { MmSlider, ModelThumb, QueuedThumb, StudioDialog, useDesignFonts } from "./parts";
import "./studio.css";

interface Project {
  design: Design;
  params: Params;
  /** Nomes para gerar várias peças num arquivo só, separados por vírgula ou linha. */
  names?: string;
}

/** O projeto em andamento de cada produto fica guardado no navegador: fechar a aba não perde o trabalho. */
const projectKey = (slug: string) => `vortex-studio:v2:${slug}`;

function loadProject(slug: string, defaults: Params): Project | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(projectKey(slug)) ?? "null") as Project | null;
    if (!parsed?.design?.format || !Array.isArray(parsed.design.objects)) return null;
    // Ajuste criado depois que o projeto foi salvo entra com o valor padrão.
    return { design: parsed.design, params: { ...defaults, ...parsed.params }, names: parsed.names };
  } catch {
    return null;
  }
}

/** Quantas peças com nomes diferentes cabem num arquivo sem pesar no navegador. */
const MAX_NAMES = 20;

const mm = (value: number) => (Math.round(value * 10) / 10).toString().replace(".", ",");

/** Nome do arquivo: o produto mais o primeiro texto do desenho, que quase sempre é o nome de quem recebe. */
function titleOf(productName: string, design: Design): string {
  const text = design.objects.find((object) => object.kind === "text");
  return `${productName} ${text?.kind === "text" ? text.text : ""}`.trim();
}

function Workbench({ product }: { product: PersonalizedProductDetailDTO }) {
  const model = MODELS[product.previewTemplate];
  const { showToast } = useToast();
  const fonts = product.fonts;
  const exampleText = product.textFields[0]?.placeholder || "Maria";

  const freshProject = (): Project | null =>
    fonts.length ? initialProject(product.previewTemplate, model, { url: fonts[0].fileUrl, name: fonts[0].name }, exampleText) : null;

  const [project, setProject] = useState<Project | null>(() => loadProject(product.slug, model.defaults) ?? freshProject());
  const [editing, setEditing] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  const storageFull = useRef(false);
  useEffect(() => {
    if (!project) return;
    try {
      localStorage.setItem(projectKey(product.slug), JSON.stringify(project));
      storageFull.current = false;
    } catch {
      // O navegador dá uns 5 MB por site; desenho com muitas imagens detalhadas pode passar disso.
      if (!storageFull.current) {
        showToast("O projeto ficou grande demais para o navegador guardar. Baixe o arquivo antes de fechar a aba.", "error");
      }
      storageFull.current = true;
    }
  }, [project, product.slug, showToast]);

  const design = project?.design ?? null;
  const params = project?.params ?? model.defaults;
  const fontTick = useDesignFonts(design);

  // Arrastar uma régua dispara dezenas de mudanças; a conta da peça acompanha no ritmo que der.
  const deferred = useDeferredValue(project);
  const built = useMemo(
    () => (deferred ? buildPiece(model, deferred.design, deferred.params) : null),
    // fontTick: os contornos de texto só existem depois que a fonte chega.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [deferred, model, fontTick],
  );
  const size = built ? pieceSize(built) : null;
  const bed = design?.bed ?? DEFAULT_BED;
  const tooBig = size !== null && (size.width > bed || size.height > bed);
  const names = [...new Set((project?.names ?? "").split(/[,;\n]/).map((name) => name.trim()).filter(Boolean))].slice(0, MAX_NAMES);
  const hasText = design?.objects.some((object) => object.kind === "text") ?? false;

  // Os estilos aparecem já aplicados ao desenho em andamento, depois que ele para de mudar.
  const [settled, setSettled] = useState({ design, version: 0 });
  useEffect(() => {
    if (settled.design === design) return;
    const handle = window.setTimeout(() => setSettled((prev) => ({ design, version: prev.version + 1 })), 700);
    return () => window.clearTimeout(handle);
  }, [design, settled.design]);
  const lookVersion = settled.version;
  const lookSamples = useMemo(
    () =>
      settled.design && model.styled
        ? LOOKS.map((look) => ({ look, sample: restyle(model, settled.design!, look), sampleParams: { ...model.defaults, ...lookParams(model, look) } }))
        : [],
    [settled.design, model],
  );

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<PreviewEngine | null>(null);
  const [engineReady, setEngineReady] = useState(false);

  useEffect(() => {
    if (!stageRef.current || !canvasRef.current) return;
    let engine: PreviewEngine;
    try {
      engine = new PreviewEngine(stageRef.current, canvasRef.current);
    } catch {
      setWebglFailed(true);
      return;
    }
    engineRef.current = engine;
    setEngineReady(true);
    return () => {
      engine.dispose();
      engineRef.current = null;
      setEngineReady(false);
    };
  }, []);

  useEffect(() => {
    if (!engineReady || !engineRef.current) return;
    const hasPiece = built && deferred && built.objects.length > 0;
    engineRef.current.show(hasPiece ? buildPreviewGroup(built, deferred.params) : null, product.slug, model.elevation ?? 0.16);
  }, [engineReady, built, deferred, product.slug, model]);

  function setParam(key: string, value: Params[string]) {
    setProject((prev) => (prev ? { ...prev, params: { ...prev.params, [key]: value } } : prev));
  }

  function handleDownload() {
    if (!project || !built || built.objects.length === 0) return;
    try {
      const batch = hasText && names.length > 0;
      const title = batch ? `${product.name} ${names.length} nomes` : titleOf(product.name, project.design);
      const items: PrintItem[] = batch
        ? names.map((name) => {
            const named = (model.rename ?? renameFirstText)(project.design, name);
            return { title: name, built: model.build(named, project.params)! };
          })
        : [{ title, built }];
      const file = buildStudioFile(title, items, project.params, bed);
      downloadBlob(file.blob, fileNameFor(title));
      showToast(
        `Arquivo gerado: ${file.objects === 1 ? "1 objeto" : `${file.objects} objetos lado a lado`}, ${
          file.colors === 1 ? "1 cor" : `${file.colors} cores`
        }.${file.fits ? "" : ` Não cabe tudo numa mesa de ${bed} mm: separe em placas no fatiador.`}`,
        file.fits ? "success" : "info",
      );
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Não foi possível gerar o arquivo.", "error");
    }
  }

  const [confirmingReset, setConfirmingReset] = useState(false);

  const palette = product.colors;

  function renderField(field: Field) {
    if ("when" in field && field.when && !field.when(params)) return null;
    if (field.kind === "pattern") {
      return (
        <PatternPicker
          key={field.key}
          value={String(params.pattern)}
          tile={String(params.patternTile ?? "")}
          color={String(params.colorP)}
          background={String(params[model.patternOn === "b" ? "colorB" : "colorA"])}
          onChange={(pattern, tile) =>
            setProject((prev) => (prev ? { ...prev, params: { ...prev.params, pattern, ...(tile === undefined ? {} : { patternTile: tile }) } } : prev))
          }
        />
      );
    }
    if (field.kind === "mm") {
      return (
        <MmSlider
          key={field.key}
          label={field.label}
          hint={field.hint}
          value={Number(params[field.key])}
          range={field.range}
          unit={field.unit}
          onChange={(value) => setParam(field.key, value)}
        />
      );
    }
    if (field.kind === "toggle") {
      return (
        <div key={field.key}>
          <label className="st-toggle">
            <input type="checkbox" checked={params[field.key] === true} onChange={(event) => setParam(field.key, event.target.checked)} />
            {field.label}
          </label>
          {field.hint && <p className="st-muted st-field-hint">{field.hint}</p>}
        </div>
      );
    }
    const current = String(params[field.key]).toUpperCase();
    return (
      <div className="st-color" key={field.key}>
        <span className="st-color-label">{field.label}</span>
        <p>{field.hint}</p>
        <div className="st-swatches">
          {palette.map((color) => (
            <button
              key={color.id}
              type="button"
              className={`st-swatch${current === color.hex.toUpperCase() ? " active" : ""}`}
              style={{ background: color.hex }}
              aria-label={color.name}
              title={color.name}
              aria-pressed={current === color.hex.toUpperCase()}
              onClick={() => setParam(field.key, color.hex.toUpperCase())}
            />
          ))}
          <label className="st-swatch st-swatch-custom" title="Outra cor">
            <input type="color" value={String(params[field.key])} onChange={(event) => setParam(field.key, event.target.value)} />
            <span aria-hidden="true">+</span>
          </label>
        </div>
        <code>{current}</code>
      </div>
    );
  }

  return (
    <div className="st-page">
      <Link to="/personalizados" className="st-back">
        ← Modelos
      </Link>

      <div className="st-stage" ref={stageRef}>
        <canvas ref={canvasRef} role="img" aria-label={`Prévia 3D de ${product.name}`} />
        {webglFailed && <p className="st-stage-note">Este navegador não abriu a prévia 3D. O arquivo ainda pode ser gerado.</p>}
        {size && (
          <span className="st-chip st-chip-size">
            📏 {mm(size.width)} × {mm(size.height)} × {mm(size.depth)} mm
          </span>
        )}
        <span className="st-chip st-chip-hint">Arraste para girar</span>
      </div>

      <aside className="st-panel">
        <header className="st-panel-head">
          <span>{model.label}</span>
          <h1>{product.name}</h1>
        </header>

        <div className="st-panel-body">
          {!design ? (
            <p className="st-muted">Este produto não tem fonte ativa. Marque ao menos uma em Personalizados &gt; Produtos.</p>
          ) : (
            <>
              <section className="st-design-card">
                <div className="st-design-thumb">
                  <ModelThumb model={model} design={design} params={params} />
                </div>
                <button type="button" className="st-primary" onClick={() => setEditing(true)}>
                  ✏️ Criar seu design
                </button>
                <p className="st-muted">{model.summary}</p>
              </section>

              {model.styled && (
                <details className="st-group" open>
                  <summary>Estilos prontos</summary>
                  <div className="st-looks">
                    {lookSamples.map(({ look, sample, sampleParams }) => (
                      <button
                        key={look.key}
                        type="button"
                        title={look.label}
                        onClick={() =>
                          setProject((prev) =>
                            prev ? { ...prev, design: restyle(model, prev.design, look), params: { ...prev.params, ...lookParams(model, look) } } : prev,
                          )
                        }
                      >
                        {/* A chave refaz a fila quando o desenho muda, em vez de recalcular tudo junto. */}
                        <QueuedThumb key={lookVersion} model={model} design={sample} params={sampleParams} />
                        <span>{look.label}</span>
                      </button>
                    ))}
                  </div>
                </details>
              )}

              {model.layouts && (
                <div className="st-layouts" role="group" aria-label="Posição do nome">
                  {model.layouts.map((layout) => (
                    <button
                      key={layout.label}
                      type="button"
                      className="st-mini"
                      onClick={() => setProject((prev) => (prev ? { ...prev, design: layout.apply(prev.design) } : prev))}
                    >
                      {layout.label}
                    </button>
                  ))}
                </div>
              )}

              {tooBig && (
                <p className="st-warning" role="status">
                  A peça passa da mesa de {bed} mm. Diminua o desenho ou troque a mesa no topo do editor.
                </p>
              )}
              {built?.warnings.map((warning) => (
                <p className="st-warning" role="status" key={warning}>
                  {warning}
                </p>
              ))}

              {model.groups.map((group) => (
                <details className="st-group" key={group.label} open={group.open}>
                  <summary>{group.label}</summary>
                  {group.fields.map(renderField)}
                </details>
              ))}

              {hasText && (
                <details className="st-group" open={names.length > 0}>
                  <summary>Vários nomes de uma vez</summary>
                  <label className="st-names">
                    Um nome por linha, ou separados por vírgula
                    <textarea
                      rows={4}
                      value={project?.names ?? ""}
                      placeholder={"Ana\nJoão\nMaria"}
                      onChange={(event) => setProject((prev) => (prev ? { ...prev, names: event.target.value } : prev))}
                    />
                  </label>
                  <p className="st-muted">
                    {names.length > 0
                      ? `O arquivo sai com ${names.length} ${names.length === 1 ? "peça" : "peças"}, cada uma com seu nome no lugar do texto do desenho.`
                      : `Até ${MAX_NAMES} nomes. Em branco, sai só a peça da prévia.`}
                  </p>
                </details>
              )}

              <details className="st-group">
                <summary>Como imprimir</summary>
                <ul className="st-notes">
                  {built?.notes?.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                  {model.printNotes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                  <li>O arquivo já sai com cada peça na posição de imprimir.</li>
                </ul>
              </details>

              <button type="button" className="st-link" onClick={() => setConfirmingReset(true)}>
                Recomeçar do zero
              </button>
            </>
          )}
        </div>

        <footer className="st-panel-foot">
          <button type="button" className="st-download" disabled={!built || built.objects.length === 0} onClick={handleDownload}>
            {hasText && names.length > 1 ? `⬇ Baixar .3mf com ${names.length} nomes` : "⬇ Baixar .3mf"}
          </button>
        </footer>
      </aside>

      {confirmingReset && (
        <StudioDialog
          request={{
            title: "Recomeçar do zero?",
            message: "O desenho e os ajustes atuais deste modelo serão descartados.",
            confirmLabel: "Recomeçar",
            danger: true,
            onConfirm: () => setProject(freshProject()),
          }}
          onClose={() => setConfirmingReset(false)}
        />
      )}

      {editing && design && (
        <DesignEditor
          title={product.name}
          model={model}
          initial={design}
          fonts={fonts}
          exampleText={exampleText}
          params={params}
          onCancel={() => setEditing(false)}
          onUse={(next) => {
            setProject((prev) => (prev ? { ...prev, design: next } : prev));
            setEditing(false);
          }}
        />
      )}
    </div>
  );
}

/**
 * Bancada do estúdio: a peça em 3D e, à direita, os ajustes de como ela será impressa. O desenho
 * em si é feito no editor, que abre por cima e devolve o resultado para cá.
 */
export default function StudioPage() {
  const { slug } = useParams();
  const { data: product, isLoading, isError } = usePersonalizedProduct(slug);

  if (isLoading) return <p className="pz-empty">Abrindo o estúdio...</p>;
  if (isError || !product) {
    return (
      <p className="pz-empty">
        Não encontramos este modelo. <Link to="/personalizados">Ver os modelos</Link>
      </p>
    );
  }
  // A chave recria a bancada ao trocar de produto, em vez de herdar o projeto do anterior.
  return <Workbench key={product.id} product={product} />;
}
