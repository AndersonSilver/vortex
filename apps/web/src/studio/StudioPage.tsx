import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { usePersonalizationColors, usePersonalizationFonts } from "../hooks/usePersonalization";
import { PreviewEngine } from "../components/personalizer/engine";
import { useToast } from "../components/Toast";
import { downloadBlob, fileNameFor } from "../lib/three-mf";
import { PRESETS, type Design } from "./design";
import { DesignEditor } from "./DesignEditor";
import { buildPreviewGroup, buildStudioFile } from "./mesh";
import { DesignThumb, MmSlider, useDesignFonts } from "./parts";
import { buildStringArt, DEFAULT_PARAMS, PARAM_RANGES, type StringArtParams } from "./string-art";
import "./studio.css";

const PROJECT_KEY = "vortex-studio:project";

interface Project {
  design: Design;
  params: StringArtParams;
}

/** O projeto em andamento fica guardado no navegador: fechar a aba não perde o trabalho. */
function loadProject(): Project | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(PROJECT_KEY) ?? "null") as Project | null;
    if (!parsed?.design?.format || !Array.isArray(parsed.design.objects)) return null;
    return { design: parsed.design, params: { ...DEFAULT_PARAMS, ...parsed.params } };
  } catch {
    return null;
  }
}

const mm = (value: number) => value.toFixed(1).replace(".", ",").replace(",0", "");

/** Nome do arquivo: o primeiro texto do desenho, que quase sempre é o nome de quem vai receber. */
function titleOf(design: Design): string {
  const text = design.objects.find((object) => object.kind === "text");
  return `Moldura com fios ${text?.kind === "text" ? text.text : ""}`.trim();
}

/**
 * Bancada do estúdio: a peça em 3D e, à direita, os ajustes de como ela será impressa. O desenho
 * em si é feito no editor, que abre por cima e devolve o resultado para cá.
 */
