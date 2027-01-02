/** Os campeões de venda dos marketplaces: porta-aliança de treino, tênis, fé, tag de mochila, lote com logo e brincos. */
import { blob, fitted, moved, rr, sheet, soft, turned, twin } from "./bits";
import { designRegion, renameFirstText, type Design, type DesignObject, type DesignPreset } from "./design";
import { area, boundsOf, intersect, normalize, offset, rect, shape, strokeLines, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, EMPTY, field, fillHoles, fitText, iconAt, INLAY, mirror, moods, NO_SUPPORT, num, NUMBER_FONT, on, paint, patternGroup, patternRegion, PATTERN_DEFAULTS, ringTab, textAt, topTab, type Built, type BuiltObject, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { ANTON, LOBSTER } from "./models-mug";
import { FREDOKA } from "./models-school";
import { renameBeside, snug } from "./snug";

const RING_NOTE = "A argola não vem no arquivo: é de metal, comprada à parte.";
const CUT = "Parte do desenho passa da peça e foi cortada. Diminua ou mude de lugar no editor.";
const noBorder = { enabled: false, width: 1.6 };
const holeField = field("hole", "Furo da argola", [3, 8, 0.5]);
const art = (options: Record<string, string>, draw: (kind: string) => Poly[]) => Object.fromEntries(Object.entries(options).map(([kind, name]) => [kind, [name, () => draw(kind)]])) as Record<string, [string, () => Poly[]]>;
const cutWarning = (drawn: Poly[], kept: Poly[]) => (area(subtract(drawn, kept)) > 0.6 ? [CUT] : []);

// ---- Porta-aliança de treino ----

const WEIGHTS = { kettlebell: "Kettlebell", plate: "Anilha", heart: "Coração", hexagon: "Halter sextavado", shield: "Escudo" } as const;
const SCREW = { depth: 1.2, pitch: 3.6, neck: 5, starts: 2, wall: 1.4 };

/** Contorno em volta de um miolo de raio `r`. */
function weightOutline(kind: string, r: number): Poly[] {
  if (kind === "plate") return circle((r + 5.6) * 2);
  if (kind === "heart") return transform(shape("heart"), r * 2.9, 0, 0, -r * 0.02);
  if (kind === "hexagon") return transform(shape("hexagon"), (r + 2) * 2.12, 30, 0, 0);
  if (kind === "shield") return soft([twin([[0, r + 5], [r * 0.7, r + 3.4], [r + 3, r + 4.4], [r + 3, r + 4.4], [r + 3, 0], [r * 0.66, -r * 0.92], [0, -r - 7], [0, -r - 7]])], 1);
  // Bola achatada embaixo e alça de canto arredondado.
  const body = subtract(circle((r + 1.6) * 2), [rect(-100, -100, 100, -r + 0.4)]);
  const half = r * 0.72;
  // Alça num arco quadrado, que abre um pouco até a bola.
  const bow = Array.from({ length: 49 }, (_, i): Point => {
    const a = Math.PI * (1 - i / 48);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const up = s ** 0.62;
    return [Math.sign(c) * Math.abs(c) ** 0.62 * half * (1.16 - 0.16 * up), r * 0.5 + up * (r * 0.5 + 12)];
  });
  const grip = strokeLines([bow], 6.4);
  return soft(unite(body, grip), 1.6, 1.2);
}

const gym = (label: string, icon: string, line: string): DesignPreset => ({ key: icon + label, label, objects: ({ text }) => gymText(text, icon, line) });
const gymText = (text: string, icon: string, line: string): DesignObject[] => [
  ...(icon ? [iconAt(icon, 0, 7.4, 9.5)] : []),
  textAt(ANTON, text.toUpperCase(), 0, icon ? -1.6 : 2, fitText(text, 25, icon ? 7 : 9.5)),
  ...(line ? [textAt(ANTON, line, 0, -9, fitText(line, 19, 4.4))] : []),
];

export const ringKeeper: StudioModel = {
  label: "Porta-aliança de treino",
  summary: "Kettlebell de bolso com compartimento de rosca atrás: a aliança fica guardada enquanto você treina.",
  formats: null,
  usesBorder: false,
  elevation: 0.12,
  azimuth: -0.35,
  canvas: 90,
  maxNames: 12,
  place: { key: "outline", at: { heart: [0.74, 0, -1] } },
  presets: { size: 30, keep: () => false, own: [gym("Halter", "dumbbell", "NO TREINO"), gym("Coração", "heart", "TE AMO"), gym("Raio", "bolt", "SEM DESCULPA"), gym("Coroa", "crown", "NO PAIN"), gym("Troféu", "trophy", "RUMO AO TOPO"), gym("Só o nome", "", "")] },
  defaults: {
    outline: "kettlebell", ring: 24, wide: 7, front: 2.4, clearance: 0.35, hole: 5, open: true,
    colorA: "#1D1F26", colorB: "#FFFFFF", colorC: "#E4572E",
  },
  groups: [
    {
      label: "Formato",
      open: true,
      fields: [
        choice("outline", "Contorno", art(WEIGHTS, (kind) => weightOutline(kind, 15))),
        { kind: "toggle", key: "open", label: "Mostrar aberto", hint: "Só na tela: a tampa e onde a aliança fica." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC"], { Ferro: ["#1D1F26", "#FFFFFF", "#E4572E"], Ouro: ["#17171A", "#E6B94A", "#E6B94A"], Rosa: ["#F28AB2", "#FFFFFF", "#7A2E55"], Azul: ["#173F6B", "#FFFFFF", "#3FA7D6"], Verde: ["#26332B", "#C8F169", "#C8F169"] }),
        { kind: "color", key: "colorA", label: "Corpo", hint: "O peso." },
        { kind: "color", key: "colorB", label: "Letras", hint: "Embutidas na frente." },
        { kind: "color", key: "colorC", label: "Aro e tampa", hint: "O filete da frente e a tampa de rosca." },
      ],
    },
    {
      label: "Aliança e rosca",
      open: true,
      fields: [
        field("ring", "Vão para a aliança", [20, 30, 0.5], "Diâmetro de fora da aliança, com 1 mm de sobra. Aro 20 tem uns 23 mm por fora."),
        field("wide", "Fundo do vão", [5, 12, 0.5], "A largura da aliança. Cabem duas se somar as duas."),
        field("clearance", "Folga da rosca", [0.15, 0.7, 0.05], "Dura para girar, aumente."),
        field("front", "Espessura da frente", [1.6, 4, 0.2]),
        holeField,
      ],
    },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 30 }, objects: gymText(text, "dumbbell", "NO TREINO"), border: noBorder }),
  rename: (design, name) => renameFirstText(design, name.toUpperCase()),
  printNotes: [
    "O corpo imprime com a frente na mesa e a tampa com a rosca para cima. " + NO_SUPPORT,
    "A tampa abre com uma moeda no rasgo ou com a mão, pela borda serrilhada.",
    "A rosca não foi testada em todas as impressoras: imprima antes o Teste de encaixe e rosca, com o mesmo filamento, e acerte a folga.",
    "Um disco de feltro no fundo evita que a aliança chacoalhe.",
    RING_NOTE,
  ],
  build(design, params): Built {
    const room = num(params, "ring") / 2;
    const loose = num(params, "clearance");
    // De dentro para fora: vão, parede do copo da tampa, filete, folga, parede do corpo.
    const high = room + SCREW.wall + SCREW.depth;
    const nut = high + loose;
    const core = nut + 0.8;
    const outline = weightOutline(String(params.outline), core);
    const D = num(params, "hole");
    const bell = params.outline === "kettlebell";
    const { tab, hole } = topTab(outline, D);
    const body = bell ? outline : subtract(unite(outline, tab), hole);
    const [front, wide] = [num(params, "front"), num(params, "wide")];
    const floor = front;
    const top = floor + Math.max(wide, SCREW.neck + 0.6);
    const start = top - SCREW.neck - 0.4;
    const face = offset(bell ? circle((core + 0.4) * 2) : outline, -1.4);
    const drawn = designRegion(design);
    const kept = intersect(drawn, offset(face, -1.6));
    const trim = subtract(subtract(face, offset(face, -1)), bell ? [rect(-100, -100, 100, -core + 1.8)] : []);
    const ringOf = (outer: number, inner: number) => subtract(circle(outer * 2), circle(inner * 2));
    const front2 = mirror(body);
    const slabs = clean([
      { part: "Corpo", color: "a", region: subtract(offset(front2, -0.3), [...mirror(kept), ...mirror(trim)]), z0: 0, z1: 0.3 },
      { part: "Corpo", color: "a", region: subtract(front2, [...mirror(kept), ...mirror(trim)]), z0: 0.3, z1: INLAY },
      { part: "Aro", color: "c", region: mirror(subtract(trim, kept)), z0: 0, z1: INLAY },
      ...paint("Letras", kept, 0, INLAY, design).map((slab) => ({ ...slab, region: mirror(slab.region) })),
      { part: "Corpo", color: "a", region: front2, z0: INLAY, z1: floor },
      ...(start > floor ? [{ part: "Corpo", color: "a", region: subtract(front2, circle(room * 2)), z0: floor, z1: start } as Slab] : []),
      { part: "Corpo", color: "a", region: subtract(front2, circle((core - 0.15) * 2)), z0: Math.max(start, floor), z1: top },
    ] as Slab[]);
    slabs.push({ part: "Corpo", color: "a", region: ringOf(core, nut - SCREW.depth), z0: Math.max(start, floor), z1: top, thread: { side: "inner", wall: core, low: nut - SCREW.depth, high: nut, pitch: SCREW.pitch, starts: SCREW.starts } });
    // ---- Tampa: cabeça serrilhada, rasgo de moeda e copo com rosca por fora ----
    const HEAD = 2.8;
    const teeth = 36;
    const R = core + (params.outline === "hexagon" ? -0.6 : 0.2);
    const knurl = [normalize(Array.from({ length: teeth * 8 }, (_, i): Point => { const a = (i / (teeth * 8)) * Math.PI * 2; const r = R - 0.35 + 0.35 * Math.cos(a * teeth); return [Math.cos(a) * r, Math.sin(a) * r]; }))];
    const coin = rr(17, 2.4, 1.1);
    const lid = clean([
      { part: "Tampa", color: "c", region: subtract(offset(knurl, -0.4), coin), z0: 0, z1: 0.4 },
      { part: "Tampa", color: "c", region: subtract(knurl, coin), z0: 0.4, z1: 1.4 },
      { part: "Tampa", color: "c", region: knurl, z0: 1.4, z1: HEAD },
    ] as Slab[]);
    lid.push({ part: "Tampa", color: "c", region: ringOf(high, room), z0: HEAD, z1: HEAD + SCREW.neck, thread: { side: "outer", wall: room, low: high - SCREW.depth, high, pitch: SCREW.pitch, starts: SCREW.starts } });
    const whole = boundsOf(body)!;
    const open = on(params, "open");
    const aside = whole.maxX + R + 5;
    return {
      objects: [
        { name: "Corpo", slabs, faceDown: true },
        open ? { name: "Tampa", slabs: lid, shiftX: aside, shiftZ: -top } : { name: "Tampa", slabs: lid, shiftZ: -top - HEAD },
      ],
      ghosts: open ? [{ name: "Aliança", shiftX: aside, shiftZ: -top + HEAD, slabs: [{ part: "Aliança", color: "#E2B64A", region: ringOf(room - 0.8, room - 2.6), z0: 0.4, z1: 6.4 }] }] : [],
      warnings: cutWarning(drawn, kept),
      ground: whole.minY,
      size: { width: whole.maxX - whole.minX, height: whole.maxY - whole.minY, depth: top + HEAD },
      flat: [
        { part: "Corpo", color: "a", region: body, z0: 0, z1: 1 },
        { part: "Aro", color: "c", region: trim, z0: 1, z1: 1.5 },
        ...paint("Letras", kept, 1, 2, design),
      ],
    };
  },
};

