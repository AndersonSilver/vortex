import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PersonalizationFontDTO } from "@vortex/shared";
import { useToast } from "../components/Toast";
import {
  describeObject,
  designRegion,
  ensureFont,
  FORMAT_KINDS,
  formatOutline,
  loadSavedDesigns,
  localBounds,
  localOutline,
  newId,
  PRESETS,
  storeSavedDesigns,
  svgToPolys,
  type Design,
  type DesignObject,
  type SavedDesign,
} from "./design";
import { boundsOf, offset, SHAPE_LABELS, subtract, thinParts, toSvgPath, type ShapeKind } from "./geometry";
import { ICONS } from "./icons";
import { DesignThumb, useDesignFonts } from "./parts";
import type { StringArtParams } from "./string-art";

/** Mesa da impressora, em mm. É o espaço em que o desenho precisa caber. */
const BED = 180;
/** Mais fino que isto não sai direito com bico 0,4 (dois filetes). */
const MIN_LINE = 0.8;
const OBJECT_SHAPES: ShapeKind[] = ["circle", "heart", "star", "square", "rectangle", "triangle", "hexagon", "diamond"];
const BED_COLORS = ["#E3E7F1", "#FFFFFF", "#C9CEDB", "#2A2A40", "#F3E9DC"];

interface EditorProps {
  initial: Design;
  fonts: PersonalizationFontDTO[];
  /** Ajustes da bancada, para a mesa mostrar a moldura e os fios como eles vão sair. */
  params: StringArtParams;
  onCancel: () => void;
  onUse: (design: Design) => void;
}

type DragMode = "move" | "scale" | "rotate";

interface Drag {
  mode: DragMode;
  id: string;
  /** Onde o ponteiro estava ao começar, em mm na mesa. */
  from: [number, number];
  object: DesignObject;
  moved: boolean;
}

const round1 = (value: number) => Math.round(value * 10) / 10;

/**
 * Editor do desenho: a tela em que se monta, em 2D, o que vai dentro da moldura. O que sai
 * daqui é um Design; a bancada é que transforma em peça.
 */
