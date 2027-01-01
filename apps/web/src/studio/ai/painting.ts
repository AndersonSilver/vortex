/** A pintura da peça aberta: o pincel, o balde e a borracha, as cores que vêm da textura e o que fica guardado na conta. */
import { isAxiosError } from "axios";
import { Box3, Group, Vector3, type Intersection, type Mesh } from "three";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { AiCreationDTO } from "@vortex/shared";
import { useToast } from "../../components/Toast";
import { extractErrorMessage } from "../../lib/api-client";
import { PaintCanvas } from "../../pages/studio/paint-canvas";
import type { Hand } from "../../pages/studio/stage";
import { plainCredits } from "../account";
import { tintAt } from "../workshop/cut-colors";
import type { MeshDesk, Slab } from "../workshop/mesh-desk";
import { extent } from "../workshop/mesh-file";
import { AMS_INKS, cellsOf, marksOf, MOST_INKS, type Ink } from "../workshop/mesh-ink";
import { calm } from "../motion";
import type { Kind, Step } from "../workshop/mesh-tones";
import { facesOut, inBox } from "../workshop/paint-find";
import { ball, dab, dye, hasTint, type Cell } from "../workshop/paint-tree";
import { dropPainting, fetchPainting, keepPainting, separateColors, useHoldCreation, useRefreshAi } from "./data";
import { COLORS, paintOf, partAt, poseFor, seat, type Look, type Piece } from "./piece";

export type Tool = "turn" | "brush" | "fill" | "erase";

interface Patch {
  part: number;
  faces: Uint32Array;
  cells: Cell[];
}
/** Quantas pinceladas dá para desfazer, e quantos triângulos elas podem guardar juntas. */
const MEMORY = 60;
const MEMORY_FACES = 4_000_000;
const facesIn = (stroke: Patch[]) => stroke.reduce((sum, { faces }) => sum + faces.length, 0);

/** A peça pronta para receber tinta, parte por parte. */
export interface Easel {
  id: string;
  divided: boolean;
  group: Group;
  canvases: PaintCanvas[];
  /** A cor de cada triângulo. As telas leem daqui: muda no lugar. */
  cells: Cell[][];
  /** A cor que a borracha traz de volta, em cada parte. */
  bases: number[];
  /** Para onde cada triângulo olha. */
  outs: Float32Array[];
  /** Pede um quadro novo; quem sabe desenhar é o palco. */
  draw: () => void;
}
function raise(id: string, divided: boolean, slabs: Slab[], cells: Cell[][], bases: number[], hexes: string[]): Easel {
  const root = new Group();
  const whole = new Box3();
  const canvases = slabs.map(({ solid, normals, finder }, part) => {
    // No arquivo a altura é z; no palco, y.
    const stand = (piece: Mesh, fine: Mesh, _slab: Mesh, tip: Mesh) => {
      const table = new Group().add(piece, fine, tip);
      table.rotation.x = -Math.PI / 2;
      return new Group().add(table);
    };
    const canvas = new PaintCanvas(solid, finder, cells[part], hexes, normals, stand as (...meshes: Mesh[]) => Group);
    const { min, max } = extent(solid.points);
    const box = new Box3(new Vector3(min[0], min[2], -max[1]), new Vector3(max[0], max[2], -min[1]));
    canvas.group.userData = { part, box };
    whole.union(box);
    root.add(canvas.group);
    return canvas;
  });
  seat(root, whole);
  return { id, divided, group: new Group().add(root), canvases, cells, bases, outs: slabs.map(({ solid }) => facesOut(solid)), draw: () => {} };
}

/** Completa as quatro cores de um AMS com as da lista que ainda não estão na peça. Quem já tem mais fica como está. */
const FILL = [2, 1, 5, 0, 6, 8, 7, 3, 4].map((i) => COLORS[i][0]);
const padded = (hexes: string[]) => [...hexes, ...FILL.filter((hex) => !hexes.includes(hex))].slice(0, Math.max(AMS_INKS, hexes.length));