// ---- Tênis de corrida ----

const TRIMS = { speed: "Velocidade", bolt: "Raio", wave: "Onda", none: "Liso" } as const;
/** As partes do tênis vistas de lado, com a ponta para a direita. */
const SHOE = {
  upper: () => [blob([[-34, -8], [-36, 0], [-35.4, 8], [-34.6, 15.6], [-32.6, 19.4], [-30, 18.6], [-27.4, 14.4], [-21, 11.8], [-15, 13.6], [-11.4, 19.4], [-8, 22.8], [-4.2, 22], [-1, 17.4], [5.4, 11], [13, 5.8], [21, 3.4], [29, 0.6], [34.6, -3.6], [36.6, -8], [36, -10.6], [36, -10.6], [-34, -10.6], [-34, -10.6]])],
  sole: () => [blob([[-38.6, -7.4], [-37, -6.8], [-24, -7.6], [0, -8.4], [22, -7.6], [34, -6.4], [38.8, -5.2], [40.4, -7.4], [38.4, -12], [32, -16.6], [22, -19.4], [4, -20], [-8, -19.2], [-20, -20], [-33, -20], [-37.4, -18], [-39.4, -13]])],
  tread: () => [blob([[-39.4, -15.6], [-38, -14.8], [-20, -16.2], [-8, -15.6], [4, -16.4], [22, -15.8], [32, -13.2], [38.6, -9.4], [39.8, -10.4], [38.4, -13.4], [32, -18.2], [22, -21.4], [4, -22], [-8, -21], [-20, -22], [-33, -22], [-38, -20]])],
  mouth: () => [blob([[-31.4, 16.2], [-28.4, 12.2], [-21, 9.2], [-13.6, 11.2], [-9.6, 17.6], [-12.4, 15.6], [-16.4, 13], [-21, 11.6], [-26.4, 13.4], [-29.6, 17.6]])],
  toe: () => [blob([[24, -8], [24.6, -2.4], [28, 0.4], [33, -2.6], [36.2, -7], [36.2, -10.6], [36.2, -10.6], [24, -10.6], [24, -10.6]])],
  heel: () => [blob([[-34, -10.6], [-34, -10.6], [-36, 0], [-35.4, 8], [-34.2, 12], [-29.4, 7.4], [-26.4, 0], [-25.6, -10.6], [-25.6, -10.6]])],
};
const LACES: [Point, Point][] = [[[-8.8, 14.4], [-1.8, 17.2]], [[-5, 10.6], [2.2, 13]], [[-0.6, 6.9], [6.8, 9]], [[4.4, 3.6], [12, 5.4]]];

const run = (label: string, distance: string): DesignPreset => ({ key: label, label, objects: ({ text }) => shoeText(text, distance) });
const shoeText = (text: string, distance: string): DesignObject[] => [textAt(ANTON, text.toUpperCase(), -3, -12.2, fitText(text, 52, 5.6)), ...(distance ? [textAt(ANTON, distance, -14, 0.6, fitText(distance, 18, 9.4))] : [])];

