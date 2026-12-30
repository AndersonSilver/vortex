import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import type { PersonalizedProductDetailDTO } from "@vortex/shared";
import { usePersonalizedProduct } from "../hooks/usePersonalization";
import { PreviewEngine } from "../components/personalizer/engine";
import { useToast } from "../components/Toast";
import { useIsAdmin } from "../state/auth-store";
import { bundle, downloadBlob, fileNameFor } from "../lib/three-mf";
import { DEFAULT_BED, renameFirstText, type Design } from "./design";
import { coverOf, rememberDownload } from "./catalog";
import { initialProject } from "./looks";
import { isDesignField, ParamField } from "./ParamField";
import { ownCrestOf, placeCrest, refreshCrests, teamCrest, type Crest } from "./crests";
import { DesignEditor } from "./DesignEditor";
import { buildPreviewGroup, buildStudioFile, type PrintItem, type StudioPrintFile } from "./mesh";
import { MaterialSelect, useMaterial } from "./MaterialSelect";
import { batches, readNames, type NameRow } from "./names";
import { NamesPanel } from "./NamesPanel";
import { PhotoDialog } from "./PhotoDialog";
import { PricePanel } from "./PricePanel";
import { ShareButton } from "./ShareButton";
import { projectOf, useIncoming } from "./share";
import { isSculpting, onSculpted, sculptProgress, sculptVersion } from "./sculptor";
import { buildPiece, MODELS, pieceSize, type Params, type StudioModel } from "./models";
import { ModelThumb, StudioDialog, requireFonts, useDesignFonts } from "./parts";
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

/** Quantas peças de uma lista de nomes vão em cada arquivo sem pesar no navegador. */
const PER_FILE = 20;

const mm = (value: number) => (Math.round(value * 10) / 10).toString().replace(".", ",");

/** Nome do arquivo: o produto mais o primeiro texto do desenho, que quase sempre é o nome de quem recebe. */
function titleOf(productName: string, design: Design): string {
  const text = design.objects.find((object) => object.kind === "text");
  return `${productName} ${text?.kind === "text" ? text.text : ""}`.trim();
}

/** O desenho da pessoa que saiu da bancada para dar lugar a um que chegou por link ou por um kit. */
const beforeKey = (slug: string) => `${projectKey(slug)}:antes`;

