import { useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import type { PersonalizedProductDetailDTO } from "@vortex/shared";
import { usePersonalizedProduct } from "../hooks/usePersonalization";
import { PreviewEngine } from "../components/personalizer/engine";
import { useToast } from "../components/Toast";
import { useIsAdmin } from "../state/auth-store";
import { MATERIALS, type MaterialKey } from "../lib/bambu-project";
import { downloadBlob, fileNameFor } from "../lib/three-mf";
import { DEFAULT_BED, renameFirstText, type Design } from "./design";
import { coverOf, rememberDownload } from "./catalog";
import { initialProject } from "./looks";
import { isDesignField, ParamField } from "./ParamField";
import { placeCrest, refreshCrests, type Crest } from "./crests";
import { DesignEditor } from "./DesignEditor";
import { buildPreviewGroup, buildStudioFile, type PrintItem } from "./mesh";
import { PricePanel } from "./PricePanel";
import { isSculpting, onSculpted, sculptProgress, sculptVersion } from "./sculptor";
import { buildPiece, MODELS, pieceSize, type Params, type StudioModel } from "./models";
import { ModelThumb, StudioDialog, useDesignFonts } from "./parts";
import "./studio.css";

interface Project {
  design: Design;
  params: Params;
  /** Nomes para gerar várias peças num arquivo só, separados por vírgula ou linha. */
  names?: string;
}

/** O que se vê enquanto a primeira malha não chega: a foto do modelo e o andamento da conta. */
function Sculpting({ cover }: { cover?: string }) {
  const progress = useSyncExternalStore(onSculpted, sculptProgress);
  return (
    <div className="st-sculpting" role="status">
      {cover && <img src={cover} alt="" />}
      <span>Esculpindo a peça…</span>
      <i style={{ transform: `scaleX(${Math.max(0.04, progress)})` }} />
    </div>
  );
}

/** O projeto em andamento de cada produto fica guardado no navegador: fechar a aba não perde o trabalho. */
const projectKey = (slug: string) => `vortex-studio:v2:${slug}`;

function loadProject(slug: string, model: StudioModel): Project | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(projectKey(slug)) ?? "null") as Project | null;
    if (!parsed?.design?.format || !Array.isArray(parsed.design.objects)) return null;
    // Ajuste criado depois que o projeto foi salvo entra com o valor padrão.
    const current = model.upgrade?.(parsed.design, parsed.params) ?? parsed;
    return { design: model.crest ? refreshCrests(current.design) : current.design, params: { ...model.defaults, ...current.params }, names: parsed.names };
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

const MATERIAL_KEY = "vortex-studio:filamento";

/** O filamento vale para todos os modelos: é o que está na impressora, não algo da peça. */
function loadMaterial(): MaterialKey {
  const saved = localStorage.getItem(MATERIAL_KEY);
  return saved && saved in MATERIALS ? (saved as MaterialKey) : "petg";
}