export const shoeKeychain: StudioModel = {
  label: "Chaveiro tênis de corrida",
  summary: "Tênis em camadas coloridas, com o nome na sola e a distância da prova no lado.",
  formats: null,
  usesBorder: false,
  elevation: 0.18,
  azimuth: -0.3,
  canvas: 110,
  presets: { size: 80, keep: () => false, own: [run("Maratona", "42K"), run("Meia maratona", "21K"), run("10 km", "10K"), run("5 km", "5K"), run("Trilha", "TRAIL"), run("Só o nome", "")] },
  defaults: {
    size: 74, trim: "speed", depth: 3, step: 0.8, hole: 4.5, both: false,
    colorA: "#FF4F6D", colorB: "#FFFFFF", colorC: "#1B1D2A", colorD: "#FFFFFF", colorE: "#27C2C9",
  },
  groups: [
    { label: "Tênis", open: true, fields: [choice("trim", "Desenho do lado", TRIMS), field("size", "Comprimento", [55, 130, 1]), { kind: "toggle", key: "both", label: "O par", hint: "Dois tênis, um virado para cada lado." }] },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE"], { Coral: ["#FF4F6D", "#FFFFFF", "#1B1D2A", "#FFFFFF", "#27C2C9"], Limão: ["#C6F035", "#1A1C22", "#1A1C22", "#FFFFFF", "#1A1C22"], Azul: ["#1F6FEB", "#FFFFFF", "#0D2240", "#FFFFFF", "#FFB020"], Preto: ["#1C1D22", "#1C1D22", "#1C1D22", "#F2F2F0", "#E4343A"], Lilás: ["#B79BEA", "#5B2BC9", "#5B2BC9", "#FFF6E8", "#FF8FB5"] }),
        { kind: "color", key: "colorA", label: "Cabedal", hint: "O tecido do tênis." },
        { kind: "color", key: "colorD", label: "Sola", hint: "A espuma, atrás do nome." },
        { kind: "color", key: "colorC", label: "Borracha e nome", hint: "A sola de baixo, a boca e o nome." },
        { kind: "color", key: "colorE", label: "Detalhes", hint: "O calcanhar, o bico e o desenho do lado." },
        { kind: "color", key: "colorB", label: "Cadarço e distância" },
      ].map((item) => ({ hint: "", ...item })) as StudioModel["groups"][number]["fields"],
    },
    { label: "Medidas", fields: [field("depth", "Espessura do corpo", [2, 6, 0.2]), field("step", "Altura de cada camada", [0.4, 1.6, 0.2]), holeField] },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "square", size: 80 }, objects: shoeText(text, "42K"), border: noBorder }),
  rename: (design, name) => renameFirstText(design, name.toUpperCase()),
  printNotes: ["Para o grupo de corrida inteiro, use “Vários nomes de uma vez”.", NO_SUPPORT, RING_NOTE],
  build(design, params): Built {
    const s = num(params, "size") / 80;
    const [T, step] = [num(params, "depth"), num(params, "step")];
    const [upper, sole, tread] = [SHOE.upper(), SHOE.sole(), SHOE.tread()];
    const silhouette = soft(union([...upper, ...sole, ...tread]), 0.4, 0.8);
    const D = num(params, "hole") / s;
    const eye: Point = [-34.4, 20.4 + D * 0.32];
    const loop = circle(D + 5 / s, ...eye);
    const hole = circle(D, ...eye);
    const body = subtract(unite(silhouette, loop), hole);
    const side = subtract(upper, unite(sole, SHOE.mouth()));
    const marks: Record<string, Poly[]> = {
      speed: union([-3.6, 0.4, 4.4].flatMap((y, i) => strokeLines([[[4 + i * 1.6, y - 2.4], [21.6 - i * 5.4, y - 2.4]]], 1.7))),
      bolt: [normalize([[13.4, 5], [5.6, -2], [10, -2], [6.6, -7.4], [17, 0.2], [12.2, 0.2], [16.4, 4.4]])],
      wave: strokeLines([Array.from({ length: 25 }, (_, i): Point => [0 + i * 0.95, -3 + Math.sin(i * 0.52) * 2.2])], 2),
      none: [],
    };
    const drawn = designRegion(design);
    const mid = subtract(sole, tread);
    const onSole = intersect(drawn, offset(mid, -0.4));
    const onSide = subtract(intersect(drawn, offset(side, -0.6)), sole);
    const accents = subtract(intersect(union([...SHOE.toe(), ...SHOE.heel(), ...(marks[String(params.trim)] ?? [])]), side), offset(onSide, 0.7));
    const laces = intersect(LACES.flatMap((line) => strokeLines([line], 2.1)), offset(upper, 0.6));
    const free = (region: Poly[]) => subtract(region, circle(D + 1.6 / s, ...eye));
    const raw: Slab[] = [
      ...sheet("Corpo", "a", body, 0, T, { edge: 0 }),
      { part: "Boca", color: "c", region: free(intersect(SHOE.mouth(), upper)), z0: T, z1: T + step * 0.5 },
      { part: "Detalhes", color: "e", region: free(accents), z0: T, z1: T + step },
      { part: "Cadarço", color: "b", region: laces, z0: T, z1: T + step * 1.75 },
      { part: "Sola", color: "d", region: subtract(mid, []), z0: T, z1: T + step * 1.75 },
      { part: "Borracha", color: "c", region: tread, z0: T, z1: T + step * 1.25 },
      { part: "Nome", color: "c", region: onSole, z0: T + step * 1.75, z1: T + step * 2.5 },
      ...paint("Distância", onSide, T, T + step, design),
    ];
    const sized = (flip: boolean) => clean(raw.map((slab) => ({ ...slab, region: transform(slab.region, s, 0, 0, 0) }))).map((slab) => (flip && slab.part !== "Nome" && slab.part !== "Distância" ? { ...slab, region: mirror(slab.region) } : flip ? { ...slab, region: moved(slab.region, slab.part === "Nome" ? 6 * s : 28 * s, 0) } : slab));
    const box = boundsOf(transform(body, s, 0, 0, 0))!;
    const pair = on(params, "both");
    const gapX = (box.maxX - box.minX) / 2 + 3;
    return {
      objects: [{ name: "Tênis", slabs: sized(false), ...(pair ? { shiftX: gapX } : {}) }, ...(pair ? [{ name: "Tênis virado", slabs: sized(true), shiftX: -gapX }] : [])],
      warnings: area(subtract(drawn, unite(onSole, onSide))) > 0.6 ? ["O nome fica na sola e a distância no lado do tênis: o que passou foi cortado."] : [],
      ground: box.minY,
      size: { width: (box.maxX - box.minX) * (pair ? 2 : 1) + (pair ? 6 : 0), height: box.maxY - box.minY, depth: T + step * 2.5 },
      largest: { width: box.maxX - box.minX, height: box.maxY - box.minY },
      flat: clean(raw),
    };
  },
};

// ---- Chaveiro de fé ----

export const FAITH = { aparecida: "Aparecida", cross: "Cruz", heart: "Coração e cruz", dove: "Pomba", fish: "Peixe", rays: "Cruz com raios" } as const;
const latin = (h: number, w: number, y = 0): Poly[] => soft(unite([rect(-w / 2, y - h / 2, w / 2, y + h / 2)], [rect(-h * 0.33, y + h * 0.1, h * 0.33, y + h * 0.1 + w)]), 0.7, 0.5);
interface Emblem { layers: { part: string; color: SlabColor; region: Poly[]; step: number }[]; /** Onde o nome começa, embaixo. */ foot: number }
/** Cada emblema num quadro de uns 40 mm. */
export function emblem(kind: string): Emblem {
  const one = (region: Poly[], color: SlabColor = "a", step = 1, part = "Emblema") => ({ part, color, region, step });
  if (kind === "cross") return { layers: [one(latin(36, 7.4, 6)), one(offset(latin(36, 7.4, 6), -2), "e", 2, "Filete")], foot: -14 };
  if (kind === "heart") {
    const heart = transform(shape("heart"), 37, 0, 0, 6);
    return { layers: [one(heart), one(latin(21, 4.4, 6.4), "e", 2, "Cruz")], foot: -12 };
  }
  if (kind === "rays") {
    const rays = Array.from({ length: 16 }, (_, i) => i * 22.5).flatMap((a, i) => turned([normalize([[-1.5, 6], [1.5, 6], [0.5, i % 2 ? 15.5 : 19], [-0.5, i % 2 ? 15.5 : 19]])], a, 0, 7));
    return { layers: [one(subtract(rays, offset(latin(25, 5.4, 6.4), 1.1)), "e", 1, "Raios"), one(latin(25, 5.4, 6.4), "a", 2)], foot: -13 };
  }
  if (kind === "fish") {
    const arc = (up: 1 | -1) => Array.from({ length: 41 }, (_, i): Point => { const t = i / 40; return [-20 + t * 40, 7 + up * (Math.sin(Math.PI * Math.min(1, t * 1.2)) * 9.4 - Math.max(0, t - 0.8333) * 38)]; });
    return { layers: [one(strokeLines([arc(1), arc(-1)], 3.6)), one(latin(9, 2, 7).map((p) => p), "e", 1, "Cruz")], foot: -7 };
  }
  if (kind === "dove") {
    const body = blob([[-21, 8.6], [-16.4, 12.8], [-11.4, 12.4], [-6, 8], [2, 6.4], [9, 3.6], [15, -1], [21, -4.4], [19.4, 0.4], [21.8, 2.6], [17, 4.4], [9, 9], [1, 0], [-8, -2.4], [-14, 1.4], [-17.4, 6.6]]);
    const wing = blob([[-8, 5], [-9, 14], [-5, 22], [3, 27], [3, 27], [3.4, 23], [8.6, 24], [8.6, 24], [7.6, 19.6], [12, 19], [12, 19], [9.4, 14.6], [12, 12.4], [12, 12.4], [6, 7], [0, 3]]);
    const branch = union([...strokeLines([[[-20, 7.6], [-22.4, 2], [-21.6, -3.4]]], 1.2), ...[[-23.8, 2.6, 40], [-20.4, 0.4, -40], [-23.4, -2, 40]].flatMap(([x, y, a]) => turned([twin([[0, 2.8], [1.4, 0], [0, -2.8]])], a, x, y))]);
    return { layers: [one([body]), one([wing], "e", 2, "Asa"), one(subtract(branch, offset([body], 0.2)), "#4F9A5B", 1, "Ramo"), one(circle(1.7, -16, 9.4), "#25232B", 2, "Olho")], foot: -5 };
  }
  // Aparecida: manto triangular, coroa e rosto liso.
  const mantle = [twin([[0, 23.4], [5.2, 21.4], [7.6, 15.4], [10.6, 7], [15.6, -5], [19.4, -13.4], [18, -15.4], [18, -15.4], [0, -16]])];
  const robe = [twin([[0, 11], [3, 10], [5.4, 2], [8.6, -7], [10.2, -12.9], [10.2, -12.9], [0, -13.1]])];
  const crown = union([twin([[0, 31.6], [1.4, 30], [2, 27.8], [6, 28.8], [5.4, 23.6], [5.4, 23.6], [0, 22.8]]), ...circle(2.2, -6, 28.8), ...circle(2.2, 6, 28.8), ...latin(5.6, 1.3, 33)]);
  const hem = subtract(offset(mantle, -1), offset(mantle, -2.2));
  const stars = [[-10.6, -4], [10.6, -4], [-13.8, -11], [13.8, -11]].flatMap(([x, y]) => transform(shape("star"), 3.2, 0, x, y));
  return {
    layers: [
      { part: "Manto", color: "a", region: mantle, step: 1 },
      { part: "Bordado", color: "e", region: union([...hem, ...stars]), step: 2 },
      { part: "Túnica", color: "d", region: robe, step: 2 },
      { part: "Mãos", color: "#5A3826", region: [twin([[0, 6.6], [1.2, 4], [1.9, 0.8], [1.6, -0.6], [0, -1]])], step: 3 },
      { part: "Rosto", color: "#5A3826", region: transform(shape("oval"), 7.6, 90, 0, 16.4), step: 2 },
      { part: "Coroa", color: "e", region: crown, step: 3 },
    ],
    foot: -21,
  };
}
const faithText = (label: string, make: (text: string) => string, small?: string): DesignPreset => ({ key: label, label, objects: ({ font, text }) => [textAt(font, make(text), 0, small ? -2 : 0, fitText(make(text), 42, 11)), ...(small ? [textAt(ANTON, small, 0, -11.4, 4.8)] : [])] });

