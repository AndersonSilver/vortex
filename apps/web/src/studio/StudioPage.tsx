import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import type { PersonalizedProductDetailDTO } from "@vortex/shared";
import { usePersonalizedProduct } from "../hooks/usePersonalization";
import { PreviewEngine } from "../components/personalizer/engine";
import { Waiting } from "../components/PageGuard";
import { useToast } from "../components/Toast";
import { usePageTitle } from "../lib/page-title";
import { useAuthStore, useIsAdmin } from "../state/auth-store";
import { MakingBar } from "./MakingBar";
import { THUMB, useDelivery, useMaking, useFirst, useGate, usePreparing, usePrice } from "./account";
import { DEFAULT_BED } from "./design";
import { coverOf, pieceOf, poseOf } from "./catalog";
import { rememberDownload } from "./recent";
import { PriceNote } from "./PriceNote";
import { initialProject } from "./looks";
import { isDesignField, ParamField } from "./ParamField";
import { placeCrest, refreshCrests, type Crest } from "./crests";
import { DesignEditor } from "./DesignEditor";
import { buildPreviewGroup, type PrintItem } from "./mesh";
import { MaterialSelect, useMaterial } from "./MaterialSelect";
import { NameField } from "./NameField";
import { NamesPanel } from "./NamesPanel";
import { PhotoDialog } from "./PhotoDialog";
import { PricePanel } from "./PricePanel";
import { crestsIn, hasText, listOf, perFileOf, teamsOf, titleOf, type Project } from "./produce";
import { ShareButton } from "./ShareButton";
import { projectOf } from "./recipe";
import { useIncoming } from "./share";
import { RemakingCard, Sculpting, useCurtain, useOpening, useRemaking } from "./Sculpting";
import { isCarving, isSculpting, onSculpted, sculptVersion } from "./sculptor";
import { follow } from "./model-kit";
import { buildPiece, MODELS, pieceSize, type Params, type StudioModel } from "./models";
import { fontsIn, ModelThumb, StudioDialog, useDesignFonts } from "./parts";
import "./studio.css";
import { ZoomBar } from "./ZoomBar";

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

const mm = (value: number) => (Math.round(value * 10) / 10).toString().replace(".", ",");

/** O desenho da pessoa que saiu da bancada para dar lugar a um que chegou por link ou por um kit. */
const beforeKey = (slug: string) => `${projectKey(slug)}:antes`;

