/**
 * Cinco jeitos de montar peça que os modelos do dia a dia repetem: placa com nome, organizador com a
 * placa no trilho, corpo redondo, estojo de tampa que corre e placa de parede com braços. Cada modelo diz só o que é dele.
 */
import { rr, soft } from "./bits";
import { facade, filled, phrase, sideways, slate, text } from "./daily-bits";
import { designRegion, iconOutline, type Design, type DesignObject, type DesignPreset } from "./design";
import { boundsOf, intersect, normalize, offset, rect, strokeLines, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, EMPTY, field, fitText, iconAt, moods, num, on, paint, patternGroup, PATTERN_DEFAULTS, railBase, textAt, type Built, type BuiltObject, type Field, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { ICONS, printOn } from "./models-class";
import { color, cutWarning, LILITA, pair } from "./models-school";
import { hangCuts, plateField, plateOutline, plateSlabs, edgeAt, type PlateKind } from "./plates";
import { BASE, grooves, noBorder, RAIL, slidingPlate, UPPER, write } from "./school-bits";
import { renameBeside } from "./snug";

/** Largura, altura e centro de um lugar livre. */
export type Room = [w: number, h: number, x: number, y: number];
export const BIG = ["Passa da mesa de 180 mm. Use a de 256 mm."];

// ---- Cores ----

/** Placa, nome, detalhe e estampa: o detalhe vai por cima da placa. */
export const INKS: Record<string, string[]> = {
  Uva: ["#6B3FD1", "#FFFFFF", "#FFC94D", "#8A66E0"], Céu: ["#2F8FE0", "#FFFFFF", "#FFE08A", "#6DB4EE"], Menta: ["#9ADBCB", "#17544A", "#FFFFFF", "#BDE8DD"],
  Rosa: ["#F29AB6", "#FFFFFF", "#8C2F50", "#F7BACD"], Coral: ["#FF7F66", "#FFFFFF", "#2B2350", "#FFA592"], Folha: ["#4F8A4C", "#FFFFFF", "#FFE08A", "#6BA368"],
  Creme: ["#FFF8EC", "#5B432C", "#C79A4A", "#EFE5D0"], Carbono: ["#2A2D37", "#FFFFFF", "#F2762E", "#3C404D"], Branco: ["#F7F7F5", "#1D1F27", "#7A4FD0", "#E4E5EA"],
};
/** Corpo, nome, placa e estampa: o nome vai por cima da placa. */
export const COATS: Record<string, string[]> = {
  Uva: ["#7A4FD0", "#2B2350", "#FFFFFF", "#E5DCF8"], Céu: ["#3E9BE0", "#17375E", "#FFFFFF", "#D3E8F8"], Menta: ["#9ADBCB", "#17544A", "#FFFFFF", "#D7F0E9"],
  Rosa: ["#F4B8C9", "#8C2F50", "#FFFFFF", "#FBE2EA"], Coral: ["#FF7F66", "#7A2A1C", "#FFF6EC", "#FFD9CF"], Folha: ["#4F8A4C", "#24451F", "#F6F2DE", "#DDE5C6"],
  Areia: ["#EADBC4", "#5B432C", "#FFFBF3", "#F1E6D2"], Carbono: ["#2E313C", "#FFFFFF", "#7A4FD0", "#9D7AE2"], Oficina: ["#2E313C", "#1D1F27", "#FFC93C", "#FFDB7D"],
};

// ---- O que todos têm ----

export interface Spec {
  label: string;
  summary: string;
  /** Figura de abertura, ao lado do nome. Vazio abre só com o nome. */
  icon: string;
  icons?: [label: string, icon: string][];
  /** A figura em cima do nome, e não ao lado. */
  stacked?: boolean;
  tint: string;
  tints?: Record<string, string[]>;
  /** O que cada cor pinta: a, b, c e, se houver, d. */
  paints: [a: string, b: string, c: string, d?: string];
  tone?: string;
  canvas?: number;
  elevation?: number;
  azimuth?: number;
  maxNames?: number;
  defaults: Params;
  fields?: Field[];
  measures?: Field[];
  notes: string[];
}
/** Figura estreita e alta encolhe até a altura da letra: senão ela manda no tamanho do nome. */
const beside = (value: string, icon: string) => pair(value, icon, 0, 90, 18, 18).map((object) => {
  if (object.kind !== "icon") return object;
  const box = boundsOf(iconOutline(object.icon));
  const ratio = box ? (box.maxY - box.minY) / (box.maxX - box.minX) : 1;
  return ratio > 1.08 ? { ...object, size: 18 / ratio } : object;
});
const above = (value: string, icon: string): DesignObject[] => [...(icon ? [iconAt(icon, 0, 15, 36)] : []), textAt(LILITA, value, 0, icon ? -18 : 0, fitText(value, 62, 17))];
export const MARKS: [string, string][] = [["Só o nome", ""], ["Estrela", "star"], ["Coração", "heart"], ["Raio", "bolt"], ["Coroa", "crown"]];

function frame(spec: Spec, title: string, tints: Record<string, string[]>, more: Field[], sizes: Field[]): Omit<StudioModel, "build"> {
  const draw = spec.stacked ? above : beside;
  const colors = spec.tints ?? tints;
  const [a, b, c, p] = colors[spec.tint] ?? Object.values(colors)[0];
  const list: DesignPreset[] = (spec.icons ?? ICONS).map(([name, icon]) => ({ key: name, label: name, objects: ({ text: value }) => draw(value, icon) }));
  return {
    ...BASE,
    label: spec.label,
    summary: spec.summary,
    elevation: spec.elevation ?? 0.2,
    azimuth: spec.azimuth ?? -0.32,
    canvas: spec.canvas ?? 130,
    maxNames: spec.maxNames ?? 12,
    presets: { size: 96, keep: () => false, own: list },
    defaults: { ...PATTERN_DEFAULTS, ...spec.defaults, colorA: a, colorB: b, colorC: c, colorP: p, ...(spec.paints[3] ? { colorD: spec.tone ?? "#FFC93C" } : {}) },
    groups: [
      { label: title, open: true, fields: [...more, ...(spec.fields ?? [])] },
      { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorP"], colors), color("colorA", spec.paints[0]), color("colorB", spec.paints[1]), color("colorC", spec.paints[2]), ...(spec.paints[3] ? [color("colorD", spec.paints[3])] : [])] },
      { label: "Medidas", fields: [...(spec.measures ?? []), ...sizes] },
      patternGroup(),
    ],
    defaultDesign: (_, value) => ({ format: { kind: "bar", size: 96 }, objects: draw(value, spec.icon), border: noBorder }),
    ...(spec.stacked ? {} : { rename: renameBeside(66.6, 18) }),
    printNotes: spec.notes,
  };
}
/** O desenho no lugar dele. Encolhe mais um pouco quando a forma é redonda e o canto do nome encosta. */
function settle(design: Design, [w, h, x, y]: Room, free: Poly[], most = 1.6, spin = 0): { design: Design; drawn: Poly[]; kept: Poly[] } {
  const a = (spin * Math.PI) / 180;
  const lay = (k: number): Design => {
    if (!spin) return filled(design, w * k, h * k, x, y, most * k);
    const flat = filled(design, h * k, w * k, 0, 0, most * k);
    return { ...flat, objects: flat.objects.map((one) => ({ ...one, x: x + one.x * Math.cos(a) - one.y * Math.sin(a), y: y + one.x * Math.sin(a) + one.y * Math.cos(a), rotation: one.rotation + spin })) };
  };
  let last = lay(1);
  for (const k of [0.92, 0.84, 0.76, 0.68, 0.6, 0.5]) {
    if (!subtract(offset(designRegion(last), 0.6), free).length) break;
    last = lay(k);
  }
  const drawn = designRegion(last);
  return { design: last, drawn, kept: intersect(drawn, free) };
}

// ---- Placa com nome ----

export interface Face {
  plate: Poly[];
  /** Furos e rasgos que atravessam. */
  cuts?: Poly[];
  room: Room;
  /** Onde a frase vai. Sem isto, embaixo do nome. */
  line?: Room;
  /** Nome de pé, em graus: 90 lê de baixo para cima. */
  spin?: number;
  /** O filete não contorna os furos, só a borda. */
  bare?: boolean;
}
export interface Ink { part: string; color: SlabColor; region: Poly[]; high?: number }
export interface Scene {
  params: Params; T: number; face: Face; outline: Poly[]; kept: Poly[]; design: Design;
}
export interface Extra { slabs?: Slab[]; objects?: BuiltObject[]; ghosts?: BuiltObject[]; warnings?: string[]; notes?: string[]; ground?: number; size?: Built["size"]; largest?: Built["largest"]; flat?: Slab[] }
export interface FlatSpec extends Spec {
  /** Nome do objeto no fatiador. */
  piece: string;
  shapes: Record<string, [label: string, draw: (params: Params) => Face]>;
  shapeLabel?: string;
  /** A frase de fábrica. Sem isto, a peça não tem frase. */
  line?: string;
  lineLabel?: string;
  /** Recado de fábrica das costas. */
  verso?: string;
  trim?: boolean;
  thick?: [value: number, min: number, max: number];
  /** Desenhos do próprio modelo, que a estampa e o filete respeitam. */
  inks?: (face: Face, params: Params, variant: string, index: number) => Ink[];
  /** Largura do pé. Com ele, a peça ganha base com rasgo e fica em pé. */
  foot?: (params: Params) => number;
  /** Várias peças iguais, cada uma com a sua escrita: uma por item da lista. `solo` deixa o nome só na primeira. */
  variants?: { list: (params: Params) => string[]; across: number; solo?: boolean };
  /** Rebaixo na frente: o que se encaixa por cima. */
  sunk?: (face: Face, params: Params, variant: string) => { region: Poly[]; deep: number };
  /** Rebaixo nas costas: ímã, encaixe. */
  hollow?: (face: Face, params: Params) => { region: Poly[]; deep: number };
  also?: (scene: Scene) => Extra;
}
/** Peça que imprime deitada: contorno, nome, frase, filete e recado atrás. */
export function flat(spec: FlatSpec): StudioModel {
  const kinds = Object.keys(spec.shapes);
  const [thick, thin, fat] = spec.thick ?? [3, 2, 5];
  const all: Params = { body: kinds[0], depth: thick, relief: 0.8, trim: spec.trim !== false, flip: false, ...(spec.line === undefined ? {} : { line: spec.line }), ...(spec.verso === undefined ? {} : { verso: spec.verso }), ...spec.defaults };
  const sketch = Object.fromEntries(Object.entries(spec.shapes).map(([kind, [name, draw]]) => [kind, [name, () => { const one = draw({ ...all, body: kind }); return subtract(one.plate, one.cuts ?? []); }]])) as Record<string, [string, () => Poly[]]>;
  return {
    ...frame({ ...spec, defaults: all }, spec.piece, INKS, [
      ...(kinds.length > 1 ? [choice("body", spec.shapeLabel ?? "Formato", sketch)] : []),
      ...(spec.line === undefined ? [] : [{ kind: "text", key: "line", label: spec.lineLabel ?? "Frase", hint: "Vazio não sai.", placeholder: spec.line || "Uma frase curta", most: 36 } as Field]),
      ...(spec.verso === undefined ? [] : [{ kind: "text", key: "verso", label: "Recado atrás", hint: "Sai rente e liso.", placeholder: spec.verso || "Com carinho", most: 48 } as Field, { kind: "toggle", key: "flip", label: "Mostrar o verso", hint: "Só na tela." } as Field]),
      ...(spec.trim === undefined ? [{ kind: "toggle", key: "trim", label: "Filete em volta" } as Field] : []),
    ], [field("depth", "Espessura", [thin, fat, 0.2]), field("relief", "Altura do nome", [0.4, 1.6, 0.2])]),
    build(design0, params): Built {
      const face = (spec.shapes[String(params.body)] ?? spec.shapes[kinds[0]])[1](params);
      const [T, rise] = [num(params, "depth"), num(params, "relief")];
      const foot = spec.foot?.(params) ?? 0;
      const sole = (boundsOf(face.plate)?.minY ?? 0) - 5;
      const outline = subtract(foot ? unite(face.plate, [rect(-foot / 2, sole, foot / 2, sole + 13)]) : face.plate, face.cuts ?? []);
      // O filete segue a placa, sem descer pelo pé.
      const frame0 = face.bare ? face.plate : foot ? subtract(face.plate, face.cuts ?? []) : outline;
      const list = spec.variants?.list(params) ?? [""];
      const inks = spec.inks?.(face, params, list[0] ?? "", 0) ?? [];
      const pit = spec.sunk?.(face, params, list[0] ?? "");
      const ink = [...inks.flatMap(({ region }) => region), ...(pit?.region ?? [])];
      const [rw, rh, rx, ry] = face.room;
      const line = spec.line === undefined ? "" : text(params, "line");
      // Com frase, o nome sobe e ela fica com o quarto de baixo do lugar.
      const tall = line && !face.line ? rh * 0.68 : rh;
      const [lw, lh, lx, ly] = face.line ?? [rw * 0.94, rh * 0.24, rx, ry - rh / 2 + rh * 0.13];
      const edge = on(params, "trim") ? 3.2 : 1.2;
      const free = subtract(offset(outline, -edge), offset(ink, 0.8));
      // A frase encolhe até sair da borda, como o nome.
      const fits = [1, 0.88, 0.76, 0.64, 0.54, 0.46].map((k) => () => phrase(line, lw * k, lh * Math.max(k, 0.8), lx, ly));
      const words = line ? (fits.find((draw) => !subtract(draw(), free).length) ?? fits[fits.length - 1])() : [];
      const { design, drawn, kept } = settle(design0, [rw, tall, rx, ry + (rh - tall) / 2], free, 1.6, face.spin);
      const rim = on(params, "trim") ? subtract(subtract(offset(frame0, -1.4), offset(frame0, -2.4)), offset([...kept, ...words, ...ink, ...(face.bare ? face.cuts ?? [] : [])], 0.8)) : [];
      const print = printOn(offset(outline, on(params, "trim") ? -2.2 : -0.4), params, kept, [...words, ...ink]);
      const verso = spec.verso === undefined ? "" : text(params, "verso");
      const back = spec.hollow?.(face, params);
      const marks = [{ part: "Recado", color: "b" as SlabColor, region: verso ? phrase(verso, rw * 0.92, Math.min(rh * 0.7, 20), -rx, ry) : [] }];
      const body = slate(spec.piece, "a", outline, T, marks);
      const scene: Scene = { params, T, face, outline, kept, design };
      const extra = spec.also?.(scene) ?? {};
      const dug = (slabs: Slab[], hole?: { region: Poly[]; deep: number }) => (hole?.region.length ? slabs.flatMap((slab): Slab[] => { const z = T - hole.deep; return slab.z1 <= z + 0.01 ? [slab] : slab.z0 >= z - 0.01 ? [{ ...slab, region: subtract(slab.region, hole.region) }] : [{ ...slab, z1: z }, { ...slab, z0: z, region: subtract(slab.region, hole.region) }]; }) : slabs);
      const piece = (inks: Ink[], first: boolean, hole = pit) => clean([
        ...dug(back?.region.length ? body.flatMap((slab): Slab[] => (slab.part !== spec.piece || slab.z0 >= back.deep ? [slab] : slab.z1 <= back.deep ? [{ ...slab, region: subtract(slab.region, back.region) }] : [{ ...slab, z1: back.deep, region: subtract(slab.region, back.region) }, { ...slab, z0: back.deep }])) : body, hole),
        ...inks.map((one): Slab => ({ part: one.part, color: one.color, region: intersect(one.region, offset(outline, -0.4)), z0: T, z1: T + (one.high ?? 0.6) })),
        { part: "Frase e filete", color: "c", region: [...rim, ...(first || !spec.variants?.solo ? intersect(words, offset(outline, -0.8)) : [])], z0: T, z1: T + 0.6 },
        { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
        ...(first || !spec.variants?.solo ? paint("Nome", kept, T, T + rise, design) : []),
        ...(first ? extra.slabs ?? [] : []),
      ] as Slab[]);
      const slabs = piece(inks, true);
      const box = boundsOf(outline)!;
      const one = { width: box.maxX - box.minX, height: box.maxY - box.minY, depth: T + rise };
      // As outras peças da lista ficam lado a lado, na ordem em que foram escritas.
      const across = Math.min(list.length, spec.variants?.across ?? 1);
      const down = Math.ceil(list.length / across);
      const at = (i: number): Point => [((i % across) - (across - 1) / 2) * (one.width + 6), -Math.floor(i / across) * (one.height + 6)];
      const placed = (raw: Slab[], [x, y]: Point): Slab[] => raw.map((slab) => ({ ...slab, region: transform(slab.region, 1, 0, x, y) }));
      const pieces = list.length < 2 ? [slabs] : list.map((item, i) => placed(i ? piece(spec.inks?.(face, params, item, i) ?? [], false, spec.sunk?.(face, params, item)) : slabs, at(i)));
      const size = { width: across * (one.width + 6) - 6, height: down * (one.height + 6) - 6 + (foot ? 5 : 0), depth: foot ? 36 : one.depth };
      const base = foot ? railBase(foot, T, sole, "a", 36) : null;
      return {
        objects: [
          ...pieces.map((own, i): BuiltObject => ({ name: list.length > 1 ? `${spec.piece} ${list[i] || i + 1}` : spec.piece, slabs: own, turn: on(params, "flip") ? 180 : 0, ...(base ? { tray: "placa" } : {}) })),
          ...(base ? [{ ...base, slabs: clean(base.slabs), tray: "pé" }] : []),
          ...(extra.objects ?? []),
        ],
        ghosts: extra.ghosts,
        notes: extra.notes,
        warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(Math.max(one.width, one.height) > 177 ? BIG : []), ...(extra.warnings ?? [])],
        ground: extra.ground ?? (foot ? sole - 5 : box.minY - (down - 1) * (one.height + 6)),
        size: extra.size ?? size,
        largest: extra.largest ?? { width: one.width, height: one.height },
        flat: extra.flat ?? slabs,
      };
    },
  };
}

// ---- Organizador com a placa no trilho ----

export interface Plan {
  W: number;
  D: number;
  outline?: Poly[];
  /** Cada degrau: até onde o material sobe. */
  zones: { region: Poly[]; top: number }[];
  /** Cada vão: de que altura para cima ele é vazio. */
  wells: { region: Poly[]; floor: number; to?: number }[];
  /** Altura da parede da frente, onde a placa corre. */
  front: number;
  /** Largura da placa, quando não é a da frente inteira. */
  plate?: number;
  /** Altura máxima da placa. Padrão: 34 mm. */
  tall?: number;
  /** Nome de pé, em graus. */
  spin?: number;
  more?: Slab[];
  extras?: (bottom: number) => BuiltObject[];
  ghosts?: (bottom: number) => BuiltObject[];
  warnings?: string[];
}
export interface BoxSpec extends Spec { piece: string; plan: (params: Params) => Plan }
/** Corpo de uma cor só, em pé, e a placa do nome deitada, que desce no trilho da frente. */
export function box(spec: BoxSpec): StudioModel {
  return {
    ...frame({ ...spec, elevation: spec.elevation ?? 0.5, azimuth: spec.azimuth ?? -0.42, maxNames: spec.maxNames ?? 4, canvas: spec.canvas ?? 150 }, spec.piece, COATS, [], []),
    build(design0, params): Built {
      const plan = spec.plan(params);
      const { W, D } = plan;
      const outline = plan.outline ?? rr(W, D, 4);
      const ledge = 2.6;
      const pw = plan.plate ?? W - 14;
      const ph = Math.min(plan.tall ?? 34, plan.front - ledge - 1.4);
      const back = -D / 2;
      const sill = [rect(-pw / 2 - RAIL.loose - 2.2, back - RAIL.thick - RAIL.loose, pw / 2 + RAIL.loose + 2.2, back + 1.2)];
      const levels = [...new Set([0, 0.4, ledge, ledge + ph + 0.6, ...plan.zones.flatMap(({ top }) => [top - 0.5, top]), ...plan.wells.flatMap(({ floor, to }) => [floor, ...(to ? [to] : [])])].map((z) => Math.round(z * 100) / 100))].filter((z) => z >= 0).sort((a, b) => a - b);
      const inner = offset(outline, -0.4);
      const slabs = levels.slice(1).map((z1, i): Slab => {
        const z0 = levels[i];
        const z = (z0 + z1) / 2;
        const solid = union(plan.zones.filter(({ top }) => top > z).flatMap(({ region, top }) => (top - z < 0.5 ? intersect(region, inner) : region)));
        const gone = plan.wells.filter(({ floor, to }) => floor < z && (!to || to > z)).flatMap(({ region }) => region);
        const rails = z < ledge ? sill : z < ledge + ph + 0.6 ? grooves(pw, back) : [];
        const region = unite(subtract(solid, gone), rails);
        return { part: spec.piece, color: "a", region: z < 0.4 ? offset(region, -0.3) : region, z0, z1 };
      });
      const body = clean([...slabs, ...(plan.more ?? [])]);
      const plate = rr(pw, ph, 2);
      const { design, drawn, kept } = settle(design0, [pw - 10, ph - 7, 0, 0], [rect(-pw / 2 + 2.6, -ph / 2 + 1, pw / 2 - 2.6, ph / 2 - 1)], 1.5, plan.spin);
      const print = printOn(intersect(plate, [rect(-pw / 2 + 1.6, -ph, pw / 2 - 1.6, ph)]), params, kept);
      const center = ledge + ph / 2 + 0.1;
      const high = Math.max(...plan.zones.map(({ top }) => top));
      const wide = boundsOf(unite(outline, sill))!;
      return {
        objects: [
          { name: "Placa do nome", slabs: slidingPlate(pw, ph, design, kept, print, params), shiftZ: D / 2 + RAIL.loose * 0.6, tray: "placa" },
          { name: spec.piece, slabs: body, lay: { y: -center, z: 0 }, tray: "corpo" },
          ...(plan.extras?.(-center) ?? []),
        ],
        ghosts: on(params, "ghost") ? plan.ghosts?.(-center) : [],
        warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(wide.maxX - wide.minX > 177 || wide.maxY - wide.minY > 177 ? BIG : []), ...(plan.warnings ?? [])],
        ground: -center,
        size: { width: wide.maxX - wide.minX, height: high, depth: wide.maxY - wide.minY },
        largest: { width: wide.maxX - wide.minX, height: wide.maxY - wide.minY },
        flat: [{ part: "Placa", color: "c", region: plate, z0: 0, z1: 1 }, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.2 }, ...paint("Nome", kept, 1, 2, design)],
      };
    },
  };
}
// ---- Corpo redondo com a placa numa frente plana ----