export const faithKeychain: StudioModel = {
  label: "Chaveiro de fé com nome",
  summary: "Aparecida, cruz, pomba ou peixe em camadas, com o nome ou uma frase embaixo.",
  formats: null,
  usesBorder: false,
  elevation: 0.14,
  azimuth: -0.25,
  canvas: 100,
  presets: { size: 46, keep: () => false, own: [faithText("Só o nome", (text) => text), faithText("Deus é fiel", () => "Deus é fiel"), faithText("Fé", () => "Fé"), faithText("Gratidão", () => "Gratidão"), faithText("Batizado", (text) => text, "MEU BATIZADO"), faithText("Primeira comunhão", (text) => text, "1ª COMUNHÃO"), faithText("Crisma", (text) => text, "MINHA CRISMA")] },
  defaults: {
    emblem: "aparecida", size: 62, margin: 2, depth: 2.4, step: 0.8, hole: 4.5, use: "ring",
    colorA: "#1D3E8A", colorB: "#1D3E8A", colorC: "#FFFFFF", colorD: "#F3E7CF", colorE: "#E0B44C",
  },
  groups: [
    { label: "Emblema", open: true, fields: [choice("emblem", "Qual é", art(FAITH, (kind) => union(emblem(kind).layers.filter((l) => l.part !== "Filete").flatMap((l) => l.region)))), choice("use", "Para usar como", { ring: "Chaveiro", magnet: "Ímã", plain: "Lembrancinha" }, { hint: "Ímã: rebaixo atrás para um disco de 10 × 2 mm." }), field("size", "Altura", [45, 110, 1])] },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE"], { Manto: ["#1D3E8A", "#1D3E8A", "#FFFFFF", "#F3E7CF", "#E0B44C"], Dourado: ["#C99A35", "#4A3417", "#FFFAF0", "#F3E7CF", "#8E6A22"], Branco: ["#FFFFFF", "#FFFFFF", "#7FA7C9", "#F3E7CF", "#E0B44C"], Rosa: ["#E58FB0", "#A24A70", "#FFF7F4", "#FBE3EA", "#E0B44C"], Madeira: ["#7A4E2D", "#7A4E2D", "#EBD5B3", "#F3E7CF", "#C58B3B"] }),
        { kind: "color", key: "colorC", label: "Fundo", hint: "O contorno em volta de tudo." },
        { kind: "color", key: "colorA", label: "Emblema", hint: "A cruz, a pomba ou o manto." },
        { kind: "color", key: "colorE", label: "Detalhes", hint: "A coroa, os raios, o bordado." },
        { kind: "color", key: "colorD", label: "Túnica", hint: "Só na Aparecida.", when: (params) => params.emblem === "aparecida" },
        { kind: "color", key: "colorB", label: "Nome", hint: "As letras." },
      ],
    },
    { label: "Medidas", open: true, fields: [field("margin", "Quanto o fundo passa", [1.2, 5, 0.2]), field("depth", "Espessura do fundo", [1.6, 5, 0.2]), field("step", "Altura de cada camada", [0.4, 1.6, 0.2]), { kind: "mm", key: "hole", label: "Furo da argola", range: [3, 8, 0.5], when: (params) => params.use === "ring" }] },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "square", size: 46 }, objects: [textAt(LOBSTER, text, 0, 0, fitText(text, 42, 11))], border: noBorder }),
  printNotes: ["Lembrancinha de batizado, comunhão ou romaria: use “Vários nomes de uma vez” para a lista inteira.", NO_SUPPORT, RING_NOTE],
  build(design, params): Built {
    const { layers, foot } = emblem(String(params.emblem));
    const drawn = designRegion(design);
    const box = boundsOf(drawn);
    const words = box ? moved(drawn, 0, foot - 1.4 - box.maxY) : [];
    const figure = union(layers.flatMap((layer) => layer.region));
    const all = boundsOf(unite(figure, words))!;
    const D = num(params, "hole");
    const s = num(params, "size") / (all.maxY - all.minY + num(params, "margin") * 2);
    const big = (region: Poly[]) => transform(region, s, 0, 0, 0);
    const margin = num(params, "margin");
    // Aberto e fechado: o fundo abraça o nome e o emblema sem deixar fresta entre os dois.
    const hug = 2.4 * Math.max(1, s * 1.2);
    const back = fillHoles(offset(offset(unite(big(figure), big(words)), margin + hug), -hug));
    const ring = params.use === "ring" ? topTab(back, D) : { tab: [], hole: [] };
    const plate = subtract(unite(back, ring.tab), ring.hole);
    const [T, step] = [num(params, "depth"), num(params, "step")];
    const pocket = params.use === "magnet" ? circle(10.3, 0, big([rect(-1, 0, 1, 1)])[0].outer[0][1] + 4 * s) : [];
    const deep = Math.max(T, params.use === "magnet" ? 3 : 0);
    const up = (step0: number) => deep + step * step0;
    const cover = (layer: Emblem["layers"][number]) => subtract(layer.region, layers.filter((other) => other.step > layer.step).flatMap((other) => offset(other.region, -0.02)));
    const slabs = clean([
      { part: "Fundo", color: "c", region: subtract(offset(plate, -0.3), pocket), z0: 0, z1: 0.4 },
      { part: "Fundo", color: "c", region: subtract(plate, pocket), z0: 0.4, z1: pocket.length ? 2.2 : deep },
      ...(pocket.length ? [{ part: "Fundo", color: "c", region: plate, z0: 2.2, z1: deep } as Slab] : []),
      ...layers.map((layer): Slab => ({ part: layer.part, color: layer.color, region: subtract(big(cover(layer)), ring.hole), z0: deep, z1: up(layer.step) })),
      ...paint("Nome", big(words), deep, up(1.25), design),
    ] as Slab[]);
    const whole = boundsOf(plate)!;
    return {
      objects: [{ name: "Chaveiro", slabs }],
      warnings: plate.length > 1 ? ["O nome ficou solto do emblema. Aumente “Quanto o fundo passa”."] : [],
      ground: whole.minY,
      flat: words.length ? [{ part: "Fundo", color: "c", region: fillHoles(offset(offset(drawn, 5), -2.4)), z0: 0, z1: 1 }, ...paint("Nome", drawn, 1, 2, design)] : undefined,
      thumb: slabs,
    };
  },
};

// ---- Tag de mochila ----