/** A primeira leitura da textura, que demora. `show`: as cores chegaram, e entram no lugar da textura. */
export interface Finding {
  name: "open" | Step["name"] | "show";
  hexes: string[];
}

interface Props {
  desk: MeshDesk;
  creation: AiCreationDTO | null;
  piece: Piece | null;
  look: Look;
  onLook: (look: Look) => void;
  textured: boolean;
  onTextured: (textured: boolean) => void;
}

export function usePainting({ desk, creation, piece, look, onLook, textured, onTextured }: Props) {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const hold = useHoldCreation();
  const refresh = useRefreshAi();
  const ready = piece?.ready ?? null;
  const id = ready && piece!.id === creation?.id ? piece!.id : null;

  /** `edit`: pintando. `preview`: vendo as cores da textura, sem nada guardado ainda. */
  const [mode, setMode] = useState<"edit" | "preview" | null>(null);
  const [easel, setEasel] = useState<Easel | null>(null);
  /** A peça tem pintura valendo. */
  const [has, setHas] = useState(false);
  /** A criação cuja pintura já foi trazida, ou que não tinha nenhuma. */
  const [settled, setSettled] = useState<string | null>(null);
  const [trouble, setTrouble] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [finding, setFinding] = useState<Finding | null>(null);
  const [hexes, setHexes] = useState<string[]>([]);
  const [tint, setTint] = useState(0);
  const [tool, setTool] = useState<Tool>("brush");
  /** Largura do pincel, em mm da peça impressa. */
  const [size, setSize] = useState(8);
  const [angle, setAngle] = useState(35);
  /** As cores achadas na textura, e quais delas ficam. */
  const [kinds, setKinds] = useState<Kind[]>([]);
  const [keep4, setKeep4] = useState<number[]>([]);
  /** Muda a cada pincelada, e a cada pintura que o worker passa a usar nas contas. */
  const [version, setVersion] = useState(0);
  const [kept, setKept] = useState(0);
  const [shot, setShot] = useState(0);
  const [saved, setSaved] = useState<"saving" | "saved" | "failed" | null>(null);

  const now = { creation, look, hexes, tint, mode, has };
  const latest = useRef(now);
  latest.current = now;
  const board = useRef<Easel | null>(null);
  const undo = useRef<Patch[][]>([]);
  const redo = useRef<Patch[][]>([]);
  const stroke = useRef(new Map<number, Map<number, Cell>>());
  /** O que o balde vai pegar, onde o cursor está. */
  const sea = useRef<{ part: number; from: number; wet: Uint8Array; faces: number[] } | null>(null);
  const dirty = useRef(false);
  const stored = useRef(false);
  /** A textura estava à vista quando a pessoa pediu para separar as cores. */
  const sawSkin = useRef(false);
  const timer = useRef(0);
  const warned = useRef(false);
  const queue = useRef(Promise.resolve());
  const asked = useRef(0);
  const backup = useRef<{ hexes: string[]; bases: number[]; cells: Cell[][]; has: boolean } | null>(null);

  const frame = useRef(0);
  const redraw = () => {
    frame.current ||= requestAnimationFrame(() => {
      frame.current = 0;
      board.current?.canvases.forEach((canvas) => canvas.flush());
      board.current?.draw();
    });
  };
  const forget = () => {
    undo.current = [];
    redo.current = [];
    stroke.current = new Map();
    sea.current = null;
  };
  /** Troca a pintura inteira da tela. */
  const pour = (cells: Cell[][], bases: number[], next: string[]) => {
    const { current } = board;
    if (!current) return;
    current.bases = bases;
    cells.forEach((own, part) => {
      const mine = current.cells[part];
      for (let face = 0; face < mine.length; face++) mine[face] = own[face];
      current.canvases[part].light([]);
      current.canvases[part].recolor(next);
    });
    forget();
    latest.current.hexes = next;
    setHexes(next);
    setVersion((old) => old + 1);
    redraw();
  };

  // ---- Guardar ----

  const inkNow = ({ bases, cells }: Easel): Ink => ({ hexes: latest.current.hexes, bases: [...bases], marks: cells.map(marksOf) });
  const pack = (own: Easel) => {
    const packed = desk.ask("inkKeep", { ink: inkNow(own), divided: own.divided });
    packed.then(
      () => setKept((old) => old + 1),
      () => {},
    );
    return packed;
  };
  const keep = () => {
    const own = board.current;
    window.clearTimeout(timer.current);
    if (!own || !dirty.current) return queue.current;
    dirty.current = false;
    // O retrato da pintura sai agora; o envio espera o anterior terminar.
    const packed = pack(own);
    setHas(true);
    setSaved("saving");
    queue.current = queue.current.then(async () => {
      try {
        const answer = await keepPainting(own.id, await packed);
        hold(answer);
        if (board.current !== own) return;
        stored.current = true;
        warned.current = false;
        if (!dirty.current) setSaved("saved");
      } catch (error) {
        if (board.current === own) {
          dirty.current = true;
          setSaved("failed");
          // Tenta de novo sozinho, e avisa uma vez só.
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => void keepNow.current(), 8000);
          if (warned.current) return;
          warned.current = true;
        }
        showToast(isAxiosError(error) ? extractErrorMessage(error, "Não consegui guardar a pintura. Veja a sua conexão.") : (error as Error).message, "error");
      }
    });
    return queue.current;
  };
  const touch = () => {
    dirty.current = true;
    setSaved(null);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void keepNow.current(), 2000);
  };
  const keepNow = useRef(keep);
  keepNow.current = keep;
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => (dirty.current || saved === "saving") && event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saved]);

  // ---- Abrir ----

  const failed = (error: unknown, text: string) => showToast(isAxiosError(error) ? extractErrorMessage(error, text) : error instanceof Error ? error.message : text, "error");
  const seat4 = (own: Easel, ink: string[], first: number) => {
    board.current = own;
    forget();
    // Quem chamou usa as cores antes de a tela se desenhar de novo.
    latest.current.hexes = ink;
    setHexes(ink);
    setTint(first);
    setEasel(own);
    setVersion((old) => old + 1);
  };
  useEffect(() => {
    if (!id || !piece) return;
    let alive = true;
    const painting = latest.current.creation?.painting ?? null;
    const { divided } = piece;
    stored.current = !!painting;
    setMode(null);
    setHas(false);
    setTrouble(false);
    setSaved(null);
    if (!painting) setSettled(id);
    else
      void (async () => {
        try {
          const [bytes, slabs] = await Promise.all([fetchPainting(id, painting), desk.ask("easel", { divided })]);
          const ink = await desk.ask("inkOpen", { bytes: new Uint8Array(bytes), divided });
          if (!alive) return;
          const four = padded(ink.hexes);
          seat4(raise(id, divided, slabs, ink.marks.map(cellsOf), ink.bases, four), four, Math.max(0, four.findIndex((_, i) => !ink.bases.includes(i))));
          setHas(true);
          onTextured(false);
          setKept((old) => old + 1);
        } catch {
          if (alive) setTrouble(true);
        } finally {
          if (alive) setSettled(id);
        }
      })();
    return () => {
      alive = false;
      asked.current++;
      if (latest.current.mode !== "preview") void keepNow.current();
      window.clearTimeout(timer.current);
      dirty.current = false;
      const own = board.current;
      board.current = null;
      own?.group.removeFromParent();
      own?.group.traverse((object) => "geometry" in object && (object as Mesh).geometry.dispose());
      setEasel(null);
      setBusy(null);
      setFinding(null);
    };
    // A pintura é trazida uma vez por peça: depois, quem manda é a tela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desk, ready, id]);

  /** A peça com a cor que ela tem sem pintura. */
  const fresh = (count: number) => {
    const paint = paintOf(latest.current.look, count);
    const own = [...new Set(paint)];
    const inks = padded(own);
    return { hexes: inks, bases: paint.map((hex) => own.indexOf(hex)), first: own.length % inks.length };
  };
  const setUp = async (): Promise<boolean> => {
    if (!id || !piece) return false;
    if (board.current) {
      if (latest.current.has) return true;
      const { hexes, bases, first } = fresh(board.current.cells.length);
      pour(
        board.current.cells.map((own, part) => new Array<Cell>(own.length).fill(bases[part])),
        bases,
        hexes,
      );
      setTint(first);
      return true;
    }
    setBusy("Preparando a peça…");
    const turn = ++asked.current;
    try {
      const slabs = await desk.ask("easel", { divided: piece.divided });
      if (turn !== asked.current) return false;
      const { hexes, bases, first } = fresh(slabs.length);
      seat4(raise(id, piece.divided, slabs, slabs.map(({ solid }, part) => new Array<Cell>(solid.faces.length / 3).fill(bases[part])), bases, hexes), hexes, first);
      return true;
    } catch (error) {
      if (turn === asked.current) {
        failed(error, "Não consegui preparar a peça para pintar.");
        setMode(null);
      }
      return false;
    } finally {
      if (turn === asked.current) setBusy(null);
    }
  };
  const start = () => {
    if (busy || !id) return;
    setMode("edit");
    setSaved(null);
    onTextured(false);
    void setUp();
  };

  // ---- Pintar ----

  const scale = ready ? poseFor(ready.opened, look).scale : 1;
  const radius = size / 2 / scale;
  const put = (part: number, faces: ArrayLike<number>, next: (cell: Cell, face: number) => Cell) => {
    const { cells, canvases } = board.current!;
    const own = cells[part];
    let old = stroke.current.get(part);
    if (!old) stroke.current.set(part, (old = new Map()));
    const changed: number[] = [];
    for (let i = 0; i < faces.length; i++) {
      const face = faces[i];
      const cell = next(own[face], face);
      if (cell === own[face]) continue;
      if (!old.has(face)) old.set(face, own[face]);
      own[face] = cell;
      changed.push(face);
    }
    if (!changed.length) return;
    sea.current = null;
    canvases[part].refresh(changed);
    redraw();
  };
  const settle = () => {
    const patches = [...stroke.current].filter(([, { size }]) => size).map(([part, old]): Patch => ({ part, faces: Uint32Array.from(old.keys()), cells: [...old.values()] }));
    stroke.current = new Map();
    if (!patches.length) return;
    const past = undo.current;
    past.push(patches);
    for (let total = past.reduce((sum, one) => sum + facesIn(one), 0); past.length > 1 && (past.length > MEMORY || total > MEMORY_FACES); ) total -= facesIn(past.shift()!);
    redo.current = [];
    setVersion((old) => old + 1);
    touch();
  };
  const swap = ({ part, faces, cells }: Patch): Patch => {
    const { cells: all, canvases } = board.current!;
    const old = Array.from(faces, (face) => all[part][face]);
    faces.forEach((face, i) => (all[part][face] = cells[i]));
    canvases[part].refresh(faces);
    return { part, faces, cells: old };
  };
  const step = (from: "undo" | "redo") => {
    const [take, give] = from === "undo" ? [undo, redo] : [redo, undo];
    const last = board.current && !stroke.current.size && take.current.pop();
    if (!last) return;
    give.current.push(last.map(swap));
    sea.current = null;
    setVersion((old) => old + 1);
    touch();
    redraw();
  };

  /** Até onde o balde vai: a mesma cor, enquanto a superfície não dobra mais que o ângulo. */
  const flood = (part: number, face: number, from: number) => {
    const last = sea.current;
    if (last && last.part === part && last.from === from && last.wet[face]) return last;
    const { cells, canvases, outs } = board.current!;
    const { near } = canvases[part].finder;
    const [own, out] = [cells[part], outs[part]];
    const bend = angle >= 180 ? -2 : Math.cos((angle * Math.PI) / 180);
    const wet = new Uint8Array(own.length);
    const faces = [face];
    wet[face] = 1;
    for (let at = 0; at < faces.length; at++) {
      const one = faces[at];
      // Triângulo de duas cores é divisa: a tinta corre por ela, mas não passa para o outro lado.
      const edge = at > 0 && typeof own[one] !== "number";
      for (let k = 0; k < 3; k++) {
        const next = near[one * 3 + k];
        if (next < 0 || wet[next] || (edge && typeof own[next] === "number") || !hasTint(own[next], from)) continue;
        if (out[one * 3] * out[next * 3] + out[one * 3 + 1] * out[next * 3 + 1] + out[one * 3 + 2] * out[next * 3 + 2] < bend) continue;
        wet[next] = 1;
        faces.push(next);
      }
    }
    return (sea.current = { part, from, wet, faces });
  };
  const under = (hit: Intersection) => {
    const part = partAt(hit.object) ?? 0;
    const face = hit.faceIndex!;
    const canvas = board.current!.canvases[part];
    const spot = canvas.spotOf(hit);
    return { part, face, canvas, spot, from: tintAt(board.current!.cells[part][face], ...canvas.corners(face), spot) };
  };
  const daub = (hit: Intersection) => {
    const { part, face: own, canvas, spot } = under(hit);
    const out = board.current!.outs[part];
    const ink = tool === "erase" ? board.current!.bases[part] : tint;
    canvas.aim(spot, radius);
    // Parede fina: o pincel não atravessa para o lado de trás.
    const facing = (face: number) => out[face * 3] * out[own * 3] + out[face * 3 + 1] * out[own * 3 + 1] + out[face * 3 + 2] * out[own * 3 + 2] > -0.35;
    const faces = inBox(
      canvas.finder,
      spot.map((value) => value - radius),
      spot.map((value) => value + radius),
    ).filter(facing);
    const form = ball(spot, radius);
    const least = Math.min(0.8, Math.max(0.25, size / 20)) / scale;
    put(part, faces, (cell, face) => dab(cell, ...canvas.corners(face), form, ink, least));
  };
  const rest = (but = -1) =>
    board.current?.canvases.forEach((canvas, part) => {
      if (part === but) return;
      canvas.aim(null);
      canvas.light([]);
    });
  const live = mode === "edit" && !!easel && !textured;
  const hand: Hand | undefined =
    !live || tool === "turn"
      ? undefined
      : {
          press(hit) {
            if (tool === "fill") return false;
            daub(hit);
            return true;
          },
          glide(hit, pressed) {
            if (!board.current) return;
            if (!hit) rest();
            else if (tool === "fill") {
              const { part, face, canvas, from } = under(hit);
              rest(part);
              const old = sea.current;
              const next = flood(part, face, from);
              if (next !== old) canvas.light(from === tint ? [] : next.faces);
            } else if (pressed) return daub(hit);
            else {
              const { part, canvas, spot } = under(hit);
              rest(part);
              canvas.aim(spot, radius);
            }
            redraw();
          },
          lift: settle,
          drop() {
            // Entrou o segundo dedo: era zoom, e não tinta.
            for (const [part, old] of stroke.current) if (old.size) swap({ part, faces: Uint32Array.from(old.keys()), cells: [...old.values()] });
            stroke.current = new Map();
            sea.current = null;
            rest();
            redraw();
          },
        };
  const tap = (hit: Intersection | null) => {
    if (!live || tool !== "fill" || !hit) return;
    const { part, face, from } = under(hit);
    if (from === tint) return;
    const { faces } = flood(part, face, from);
    rest();
    put(part, faces, (cell) => dye(cell, from, tint));
    settle();
  };
  const paintAll = () => {
    board.current?.cells.forEach((own, part) =>
      put(
        part,
        Uint32Array.from({ length: own.length }, (_, face) => face),
        () => tint,
      ),
    );
    settle();
  };
  useEffect(() => {
    sea.current = null;
    rest();
    redraw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool, angle, tint, live]);

  const recolor = (hex: string) => {
    const color = hex.toUpperCase();
    const same = hexes.indexOf(color);
    // Duas vezes a mesma cor seria o mesmo filamento em dois lugares do AMS.
    if (same >= 0) return setTint(same);
    const next = hexes.map((one, i) => (i === tint ? color : one));
    setHexes(next);
    latest.current.hexes = next;
    board.current?.canvases.forEach((canvas) => canvas.recolor(next));
    redraw();
    touch();
  };
  /** Mais um filamento, já na mão de quem pinta. */
  const addInk = () => {
    if (hexes.length >= MOST_INKS) return;
    const next = [...hexes, [...FILL, "#8C8C8C", "#5A3A22", "#F7C9B6", "#7FC8A9", "#1F3A5F", "#C9A227", "#A0522D"].find((hex) => !hexes.includes(hex)) ?? "#777777"];
    setHexes(next);
    latest.current.hexes = next;
    board.current?.canvases.forEach((canvas) => canvas.recolor(next));
    setTint(next.length - 1);
  };

  /** Quanto da peça cada cor cobre, de 0 a 1. */
  const shares = useMemo(() => {
    if (!easel) return [];
    const sums = new Array<number>(hexes.length).fill(0);
    for (const canvas of easel.canvases) canvas.areas(hexes.length).forEach((area, i) => (sums[i] += area));
    const all = sums.reduce((sum, area) => sum + area, 0) || 1;
    return sums.map((area) => area / all);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [easel, version, hexes.length]);

  // ---- Terminar e tirar ----

  const drop = async (next: Look | null) => {
    const own = board.current;
    await queue.current;
    try {
      if (own && stored.current) hold(await dropPainting(own.id));
      if (board.current !== own) return;
      stored.current = false;
      if (next) onLook(next);
      setHas(false);
      setShot((old) => old + 1);
    } catch (error) {
      failed(error, "Não consegui tirar a pintura. Veja a sua conexão e tente de novo.");
    }
  };
  /** Cada parte numa cor só não precisa de pintura: vira a cor da parte. */
  const plainLook = (): Look | null => {
    const { current } = board;
    if (!current) return null;
    const paint = current.cells.map((own) => (typeof own[0] === "number" && own.every((cell) => cell === own[0]) ? hexes[own[0]] : null));
    if (!paint.every((hex) => hex && COLORS.some(([one]) => one === hex))) return null;
    const color = paint[0]!;
    return { ...latest.current.look, color, parts: Object.fromEntries(paint.flatMap((hex, part) => (hex === color ? [] : [[part, hex!]]))) };
  };
  const finish = () => {
    settle();
    setMode(null);
    rest();
    redraw();
    onTextured(false);
    if (!board.current) return;
    const plain = plainLook();
    if (plain) {
      window.clearTimeout(timer.current);
      dirty.current = false;
      void drop(plain);
    } else {
      void keep();
      setShot((old) => old + 1);
    }
  };
  const remove = () => void drop(null);

  // ---- As cores da textura ----

  const tones = async (pick: number | number[], first = false) => {
    if (!piece) return;
    const turn = ++asked.current;
    setBusy(first ? "Achando as cores…" : "Trocando as cores…");
    try {
      const ink = await desk.ask("tones", { bytes: piece.bytes, pick }, (step) => first && turn === asked.current && setFinding(step));
      if (turn !== asked.current || !board.current) return;
      pour(ink.marks.map(cellsOf), ink.bases, ink.hexes);
      setKinds(ink.kinds);
      setKeep4(ink.keep);
      setTint(0);
      if (first) setFinding(calm() ? null : { name: "show", hexes: ink.hexes });
    } catch (error) {
      if (turn !== asked.current) return;
      failed(error, "Não consegui separar as cores desta textura.");
      discard();
    } finally {
      if (turn === asked.current) setBusy(null);
    }
  };
  const separate = async () => {
    if (busy || !id) return;
    setMode("preview");
    setKinds([]);
    setKeep4([]);
    setFinding({ name: "open", hexes: [] });
    sawSkin.current = textured;
    onTextured(false);
    if (!(await setUp()) || !board.current) return setFinding(null);
    await queue.current;
    // Enquanto isso, a pessoa pode ter desistido ou trocado de peça.
    if (latest.current.mode !== "preview" || !board.current) return setFinding(null);
    const { bases, cells } = board.current;
    backup.current = { hexes: latest.current.hexes, bases: [...bases], cells: cells.map((own) => own.slice()), has: latest.current.has };
    await tones(MOST_INKS, true);
  };
  /** Tira ou devolve uma das cores achadas. */
  const toggle = (kind: number) => {
    const on = keep4.includes(kind);
    if (on && keep4.length <= 2) return showToast("A separação precisa de pelo menos 2 cores. Ponha outra antes de tirar esta.", "error");
    if (!on && keep4.length >= MOST_INKS) return showToast(`O arquivo leva até ${MOST_INKS} cores. Tire uma antes de pôr esta.`, "error");
    const next = on ? keep4.filter((one) => one !== kind) : [...keep4, kind].sort((a, b) => a - b);
    setKeep4(next);
    void tones(next);
  };
  const discard = () => {
    asked.current++;
    setBusy(null);
    setFinding(null);
    const old = backup.current;
    backup.current = null;
    if (old && board.current) {
      latest.current.hexes = old.hexes;
      pour(old.cells, old.bases, old.hexes);
      // Uma tentativa de aplicar pode ter deixado as cores da prévia valendo nas contas.
      if (old.has) void pack(board.current);
    }
    // Volta ao que estava na tela. Sem pintura, é a textura que mostra como a peça é.
    onTextured(sawSkin.current || !latest.current.has);
    setMode(null);
  };
  const apply = async (price: number) => {
    const own = board.current;
    if (!own || busy) return;
    setBusy("Guardando as cores…");
    const four = padded(hexes);
    try {
      latest.current.hexes = four;
      const { creation: next, charged, balance } = await separateColors(own.id, await pack(own), price);
      hold(next);
      refresh();
      showToast(`Cores separadas.${charged ? ` Usou ${plainCredits(charged)}; ${balance === 1 ? "resta" : "restam"} ${balance}.` : ""} Agora ajuste como quiser.`, "success");
      if (board.current !== own) return;
      backup.current = null;
      stored.current = true;
      dirty.current = false;
      setHexes(four);
      own.canvases.forEach((canvas) => canvas.recolor(four));
      setHas(true);
      setSaved("saved");
      setTool("brush");
      setMode("edit");
      onTextured(false);
      setShot((old) => old + 1);
    } catch (error) {
      latest.current.hexes = hexes;
      failed(error, "Não consegui guardar as cores. Nada foi cobrado. Tente de novo.");
      refresh();
      if (isAxiosError(error) && error.response?.status === 402) navigate("/planos", { state: { from: "/estudio-ia" } });
    } finally {
      setBusy(null);
    }
  };

  return {
    mode,
    easel,
    /** A pintura aparece no lugar da peça lisa. */
    painted: !!easel && (mode === "edit" || has || (mode === "preview" && kinds.length > 0)),
    has,
    /** A pintura guardada ainda não chegou: o palco espera por ela. */
    waiting: !!creation?.painting && settled !== creation.id,
    trouble,
    busy,
    finding,
    /** As cores já tomaram o lugar da textura. */
    found: () => setFinding(null),
    hexes,
    shares,
    used: shares.filter((share) => share > 0).length,
    tint,
    setTint,
    tool,
    setTool,
    size,
    setSize,
    angle,
    setAngle,
    recolor,
    addInk: hexes.length < MOST_INKS ? addInk : null,
    paintAll,
    undo: () => step("undo"),
    redo: () => step("redo"),
    canUndo: undo.current.length > 0,
    canRedo: redo.current.length > 0,
    saved,
    start,
    finish,
    remove,
    kinds,
    keep: keep4,
    toggle,
    separate: () => void separate(),
    most: (count: number) => void tones(count),
    apply: (price: number) => void apply(price),
    discard,
    hand,
    tap,
    shot,
    kept,
    /** Os filamentos da pintura que vale no arquivo. */
    inks: has && mode !== "preview" ? hexes : null,
  };
}
export type Painting = ReturnType<typeof usePainting>;
