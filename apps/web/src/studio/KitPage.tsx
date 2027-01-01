import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Link, useParams } from "react-router-dom";
import type { PersonalizationFontDTO, PersonalizedProductDTO } from "@vortex/shared";
import { Waiting } from "../components/PageGuard";
import { PreviewEngine } from "../components/personalizer/engine";
import { usePersonalizationFonts, usePersonalizedProducts } from "../hooks/usePersonalization";
import { useIsAdmin } from "../state/auth-store";
import { MakingBar } from "./MakingBar";
import { THUMB, useDelivery, useMaking, usePrice } from "./account";
import { onFloor, shelf } from "./arrange";
import { ownCrestOf, teamCrest, useOwnCrests } from "./crests";
import { DEFAULT_BED, type Design } from "./design";
import { KIT_LINES, KITS, type Kit } from "./kit-list";
import { choiceOf, classOf, freshChoice, kitColors, kitParts, MAX_CLASS, MAX_NAME, maxCount, type KitChoice } from "./kits";
import { LOOKS } from "./looks";
import { MaterialSelect, useMaterial } from "./MaterialSelect";
import { buildPreviewGroup, type PrintItem } from "./mesh";
import { buildPiece, MODELS } from "./models";
import { TEAMS } from "./models-mug";
import { ClassList } from "./ClassList";
import { MAX_PIECES } from "./names";
import { fontsIn, QueuedThumb, useDesignFonts } from "./parts";
import { PhotoDialog } from "./PhotoDialog";
import { PricePanel } from "./PricePanel";
import { ShareButton } from "./ShareButton";
import { useIncoming } from "./share";
import type { Built } from "./model-kit";
import { usePageTitle } from "../lib/page-title";
import { PriceNote } from "./PriceNote";
import { RemakingCard, Sculpting, useCurtain, useOpening, useRemaking } from "./Sculpting";
import { isCarving, onSculpted, sculptVersion } from "./sculptor";
import { cutoutOf } from "./catalog";
import { TeamPicker } from "./TeamPicker";
import "./studio.css";
import { ZoomBar } from "./ZoomBar";

const storageKey = (kit: Kit) => `vortex-studio:kit:${kit.key}`;

function loadChoice(kit: Kit): KitChoice {
  try {
    return choiceOf(kit, JSON.parse(localStorage.getItem(storageKey(kit)) ?? "null")) ?? freshChoice(kit);
  } catch {
    return freshChoice(kit);
  }
}