export interface Can {
  /** Raio de fora na altura da placa. */
  R: number;
  slabs: Slab[];
  /** Entre que alturas a frente plana vive. */
  from: number;
  to: number;
  plate?: number;
  /** O que a frente plana não pode tapar. */
  spare?: Poly[];
  top: number;
  wide?: number;
  ghosts?: (bottom: number) => BuiltObject[];
  warnings?: string[];
}
export interface CanSpec extends Spec { piece: string; can: (params: Params) => Can }
export function can(spec: CanSpec): StudioModel {
  return {
    ...frame({ ...spec, elevation: spec.elevation ?? 0.4, azimuth: spec.azimuth ?? -0.36, maxNames: spec.maxNames ?? 4, canvas: spec.canvas ?? 110 }, spec.piece, COATS, [], []),
    build(design0, params): Built {
      const one = spec.can(params);
      const pw = one.plate ?? Math.min(84, one.R * 1.36);
      const face = facade(spec.piece, "a", one.R, pw, one.from, one.to);
      const ph = Math.min(36, face.high - 0.4);
      const plate = rr(pw, ph, 2);
      const { design, drawn, kept } = settle(design0, [pw - 9, ph - 6, 0, 0], [rect(-pw / 2 + 2.6, -ph / 2 + 1, pw / 2 - 2.6, ph / 2 - 1)], 1.5);
      const print = printOn(intersect(plate, [rect(-pw / 2 + 1.6, -ph, pw / 2 - 1.6, ph)]), params, kept);
      const center = face.floor + ph / 2 + 0.1;
      const wide = (one.wide ?? one.R) * 2;
      return {
        objects: [
          { name: "Placa do nome", slabs: slidingPlate(pw, ph, design, kept, print, params), shiftZ: -face.front + RAIL.loose * 0.6, tray: "placa" },
          { name: spec.piece, slabs: clean([...one.slabs, ...face.slabs.map((slab) => (one.spare ? { ...slab, region: subtract(slab.region, one.spare) } : slab))]), lay: { y: -center, z: 0 }, tray: "corpo" },
        ],
        ghosts: on(params, "ghost") ? one.ghosts?.(-center) : [],
        warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(wide > 177 ? BIG : []), ...(one.warnings ?? [])],
        ground: -center,
        size: { width: wide, height: one.top, depth: wide + RAIL.thick + 1 },
        largest: { width: wide, height: wide + 4 },
        flat: [{ part: "Placa", color: "c", region: plate, z0: 0, z1: 1 }, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.2 }, ...paint("Nome", kept, 1, 2, design)],
      };
    },
  };
}
/** Anel, medido em raios. */
export const hoop = (out: number, into: number): Poly[] => subtract(circle(out * 2), circle(into * 2));

