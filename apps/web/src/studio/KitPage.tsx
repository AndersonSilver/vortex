import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Link, useParams } from "react-router-dom";
import { Box3, Group } from "three";
import type { PersonalizationFontDTO, PersonalizedProductDTO } from "@vortex/shared";
import { PreviewEngine } from "../components/personalizer/engine";
import { useToast } from "../components/Toast";
import { usePersonalizationFonts, usePersonalizedProducts } from "../hooks/usePersonalization";
import { downloadBlob, fileNameFor } from "../lib/three-mf";
import { useIsAdmin } from "../state/auth-store";
import { teamCrest, useOwnCrests } from "./crests";
import { DEFAULT_BED, type Design } from "./design";
import { freshChoice, KITS, kitColors, kitProject, type Kit, type KitChoice, type KitPiece } from "./kits";
import { LOOKS } from "./looks";
import { MaterialSelect, useMaterial } from "./MaterialSelect";
import { buildPreviewGroup, buildStudioFile, type PrintItem } from "./mesh";
import { buildPiece, MODELS } from "./models";
import { TEAMS } from "./models-mug";
import { QueuedThumb, requireFonts, useDesignFonts } from "./parts";
import { PhotoDialog } from "./PhotoDialog";
import { PricePanel } from "./PricePanel";
import { ShareButton } from "./ShareButton";
import { useIncoming } from "./share";
import type { Built } from "./model-kit";
import { onSculpted, sculptVersion } from "./sculptor";
import { TeamPicker } from "./TeamPicker";
import "./studio.css";

const MAX_COUNT = 30;
const MAX_NAME = 24;
const storageKey = (kit: Kit) => `vortex-studio:kit:${kit.key}`;

