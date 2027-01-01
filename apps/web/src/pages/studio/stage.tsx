/** O palco em 3D das ferramentas da Oficina e a conta de peso do que está nele. */
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { BoxGeometry, BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardMaterial, type Intersection } from "three";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { PreviewEngine } from "../../components/personalizer/engine";
import type { MaterialKey } from "../../lib/bambu-project";
import { estimate } from "../../studio/estimate";
import { skinOf } from "../../studio/workshop/thin";
import { buildPreviewGroup, layOut, PREVIEW_SCALE, type PrintItem } from "../../studio/mesh";
import type { Shown } from "../../studio/workshop/mesh-desk";
import type { Paint, Solid } from "../../studio/workshop/mesh-file";

/** Luz de cima e malha de um tom só, com as facetas à mostra. Ponto em mm, com a mesa em z = 0. */
export function solidMesh({ points, faces }: Solid, hex: string): Mesh {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(points, 3));
  geometry.setIndex(new BufferAttribute(faces, 1));
  return new Mesh(geometry, new MeshStandardMaterial({ color: hex, roughness: 0.52, flatShading: true }));
}
const plastic = (hex: string) => new MeshStandardMaterial({ color: hex, roughness: 0.52, flatShading: true });
/** A malha com as cores do arquivo, uma por filamento. */
export function paintedMesh({ solid, paint, tint }: Shown, hexes: string[]): Mesh {
  if (!paint) return solidMesh(solid, hexes[tint]);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(paint.points, 3));
  for (const run of paint.runs) geometry.addGroup(run.from * 3, run.count * 3, run.tint);
  return new Mesh(geometry, hexes.map(plastic));
}
/** A peça inteira com um material para cada mancha: dá para acender uma sem mexer nas outras. */
export function zonedMesh({ points }: Paint, zones: Uint16Array, hexes: string[]): Mesh {
  const starts = new Uint32Array(hexes.length + 1);
  for (const zone of zones) starts[zone + 1]++;
  for (let i = 0; i < hexes.length; i++) starts[i + 1] += starts[i];
  const sorted = new Float32Array(points.length);
  const next = starts.slice();
  zones.forEach((zone, i) => sorted.set(points.subarray(i * 9, i * 9 + 9), next[zone]++ * 9));
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(sorted, 3));
  for (let i = 0; i < hexes.length; i++) if (starts[i + 1] > starts[i]) geometry.addGroup(starts[i] * 3, (starts[i + 1] - starts[i]) * 3, i);
  return new Mesh(geometry, hexes.map(plastic));
}
/** A torre de limpeza, com a cor que fecha cada camada. */
export function towerMesh(bands: number[], layer: number, side: number, [x, y]: [number, number], hexes: string[]): Group {
  const tower = new Group();
  const tones = hexes.map(plastic);
  // Listra de uma camada só vira chuvisco de longe: cada uma tem perto de 1,5 mm.
  const least = Math.max(1, Math.round(1.5 / layer));
  for (let from = 0; from < bands.length; ) {
    let to = Math.min(bands.length, from + least);
    while (to < bands.length && bands[to] === bands[from]) to++;
    const slab = new Mesh(new BoxGeometry(side, side, (to - from) * layer), tones[bands[from]]);
    slab.position.set(x + side / 2, y + side / 2, ((from + to) / 2) * layer);
    tower.add(slab);
    from = to;
  }
  return tower;
}
/** A mesa da impressora embaixo da placa. */
export function bedMesh(side: number): Mesh {
  const bed = new Mesh(new BoxGeometry(side, side, 1.6), new MeshStandardMaterial({ color: "#3a3547", roughness: 0.85 }));
  bed.position.set(side / 2, side / 2, -0.82);
  return bed;
}
/** Arestas em traço grosso, por cima de tudo: é o que a pessoa precisa achar na peça. */
export function edgeLines(ends: Float32Array, hex: string): LineSegments2 {
  const lines = new LineSegments2(new LineSegmentsGeometry().setPositions(ends), new LineMaterial({ color: hex, linewidth: 4, depthTest: false, transparent: true }));
  lines.renderOrder = 2;
  return lines;
}
/** Do sistema da mesa (z para cima, mm) para o da prévia. */
export function standing(...parts: (Mesh | Group)[]): Group {
  const table = new Group().add(...parts);
  table.rotation.x = -Math.PI / 2;
  table.scale.setScalar(PREVIEW_SCALE);
  return new Group().add(table);
}
export const itemsGroup = (items: PrintItem[]): Group => new Group().add(...items.map((item) => buildPreviewGroup(item.built, item.params)));

