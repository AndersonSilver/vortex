import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { PreviewEngine } from "../../components/personalizer/engine";
import { usePersonalizedProducts } from "../../hooks/usePersonalization";
import { THUMB, useDelivery, useMaking, useFirst, usePrice } from "../../studio/account";
import { shelf } from "../../studio/arrange";
import { cutoutOf, poseOf } from "../../studio/catalog";
import type { Design } from "../../studio/design";
import { MakingBar } from "../../studio/MakingBar";
import { MaterialSelect, useMaterial } from "../../studio/MaterialSelect";
import { buildPreviewGroup } from "../../studio/mesh";
import { buildPiece, MODELS, pieceSize } from "../../studio/models";
import { fontsIn, QueuedThumb, useDesignFonts } from "../../studio/parts";
import { usePageTitle } from "../../lib/page-title";
import { READY, readyProject, type ReadyPack } from "../../studio/ready";
import { PriceNote } from "../../studio/PriceNote";
import { Sculpting, useCurtain, useOpening } from "../../studio/Sculpting";
import { onSculpted, sculptVersion } from "../../studio/sculptor";
import { pieceCount } from "../../studio/pack-piece";
import "../../studio/studio.css";
import { ZoomBar } from "../../studio/ZoomBar";

const mm = (value: number) => (Math.round(value * 10) / 10).toString().replace(".", ",");