/** Confere uma escolha guardada ou recebida por link: só entra o que o kit conhece. */
function choiceOf(kit: Kit, value: unknown): KitChoice | null {
  const saved = value as Partial<KitChoice> | null;
  if (typeof saved?.name !== "string" || typeof saved.theme !== "string" || typeof saved.counts !== "object") return null;
  const fresh = freshChoice(kit);
  const themes = kit.by === "team" ? TEAMS.map((team) => team.label) : LOOKS.map((look) => look.key);
  const counts = saved.counts as Record<string, unknown>;
  return {
    name: saved.name.slice(0, MAX_NAME),
    theme: themes.includes(saved.theme) ? saved.theme : fresh.theme,
    colors: Object.fromEntries(Object.entries(saved.colors ?? {}).filter(([key, hex]) => /^color[ABC]$/.test(key) && /^#[0-9a-f]{6}$/i.test(String(hex)))),
    counts: Object.fromEntries(Object.entries(fresh.counts).map(([slug, count]) => [slug, Number.isInteger(counts[slug]) ? Math.min(MAX_COUNT, Math.max(0, Number(counts[slug]))) : count])),
  };
}

function loadChoice(kit: Kit): KitChoice {
  try {
    return choiceOf(kit, JSON.parse(localStorage.getItem(storageKey(kit)) ?? "null")) ?? freshChoice(kit);
  } catch {
    return freshChoice(kit);
  }
}

/** Proporção do palco: as fileiras se arrumam para a foto do kit ocupar a tela. */
const STAGE_RATIO = 1.35;

/** As peças em fileiras, como numa vitrine: as que têm corpo embaixo e as chapas penduradas em cima. */
function shelf(groups: Group[]): Group {
  const gap = 0.55;
  const sized = groups
    .map((group) => {
      const box = new Box3().setFromObject(group);
      return { group, box, width: box.max.x - box.min.x, height: box.max.y - box.min.y, deep: box.max.z - box.min.z };
    })
    .sort((one, other) => other.deep - one.deep);
  type Row = typeof sized;
  const widthOf = (row: Row) => row.reduce((sum, item) => sum + item.width, 0) + gap * (row.length - 1);
  const heightOf = (row: Row) => Math.max(...row.map((item) => item.height));
  const splits = (rest: Row): Row[][] => (rest.length === 0 ? [[]] : rest.flatMap((_, i) => splits(rest.slice(i + 1)).map((tail) => [rest.slice(0, i + 1), ...tail])));
  const bulk = (rows: Row[]) => Math.max(Math.max(...rows.map(widthOf)) / STAGE_RATIO, rows.reduce((sum, row) => sum + heightOf(row), 0) + gap * (rows.length - 1));
  const rows = splits(sized).reduce((best, next) => (bulk(next) < bulk(best) * 0.98 ? next : best));
  const all = new Group();
  let y = 0;
  for (const row of rows) {
    let x = -widthOf(row) / 2;
    for (const { group, box, width } of row) {
      group.position.x += x - box.min.x;
      group.position.y += y - box.min.y;
      group.position.z -= (box.min.z + box.max.z) / 2;
      x += width + gap;
      all.add(group);
    }
    y += heightOf(row) + gap;
  }
  return all;
}

/** Para a foto: todas as peças no chão, as altas atrás e as baixas na frente. */
function onFloor(groups: Group[]): Group {
  const gap = 0.4;
  const sized = groups
    .map((group) => ({ group, box: new Box3().setFromObject(group) }))
    .map(({ group, box }) => ({ group, box, width: box.max.x - box.min.x, height: box.max.y - box.min.y, deep: box.max.z - box.min.z }))
    .sort((one, other) => other.height - one.height);
  const total = sized.reduce((sum, item) => sum + item.width + gap, 0);
  const tallest = sized[0]?.height ?? 0;
  const rows: (typeof sized)[] = [[]];
  let used = 0;
  for (const item of sized) {
    // Só vai para a frente o que é bem mais baixo e não tapa a peça de trás.
    if (rows.length === 1 && rows[0].length && item.height < tallest * 0.55 && used > total * 0.45) rows.push([]);
    rows[rows.length - 1].push(item);
    used += item.width + gap;
  }
  const all = new Group();
  let z = 0;
  for (const row of rows) {
    let x = -(row.reduce((sum, item) => sum + item.width, 0) + gap * (row.length - 1)) / 2;
    const deep = Math.max(0, ...row.map((item) => item.deep));
    for (const { group, box, width } of row) {
      group.position.x += x - box.min.x;
      group.position.y -= box.min.y;
      group.position.z += z + deep / 2 - (box.min.z + box.max.z) / 2;
      x += width + gap;
      all.add(group);
    }
    z += deep + gap;
  }
  return all;
}

interface Made {
  piece: KitPiece;
  product: PersonalizedProductDTO;
  project: ReturnType<typeof kitProject>;
}

function KitBench({ kit, products, fonts, incoming }: { kit: Kit; incoming: unknown; products: PersonalizedProductDTO[]; fonts: PersonalizationFontDTO[] }) {
  const { showToast } = useToast();
  const isAdmin = useIsAdmin();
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
  const crest = kit.by === "team" ? (own[team.label] ?? teamCrest(team.label, team.crest)) : null;
  const settled = useDeferredValue(choice);
  const { name, theme, colors } = settled;

  // Todas as peças, marcadas ou não: a lista mostra a miniatura das que estão de fora também.
  const made = useMemo<Made[]>(
    () =>
      kit.pieces.flatMap((piece) => {
        const product = products.find((item) => item.slug === piece.slug);
        const font = product && fonts.find((item) => product.fontIds.includes(item.id));
        return product && font ? [{ piece, product, project: kitProject(kit, piece, product, font, { name: name.trim() || kit.example, theme, colors, counts: {} }, crest) }] : [];
      }),
    [kit, products, fonts, name, theme, colors, crest],
  );
  const inside = (slug: string) => (settled.counts[slug] ?? 0) > 0;
  const chosen = made.filter(({ piece }) => inside(piece.slug));
  const chosenKey = chosen.map(({ piece }) => piece.slug).join();

  const everyText = useMemo(() => ({ format: { kind: "none", size: 10 }, objects: made.flatMap(({ project }) => project.design.objects), border: { enabled: false, width: 0 } }) as unknown as Design, [made]);
  const fontTick = useDesignFonts(everyText);
  const sculptTick = useSyncExternalStore(onSculpted, sculptVersion);
  const built = useMemo(
    () =>
      chosen.flatMap(({ piece, product, project }) => {
        const piecemeal = buildPiece(MODELS[product.previewTemplate], project.design, project.params);
        return piecemeal && piecemeal.objects.length ? [{ slug: piece.slug, title: product.name, built: piecemeal, params: project.params }] : [];
      }),
    // chosenKey: `chosen` é uma lista nova a cada desenho da tela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [made, chosenKey, fontTick, sculptTick],
  );
  const isPending = (item: { built: Built }) => item.built.objects.some((object) => object.slabs.some((slab) => slab.pending?.()));
  const waiting = built.some(isPending);
  const items = useMemo<PrintItem[]>(
    () => built.flatMap(({ slug, title, built: one, params }) => Array.from({ length: settled.counts[slug] ?? 0 }, () => ({ title, built: one, params }))),
    [built, settled.counts],
  );

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [engine, setEngine] = useState<PreviewEngine | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [shown, setShown] = useState(false);
  /** As peças que já apareceram todas juntas. */
  const full = useRef<string | null>(null);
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
    // Na abertura, cada peça aparece assim que fica pronta. Depois, a vitrine só troca quando todas estão.
    if (waiting && full.current === chosenKey) return;
    const ready = built.filter((item) => !isPending(item));
    engine.show(ready.length ? shelf(ready.map((item) => buildPreviewGroup(item.built, item.params))) : null, `${kit.key}:${ready.map((item) => item.slug).join()}`, 0.12, -0.1, 0.8);
    setShown(ready.length > 0);
    if (!waiting) full.current = chosenKey;
  }, [engine, built, waiting, kit.key, chosenKey]);

  const [photo, setPhoto] = useState<{ turn: number; height: number } | null>(null);
  const photoPiece = useCallback(() => onFloor(built.map((item) => buildPreviewGroup(item.built, item.params))), [built]);

  const [downloading, setDownloading] = useState(false);
  async function handleDownload() {
    if (!items.length || downloading) return;
    setDownloading(true);
    try {
      chosen.forEach(({ project }) => requireFonts(project.design));
      await Promise.all(items.flatMap((item) => item.built.objects.flatMap((object) => object.slabs.map((slab) => slab.ready?.()))));
      const title = `${kit.name} ${name.trim()}`.trim();
      const file = buildStudioFile(title, items, DEFAULT_BED, material);
      downloadBlob(file.blob, fileNameFor(title));
      showToast(`Kit gerado: ${file.objects} objetos em ${file.plates} ${file.plates === 1 ? "placa" : "placas"}.`, "success");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Não foi possível gerar o arquivo.", "error");
    } finally {
      setDownloading(false);
    }
  }

  const total = items.length;
  const palette = kitColors(kit, choice);
  const setCount = (slug: string, count: number) => change({ counts: { ...choice.counts, [slug]: Math.min(MAX_COUNT, Math.max(0, count)) } });

  return (
    <div className="st-page">
      <Link to="/personalizados" className="st-back">
        ← Modelos
      </Link>
      <div className="st-stage" ref={stageRef}>
        <canvas ref={canvasRef} role="img" aria-label={`Prévia 3D do ${kit.name}`} />
        {webglFailed && <p className="st-stage-note">Este navegador não abriu a prévia 3D. O arquivo ainda pode ser gerado.</p>}
        {waiting && (
          <span className={shown ? "st-chip st-chip-busy" : "st-stage-note"} role="status">
            Montando o kit…
          </span>
        )}
        <span className="st-chip st-chip-hint">Arraste para girar</span>
      </div>

      <aside className="st-panel">
        <header className="st-panel-head">
          <span>Kit pronto</span>
          <h1>{kit.name}</h1>
        </header>
        <div className="st-panel-body">
          <p className="st-muted st-kit-lead">{kit.description}</p>
          <label className="st-kit-name">
            Nome em todas as peças
            <input type="text" value={choice.name} maxLength={MAX_NAME} placeholder={kit.example} onChange={(event) => change({ name: event.target.value })} />
          </label>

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

          <ul className="st-kit-pieces" aria-label="Peças do kit">
            {made.map(({ piece, product, project }) => {
              const count = choice.counts[piece.slug] ?? 0;
              return (
                <li key={piece.slug} className={count ? "" : "off"}>
                  <div className="st-kit-thumb">
                    <QueuedThumb model={MODELS[product.previewTemplate]} design={project.design} params={project.params} />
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
                    <button type="button" aria-label={`Mais ${product.name}`} disabled={count === MAX_COUNT} onClick={() => setCount(piece.slug, count + 1)}>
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
            <ShareButton slug={`kit/${kit.key}`} title={kit.name} value={() => choice} />
          </div>
          <button type="button" className="st-download" disabled={!total || downloading} onClick={() => void handleDownload()}>
            {downloading ? "Gerando o arquivo…" : `⬇ Baixar kit (${total} ${total === 1 ? "peça" : "peças"})`}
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
  if (!products || !fonts || incoming.status === "loading") return <p className="pz-empty">Abrindo o kit...</p>;
  return <KitBench key={incoming.status === "ready" ? incoming.key : kit.key} incoming={incoming.status === "ready" ? incoming.value : null} kit={kit} products={products} fonts={fonts} />;
}