function Workbench({ product, incoming }: { product: PersonalizedProductDetailDTO; incoming: unknown }) {
  usePageTitle(product.name);
  const model = MODELS[product.previewTemplate];
  const { showToast } = useToast();
  // A lista manda o filtro em que estava, para o "Modelos" voltar ao mesmo lugar.
  const { state } = useLocation();
  const from = typeof state?.from === "string" ? state.from : "";
  const fonts = product.fonts;
  const exampleText = product.textFields[0]?.placeholder || "Maria";

  const freshProject = (): Project | null =>
    fonts.length ? initialProject(product.previewTemplate, model, { url: fonts[0].fileUrl, name: fonts[0].name }, exampleText) : null;

  /** Chegou desenho de fora? Ele abre, e o que estava aqui fica guardado para voltar. */
  const [received, setReceived] = useState<"none" | "open" | "broken">("none");
  const [project, setProject] = useState<Project | null>(() => loadProject(product.slug, model) ?? freshProject());
  const [handled, setHandled] = useState<unknown>(undefined);
  if (incoming !== undefined && handled !== incoming) {
    setHandled(incoming);
    const next = projectOf(
      incoming,
      model,
      fonts.map((font) => font.fileUrl),
    );
    setReceived(next ? "open" : "broken");
    if (next) {
      try {
        const mine = localStorage.getItem(projectKey(product.slug));
        if (mine) localStorage.setItem(beforeKey(product.slug), mine);
      } catch {
        // Sem espaço para a cópia: o desenho recebido abre assim mesmo.
      }
      setProject(next);
    }
  }
  const backToMine = () => {
    const mine = localStorage.getItem(beforeKey(product.slug));
    if (mine) localStorage.setItem(projectKey(product.slug), mine);
    setProject((mine && loadProject(product.slug, model)) || freshProject());
    setReceived("none");
  };
  const [editing, setEditing] = useState(false);
  const [material, setMaterial] = useMaterial();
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
  const raised = useCurtain(fontsIn(design, fontTick));
  const sculptTick = useSyncExternalStore(onSculpted, sculptVersion);
  const sculpting = useSyncExternalStore(onSculpted, isSculpting);
  const carving = useSyncExternalStore(onSculpted, isCarving);

  // Arrastar uma régua dispara dezenas de mudanças; a conta da peça acompanha no ritmo que der.
  const deferred = useDeferredValue(project);
  const built = useMemo(
    () => (deferred && raised ? buildPiece(model, deferred.design, deferred.params) : null),
    // fontTick: os contornos de texto só existem depois que a fonte chega. sculptTick: chegou malha melhor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [deferred, model, fontTick, sculptTick, raised],
  );
  // Peça esculpida leva uns segundos. Até lá fica na tela a anterior ou, na primeira vez, a foto do modelo.
  const sculpted = built?.objects.flatMap((object) => object.slabs) ?? [];
  const waiting = sculpted.some((slab) => slab.pending?.());
  const size = built && !sculpted[0]?.pending?.() ? pieceSize(built) : null;
  const bed = design?.bed ?? DEFAULT_BED;
  const largest = built?.largest ?? size;
  const tooBig = size !== null && largest !== null && (largest.width > bed || largest.height > bed);
  const perFile = perFileOf(model);
  const names = useMemo(() => listOf(project?.names ?? "", product, model), [project?.names, product, model]);
  const named = design !== null && hasText(design);
  /** A lista de nomes que vale para o arquivo. */
  const batch = named && names.total > 0 ? project?.names?.trim() : undefined;

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<PreviewEngine | null>(null);
  const [engineReady, setEngineReady] = useState(false);
  /** O produto cuja peça está na tela. */
  const [onStage, setOnStage] = useState<string | null>(null);
  const { open, pose, curtain } = useOpening();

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
    engineRef.current.show(hasPiece && !waiting ? buildPreviewGroup(built, deferred.params) : null, product.slug + (built?.view?.key ?? ""), built?.view?.elevation ?? model.elevation ?? 0.16, built?.view?.azimuth ?? model.azimuth);
    if (hasPiece && !waiting) pose(engineRef.current);
    setOnStage(hasPiece && !waiting ? product.slug : null);
    // `sculpted` e `waiting` saem de `built`, que muda a cada malha pronta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engineReady, built, waiting, deferred, product.slug, model]);

  const setTeam = (changes: Params, crest: Crest | null, force: boolean) =>
    setProject((prev) => prev && { ...prev, params: { ...prev.params, ...changes }, design: model.crest ? placeCrest(prev.design, model.crest, crest, force) : prev.design });

  const setParams = (changes: Params) =>
    setProject((prev) => {
      if (!prev) return prev;
      const next = { ...prev.params, ...changes };
      return { ...prev, params: next, design: follow(model, prev.design, prev.params, next) };
    });

  // Estampa e filete são escolhidos no editor; aqui ficam só as medidas de impressão.
  const benchGroups = model.groups
    .map((group) => ({
      ...group,
      fields: group.fields.filter((field) => !isDesignField(field) && !("when" in field && field.when && !field.when(params))),
    }))
    .filter((group) => group.fields.length > 0);

  const [downloading, setDownloading] = useState(false);
  const recipe = useMemo(() => project && { design: project.design, params: project.params, names: batch, crests: batch && crestsIn(names) }, [project, batch, names]);
  usePreparing(product.slug, recipe);

  const deliver = useDelivery();
  const making = useMaking();
  const gate = useGate(product.slug);
  const navigate = useNavigate();
  const first = useFirst(product.slug, { names: batch, template: product.previewTemplate });
  const cost = usePrice(product.slug, { names: batch, template: product.previewTemplate });
  const price = first ? " · grátis" : cost;

  /** A peça da tela continua lá, apagada, enquanto a nova é esculpida. */
  const remaking = carving && onStage === product.slug && !webglFailed;
  const redo = useRemaking(remaking);
  /** Sem WebGL a prévia não é esculpida aqui; quem faz o arquivo é o servidor. */
  const generating = (!open || waiting || sculpting || redo.busy) && !webglFailed;

  async function handleDownload() {
    if (!recipe || !built || built.objects.length === 0 || downloading) return;
    setDownloading(true);
    try {
      const delivered = await deliver({
        slug: product.slug,
        template: product.previewTemplate,
        recipe,
        material,
        thumb: () => engineRef.current?.snapshot(...THUMB) ?? null,
        title: product.name,
        portrait: () => engineRef.current?.portrait()?.image,
        first,
      });
      if (delivered) rememberDownload(product.slug);
    } finally {
      setDownloading(false);
    }
  }

  const isAdmin = useIsAdmin();
  const signedIn = useAuthStore((auth) => auth.user !== null);
  const priced = useMemo<PrintItem[]>(() => (built && deferred && built.objects.length ? [{ title: "", built, params: deferred.params }] : []), [built, deferred]);
  /** Aberta, guarda de onde a pessoa estava olhando a peça. */
  const [photo, setPhoto] = useState<{ turn: number; height: number } | null>(null);
  const photoPiece = useCallback(() => buildPreviewGroup(priced[0].built, priced[0].params), [priced]);
  const [confirmingReset, setConfirmingReset] = useState(false);

  return (
    <div className="st-page">
      <Link to={{ pathname: "/personalizados", search: from }} className="st-back">
        ← Modelos
      </Link>

      <div className={remaking ? "st-stage remaking" : "st-stage"} ref={stageRef}>
        <canvas ref={canvasRef} role="img" aria-label={`Prévia 3D de ${product.name}`} />
        {webglFailed && <p className="st-stage-note">Este navegador não abriu a prévia 3D. O arquivo ainda pode ser gerado.</p>}
        {!webglFailed && <Sculpting key={product.slug} ready={(raised && !waiting) || onStage === product.slug} {...curtain} piece={poseOf(product.slug) ?? pieceOf(product.slug)} cover={product.imageUrl ?? coverOf(product.slug)} />}
        <RemakingCard card={redo.card} />
        {size && (
          <span className="st-chip st-chip-size">
            📏 {mm(size.width)} × {mm(size.height)} × {mm(size.depth)} mm
          </span>
        )}
        {onStage === product.slug && <span className="st-chip st-chip-hint">Arraste para girar</span>}
        {onStage === product.slug && <ZoomBar engine={engineReady ? engineRef.current : null} />}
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
              <NameField model={model} design={design} label={model.phrase ? "Frase ou nome" : product.textFields[0]?.label || "Nome"} onChange={(next) => setProject((prev) => prev && { ...prev, design: next })} />
              <section className="st-design-card">
                <div className="st-design-thumb">
                  {raised ? <ModelThumb model={model} design={design} params={params} /> : <svg className="st-thumb" aria-hidden="true" />}
                </div>
                <button type="button" className="st-primary" onClick={() => setEditing(true)}>
                  ✏️ Criar seu design
                </button>
                <p className="st-muted">{model.summary}</p>
              </section>

              {received === "open" && (
                <p className="st-received" role="status">
                  Este desenho chegou pronto. O que você tinha aqui continua guardado.
                  <button type="button" className="st-link" onClick={backToMine}>
                    Voltar ao meu
                  </button>
                </p>
              )}
              {received === "broken" && (
                <p className="st-warning" role="status">
                  Não consegui abrir o desenho deste link. Peça para quem mandou criar outro.
                </p>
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

              {benchGroups.map((group) => (
                <details className="st-group" key={group.label} open={group.open}>
                  <summary>{group.label}</summary>
                  {group.fields.map((field) => (
                    <ParamField key={field.key} field={field} params={params} model={model} palette={product.colors} onChange={setParams} onTeam={setTeam} />
                  ))}
                </details>
              ))}

              {named && (
                <NamesPanel
                  text={project?.names ?? ""}
                  list={names}
                  perFile={perFile}
                  hasColor={"colorA" in model.defaults}
                  hasTeam={teamsOf(model).length > 0}
                  onChange={(text) => setProject((prev) => (prev ? { ...prev, names: text } : prev))}
                />
              )}

              {isAdmin && <PricePanel items={priced} bed={bed} material={material} busy={waiting || sculpting} />}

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
          {Boolean(params.photo) && (
            <p className="st-muted">{signedIn ? "A foto fica guardada com o desenho na sua estante. Dá para excluir por lá." : "Ao baixar, a foto vai para o nosso servidor só para gerar o arquivo. Ela não fica guardada."}</p>
          )}
          <MaterialSelect value={material} onChange={setMaterial} />
          <div className="st-seconds">
            <button type="button" className="st-second" disabled={waiting || priced.length === 0 || !engineReady} onClick={() => setPhoto(engineRef.current!.view())}>
              📷 Foto da peça
            </button>
            <ShareButton slug={product.slug} title={product.name} photo={Boolean(params.photo)} value={() => ({ design: project?.design, params: project?.params })} />
          </div>
          <PriceNote slug={product.slug} names={batch} template={product.previewTemplate} />
          {gate ? (
            <button type="button" className="st-download" disabled={gate.kind === "soon"} onClick={() => navigate("/planos", { state: { from: `/personalizados/${product.slug}` } })}>
              {gate.kind === "soon" ? `Abre em ${gate.opening}` : "Assinar para baixar"}
            </button>
          ) : (
            <button type="button" className={downloading ? "st-download making" : "st-download"} disabled={!built || built.objects.length === 0 || downloading || generating} onClick={() => void handleDownload()}>
              {downloading && <MakingBar />}
              {downloading ? making : generating ? "Gerando…" : batch && names.total > 1 ? `⬇ Baixar ${names.total} peças com nome${price}` : `⬇ Baixar .3mf${price}`}
            </button>
          )}
        </footer>
      </aside>

      {photo && <PhotoDialog title={titleOf(product.name, design!)} piece={photoPiece} view={photo} onClose={() => setPhoto(null)} />}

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
  const incoming = useIncoming(slug ?? "");

  if (isLoading || incoming.status === "loading") return <Waiting>Abrindo o estúdio...</Waiting>;
  if (isError || !product) {
    return (
      <p className="pz-empty">
        Não encontramos este modelo. <Link to="/personalizados">Ver os modelos</Link>
      </p>
    );
  }
  // A chave recria a bancada ao trocar de produto, em vez de herdar o projeto do anterior.
  return <Workbench key={product.id} product={product} incoming={incoming.status === "ready" ? incoming.value : incoming.status === "failed" ? null : undefined} />;
}