export interface StageProps {
  /** Monta a cena. O palco refaz quando a função muda e descarta a anterior sozinho. */
  make: (() => Group | null) | null;
  /** Trocar de chave volta a câmera para o ângulo de apresentação. */
  view: string;
  label: string;
  elevation?: number;
  azimuth?: number;
  close?: number;
  busy?: string | null;
  /** Ajusta a cena pronta a cada mudança, sem montar de novo. */
  tune?: (scene: Group) => void;
  /** Clique na peça, sem arrastar. */
  onPick?: (hit: Intersection | null) => void;
  /** A mão da pessoa em cima da peça, para pintar. Fora da peça, arrastar gira como sempre. */
  hand?: Hand;
  children?: ReactNode;
}
export interface Hand {
  /** Apertou. Devolve se o arrasto é dela, e não do giro. */
  press: (hit: Intersection) => boolean;
  /** Passou por cima, apertando ou não. */
  glide: (hit: Intersection | null, pressed: boolean) => void;
  lift: () => void;
  /** Era zoom de dois dedos, e não a mão dela: desfaz o traço. */
  drop?: () => void;
}
/** Liga a mão da pessoa ao palco: sobre a peça o arrasto é dela; fora, gira. */
export function useHand(engine: PreviewEngine | null, host: RefObject<HTMLElement>, canvas: RefObject<HTMLCanvasElement>, hand: Hand | undefined) {
  const acting = useRef(hand);
  acting.current = hand;
  const handy = !!hand;
  useEffect(() => {
    const [box, screen] = [host.current, canvas.current];
    if (!engine || !handy || !box || !screen) return;
    engine.still();
    let last: [number, number] | null = null;
    let turning = false;
    const press = (event: PointerEvent) => {
      if (last && !event.isPrimary && acting.current?.drop) {
        acting.current.drop();
        last = null;
        turning = true;
        return;
      }
      if (event.target !== screen || event.button || !event.isPrimary) return;
      const hit = engine.pick(event.clientX, event.clientY);
      last = hit && acting.current?.press(hit) ? [event.clientX, event.clientY] : null;
      turning = !last;
      // Chega antes do giro, que escuta o próprio quadro.
      engine.turning = turning;
      if (last) screen.setPointerCapture(event.pointerId);
    };
    const glide = (event: PointerEvent) => {
      if (turning || (event.target !== screen && !last)) return;
      const [x, y] = last ?? [event.clientX, event.clientY];
      // O cursor pula vários pontos entre um aviso e outro; o traço não pode falhar no meio.
      const steps = last ? Math.min(60, Math.max(1, Math.ceil(Math.hypot(event.clientX - x, event.clientY - y) / 5))) : 1;
      for (let step = 1; step <= steps; step++) acting.current?.glide(engine.pick(x + ((event.clientX - x) * step) / steps, y + ((event.clientY - y) * step) / steps), !!last);
      if (last) last = [event.clientX, event.clientY];
    };
    const lift = () => {
      if (last) acting.current?.lift();
      last = null;
      turning = false;
      engine.turning = true;
    };
    const leave = () => !last && acting.current?.glide(null, false);
    box.addEventListener("pointerdown", press, true);
    box.addEventListener("pointermove", glide, true);
    box.addEventListener("pointerup", lift, true);
    box.addEventListener("pointercancel", lift, true);
    screen.addEventListener("pointerleave", leave);
    return () => {
      box.removeEventListener("pointerdown", press, true);
      box.removeEventListener("pointermove", glide, true);
      box.removeEventListener("pointerup", lift, true);
      box.removeEventListener("pointercancel", lift, true);
      screen.removeEventListener("pointerleave", leave);
    };
  }, [engine, handy]);
}
export function Stage3D({ make, view, label, elevation = 0.5, azimuth = 0.5, close = 0.92, busy, tune, onPick, hand, children }: StageProps) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [engine, setEngine] = useState<PreviewEngine | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let made: PreviewEngine;
    try {
      made = new PreviewEngine(host.current!, canvas.current!);
    } catch {
      setFailed(true);
      return;
    }
    setEngine(made);
    return () => {
      made.dispose();
      setEngine(null);
    };
  }, []);
  useEffect(() => {
    engine?.show(make?.() ?? null, view, elevation, azimuth, close);
  }, [engine, make, view, elevation, azimuth, close]);
  useEffect(() => {
    if (tune) engine?.adjust(tune);
  }, [engine, make, tune]);
  useHand(engine, host, canvas, hand);
  const down = useRef<[number, number] | null>(null);
  return (
    <div className="wb-stage" ref={host}>
      <canvas
        ref={canvas}
        role="img"
        aria-label={label}
        onPointerDown={(event) => (down.current = [event.clientX, event.clientY])}
        onPointerUp={(event) => {
          const from = down.current;
          if (onPick && engine && from && Math.hypot(event.clientX - from[0], event.clientY - from[1]) < 5) onPick(engine.pick(event.clientX, event.clientY));
        }}
      />
      {failed && <p className="wb-stage-note">Este navegador não abriu a prévia em 3D. O resto da ferramenta funciona.</p>}
      {busy && (
        <p className="wb-stage-busy" role="status">
          {busy}
        </p>
      )}
      {children}
    </div>
  );
}

export interface Weighed {
  grams: number;
  hours: number;
  wasted: number;
  plates: number;
  fits: boolean;
}
/** Peso, tempo e placas do que está na tela. Espera a pessoa parar de mexer, porque monta a malha de imprimir. */
export function useWeighed(items: PrintItem[] | null, bed: number, material: MaterialKey): { weighed: Weighed | null; stale: boolean } {
  const [state, setState] = useState<{ of: PrintItem[]; bed: number; material: MaterialKey; weighed: Weighed | null } | null>(null);
  useEffect(() => {
    if (!items?.length) return setState(null);
    const timer = window.setTimeout(() => {
      try {
        const { objects, packing } = layOut(items, bed);
        const { grams: weight, hours, wasted, plates } = estimate(objects, packing, material, undefined, skinOf);
        setState({ of: items, bed, material, weighed: { grams: weight, hours, wasted, plates, fits: packing.fits } });
      } catch {
        setState({ of: items, bed, material, weighed: null });
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [items, bed, material]);
  return { weighed: state?.weighed ?? null, stale: !state || state.of !== items || state.bed !== bed || state.material !== material };
}
