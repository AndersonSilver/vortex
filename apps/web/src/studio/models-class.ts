/** Volta às aulas, no estojo e na mochila: estojo lápis, porta-lápis, borracha, esquadros, gabarito, zíper, lancheira, gancho e etiqueta. */
import { fitted, moved, rr, sheet, soft, turned } from "./bits";
import { designRegion, iconOutline, objectOutline, type DesignObject, type DesignPreset } from "./design";
import { boundsOf, bridges, intersect, normalize, offset, rect, shape, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, EMPTY, field, fillHoles, fitText, iconAt, moods, NO_SUPPORT, num, NUMBER_FONT, on, paint, patternGroup, patternRegion, PATTERN_DEFAULTS, textAt, type Built, type BuiltObject, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { art, band, CLASS, CLASSROOM, color, cutWarning, EDGES, figure, FREDOKA, iconIn, LILITA, pair, SMALL, standing, tones, TONES, turnedPart } from "./models-school";
import { fluted, neckSlab, skirtSlabs } from "./models-screw";
import { stitch } from "./mug";
import { likely, renameBeside, snug } from "./snug";

const noBorder = { enabled: false, width: 1.6 };
const lay = { y: 0, z: 0 };
const BASE = { formats: null, usesBorder: false, styled: true, patternOn: "a" } as const;
/** Figuras que combinam com nome de aluno, com o arranjo que cada peça pede. */
export const ICONS: [string, string][] = [["Estrela", "star"], ["Coração", "heart"], ["Foguete", "rocket"], ["Borboleta", "butterfly"], ["Flor", "flower"], ["Patinha", "paw"], ["Bola", "ball"], ["Coroa", "crown"], ["Raio", "bolt"], ["Planeta", "planet"], ["Só o nome", ""]];
export const named = (draw: (text: string, icon: string) => DesignObject[]): DesignPreset[] => ICONS.map(([label, icon]) => ({ key: label, label, objects: ({ text }) => draw(text, icon) }));
/** Estampa que respeita o nome e o que mais estiver por cima da face. */
export const printOn = (face: Poly[], params: Params, kept: Poly[], others: Poly[] = []) => patternRegion(subtract(offset(face, -1.2), offset([...kept, ...others], 0.8)), params, kept);
/** Lápis de mentira em pé, com a ponta para cima. */
export function pencilUp(name: string, x: number, y: number, z: number, long: number, hex: string, r = 3.7): BuiltObject {
  const at = (rings: [number, number][], sides: number) => { const shell = standing(rings, sides); return { ...shell, points: Array.from(shell.points, (value, i) => value + [x, y, 0][i % 3]) }; };
  return { name, lay, slabs: [turnedPart("Lápis", hex as SlabColor, at([[z, r], [z + long - 15, r]], 6)), turnedPart("Madeira", "#E7C79C", at([[z + long - 15, r * 0.99], [z + long - 4, r * 0.27]], 6)), turnedPart("Grafite", hex as SlabColor, at([[z + long - 4, r * 0.27], [z + long, 0.25]], 12))] };
}

// ---- Estojo lápis ----

const HEX = Math.cos(Math.PI / 6);
/** Lápis de seis lados, com uma face virada para a frente. `a` é a distância do centro à face. */
const hexagon = (a: number) => soft([normalize(Array.from({ length: 6 }, (_, i): Point => [(Math.cos((i * Math.PI) / 3) * a) / HEX, (Math.sin((i * Math.PI) / 3) * a) / HEX]))], 2.4, 0);
const tubeText = (text: string, icon: string) => pair(text, icon, 0, 108, 20, 18);
const SCREW = { neck: 10, starts: 3 };

export const pencilTube: StudioModel = {
  ...BASE,
  label: "Estojo em forma de lápis",
  summary: "Um lápis gigante que guarda os lápis de verdade. A ponta é a tampa, com rosca.",
  elevation: 0.12,
  azimuth: -0.34,
  canvas: 150,
  maxNames: 4,
  presets: { size: 110, keep: () => false, own: named(tubeText) },
  defaults: {
    inner: 36, length: 180, sides: "one", open: false, clearance: 0.35, relief: 0.8, ...PATTERN_DEFAULTS,
    colorA: "#FFC93C", colorB: "#2B2350", colorC: "#FF7B9C", colorD: "#F0D2A6", colorE: "#C3C8D2", colorP: "#FFE08A",
  },
  groups: [
    {
      label: "Estojo",
      open: true,
      fields: [
        choice("sides", "Nome em", { one: "Um lado", three: "Três lados" }),
        field("inner", "Diâmetro por dentro", [26, 60, 1], "36 mm leva uns 14 lápis."),
        field("length", "Comprimento por dentro", [110, 205, 1], "Lápis novo mede uns 175 mm. A ponta também conta como espaço."),
        { kind: "toggle", key: "open", label: "Mostrar aberto", hint: "Só na tela." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorP"], { Clássico: ["#FFC93C", "#2B2350", "#FF7B9C", "#FFE08A"], Azul: ["#3E9BE0", "#FFFFFF", "#FF7B9C", "#7FC1F0"], Rosa: ["#F0558C", "#FFFFFF", "#FFD1E0", "#F985AE"], Verde: ["#2FA36B", "#FFFFFF", "#FF8A5C", "#6CC79A"], Uva: ["#7A4FD0", "#FFFFFF", "#FFC94D", "#9D7AE2"], Noite: ["#232A55", "#FFFFFF", "#FF8A3D", "#3F4A86"] }),
        color("colorA", "Corpo"), color("colorB", "Nome e grafite"), color("colorC", "Borracha", "O fundo do estojo."), color("colorD", "Madeira", "A tampa."), color("colorE", "Metal", "O anel entre a borracha e o corpo."),
      ],
    },
    { label: "Encaixe", fields: [field("clearance", "Folga da rosca", [0.15, 0.8, 0.05], "Dura para girar, aumente."), field("relief", "Altura do nome", [0.4, 1.4, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 110 }, objects: tubeText(text, ""), border: noBorder }),
  rename: renameBeside(85, 20),
  printNotes: ["Corpo e tampa imprimem em pé. O nome sai deitado, numa plaquinha que cola no rebaixo da face.", "Cada parte vai numa placa: assim a cor troca poucas vezes e sobra menos filamento.", "Na medida padrão o corpo cabe na mesa de 180 mm.", "A rosca muda de impressora para impressora: imprima antes o Teste de encaixe e rosca e acerte a folga.", NO_SUPPORT],
  build(wanted, params): Built {
    const design = snug(wanted, 108);
    const [clearance, rise] = [num(params, "clearance"), num(params, "relief")];
    const inner = num(params, "inner") / 2;
    // Parede da tampa, folga, filete e parede do pescoço: o mesmo do porta-pente.
    const a = inner + 4.8 + clearance;
    const corner = a / HEX;
    const cone = a * 2.1;
    const [floor, band0, band1, neck] = [2.4, a * 0.62, a * 1.02, SCREW.neck];
    const wide = a - 2.4;
    /** Raio de fora da ponta, `z` acima do anel da tampa. */
    const outer = (z: number) => a + 0.3 - ((a - 1.4) * z) / cone;
    const usable = ((a + 0.3 - 6.6) * cone) / (a - 1.4);
    const body = Math.max(band1 + 34, floor + num(params, "length") - neck - usable);
    const hex = hexagon(a);
    const jar = { radius: a, body, neck, clearance, starts: SCREW.starts };
    const slabs: Slab[] = [
      ...[0.9, 0.45, 0.15].map((less, i): Slab => ({ part: "Borracha", color: "c", region: circle((a - 1.4 - less * 1.6) * 2), z0: i * 0.5, z1: (i + 1) * 0.5 })),
      { part: "Borracha", color: "c", region: circle((a - 1.4) * 2), z0: 1.5, z1: floor },
      { part: "Borracha", color: "c", region: subtract(circle((a - 1.4) * 2), circle((wide - 1) * 2)), z0: floor, z1: band0 },
    ];
    const ridges = 5;
    for (let i = 0; i < ridges; i++) slabs.push({ part: "Metal", color: "e", region: subtract(circle((a - (i % 2 ? 1.3 : 0.5)) * 2), circle((wide - 1) * 2)), z0: band0 + ((band1 - band0) * i) / ridges, z1: band0 + ((band1 - band0) * (i + 1)) / ridges });
    // As quinas nascem do anel e morrem na tampa em bisel, como no lápis apontado.
    const [rise45, scallop] = [corner - a + 1.2, 9];
    const step = (z0: number, z1: number, from: number, to: number, hollow: (t: number) => number, count: number) => { for (let i = 0; i < count; i++) { const t = (i + 0.5) / count; slabs.push({ part: "Corpo", color: "a", region: subtract(intersect(hex, circle((from + (to - from) * t) * 2)), circle(hollow(t) * 2)), z0: z0 + ((z1 - z0) * i) / count, z1: z0 + ((z1 - z0) * (i + 1)) / count }); } };
    step(band1, band1 + rise45, a - 0.8, corner + 0.2, () => wide - 1, 10);
    slabs.push({ part: "Corpo", color: "a", region: subtract(hex, circle((wide - 1) * 2)), z0: band1 + rise45, z1: body - scallop });
    step(body - scallop, body, corner - 0.1, a, (t) => wide - 1 - Math.max(0, (t - 0.45) / 0.55) * (wide - 1 - inner), 24);
    slabs.push(neckSlab("Corpo", "a", jar));
    // O nome é uma plaquinha à parte: em relevo na parede, a impressora trocaria de cor em toda camada.
    const [from, to] = [band1 + rise45 + 2, body - scallop - 2];
    const [middle, high] = [(from + to) / 2, a * 0.92];
    const all = designRegion(design);
    const box = boundsOf(all);
    const shrink = box ? Math.min(1, (to - from - 9) / (box.maxX - box.minX), (high - 5) / (box.maxY - box.minY)) : 1;
    const small = { ...design, objects: design.objects.map((object) => ({ ...object, x: object.x * shrink, y: object.y * shrink, size: object.size * shrink })) };
    const drawn = designRegion(small);
    const real = boundsOf(drawn);
    const long = Math.min(to - from, Math.max(44, real ? Math.max(real.maxX, -real.minX) * 2 + 10 : 44));
    const plaque = rr(long, high, 4);
    const kept = intersect(drawn, offset(plaque, -1));
    const rim = subtract(subtract(offset(plaque, -1), offset(plaque, -1.8)), offset(kept, 0.6));
    const print = printOn(offset(plaque, -1), params, kept, rim);
    const [thick, sunk, slack] = [2, 1.2, 0.2];
    const label = clean([
      { part: "Placa", color: "a", region: offset(plaque, -0.2), z0: 0, z1: 0.4 },
      { part: "Placa", color: "a", region: plaque, z0: 0.4, z1: thick },
      { part: "Filete", color: "b", region: rim, z0: thick, z1: thick + rise * 0.6 },
      { part: "Estampa", color: "p", region: print, z0: thick, z1: thick + num(params, "patternHeight") },
      ...paint("Nome", kept, thick, thick + rise, small),
    ] as Slab[]);
    const turns = params.sides === "three" ? [0, 120, 240] : [0];
    const recess = turns.flatMap((turn) => turned([rect(-high / 2 - slack, -a - 3, high / 2 + slack, -a + sunk)], turn));
    const [cut0, cut1] = [middle - long / 2 - slack, middle + long / 2 + slack];
    const carved = slabs.flatMap((slab) => {
      if (slab.part !== "Corpo" || slab.thread || slab.z1 <= cut0 || slab.z0 >= cut1) return [slab];
      const levels = [slab.z0, Math.max(slab.z0, cut0), Math.min(slab.z1, cut1), slab.z1];
      return [{ ...slab, z1: levels[1] }, { ...slab, region: subtract(slab.region, recess), z0: levels[1], z1: levels[2] }, { ...slab, z0: levels[2] }];
    });
    // A ponta: oca, impressa em pé sobre a boca.
    const foot = neck + 0.6;
    const grip = fluted(a + 0.3, 36, 0.5);
    const ringAt = (z: number, r: number) => Array.from({ length: 96 }, (_, i): [number, number, number] => { const angle = (i / 96) * Math.PI * 2; return [Math.cos(angle) * r, Math.sin(angle) * r, z]; });
    const tip = cone * 0.76;
    const hollow = Array.from({ length: 10 }, (_, i) => ((usable - 1) * i) / 9);
    const wood = stitch([...hollow.map((z) => ringAt(foot + z, Math.max(2.4, Math.min(a - 2, outer(z) - 2.6)))).reverse(), ringAt(foot - 0.01, a - 2), ringAt(foot - 0.01, a + 0.3), ringAt(foot, a + 0.3), ringAt(foot + tip, outer(tip))], false);
    const end = foot + cone;
    const lid: Slab[] = [
      ...skirtSlabs("Tampa", "d", jar, 0, grip),
      turnedPart("Tampa", "d", wood),
      turnedPart("Grafite", "b", stitch([ringAt(foot + tip, outer(tip)), ringAt(end - 1.6, outer(cone - 1.6)), ringAt(end - 0.5, outer(cone) * 0.86), ringAt(end, 0.5)], false)),
    ];
    const opened = on(params, "open");
    return {
      objects: [
        { name: "Corpo", slabs: clean(carved), lay, tray: "corpo" },
        { name: "Tampa", tray: "tampa", slabs: [...clean(lid.filter((slab) => !slab.shell)), ...lid.filter((slab) => slab.shell)], lay: { y: opened ? 0 : body, z: opened ? a * 0.9 : 0 }, ...(opened ? { shiftX: a * 2.7 } : {}) },
        ...turns.map((_, i): BuiltObject => ({ name: turns.length > 1 ? `Nome ${i + 1}` : "Nome", slabs: label, hidden: true, tray: "nome" })),
      ],
      ghosts: [...turns.map((turn, i): BuiltObject => ({ name: `Nome na face ${i + 1}`, turn, slabs: label.map((slab) => ({ ...slab, region: transform(slab.region, 1, 90, 0, middle), z0: slab.z0 + a - sunk, z1: slab.z1 + a - sunk })) })), ...(opened ? ([[-8, 4, "#FF6B6B"], [6, 7, "#3E9BE0"], [1, -8, "#2FA36B"], [-3, -1, "#7A4FD0"], [9, -3, "#FF8A3D"]] as const).map(([x, y, hex], i) => pencilUp(`Lápis ${i + 1}`, (x * inner) / 18, (y * inner) / 18, floor, 172 + (i % 3) * 3, hex)) : [])],
      warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(body + neck > 178 ? ["O corpo passa de 180 mm de altura. Na A1 mini, diminua o comprimento."] : [])],
      ground: 0,
      size: { width: corner * 2, height: body + end, depth: a * 2 },
      largest: { width: corner * 2, height: a * 2 },
      view: { key: opened ? "aberto" : "fechado", elevation: opened ? 0.3 : 0.12, azimuth: -0.34 },
      flat: [{ part: "Placa", color: "a", region: plaque, z0: 0, z1: 1 }, { part: "Filete", color: "b", region: rim, z0: 1, z1: 1.6 }, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.4 }, ...paint("Nome", kept, 1, 2, small)],
    };
  },
};

// ---- Porta-lápis com nome ----

const CUPS = { smooth: "Liso", fluted: "Canelado", clouds: "Ondas largas" } as const;
/** Volta do copo: retângulo macio, com ou sem gomos. Os gomos morrem nas quinas, para a curva não embolar. */
function cupOutline(kind: string, W: number, D: number): Poly[] {
  const base = rr(W, D, D * 0.36);
  if (kind === "smooth") return base;
  const r = kind === "fluted" ? 3.2 : 8;
  const line = offset(base, kind === "fluted" ? -1.2 : -4.4)[0].outer;
  const total = line.reduce((sum, [x, y], i) => sum + Math.hypot(line[(i + 1) % line.length][0] - x, line[(i + 1) % line.length][1] - y), 0);
  const count = Math.round(total / (r * 1.62));
  const beads: Poly[] = [];
  let [walked, next] = [0, 0];
  line.forEach(([x, y], i) => {
    const [nx, ny] = line[(i + 1) % line.length];
    const long = Math.hypot(nx - x, ny - y);
    while (next < walked + long && beads.length < count) { const t = (next - walked) / long; beads.push(...circle(r * 2, x + (nx - x) * t, y + (ny - y) * t)); next += total / count; }
    walked += long;
  });
  return soft(unite(offset(base, -2), beads), 0.4, kind === "fluted" ? 0.5 : 1.6);
}
/** As duas figuras soltas acompanham a ponta do nome quando ele muda de tamanho. */
const beside = (object: DesignObject, before: string, after: string): DesignObject => {
  const [old, size] = [fitText(before, 112, 36), fitText(after, 112, 36)];
  const by = Math.min(56, likely(after, size) / 2) - Math.min(56, likely(before, old) / 2);
  return { ...object, x: object.x + Math.sign(object.x) * by, y: object.y + Math.sign(object.y) * (size - old) * 0.36 };
};
const cupText = (text: string, icon: string): DesignObject[] => {
  const size = fitText(text, 112, 36);
  const half = Math.min(56, likely(text, size) / 2);
  return [textAt(LILITA, text.toLocaleUpperCase("pt-BR"), 0, 0, size), ...(icon ? [iconAt(icon, half - 2, size * 0.36 + 9, 15, -12), iconAt(icon, 4 - half, -size * 0.36 - 7, 11, 14)] : [])];
};

export const nameCup: StudioModel = {
  ...BASE,
  patternOn: undefined,
  label: "Porta-lápis com nome grande",
  summary: "O nome em letras grandes na frente do copo. Imprime plano, em cores, e corre no trilho sem cola.",
  elevation: 0.24,
  azimuth: -0.3,
  canvas: 190,
  maxNames: 6,
  presets: { size: 120, keep: () => false, own: named(cupText) },
  defaults: {
    body: "fluted", width: 92, deep: 52, tall: 96, split: true, relief: 2.4, rim: 4, loose: 0.3, ghost: true, ...PATTERN_DEFAULTS,
    colorA: "#3E9BE0", colorB: "#FFFFFF", colorC: "#17375E",
  },
  groups: [
    {
      label: "Porta-lápis",
      open: true,
      fields: [
        choice("body", "Parede", art(CUPS, (kind) => subtract(cupOutline(kind, 60, 34), offset(cupOutline(kind, 60, 34), -2.4)))),
        { kind: "toggle", key: "split", label: "Divisória no meio" },
        { kind: "toggle", key: "ghost", label: "Mostrar os lápis", hint: "Só na tela." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC"], { Céu: ["#3E9BE0", "#FFFFFF", "#17375E"], Sol: ["#FFC93C", "#FFFFFF", "#2B2350"], Chiclete: ["#F9A8C4", "#FFFFFF", "#D93A78"], Menta: ["#9ADBCB", "#FFFFFF", "#1E7D6B"], Uva: ["#C6B1F2", "#FFFFFF", "#5A33AE"], Carbono: ["#2A2D3A", "#2A2D3A", "#FFC93C"], Giz: ["#F4F1EA", "#F4F1EA", "#E5533D"] }),
        color("colorA", "Copo"), color("colorB", "Letras"), color("colorC", "Contorno", "A placa atrás do nome."),
      ],
    },
    { label: "Medidas", open: true, fields: [field("width", "Largura", [70, 150, 1]), field("deep", "Profundidade", [40, 80, 1]), field("tall", "Altura", [70, 130, 1], "Lápis novo fica bem com uns 95 mm."), field("rim", "Contorno do nome", [2.5, 7, 0.5]), field("relief", "Altura das letras", [0.8, 5, 0.2]), field("loose", "Folga do trilho", [0.15, 0.6, 0.05])] },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 120 }, objects: cupText(text, "star"), border: noBorder }),
  rename: (design, name) => { const first = design.objects.find((object) => object.kind === "text"); return { ...design, objects: design.objects.map((object) => (object === first && object.kind === "text" ? { ...object, text: name.toLocaleUpperCase("pt-BR"), size: fitText(name, 112, 36) } : object.kind === "icon" && object.rotation ? beside(object, first?.kind === "text" ? first.text : name, name) : object)) }; },
  printNotes: ["O copo sai de uma cor só, em pé. A placa do nome sai deitada, com as letras para cima.", "A placa desce no trilho da frente do copo e para no fim dele. Dá para trocar de nome sem imprimir o copo de novo.", NO_SUPPORT],
  build(design, params): Built {
    const [W, D, H, rise, loose] = [num(params, "width"), num(params, "deep"), num(params, "tall"), num(params, "relief"), num(params, "loose")];
    const drawn = designRegion(design);
    // As figuras soltas em volta não contam: o que segura no trilho é o bloco do nome.
    const box = boundsOf(designRegion({ ...design, objects: design.objects.filter((object) => object.kind === "text") })) ?? boundsOf(drawn) ?? { minX: -20, maxX: 20, minY: -10, maxY: 10 };
    const T = 3.4;
    const middle = (box.minY + box.maxY) / 2;
    const half = Math.max(12, (box.maxY - box.minY) / 2 + 1);
    const around = fillHoles(unite(offset(drawn, num(params, "rim")), rr(26, half * 2, 5, 0, middle)));
    // Figura longe do nome sairia solta: uma ponte a segura.
    const plate = soft(around.length > 1 ? unite(around, bridges(around, 8)) : around, 1.4, 2.6);
    const low = boundsOf(intersect(plate, [rect(-10, -200, 10, 200)]))!;
    // Rabo de andorinha: estreito rente ao copo, largo por dentro da placa.
    const [slim, fat, deep] = [11, 15, 2];
    const stop = low.maxY - 6;
    const groove = (z: number) => { const w = slim + ((fat - slim) * z) / deep + loose * 2; return [rect(-w / 2, -200, w / 2, stop + loose)]; };
    const steps = 6;
    const plateSlabs: Slab[] = Array.from({ length: steps }, (_, i): Slab => ({ part: "Placa", color: "c", region: subtract(offset(plate, i ? 0 : -0.25), groove(((i + 1) * deep) / steps)), z0: (i * (deep + 0.2)) / steps, z1: ((i + 1) * (deep + 0.2)) / steps }));
    plateSlabs.push({ part: "Placa", color: "c", region: plate, z0: deep + 0.2, z1: T - 0.4 }, { part: "Placa", color: "c", region: offset(plate, -0.4), z0: T - 0.4, z1: T }, ...paint("Nome", drawn, T, T + rise, design));
    // A placa fica no meio da altura do copo, sem encostar na mesa.
    const center = Math.max(H * 0.47, 5 - boundsOf(plate)!.minY);
    const outline = cupOutline(String(params.body), W, D);
    const front = boundsOf(intersect(outline, [rect(-9, -D, 9, 0)]))!.minY;
    const tongue = [normalize([[-slim / 2, front - 0.01], [slim / 2, front - 0.01], [fat / 2, front - deep], [-fat / 2, front - deep]]), rect(-slim / 2, front - 0.2, slim / 2, front + 2.6)];
    const wall = 2;
    const room = subtract(offset(outline, -wall), on(params, "split") ? [rect(-0.8, -D, 0.8, D)] : []);
    const shell = subtract(outline, room);
    const cup: Slab[] = [
      { part: "Copo", color: "a", region: offset(outline, -0.3), z0: 0, z1: 0.4 },
      { part: "Copo", color: "a", region: unite(outline, tongue), z0: 0.4, z1: 2.4 },
      { part: "Copo", color: "a", region: unite(shell, tongue), z0: 2.4, z1: center + stop },
      { part: "Copo", color: "a", region: shell, z0: center + stop, z1: H },
    ];
    const whole = boundsOf(plate)!;
    const pencils = ([[-0.3, 0.1, "#FF6B6B", 176], [-0.16, -0.18, "#FFC93C", 168], [-0.36, -0.2, "#2FA36B", 160], [0.2, 0.16, "#7A4FD0", 172], [0.34, -0.12, "#FF8A3D", 164]] as const);
    return {
      objects: [
        { name: "Nome", slabs: clean(plateSlabs), shiftZ: -front },
        { name: "Copo", slabs: clean(cup), lay: { y: -center, z: 0 } },
      ],
      ghosts: on(params, "ghost") ? pencils.map(([x, y, hex, long], i) => ({ ...pencilUp(`Lápis ${i + 1}`, x * W, y * D, 2.4, long, hex), lay: { y: -center, z: 0 } })) : [],
      warnings: drawn.length ? [] : [EMPTY],
      ground: -center,
      size: { width: Math.max(W, whole.maxX - whole.minX), height: H, depth: D + T + rise },
      largest: { width: Math.max(W, whole.maxX - whole.minX), height: Math.max(D, whole.maxY - whole.minY) },
      flat: [{ part: "Placa", color: "c", region: plate, z0: 0, z1: 1 }, ...paint("Nome", drawn, 1, 2, design)],
    };
  },
};

// ---- Luva de borracha ----

const eraserText = (text: string, icon: string) => pair(text, icon, 0, 33, 12.5, 11);

export const eraserSleeve: StudioModel = {
  ...BASE,
  label: "Luva de borracha com nome",
  summary: "Capinha que veste a borracha, deixa a mão limpa e mostra de quem é.",
  elevation: 0.5,
  azimuth: -0.42,
  canvas: 60,
  maxNames: CLASSROOM,
  presets: { size: 36, keep: () => false, own: named(eraserText) },
  defaults: {
    body: "bar", long: 37, wide: 22, thick: 12, loose: 0.4, relief: 0.8, ghost: true, ...PATTERN_DEFAULTS,
    colorA: "#2FB59B", colorB: "#FFFFFF", colorC: "#FF8A5C", colorP: "#74D2BF",
  },
  groups: [
    { label: "Luva", open: true, fields: [choice("body", "Formato", art(EDGES, (kind) => band(kind, 40, 22, 4).plate)), { kind: "toggle", key: "ghost", label: "Mostrar a borracha", hint: "Só na tela." }] },
    { label: "Cores", open: true, fields: [tones, color("colorA", "Luva"), color("colorB", "Nome", "Letras e figura."), color("colorC", "Filete", "As linhas do nome e a crista do Dino.")] },
    { label: "A sua borracha", open: true, fields: [field("wide", "Largura dela", [14, 34, 0.5], "Meça antes: muda de marca para marca."), field("thick", "Espessura dela", [7, 20, 0.5]), field("long", "Comprimento da luva", [24, 60, 1], "Deixe 1 cm de borracha para fora."), field("loose", "Folga", [0.1, 1, 0.05]), field("relief", "Altura do nome", [0.4, 1.6, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 36 }, objects: eraserText(text, ""), border: noBorder }),
  rename: renameBeside(30, 12.5),
  printNotes: ["Imprime deitada, com o nome para cima. O teto é uma ponte curta, que a impressora faz sozinha.", "Empurre a borracha por trás conforme ela gasta.", CLASS, SMALL, NO_SUPPORT],
  build(wanted, params): Built {
    const [L, w, t, loose, rise] = [num(params, "long"), num(params, "wide"), num(params, "thick"), num(params, "loose"), num(params, "relief")];
    const design = snug(wanted, L - 5);
    const wall = 1.4;
    const [W, T] = [w + loose * 2 + wall * 2, t + loose + wall * 2];
    const { plate, trim } = band(String(params.body), L, W, 3.4);
    const drawn = designRegion(design);
    const edge = [-1, 1].flatMap((side) => rr(L - 5, 1, 0.45, 0, side * (W / 2 - 2.6)));
    const kept = intersect(drawn, offset(rr(L, W, 3.4), -1));
    const lines = subtract(edge, offset(kept, 0.7));
    const print = printOn(plate, params, kept, [...trim, ...lines]);
    const room = [rect(-L, -w / 2 - loose, L, w / 2 + loose)];
    const slabs = clean([
      { part: "Luva", color: "a", region: offset(plate, -0.3), z0: 0, z1: 0.4 },
      { part: "Luva", color: "a", region: plate, z0: 0.4, z1: wall },
      { part: "Luva", color: "a", region: subtract(plate, room), z0: wall, z1: T - wall },
      { part: "Luva", color: "a", region: trim.length ? subtract(plate, trim) : plate, z0: T - wall, z1: T },
      { part: "Espinhos", color: "c", region: trim, z0: T - wall, z1: T },
      { part: "Filete", color: "c", region: lines, z0: T, z1: T + rise * 0.7 },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      ...paint("Nome", kept, T, T + rise, design),
    ] as Slab[]);
    const rubber = (part: string, hex: SlabColor, from: number, to: number): Slab => ({ part, color: hex, region: intersect(rr(L + 26, w, 3, 10, 0), [rect(from, -50, to, 50)]), z0: wall + 0.1, z1: wall + 0.1 + t });
    return {
      objects: [{ name: "Luva", slabs }],
      ghosts: on(params, "ghost") ? [{ name: "Borracha", slabs: [rubber("Borracha", "#F7F7F4", -L / 2 - 2, L / 2 + 15), rubber("Ponta", "#F7F7F4", L / 2 + 15, L)] }] : [],
      warnings: drawn.length ? cutWarning(drawn, kept) : [EMPTY],
      ground: boundsOf(plate)!.minY,
      size: { width: L, height: W, depth: T + rise },
      thumb: slabs.slice(-6),
      flat: [{ part: "Luva", color: "a", region: plate, z0: 0, z1: 1 }, { part: "Espinhos", color: "c", region: trim, z0: 1, z1: 1.2 }, { part: "Filete", color: "c", region: lines, z0: 1, z1: 1.6 }, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.4 }, ...paint("Nome", kept, 1, 2, design)],
    };
  },
};

// ---- Esquadros e transferidor ----

const setText = (text: string, icon: string) => pair(text, icon, 0, 74, 14, 14);

export const geometrySet: StudioModel = {
  ...BASE,
  label: "Esquadros e transferidor com nome",
  summary: "Dois esquadros e um transferidor de 180 graus, com escala embutida e o nome em cada um.",
  elevation: 0.3,
  azimuth: -0.14,
  canvas: 110,
  maxNames: 10,
  presets: { size: 80, keep: () => false, own: named(setText) },
  defaults: {
    size: 100, half: true, square: true, slim: true, depth: 2.2, ...PATTERN_DEFAULTS,
    colorA: "#FF8A3D", colorB: "#2B2350", colorC: "#FFC93C", colorD: "#3E9BE0", colorP: "#FFB27A",
  },
  groups: [
    { label: "Peças", open: true, fields: [{ kind: "toggle", key: "half", label: "Transferidor" }, { kind: "toggle", key: "square", label: "Esquadro de 45 graus" }, { kind: "toggle", key: "slim", label: "Esquadro de 30 e 60 graus" }, field("size", "Tamanho", [70, 130, 5], "O lado do esquadro de 45. O de 60 é um pouco maior.")] },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorP"], { Alegre: ["#FF8A3D", "#2B2350", "#FFC93C", "#3E9BE0", "#FFB27A"], Céu: ["#3E9BE0", "#FFFFFF", "#3E9BE0", "#3E9BE0", "#7FC1F0"], Chiclete: ["#F0558C", "#FFFFFF", "#F985AE", "#F0558C", "#F985AE"], Menta: ["#2FB59B", "#FFFFFF", "#2FB59B", "#2FB59B", "#74D2BF"], Grafite: ["#2A2D3A", "#FFC93C", "#2A2D3A", "#2A2D3A", "#454A5E"] }),
        color("colorA", "Transferidor"), color("colorC", "Esquadro de 45"), color("colorD", "Esquadro de 60"), color("colorB", "Escala e nome"),
      ],
    },
    { label: "Medidas", fields: [field("depth", "Espessura", [1.6, 3.2, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 80 }, objects: setText(text, "star"), border: noBorder }),
  rename: renameBeside(56, 14),
  printNotes: ["Riscos e números ficam embutidos, rentes à face: não prendem no papel nem gastam.", "Plástico encolhe um pouco ao esfriar: confira com uma régua comum antes de vender.", "Ligue a compensação de pé de elefante, para as beiras saírem retas.", NO_SUPPORT],
  build(wanted, params): Built {
    const design = snug(wanted, 78);
    const drawn = designRegion(design);
    const [L, T] = [num(params, "size"), num(params, "depth")];
    const inlay = 0.6;
    const mm = (long: number, inset: number) => Array.from({ length: long + 1 }, (_, i) => { const [big, half] = [i % 10 === 0, i % 5 === 0]; const w = big ? 0.6 : 0.44; return rect(i - w / 2, inset, i + w / 2, inset + (big ? 5.6 : half ? 4.4 : 3)); });
    /** O nome, encolhido para o lugar de cada peça. A cor de cada parte dele vai junto. */
    const nameIn = (w: number, h: number, x: number, y: number) => { const box = boundsOf(drawn); if (!box) return []; const k = Math.min(w / (box.maxX - box.minX), h / (box.maxY - box.minY)); return paint("Nome", drawn, T, T + 0.8, design).map((slab) => ({ ...slab, region: transform(slab.region, k, 0, x - ((box.minX + box.maxX) / 2) * k, y - ((box.minY + box.maxY) / 2) * k) })); };
    const piece = (name: string, tone: SlabColor, plate: Poly[], scale: Poly[], label: Slab[], [x, y]: Point): BuiltObject => {
      const marks = intersect(scale, plate);
      const kept = label.flatMap((slab) => slab.region);
      const print = printOn(plate, params, kept, offset(marks, 0.6));
      const slabs: Slab[] = [{ part: name, color: tone, region: offset(plate, -0.25), z0: 0, z1: 0.4 }, { part: name, color: tone, region: plate, z0: 0.4, z1: T - inlay }, { part: name, color: tone, region: subtract(plate, marks), z0: T - inlay, z1: T }, { part: "Escala", color: "b", region: marks, z0: T - inlay, z1: T }, { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") }, ...label];
      return { name, slabs: clean(slabs.map((slab) => ({ ...slab, region: moved(slab.region, x, y) }))), print: { brim: false } };
    };
    const objects: BuiltObject[] = [];
    const R = Math.round(L * 0.6);
    const strip = 9;
    const gap = 6;
    const [long, high] = [Math.round(L * 1.3), Math.round((L * 1.3) / Math.sqrt(3))];
    const [square, slim] = [on(params, "square"), on(params, "slim")];
    const slimX = square && slim ? (L + gap - long) / 2 : -long / 2;
    // O transferidor aproveita o vão em cima da descida do esquadro de 60.
    const spot: Point = slim ? [slimX + 20 + R, high * (1 - 20 / long) + strip + gap] : square ? [0, L + strip + gap] : [0, 0];
    if (on(params, "half")) {
      const round = Array.from({ length: 181 }, (_, i): Point => [Math.cos((i * Math.PI) / 180) * R, Math.sin((i * Math.PI) / 180) * R]);
      const plate = subtract(soft([normalize([...round, [-R, -strip], [R, -strip]])], 1.2, 0), circle(5, 0, 0));
      const ticks = Array.from({ length: 181 }, (_, i) => { const long = i % 10 === 0 ? 6.4 : i % 5 === 0 ? 5 : 3; if (i % 180 === 0) return []; return turned([rect(R - long, i % 10 ? -0.22 : -0.3, R + 1, i % 10 ? 0.22 : 0.3)], i); }).flat();
      const digits = Array.from({ length: 19 }, (_, i) => { const a = i * 10; const r = R - 9; return a % 180 ? turned(fitted(figure(String(a), 3.4, 0, 0), 8, 3.3), a - 90, Math.cos((a * Math.PI) / 180) * r, Math.sin((a * Math.PI) / 180) * r) : fitted(figure(String(a), 3.4, 0, 0), 8, 3.3, a ? -R + 6.4 : R - 4, 3.4); }).flat();
      const zero = [rect(-R, -0.3, -4, 0.3), rect(4, -0.3, R, 0.3), rect(-0.3, 2.5, 0.3, 6), rect(-0.3, -strip, 0.3, -2.5)];
      const wide = R * 1.1;
      objects.push(piece("Transferidor", "a", plate, [...ticks, ...digits, ...zero], nameIn(wide, R * 0.26, 0, R * 0.33), spot));
    }
    const triangle = (name: string, tone: SlabColor, long: number, high: number, at: Point) => {
      const outer = [normalize([[0, 0], [long, 0], [0, high]])];
      const bottom = 25;
      const hole = soft(intersect(offset(outer, -11, true), [rect(0, bottom, long, high)]), 2.4, 0);
      const plate = subtract(outer, hole);
      const cm = Math.floor((long - 12) / 10);
      const side = Math.floor((high - 12) / 10);
      const upright = turned(mm(side * 10, 0), 90).map((poly) => poly);
      const rows = [...moved(mm(cm * 10, 0.5), 4, 0), ...transform(upright, 1, 0, 0, 0).flatMap((poly) => moved([{ outer: poly.outer.map(([x, y]): Point => [-x, y]), holes: [] }], 0.5, 4))];
      const digits = [...Array.from({ length: cm + 1 }, (_, i) => figure(String(i), 3.3, 4 + i * 10, 8.2)).flat(), ...Array.from({ length: side }, (_, i) => fitted(figure(String(i + 1), 3.3, 0, 0), 5, 3.2, 8, 4 + (i + 1) * 10)).flat()].filter((poly) => { const box = boundsOf([poly])!; return box.minX > 5 || box.minY > 6; });
      const room = long * (1 - bottom / high) - 9;
      return piece(name, tone, plate, [...rows.map((poly) => normalize(poly.outer)), ...digits], nameIn(room * 0.72, 11, 11 + room * 0.42, 17.4), at);
    };
    if (square) objects.push(triangle("Esquadro 45", "c", L, L, [slim ? slimX - gap - L : -L / 2, 0]));
    if (slim) objects.push(triangle("Esquadro 60", "d", long, high, [slimX, 0]));
    const boxes = objects.map((object) => boundsOf(object.slabs.flatMap((slab) => slab.region))!);
    return {
      objects,
      warnings: [...(objects.length ? [] : ["Ligue ao menos uma peça."]), ...(drawn.length ? [] : [EMPTY])],
      ground: Math.min(0, ...boxes.map((box) => box.minY)),
      size: { width: Math.max(0, ...boxes.map((box) => box.maxX)) - Math.min(0, ...boxes.map((box) => box.minX)), height: Math.max(0, ...boxes.map((box) => box.maxY)) - Math.min(0, ...boxes.map((box) => box.minY)), depth: T + 0.8 },
      largest: { width: Math.max(1, ...boxes.map((box) => box.maxX - box.minX)), height: Math.max(1, ...boxes.map((box) => box.maxY - box.minY)) },
      flat: [{ part: "Placa", color: "a", region: rr(92, 26, 6), z0: 0, z1: 1 }, ...paint("Nome", drawn, 1, 2, design)],
      thumb: objects.flatMap((object) => object.slabs),
    };
  },
};

// ---- Gabarito de formas ----

export const STENCILS: Record<string, [label: string, items: string[]]> = {
  shapes: ["Formas", ["#circle", "#square", "#triangle", "#hexagon", "#star", "#heart", "#oval", "#diamond"]],
  space: ["Espaço", ["rocket", "planet", "moon", "#star", "sparkle", "sun", "cloud", "bolt"]],
  garden: ["Jardim", ["flower", "butterfly", "leaf", "tulip", "sun", "cloud", "pine", "#heart"]],
  play: ["Brincar", ["ball", "car", "gamepad", "crown", "note", "balloon", "paw", "#star"]],
  party: ["Festa", ["balloon", "gift", "crown", "candy", "bell", "#heart", "sparkle", "bow"]],
};
/** Forma vazada: sem miolo solto e sem ponta fina demais para o lápis correr. */
export const stencilHole = (key: string, side: number, x: number, y: number): Poly[] => {
  const raw = key === "#diamond" ? turned([rect(-0.5, -0.5, 0.5, 0.5)], 45) : key === "#oval" ? circle(1).map((poly) => ({ outer: poly.outer.map(([px, py]): Point => [px, py * 0.66]), holes: [] })) : key.startsWith("#") ? shape(key.slice(1) as "circle") : fillHoles(iconOutline(key));
  return soft(fitted(raw, side, side, x, y), 0.5, 0.8);
};
const stencilText = (text: string, icon: string) => pair(text, icon, 38, 122, 15, 15);

export const shapeStencil: StudioModel = {
  ...BASE,
  label: "Gabarito de desenho com nome",
  summary: "Oito figuras vazadas para contornar com o lápis e uma beira reta com centímetros.",
  elevation: 0.24,
  azimuth: -0.2,
  canvas: 190,
  maxNames: 20,
  presets: { size: 130, keep: () => false, own: named(stencilText) },
  defaults: {
    set: "shapes", body: "clouds", width: 160, ruler: true, depth: 2, ...PATTERN_DEFAULTS,
    colorA: "#7A4FD0", colorB: "#FFFFFF", colorC: "#FFC94D", colorP: "#9D7AE2",
  },
  groups: [
    { label: "Gabarito", open: true, fields: [choice("set", "Figuras", Object.fromEntries(Object.entries(STENCILS).map(([key, [label, items]]) => [key, [label, () => items.slice(0, 4).flatMap((item, i) => stencilHole(item, 17, (i % 2) * 21, -Math.floor(i / 2) * 21))]])) as Record<string, [string, () => Poly[]]>), choice("body", "Beira de cima", art(EDGES, (kind) => band(kind, 50, 30, 3).plate)), { kind: "toggle", key: "ruler", label: "Régua embaixo" }] },
    { label: "Cores", open: true, fields: [tones, color("colorA", "Placa"), color("colorB", "Nome e escala"), color("colorC", "Contornos", "O filete em volta de cada figura e a crista do Dino.")] },
    { label: "Medidas", fields: [field("width", "Largura", [120, 176, 2]), field("depth", "Espessura", [1.4, 3, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 130 }, objects: stencilText(text, "star"), border: noBorder }),
  rename: renameBeside(98, 15),
  printNotes: ["Figura sem miolo solto: tudo o que é vazado abre inteiro.", "Escolha uma lapiseira ou caneta de ponta até 1,2 mm para o traço sair rente.", NO_SUPPORT],
  build(wanted, params): Built {
    const [W, T] = [num(params, "width"), num(params, "depth")];
    const k = W / 160;
    const scaled = { ...wanted, objects: wanted.objects.map((object) => ({ ...object, x: object.x * k, size: object.size * k })) };
    const design = snug(scaled, W - 16);
    const drawn = designRegion(design);
    const [cell, foot] = [(W - 8) / 4, on(params, "ruler") ? 9.4 : 2];
    const H = cell * 2 + foot + 22;
    const { plate, trim } = band(String(params.body), W, H, 5);
    // O nome fica 11 mm abaixo da beira de cima; o desenho de fábrica está em y = 38.
    const by = H / 2 - 11.4 - 38;
    const lifted = moved(drawn, 0, by);
    const items = STENCILS[String(params.set)]?.[1] ?? STENCILS.shapes[1];
    const holes = items.flatMap((item, i) => stencilHole(item, cell - 8.4, -W / 2 + 4 + cell * ((i % 4) + 0.5), H / 2 - 22 - cell * (Math.floor(i / 4) + 0.5) + 1));
    const solid = subtract(plate, holes);
    const rings = subtract(offset(holes, 2.1), offset(holes, 0.9));
    const cm = Math.floor((W - 12) / 10);
    const left = -(cm * 10) / 2;
    const scale = on(params, "ruler") ? [...Array.from({ length: cm * 10 + 1 }, (_, i) => { const [big, half] = [i % 10 === 0, i % 5 === 0]; const w = big ? 0.6 : 0.44; return rect(left + i - w / 2, -H / 2 + 0.4, left + i + w / 2, -H / 2 + (big ? 4.4 : half ? 3.4 : 2.4)); }), ...Array.from({ length: cm + 1 }, (_, i) => fitted(figure(String(i), 3, 0, 0), 6, 3, left + i * 10, -H / 2 + 6.6)).flat()] : [];
    const kept = subtract(intersect(lifted, offset(solid, -0.8)), offset(rings, 0.5));
    const print = printOn(solid, params, kept, [...rings, ...trim, ...scale]);
    const placed = { ...design, objects: design.objects.map((object) => ({ ...object, y: object.y + by })) };
    const slabs = clean([
      { part: "Placa", color: "a", region: offset(solid, -0.25), z0: 0, z1: 0.4 },
      { part: "Placa", color: "a", region: solid, z0: 0.4, z1: T - 0.6 },
      { part: "Placa", color: "a", region: subtract(solid, [...trim, ...scale]), z0: T - 0.6, z1: T },
      { part: "Espinhos", color: "c", region: trim, z0: T - 0.6, z1: T },
      { part: "Escala", color: "b", region: intersect(scale, solid), z0: T - 0.6, z1: T },
      { part: "Contornos", color: "c", region: intersect(rings, offset(solid, -0.4)), z0: T, z1: T + 0.4 },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      ...paint("Nome", kept, T, T + 0.8, placed),
    ] as Slab[]);
    return { objects: [{ name: "Gabarito", slabs, print: { brim: false } }], warnings: drawn.length ? cutWarning(lifted, kept) : [EMPTY], ground: -H / 2, flat: slabs.map((slab) => ({ ...slab, region: transform(slab.region, 1 / k, 0, 0, -by) })), thumb: slabs };
  },
};

// ---- Puxador de zíper ----

const PULLERS = { contour: "Contorno do nome", pill: "Cápsula", pencil: "Lápis", clouds: "Nuvens", dino: "Dino" } as const;
const zipText = (text: string, icon: string) => pair(text, icon, 0, 48, 12, 12.4);
/** Corpo do puxador, com o olhal à esquerda. */
function pullerShape(kind: string, drawn: Poly[], box: { minX: number; maxX: number; minY: number; maxY: number }) {
  const [w, mid] = [box.maxX - box.minX + 8, (box.minX + box.maxX) / 2];
  const h = Math.max(15, box.maxY - box.minY + 7.4);
  if (kind === "contour") return { plate: soft(fillHoles(unite(offset(drawn, 2.2), rr(w - 6, 7, 3, mid, 0))), 1.2, 2.2), trim: [] as Poly[], tip: [] as Poly[] };
  if (kind === "pencil") {
    const end = mid + w / 2;
    const plate = soft([normalize([[mid - w / 2, -h / 2], [end, -h / 2], [end + h * 0.86, 0], [end, h / 2], [mid - w / 2, h / 2]])], 1.8, 0);
    return { plate, trim: intersect(plate, [rect(end + h * 0.5, -h, end + h * 2, h)]), tip: intersect(plate, [rect(end + 0.4, -h, end + h * 0.5, h)]) };
  }
  if (kind === "pill") return { plate: rr(w + 4, h, h / 2 - 0.1, mid, 0), trim: [], tip: [] };
  const one = band(kind, w, h, 3.4);
  return { plate: moved(one.plate, mid, 0), trim: moved(one.trim, mid, 0), tip: [] };
}

export const zipperPull: StudioModel = {
  ...BASE,
  label: "Puxador de zíper com nome",
  summary: "Grande o bastante para a mão pequena, com olhal para argola ou cordão. Também identifica a mochila.",
  elevation: 0.24,
  azimuth: -0.24,
  canvas: 80,
  maxNames: CLASSROOM,
  presets: { size: 50, keep: () => false, own: named(zipText) },
  defaults: {
    body: "pencil", hole: 4.6, depth: 3, relief: 1, trim: true, ...PATTERN_DEFAULTS,
    colorA: "#FFC93C", colorB: "#2B2350", colorC: "#FF6B6B", colorD: "#F0D2A6", colorP: "#FFE08A",
  },
  groups: [
    { label: "Puxador", open: true, fields: [choice("body", "Formato", art(PULLERS, (kind) => { const text = kind === "contour" ? objectOutline(textAt(NUMBER_FONT, "Ana", 0, 0, 12)) : []; return pullerShape(kind, text, { minX: -17, maxX: 17, minY: -5, maxY: 5 }).plate; })), { kind: "toggle", key: "trim", label: "Filete em volta" }, field("hole", "Furo do olhal", [3, 8, 0.2], "4,6 mm passa a argola de chaveiro e o cordão de tênis.")] },
    { label: "Cores", open: true, fields: [tones, color("colorA", "Corpo"), color("colorB", "Nome", "Letras e figura."), color("colorC", "Detalhe", "O filete, a ponta do lápis ou a crista do Dino."), color("colorD", "Madeira", "", (params) => params.body === "pencil")] },
    { label: "Medidas", fields: [field("depth", "Espessura", [2.4, 5, 0.2]), field("relief", "Altura do nome", [0.4, 2, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 50 }, objects: zipText(text, ""), border: noBorder }),
  rename: renameBeside(42, 12),
  printNotes: ["PETG aguenta melhor o puxão do que PLA.", "A argola não vem no arquivo: use uma de chaveiro ou 10 cm de cordão.", CLASS, SMALL, NO_SUPPORT],
  build(wanted, params): Built {
    const design = snug(wanted, 58);
    const drawn = designRegion(design);
    const [T, rise, d] = [num(params, "depth"), num(params, "relief"), num(params, "hole")];
    const box = boundsOf(drawn) ?? { minX: -16, maxX: 16, minY: -5, maxY: 5 };
    const { plate, trim, tip } = pullerShape(String(params.body), drawn, box);
    const side = boundsOf(intersect(plate, [rect(-200, -2, 200, 2)]))!.minX;
    const eye = side - d / 2 - 0.4;
    const body = subtract(soft(unite(plate, unite(circle(d + 6.4, eye, 0), [rect(eye, -d / 2 - 1.6, side + 3, d / 2 + 1.6)])), 0.4, 2), circle(d, eye, 0));
    const kept = intersect(drawn, offset(body, -0.6));
    const cover = [...trim, ...tip];
    // O filete contorna só a parte da cor do corpo: na ponta do lápis e na crista ele não entra.
    const field0 = soft(subtract(plate, trim.length && !tip.length ? offset(trim, 0.6) : cover), 0.6);
    const line = on(params, "trim") && params.body !== "contour" ? subtract(subtract(offset(field0, -1), offset(field0, -1.9)), offset(kept, 0.6)) : [];
    const print = printOn(subtract(plate, offset(line, 0.6)), params, kept, cover);
    const slabs = clean([
      { part: "Corpo", color: "a", region: offset(body, -0.3), z0: 0, z1: 0.4 },
      { part: "Corpo", color: "a", region: body, z0: 0.4, z1: T - 0.8 },
      { part: "Corpo", color: "a", region: subtract(body, cover), z0: T - 0.8, z1: T },
      { part: "Detalhe", color: "c", region: trim, z0: T - 0.8, z1: T },
      { part: "Madeira", color: "d", region: tip, z0: T - 0.8, z1: T },
      { part: "Filete", color: "c", region: line, z0: T, z1: T + rise * 0.6 },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      ...paint("Nome", kept, T, T + rise, design),
    ] as Slab[]);
    return { objects: [{ name: "Puxador", slabs }], warnings: drawn.length ? cutWarning(drawn, kept) : [EMPTY], ground: boundsOf(body)!.minY, flat: slabs };
  },
};

// ---- Tag de lancheira ----

const LUNCH = { box: "Lancheira", apple: "Maçã", bread: "Pão de forma" } as const;
/** Contorno, passador da alça e o que leva a cor de detalhe. */
function lunchShape(kind: string): { plate: Poly[]; slot: Poly[]; trim: Poly[] } {
  if (kind === "apple") {
    const plate = soft(union([...circle(58, -13, -3), ...circle(58, 13, -3), ...rr(44, 40, 18, 0, -16)]), 4, 5);
    const leaf = soft([...intersect(circle(26, 9, 32), circle(26, 19, 41))], 0.8, 0);
    const stem = rr(5, 16, 2.2, 0, 29);
    const slot = rr(22, 4.4, 2.1, 0, 17.4);
    return { plate: soft(unite(plate, [...leaf, ...stem]), 0.8, 1), slot, trim: [...leaf, ...stem] };
  }
  if (kind === "bread") {
    const plate = soft(union([...rr(74, 50, 8, 0, -6), ...rr(84, 26, 12.8, 0, 17)]), 3, 5);
    return { plate, slot: rr(24, 4.4, 2.1, 0, 23), trim: subtract(plate, offset(plate, -3)) };
  }
  const body = rr(84, 50, 9, 0, -6);
  const grip = subtract(rr(42, 24, 9, 0, 21), rr(29, 11, 5, 0, 22.6));
  return { plate: soft(unite(body, grip), 1.6, 2.4), slot: [], trim: subtract(offset(body, -1.6), offset(body, -2.8)) };
}
const lunchText = (text: string, alert: string): DesignObject[] => [
  textAt(FREDOKA, text, 0, alert ? 4.4 : -6, fitText(text, 62, alert ? 15 : 22)),
  ...(alert ? [textAt(LILITA, alert.toLocaleUpperCase("pt-BR"), 0, -17.6, fitText(alert, 60, 9))] : []),
];
const alerted = (label: string, alert: string): DesignPreset => ({ key: label, label, objects: ({ text }) => lunchText(text, alert) });

export const lunchTag: StudioModel = {
  ...BASE,
  label: "Tag de lancheira com alerta",
  summary: "Nome na frente e uma tarja com o que a criança não pode comer, para quem serve o lanche ver.",
  elevation: 0.14,
  azimuth: -0.24,
  canvas: 110,
  maxNames: CLASSROOM,
  place: { key: "body", at: { apple: [0.76, 0, -1.6], bread: [0.92, 0, 0.4] } },
  presets: { size: 70, keep: () => false, own: [alerted("Leite", "Sem leite"), alerted("Amendoim", "Sem amendoim"), alerted("Ovo", "Sem ovo"), alerted("Glúten", "Sem glúten"), alerted("Castanhas", "Sem castanhas"), alerted("Frutos do mar", "Sem frutos do mar"), alerted("Diabetes", "Tenho diabetes"), alerted("Turma", "2º ano B"), alerted("Só o nome", "")] },
  defaults: {
    body: "box", depth: 3, relief: 0.8, stripe: true, trim: true, ...PATTERN_DEFAULTS,
    colorA: "#3E9BE0", colorB: "#FFFFFF", colorC: "#E23B3B", colorD: "#17375E", colorP: "#7FC1F0",
  },
  groups: [
    { label: "Tag", open: true, fields: [choice("body", "Formato", art(LUNCH, (kind) => { const one = lunchShape(kind); return subtract(one.plate, one.slot); })), { kind: "toggle", key: "stripe", label: "Tarja atrás do alerta" }, { kind: "toggle", key: "trim", label: "Filete e detalhes" }] },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorP"], { Céu: ["#3E9BE0", "#FFFFFF", "#E23B3B", "#17375E", "#7FC1F0"], Maçã: ["#E5483D", "#FFFFFF", "#2B2350", "#2E7D4F", "#F2776E"], Sol: ["#FFC93C", "#2B2350", "#FF6B6B", "#FFFFFF", "#FFE08A"], Menta: ["#2FB59B", "#FFFFFF", "#E5533D", "#17544A", "#74D2BF"], Chiclete: ["#F985AE", "#FFFFFF", "#B3245C", "#FFFFFF", "#FBA9C5"] }),
        color("colorA", "Fundo"), color("colorB", "Letras"), color("colorC", "Tarja"), color("colorD", "Filete e detalhes"),
      ],
    },
    { label: "Medidas", fields: [field("depth", "Espessura", [2.4, 4, 0.2]), field("relief", "Altura das letras", [0.4, 1.6, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "rectangle", size: 70 }, objects: lunchText(text, "Sem leite"), border: noBorder }),
  rename: (design, name) => { const first = design.objects.find((object) => object.kind === "text"); return { ...design, objects: design.objects.map((object) => (object === first && object.kind === "text" ? { ...object, text: name, size: object.size * (fitText(name, 62, 15) / fitText(object.text || name, 62, 15)) } : object)) }; },
  printNotes: ["A tag é um lembrete. A alergia precisa ser avisada à escola por escrito.", "Prenda com uma cinta de velcro ou uma argola na alça da lancheira.", "PETG aguenta melhor lavar e cair no chão.", NO_SUPPORT],
  build(design, params): Built {
    const drawn = designRegion(design);
    const { plate, slot, trim: detail } = lunchShape(String(params.body));
    const [T, rise] = [num(params, "depth"), num(params, "relief")];
    const solid = subtract(plate, slot);
    const inside = offset(solid, -1);
    // A tarja acompanha a segunda linha, onde ela estiver.
    const line = design.objects.filter((object) => object.kind === "text")[1];
    const words = line && boundsOf(objectOutline(line));
    const stripe = on(params, "stripe") && words ? intersect(rr(words.maxX - words.minX + 9, words.maxY - words.minY + 5.4, 3, (words.minX + words.maxX) / 2, (words.minY + words.maxY) / 2), offset(solid, -1.8)) : [];
    const kept = intersect(drawn, inside);
    const deco = on(params, "trim") ? subtract(intersect(detail, offset(solid, params.body === "box" ? -1 : 0)), offset([...kept, ...stripe], 0.8)) : [];
    const flush = params.body !== "box";
    const print = printOn(solid, params, kept, [...stripe, ...deco]);
    const over = intersect(kept, stripe);
    const base = subtract(kept, stripe);
    const slabs = clean([
      { part: "Tag", color: "a", region: offset(solid, -0.3), z0: 0, z1: 0.4 },
      { part: "Tag", color: "a", region: solid, z0: 0.4, z1: T - 0.6 },
      { part: "Tag", color: "a", region: flush ? subtract(solid, deco) : solid, z0: T - 0.6, z1: T },
      { part: "Detalhe", color: "d", region: deco, z0: flush ? T - 0.6 : T, z1: flush ? T : T + rise * 0.7 },
      { part: "Tarja", color: "c", region: stripe, z0: T, z1: T + rise * 0.6 },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      ...paint("Nome", base, T, T + rise, design),
      ...paint("Alerta", over, T + rise * 0.6, T + rise * 0.6 + Math.max(0.4, rise * 0.7), design),
    ] as Slab[]);
    return { objects: [{ name: "Tag", slabs }], warnings: drawn.length ? cutWarning(drawn, kept) : [EMPTY], ground: boundsOf(plate)!.minY, flat: slabs };
  },
};

// ---- Gancho de mesa ----

const COINS = { circle: "Redondo", scallop: "Ondulado", heart: "Coração", hexagon: "Sextavado", cloud: "Nuvem" } as const;
const hookText = (text: string, icon: string): DesignObject[] => [textAt(FREDOKA, text, 0, icon ? -7.4 : 0, fitText(text, 42, 12)), ...(icon ? [iconIn(icon, 0, 9.4, 17)] : [])];

export const bagHook: StudioModel = {
  ...BASE,
  label: "Gancho de mesa para mochila",
  summary: "Apoia na carteira e segura a mochila fora do chão. O nome fica em cima, na tampa redonda.",
  elevation: 0.62,
  azimuth: -0.5,
  canvas: 70,
  maxNames: 10,
  place: { key: "coin", at: { heart: [0.6, 0, -0.6], hexagon: [0.88, 0, 0], cloud: [0.68, 1, -1], scallop: [0.94, 0, 0] } },
  presets: { size: 46, keep: () => false, own: named(hookText) },
  defaults: {
    coin: "circle", size: 56, desk: 25, thick: 16, bar: 11, relief: 1, ghost: true, ...PATTERN_DEFAULTS,
    colorA: "#7A4FD0", colorB: "#FFFFFF", colorC: "#FFC94D", colorP: "#9D7AE2",
  },
  groups: [
    { label: "Gancho", open: true, fields: [choice("coin", "Tampa", art(COINS, (kind) => shape(kind as "circle"))), field("desk", "Espessura da mesa", [12, 45, 1], "Carteira escolar costuma ter de 18 a 25 mm. Pode ficar com folga."), { kind: "toggle", key: "ghost", label: "Mostrar na mesa", hint: "Só na tela." }] },
    { label: "Cores", open: true, fields: [tones, color("colorA", "Tampa"), color("colorB", "Nome", "Letras e figura."), color("colorC", "Gancho")] },
    { label: "Medidas", fields: [field("size", "Diâmetro da tampa", [46, 75, 1]), field("thick", "Largura do gancho", [12, 24, 1]), field("bar", "Grossura do gancho", [8, 15, 0.5], "Mais grosso aguenta mais."), field("relief", "Altura do nome", [0.4, 2, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 46 }, objects: hookText(text, "rocket"), border: noBorder }),
  rename: (design, name) => { const first = design.objects.find((object) => object.kind === "text"); return { ...design, objects: design.objects.map((object) => (object === first && object.kind === "text" ? { ...object, text: name, size: object.size * (fitText(name, 42, 12) / fitText(object.text || name, 42, 12)) } : object)) }; },
  printNotes: ["O gancho imprime deitado: assim as camadas correm no sentido da força.", "Use PETG, 4 paredes e 40% de preenchimento. A carga não foi testada: comece com pouco peso.", "A tampa encaixa no braço de cima. Uma gota de cola firma.", "Cole uma tira de EVA embaixo da tampa para não escorregar.", NO_SUPPORT],
  build(design, params): Built {
    const [size, desk, W, bar, rise] = [num(params, "size"), num(params, "desk"), num(params, "thick"), num(params, "bar"), num(params, "relief")];
    // Perfil de lado: x entra na mesa, y sobe. O gancho volta para baixo da tampa, onde o peso não a tomba.
    const coin = transform(shape(String(params.coin) as "circle"), size, 0, 0, 0);
    // O braço acaba 5 mm antes da beira da tampa, medida na largura toda dele.
    const edge = Math.min(...[-1, 1].map((side) => boundsOf(intersect(coin, [rect(0, side * (W / 2) - 0.5, size, side * (W / 2) + 0.5)]))?.maxX ?? size * 0.3));
    const [arm, gap] = [edge - bar / 2 - 5, desk + 3];
    const back = -size * 0.42;
    const low = -gap - bar;
    const line: Point[] = [[arm, bar / 2], [back - bar * 0.4, bar / 2]];
    const out = back - bar * 0.5;
    const bend = (cx: number, cy: number, r: number, from: number, to: number, count = 16): Point[] => Array.from({ length: count + 1 }, (_, i) => { const a = ((from + ((to - from) * i) / count) * Math.PI) / 180; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
    const R = bar * 0.8;
    const cup = 17;
    const path: Point[] = [line[0], ...bend(out + R, bar / 2 - R, R, 90, 180), ...bend(out + R, low + bar / 2 + R, R, 180, 270), ...bend(2, low + bar / 2 - 9, 9, 90, 0, 10), ...bend(11 - cup, low + bar / 2 - 26, cup, 0, -165, 28)];
    const thick = soft(path.slice(1).flatMap(([x, y], i) => { const [px, py] = path[i]; const long = Math.hypot(x - px, y - py) || 1; const [nx, ny] = [((py - y) / long) * (bar / 2), ((x - px) / long) * (bar / 2)]; return [normalize([[px + nx, py + ny], [x + nx, y + ny], [x - nx, y - ny], [px - nx, py - ny]]), ...circle(bar, x, y)]; }), 0.4, 1);
    const profile = union([...thick, ...circle(bar + 2.4, ...path[path.length - 1])]);
    const straight = subtract(profile, [rect(-200, bar - 0.01, 200, 200)]);
    const hook = sheet("Gancho", "c", straight, 0, W, { edge: 0.6 });
    // Tampa: a face para cima, com o rasgo do braço por baixo.
    const T = 6;
    const slot = 3.4;
    const groove = [rect(back - bar, -W / 2 - 0.2, arm + bar / 2 + 0.3, W / 2 + 0.2)];
    const drawn = designRegion(design);
    const kept = intersect(drawn, offset(coin, -3.4));
    const rim = subtract(offset(coin, -1.4), offset(coin, -2.6));
    const print = printOn(offset(coin, -2.6), params, kept);
    const cap = clean([
      { part: "Tampa", color: "a", region: subtract(offset(coin, -0.3), groove), z0: 0, z1: 0.4 },
      { part: "Tampa", color: "a", region: subtract(coin, groove), z0: 0.4, z1: slot },
      { part: "Tampa", color: "a", region: coin, z0: slot, z1: T - 0.6 },
      { part: "Tampa", color: "a", region: offset(coin, -0.5), z0: T - 0.6, z1: T },
      { part: "Filete", color: "c", region: subtract(rim, offset(kept, 0.6)), z0: T, z1: T + rise * 0.7 },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      ...paint("Nome", kept, T, T + rise, design),
    ] as Slab[]);
    const [box, side] = [boundsOf(straight)!, boundsOf(coin)!];
    const ghost = on(params, "ghost");
    const table = intersect(rr(150, 110, 10, 75 + out + bar * 0.9, 12), [rect(-200, -200, 78, 200)]);
    return {
      objects: [
        { name: "Tampa", slabs: cap, lay: { y: bar - slot, z: 0 } },
        { name: "Gancho", slabs: clean(hook), shiftZ: -W / 2 },
      ],
      ghosts: ghost ? [{ name: "Mesa", lay: { y: -desk, z: 0 }, slabs: [{ part: "Mesa", color: "#E9DDC8", region: table, z0: 0, z1: desk - 0.2 }, { part: "Tampo", color: "#F6EFE2", region: offset(table, -0.4), z0: desk - 0.2, z1: desk }] }] : [],
      warnings: drawn.length ? cutWarning(drawn, kept) : [EMPTY],
      ground: box.minY,
      size: { width: Math.max(box.maxX, side.maxX) - Math.min(box.minX, side.minX), height: bar - slot + T + rise - box.minY, depth: Math.max(W, side.maxY - side.minY) },
      largest: { width: Math.max(box.maxX - box.minX, side.maxX - side.minX), height: Math.max(box.maxY - box.minY, side.maxY - side.minY) },
      flat: [{ part: "Tampa", color: "a", region: coin, z0: 0, z1: 1 }, { part: "Filete", color: "c", region: rim, z0: 1, z1: 1.4 }, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.4 }, ...paint("Nome", kept, 1, 2, design)],
      thumb: cap,
    };
  },
};

// ---- Etiqueta de caderno ----

const LABELS = { classic: "Etiqueta antiga", clouds: "Nuvens", dino: "Dino", book: "Fita", bar: "Reta" } as const;
function labelShape(kind: string, W: number, H: number): { plate: Poly[]; trim: Poly[] } {
  if (kind === "classic") return { plate: soft(subtract([rect(-W / 2, -H / 2, W / 2, H / 2)], [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => circle(13, (x * W) / 2, (y * H) / 2)))), 1, 0.01), trim: [] };
  if (kind === "book") {
    const tail = [-1, 1].flatMap((side) => soft([normalize([[side * (W / 2 - 12), -H * 0.3], [side * (W / 2 + 7), -H * 0.3], [side * (W / 2 + 2), 0], [side * (W / 2 + 7), H * 0.3], [side * (W / 2 - 12), H * 0.3]])], 0.8, 0));
    const body = rr(W - 8, H, 3);
    return { plate: soft(unite(body, tail), 0.6, 0.6), trim: subtract(tail, offset(body, 0.01)) };
  }
  return band(kind, W, H, 4);
}
const labelText = (text: string, subject: string, group: string): DesignObject[] => [
  textAt(FREDOKA, text, 0, 2.6, fitText(text, 70, 15.4)),
  textAt(LILITA, subject.toLocaleUpperCase("pt-BR"), 0, 16.6, fitText(subject, 60, 5.8)),
  textAt(FREDOKA, group, 0, -13.4, fitText(group, 60, 6.4)),
];
const labeled = (subject: string): DesignPreset => ({ key: subject, label: subject, objects: ({ text }) => labelText(text, subject, "2º ano B") });

export const notebookLabel: StudioModel = {
  ...BASE,
  label: "Etiqueta de caderno em relevo",
  summary: "Matéria, nome e turma numa plaquinha fina, para colar na capa com fita dupla face.",
  elevation: 0.14,
  azimuth: -0.22,
  canvas: 110,
  maxNames: CLASSROOM,
  place: { key: "body", at: { dino: [0.94, 0, -0.6], clouds: [0.94, 0, -0.6], book: [0.9, 0, 0] } },
  presets: { size: 76, keep: () => false, own: ["Português", "Matemática", "Ciências", "História", "Geografia", "Inglês", "Arte", "Lição de casa", "Agenda"].map(labeled) },
  defaults: {
    body: "classic", width: 88, height: 48, depth: 1.4, relief: 0.6, frame: true, line: true, ...PATTERN_DEFAULTS, patternHeight: 0.2,
    colorA: "#FFF8E7", colorB: "#2B2350", colorC: "#E5533D", colorP: "#F3E3C0",
  },
  groups: [
    { label: "Etiqueta", open: true, fields: [choice("body", "Formato", art(LABELS, (kind) => labelShape(kind, 60, 32).plate)), { kind: "toggle", key: "frame", label: "Moldura" }, { kind: "toggle", key: "line", label: "Linhas entre os textos" }] },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorP"], { Papel: ["#FFF8E7", "#2B2350", "#E5533D", "#F3E3C0"], ...TONES }), color("colorA", "Fundo"), color("colorB", "Letras"), color("colorC", "Moldura e linhas", "Também a crista do Dino e as pontas da fita.")] },
    { label: "Medidas", fields: [field("width", "Largura", [60, 130, 1]), field("height", "Altura", [36, 80, 1]), field("depth", "Espessura", [0.8, 2.4, 0.2]), field("relief", "Altura das letras", [0.4, 1.2, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "rectangle", size: 76 }, objects: labelText(text, "Matemática", "2º ano B"), border: noBorder }),
  rename: (design, name) => { const first = design.objects.find((object) => object.kind === "text"); return { ...design, objects: design.objects.map((object) => (object === first && object.kind === "text" ? { ...object, text: name, size: object.size * (fitText(name, 70, 15.4) / fitText(object.text || name, 70, 15.4)) } : object)) }; },
  printNotes: ["Cole com fita dupla face fina. Em capa de tecido, use cola de contato.", "Com 1,4 mm não atrapalha empilhar os cadernos.", CLASS, NO_SUPPORT],
  build(wanted, params): Built {
    const [W, H, T, rise] = [num(params, "width"), num(params, "height"), num(params, "depth"), num(params, "relief")];
    const k = Math.min(W / 88, H / 48);
    const design = { ...wanted, objects: wanted.objects.map((object) => ({ ...object, x: object.x * k, y: object.y * k, size: object.size * k })) };
    const { plate, trim } = labelShape(String(params.body), W, H);
    const drawn = designRegion(design);
    const face = subtract(plate, trim);
    const kept = intersect(drawn, offset(face, -1));
    const edge = on(params, "frame") ? [...subtract(offset(face, -1.6), offset(face, -2.6)), ...subtract(offset(face, -3.4), offset(face, -3.9))] : [];
    const rows = design.objects.filter((object) => object.kind === "text").map((object) => boundsOf(objectOutline(object))).filter((box) => box !== null).sort((one, other) => other.maxY - one.maxY);
    const rules = on(params, "line") ? rows.slice(1).map((box, i) => (rows[i].minY + box.maxY) / 2).flatMap((y) => rr(W * 0.62, 0.8, 0.35, 0, y)) : [];
    const deco = subtract([...edge, ...rules], offset(kept, 0.7));
    const print = printOn(edge.length ? offset(face, -3.6) : face, params, kept, deco);
    const slabs = clean([
      { part: "Etiqueta", color: "a", region: offset(face, -0.2), z0: 0, z1: 0.4 },
      { part: "Etiqueta", color: "a", region: face, z0: 0.4, z1: T },
      { part: "Detalhe", color: "c", region: trim, z0: 0, z1: T },
      { part: "Moldura", color: "c", region: deco, z0: T, z1: T + rise * 0.7 },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      ...paint("Nome", kept, T, T + rise, design),
    ] as Slab[]);
    return { objects: [{ name: "Etiqueta", slabs }], warnings: drawn.length ? cutWarning(drawn, kept) : [EMPTY], ground: boundsOf(plate)!.minY, flat: slabs.map((slab) => ({ ...slab, region: transform(slab.region, 1 / k, 0, 0, 0) })), thumb: slabs };
  },
};
