import { Fragment, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import type { PersonalizationColorDTO, PersonalizationFontDTO } from "@vortex/shared";
import { useToast } from "../components/Toast";
import {
  BED_SIZES,
  DEFAULT_BED,
  describeObject,
  designRegion,
  ensureFont,
  loadSavedDesigns,
  localBounds,
  localOutline,
  newId,
  PRESETS,
  qrToPolys,
  storeSavedDesigns,
  svgToPolys,
  type Design,
  type DesignObject,
  type SavedDesign,
} from "./design";
import {
  boundsOf,
  insidePoly,
  insideRing,
  normalize,
  offset,
  SHAPE_LABELS,
  subtract,
  thinParts,
  toSvgPath,
  type Point,
  type Poly,
  type ShapeKind,
} from "./geometry";
import { FIGURES, FIGURE_THEMES, type FigureTheme } from "./figures";
import { loose, retouched } from "./hand";
import { ICONS } from "./icons";
import { follow } from "./model-kit";
import { aligned, unseen } from "./sight";
import { buildPiece, flatSlabs, hexOf, type Params, type StudioModel } from "./models";
import { LOOKS, lookParams, restyle } from "./looks";
import { isDesignField, ParamField, STYLE_KEYS } from "./ParamField";
import { placeCrest } from "./crests";
import { ModelThumb, QueuedThumb, StudioDialog, useDesignFonts, type DialogRequest } from "./parts";
import { ImportImageDialog } from "./ImportImageDialog";
import { QrDialog } from "./QrDialog";
import { FontPicker } from "./FontPicker";
import type { LibraryFont } from "./font-library";

/** Mais fino que isto não sai direito com bico 0,4 (dois filetes). */
const MIN_LINE = 0.8;
/** Acima deste tanto de pontos de contorno, a checagem de linha fina não roda. */
const THIN_CHECK_LIMIT = 12000;
const OBJECT_SHAPES: ShapeKind[] = ["circle", "heart", "star", "square", "rectangle", "triangle", "hexagon", "diamond"];
const BED_COLORS = ["#E3E7F1", "#FFFFFF", "#C9CEDB", "#2A2A40", "#F3E9DC"];

const TAB_LABELS = { looks: "Estilos", pattern: "Estampa", colors: "Cores", presets: "Modelos", mine: "Meus" };
type Tab = keyof typeof TAB_LABELS;

interface EditorProps {
  /** Nome do produto, no topo da tela. */
  title: string;
  model: StudioModel;
  initial: Design;
  fonts: PersonalizationFontDTO[];
  palette: PersonalizationColorDTO[];
  /** Ajustes da bancada: a mesa desenha a peça como ela vai sair com eles. */
  params: Params;
  onCancel: () => void;
  onUse: (design: Design, params: Params) => void;
}

/** Um passo do desfazer: o desenho com a aparência que tinha. */
interface Snapshot {
  design: Design;
  params: Params;
}

type DragMode = "move" | "scale" | "rotate";
/** O que o clique na mesa faz: mexer nos objetos, preencher uma área fechada ou medir. */
type Tool = "select" | "fill" | "measure";

interface Drag {
  mode: DragMode;
  id: string;
  /** Onde o ponteiro estava ao começar, em mm na mesa. */
  from: Point;
  object: DesignObject;
  moved: boolean;
}

const round1 = (value: number) => Math.round(value * 10) / 10;
const mmText = (value: number) => round1(value).toString().replace(".", ",");

/**
 * Editor do desenho: a tela em que se monta, em 2D, o que vai na peça. O que sai daqui é um
 * Design; a bancada é que transforma em peça.
 */
export function DesignEditor({ title, model, initial, fonts, palette, params: initialParams, onCancel, onUse }: EditorProps) {
  const { showToast } = useToast();

  // Histórico para desfazer e refazer. `draft` é o estado no meio de um arrasto, antes de valer.
  const [history, setHistory] = useState<{ stack: Snapshot[]; index: number }>({
    stack: [{ design: initial, params: initialParams }],
    index: 0,
  });
  const [draft, setDraft] = useState<Design | null>(null);
  const { design: committed, params } = history.stack[history.index];
  const design = draft ?? committed;
  /** Última edição de campo: digitar no mesmo campo emenda a mesma entrada do histórico. */
  const lastEdit = useRef("");

  // Abre com o primeiro texto escolhido: o campo dele já aparece, sem procurar.
  const [selectedId, setSelectedId] = useState<string | null>(() => initial.objects.find((object) => object.kind === "text")?.id ?? null);
  const [tool, setTool] = useState<Tool>("select");
  const [measure, setMeasure] = useState<{ from: Point; to: Point } | null>(null);
  const measuring = useRef(false);
  const [zoom, setZoom] = useState(1);
  const [showGrid, setShowGrid] = useState(true);
  const [bedColor, setBedColor] = useState(BED_COLORS[0]);
  const [showThin, setShowThin] = useState(true);
  const [popover, setPopover] = useState<"shapes" | "icons" | "figures" | "bed" | null>(null);
  const [tab, setTab] = useState<Tab>(model.styled ? "looks" : "presets");
  const [saved, setSaved] = useState<SavedDesign[]>(loadSavedDesigns);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<DialogRequest | null>(null);
  /** Tela de QR code aberta: para criar um novo ou trocar o conteúdo de um que já existe. */
  /** Texto cuja fonte está sendo escolhida na janela. */
  const [fontFor, setFontFor] = useState<string | null>(null);
  const [qrFor, setQrFor] = useState<"new" | { id: string; text: string } | null>(null);
  /** Foto ou desenho escolhido, esperando na tela de importação. */
  const [importing, setImporting] = useState<File | null>(null);

  const svgRef = useRef<SVGSVGElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const drag = useRef<Drag | null>(null);
  const [pixelsPerMm, setPixelsPerMm] = useState(3);

  const fontTick = useDesignFonts(design);
  const selected = design.objects.find((object) => object.id === selectedId) ?? null;
  const fontTarget = fontFor ? design.objects.find((object) => object.id === fontFor) : undefined;
  const defaultFont = fonts[0];
  const bed = design.bed ?? DEFAULT_BED;
  // A mesa desenhada: a de impressão, ou maior quando o modelo mostra duas faces lado a lado.
  const table = Math.max(bed, model.canvas ?? 0);

  const commit = useCallback((next: Design, editKey = "", nextParams?: Params) => {
    setHistory((prev) => {
      const snapshot = { design: next, params: nextParams ?? prev.stack[prev.index].params };
      // Mesmo campo do mesmo objeto, em sequência: substitui em vez de empilhar cada tecla.
      if (editKey && editKey === lastEdit.current && prev.index > 0) {
        const stack = prev.stack.slice(0, prev.index + 1);
        stack[prev.index] = snapshot;
        return { stack, index: prev.index };
      }
      const stack = [...prev.stack.slice(0, prev.index + 1), snapshot].slice(-80);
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

  /** O desenho de antes de começar a digitar: a letra que encolheu para caber volta quando se apaga. */
  const typing = useRef(committed);
  function patchText(id: string, changes: { text: string } | { fontUrl: string; fontName: string }, field: string) {
    const key = `${id}:${field}`;
    if (lastEdit.current !== key) typing.current = committed;
    const base = typing.current;
    commit(retouched(base, { ...base, objects: base.objects.map((object) => (object.id === id ? ({ ...object, ...changes } as DesignObject) : object)) }), key);
  }

  function addObject(object: DesignObject) {
    // Com duas faces na mesa, o centro dela não é de nenhuma: o objeto novo nasce na principal.
    // Com o desenho já no lugar da peça, nasce no meio da área do nome e de um tamanho que cabe nela.
    const { hand } = committed;
    const start = hand ? { x: hand.x, y: hand.y, size: Math.min(object.size, hand.w * 0.5, Math.max(4, hand.h)) } : { x: model.presets?.x ?? 0 };
    commit({ ...committed, objects: [...committed.objects, object.x || object.y ? object : { ...object, ...start }] });
    setSelectedId(object.id);
    setPopover(null);
    setTool("select");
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
      showToast("Este produto não tem fonte ativa. Marque uma em Personalizados > Produtos.", "error");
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
      size: Math.round(bed * 0.11),
    });
  }

  function addQr() {
    setPopover(null);
    setQrFor("new");
  }

  /** SVG já é vetor e entra direto. PNG e JPG passam pela tela de importação, que separa as cores. */
  async function importImage(file: File | undefined) {
    if (!file) return;
    if (!/\.svg$/i.test(file.name) && file.type !== "image/svg+xml") {
      setPopover(null);
      setImporting(file);
      return;
    }
    setBusy(true);
    try {
      const name = file.name.replace(/\.[a-z0-9]+$/i, "");
      addObject({ id: newId(), kind: "svg", name, polys: svgToPolys(await file.text()), x: 0, y: 0, rotation: 0, size: 60 });
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Não consegui ler esse arquivo.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function changeFont(id: string, font: LibraryFont) {
    try {
      // Espera a fonte chegar antes de trocar, senão o texto some da mesa por um instante.
      await ensureFont(font.url);
    } catch {
      showToast(`Não consegui carregar a fonte ${font.name}.`, "error");
      return;
    }
    patchText(id, { fontUrl: font.url, fontName: font.name }, "font");
  }

  /**
   * Balde: preenche a área fechada do desenho em que se clicou (o miolo de um "o", o vão de um
   * aro, o espaço cercado por formas que se tocam). O preenchimento entra como objeto novo.
   */
  function fillAt(point: Point): boolean {
    const region = designRegion(committed);
    for (const poly of region) {
      for (const hole of poly.holes) {
        if (!insideRing(point, hole)) continue;
        // O vão menos o que houver solto dentro dele (o pingo dentro de um aro, por exemplo).
        const target = subtract([normalize(hole)], region).find((part) => insidePoly(point, part));
        if (!target) continue;
        // Um fio a mais em volta, para o preenchimento fundir com o que o cerca em vez de só encostar.
        const grown = offset([target], 0.05);
        const bounds = boundsOf(grown);
        if (!bounds) continue;
        const cx = (bounds.minX + bounds.maxX) / 2;
        const cy = (bounds.minY + bounds.maxY) / 2;
        const width = bounds.maxX - bounds.minX || 1;
        const toLocal = ([x, y]: Point): Point => [(x - cx) / width, (y - cy) / width];
        addObject({
          id: newId(),
          kind: "fill",
          polys: grown.map((part) => ({ outer: part.outer.map(toLocal), holes: part.holes.map((ring) => ring.map(toLocal)) })),
          x: round1(cx),
          y: round1(cy),
          rotation: 0,
          size: width,
        });
        return true;
      }
    }
    return false;
  }

  // ---- Mesa ----

  const view = (table * 1.3) / zoom;

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const update = () => {
      const box = svg.getBoundingClientRect();
      setPixelsPerMm(Math.min(box.width, box.height) / view || 3);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(svg);
    return () => observer.disconnect();
  }, [view]);

  /** Posição do ponteiro em mm na mesa, com y para cima. */
  function pointOf(event: { clientX: number; clientY: number }): Point {
    const svg = svgRef.current!;
    const matrix = svg.getScreenCTM();
    if (!matrix) return [0, 0];
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    return [point.x, -point.y];
  }

  function startDrag(event: React.PointerEvent, object: DesignObject, mode: DragMode) {
    // Com o balde ou a régua na mão, o clique é da ferramenta, não do objeto.
    if (tool !== "select") return;
    event.stopPropagation();
    setSelectedId(object.id);
    setPopover(null);
    drag.current = { mode, id: object.id, from: pointOf(event), object, moved: false };
    svgRef.current?.setPointerCapture(event.pointerId);
  }

  function onCanvasDown(event: React.PointerEvent) {
    setPopover(null);
    const point = pointOf(event);
    if (tool === "measure") {
      measuring.current = true;
      setMeasure({ from: point, to: point });
      svgRef.current?.setPointerCapture(event.pointerId);
      return;
    }
    if (tool === "fill") {
      if (!fillAt(point)) {
        showToast("Clique dentro de uma área fechada do desenho, como o miolo de uma letra ou de um aro.", "info");
      }
      return;
    }
    setSelectedId(null);
  }

  // Faixa do corte da base: tudo dela para baixo sai da peça.
  const pieceBottom = useMemo(
    () => model.bottom?.(design, params) ?? null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [model, design, params, fontTick],
  );
  const cutLine = pieceBottom === null ? null : pieceBottom + Number(params.baseCut);
  /** Distância entre o ponteiro e a linha ao pegar a faixa. Nulo quando não se arrasta. */
  const cutGrab = useRef<number | null>(null);

  function onPointerMove(event: React.PointerEvent) {
    if (cutGrab.current !== null && pieceBottom !== null) {
      const raw = pointOf(event)[1] - cutGrab.current - pieceBottom;
      const value = Math.min(30, Math.max(0, Math.round(raw * 2) / 2));
      if (value !== params.baseCut) commit(committed, "param:baseCut", { ...params, baseCut: value });
      return;
    }
    if (measuring.current) {
      const point = pointOf(event);
      setMeasure((prev) => (prev ? { ...prev, to: point } : prev));
      return;
    }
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
    svgRef.current?.releasePointerCapture(event.pointerId);
    if (cutGrab.current !== null) {
      cutGrab.current = null;
      // O próximo arrasto é outro passo do desfazer.
      lastEdit.current = "";
      return;
    }
    if (measuring.current) {
      measuring.current = false;
      return;
    }
    const current = drag.current;
    drag.current = null;
    if (current?.moved && draft) commit(draft);
    setDraft(null);
  }

  function pickTool(next: Tool) {
    setTool((current) => (current === next ? "select" : next));
    setMeasure(null);
    setPopover(null);
    if (next !== "select") setSelectedId(null);
  }

  // Atalhos de teclado. Não valem enquanto se digita num campo.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (dialog || importing || qrFor || fontFor) return;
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
        setTool("select");
        setMeasure(null);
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
      const moves: Record<string, Point> = {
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
  }, [committed, selectedId, undo, redo, removeObject, patchObject, dialog, importing, qrFor, fontFor]);

  // ---- O que a mesa desenha ----

  // A peça vista de cima, feita das mesmas fatias que viram o arquivo: a mesa mostra o que sai.
  // Arrastar a régua da estampa não pode esperar a peça ser recalculada.
  const pieceParams = useDeferredValue(params);
  const deskParams = useMemo(() => (model.lighter?.desk ? { ...pieceParams, ...model.lighter.desk } : pieceParams), [model, pieceParams]);
  const slabs = useMemo(() => {
    return flatSlabs(buildPiece(model, design, deskParams));
    // fontTick: os contornos de texto só existem depois que a fonte chega.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, design, deskParams, fontTick]);
  /** A última tentativa de pôr a seleção em cima da peça que não deu: não se repete a cada clique. */
  const stuck = useRef<readonly [Params, number, Design["hand"]] | null>(null);
  const opened = useRef(false);

  const piece = useMemo(() => slabs.map((slab) => ({ path: toSvgPath(slab.region), color: slab.color })), [slabs]);
  // O contorno por cima da peça só existe para o que ela não mostra. A conta espera a mão parar.
  const [hidden, setHidden] = useState<{ id: string; why: "cut" | "gone"; path: string }[]>([]);
  useEffect(() => {
    setHidden([]);
    if (draft || !slabs.length) return;
    const timer = window.setTimeout(() => {
      // Com a mão num objeto, ele não pode mudar de lugar.
      if (drag.current) return;
      const attempt = [deskParams, design.objects.length, design.hand] as const;
      if (!attempt.every((value, i) => value === stuck.current?.[i])) {
        const next = aligned(model, design, deskParams, slabs);
        stuck.current = next ? null : attempt;
        if (next && next !== design) {
          // O mesmo passo do desfazer: a peça é a mesma, só a seleção passa a cair em cima dela.
          setHistory((prev) => ({ ...prev, stack: prev.stack.map((item) => (item.design === design ? { ...item, design: next } : item)) }));
          return;
        }
      }
      setHidden([...unseen(design, slabs)].map(([id, { why, outline }]) => ({ id, why, path: toSvgPath(outline) })));
    }, opened.current ? 180 : 0);
    opened.current = true;
    return () => window.clearTimeout(timer);
  }, [draft, design, slabs, model, deskParams]);

  // Linha fina é conta pesada: só roda com o arrasto parado, e não roda em desenho com contorno
  // demais (foto importada em muitas cores), onde levaria dezenas de segundos.
  const tooDetailed = useMemo(() => {
    let points = 0;
    for (const object of design.objects) {
      for (const poly of localOutline(object)) points += poly.outer.length + poly.holes.reduce((sum, hole) => sum + hole.length, 0);
    }
    return points > THIN_CHECK_LIMIT;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [design.objects, fontTick]);
  // O que a peça não mostra não tem linha fina para avisar.
  const gone = hidden.filter(({ why }) => why === "gone").map(({ id }) => id).join();
  const thin = useMemo(
    () => (showThin && !draft && !tooDetailed ? thinParts(designRegion(gone ? { ...design, objects: design.objects.filter(({ id }) => !gone.split(",").includes(id)) } : design), MIN_LINE) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [showThin, draft, design, fontTick, tooDetailed, gone],
  );

  const localPaths = useRef(new Map<string, string>());
  function pathOf(object: DesignObject): string {
    let key: string;
    switch (object.kind) {
      case "text":
        key = `t|${object.fontUrl}|${object.text}|${object.arc ? object.arc / object.size : 0}|${fontTick}`;
        break;
      case "shape":
        key = `s|${object.shape}`;
        break;
      case "icon":
        key = `i|${object.icon}`;
        break;
      case "figure":
        key = `f|${object.figure}`;
        break;
      case "qr":
        key = `q|${object.id}|${object.text}`;
        break;

      default:
        key = `v|${object.id}`;
    }
    let path = localPaths.current.get(key);
    if (path === undefined) {
      path = toSvgPath(localOutline(object));
      localPaths.current.set(key, path);
    }
    return path;
  }

  function layerPath(objectId: string, index: number, polys: Poly[]): string {
    const key = `l|${objectId}|${index}`;
    let path = localPaths.current.get(key);
    if (path === undefined) {
      path = toSvgPath(polys);
      localPaths.current.set(key, path);
    }
    return path;
  }

  const handle = 6 / pixelsPerMm;
  const selectedBounds = selected ? localBounds(selected) : null;
  const designColor = String(params.colorB);

  function saveAsModel() {
    const first = committed.objects[0];
    setDialog({
      title: "Salvar modelo",
      label: "Nome do modelo",
      initial: first ? describeObject(first) : title,
      confirmLabel: "Salvar",
      onConfirm: (name) => {
        const style = Object.fromEntries(Object.entries(params).filter(([key]) => STYLE_KEYS.includes(key)));
        const next = [{ id: newId(), name, design: loose(committed), style }, ...saved];
        try {
          storeSavedDesigns(next);
        } catch {
          showToast("O navegador está sem espaço para guardar mais modelos. Exclua algum de “Meus”.", "error");
          return;
        }
        setSaved(next);
        setTab("mine");
        showToast("Modelo salvo neste navegador.", "success");
      },
    });
  }

  function deleteSaved(id: string) {
    const next = saved.filter((item) => item.id !== id);
    setSaved(next);
    storeSavedDesigns(next);
  }

  /** Troca os objetos pelos de um modelo, com ids novos e sem mexer no formato nem na mesa. */
  function applyObjects(objects: DesignObject[], style?: Params) {
    const known = Object.entries(style ?? {}).filter(([key]) => key in model.defaults);
    const { hand: _, ...bare } = committed;
    commit({ ...bare, objects: objects.map((object) => ({ ...object, id: newId() })) }, "", { ...params, ...Object.fromEntries(known) });
    setSelectedId(null);
  }

  // As listas da direita mostram o desenho em andamento, depois que ele para de mudar.
  const [settled, setSettled] = useState({ design: committed, version: 0 });
  useEffect(() => {
    if (settled.design === committed) return;
    const handle = window.setTimeout(() => setSettled((prev) => ({ design: committed, version: prev.version + 1 })), 700);
    return () => window.clearTimeout(handle);
  }, [committed, settled.design]);

  const lookSamples = useMemo(
    () =>
      model.styled
        ? LOOKS.map((look) => ({
            look,
            design: restyle(model, settled.design, look),
            params: { ...model.defaults, ...lookParams(model, look) } as Params,
          }))
        : [],
    [settled.design, model],
  );

  // Os modelos prontos usam o nome e a letra que já estão no desenho. Na letra grande a inicial
  // é a primeira camada e não faz parte do modelo: ela fica, e só o resto é trocado.
  const presetDesigns = useMemo(() => {
    const base = loose(settled.design);
    const stays = model.presets?.keep;
    const kept = stays ? base.objects.filter((object) => stays(object, params)) : model.keepsFirstFont ? base.objects.slice(0, 1) : [];
    const name = base.objects.find((object) => object.kind === "text" && !kept.includes(object));
    const font =
      name?.kind === "text" ? { url: name.fontUrl, name: name.fontName } : defaultFont && { url: defaultFont.fileUrl, name: defaultFont.name };
    if (!font) return [];
    const bedSize = base.bed ?? DEFAULT_BED;
    // Sobre a letra grande o nome é o destaque e pode passar dela; os arranjos vão maiores.
    const s = model.presets ? model.presets.size : model.formats ? base.format.size : Math.round(bedSize * (kept.length ? 1.25 : 0.66));
    return (model.presets?.own ?? PRESETS).map((preset) => {
      const placed = follow(model, { ...base, objects: preset.objects({ font, text: name?.kind === "text" ? name.text : "Maria", s }) }, null, params).objects;
      const objects = [...kept, ...placed.map((object) => ({ ...object, x: object.x + (model.presets?.x ?? 0) }))];
      return { preset, objects, design: { ...base, objects } as Design };
    });
    // Só modelo que guarda parte do desenho depende das medidas; nos outros, trocar uma cor não refaz a lista.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settled, model, defaultFont, model.presets ? params : null]);
  // Guardados à parte: objeto novo a cada clique refaria a miniatura de todos os arranjos.
  const presetParams = useMemo(() => presetDesigns.map(({ preset }) => (preset.style ? { ...pieceParams, ...preset.style } : pieceParams)), [presetDesigns, pieceParams]);
  const savedDesigns = useMemo(
    () => saved.map((item) => ({
        item,
        design: { ...settled.design, hand: undefined, objects: item.design.objects } as Design,
        params: { ...pieceParams, ...item.style } as Params,
      })),
    [saved, settled.design, pieceParams],
  );

  const tabs = (Object.keys(TAB_LABELS) as Tab[]).filter((key) => model.styled || (key !== "looks" && key !== "pattern"));
  const fields = model.groups.flatMap((group) => group.fields);
  const tabFields = tab === "pattern" ? fields.filter(isDesignField) : tab === "colors" ? fields.filter((field) => field.kind === "color" || field.kind === "palettes" || field.kind === "mood" || field.kind === "skin" || field.kind === "seam") : [];

  const gridLines = [];
  if (showGrid) {
    for (let value = -table / 2; value <= table / 2 + 0.01; value += 10) gridLines.push(value);
  }

  const measured = measure ? Math.hypot(measure.to[0] - measure.from[0], measure.to[1] - measure.from[1]) : 0;

  return (
    <div className="st-editor" role="dialog" aria-modal="true" aria-label="Editor de desenho">
      <header className="st-editor-top">
        <div className="st-editor-title">
          <strong>{title}</strong>
          <label>
            Mesa
            <select value={bed} onChange={(event) => commit({ ...committed, bed: Number(event.target.value) })}>
              {BED_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size} × {size} mm
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="st-toggle st-editor-thin">
          <input type="checkbox" checked={showThin} onChange={(event) => setShowThin(event.target.checked)} />
          Detectar linhas finas
          {showThin && thin.length > 0 && <em>{thin.length === 1 ? "1 trecho fino" : `${thin.length} trechos finos`}</em>}
          {showThin && tooDetailed && <em className="st-thin-off">desenho detalhado demais para checar</em>}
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
          <button type="button" onClick={saveAsModel} title="Guardar este desenho neste navegador">
            💾 Salvar modelo
          </button>
        </div>
      </header>

      {/* Faixa de propriedades: da ferramenta em uso ou do objeto selecionado */}
      <div className="st-props">
        {tool === "measure" ? (
          <span className="st-muted">
            {measure && measured > 0.05 ? (
              <>
                <strong className="st-measure-value">{mmText(measured)} mm</strong> · horizontal{" "}
                {mmText(Math.abs(measure.to[0] - measure.from[0]))} mm · vertical{" "}
                {mmText(Math.abs(measure.to[1] - measure.from[1]))} mm
              </>
            ) : (
              "Régua: clique e arraste na mesa para medir uma distância. Esc sai da régua."
            )}
          </span>
        ) : tool === "fill" ? (
          <span className="st-muted">
            Balde: clique dentro de uma área fechada do desenho para preencher. Esc sai do balde.
          </span>
        ) : !selected ? (
          <span className="st-muted">Selecione um objeto para editar, ou adicione um pela barra de ferramentas.</span>
        ) : (
          <>
            {selected.kind === "text" && (
              <>
                <label className="st-prop st-prop-text">
                  Texto
                  <input
                    value={selected.text}
                    maxLength={40}
                    onChange={(event) => patchText(selected.id, { text: event.target.value }, "text")}
                  />
                </label>
                <div className="st-prop">
                  Fonte
                  <button type="button" className="st-font-button" title="Escolher fonte" onClick={() => setFontFor(selected.id)}>
                    <span>{selected.fontName}</span>
                    <span aria-hidden="true">▾</span>
                  </button>
                </div>
                <label className="st-prop st-prop-num" title="Raio do círculo que o texto acompanha. Positivo curva para cima, negativo para baixo, 0 deixa reto.">
                  Arco (mm)
                  <input
                    type="number"
                    step={1}
                    min={-400}
                    max={400}
                    value={selected.arc ?? 0}
                    onChange={(event) => {
                      const raw = Math.min(400, Math.max(-400, parseFloat(event.target.value) || 0));
                      patchObject(selected.id, { arc: raw || undefined }, "arc");
                    }}
                  />
                </label>
              </>
            )}
            {selected.kind === "qr" && (
              <button type="button" className="st-mini" onClick={() => setQrFor({ id: selected.id, text: selected.text })}>
                Trocar conteúdo do QR code
              </button>
            )}
            <label className="st-prop st-prop-num">
              {selected.kind === "text" ? "Altura (mm)" : "Largura (mm)"}
              <input
                type="number"
                min={2}
                max={400}
                step={0.5}
                value={round1(selected.size)}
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
                value={round1(selected.x)}
                onChange={(event) => patchObject(selected.id, { x: parseFloat(event.target.value) || 0 }, "x")}
              />
            </label>
            <label className="st-prop st-prop-num">
              Y (mm)
              <input
                type="number"
                step={1}
                value={round1(selected.y)}
                onChange={(event) => patchObject(selected.id, { y: parseFloat(event.target.value) || 0 }, "y")}
              />
            </label>
            <button type="button" className="st-mini" onClick={() => patchObject(selected.id, { x: design.hand?.x ?? 0 }, "center")}>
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
          <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} title="PNG, JPG ou SVG">
            <span aria-hidden="true">🖼</span>
            {busy ? "Lendo..." : "Imagem"}
          </button>
          <button type="button" onClick={addQr}>
            <span aria-hidden="true">▣</span>QR Code
          </button>
          <button type="button" className={popover === "icons" ? "active" : ""} onClick={() => setPopover(popover === "icons" ? null : "icons")}>
            <span aria-hidden="true">✦</span>Ícones
          </button>
          <button type="button" className={popover === "figures" ? "active" : ""} onClick={() => setPopover(popover === "figures" ? null : "figures")}>
            <span aria-hidden="true">🦁</span>Figuras
          </button>
          <button type="button" className={popover === "shapes" ? "active" : ""} onClick={() => setPopover(popover === "shapes" ? null : "shapes")}>
            <span aria-hidden="true">◍</span>Formas
          </button>
          <button type="button" className={tool === "fill" ? "active" : ""} aria-pressed={tool === "fill"} onClick={() => pickTool("fill")}>
            <span aria-hidden="true">🪣</span>Preencher
          </button>
          <button type="button" className={tool === "measure" ? "active" : ""} aria-pressed={tool === "measure"} onClick={() => pickTool("measure")}>
            <span aria-hidden="true">📐</span>Medir
          </button>
          <button type="button" className={showGrid ? "active" : ""} aria-pressed={showGrid} onClick={() => setShowGrid(!showGrid)}>
            <span aria-hidden="true">▦</span>Grade
          </button>
          <hr />
          <button type="button" className={popover === "bed" ? "active" : ""} onClick={() => setPopover(popover === "bed" ? null : "bed")}>
            <span aria-hidden="true">◐</span>Fundo
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".svg,.png,.jpg,.jpeg,.webp,image/svg+xml,image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(event) => {
              void importImage(event.target.files?.[0]);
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
                  onClick={() => addObject({ id: newId(), kind: "shape", shape: kind, x: 0, y: 0, rotation: 0, size: Math.round(bed * 0.17) })}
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
                  onClick={() => addObject({ id: newId(), kind: "icon", icon: icon.key, x: 0, y: 0, rotation: 0, size: Math.round(bed * 0.13) })}
                >
                  <svg viewBox="-0.6 -0.75 1.2 1.5">
                    <path fillRule="evenodd" transform="scale(1,-1)" d={pathOf({ kind: "icon", icon: icon.key } as DesignObject)} />
                  </svg>
                </button>
              ))}
            </div>
          )}
          {popover === "figures" && (
            <div className="st-popover">
              {(Object.keys(FIGURE_THEMES) as FigureTheme[]).map((theme) => (
                <Fragment key={theme}>
                  <h4>{FIGURE_THEMES[theme]}</h4>
                  {FIGURES.filter((figure) => figure.theme === theme).map((figure) => (
                    <button
                      key={figure.key}
                      type="button"
                      title={figure.label}
                      aria-label={figure.label}
                      onClick={() => addObject({ id: newId(), kind: "figure", figure: figure.key, x: 0, y: 0, rotation: 0, size: Math.round(Math.min(bed * 0.25, design.format.size * 0.6)) })}
                    >
                      <svg viewBox="-0.6 -0.75 1.2 1.5">
                        <path fillRule="evenodd" transform="scale(1,-1)" d={pathOf({ kind: "figure", figure: figure.key } as DesignObject)} />
                      </svg>
                    </button>
                  ))}
                </Fragment>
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

        <div className={`st-canvas st-tool-${tool}`}>
          <svg
            ref={svgRef}
            viewBox={`${-view / 2} ${-view / 2} ${view} ${view}`}
            onPointerDown={onCanvasDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onWheel={(event) => setZoom((value) => Math.min(4, Math.max(0.5, value * (event.deltaY < 0 ? 1.1 : 0.9))))}
          >
            <g transform="scale(1,-1)" fillRule="evenodd">
              <rect x={-table / 2} y={-table / 2} width={table} height={table} fill={bedColor} rx={2} />
              {gridLines.map((value) => (
                <g key={value} stroke="rgba(0,0,0,.09)" strokeWidth={Math.abs(value) < 0.01 ? 0.35 : 0.15}>
                  <line x1={value} y1={-table / 2} x2={value} y2={table / 2} />
                  <line x1={-table / 2} y1={value} x2={table / 2} y2={value} />
                </g>
              ))}

              <g pointerEvents="none">
                {piece.map((slab, index) => (
                  <path key={index} d={slab.path} fill={hexOf(slab.color, params)} />
                ))}
              </g>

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
                    {/* Imagem em várias cores: cada camada na sua cor, fraquinha, para dar para ver
                        como ela é mesmo onde a peça a corta. */}
                    {object.kind === "image" &&
                      object.layers?.map(
                        (layer, index) =>
                          layer.hex && (
                            <path
                              key={index}
                              transform={`scale(${object.size})`}
                              d={layerPath(object.id, index, layer.polys)}
                              fill={layer.hex}
                              fillOpacity={0.45}
                            />
                          ),
                      )}
                  </g>
                );
              })}

              {/* O pedaço que passou da beira aparece sempre; o que a peça não mostra, só quando escolhido. */}
              {hidden.filter(({ id, why, path }) => path && (why === "cut" || id === selectedId)).map(({ id, path }) => (
                <path key={id} d={path} fill="#6c3bff" fillOpacity={0.1} stroke="#6c3bff" strokeOpacity={0.55} strokeWidth={1} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" pointerEvents="none" />
              ))}

              {cutLine !== null && (
                <g
                  className="st-cut"
                  onPointerDown={(event) => {
                    if (tool !== "select") return;
                    event.stopPropagation();
                    cutGrab.current = pointOf(event)[1] - cutLine;
                    svgRef.current?.setPointerCapture(event.pointerId);
                  }}
                >
                  <rect x={-bed / 2} y={cutLine - 12} width={bed} height={12} />
                  <line x1={-bed / 2} x2={bed / 2} y1={cutLine} y2={cutLine} />
                </g>
              )}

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

              {measure && measured > 0.05 && (
                <g pointerEvents="none" stroke="#ff9f0a" strokeWidth={2 / pixelsPerMm}>
                  <line x1={measure.from[0]} y1={measure.from[1]} x2={measure.to[0]} y2={measure.to[1]} />
                  <circle cx={measure.from[0]} cy={measure.from[1]} r={3 / pixelsPerMm} fill="#ff9f0a" />
                  <circle cx={measure.to[0]} cy={measure.to[1]} r={3 / pixelsPerMm} fill="#ff9f0a" />
                </g>
              )}
            </g>
            {/* O rótulo fica fora do grupo espelhado, senão o texto sai de cabeça para baixo. */}
            {cutLine !== null && (
              <text className="st-cut-label" x={0} y={-cutLine + 8} textAnchor="middle">
                Corte da base · {mmText(Number(params.baseCut))} mm
              </text>
            )}
            {measure && measured > 0.05 && (
              <text
                className="st-measure-label"
                x={(measure.from[0] + measure.to[0]) / 2}
                y={-(measure.from[1] + measure.to[1]) / 2 - 8 / pixelsPerMm}
                fontSize={13 / pixelsPerMm}
                textAnchor="middle"
              >
                {mmText(measured)} mm
              </text>
            )}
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
                  <button
                    type="button"
                    className="st-layer-name"
                    onClick={() => {
                      setTool("select");
                      setSelectedId(object.id);
                    }}
                  >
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

          {model.layouts && (
            <div className="st-layer">
              <h3>Arrumações prontas</h3>
              <div className="st-layouts">
                {model.layouts.map((layout) => (
                  <button key={layout.label} type="button" className="st-mini" onClick={() => commit(layout.apply(loose(committed), params))}>
                    {layout.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {model.usesBorder && (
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
              <p className="st-muted">Junta letras e pingos numa peça só, numa segunda cor por baixo.</p>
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
          )}

          {model.formats && (
            <div className="st-layer">
              <h3>Formato</h3>
              <div className="st-formats">
                {model.formats.map((kind) => (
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
                  min={20}
                  max={bed}
                  step={5}
                  value={design.format.size}
                  onChange={(event) =>
                    commit(
                      {
                        ...committed,
                        format: { ...committed.format, size: Math.min(bed, Math.max(20, parseFloat(event.target.value) || 20)) },
                      },
                      "format:size",
                    )
                  }
                />
              </label>
            </div>
          )}
        </section>

        <aside className="st-models">
          <div className="st-models-actions">
            <button type="button" className="st-primary" onClick={() => onUse(committed, params)}>
              Usar no modelo
            </button>
            <button type="button" className="st-secondary" onClick={onCancel}>
              Cancelar
            </button>
          </div>
          <div className="st-tabs" role="tablist">
            {tabs.map((key) => (
              <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>
                {TAB_LABELS[key]}
              </button>
            ))}
          </div>
          <div className="st-models-list">
            {tab === "looks" && (
              <div className="st-looks">
                {lookSamples.map((sample) => (
                  <button
                    key={sample.look.key}
                    type="button"
                    title={sample.look.label}
                    onClick={() => commit(restyle(model, committed, sample.look), "", { ...params, ...lookParams(model, sample.look) })}
                  >
                    {/* A chave refaz a fila quando o desenho muda, em vez de recalcular tudo junto. */}
                    <QueuedThumb key={settled.version} model={model} design={sample.design} params={sample.params} tile />
                    <span>{sample.look.label}</span>
                  </button>
                ))}
              </div>
            )}
            {tabFields.map((field) => (
              <ParamField
                key={field.key}
                field={field}
                params={params}
                model={model}
                palette={palette}
                onChange={(changes) => commit(follow(model, committed, params, { ...params, ...changes }), `param:${field.key}`, { ...params, ...changes })}
                onTeam={(changes, crest, force) => commit(model.crest ? placeCrest(committed, model.crest, crest, force) : committed, undefined, { ...params, ...changes })}
              />
            ))}
            {tab === "pattern" && !("pattern" in model.defaults) && (
              <p className="st-muted">Este modelo não tem uma face livre para estampa. As cores mudam em Cores.</p>
            )}
            {tab === "presets" &&
              presetDesigns.map(({ preset, objects, design: sample }, index) => (
                <button key={preset.key} type="button" className="st-model" onClick={() => applyObjects(objects, preset.style)}>
                  <QueuedThumb key={settled.version} model={model} design={sample} params={presetParams[index]} tile />
                  <span>{preset.label}</span>
                </button>
              ))}
            {tab === "mine" && saved.length === 0 && (
              <p className="st-muted">Nenhum modelo salvo. Use “Salvar modelo” para guardar o desenho atual neste navegador.</p>
            )}
            {tab === "mine" &&
              savedDesigns.map(({ item, design: sample, params: sampleParams }) => (
                <div key={item.id} className="st-model">
                  <button type="button" className="st-model-open" onClick={() => applyObjects(item.design.objects, item.style)}>
                    <ModelThumb model={model} design={sample} params={sampleParams} tile />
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

      {dialog && <StudioDialog request={dialog} onClose={() => setDialog(null)} />}
      {fontTarget?.kind === "text" && (
        <FontPicker
          shopFonts={fonts}
          current={{ name: fontTarget.fontName, url: fontTarget.fontUrl }}
          sample={fontTarget.text}
          onCancel={() => setFontFor(null)}
          onConfirm={(font) => {
            setFontFor(null);
            if (font.url !== fontTarget.fontUrl) void changeFont(fontTarget.id, font);
          }}
        />
      )}
      {qrFor && (
        <QrDialog
          initial={qrFor === "new" ? undefined : qrFor.text}
          suggested={model.qr}
          onCancel={() => setQrFor(null)}
          onConfirm={(text) => {
            const polys = qrToPolys(text);
            if (qrFor === "new") addObject({ id: newId(), kind: "qr", text, polys, x: 0, y: 0, rotation: 0, size: 40 });
            else patchObject(qrFor.id, { text, polys }, "qr");
            setQrFor(null);
          }}
        />
      )}
      {importing && (
        <ImportImageDialog
          file={importing}
          pieceColor={designColor}
          onCancel={() => setImporting(null)}
          onAdd={(image) => {
            addObject({ id: newId(), kind: "image", ...image, x: 0, y: 0, rotation: 0, size: Math.round(bed * 0.4) });
            setImporting(null);
          }}
        />
      )}
    </div>
  );
}
