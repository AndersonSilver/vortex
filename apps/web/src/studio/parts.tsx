import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { ensureFont, fontReady, type Design } from "./design";
import { boundsOf, toSvgPath } from "./geometry";
import { NUMBER_FONT, type BuiltObject } from "./model-kit";
import { buildPiece, flatSlabs, hexOf, type Params, type StudioModel } from "./models";

/** As letras já chegaram, ou já se tentou buscar. `tick` é o de `useDesignFonts`. */
export const fontsIn = (design: Design | null, tick: number) => tick > 0 || (design?.objects ?? []).every((object) => object.kind !== "text" || fontReady(object.fontUrl));
/**
 * Garante que as fontes dos textos do desenho estejam na memória. Devolve um contador que muda
 * quando alguma termina de chegar, para quem depende dos contornos refazer a conta.
 */
export function useDesignFonts(design: Design | null): number {
  const [tick, setTick] = useState(0);
  const urls = useMemo(
    () => [...new Set([NUMBER_FONT.url, ...(design?.objects ?? []).flatMap((object) => (object.kind === "text" ? [object.fontUrl] : []))])],
    [design],
  );
  // Conferido ao desenhar, não no efeito: a fonte pode chegar entre um e outro, e aí a peça ficaria
  // sem o texto para sempre.
  const missing = urls.filter((url) => !fontReady(url));
  useEffect(() => {
    let cancelled = false;
    if (missing.length === 0) return;
    let timer = 0;
    // Fonte que falhou é pedida de novo, com espera cada vez maior: sem ela a peça sai sem o nome.
    const load = (wait: number) =>
      Promise.allSettled(urls.filter((url) => !fontReady(url)).map(ensureFont)).then(() => {
        if (cancelled) return;
        setTick((value) => value + 1);
        if (!urls.every(fontReady)) timer = window.setTimeout(() => load(Math.min(60_000, wait * 2)), wait);
      });
    load(2000);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // missing sai de urls: o que vale é o que faltava no desenho em que a lista de fontes mudou.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urls]);
  return tick;
}

const queue: (() => void)[] = [];
let running = false;

/** Atende um por vez, devolvendo a tela ao navegador entre um e outro. */
function runQueue() {
  const next = queue.shift();
  running = next !== undefined;
  if (!next) return;
  next();
  window.setTimeout(runQueue, 16);
}

/** Vira verdadeiro quando chega a vez deste componente. Espalha contas pesadas no tempo. */
function useTurn(enabled: boolean): boolean {
  const [ready, setReady] = useState(!enabled);
  useEffect(() => {
    if (ready) return;
    const enter = () => setReady(true);
    queue.push(enter);
    if (!running) {
      running = true;
      window.setTimeout(runQueue, 60);
    }
    return () => {
      const index = queue.indexOf(enter);
      if (index >= 0) queue.splice(index, 1);
    };
  }, [ready]);
  return ready;
}

/** Miniatura que espera a vez: para listas, em que calcular todas juntas travaria a tela. */
export function QueuedThumb(props: { model: StudioModel; design: Design; params: Params; tile?: boolean }) {
  return useTurn(true) ? <ModelThumb {...props} /> : <svg className="st-thumb" aria-hidden="true" />;
}

/**
 * Miniatura da peça vista de cima, feita das mesmas fatias que viram o arquivo: o que aparece
 * aqui é o que sai da impressora, nas cores escolhidas.
 */
export function ModelThumb({ model, design, params, tile = false }: { model: StudioModel; design: Design; params: Params; /** Uma entre muitas: usa a versão leve do modelo, se ele tiver. */ tile?: boolean }) {
  const fontTick = useDesignFonts(design);
  const drawing = useMemo(() => {
    const built = buildPiece(model, design, tile && model.lighter?.tile ? { ...params, ...model.lighter.tile } : params);
    // O que não é impresso (foto, espelho) entra por cima, só para mostrar o uso. Quando o desenho
    // plano já traz essa parte (tule, purpurina), ela fica na altura em que ele a pôs.
    const flat = flatSlabs(built);
    const placed = new Set(flat.map((slab) => slab.part));
    // Coisa em pé, girada ou posta de lado (o copo, o remédio no vão) não tem lugar na vista de cima: taparia o nome.
    const level = (built?.ghosts ?? []).filter((object) => !object.lay && !object.swing && !object.shiftX && (!object.turn || built?.objects.some(({ turn }) => turn === object.turn)));
    const floor = Math.min(...flat.map((slab) => slab.z0));
    const behind = (object: BuiltObject) => object.slabs.some((slab) => slab.z0 < floor - 0.01);
    const extras = (objects: BuiltObject[]) => objects.flatMap((object) => object.slabs).filter((slab) => !placed.has(slab.part));
    const front = built?.thumb ?? [...flat, ...extras(level.filter((object) => !behind(object)))];
    // O que fica atrás (a porta, o pacote) é fundo: não conta no enquadramento, para a peça não encolher.
    const slabs = built?.thumb ? front : [...extras(level.filter(behind)), ...front];
    const bounds = boundsOf(front.flatMap((slab) => slab.region));
    if (!bounds) return null;
    return {
      bounds,
      slabs: slabs.map((slab) => ({ path: toSvgPath(slab.region), color: slab.color })),
    };
    // fontTick: os contornos de texto só existem depois que a fonte chega.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, design, params, tile, fontTick]);

  if (!drawing) return <svg className="st-thumb" aria-hidden="true" />;
  const { bounds } = drawing;
  const pad = Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) * 0.04;
  return (
    <svg
      className="st-thumb"
      viewBox={`${bounds.minX - pad} ${-bounds.maxY - pad} ${bounds.maxX - bounds.minX + pad * 2} ${bounds.maxY - bounds.minY + pad * 2}`}
      aria-hidden="true"
    >
      <g transform="scale(1,-1)" fillRule="evenodd">
        {drawing.slabs.map((slab, index) => (
          <path key={index} d={slab.path} fill={hexOf(slab.color, params)} stroke="rgba(0,0,0,.3)" strokeWidth={0.6} vectorEffect="non-scaling-stroke" />
        ))}
      </g>
    </svg>
  );
}

/** Ajuste em milímetros: campo numérico e régua, sempre dentro dos limites. */
export function MmSlider({
  label,
  hint,
  value,
  range: [min, max, step],
  unit = "mm",
  onChange,
}: {
  label: string;
  hint?: string;
  value: number;
  range: readonly [number, number, number];
  unit?: string;
  onChange: (value: number) => void;
}) {
  const clamp = (raw: number) => Math.min(max, Math.max(min, Number.isFinite(raw) ? raw : min));
  return (
    <div className="st-slider">
      <label>
        <span>{label}</span>
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => onChange(clamp(parseFloat(event.target.value)))}
          aria-label={unit === "mm" ? `${label}, em milímetros` : label}
        />
      </label>
      {hint && <p>{hint}</p>}
      <input
        type="range"
        style={{ "--at": `${((value - min) / (max - min || 1)) * 100}%` } as CSSProperties}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(clamp(parseFloat(event.target.value)))}
        aria-label={label}
      />
      <div className="st-slider-scale">
        <span>{min.toLocaleString("pt-BR")} {unit}</span>
        <span>{max.toLocaleString("pt-BR")} {unit}</span>
      </div>
    </div>
  );
}

export interface DialogRequest {
  title: string;
  /** Texto de apoio, acima do campo ou no lugar dele. */
  message?: string;
  /** Com rótulo, o diálogo pede um texto. Sem rótulo, só confirma. */
  label?: string;
  initial?: string;
  placeholder?: string;
  confirmLabel: string;
  /** Ação que descarta trabalho: o botão de confirmar sai em vermelho. */
  danger?: boolean;
  onConfirm: (value: string) => void;
}

/**
 * Diálogo do próprio estúdio, no lugar das caixas nativas do navegador ("localhost diz..."),
 * que não seguem o visual da tela e bloqueiam a página inteira.
 */
export function StudioDialog({ request, onClose }: { request: DialogRequest; onClose: () => void }) {
  const [value, setValue] = useState(request.initial ?? "");
  const inputRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const asksText = request.label !== undefined;

  useEffect(() => {
    if (asksText) inputRef.current?.select();
    else confirmRef.current?.focus();
  }, [asksText]);

  const canConfirm = !asksText || value.trim() !== "";
  function confirm() {
    if (!canConfirm) return;
    request.onConfirm(value.trim());
    onClose();
  }

  return (
    <div
      className="st-dialog-overlay"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      onKeyDown={(event) => {
        // O editor tem atalhos na janela inteira; o que é digitado aqui não pode chegar neles.
        event.stopPropagation();
        if (event.key === "Escape") onClose();
        if (event.key === "Enter") confirm();
      }}
    >
      <div className="st-dialog" role="dialog" aria-modal="true" aria-label={request.title}>
        <h2>{request.title}</h2>
        {request.message && <p>{request.message}</p>}
        {asksText && (
          <label>
            {request.label}
            <input
              ref={inputRef}
              value={value}
              placeholder={request.placeholder}
              maxLength={300}
              onChange={(event) => setValue(event.target.value)}
            />
          </label>
        )}
        <div className="st-dialog-actions">
          <button type="button" className="st-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button
            ref={confirmRef}
            type="button"
            className={request.danger ? "st-primary st-primary-danger" : "st-primary"}
            disabled={!canConfirm}
            onClick={confirm}
          >
            {request.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