function PackBench({ pack }: { pack: ReadyPack }) {
  const navigate = useNavigate();
  const { data: products = [] } = usePersonalizedProducts();
  const slug = `pronto/${pack.slug}`;
  const deliver = useDelivery();
  usePageTitle(pack.name);
  const making = useMaking();
  const first = useFirst(slug);
  const cost = usePrice(slug);
  const price = first ? " · grátis" : cost;
  const [material, setMaterial] = useMaterial();
  const parts = useMemo(() => pack.pieces.map((piece) => ({ piece, model: MODELS[piece.template], project: readyProject(piece) })), [pack]);
  const everyText = useMemo(() => ({ format: { kind: "square", size: 10 }, objects: parts.flatMap(({ project }) => project.design.objects), border: { enabled: false, width: 0 } }) as Design, [parts]);
  const fontTick = useDesignFonts(everyText);
  const raised = useCurtain(fontsIn(everyText, fontTick));
  const sculptTick = useSyncExternalStore(onSculpted, sculptVersion);
  const built = useMemo(
    () => (raised ? parts : []).flatMap(({ piece, model, project }) => {
      const one = buildPiece(model, project.design, project.params);
      return one?.objects.length ? [{ piece, model, params: project.params, built: one }] : [];
    }),
    // fontTick e sculptTick: chegou letra ou malha nova.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [parts, fontTick, sculptTick, raised],
  );
  const slabs = built.flatMap((item) => item.built.objects.flatMap((object) => object.slabs));
  const waiting = slabs.some((slab) => slab.pending?.());

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [engine, setEngine] = useState<PreviewEngine | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const { open, pose, curtain } = useOpening();
  useEffect(() => {
    if (!stageRef.current || !canvasRef.current) return;
    let made: PreviewEngine;
    try {
      made = new PreviewEngine(stageRef.current, canvasRef.current);
    } catch {
      setWebglFailed(true);
      return;
    }
    setEngine(made);
    return () => {
      made.dispose();
      setEngine(null);
    };
  }, []);
  useEffect(() => {
    if (!engine) return;
    for (const slab of slabs) slab.order?.();
    if (waiting) return;
    const groups = built.map((item) => buildPreviewGroup(item.built, item.params));
    const [only] = built;
    if (built.length === 1) engine.show(groups[0], pack.slug, only.built.view?.elevation ?? only.model.elevation ?? 0.16, only.built.view?.azimuth ?? only.model.azimuth);
    else engine.show(groups.length ? shelf(groups) : null, pack.slug, 0.12, -0.1, 0.8);
    if (groups.length) pose(engine);
    // `slabs` e `waiting` saem de `built`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, built, waiting, pack.slug]);

  /** Sem WebGL a prévia não é esculpida aqui; quem faz o arquivo é o servidor. */
  const generating = (!open || waiting) && !webglFailed;
  const [busy, setBusy] = useState(false);
  async function download() {
    if (busy) return;
    setBusy(true);
    await deliver({ slug, recipe: { pack: pack.slug }, material, thumb: () => engine?.snapshot(...THUMB) ?? null, title: pack.name, portrait: () => engine?.portrait()?.image, first });
    setBusy(false);
  }

  const count = pieceCount(pack);
  const notes = [...new Set(built.flatMap(({ model, built: one }) => [...(one.notes ?? []), ...model.printNotes]))];
  return (
    <div className="st-page">
      <Link to="/colecoes" className="st-back">
        ← Coleções
      </Link>
      <div className="st-stage" ref={stageRef}>
        <canvas ref={canvasRef} role="img" aria-label={`Prévia 3D de ${pack.name}`} />
        {webglFailed && <p className="st-stage-note">Este navegador não abriu a prévia 3D. O arquivo ainda pode ser gerado.</p>}
        {!webglFailed && <Sculpting ready={raised && !waiting} {...curtain} piece={poseOf(`colecao-${pack.slug}`) ?? cutoutOf(pack.slug)} landing />}
        <span className="st-chip st-chip-hint">Arraste para girar</span>
        {!webglFailed && <ZoomBar engine={engine} />}
      </div>
      <aside className="st-panel">
        <header className="st-panel-head">
          <span>Coleção pronta para imprimir</span>
          <h1>{pack.name}</h1>
        </header>
        <div className="st-panel-body">
          <p className="st-muted st-kit-lead">{pack.description}</p>
          <h2 className="st-color-label">{count === 1 ? "O que vem" : `O que vem: ${count} peças`}</h2>
          <ul className="rd-pieces">
            {parts.map(({ piece, model, project }) => {
              const product = products.find((item) => item.previewTemplate === piece.template);
              const one = built.find((item) => item.piece === piece)?.built;
              const size = one && !one.objects[0].slabs[0]?.pending?.() ? pieceSize(one) : null;
              return (
                <li key={piece.title}>
                  {raised ? <QueuedThumb model={model} design={project.design} params={project.params} /> : <svg className="st-thumb" aria-hidden="true" />}
                  <span>
                    {(piece.count ?? 1) > 1 && `${piece.count} × `}
                    {piece.title}
                    {size && (
                      <small className="st-muted">
                        <br />
                        {mm(size.width)} × {mm(size.height)} × {mm(size.depth)} mm
                      </small>
                    )}
                  </span>
                  {product && (
                    <button type="button" className="st-mini" aria-label={`Personalizar ${piece.title}`} onClick={() => navigate(`/personalizados/${product.slug}`, { state: { project } })}>
                      Personalizar
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          <details className="st-group">
            <summary>Como imprimir</summary>
            <ul className="st-notes">
              {notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
              <li>O arquivo já sai com cada peça na posição de imprimir.</li>
            </ul>
          </details>
        </div>
        <footer className="st-panel-foot">
          <MaterialSelect value={material} onChange={setMaterial} />
          <PriceNote slug={slug} />
          <button type="button" className={busy ? "st-download making" : "st-download"} disabled={busy || built.length === 0 || generating} onClick={() => void download()}>
            {busy && <MakingBar />}
            {busy ? making : generating ? "Gerando…" : `⬇ Baixar .3mf${price}`}
          </button>
        </footer>
      </aside>
    </div>
  );
}

export default function CollectionPage() {
  const { slug } = useParams();
  const pack = READY.find((item) => item.slug === slug);
  if (!pack) {
    return (
      <p className="pz-empty">
        Não encontramos esta coleção. <Link to="/colecoes">Ver as coleções</Link>
      </p>
    );
  }
  return <PackBench key={pack.slug} pack={pack} />;
}