// ---- Degraus ----

/** Escadinha: fileiras cada vez mais altas, ocas por baixo, em vãos que a impressora atravessa sem suporte. */
export function stairs(W: number, depth: number, heights: number[], more: { sink?: number; holes?: (row: number, y: number) => Poly[]; lip?: number } = {}): Pick<Plan, "W" | "D" | "zones" | "wells" | "front"> & { ys: number[] } {
  const D = depth * heights.length + 2;
  const outline = rr(W, D, 5);
  const ys = heights.map((_, j) => -D / 2 + 1 + depth * (j + 0.5));
  const edge = (j: number) => (j ? ys[j] - depth / 2 : -D / 2 - 1);
  const cells = Math.max(1, Math.ceil((W - 4.8) / 42));
  const w = (W - 4.8 + 1.6) / cells - 1.6;
  const sink = more.sink ?? 0;
  const under = heights.flatMap((high, j) => (high - sink - 2.4 < 14 ? [] : [{ region: Array.from({ length: cells }, (_, i) => rr(w, depth - (j === heights.length - 1 ? 2.4 : 1.6), 1.2, -W / 2 + 2.4 + w / 2 + i * (w + 1.6), ys[j] + (j === heights.length - 1 ? 0.4 : 0.8))).flat(), floor: -1, to: high - sink - 2.4 }]));
  // Janelas nas paredes que ninguém vê, por baixo e atrás: menos plástico, e o teto delas fecha por ponte curta.
  const windows = heights.flatMap((high, j) => { const to = high - sink - 7; return to < 14 || w < 16 ? [] : [{ region: Array.from({ length: cells }, (_, i) => rect(-W / 2 + 2.4 + i * (w + 1.6) + 5, ys[j] + depth / 2 - 4, -W / 2 + 2.4 + i * (w + 1.6) + w - 5, ys[j] + depth / 2 + 4)), floor: 2, to }]; });
  return {
    W, D, ys, front: heights[0],
    zones: [...heights.map((top, j) => ({ region: intersect(outline, [rect(-W, edge(j), W, D)]), top })), ...(more.lip ? heights.map((top, j) => ({ region: intersect(outline, [rect(-W, edge(j), W, (j ? edge(j) : -D / 2) + 2)]), top: top + more.lip! })) : [])],
    wells: [...under, ...windows, ...(more.holes ? heights.map((top, j) => ({ region: more.holes!(j, ys[j]), floor: top - sink, to: top + 0.1 })) : [])],
  };
}
/** Uma fila de vãos iguais, com paredes de `t`, centrada em x. */
export const row = (count: number, w: number, d: number, t: number, y: number, r = 2): Poly[] => Array.from({ length: count }, (_, i) => rr(w, d, Math.min(r, w / 2 - 0.1, d / 2 - 0.1), (i - (count - 1) / 2) * (w + t), y)).flat();
export const holes = (count: number, diameter: number, pitch: number, y: number): Poly[] => Array.from({ length: count }, (_, i) => circle(diameter, (i - (count - 1) / 2) * pitch, y)).flat();
export const ghostField: Field = { kind: "toggle", key: "ghost", label: "Mostrar em uso", hint: "Só na tela." };
/** Coisa que só aparece na tela, apoiada no fundo de um vão. */
export const prop = (name: string, slabs: Slab[], x: number, y: number, z: number): BuiltObject => ({ name, slabs: clean(slabs.filter((slab) => !slab.shell)).concat(slabs.filter((slab) => slab.shell)), lay: { y: z, z: -y }, shiftX: x });