export default function StudioPage() {
  const { data: fonts = [], isLoading: loadingFonts } = usePersonalizationFonts();
  const { data: palette = [] } = usePersonalizationColors();
  const { showToast } = useToast();

  const [project, setProject] = useState<Project | null>(loadProject);
  const [editing, setEditing] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  // Primeira visita: começa pelo primeiro modelo pronto, na primeira fonte do catálogo.
  useEffect(() => {
    if (project || fonts.length === 0) return;
    setProject({ design: PRESETS[0].build({ url: fonts[0].fileUrl, name: fonts[0].name }), params: DEFAULT_PARAMS });
  }, [project, fonts]);

  useEffect(() => {
    if (project) localStorage.setItem(PROJECT_KEY, JSON.stringify(project));
  }, [project]);

  const design = project?.design ?? null;
  const params = project?.params ?? DEFAULT_PARAMS;
  const fontTick = useDesignFonts(design);

  // Arrastar uma régua dispara dezenas de mudanças; a conta da peça acompanha no ritmo que der.
  const deferred = useDeferredValue(project);
  const model = useMemo(
    () => (deferred ? buildStringArt(deferred.design, deferred.params) : null),
    // fontTick: os contornos de texto só existem depois que a fonte chega.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [deferred, fontTick],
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
    engineRef.current.show(model && deferred ? buildPreviewGroup(model, deferred.params) : null, "string-art", 0.16);
  }, [engineReady, model, deferred]);

  function setParam<K extends keyof StringArtParams>(key: K, value: StringArtParams[K]) {
    setProject((prev) => (prev ? { ...prev, params: { ...prev.params, [key]: value } } : prev));
  }

  function handleDownload() {
    if (!project || !model) return;
    try {
      const title = titleOf(project.design);
      const file = buildStudioFile(title, model, project.params);
      downloadBlob(file.blob, fileNameFor(title));
      showToast(
        file.objects > 1 ? "Arquivo gerado: a moldura e a base, lado a lado." : "Arquivo gerado.",
        "success",
      );
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Não foi possível gerar o arquivo.", "error");
    }
  }

  function handleReset() {
    if (fonts.length === 0) return;
    if (!window.confirm("Recomeçar do modelo inicial? O desenho e os ajustes atuais serão descartados.")) return;
    setProject({ design: PRESETS[0].build({ url: fonts[0].fileUrl, name: fonts[0].name }), params: DEFAULT_PARAMS });
  }

  const colorChoices = [...new Set([...palette.map((color) => color.hex.toUpperCase())])];

  const colorField = (label: string, hint: string, key: "frameColor" | "stringColor") => (
    <div className="st-color">
      <span className="st-color-label">{label}</span>
      <p>{hint}</p>
      <div className="st-swatches">
        {colorChoices.map((hex) => (
          <button
            key={hex}
            type="button"
            className={`st-swatch${params[key].toUpperCase() === hex ? " active" : ""}`}
            style={{ background: hex }}
            aria-label={palette.find((color) => color.hex.toUpperCase() === hex)?.name ?? hex}
            title={palette.find((color) => color.hex.toUpperCase() === hex)?.name ?? hex}
            aria-pressed={params[key].toUpperCase() === hex}
            onClick={() => setParam(key, hex)}
          />
        ))}
        <label className="st-swatch st-swatch-custom" title="Outra cor">
          <input type="color" value={params[key]} onChange={(event) => setParam(key, event.target.value)} />
          <span aria-hidden="true">+</span>
        </label>
      </div>
      <code>{params[key].toUpperCase()}</code>
    </div>
  );

  return (
    <div className="st-page">
      <Link to="/admin" className="st-back">
        ← Painel
      </Link>

      <div className="st-stage" ref={stageRef}>
        <canvas ref={canvasRef} role="img" aria-label="Prévia 3D da peça" />
        {webglFailed && <p className="st-stage-note">Este navegador não abriu a prévia 3D. O arquivo ainda pode ser gerado.</p>}
        {model && (
          <span className="st-chip st-chip-size">
            📏 {mm(model.size.width)} × {mm(model.size.height)} × {mm(model.size.depth)} mm
          </span>
        )}
        <span className="st-chip st-chip-hint">Arraste para girar</span>
      </div>

      <aside className="st-panel">
        <header className="st-panel-head">
          <span>Estúdio</span>
          <h1>Moldura com fios e base</h1>
        </header>

        <div className="st-panel-body">
          {!design ? (
            <p className="st-muted">
              {loadingFonts ? "Carregando..." : "Cadastre ao menos uma fonte em Personalizados > Fontes para começar."}
            </p>
          ) : (
            <>
              <section className="st-design-card">
                <div className="st-design-thumb">
                  <DesignThumb
                    design={design}
                    frameWidth={params.frameWidth}
                    frameColor={params.frameColor}
                    stringColor={params.stringColor}
                  />
                </div>
                <button type="button" className="st-primary" onClick={() => setEditing(true)}>
                  ✏️ Criar seu design
                </button>
                <p className="st-muted">
                  Os fios passam por baixo do desenho e o seguram. Cada pedaço dele precisa cruzar pelo menos um fio.
                </p>
              </section>

              {model && model.looseParts > 0 && (
                <p className="st-warning" role="status">
                  {model.looseParts === 1 ? "1 pedaço do desenho não cruza" : `${model.looseParts} pedaços do desenho não cruzam`}{" "}
                  nenhum fio e {model.looseParts === 1 ? "sairia solto" : "sairiam soltos"} da impressão. Aumente a
                  borda do desenho, aproxime os fios ou mova o pedaço.
                </p>
              )}
              {model && !model.hasDesign && (
                <p className="st-warning" role="status">
                  Não há desenho dentro da moldura. Abra o editor e coloque um texto ou uma forma no vão.
                </p>
              )}

              <details className="st-group" open>
                <summary>Moldura</summary>
                <MmSlider
                  label="Largura da moldura"
                  hint="Vista de frente."
                  value={params.frameWidth}
                  range={PARAM_RANGES.frameWidth}
                  onChange={(value) => setParam("frameWidth", value)}
                />
                <MmSlider
                  label="Profundidade da moldura"
                  hint="Espessura da moldura, da mesa de impressão para cima."
                  value={params.frameDepth}
                  range={PARAM_RANGES.frameDepth}
                  onChange={(value) => setParam("frameDepth", value)}
                />
              </details>

              <details className="st-group" open>
                <summary>Desenho</summary>
                <MmSlider
                  label="Profundidade total do desenho"
                  hint="Da mesa até o topo das letras."
                  value={params.designDepth}
                  range={PARAM_RANGES.designDepth}
                  onChange={(value) => setParam("designDepth", value)}
                />
                <MmSlider
                  label="Profundidade da cor de cima"
                  hint="Quanto do topo sai na cor do fio. O resto, por baixo, sai na cor da moldura."
                  value={params.topColorDepth}
                  range={PARAM_RANGES.topColorDepth}
                  onChange={(value) => setParam("topColorDepth", value)}
                />
              </details>

              <details className="st-group" open>
                <summary>Fios</summary>
                <MmSlider
                  label="Espaçamento entre os fios"
                  value={params.stringSpacing}
                  range={PARAM_RANGES.stringSpacing}
                  onChange={(value) => setParam("stringSpacing", value)}
                />
                <MmSlider
                  label="Largura do fio"
                  hint="Com bico 0,4, dois filetes dão 0,8."
                  value={params.stringWidth}
                  range={PARAM_RANGES.stringWidth}
                  onChange={(value) => setParam("stringWidth", value)}
                />
                <MmSlider
                  label="Altura do fio"
                  hint="Os fios são as primeiras camadas da peça."
                  value={params.stringHeight}
                  range={PARAM_RANGES.stringHeight}
                  onChange={(value) => setParam("stringHeight", value)}
                />
              </details>

              <details className="st-group">
                <summary>Base</summary>
                <label className="st-toggle">
                  <input
                    type="checkbox"
                    checked={params.withBase}
                    onChange={(event) => setParam("withBase", event.target.checked)}
                  />
                  Com base de apoio
                </label>
                <p className="st-muted">
                  A moldura ganha um pé e o arquivo leva uma base separada, com um rasgo onde o pé encaixa.
                </p>
                {params.withBase && (
                  <MmSlider
                    label="Profundidade da base"
                    hint="Da frente para trás."
                    value={params.baseDepth}
                    range={PARAM_RANGES.baseDepth}
                    onChange={(value) => setParam("baseDepth", value)}
                  />
                )}
              </details>

              <details className="st-group" open>
                <summary>Cores</summary>
                {colorField("Cor da moldura", "Moldura, base e a borda do desenho.", "frameColor")}
                {colorField("Cor do fio", "Os fios e o topo do desenho.", "stringColor")}
              </details>

              <button type="button" className="st-link" onClick={handleReset}>
                Recomeçar do modelo inicial
              </button>
            </>
          )}
        </div>

        <footer className="st-panel-foot">
          <button type="button" className="st-download" disabled={!model} onClick={handleDownload}>
            ⬇ Baixar .3mf
          </button>
          <p className="st-muted">Peça deitada, de frente para cima, com os fios na mesa. Duas cores.</p>
        </footer>
      </aside>

      {editing && design && (
        <DesignEditor
          initial={design}
          fonts={fonts}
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