export function DesignEditor({ initial, fonts, params, onCancel, onUse }: EditorProps) {
  const { showToast } = useToast();

  // Histórico para desfazer e refazer. `draft` é o estado no meio de um arrasto, antes de valer.
  const [history, setHistory] = useState<{ stack: Design[]; index: number }>({ stack: [initial], index: 0 });
  const [draft, setDraft] = useState<Design | null>(null);
  const committed = history.stack[history.index];
  const design = draft ?? committed;
  /** Última edição de campo: digitar no mesmo campo emenda a mesma entrada do histórico. */
  const lastEdit = useRef("");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [showGrid, setShowGrid] = useState(true);
  const [bedColor, setBedColor] = useState(BED_COLORS[0]);
  const [showThin, setShowThin] = useState(true);
  const [popover, setPopover] = useState<"shapes" | "icons" | "bed" | null>(null);
  const [tab, setTab] = useState<"presets" | "mine">("presets");
  const [saved, setSaved] = useState<SavedDesign[]>(loadSavedDesigns);

  const svgRef = useRef<SVGSVGElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const drag = useRef<Drag | null>(null);
  const [pixelsPerMm, setPixelsPerMm] = useState(3);

  const fontTick = useDesignFonts(design);
  const selected = design.objects.find((object) => object.id === selectedId) ?? null;
  const defaultFont = fonts[0];

  const commit = useCallback((next: Design, editKey = "") => {
    setHistory((prev) => {
      // Mesmo campo do mesmo objeto, em sequência: substitui em vez de empilhar cada tecla.
      if (editKey && editKey === lastEdit.current && prev.index > 0) {
        const stack = prev.stack.slice(0, prev.index + 1);
        stack[prev.index] = next;
        return { stack, index: prev.index };
      }
      const stack = [...prev.stack.slice(0, prev.index + 1), next].slice(-80);
      return { stack, index: stack.length - 1 };
    });
    lastEdit.current = editKey;
  }, []);

  const undo = useCallback(() => {
    lastEdit.current = "";
    setHistory((prev) => ({ ...prev, index: Math.max(0, prev.index - 1) }));
  }, []);
  const redo = useCallback(() => {
    lastEdit.current = "";
    setHistory((prev) => ({ ...prev, index: Math.min(prev.stack.length - 1, prev.index + 1) }));
  }, []);

  const patchObject = useCallback(
    (id: string, changes: Partial<DesignObject>, field: string) => {
      commit(
        {
          ...committed,
          objects: committed.objects.map((object) =>
            object.id === id ? ({ ...object, ...changes } as DesignObject) : object,
          ),
        },
        `${id}:${field}`,
      );
    },
    [commit, committed],
  );

  function addObject(object: DesignObject) {
    commit({ ...committed, objects: [...committed.objects, object] });
    setSelectedId(object.id);
    setPopover(null);
  }

  const removeObject = useCallback(
    (id: string) => {
      commit({ ...committed, objects: committed.objects.filter((object) => object.id !== id) });
      setSelectedId(null);
    },
    [commit, committed],
  );

  function duplicateObject(object: DesignObject) {
    addObject({ ...object, id: newId(), x: object.x + 6, y: object.y - 6 });
  }

  /** Sobe ou desce o objeto na pilha de camadas. */
  function reorder(id: string, direction: 1 | -1) {
    const index = committed.objects.findIndex((object) => object.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= committed.objects.length) return;
    const objects = [...committed.objects];
    [objects[index], objects[target]] = [objects[target], objects[index]];
    commit({ ...committed, objects });
  }

  function addText() {
    if (!defaultFont) {
      showToast("Cadastre uma fonte em Personalizados > Fontes.", "error");
      return;
    }
    addObject({
      id: newId(),
      kind: "text",
      text: "Texto",
      fontUrl: defaultFont.fileUrl,
      fontName: defaultFont.name,
      x: 0,
      y: 0,
      rotation: 0,
      size: 20,
    });
  }

  async function importSvg(file: File | undefined) {
    if (!file) return;
    try {
      const polys = svgToPolys(await file.text());
      addObject({ id: newId(), kind: "svg", name: file.name.replace(/\.svg$/i, ""), polys, x: 0, y: 0, rotation: 0, size: 60 });
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Não consegui ler esse arquivo.", "error");
    }
  }

  async function changeFont(object: DesignObject, font: PersonalizationFontDTO) {
    // Espera a fonte chegar antes de trocar, senão o texto some da mesa por um instante.
    await ensureFont(font.fileUrl).catch(() => undefined);
    patchObject(object.id, { fontUrl: font.fileUrl, fontName: font.name }, "font");
  }

  // ---- Mesa ----

  const view = (BED * 1.3) / zoom;

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const measure = () => {
      const box = svg.getBoundingClientRect();
      setPixelsPerMm(Math.min(box.width, box.height) / view || 3);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(svg);
    return () => observer.disconnect();
  }, [view]);

  /** Posição do ponteiro em mm na mesa, com y para cima. */
  function pointOf(event: { clientX: number; clientY: number }): [number, number] {
    const svg = svgRef.current!;
    const matrix = svg.getScreenCTM();
    if (!matrix) return [0, 0];
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    return [point.x, -point.y];
  }

  function startDrag(event: React.PointerEvent, object: DesignObject, mode: DragMode) {
    event.stopPropagation();
    setSelectedId(object.id);
    setPopover(null);
    drag.current = { mode, id: object.id, from: pointOf(event), object, moved: false };
    svgRef.current?.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: React.PointerEvent) {
    const current = drag.current;
    if (!current) return;
    const [px, py] = pointOf(event);
    const { object, from } = current;
    let changes: Partial<DesignObject>;
    if (current.mode === "move") {
      changes = { x: round1(object.x + px - from[0]), y: round1(object.y + py - from[1]) };
    } else if (current.mode === "scale") {
      const before = Math.hypot(from[0] - object.x, from[1] - object.y) || 1;
      const now = Math.hypot(px - object.x, py - object.y);
      changes = { size: round1(Math.min(400, Math.max(2, (object.size * now) / before))) };
    } else {
      const before = Math.atan2(from[1] - object.y, from[0] - object.x);
      const now = Math.atan2(py - object.y, px - object.x);
      let rotation = object.rotation + ((now - before) * 180) / Math.PI;
      // Com Shift, gira de 15 em 15 graus.
      if (event.shiftKey) rotation = Math.round(rotation / 15) * 15;
      changes = { rotation: Math.round(((rotation % 360) + 360) % 360) };
    }
    current.moved = true;
    setDraft({
      ...committed,
      objects: committed.objects.map((item) => (item.id === current.id ? ({ ...item, ...changes } as DesignObject) : item)),
    });
  }

  function onPointerUp(event: React.PointerEvent) {
    const current = drag.current;
    drag.current = null;
    svgRef.current?.releasePointerCapture(event.pointerId);
    if (current?.moved && draft) commit(draft);
    setDraft(null);
  }

  // Atalhos de teclado. Não valem enquanto se digita num campo.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") {
        event.preventDefault();
        redo();
        return;
      }
      if (typing) return;
      if (event.key === "Escape") {
        setSelectedId(null);
        setPopover(null);
        return;
      }
      const object = committed.objects.find((item) => item.id === selectedId);
      if (!object) return;
      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        removeObject(object.id);
        return;
      }
      const step = event.shiftKey ? 5 : 1;
      const moves: Record<string, [number, number]> = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, step],
        ArrowDown: [0, -step],
      };
      const move = moves[event.key];
      if (move) {
        event.preventDefault();
        patchObject(object.id, { x: round1(object.x + move[0]), y: round1(object.y + move[1]) }, "nudge");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [committed, selectedId, undo, redo, removeObject, patchObject]);

  // ---- O que a mesa desenha ----

  const scene = useMemo(() => {
    const outline = formatOutline(design);
    const inner = offset(outline, -Math.min(params.frameWidth, design.format.size / 4));
    const region = designRegion(design);
    const innerBounds = boundsOf(inner);
    const strings: number[] = [];
    if (innerBounds) {
      const reach = Math.floor(innerBounds.maxX / params.stringSpacing);
      for (let k = -reach; k <= reach; k++) strings.push(k * params.stringSpacing);
    }
    return {
      frame: toSvgPath(subtract(outline, inner)),
      inner: toSvgPath(inner),
      innerBounds,
      strings,
      border: design.border.enabled ? toSvgPath(offset(region, design.border.width)) : "",
      region,
    };
    // fontTick: os contornos de texto só existem depois que a fonte chega.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [design, params.frameWidth, params.stringSpacing, fontTick]);

  // Linha fina é conta pesada; só roda com o arrasto parado.
  const thin = useMemo(
    () => (showThin && !draft ? thinParts(scene.region, MIN_LINE) : []),
    [showThin, draft, scene.region],
  );

  const localPaths = useRef(new Map<string, string>());
  function pathOf(object: DesignObject): string {
    const key =
      object.kind === "text"
        ? `t|${object.fontUrl}|${object.text}|${fontTick}`
        : object.kind === "shape"
          ? `s|${object.shape}`
          : object.kind === "icon"
            ? `i|${object.icon}`
            : `v|${object.id}`;
    let path = localPaths.current.get(key);
    if (path === undefined) {
      path = toSvgPath(localOutline(object));
      localPaths.current.set(key, path);
    }
    return path;
  }

  const handle = 6 / pixelsPerMm;
  const selectedBounds = selected ? localBounds(selected) : null;

  function saveAsModel() {
    const name = window.prompt("Nome do modelo:", describeObject(committed.objects[0] ?? ({ kind: "shape" } as DesignObject)));
    if (!name?.trim()) return;
    const next = [{ id: newId(), name: name.trim(), design: committed }, ...saved];
    setSaved(next);
    storeSavedDesigns(next);
    setTab("mine");
    showToast("Modelo salvo neste navegador.", "success");
  }

  function deleteSaved(id: string) {
    const next = saved.filter((item) => item.id !== id);
    setSaved(next);
    storeSavedDesigns(next);
  }

  /** Aplica um modelo, com ids novos para não colidir com o que já estava selecionado. */
  function applyDesign(next: Design) {
    commit({ ...next, objects: next.objects.map((object) => ({ ...object, id: newId() })) });
    setSelectedId(null);
  }

  // Os modelos prontos são montados uma vez; refazer a cada render recriaria as miniaturas à toa.
  const presetSamples = useMemo(
    () =>
      defaultFont
        ? PRESETS.map((preset) => ({ preset, sample: preset.build({ url: defaultFont.fileUrl, name: defaultFont.name }) }))
        : [],
    [defaultFont],
  );

  const gridLines = [];
  if (showGrid) {
    for (let value = -BED / 2; value <= BED / 2; value += 10) gridLines.push(value);
  }

  return (
    <div className="st-editor" role="dialog" aria-modal="true" aria-label="Editor de desenho">
      <header className="st-editor-top">
        <div className="st-editor-title">
          <strong>Seu desenho</strong>
          <span>
            Mesa {BED} × {BED} mm
          </span>
        </div>
        <label className="st-toggle st-editor-thin">
          <input type="checkbox" checked={showThin} onChange={(event) => setShowThin(event.target.checked)} />
          Detectar linhas finas
          {showThin && thin.length > 0 && <em>{thin.length === 1 ? "1 trecho fino" : `${thin.length} trechos finos`}</em>}
        </label>
        <div className="st-editor-actions">
          <button type="button" onClick={undo} disabled={history.index === 0} aria-label="Desfazer" title="Desfazer (Ctrl+Z)">
            ↶
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={history.index >= history.stack.length - 1}
            aria-label="Refazer"
            title="Refazer (Ctrl+Shift+Z)"
          >
            ↷
          </button>
          <button type="button" onClick={saveAsModel}>
            💾 Salvar modelo
          </button>
        </div>
      </header>

      {/* Faixa de propriedades do objeto selecionado */}
      <div className="st-props">
        {!selected ? (
          <span className="st-muted">Selecione um objeto para editar, ou adicione um pela barra à esquerda.</span>
        ) : (
          <>
            {selected.kind === "text" && (
              <>
                <label className="st-prop st-prop-text">
                  Texto
                  <input
                    value={selected.text}
                    maxLength={40}
                    onChange={(event) => patchObject(selected.id, { text: event.target.value }, "text")}
                  />
                </label>
                <label className="st-prop">
                  Fonte
                  <select
                    value={selected.fontUrl}
                    onChange={(event) => {
                      const font = fonts.find((item) => item.fileUrl === event.target.value);
                      if (font) void changeFont(selected, font);
                    }}
                  >
                    {!fonts.some((font) => font.fileUrl === selected.fontUrl) && (
                      <option value={selected.fontUrl}>{selected.fontName}</option>
                    )}
                    {fonts.map((font) => (
                      <option key={font.id} value={font.fileUrl}>
                        {font.name}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
            <label className="st-prop st-prop-num">
              {selected.kind === "text" ? "Altura (mm)" : "Largura (mm)"}
              <input
                type="number"
                min={2}
                max={400}
                step={0.5}
                value={selected.size}
                onChange={(event) =>
                  patchObject(selected.id, { size: Math.min(400, Math.max(2, parseFloat(event.target.value) || 2)) }, "size")
                }
              />
            </label>
            <label className="st-prop st-prop-num">
              Giro (°)
              <input
                type="number"
                step={5}
                value={selected.rotation}
                onChange={(event) => patchObject(selected.id, { rotation: parseFloat(event.target.value) || 0 }, "rotation")}
              />
            </label>
            <label className="st-prop st-prop-num">
              X (mm)
              <input
                type="number"
                step={1}
                value={selected.x}
                onChange={(event) => patchObject(selected.id, { x: parseFloat(event.target.value) || 0 }, "x")}
              />
            </label>
            <label className="st-prop st-prop-num">
              Y (mm)
              <input
                type="number"
                step={1}
                value={selected.y}
                onChange={(event) => patchObject(selected.id, { y: parseFloat(event.target.value) || 0 }, "y")}
              />
            </label>
            <button type="button" className="st-mini" onClick={() => patchObject(selected.id, { x: 0 }, "center")}>
              Centralizar
            </button>
            <button type="button" className="st-mini" onClick={() => duplicateObject(selected)}>
              Duplicar
            </button>
            <button type="button" className="st-mini st-danger" onClick={() => removeObject(selected.id)}>
              Excluir
            </button>
          </>
        )}
      </div>

      <div className="st-editor-main">
        <nav className="st-tools" aria-label="Ferramentas">
          <button type="button" onClick={addText}>
            <span aria-hidden="true">T</span>Texto
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} title="Importar desenho vetorial (SVG)">
            <span aria-hidden="true">🖼</span>Imagem
          </button>
          <button type="button" className={popover === "icons" ? "active" : ""} onClick={() => setPopover(popover === "icons" ? null : "icons")}>
            <span aria-hidden="true">✦</span>Ícones
          </button>
          <button type="button" className={popover === "shapes" ? "active" : ""} onClick={() => setPopover(popover === "shapes" ? null : "shapes")}>
            <span aria-hidden="true">◍</span>Formas
          </button>
          <hr />
          <button type="button" className={showGrid ? "active" : ""} aria-pressed={showGrid} onClick={() => setShowGrid(!showGrid)}>
            <span aria-hidden="true">▦</span>Grade
          </button>
          <button type="button" className={popover === "bed" ? "active" : ""} onClick={() => setPopover(popover === "bed" ? null : "bed")}>
            <span aria-hidden="true">◐</span>Fundo
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".svg,image/svg+xml"
            className="hidden"
            onChange={(event) => {
              void importSvg(event.target.files?.[0]);
              event.target.value = "";
            }}
          />

          {popover === "shapes" && (
            <div className="st-popover">
              {OBJECT_SHAPES.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  title={SHAPE_LABELS[kind]}
                  aria-label={SHAPE_LABELS[kind]}
                  onClick={() => addObject({ id: newId(), kind: "shape", shape: kind, x: 0, y: 0, rotation: 0, size: 30 })}
                >
                  <svg viewBox="-0.6 -0.75 1.2 1.5">
                    <path transform="scale(1,-1)" d={pathOf({ kind: "shape", shape: kind } as DesignObject)} />
                  </svg>
                </button>
              ))}
            </div>
          )}
          {popover === "icons" && (
            <div className="st-popover">
              {ICONS.map((icon) => (
                <button
                  key={icon.key}
                  type="button"
                  title={icon.label}
                  aria-label={icon.label}
                  onClick={() => addObject({ id: newId(), kind: "icon", icon: icon.key, x: 0, y: 0, rotation: 0, size: 24 })}
                >
                  <svg viewBox="-0.6 -0.75 1.2 1.5">
                    <path fillRule="evenodd" transform="scale(1,-1)" d={pathOf({ kind: "icon", icon: icon.key } as DesignObject)} />
                  </svg>
                </button>
              ))}
            </div>
          )}
          {popover === "bed" && (
            <div className="st-popover st-popover-colors">
              {BED_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={color === bedColor ? "active" : ""}
                  style={{ background: color }}
                  aria-label={`Fundo ${color}`}
                  onClick={() => {
                    setBedColor(color);
                    setPopover(null);
                  }}
                />
              ))}
            </div>
          )}
        </nav>

        <div className="st-canvas">
          <svg
            ref={svgRef}
            viewBox={`${-view / 2} ${-view / 2} ${view} ${view}`}
            onPointerDown={() => {
              setSelectedId(null);
              setPopover(null);
            }}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onWheel={(event) => setZoom((value) => Math.min(4, Math.max(0.5, value * (event.deltaY < 0 ? 1.1 : 0.9))))}
          >
            <defs>
              <clipPath id="st-inner">
                <path d={scene.inner} clipRule="evenodd" />
              </clipPath>
            </defs>
            <g transform="scale(1,-1)" fillRule="evenodd">
              <rect x={-BED / 2} y={-BED / 2} width={BED} height={BED} fill={bedColor} rx={2} />
              {gridLines.map((value) => (
                <g key={value} stroke="rgba(0,0,0,.09)" strokeWidth={value === 0 ? 0.35 : 0.15}>
                  <line x1={value} y1={-BED / 2} x2={value} y2={BED / 2} />
                  <line x1={-BED / 2} y1={value} x2={BED / 2} y2={value} />
                </g>
              ))}

              {/* Fios, só para orientar onde o desenho vai se apoiar */}
              {scene.innerBounds && (
                <g clipPath="url(#st-inner)" stroke={params.stringColor} strokeWidth={params.stringWidth}>
                  {scene.strings.map((x) => (
                    <line key={x} x1={x} y1={scene.innerBounds!.minY} x2={x} y2={scene.innerBounds!.maxY} />
                  ))}
                </g>
              )}
              <path d={scene.frame} fill={params.frameColor} />
              <path d={scene.border} fill={params.frameColor} />

              {design.objects.map((object) => {
                const bounds = localBounds(object);
                return (
                  <g
                    key={object.id}
                    transform={`translate(${object.x} ${object.y}) rotate(${object.rotation})`}
                    className="st-object"
                    onPointerDown={(event) => startDrag(event, object, "move")}
                  >
                    {/* Área de pegar: sem ela, clicar entre duas letras não seleciona o texto. */}
                    {bounds && (
                      <rect
                        x={bounds.minX}
                        y={bounds.minY}
                        width={bounds.maxX - bounds.minX}
                        height={bounds.maxY - bounds.minY}
                        fill="transparent"
                      />
                    )}
                    <path
                      transform={`scale(${object.size})`}
                      d={pathOf(object)}
                      fill={params.stringColor}
                      stroke="rgba(0,0,0,.4)"
                      strokeWidth={0.6}
                      vectorEffect="non-scaling-stroke"
                    />
                  </g>
                );
              })}

              {thin.length > 0 && <path d={toSvgPath(thin)} fill="#ff2d55" stroke="#ff2d55" strokeWidth={0.5} pointerEvents="none" />}

              {selected && selectedBounds && (
                <g transform={`translate(${selected.x} ${selected.y}) rotate(${selected.rotation})`}>
                  <rect
                    x={selectedBounds.minX}
                    y={selectedBounds.minY}
                    width={selectedBounds.maxX - selectedBounds.minX}
                    height={selectedBounds.maxY - selectedBounds.minY}
                    fill="none"
                    stroke="#6c3bff"
                    strokeWidth={1.5 / pixelsPerMm}
                    strokeDasharray={`${4 / pixelsPerMm} ${3 / pixelsPerMm}`}
                    pointerEvents="none"
                  />
                  <line
                    x1={0}
                    y1={selectedBounds.maxY}
                    x2={0}
                    y2={selectedBounds.maxY + handle * 4}
                    stroke="#6c3bff"
                    strokeWidth={1.5 / pixelsPerMm}
                    pointerEvents="none"
                  />
                  <circle
                    className="st-handle st-handle-rotate"
                    cx={0}
                    cy={selectedBounds.maxY + handle * 4}
                    r={handle}
                    onPointerDown={(event) => startDrag(event, selected, "rotate")}
                  />
                  {(
                    [
                      [selectedBounds.minX, selectedBounds.minY],
                      [selectedBounds.maxX, selectedBounds.minY],
                      [selectedBounds.maxX, selectedBounds.maxY],
                      [selectedBounds.minX, selectedBounds.maxY],
                    ] as const
                  ).map(([x, y], index) => (
                    <rect
                      key={index}
                      className="st-handle"
                      x={x - handle}
                      y={y - handle}
                      width={handle * 2}
                      height={handle * 2}
                      onPointerDown={(event) => startDrag(event, selected, "scale")}
                    />
                  ))}
                </g>
              )}
            </g>
          </svg>
          <div className="st-zoom">
            <button type="button" onClick={() => setZoom((value) => Math.max(0.5, value / 1.25))} aria-label="Afastar">
              −
            </button>
            <span>{Math.round(zoom * 100)}%</span>
            <button type="button" onClick={() => setZoom((value) => Math.min(4, value * 1.25))} aria-label="Aproximar">
              +
            </button>
          </div>
        </div>

        <section className="st-layers" aria-label="Camadas">
          <h2>Camadas</h2>

          <div className="st-layer">
            <h3>Desenho</h3>
            {design.objects.length === 0 && <p className="st-muted">Nada ainda. Comece por Texto ou Ícones.</p>}
            <ul>
              {[...design.objects].reverse().map((object) => (
                <li key={object.id} className={object.id === selectedId ? "active" : ""}>
                  <button type="button" className="st-layer-name" onClick={() => setSelectedId(object.id)}>
                    {describeObject(object)}
                  </button>
                  <button type="button" onClick={() => reorder(object.id, 1)} aria-label="Trazer para frente" title="Para frente">
                    ↑
                  </button>
                  <button type="button" onClick={() => reorder(object.id, -1)} aria-label="Mandar para trás" title="Para trás">
                    ↓
                  </button>
                  <button type="button" onClick={() => removeObject(object.id)} aria-label="Excluir" title="Excluir">
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="st-layer">
            <h3>Borda do desenho</h3>
            <label className="st-toggle">
              <input
                type="checkbox"
                checked={design.border.enabled}
                onChange={(event) => commit({ ...committed, border: { ...committed.border, enabled: event.target.checked } })}
              />
              Engordar o desenho
            </label>
            <p className="st-muted">Junta letras e pingos numa peça só e dá mais área para os fios segurarem.</p>
            {design.border.enabled && (
              <label className="st-prop st-prop-num">
                Largura (mm)
                <input
                  type="number"
                  min={0.4}
                  max={6}
                  step={0.2}
                  value={design.border.width}
                  onChange={(event) =>
                    commit(
                      {
                        ...committed,
                        border: { ...committed.border, width: Math.min(6, Math.max(0.4, parseFloat(event.target.value) || 0.4)) },
                      },
                      "border:width",
                    )
                  }
                />
              </label>
            )}
          </div>

          <div className="st-layer">
            <h3>Formato</h3>
            <div className="st-formats">
              {FORMAT_KINDS.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  className={design.format.kind === kind ? "active" : ""}
                  title={SHAPE_LABELS[kind]}
                  aria-label={SHAPE_LABELS[kind]}
                  aria-pressed={design.format.kind === kind}
                  onClick={() => commit({ ...committed, format: { ...committed.format, kind } })}
                >
                  <svg viewBox="-0.6 -0.75 1.2 1.5">
                    <path transform="scale(1,-1)" d={pathOf({ kind: "shape", shape: kind } as DesignObject)} />
                  </svg>
                </button>
              ))}
            </div>
            <label className="st-prop st-prop-num">
              Largura (mm)
              <input
                type="number"
                min={40}
                max={BED}
                step={5}
                value={design.format.size}
                onChange={(event) =>
                  commit(
                    {
                      ...committed,
                      format: { ...committed.format, size: Math.min(BED, Math.max(40, parseFloat(event.target.value) || 40)) },
                    },
                    "format:size",
                  )
                }
              />
            </label>
          </div>
        </section>

        <aside className="st-models">
          <div className="st-models-actions">
            <button type="button" className="st-primary" onClick={() => onUse(committed)}>
              Usar no modelo
            </button>
            <button type="button" className="st-secondary" onClick={onCancel}>
              Cancelar
            </button>
          </div>
          <div className="st-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === "presets"} className={tab === "presets" ? "active" : ""} onClick={() => setTab("presets")}>
              Modelos
            </button>
            <button type="button" role="tab" aria-selected={tab === "mine"} className={tab === "mine" ? "active" : ""} onClick={() => setTab("mine")}>
              Meus
            </button>
          </div>
          <div className="st-models-list">
            {tab === "presets" &&
              presetSamples.map(({ preset, sample }) => (
                <button key={preset.key} type="button" className="st-model" onClick={() => applyDesign(sample)}>
                  <DesignThumb design={sample} frameWidth={params.frameWidth} frameColor={params.frameColor} stringColor={params.stringColor} />
                  <span>{preset.label}</span>
                </button>
              ))}
            {tab === "mine" && saved.length === 0 && (
              <p className="st-muted">Nenhum modelo salvo. Use “Salvar modelo” para guardar o desenho atual neste navegador.</p>
            )}
            {tab === "mine" &&
              saved.map((item) => (
                <div key={item.id} className="st-model">
                  <button type="button" className="st-model-open" onClick={() => applyDesign(item.design)}>
                    <DesignThumb design={item.design} frameWidth={params.frameWidth} frameColor={params.frameColor} stringColor={params.stringColor} />
                    <span>{item.name}</span>
                  </button>
                  <button type="button" className="st-model-delete" onClick={() => deleteSaved(item.id)} aria-label={`Excluir ${item.name}`}>
                    ✕
                  </button>
                </div>
              ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