const TAGS = { soft: "Etiqueta", backpack: "Mochila", pencil: "Lápis", bus: "Ônibus", cloud: "Nuvem", rocket: "Foguete" } as const;
/** Onde o verso aparece na mesa do editor. */
const VERSO_Y = -62;
const onVerso = (object: { y: number }) => object.y < -36;
interface Tag { plate: Poly[]; panel: Poly[]; extras: { part: string; color: SlabColor; region: Poly[] }[]; slot: Poly[] }
function tagShape(kind: string): Tag {
  const slot = (x: number, y: number, turn = 0) => turned(rr(20, 4.6, 2.2), turn, x, y);
  const eyelet = (y: number) => rr(28, 11.6, 5, 0, y);
  if (kind === "backpack") {
    const plate = union([...rr(66, 50, 15, 0, -2), ...rr(74, 24, 7, 0, -12), ...eyelet(26.4)]);
    const pocket = rr(48, 15, 5, 0, -17);
    return { plate: soft(plate, 1.5), panel: subtract(offset(rr(66, 50, 15, 0, -2), -2.6), offset(pocket, 1)), extras: [{ part: "Bolso", color: "c", region: pocket }, { part: "Zíper", color: "a", region: union([...rr(30, 1.4, 0.6, 0, -13.4), ...rr(2.2, 5, 1, 12, -15.6)]) }, { part: "Bolso", color: "c", region: [...rr(5, 18, 2, -34.4, -12), ...rr(5, 18, 2, 34.4, -12)] }], slot: slot(0, 27.4) };
  }
  if (kind === "pencil") {
    const [l, h] = [92, 26];
    const plate = soft([normalize([[-l / 2, -h / 2], [l / 2 - 20, -h / 2], [l / 2, 0], [l / 2 - 20, h / 2], [-l / 2, h / 2]])], 2);
    const box = (a: number, b: number) => intersect(offset(plate, -1.6), [rect(a, -40, b, 40)]);
    return { plate, panel: box(-l / 2 + 26, l / 2 - 21), extras: [{ part: "Borracha", color: "e", region: box(-l / 2, -l / 2 + 20) }, { part: "Metal", color: "#B9BEC8", region: box(-l / 2 + 20.6, -l / 2 + 25.4) }, { part: "Madeira", color: "#EBCB9A", region: box(l / 2 - 20.4, l / 2 - 7) }, { part: "Ponta", color: "c", region: box(l / 2 - 6.4, l / 2) }], slot: slot(-l / 2 + 10.4, 0, 90) };
  }
  if (kind === "bus") {
    const body = union([...rr(82, 42, 9, 0, 0), ...eyelet(23.4)]);
    const wheels = [-24, 24];
    const plate = soft(union([...body, ...wheels.flatMap((x) => circle(16, x, -21))]), 1.2);
    return { plate, panel: subtract(intersect(offset(rr(82, 42, 9), -2), [rect(-50, -13.4, 50, 6)]), wheels.flatMap((x) => circle(18.4, x, -21))), extras: [{ part: "Janelas", color: "e", region: [-28.4, -9.6, 9.2, 28].flatMap((x) => rr(15.6, 8.6, 2, x, 12)) }, { part: "Pneus", color: "c", region: wheels.flatMap((x) => subtract(circle(14.6, x, -21), circle(6, x, -21))) }], slot: slot(0, 24.6) };
  }
  if (kind === "cloud") {
    const plate = soft(unite(transform(shape("cloud"), 88, 0, 0, -3), eyelet(25)), 2);
    return { plate, panel: subtract(offset(plate, -2.4), [rect(-60, 18.4, 60, 60)]), extras: [], slot: slot(0, 26) };
  }
  if (kind === "rocket") {
    const hull = [normalize([...Array.from({ length: 25 }, (_, i): Point => { const a = -Math.PI / 2 + (i / 24) * Math.PI; return [16 + Math.cos(a) * 32, Math.sin(a) * 15]; }), [-36, 15], [-36, -15]])];
    const fins = [normalize([[-20, 13], [-42, 26], [-40, 10]]), normalize([[-20, -13], [-42, -26], [-40, -10]])];
    const flame = [blob([[-35, 10], [-46, 11], [-43, 5], [-54, 0], [-43, -5], [-46, -11], [-35, -10]])];
    const plate = soft(union([...hull, ...fins, ...flame]), 1.6);
    return { plate, panel: intersect(offset(hull, -2), [rect(-25, -40, 24, 40)]), extras: [{ part: "Janela", color: "c", region: subtract(circle(13, 33, 0), circle(8.4, 33, 0)) }, { part: "Vidro", color: "e", region: circle(8.2, 33, 0) }, { part: "Asas", color: "c", region: subtract(offset(fins, -1.2), offset(hull, 0.4)) }, { part: "Fogo", color: "#FF9F1C", region: subtract(offset(flame, -1.4), offset(hull, 0.4)) }], slot: slot(-31, 0, 90) };
  }
  const plate = soft(union([...rr(82, 44, 9, 0, -3), ...eyelet(23)]), 2);
  return { plate, panel: offset(rr(82, 44, 9, 0, -3), -2.4), extras: [], slot: slot(0, 24) };
}
/** Largura livre para o nome em cada formato. */
const TAG_ROOM: Record<string, number> = { backpack: 58, pencil: 44, bus: 72, cloud: 70, rocket: 46 };
const tagText = (text: string, icon: string, line: string): DesignObject[] => [
  ...(icon ? [iconAt(icon, -27.4, 0, 16)] : []),
  textAt(LOBSTER, text, icon ? 9 : 0, line ? 2.6 : -1, fitText(text, icon ? 55 : 74, 19)),
  ...(line ? [textAt(ANTON, line, icon ? 9 : 0, -13, fitText(line, 52, 7.4))] : []),
  textAt(ANTON, "SE ME ENCONTRAR, LIGUE:", 0, VERSO_Y + 6.6, 6),
  textAt(ANTON, "(11) 90000-0000", 0, VERSO_Y - 3.6, 7.6),
];
const tagPreset = (label: string, icon: string, line: string): DesignPreset => ({ key: label, label, objects: ({ text }) => tagText(text, icon, line) });