function Workbench({ product }: { product: PersonalizedProductDetailDTO }) {
  const model = MODELS[product.previewTemplate];
  const { showToast } = useToast();
  // A lista manda o filtro em que estava, para o "Modelos" voltar ao mesmo lugar.
  const { state } = useLocation();
  const from = typeof state?.from === "string" ? state.from : "";
  const fonts = product.fonts;
  const exampleText = product.textFields[0]?.placeholder || "Maria";

  const freshProject = (): Project | null =>
    fonts.length ? initialProject(product.previewTemplate, model, { url: fonts[0].fileUrl, name: fonts[0].name }, exampleText) : null;

  const [project, setProject] = useState<Project | null>(() => loadProject(product.slug, model) ?? freshProject());
  const [editing, setEditing] = useState(false);
  const [material, setMaterial] = useState(loadMaterial);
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
  const sculptTick = useSyncExternalStore(onSculpted, sculptVersion);
  const sculpting = useSyncExternalStore(onSculpted, isSculpting);

  // Arrastar uma régua dispara dezenas de mudanças; a conta da peça acompanha no ritmo que der.
  const deferred = useDeferredValue(project);
  const built = useMemo(
    () => (deferred ? buildPiece(model, deferred.design, deferred.params) : null),
    // fontTick: os contornos de texto só existem depois que a fonte chega. sculptTick: chegou malha melhor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [deferred, model, fontTick, sculptTick],
  );
  // Peça esculpida leva uns segundos. Até lá fica na tela a anterior ou, na primeira vez, a foto do modelo.
  const sculpted = built?.objects.flatMap((object) => object.slabs) ?? [];
  const waiting = sculpted.some((slab) => slab.pending?.());
  const size = built && !sculpted[0]?.pending?.() ? pieceSize(built) : null;
  const bed = design?.bed ?? DEFAULT_BED;
  const tooBig = size !== null && (size.width > bed || size.height > bed);
  const maxNames = model.maxNames ?? MAX_NAMES;
  const names = [...new Set((project?.names ?? "").split(/[,;\n]/).map((name) => name.trim()).filter(Boolean))].slice(0, maxNames);
  const hasText = design?.objects.some((object) => object.kind === "text") ?? false;

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<PreviewEngine | null>(null);
  const [engineReady, setEngineReady] = useState(false);
  /** O produto cuja peça está na tela. */
  const [onStage, setOnStage] = useState<string | null>(null);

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
    for (const slab of sculpted) slab.order?.();
    if (waiting && onStage === product.slug) return;
    const hasPiece = built && deferred && built.objects.length > 0;
    engineRef.current.show(hasPiece && !waiting ? buildPreviewGroup(built, deferred.params) : null, product.slug, model.elevation ?? 0.16, model.azimuth);
    setOnStage(hasPiece && !waiting ? product.slug : null);
    // `sculpted` e `waiting` saem de `built`, que muda a cada malha pronta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engineReady, built, waiting, deferred, product.slug, model]);

  const setTeam = (changes: Params, crest: Crest | null, force: boolean) =>
    setProject((prev) => prev && { ...prev, params: { ...prev.params, ...changes }, design: model.crest ? placeCrest(prev.design, model.crest, crest, force) : prev.design });

  const setParams = (changes: Params) =>
    setProject((prev) => (prev ? { ...prev, params: { ...prev.params, ...changes } } : prev));

  // Estampa e filete são escolhidos no editor; aqui ficam só as medidas de impressão.
  const benchGroups = model.groups
    .map((group) => ({
      ...group,
      fields: group.fields.filter((field) => !isDesignField(field) && !("when" in field && field.when && !field.when(params))),
    }))
    .filter((group) => group.fields.length > 0);

  const [downloading, setDownloading] = useState(false);

  async function handleDownload() {
    if (!project || !built || built.objects.length === 0 || downloading) return;
    setDownloading(true);
    try {
      const batch = hasText && names.length > 0;
      const title = batch ? `${product.name} ${names.length} nomes` : titleOf(product.name, project.design);
      const items: PrintItem[] = batch
        ? names.map((name) => {
            const named = (model.rename ?? renameFirstText)(project.design, name);
            return { title: name, built: model.build(named, project.params)!, params: project.params };
          })
        : [{ title, built, params: project.params }];
      await Promise.all(items.flatMap((item) => item.built.objects.flatMap((object) => object.slabs.map((slab) => slab.ready?.()))));
      const file = buildStudioFile(title, items, bed, material);
      downloadBlob(file.blob, fileNameFor(title));
      rememberDownload(product.slug);
      const summary = [
        file.objects === 1 ? "1 objeto" : `${file.objects} objetos`,
        file.colors === 1 ? "1 cor" : `${file.colors} cores`,
        ...(file.plates > 1 ? [`${file.plates} placas`] : []),
      ].join(", ");
      const caution = !file.fits
        ? ` Há peça maior que a mesa de ${bed} mm.`
        : !file.tower
          ? " Não sobrou lugar para a torre de limpeza, então ela vai desligada."
          : "";
      showToast(`Arquivo gerado: ${summary}.${caution}`, caution ? "info" : "success");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Não foi possível gerar o arquivo.", "error");
    } finally {
      setDownloading(false);
    }
  }

  const isAdmin = useIsAdmin();
  const [confirmingReset, setConfirmingReset] = useState(false);


  return (
    <div className="st-page">
      <Link to={{ pathname: "/personalizados", search: from }} className="st-back">
        ← Modelos
      </Link>

      <div className="st-stage" ref={stageRef}>
        <canvas ref={canvasRef} role="img" aria-label={`Prévia 3D de ${product.name}`} />
        {webglFailed && <p className="st-stage-note">Este navegador não abriu a prévia 3D. O arquivo ainda pode ser gerado.</p>}
        {waiting && onStage !== product.slug && !webglFailed && <Sculpting cover={product.imageUrl ?? coverOf(product.slug)} />}
        {sculpting && onStage === product.slug && (
          <span className="st-chip st-chip-busy" role="status">
            Esculpindo os detalhes…
          </span>
        )}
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

              {benchGroups.map((group) => (
                <details className="st-group" key={group.label} open={group.open}>
                  <summary>{group.label}</summary>
                  {group.fields.map((field) => (
                    <ParamField key={field.key} field={field} params={params} model={model} palette={product.colors} onChange={setParams} onTeam={setTeam} />
                  ))}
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
                      : `Até ${maxNames} nomes. Em branco, sai só a peça da prévia.`}
                  </p>
                </details>
              )}

              {isAdmin && <PricePanel built={built} params={deferred?.params ?? params} bed={bed} material={material} busy={waiting || sculpting} />}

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
          <label className="st-material">
            Filamento
            <select
              value={material}
              onChange={(event) => {
                const next = event.target.value as MaterialKey;
                setMaterial(next);
                localStorage.setItem(MATERIAL_KEY, next);
              }}
            >
              {Object.entries(MATERIALS).map(([key, item]) => (
                <option key={key} value={key}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="st-download" disabled={!built || built.objects.length === 0 || downloading} onClick={() => void handleDownload()}>
            {downloading ? "Gerando o arquivo…" : hasText && names.length > 1 ? `⬇ Baixar .3mf com ${names.length} nomes` : "⬇ Baixar .3mf"}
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
          palette={product.colors}
          params={params}
          onCancel={() => setEditing(false)}
          onUse={(next, nextParams) => {
            setProject((prev) => (prev ? { ...prev, design: next, params: nextParams } : prev));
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