function Workbench({ product, incoming }: { product: PersonalizedProductDetailDTO; incoming: unknown }) {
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
  const largest = built?.largest ?? size;
  const tooBig = size !== null && largest !== null && (largest.width > bed || largest.height > bed);
  const perFile = model.maxNames ?? PER_FILE;
  const teams = useMemo(() => model.groups.flatMap((group) => group.fields).flatMap((field) => (field.kind === "palettes" ? field.options : [])), [model]);
  const names = useMemo(
    () =>
      readNames(
        project?.names ?? "",
        product.colors,
        teams.map((team) => team.label),
      ),
    [project?.names, product.colors, teams],
  );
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
    engineRef.current.show(hasPiece && !waiting ? buildPreviewGroup(built, deferred.params) : null, product.slug + (built?.view?.key ?? ""), built?.view?.elevation ?? model.elevation ?? 0.16, built?.view?.azimuth ?? model.azimuth);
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
  const [progress, setProgress] = useState("");

  /** A peça de uma linha da lista: o nome dela e, se vieram na planilha, a cor e o time. */
  function pieceOf({ name, color, team }: NameRow, { design: base, params: current }: Project): PrintItem {
    let named = (model.rename ?? renameFirstText)(base, name);
    let own = current;
    const option = teams.find((item) => item.label === team);
    if (option) {
      own = { ...own, ...option.colors, team: option.label };
      if (model.crest) named = placeCrest(named, model.crest, ownCrestOf(option.label) ?? teamCrest(option.label, option.crest), false);
    }
    if (color && "colorA" in own) own = { ...own, colorA: color };
    return { title: name, built: model.build(named, own)!, params: own };
  }

  async function handleDownload() {
    if (!project || !built || built.objects.length === 0 || downloading) return;
    setDownloading(true);
    try {
      requireFonts(project.design);
      const batch = hasText && names.total > 0;
      const title = batch ? `${product.name} ${names.total} nomes` : titleOf(product.name, project.design);
      const groups = batch
        ? batches(
            names.rows.flatMap((row) => Array<NameRow>(row.count).fill(row)),
            perFile,
          )
        : [null];
      const files: { name: string; file: StudioPrintFile }[] = [];
      for (const [index, rows] of groups.entries()) {
        if (groups.length > 1) {
          setProgress(`Gerando ${index + 1} de ${groups.length}…`);
          // Um instante para o aviso aparecer antes da conta, que trava a página.
          await new Promise((resolve) => setTimeout(resolve, 30));
        }
        const ready = new Map<NameRow, PrintItem>();
        const items: PrintItem[] = rows
          ? rows.map((row) => {
              if (!ready.has(row)) ready.set(row, pieceOf(row, project));
              return ready.get(row)!;
            })
          : [{ title, built, params: project.params }];
        await Promise.all(items.flatMap((item) => item.built.objects.flatMap((object) => object.slabs.map((slab) => slab.ready?.()))));
        const label = groups.length > 1 ? `${title} parte ${index + 1}` : title;
        files.push({ name: fileNameFor(label), file: buildStudioFile(label, items, bed, material) });
      }
      if (files.length === 1) downloadBlob(files[0].file.blob, files[0].name);
      else downloadBlob(await bundle(files.map(({ name, file }) => ({ name, blob: file.blob }))), fileNameFor(title).replace(/3mf$/, "zip"));
      rememberDownload(product.slug);
      const sum = (key: "objects" | "plates") => files.reduce((total, { file }) => total + file[key], 0);
      const [objects, plates, colors] = [sum("objects"), sum("plates"), Math.max(...files.map(({ file }) => file.colors))];
      const summary = [
        objects === 1 ? "1 objeto" : `${objects} objetos`,
        colors === 1 ? "1 cor" : `${colors} cores`,
        ...(plates > 1 ? [`${plates} placas`] : []),
        ...(files.length > 1 ? [`${files.length} arquivos num .zip`] : []),
      ].join(", ");
      const caution = files.some(({ file }) => !file.fits)
        ? ` Há peça maior que a mesa de ${bed} mm.`
        : files.some(({ file }) => !file.tower)
          ? " Não sobrou lugar para a torre de limpeza, então ela vai desligada."
          : "";
      showToast(`Arquivo gerado: ${summary}.${caution}`, caution ? "info" : "success");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Não foi possível gerar o arquivo.", "error");
    } finally {
      setDownloading(false);
      setProgress("");
    }
  }

  const isAdmin = useIsAdmin();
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

              {hasText && (
                <NamesPanel
                  text={project?.names ?? ""}
                  list={names}
                  perFile={perFile}
                  hasColor={"colorA" in model.defaults}
                  hasTeam={teams.length > 0}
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
          <MaterialSelect value={material} onChange={setMaterial} />
          <div className="st-seconds">
            <button type="button" className="st-second" disabled={waiting || priced.length === 0 || !engineReady} onClick={() => setPhoto(engineRef.current!.view())}>
              📷 Foto da peça
            </button>
            <ShareButton slug={product.slug} title={product.name} photo={Boolean(params.photo)} value={() => ({ design: project?.design, params: project?.params })} />
          </div>
          <button type="button" className="st-download" disabled={!built || built.objects.length === 0 || downloading} onClick={() => void handleDownload()}>
            {downloading ? progress || "Gerando o arquivo…" : hasText && names.total > 1 ? `⬇ Baixar ${names.total} peças com nome` : "⬇ Baixar .3mf"}
          </button>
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

  if (isLoading || incoming.status === "loading") return <p className="pz-empty">Abrindo o estúdio...</p>;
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