export const schoolTag: StudioModel = {
  label: "Tag de mochila com nome",
  summary: "Nome e turma na frente, telefone de quem cuida atrás. Rasgo para passar a alça ou a cinta.",
  formats: null,
  usesBorder: false,
  styled: true,
  patternOn: "a",
  elevation: 0.12,
  azimuth: -0.25,
  canvas: 170,
  presets: { size: 80, keep: () => false, own: [tagPreset("Estrela", "star", "2º ANO B"), { key: "emergency", label: "Emergência", objects: ({ text }) => [textAt(FREDOKA, "CONTATO DE EMERGÊNCIA", 0, 10, 5.2), textAt(FREDOKA, text, 0, -1.6, fitText(text, 66, 13)), textAt(FREDOKA, "ENCOSTE O CELULAR", 0, -14, 4.6), textAt(ANTON, "SE ME ENCONTRAR, LIGUE:", 0, VERSO_Y + 6.6, 6), textAt(ANTON, "(11) 90000-0000", 0, VERSO_Y - 3.6, 7.6)] }, tagPreset("Foguete", "rocket", "3º ANO A"), tagPreset("Borboleta", "butterfly", "JARDIM II"), tagPreset("Bola", "ball", "FUTEBOL"), tagPreset("Livro", "book", "5º ANO C"), tagPreset("Coroa", "crown", "MATERNAL"), tagPreset("Controle", "gamepad", "6º ANO"), tagPreset("Só o nome", "", "")] },
  // Os lugares deixam livres o bolso, as janelas, a borracha e o vidro.
  place: { key: "tag", only: (object) => !onVerso(object), at: { backpack: [0.74, 0, 9.4], pencil: [0.56, -0.6, 2.6], bus: [0.72, 0, -1.4], cloud: [0.84, 0, -4], rocket: [0.62, 1.4, 2.8] } },
  defaults: {
    tag: "soft", size: 1, depth: 3, relief: 1, trim: true, verso: true, nfc: false, ...PATTERN_DEFAULTS,
    colorA: "#FFC93C", colorB: "#2B2350", colorC: "#2B2350", colorD: "#FFFFFF", colorE: "#FF6B6B", colorP: "#FFE08A",
  },
  groups: [
    {
      label: "Tag",
      open: true,
      fields: [
        choice("tag", "Formato", art(TAGS, (kind) => { const one = tagShape(kind); return subtract(one.plate, one.slot); })),
        { kind: "toggle", key: "trim", label: "Filete em volta" },
        { kind: "toggle", key: "verso", label: "Telefone no verso", hint: "O texto de baixo na mesa do editor. Sai embutido e liso." },
        { kind: "toggle", key: "nfc", label: "Vão para etiqueta NFC", hint: "Encostou o celular, abre o contato. Recebe a etiqueta redonda de 25 mm, posta durante a impressão." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorE", "colorP"], { Sol: ["#FFC93C", "#2B2350", "#2B2350", "#FF6B6B", "#FFE08A"], Céu: ["#4FB3E8", "#FFFFFF", "#17456B", "#FFD34E", "#8BD0F2"], Chiclete: ["#FF8FB5", "#FFFFFF", "#8A2E5A", "#FFE3A8", "#FFB8D0"], Menta: ["#8EDCC0", "#1F5A4B", "#1F5A4B", "#FF8A5C", "#B7EBD8"], Uva: ["#6B3FD1", "#FFFFFF", "#2A1660", "#FFC93C", "#8A66E0"] }),
        { kind: "color", key: "colorA", label: "Fundo", hint: "A chapa." },
        { kind: "color", key: "colorB", label: "Nome", hint: "Letras e figura." },
        { kind: "color", key: "colorC", label: "Filete", hint: "A linha em volta, o bolso ou os pneus." },
        { kind: "color", key: "colorE", label: "Detalhe", hint: "Janelas e borracha.", when: (params) => ["pencil", "bus", "rocket"].includes(String(params.tag)) },
      ],
    },
    { label: "Medidas", open: true, fields: [field("size", "Tamanho", [0.7, 1.5, 0.05], "1 tem uns 85 mm.", { unit: "×" }), field("depth", "Espessura", [2, 5, 0.2]), field("relief", "Altura do relevo", [0.4, 2, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "rectangle", size: 80 }, objects: tagText(text, "star", "2º ANO B"), border: noBorder }),
  rename: renameBeside(55, 19),
  printNotes: ["PETG aguenta melhor o tranco e o sol do que PLA.", "Passe a alça da mochila ou uma cinta de até 18 mm pelo rasgo.", "Troque o telefone do verso antes de imprimir.", NO_SUPPORT],
  build(wanted, params): Built {
    const design = snug(wanted, TAG_ROOM[String(params.tag)] ?? 76);
    const { plate, panel, extras, slot } = tagShape(String(params.tag));
    const [s, T, rise] = [num(params, "size"), num(params, "depth"), num(params, "relief")];
    const big = (region: Poly[]) => transform(region, s, 0, 0, 0);
    const front: Design = { ...design, objects: design.objects.filter((object) => !onVerso(object)) };
    const back: Design = { ...design, objects: design.objects.filter(onVerso).map((object) => ({ ...object, y: object.y - VERSO_Y })) };
    const drawn = designRegion(front);
    const slotted = subtract(plate, slot);
    const trim = on(params, "trim") ? subtract(subtract(offset(slotted, -1), offset(slotted, -2)), extras.flatMap((extra) => offset(extra.region, 0.3))) : [];
    const kept = subtract(intersect(drawn, offset(slotted, -1.2)), offset(slot, 1));
    const over = unite(kept, [...trim, ...extras.flatMap((extra) => extra.region)]);
    const print = patternRegion(subtract(offset(panel, -1.4), offset(over, 0.8)), params, kept);
    const box = boundsOf(plate)!;
    const versoDrawn = on(params, "verso") ? designRegion(back) : [];
    const mid: Point = [String(params.tag) === "pencil" ? 4 : String(params.tag) === "rocket" ? 6 : 0, params.tag === "pencil" || params.tag === "rocket" ? 0 : -3];
    const room = offset(slotted, -2);
    const versoBox = boundsOf(versoDrawn);
    // O verso encolhe para caber no formato, em vez de ser cortado.
    const fit = versoBox ? Math.min(1, ((box.maxX - box.minX) * (params.tag === "pencil" || params.tag === "rocket" ? 0.52 : 0.82)) / (versoBox.maxX - versoBox.minX), ((params.tag === "pencil" || params.tag === "rocket" ? 19 : 32)) / (versoBox.maxY - versoBox.minY)) : 1;
    const verso = mirror(intersect(transform(versoDrawn, fit, 0, -mid[0], mid[1]), mirror(room)));
    // O disco vai no meio do painel, com parede em volta e teto fino para o celular ler pela frente.
    const pocket = on(params, "nfc") ? circle(25.6, mid[0] * s, mid[1] * s) : [];
    const outside = pocket.length ? area(subtract(pocket, offset(big(slotted), -1.2))) > 0.5 : false;
    const slabs = clean([
      { part: "Tag", color: "a", region: big(subtract(offset(slotted, -0.3), verso)), z0: 0, z1: 0.3 },
      { part: "Tag", color: "a", region: big(subtract(slotted, verso)), z0: 0.3, z1: INLAY },
      { part: "Verso", color: "b", region: big(verso), z0: 0, z1: INLAY },
      ...(pocket.length
        ? [{ part: "Tag", color: "a", region: big(slotted), z0: INLAY, z1: T - 1.4 }, { part: "Tag", color: "a", region: subtract(big(slotted), pocket), z0: T - 1.4, z1: T - 0.8 }, { part: "Tag", color: "a", region: big(slotted), z0: T - 0.8, z1: T }] as Slab[]
        : [{ part: "Tag", color: "a", region: big(slotted), z0: INLAY, z1: T } as Slab]),
      ...extras.map((extra): Slab => ({ part: extra.part, color: extra.color, region: big(subtract(extra.region, [...kept, ...offset(slot, 1)])), z0: T, z1: T + rise * (extra.part === "Zíper" ? 1.5 : 0.8) })),
      { part: "Filete", color: "c", region: big(subtract(trim, offset(kept, 0.6))), z0: T, z1: T + rise * 0.8 },
      { part: "Estampa", color: "p", region: big(print), z0: T, z1: T + num(params, "patternHeight") },
      ...paint("Nome", kept, T, T + rise, front).map((slab) => ({ ...slab, region: big(slab.region) })),
    ] as Slab[]);
    const whole = boundsOf(big(plate))!;
    return {
      objects: [{ name: "Tag", slabs }],
      warnings: [...cutWarning(drawn, kept), ...(outside ? ["A etiqueta NFC não cabe com parede em volta. Aumente a tag ou troque o formato."] : [])],
      notes: pocket.length ? [`Para a etiqueta NFC, coloque uma pausa no fatiador na altura de ${(T - 0.8).toFixed(1).replace(".", ",")} mm: ponha a etiqueta no vão e continue.`] : [],
      ground: whole.minY,
      flat: clean([
        { part: "Tag", color: "a", region: slotted, z0: 0, z1: 1 },
        ...extras.map((extra): Slab => ({ part: extra.part, color: extra.color, region: extra.region, z0: 1, z1: 1.4 })),
        { part: "Filete", color: "c", region: trim, z0: 1, z1: 1.4 },
        { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.2 },
        ...paint("Nome", kept, 1.4, 2, front),
        ...(on(params, "verso") ? [{ part: "Tag", color: "a", region: rr(82, 30, 6, 0, VERSO_Y), z0: 0, z1: 1 } as Slab, ...paint("Verso", moved(versoDrawn, 0, VERSO_Y), 1, 2, { ...design, objects: design.objects.filter(onVerso) })] : []),
      ] as Slab[]),
      thumb: slabs.filter((slab) => slab.part !== "Verso"),
    };
  },
};

// ---- Lote de chaveiros com logo ----

const LOGO_SHAPES = { circle: "Redondo", square: "Quadrado", pill: "Pílula", hexagon: "Hexágono", shield: "Escudo", contour: "Contorno da logo" } as const;
const logoPlate = (kind: string, size: number): Poly[] => (kind === "shield" ? fitted(soft([twin([[0, 25], [17, 22.6], [21, 24], [21, 24], [21, 0], [14, -17], [0, -27], [0, -27]])], 1), size, size * 1.24) : transform(shape(kind === "contour" ? "circle" : (kind as "circle")), size, 0, 0, 0));
const LOGO_BACK = -58;
const logoBack = (object: { y: number }) => object.y < -34;
const brand = (label: string, icon: string, back: string): DesignPreset => ({ key: label, label, objects: ({ text }) => [iconAt(icon, 0, 5, 15), textAt(NUMBER_FONT, text.toUpperCase(), 0, -8, fitText(text, 32, 6)), textAt(ANTON, back, 0, LOGO_BACK, fitText(back, 34, 6))] });

export const logoBatch: StudioModel = {
  label: "Lote de chaveiros com logo",
  summary: "A logo da empresa, do evento ou da turma em 5 a 50 chaveiros iguais, já distribuídos nas placas de impressão.",
  formats: null,
  usesBorder: false,
  elevation: 0.5,
  azimuth: -0.2,
  canvas: 150,
  maxNames: 1,
  place: { key: "outline", at: { pill: [0.5, 0, -0.4] }, only: (object) => !logoBack(object) },
  presets: { size: 40, keep: (object) => object.kind === "image", own: [brand("Loja", "gift", "@SUALOJA"), brand("Evento", "star", "EVENTO 2027"), brand("Barbearia", "scissors", "AGENDE SEU HORÁRIO"), brand("Academia", "dumbbell", "TREINE COM A GENTE"), brand("Pet shop", "paw", "(11) 90000-0000"), brand("Cafeteria", "coffee", "VOLTE SEMPRE"), brand("Dentista", "tooth", "SORRIA"), brand("Formatura", "gradcap", "TURMA DE 2027")] },
  defaults: { outline: "circle", count: 10, size: 40, depth: 3, rim: true, verso: true, hole: 4.5, colorA: "#7B3FE4", colorB: "#FFFFFF", colorC: "#2A1660" },
  groups: [
    {
      label: "Lote",
      open: true,
      fields: [
        field("count", "Quantos chaveiros", [5, 50, 1], "Passou de uma placa, o arquivo já sai com as outras.", { unit: "" }),
        choice("outline", "Formato", art(LOGO_SHAPES, (kind) => logoPlate(kind, 40)), { hint: "“Contorno da logo” acompanha o desenho, sem moldura." }),
        field("size", "Tamanho", [28, 70, 1]),
        { kind: "toggle", key: "rim", label: "Filete em volta" },
        { kind: "toggle", key: "verso", label: "Texto no verso", hint: "Telefone, @ ou site: o texto de baixo na mesa do editor." },
      ],
    },
    { label: "Cores", open: true, fields: [{ kind: "color", key: "colorA", label: "Fundo", hint: "O corpo do chaveiro." }, { kind: "color", key: "colorB", label: "Logo", hint: "Imagem com cores próprias mantém as dela." }, { kind: "color", key: "colorC", label: "Filete e verso", hint: "A linha da borda e o texto de trás." }] },
    { label: "Medidas", open: true, fields: [field("depth", "Espessura", [2, 5, 0.2]), holeField] },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 40 }, objects: [iconAt("gift", 0, 5, 15), textAt(NUMBER_FONT, text.toUpperCase(), 0, -8, fitText(text, 32, 6)), textAt(ANTON, "@SUALOJA", 0, LOGO_BACK, 6)], border: noBorder }),
  printNotes: [
    "No editor, apague o desenho de exemplo e importe a logo em “Imagem”. SVG ou PNG grande e sem fundo dá o melhor resultado.",
    "A frente imprime na mesa e sai lisa: numa chapa texturizada fica fosca, numa lisa fica brilhante.",
    "Use só logo que seja sua ou que o dono autorizou.",
    NO_SUPPORT,
    RING_NOTE,
  ],
  build(design, params): Built {
    const front: Design = { ...design, objects: design.objects.filter((object) => !logoBack(object)) };
    const back: Design = { ...design, objects: design.objects.filter(logoBack).map((object) => ({ ...object, y: object.y - LOGO_BACK })) };
    const drawn = designRegion(front);
    if (!drawn.length) return { objects: [], warnings: [EMPTY], ground: 0 };
    const size = num(params, "size");
    const contour = params.outline === "contour";
    const k = size / 40;
    const logo = transform(drawn, k, 0, 0, 0);
    const outline = contour ? fillHoles(offset(offset(logo, 5), -2.6)) : logoPlate(String(params.outline), size);
    const D = num(params, "hole");
    const { tab, hole } = contour ? topTab(outline, D) : ringTab(outline, D, false);
    const body = subtract(unite(outline, tab), hole);
    const kept = subtract(intersect(logo, offset(outline, contour ? -0.6 : -1.6)), offset(hole, 1));
    const trim = on(params, "rim") ? subtract(subtract(offset(outline, -0.9), offset(outline, -1.9)), [...offset(hole, 1), ...offset(kept, 0.5)]) : [];
    const T = num(params, "depth");
    const flipped = mirror(body);
    const versoDrawn = on(params, "verso") ? transform(designRegion(back), k, 0, 0, 0) : [];
    const verso = mirror(intersect(versoDrawn, mirror(subtract(offset(outline, -2), offset(hole, 1)))));
    const scaled: Design = { ...front, objects: front.objects.map((object) => ({ ...object, x: object.x * k, y: object.y * k, size: object.size * k })) };
    const face = [...mirror(kept), ...mirror(trim)];
    const slabs = clean([
      { part: "Corpo", color: "a", region: subtract(offset(flipped, -0.3), face), z0: 0, z1: 0.3 },
      { part: "Corpo", color: "a", region: subtract(flipped, face), z0: 0.3, z1: INLAY },
      { part: "Filete", color: "c", region: mirror(trim), z0: 0, z1: INLAY },
      ...paint("Logo", kept, 0, INLAY, scaled).map((slab) => ({ ...slab, region: mirror(slab.region) })),
      { part: "Corpo", color: "a", region: flipped, z0: INLAY, z1: T - 0.4 },
      { part: "Corpo", color: "a", region: offset(flipped, -0.4), z0: T - 0.4, z1: T },
      // O texto de trás fica para cima na impressão: do lado que se lê, sem espelhar.
      { part: "Verso", color: "c", region: mirror(verso), z0: T, z1: T + 0.6 },
    ] as Slab[]);
    const count = num(params, "count");
    const box = boundsOf(body)!;
    const [w, h] = [box.maxX - box.minX + 5, box.maxY - box.minY + 5];
    // Na tela, até dez deles arrumados; o arquivo leva todos.
    const cols = Math.min(5, count);
    const shown = Math.min(10, count);
    const rows = Math.ceil(shown / cols);
    const objects = Array.from({ length: count }, (_, i): BuiltObject => ({ name: `Chaveiro ${i + 1}`, slabs, hidden: true }));
    const ghosts = Array.from({ length: shown }, (_, i): BuiltObject => {
      const [col, row] = [i % cols, Math.floor(i / cols)];
      return { name: `Chaveiro ${i + 1}`, slabs, lid: { y: T + 0.6 }, shiftX: (col - (cols - 1) / 2) * w, shiftZ: (row - (rows - 1) / 2) * h };
    });
    const large = Math.max(size, 40);
    return {
      objects,
      ghosts,
      warnings: [...cutWarning(logo, kept), ...(body.length > 1 ? ["A logo tem partes soltas e o contorno não juntou todas. Escolha outro formato."] : [])],
      ground: 0,
      size: { width: cols * w, height: T + 0.6, depth: rows * h },
      largest: { width: w, height: h },
      flat: clean([
        { part: "Corpo", color: "a", region: transform(body, 1 / k, 0, 0, 0), z0: 0, z1: 1 },
        { part: "Filete", color: "c", region: transform(trim, 1 / k, 0, 0, 0), z0: 1, z1: 1.4 },
        ...paint("Logo", transform(kept, 1 / k, 0, 0, 0), 1, 2, front),
        ...(on(params, "verso") ? [{ part: "Corpo", color: "a", region: transform(logoPlate(contour ? "pill" : String(params.outline), 40), 1, 0, 0, LOGO_BACK), z0: 0, z1: 1 } as Slab, { part: "Verso", color: "c", region: designRegion({ ...design, objects: design.objects.filter(logoBack) }), z0: 1, z1: 2 } as Slab] : []),
      ] as Slab[]),
      thumb: clean([{ part: "Corpo", color: "a", region: body, z0: 0, z1: 1 }, { part: "Filete", color: "c", region: trim, z0: 1, z1: 1.4 }, ...paint("Logo", kept, 1, 2, scaled)] as Slab[]),
      notes: [`${count} chaveiros de ${Math.round(large === size ? size : size)} mm.`],
    };
  },
};

// ---- Brincos ----

const DROPS = { hoop: "Argola", drop: "Gota", heart: "Coração", flower: "Flor", arch: "Arco", leaf: "Folha", star: "Estrela", moon: "Lua" } as const;
/** Contorno do brinco e o vazado, numa caixa de uns 40 mm de altura. */
function dropShape(kind: string): { outer: Poly[]; hollow: Poly[]; spot: [number, number, number] } {
  if (kind === "drop") {
    const o = [twin([[0, 22], [2.6, 17], [9, 6], [14.4, -6], [12.6, -15.4], [6.4, -20.6], [0, -21.6]])];
    return { outer: o, hollow: subtract(offset(o, -2.4), []), spot: [0, -7, 15] };
  }
  if (kind === "heart") { const o = transform(shape("heart"), 36, 0, 0, 0); return { outer: o, hollow: offset(o, -2.6), spot: [0, 1, 17] }; }
  if (kind === "flower") { const o = soft(union([...Array.from({ length: 6 }, (_, i) => circle(16.4, Math.sin((i * Math.PI) / 3) * 11.4, Math.cos((i * Math.PI) / 3) * 11.4)[0]), ...circle(22)]), 0.8); return { outer: o, hollow: offset(o, -2.4), spot: [0, 0, 15] }; }
  if (kind === "arch") { const o = soft(unite(circle(32, 0, 5), [rect(-16, -20, 16, 5)]), 1.4); return { outer: o, hollow: soft(unite(circle(21, 0, 5), [rect(-10.5, -40, 10.5, 5)]), 0.6), spot: [0, 1, 14] }; }
  if (kind === "leaf") { const o = [twin([[0, 23], [0, 23], [7, 12], [10.4, 0], [7, -12], [0, -23], [0, -23]])]; return { outer: o, hollow: union([-1, 1].flatMap((side) => [12, 6, 0, -6, -12].flatMap((y) => intersect([normalize([[side * 0.9, y - 1.6], [side * 20, y + 9.4], [side * 20, y + 12.6], [side * 0.9, y + 1.6]])], offset(o, -1.8))))), spot: [0, 0, 0] }; }
  if (kind === "star") { const o = soft(transform(shape("star"), 40, 0, 0, 0), 1); return { outer: o, hollow: offset(o, -2.8), spot: [0, -0.6, 12] }; }
  if (kind === "moon") { const o = soft(subtract(circle(38), circle(31, 0, 7)), 0.8, 0.2); return { outer: unite(o, circle(4.4, 0, 21)), hollow: [], spot: [0, 3, 12] }; }
  return { outer: circle(38), hollow: circle(31.6), spot: [0, 0, 19] };
}
const CARD_Y = -78;
const onCard = (object: { y: number }) => object.y < -44;
const earText = (make: (text: string) => string, icon?: string): DesignObject[] => (icon ? [iconAt(icon, 0, 0, 14)] : [textAt(LOBSTER, make(""), 0, 0, 18)]);
const card = (text: string): DesignObject[] => [textAt(LOBSTER, text, 0, CARD_Y - 1, fitText(text, 40, 8)), textAt(ANTON, "FEITO À MÃO", 0, CARD_Y - 9.8, 4.6)];
const ear = (label: string, icon: string): DesignPreset => ({ key: label, label, objects: ({ text }) => [...(icon ? earText(() => "", icon) : [textAt(LOBSTER, [...text.trim()][0]?.toUpperCase() ?? "M", 0, 0, 18)]), ...card(text)] });

export const nameEarrings: StudioModel = {
  label: "Brincos com inicial",
  summary: "Par leve e vazado com a inicial ou uma figura, e a cartela da sua marca para vender pronto.",
  formats: null,
  usesBorder: false,
  elevation: 0.08,
  azimuth: -0.25,
  canvas: 190,
  place: { key: "drop", at: { drop: [0.8, 0, 0], heart: [0.72, 0, 0], flower: [0.8, 0, 0], arch: [0.74, 0, 0], star: [0.56, 0, 0], moon: [0.64, 0, 0] }, only: (object) => !onCard(object) },
  presets: { size: 30, keep: () => false, own: [ear("Inicial", ""), ear("Coração", "heart"), ear("Borboleta", "butterfly"), ear("Flor", "flower"), ear("Lua", "moon"), ear("Brilho", "sparkle"), ear("Folha", "leaf"), ear("Planeta", "planet")] },
  defaults: { drop: "hoop", size: 38, depth: 1.8, top: "disc", mirrorPair: true, cardOn: true, fill: "open", colorA: "#D9A441", colorB: "#7B2F4B", colorC: "#FBF3EA", colorD: "#7B2F4B" },
  groups: [
    {
      label: "Brinco",
      open: true,
      fields: [
        choice("drop", "Formato", art(DROPS, (kind) => { const one = dropShape(kind); return subtract(one.outer, one.hollow); })),
        choice("fill", "Miolo", { open: "Vazado", solid: "Fechado" }, { hint: "Vazado pesa menos; fechado aparece mais." }),
        choice("top", "Parte de cima", { disc: "Bolinha e elo", hole: "Só o furo" }, { hint: "A bolinha vai colada num pino de brinco; o elo une as duas partes." }),
        field("size", "Altura", [20, 70, 1]),
        { kind: "toggle", key: "mirrorPair", label: "Um espelhado do outro", hint: "Letras nunca espelham." },
        { kind: "toggle", key: "cardOn", label: "Cartela com a marca", hint: "O texto de baixo na mesa do editor." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD"], { Dourado: ["#D9A441", "#7B2F4B", "#FBF3EA", "#7B2F4B"], Terracota: ["#C65D3B", "#F4DCC6", "#F7EBDD", "#A34A2C"], Verão: ["#2BB5A6", "#FF7F6B", "#FFFFFF", "#17756B"], Preto: ["#1B1B1F", "#E0B44C", "#F3F1EC", "#1B1B1F"], Lilás: ["#B79BEA", "#5B2BC9", "#F5F0FF", "#5B2BC9"] }),
        { kind: "color", key: "colorA", label: "Brinco", hint: "O contorno." },
        { kind: "color", key: "colorB", label: "Inicial", hint: "A letra ou a figura." },
        { kind: "color", key: "colorC", label: "Cartela", hint: "O fundo.", when: (params) => on(params, "cardOn") },
        { kind: "color", key: "colorD", label: "Marca", hint: "O texto da cartela.", when: (params) => on(params, "cardOn") },
      ],
    },
    { label: "Medidas", fields: [field("depth", "Espessura", [1.2, 3, 0.2])] },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 30 }, objects: [textAt(LOBSTER, [...text.trim()][0]?.toUpperCase() ?? "M", 0, 0, 18), ...card(text)], border: noBorder }),
  rename: (design, name) => ({ ...design, objects: design.objects.map((object, i) => (object.kind === "text" && !onCard(object) && i === 0 ? { ...object, text: [...name][0]?.toUpperCase() ?? object.text } : object)) }),
  printNotes: ["Ganchos, pinos e elos de metal se compram à parte. Prefira os antialérgicos.", "Camada de 0,12 mm e a face lisa na mesa deixam o acabamento de joia.", "Para o pino, cole com supercola gel e espere uma noite.", NO_SUPPORT],
  build(design, params): Built {
    const { outer, hollow, spot } = dropShape(String(params.drop));
    const front: Design = { ...design, objects: design.objects.filter((object) => !onCard(object)) };
    const box = boundsOf(outer)!;
    const s = num(params, "size") / (box.maxY - box.minY);
    const T = num(params, "depth");
    const open = params.fill === "open" && hollow.length > 0;
    const art0 = designRegion(front);
    const drawn = moved(art0, spot[0], spot[1]);
    const inside = open ? offset(hollow, 0.6) : offset(outer, -1);
    const glyph = params.drop === "leaf" && open ? [] : intersect(drawn, params.drop === "moon" ? circle(60) : inside);
    const joins: Poly[] = [];
    if (open && glyph.length) {
      // A figura solta no vazado ganha hastes finas até o aro.
      const g = boundsOf(glyph)!;
      const [cx, cy] = [(g.minX + g.maxX) / 2, (g.minY + g.maxY) / 2];
      const inner = boundsOf(hollow)!;
      joins.push(rect(cx - 0.8, cy, cx + 0.8, inner.maxY + 1.4), ...(params.drop === "arch" ? [] : [rect(cx - 0.8, inner.minY - 1.4, cx + 0.8, cy)]), rect(inner.minX - 1.4, cy - 0.8, cx, cy + 0.8), rect(cx, cy - 0.8, inner.maxX + 1.4, cy + 0.8));
    }
    const moonBar = params.drop === "moon" && glyph.length ? [rect(-0.8, spot[1], 0.8, 21)] : [];
    const frame = open ? unite(subtract(outer, hollow), intersect(joins, outer)) : outer;
    const rough = unite(unite(frame, moonBar), glyph.length ? offset(glyph, 0.9) : []);
    const y = box.maxY * s + 1.1;
    const at = params.drop === "heart" ? (boundsOf(intersect(outer, [rect(-0.4, 0, 0.4, 100)]))!.maxY) * s + 1.1 : y;
    const eye = circle(5.2, 0, at);
    const body = subtract(unite(transform(rough, s, 0, 0, 0), eye), circle(1.9, 0, at));
    const letter = subtract(transform(glyph, s, 0, 0, 0), circle(3, 0, at));
    const top = params.top === "disc";
    const post = subtract(unite(circle(10), circle(5, 0, -5.8)), circle(1.9, 0, -6.1));
    const rise = 0.8;
    const make = (flip: boolean): Slab[] => {
      const side = flip && on(params, "mirrorPair") ? mirror(body) : body;
      const text = front.objects.some((object) => object.kind === "text");
      const mark = flip && on(params, "mirrorPair") && !text ? mirror(letter) : letter;
      return clean([...sheet("Brinco", "a", flip && text ? body : side, 0, T, { edge: 0.3 }), { part: "Inicial", color: "b", region: mark, z0: T - 0.3, z1: T + rise } as Slab]);
    };
    const whole = boundsOf(body)!;
    const gap = (whole.maxX - whole.minX) / 2 + 5;
    const lift = at + 8;
    const objects: BuiltObject[] = [
      { name: "Brinco esquerdo", slabs: make(false), shiftX: -gap },
      { name: "Brinco direito", slabs: make(true), shiftX: gap },
    ];
    const studs = (x: number): BuiltObject => ({ name: x < 0 ? "Bolinha esquerda" : "Bolinha direita", shiftX: x, slabs: clean([...sheet("Brinco", "a", moved(post, 0, lift + 2), 0, T, { edge: 0.3 })]) });
    if (top) objects.push(studs(-gap), studs(gap));
    const links: BuiltObject[] = top ? [-gap, gap].map((x) => ({ name: "Elo", shiftX: x, slabs: [{ part: "Elo de metal", color: "#C9CCD3", region: subtract(rr(3.6, 7.4, 1.7, 0, at + 2.4), rr(2, 5.8, 0.9, 0, at + 2.4)), z0: T / 2 - 0.4, z1: T / 2 + 0.4 }] })) : [];
    const marks = designRegion({ ...design, objects: design.objects.filter(onCard) });
    let ground = whole.minY;
    if (on(params, "cardOn")) {
      const [w, h] = [Math.max(54, gap * 2 + whole.maxX - whole.minX + 10), lift + 14 - whole.minY + 24];
      const cy = lift + 14 - h / 2;
      ground = cy - h / 2;
      const plate = subtract(rr(w, h, 5, 0, cy), [...circle(6, 0, lift + 9), ...[-gap, gap].flatMap((x) => circle(1.8, x, top ? lift + 2 : at + 3.4))]);
      const words = moved(marks, 0, ground + 14 - (CARD_Y - 4));
      const kept = intersect(words, offset(plate, -1.4));
      objects.push({ name: "Cartela", shiftZ: -2, slabs: clean([...sheet("Cartela", "c", plate, 0, 1.2, { edge: 0 }), { part: "Marca", color: "d", region: unite(kept, subtract(offset(rr(w, h, 5, 0, cy), -1.8), offset(rr(w, h, 5, 0, cy), -2.5))), z0: 1.2, z1: 1.8 } as Slab]) });
    }
    const floor = front.objects.length ? circle(dropShape("hoop").spot[2] * 2) : [];
    return {
      objects,
      ghosts: links,
      warnings: params.drop === "leaf" && open && art0.length ? ["A folha vazada não leva inicial. Escolha “Fechado” para ela aparecer."] : cutWarning(drawn, glyph),
      ground,
      size: { width: gap * 2 + whole.maxX - whole.minX, height: whole.maxY - whole.minY + (top ? 13 : 0), depth: T + rise },
      flat: clean([
        { part: "Brinco", color: "a", region: floor, z0: 0, z1: 0.8 },
        ...paint("Inicial", art0, 1, 2, front),
        ...(on(params, "cardOn") ? [{ part: "Cartela", color: "c", region: rr(58, 30, 5, 0, CARD_Y - 4), z0: 0, z1: 1 } as Slab, { part: "Marca", color: "d", region: marks, z0: 1, z1: 2 } as Slab] : []),
      ] as Slab[]),
      thumb: clean([{ part: "Brinco", color: "a", region: body, z0: 0, z1: 1 }, { part: "Inicial", color: "b", region: letter, z0: 1, z1: 2 }] as Slab[]),
    };
  },
};