// ---- Estojo de tampa que corre ----

export interface Tin {
  /** Comprimento (a tampa corre nele), fundura e altura por dentro. */
  W: number;
  D: number;
  deep: number;
  wells: Poly[];
  /** O que vai escrito na tampa além do nome, e quanto do fim da tampa ele ocupa. */
  inks?: Ink[];
  room?: Room;
  /** Centro e meia altura das três ranhuras onde o dedo puxa. */
  grip?: [y: number, half: number];
  /** Furos que atravessam o fundo. */
  vents?: Poly[];
  /** Argola do lado de trás, para mosquetão. */
  loop?: boolean;
  more?: Slab[];
  ghosts?: (bottom: number) => BuiltObject[];
  warnings?: string[];
}
export interface TinSpec extends Spec { piece: string; tin: (params: Params) => Tin }
export const LID = { thick: 3, lip: 1.8, loose: 0.3, wall: 2.8 } as const;
export function tin(spec: TinSpec): StudioModel {
  return {
    ...frame({ ...spec, elevation: spec.elevation ?? 0.72, azimuth: spec.azimuth ?? -0.5, maxNames: spec.maxNames ?? 6, canvas: spec.canvas ?? 150, defaults: { open: true, fit: LID.loose, ...spec.defaults } }, spec.piece, INKS, [], [field("fit", "Folga da tampa", [0.1, 0.6, 0.05], "Dura para correr? Aumente. Frouxa? Diminua.")]),
    build(design0, params): Built {
      const one = spec.tin(params);
      const { W, D } = one;
      const loose = num(params, "fit");
      const floor = 1.6;
      const L = floor + one.deep;
      const outline = unite(rr(W, D, 4), one.loop ? rr(13, 13, 5, -W / 2 - 4, 0) : []);
      const eye = one.loop ? circle(5.4, -W / 2 - 5, 0) : [];
      const shell = subtract(outline, eye);
      const steps = 6;
      const mouth = (i: number, gap: number) => { const half = D / 2 - 1.2 - (LID.lip * i) / steps - gap; return [rect(-W / 2 + 2 + gap, -half, W / 2 + 10, half)]; };
      const notch = [-1, 1].map((side) => rect(W / 2 - 7.2, side * (D / 2 - 1.3) - (side > 0 ? 1.3 : 0), W / 2 - 6, side * (D / 2 - 1.3) + (side > 0 ? 0 : 1.3)));
      const body = clean([
        { part: spec.piece, color: "a", region: subtract(offset(shell, -0.3), one.vents ?? []), z0: 0, z1: 0.4 },
        { part: spec.piece, color: "a", region: subtract(shell, one.vents ?? []), z0: 0.4, z1: floor },
        { part: spec.piece, color: "a", region: subtract(shell, one.wells), z0: floor, z1: L },
        { part: spec.piece, color: "a", region: notch, z0: L, z1: L + 0.35 },
        ...Array.from({ length: steps }, (_, i): Slab => ({ part: spec.piece, color: "a", region: subtract(shell, mouth(i, 0)), z0: L + (i * (LID.thick + 0.2)) / steps, z1: L + ((i + 1) * (LID.thick + 0.2)) / steps })),
        ...(one.more ?? []),
      ] as Slab[]);
      // ---- Tampa: larga embaixo, entra pela ponta direita ----
      const lidAt = (i: number) => intersect(mouth(i, loose), rr(W - 0.01, D, 4));
      const top = lidAt(steps);
      const tb = boundsOf(top)!;
      const inks = one.inks ?? [];
      const [gy, gh] = one.grip ?? [0, Math.min(9, D / 4)];
      const grip = [0, 1, 2].map((i) => rect(W / 2 - 8 + i * 2, gy - gh, W / 2 - 7.1 + i * 2, gy + gh));
      const room: Room = one.room ?? [tb.maxX - tb.minX - 18, tb.maxY - tb.minY - 5, (tb.minX + tb.maxX) / 2 - 5, 0];
      const { design, drawn, kept } = settle(design0, room, subtract(offset(top, -1), offset([...grip, ...inks.flatMap(({ region }) => region)], 0.6)), 1.5);
      const print = printOn(offset(top, -0.4), params, kept, [...grip, ...inks.flatMap(({ region }) => region)]);
      const lid = clean([
        { part: "Tampa", color: "a", region: subtract(offset(lidAt(0), -0.2), offset(notch, 0.4)), z0: 0, z1: 0.5 },
        ...Array.from({ length: steps }, (_, i): Slab => ({ part: "Tampa", color: "a", region: lidAt(i + 1), z0: i ? (i * LID.thick) / steps : 0.5, z1: Math.max(0.5, ((i + 1) * LID.thick) / steps) })),
        { part: "Detalhes", color: "c", region: grip, z0: LID.thick, z1: LID.thick + 0.8 },
        ...inks.map((ink): Slab => ({ part: ink.part, color: ink.color, region: intersect(ink.region, offset(top, -0.4)), z0: LID.thick, z1: LID.thick + (ink.high ?? 0.6) })),
        { part: "Estampa", color: "p", region: print, z0: LID.thick, z1: LID.thick + num(params, "patternHeight") },
        ...paint("Nome", kept, LID.thick, LID.thick + 0.8, design),
      ] as Slab[]);
      const wide = boundsOf(outline)!;
      const size = { width: wide.maxX - wide.minX, height: L + LID.thick + 0.2, depth: D };
      return {
        objects: [
          { name: "Tampa", slabs: lid, lay: { y: L + 0.1, z: 0 }, shiftX: on(params, "open") ? W * 0.52 : 0, tray: "tampa" },
          { name: spec.piece, slabs: body, lay: { y: 0, z: 0 }, tray: "corpo" },
        ],
        ghosts: on(params, "ghost") ? one.ghosts?.(floor) : [],
        warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(size.width > 177 || D > 177 ? BIG : []), ...(one.warnings ?? [])],
        ground: 0,
        size,
        largest: { width: size.width, height: D },
        flat: lid,
      };
    },
  };
}
export const openField: Field = { kind: "toggle", key: "open", label: "Mostrar aberto", hint: "Só na tela." };