function KitBench({ kit, products, fonts, incoming }: { kit: Kit; incoming: unknown; products: PersonalizedProductDTO[]; fonts: PersonalizationFontDTO[] }) {
  usePageTitle(kit.name);
  const isAdmin = useIsAdmin();
  const slug = `kit/${kit.key}`;
  const deliver = useDelivery();
  const making = useMaking();
  const price = usePrice(slug);
  const own = useOwnCrests();
  const [choice, setChoice] = useState(() => choiceOf(kit, incoming) ?? loadChoice(kit));
  const [material, setMaterial] = useMaterial();
  const change = (next: Partial<KitChoice>) => setChoice((current) => ({ ...current, ...next }));

  useEffect(() => {
    try {
      localStorage.setItem(storageKey(kit), JSON.stringify(choice));
    } catch {
      // Sem espaço no navegador: o kit continua na tela, só não fica guardado.
    }
  }, [kit, choice]);

  const team = TEAMS.find((item) => item.label === choice.theme) ?? TEAMS[0];
  // `teamCrest` devolve um objeto novo a cada chamada, e escudo novo refaz todas as peças.
  const crest = useMemo(() => (kit.by === "team" ? (own[team.label] ?? teamCrest(team.label, team.crest)) : null), [kit, own, team]);
  const settled = useDeferredValue(choice);
  const { theme, colors, lines } = settled;
  const people = useMemo(() => (kit.list ? classOf(settled.names ?? "") : null), [kit, settled.names]);
  /** De quem são as peças na tela, num kit de lista. */
  const [at, setAt] = useState(0);
  const seen = people ? Math.min(at, Math.max(0, people.rows.length - 1)) : 0;
  const name = people ? (people.rows[seen]?.name ?? kit.example) : settled.name;

  // Todas as peças, marcadas ou não: a lista mostra a miniatura das que estão de fora também.
  const made = useMemo(() => kitParts(kit, { name, theme, colors, lines }, crest, products, fonts), [kit, products, fonts, name, theme, colors, lines, crest]);
  const inside = (slug: string) => (settled.counts[slug] ?? 0) > 0;
  const chosen = made.filter(({ piece }) => inside(piece.slug));
  const chosenKey = chosen.map(({ piece }) => piece.slug).join();

  const everyText = useMemo(() => ({ format: { kind: "none", size: 10 }, objects: made.flatMap(({ project }) => project.design.objects), border: { enabled: false, width: 0 } }) as unknown as Design, [made]);
  const fontTick = useDesignFonts(everyText);
  const raised = useCurtain(fontsIn(everyText, fontTick));
  const sculptTick = useSyncExternalStore(onSculpted, sculptVersion);
  /** Na abertura as peças são montadas uma por vez, para a tela respirar entre elas. Depois, todas de uma vez. */
  const [step, setStep] = useState(1);
  const left = step < chosen.length;
  useEffect(() => {
    if (!raised || !left) return;
    const timer = setTimeout(() => setStep((now) => now + 1), 60);
    return () => clearTimeout(timer);
  }, [raised, left, step]);
  const opening = useRef(true);
  if (raised && !left) opening.current = false;
  const upTo = !raised ? 0 : opening.current ? step : Infinity;
  const count = Math.min(upTo, chosen.length);
  const built = useMemo(
    () =>
      chosen.slice(0, count).flatMap(({ piece, product, project }) => {
        const piecemeal = buildPiece(MODELS[product.previewTemplate], project.design, project.params);
        return piecemeal && piecemeal.objects.length ? [{ slug: piece.slug, title: product.name, built: piecemeal, params: project.params }] : [];
      }),
    // chosenKey: `chosen` é uma lista nova a cada desenho da tela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [made, chosenKey, fontTick, sculptTick, count],
  );
  const isPending = (item: { built: Built }) => item.built.objects.some((object) => object.slabs.some((slab) => slab.pending?.()));
  const waiting = upTo < chosen.length || built.some(isPending);
  const items = useMemo<PrintItem[]>(
    () => built.flatMap(({ slug, title, built: one, params }) => Array.from({ length: settled.counts[slug] ?? 0 }, () => ({ title, built: one, params }))),
    [built, settled.counts],
  );

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [engine, setEngine] = useState<PreviewEngine | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [shown, setShown] = useState(false);
  const carving = useSyncExternalStore(onSculpted, isCarving);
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
    for (const item of built) for (const object of item.built.objects) for (const slab of object.slabs) slab.order?.();
    // A vitrine só troca quando todas as peças estão prontas. Até lá fica a anterior ou, na abertura, o carregamento.
    if (waiting) return;
    engine.show(built.length ? shelf(built.map((item) => buildPreviewGroup(item.built, item.params))) : null, `${kit.key}:${built.map((item) => item.slug).join()}`, 0.12, -0.1, 0.8);
    if (built.length) pose(engine);
    setShown(built.length > 0);
  }, [engine, built, waiting, kit.key, chosenKey]);

  const [photo, setPhoto] = useState<{ turn: number; height: number } | null>(null);
  const photoPiece = useCallback(() => onFloor(built.map((item) => buildPreviewGroup(item.built, item.params))), [built]);

  const [downloading, setDownloading] = useState(false);
  const remaking = carving && shown && !webglFailed;
  const redo = useRemaking(remaking);
  /** Sem WebGL a prévia não é esculpida aqui; quem faz o arquivo é o servidor. */
  const generating = (!open || waiting || redo.busy) && !webglFailed;
  async function handleDownload() {
    if (!items.length || downloading) return;
    setDownloading(true);
    try {
      const own = kit.by === "team" ? ownCrestOf(team.label) : undefined;
      await deliver({
        slug,
        recipe: { ...(kit.list ? { name: "", names: settled.names } : { name: settled.name.trim() }), theme, colors, lines, counts: settled.counts, ...(own ? { crest: own } : {}) },
        material,
        thumb: () => engine?.snapshot(...THUMB) ?? null,
        title: kit.name,
        portrait: () => engine?.portrait()?.image,
      });
    } finally {
      setDownloading(false);
    }
  }

  const total = items.length * (people?.total ?? 1);
  const excess = total > MAX_PIECES;
  const palette = kitColors(kit, choice);
  const setCount = (slug: string, count: number) => change({ counts: { ...choice.counts, [slug]: Math.min(maxCount(kit), Math.max(0, count)) } });

  return (
    <div className="st-page">
      <Link to="/personalizados" className="st-back">
        ← Modelos
      </Link>
      <div className={remaking ? "st-stage remaking" : "st-stage"} ref={stageRef}>
        <canvas ref={canvasRef} role="img" aria-label={`Prévia 3D do ${kit.name}`} />
        {webglFailed && <p className="st-stage-note">Este navegador não abriu a prévia 3D. O arquivo ainda pode ser gerado.</p>}
        {!webglFailed && <Sculpting ready={(raised && !waiting) || shown} share={Math.min(1, upTo / Math.max(1, chosen.length))} {...curtain} piece={cutoutOf(`kit-${kit.key}`)} />}
        <RemakingCard card={redo.card} />
        <span className="st-chip st-chip-hint">Arraste para girar</span>
        {!webglFailed && <ZoomBar engine={engine} />}
      </div>

      <aside className="st-panel">
        <header className="st-panel-head">
          <span>Kit pronto</span>
          <h1>{kit.name}</h1>
        </header>
        <div className="st-panel-body">
          <p className="st-muted st-kit-lead">{kit.description}</p>
          {people ? (
            <ClassList text={choice.names ?? ""} list={people} limit={MAX_CLASS} at={seen} onPick={setAt} onChange={(names) => change({ names })} />
          ) : (
            <label className="st-kit-name">
              Nome em todas as peças
              <input type="text" value={choice.name} maxLength={MAX_NAME} placeholder={kit.example} onChange={(event) => change({ name: event.target.value })} />
            </label>
          )}

          {kit.asks && (
            <div className="st-kit-lines">
              {kit.asks.map((key) => {
                const { label, placeholder, max, type } = KIT_LINES[key];
                return (
                  <label key={key} className="st-kit-name">
                    {label}
                    <input type={type} value={choice.lines?.[key] ?? ""} maxLength={max} placeholder={placeholder} autoComplete="off" onChange={(event) => change({ lines: { ...choice.lines, [key]: event.target.value } })} />
                  </label>
                );
              })}
            </div>
          )}

          <details className="st-group" open>
            <summary>{kit.by === "team" ? "Time" : "Estilo"}</summary>
            {kit.by === "team" ? (
              <TeamPicker
                field={{ kind: "palettes", key: "team", label: "Time ou tema", hint: "Troca as cores e o escudo do kit inteiro.", options: TEAMS }}
                params={{ team: choice.theme }}
                compact
                onPick={(changes) => typeof changes.team === "string" && change({ theme: changes.team, colors: {} })}
              />
            ) : (
              <div className="st-kit-looks">
                {LOOKS.map((look) => (
                  <button key={look.key} type="button" className={look.key === choice.theme ? "active" : ""} aria-pressed={look.key === choice.theme} onClick={() => change({ theme: look.key, colors: {} })}>
                    <i style={{ background: `linear-gradient(120deg, ${look.colors.a} 0 50%, ${look.colors.p} 50% 75%, ${look.colors.b} 75%)` }} />
                    {look.label}
                  </button>
                ))}
              </div>
            )}
            <div className="st-kit-colors">
              {(["colorA", "colorB", "colorC"] as const).map((key, index) => (
                <label key={key}>
                  <input type="color" value={palette[key]} onChange={(event) => change({ colors: { ...choice.colors, [key]: event.target.value.toUpperCase() } })} />
                  {["Peça", "Letras", "Fundo"][index]}
                </label>
              ))}
              {Object.keys(choice.colors).length > 0 && (
                <button type="button" className="st-mini" onClick={() => change({ colors: {} })}>
                  Cores do {kit.by === "team" ? "time" : "estilo"}
                </button>
              )}
            </div>
          </details>

          {people && <h2 className="st-color-label">Para cada nome</h2>}
          <ul className="st-kit-pieces" aria-label="Peças do kit">
            {made.map(({ piece, product, project }) => {
              const count = choice.counts[piece.slug] ?? 0;
              return (
                <li key={piece.slug} className={count ? "" : "off"}>
                  <div className="st-kit-thumb">
                    {upTo === Infinity ? <QueuedThumb model={MODELS[product.previewTemplate]} design={project.design} params={project.params} /> : <svg className="st-thumb" aria-hidden="true" />}
                  </div>
                  <div>
                    <strong>{product.name}</strong>
                    <Link to={`/personalizados/${piece.slug}`} state={{ project, from: "" }}>
                      Ajustar só esta
                    </Link>
                  </div>
                  <div className="st-kit-count">
                    <button type="button" aria-label={`Menos ${product.name}`} disabled={count === 0} onClick={() => setCount(piece.slug, count - 1)}>
                      −
                    </button>
                    <output>{count}</output>
                    <button type="button" aria-label={`Mais ${product.name}`} disabled={count === maxCount(kit)} onClick={() => setCount(piece.slug, count + 1)}>
                      +
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          {isAdmin && <PricePanel items={items} bed={DEFAULT_BED} material={material} busy={waiting} />}
        </div>
        <footer className="st-panel-foot">
          <MaterialSelect value={material} onChange={setMaterial} />
          <div className="st-seconds">
            <button type="button" className="st-second" disabled={waiting || !built.length || !engine} onClick={() => setPhoto(engine!.view())}>
              📷 Foto do kit
            </button>
            <ShareButton slug={slug} title={kit.name} value={() => ({ ...choice, names: undefined, lines: { ...choice.lines, phone: "" } })} />
          </div>
          {excess && <p className="st-warning">{`São ${total} peças, e cabem ${MAX_PIECES} por vez. Tire um modelo ou divida a lista.`}</p>}
          <PriceNote slug={slug} />
          <button type="button" className={downloading ? "st-download making" : "st-download"} disabled={!total || excess || downloading || generating} onClick={() => void handleDownload()}>
            {downloading && <MakingBar />}
            {downloading ? making : people && !people.total ? "Cole a lista para baixar" : generating ? "Gerando…" : `⬇ Baixar kit (${total} ${total === 1 ? "peça" : "peças"})${price}`}
          </button>
        </footer>
      </aside>
      {photo && <PhotoDialog title={`${kit.name} ${name}`} piece={photoPiece} view={photo} onClose={() => setPhoto(null)} />}
    </div>
  );
}

/** Página de um kit: um nome e um tema, várias peças, um arquivo. */
export default function KitPage() {
  const { kit: key } = useParams();
  const kit = KITS.find((item) => item.key === key);
  const { data: products, isError } = usePersonalizedProducts();
  const { data: fonts } = usePersonalizationFonts();
  const incoming = useIncoming(`kit/${key}`);
  if (!kit || isError) {
    return (
      <p className="pz-empty">
        Não encontramos este kit. <Link to="/personalizados">Ver os modelos</Link>
      </p>
    );
  }
  if (!products || !fonts || incoming.status === "loading") return <Waiting>Abrindo o kit...</Waiting>;
  return <KitBench key={incoming.status === "ready" ? incoming.key : kit.key} incoming={incoming.status === "ready" ? incoming.value : null} kit={kit} products={products} fonts={fonts} />;
}