// ---- Placa de parede com braços ----

/** O que atravessa a placa: meia altura, meia altura da aba de trás, espessura dela e largura do braço. */
export interface Tang { half: number; flange: number; thick: number; wide: number }
export const LIGHT: Tang = { half: 5.5, flange: 9, thick: 2, wide: 7 };
export const HEAVY: Tang = { half: 9, flange: 15, thick: 2.6, wide: 14 };
export interface Arm { side: Poly[]; x: number; tang: Tang }
/** Põe a aba de trás no desenho do braço e arredonda o pé dele. `front` começa em x = 0, na face da placa. */
export function rooted(front: Poly[], T: number, tang: Tang): Poly[] {
  const root = T + 0.2;
  const whole = unite([rect(tang.thick - 0.1, -tang.half, root + 1.6, tang.half), rect(0, -tang.flange, tang.thick, tang.flange)], intersect(transform(front, 1, 0, root, 0), [rect(root - 1, -140, 300, 140)]));
  const eased = offset(offset(whole, 1.6), -1.6);
  return unite(intersect(whole, [rect(-1, -60, root, 60)]), intersect(eased, [rect(root - 0.01, -140, 240, 140)]));
}
export interface WallSpec extends Spec {
  plates?: PlateKind[];
  size: [w: number, h: number, t: number];
  /** Da base da placa até o meio da fila de braços. */
  drop: number;
  line?: string;
  arms: (params: Params, T: number) => Arm[];
  ghosts?: (params: Params, row: number, T: number) => BuiltObject[];
  below?: number;
  warnings?: (params: Params) => string[];
}
export function wall(spec: WallSpec): StudioModel {
  const [w0, h0, t0] = spec.size;
  return {
    ...frame({ ...spec, elevation: spec.elevation ?? 0.16, azimuth: spec.azimuth ?? -0.46, maxNames: spec.maxNames ?? 3, canvas: spec.canvas ?? 180, icons: spec.icons, defaults: { plate: spec.plates?.[0] ?? "rounded", width: w0, height: h0, depth: t0, clearance: 0.25, ghost: true, ...(spec.line === undefined ? {} : { line: spec.line }), ...spec.defaults } }, "Placa", INKS, [
      plateField(spec.plates ?? ["rounded", "ticket", "arch"], [100, Math.round((100 * h0) / w0)]),
      ...(spec.line === undefined ? [] : [{ kind: "text", key: "line", label: "Linha pequena", hint: "Vazio não sai.", placeholder: spec.line || "Uma frase curta", most: 36 } as Field]),
      ...(spec.ghosts ? [ghostField] : []),
    ], [
      field("width", "Largura da placa", [Math.round(w0 * 0.75), 240, 1], "Até 176 mm cabe na mesa de 180 mm."),
      field("height", "Altura da placa", [Math.round(h0 * 0.85), 170, 1]),
      field("depth", "Espessura da placa", [4, 9, 0.5]),
      field("clearance", "Folga do encaixe", [0.1, 0.6, 0.05]),
    ]),
    build(design0, params): Built {
      const [W, H, T, loose] = [num(params, "width"), num(params, "height"), num(params, "depth"), num(params, "clearance")];
      const outline = plateOutline(String(params.plate), W, H);
      const roof = params.plate === "arch" ? H * 0.1 : 0;
      const at = -H / 2 + spec.drop;
      const arms = spec.arms(params, T);
      const slot = ({ x, tang }: Arm, half: number, gap: number) => rect(x - tang.wide / 2 - gap, at - half - gap, x + tang.wide / 2 + gap, at + half + gap);
      const inset = offset(outline, -9);
      const high = H / 2 - 10 - roof * 1.8;
      const low = Math.min(at, -H / 2 + 13);
      const spots: Point[] = [[edgeAt(inset, high, -1), high], [edgeAt(inset, high, 1), high], [edgeAt(inset, low, -1), low], [edgeAt(inset, low, 1), low]];
      const heads = spots.flatMap(([x, y]) => circle(11, x, y));
      const slots = arms.map((arm) => slot(arm, arm.tang.half, loose));
      const cuts = [...hangCuts({ hang: "front" } as Params, spots, T), { region: slots, from: 0, to: T }, ...arms.map((arm) => ({ region: [slot(arm, arm.tang.flange, 0.3)], from: 0, to: arm.tang.thick + 0.1 }))];
      const line = spec.line === undefined ? "" : UPPER(text(params, "line"));
      const tallest = Math.max(...arms.map(({ tang }) => tang.half));
      const floor = at + tallest + 4;
      const top = H / 2 - 7 - roof;
      const words = line ? write(line, W * 0.6, 5.8, 0, floor + 4) : [];
      const bottom = floor + (line ? 9 : 0);
      const free = subtract(offset(outline, -3), [...heads, ...offset(slots, 1.5)]);
      const { design, drawn, kept } = settle(design0, [W - 44, Math.max(8, Math.min(34, top - bottom)), 0, (top + bottom) / 2], free, 1.4);
      const rim = subtract(subtract(offset(outline, -2.6), offset(outline, -3.8)), offset(slots, 1));
      const print = printOn(subtract(offset(outline, -3.4), [...heads, ...offset(slots, 2)]), params, kept, words);
      const plate = [
        ...clean(plateSlabs("Placa", "a", outline, T, cuts)),
        ...clean([
          { part: "Filete", color: "c", region: [...rim, ...words], z0: T, z1: T + 0.8 },
          { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
          ...paint("Nome", kept, T, T + 1.2, design),
        ] as Slab[]),
      ];
      const reach = Math.max(...arms.map(({ side }) => boundsOf(side)!.maxX));
      const show = on(params, "ghost");
      const under = Math.min(-H / 2, at + Math.min(...arms.map(({ side }) => boundsOf(side)!.minY)));
      return {
        objects: [{ name: "Placa", slabs: plate, tray: "placa" }, ...arms.map(({ side, x, tang }, i) => sideways(`Braço ${i + 1}`, transform(side, 1, 0, 0, at), tang.wide, x, "d", "braços"))],
        ghosts: show ? spec.ghosts?.(params, at, T) : [],
        warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(W > 177 ? BIG : []), ...(top - bottom < 12 ? ["Ficou pouca altura para o nome. Aumente a altura da placa."] : []), ...(spec.warnings?.(params) ?? [])],
        ground: show && spec.below ? -spec.below : under,
        size: { width: W, height: H, depth: reach },
        largest: { width: W, height: H },
        flat: plate,
      };
    },
  };
}
export const WALL_NOTE = "Os braços entram por trás da placa antes de ela ir para a parede: a própria parede os trava. Quatro parafusos de 4 mm com bucha.";
/** Braço reto e forte, com a ponta para cima. Passa pelo rasgo da placa. */
export function bar(reach: number, tip = 15): Poly[] {
  return soft([normalize([[-4, -8.8], [-4, 8.8], [reach * 0.5, 5.4], [reach - 9, 5], [reach - 5, tip], [reach + 4, tip], [reach + 4, -1], [reach - 3, -4.8], [reach * 0.5, -5.4]])], 2.4, 3.4);
}
/** Gancho que sai, desce e sobe na ponta. Começa na face da placa. */
export const curl = (reach: number, width = 6.4): Poly[] => strokeLines([[[-1, 1], [3, 0], ...Array.from({ length: 17 }, (_, i): Point => { const a = Math.PI * (1 + i / 16); return [3.4 + reach / 2 + (Math.cos(a) * reach) / 2, -7 + Math.sin(a) * reach * 0.42]; }), [3.4 + reach, 0]]], width);
