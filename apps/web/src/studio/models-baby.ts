/** Do quarto da maternidade ao primeiro ano: placa de porta e plaquinhas de mês. */
import { blob, fitted, moved, rr, soft, turned, twin, word } from "./bits";
import { designRegion, iconOutline, type Design, type DesignObject, type DesignPreset } from "./design";
import { area, boundsOf, intersect, lighten, normalize, offset, rect, shape, strokeLines, subtract, transform, union, unite, type Point, type Poly, type ShapeKind } from "./geometry";
import { choice, circle, clean, field, fitText, moods, NO_SUPPORT, num, NUMBER_FONT, on, paint, patternGroup, patternRegion, PATTERN_DEFAULTS, textAt, type Built, type BuiltObject, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { ANTON, LOBSTER } from "./models-mug";
import { reliefOf, type Layer } from "./people";
import { nameBase } from "./plaque";

const noBorder = { enabled: false, width: 1.6 };
const icon = (key: string, w: number, x = 0, y = 0, turn = 0) => moved(turned(fitted(iconOutline(key), w, w), turn), x, y);
const line = (points: Point[], width: number) => strokeLines([points], width);
const arc = (x: number, y: number, r: number, from: number, to: number, width: number, squash = 1) =>
  line(Array.from({ length: 33 }, (_, i): Point => { const a = ((from + ((to - from) * i) / 32) * Math.PI) / 180; return [x + Math.cos(a) * r, y + Math.sin(a) * r * squash]; }), width);
const oval = (x: number, y: number, w: number, h: number, turn = 0): Poly[] => transform([normalize(Array.from({ length: 64 }, (_, i): Point => [(Math.cos((i / 32) * Math.PI) * w) / 2, (Math.sin((i / 32) * Math.PI) * h) / 2]))], 1, turn, x, y);
const layer = (part: string, color: SlabColor, step: number, region: Poly[]): Layer => ({ part, color, step, region });
const puff = (x: number, y: number, w: number): Poly[] => {
  const s = w / 40;
  return moved(transform(intersect(union([...circle(16, -11, 2), ...circle(22, 0, 7), ...circle(17, 12, 3), ...rr(40, 12, 6, 0, -1)]), [rect(-60, -7, 60, 60)]), s, 0, 0, 0), x, y);
};

// ---- Placa porta-maternidade ----

const THEMES = { bear: "Ursinho na lua", bunny: "Coelhinho e flores", balloon: "Balão", crown: "Realeza", rainbow: "Arco-íris", plane: "Aviãozinho", stork: "Cegonha" } as const;
/**
 * Cenas numa caixa de 110 por 86 mm, com o meio em (0, 0). "c" é a cor da figura, "d" a clara, "e" o
 * destaque e "b" a dos traços finos.
 */
function scene(kind: string): Layer[] {
  const stars = (spots: [number, number, number][]) => layer("Estrelas", "e", 1, spots.flatMap(([x, y, w]) => icon("star", w, x, y, x * 0.4)));
  if (kind === "bunny") {
    const ears = [-1, 1].flatMap((side) => moved(turned([twin([[0, 21], [5.4, 14], [6.4, 2], [4, -14], [0, -16]])], -side * 11), side * 9, 27));
    const inner = [-1, 1].flatMap((side) => moved(turned([twin([[0, 15], [2.6, 10], [3.2, 1], [1.8, -9], [0, -11]])], -side * 11), side * 9, 27));
    const head = oval(0, 2, 41, 35);
    const ring = Array.from({ length: 15 }, (_, i) => 200 + i * 10);
    const place = (a: number, r: number): Point => [Math.cos((a * Math.PI) / 180) * r * 1.16, 4 + Math.sin((a * Math.PI) / 180) * r];
    const leaves = ring.filter((_, i) => i % 2 === 0).flatMap((a, i) => { const [x, y] = place(a, 28 + (i % 2) * 5); return turned([twin([[0, 6.6], [2.8, 0.6], [0, -5.6]])], a + (i % 2 ? 40 : -120), x, y); });
    const flowers = [204, 228, 252, 288, 312, 336].map((a, i) => ({ at: place(a, 29), big: i === 1 || i === 4 ? 14 : 11 }));
    const petals = flowers.flatMap(({ at: [x, y], big }) => union(Array.from({ length: 6 }, (_, i) => circle(big * 0.42, x + Math.cos((i * Math.PI) / 3) * big * 0.29, y + Math.sin((i * Math.PI) / 3) * big * 0.29)[0])));
    return [
      layer("Coelho", "c", 1, union([...ears, ...head])),
      layer("Orelhas", "e", 2, inner),
      layer("Folhas", "#6FA77F", 1, leaves),
      layer("Flores", "e", 3, petals),
      layer("Miolos", "d", 4, flowers.flatMap(({ at: [x, y], big }) => circle(big * 0.32, x, y))),
      layer("Rosto", "b", 2, union([...arc(-8.6, 3.4, 3.4, 200, 340, 1.4), ...arc(8.6, 3.4, 3.4, 200, 340, 1.4), ...arc(-2, -4.6, 2, 190, 360, 1.2), ...arc(2, -4.6, 2, 180, 350, 1.2)])),
      layer("Focinho", "e", 2, union([...oval(0, -2.6, 4.6, 3.2), ...circle(5.4, -14, -3.6), ...circle(5.4, 14, -3.6)])),
    ];
  }
  if (kind === "balloon") {
    const bag = [twin([[0, 42], [13, 39], [23, 29], [25.4, 17], [21, 4], [11, -8.6], [6.4, -13], [6.4, -13], [0, -13]])];
    const gore = [twin([[0, 42], [6.6, 38], [11.4, 28], [12.4, 17], [9.6, 3], [4.4, -9], [2.6, -13], [2.6, -13], [0, -13]])];
    const inner = [twin([[0, 42], [2, 38], [3.6, 28], [4, 17], [3, 3], [1.4, -9], [0.9, -13], [0.9, -13], [0, -13]])];
    return [
      layer("Cordas", "b", 1, union([...line([[-6, -12], [-5, -26]], 1.2), ...line([[6, -12], [5, -26]], 1.2)])),
      layer("Balão", "c", 2, bag),
      layer("Gomos", "d", 3, gore),
      layer("Gomos", "c", 3, inner),
      layer("Faixa", "e", 4, intersect(bag, arc(0, 40, 31, 180, 360, 6, 0.9))),
      layer("Cesto", "e", 2, soft([normalize([[-7, -25], [7, -25], [5.4, -35], [-5.4, -35]])], 1)),
      layer("Cesto", "b", 3, [rect(-7.6, -26.6, 7.6, -24)]),
      layer("Nuvens", "d", 1, [...puff(-37, -20, 30), ...puff(37, 2, 26)]),
      stars([[-36, 22, 8], [37, 24, 8], [-33, 34, 5], [30, -26, 6]]),
    ];
  }
  if (kind === "crown") {
    const crown = union([twin([[0, 32], [3, 24], [8.6, 10], [8.6, 10], [17, 24], [20, 28], [23, 25], [24.6, 12], [24.6, 12], [33, 19], [36.6, 21], [34, 6], [30, -12], [30, -12], [0, -14]])]);
    const pearls = [[0, 34.4, 7], [20.6, 30, 6.4], [-20.6, 30, 6.4], [37.4, 22.6, 6], [-37.4, 22.6, 6]].flatMap(([x, y, d]) => circle(d, x, y));
    const band = intersect(crown, [rect(-60, -13, 60, -3)]);
    const gems = [...transform(shape("diamond"), 8, 0, 0, -8), ...[-17, 17].flatMap((x) => oval(x, -7.4, 6, 4.6)), ...[-8.6, 8.6, -25, 25].flatMap((x) => circle(2.4, x, -7.6))];
    const cushion = [blob([[-42, -11], [-42, -11], [-24, -15], [0, -12], [24, -15], [42, -11], [42, -11], [38.6, -24], [42, -37], [42, -37], [24, -34.6], [0, -37.4], [-24, -34.6], [-42, -37], [-42, -37], [-38.6, -24]])];
    const tassels = [-1, 1].flatMap((side) => [...circle(4.4, side * 43, -38.4), normalize([[side * 41.6, -39], [side * 44.4, -39], [side * 46, -46], [side * 40, -46]])]);
    return [
      layer("Almofada", "c", 1, cushion),
      layer("Debrum", "d", 2, subtract(offset(cushion, -1.8), offset(cushion, -2.9))),
      layer("Pingentes", "e", 2, tassels),
      layer("Coroa", "e", 2, unite(crown, pearls)),
      layer("Faixa", "c", 3, band),
      layer("Pedras", "d", 4, gems),
      layer("Pérolas", "d", 3, pearls.flatMap((poly) => offset([poly], -1))),
      stars([[-42, 2, 7], [43, -2, 7]]),
    ];
  }
  if (kind === "rainbow") {
    const bow = (r: number, w: number) => arc(0, -14, r, 0, 180, w);
    const ground = [rect(-80, -14, 80, 80)];
    return [
      layer("Arco 1", "c", 2, intersect(bow(39, 7.4), ground)),
      layer("Arco 2", "e", 2, intersect(bow(31.4, 7.4), ground)),
      layer("Arco 3", "d", 2, intersect(bow(23.8, 7.4), ground)),
      layer("Arco 4", "b", 2, intersect(bow(16.2, 7.4), ground)),
      layer("Nuvens", "d", 3, [...puff(-29, -17, 42), ...puff(29, -17, 42)]),
      layer("Sol", "e", 1, [...circle(11, 0, -8), ...Array.from({ length: 5 }, (_, i) => 30 + i * 30).flatMap((a) => turned(rr(4, 1.6, 0.7, 0, 0), a, Math.cos((a * Math.PI) / 180) * 9, -8 + Math.sin((a * Math.PI) / 180) * 9))]),
      layer("Corações", "c", 1, [...icon("heart", 7, -46, 14, 14), ...icon("heart", 7, 46, 14, -14), ...icon("heart", 5, -40, 27, 10), ...icon("heart", 5, 40, 27, -10)]),
      layer("Rosto", "b", 4, [-29, 29].flatMap((x) => [...arc(x - 5, -13, 2.4, 200, 340, 1.1), ...arc(x + 5, -13, 2.4, 200, 340, 1.1), ...arc(x, -15.4, 2.2, 200, 340, 1.1)])),
    ];
  }
  if (kind === "plane") {
    const tilt = (polys: Poly[]) => turned(polys, 10, 4, 8);
    const hull = [blob([[-34, 5], [-20, 7], [4, 11], [20, 9], [28, 2], [24, -6], [8, -10], [-12, -7], [-30, 1]])];
    const tail = [blob([[-34, 4], [-34, 4], [-42, 19], [-42, 19], [-33, 19], [-24, 8]])];
    return [
      layer("Trilha", "b", 1, line(Array.from({ length: 12 }, (_, i): Point => [-50 + i * 2.6, -18 + Math.sin(i * 0.5) * 4 + i * 1.2]), 1.2)),
      layer("Asa de trás", "e", 1, tilt([blob([[-2, 9], [-9, 24], [-3, 25], [12, 10]])])),
      layer("Avião", "c", 2, tilt(unite(hull, tail))),
      layer("Barriga", "d", 3, tilt(intersect(hull, arc(-2, 26, 34, 180, 360, 5)))),
      layer("Asa", "e", 4, tilt([blob([[-6, 1], [-22, -18], [-13, -19.6], [14, -1], [8, 2.6]])])),
      layer("Janelas", "d", 3, tilt([-12, -4, 4].flatMap((x) => circle(4.4, x, 4.8)))),
      layer("Vidro", "d", 4, tilt([blob([[12, 10], [19, 8.6], [24, 3.6], [14, 3.8]])])),
      layer("Hélice", "b", 3, tilt([...oval(29.6, 9, 3, 14, 6), ...oval(29.6, -6, 3, 14, -6), ...circle(5, 29, 1.6)])),
      layer("Nuvens", "d", 1, [...puff(-36, 22, 30), ...puff(37, -24, 34), ...puff(40, 30, 20)]),
      stars([[-10, 38, 7], [16, 36, 5], [-42, -4, 6]]),
    ];
  }
  if (kind === "stork") {
    const body = union([blob([[-28, 2], [-16, 12], [0, 13], [9, 10], [13, 22], [18, 31], [26, 31], [29, 25], [25, 20], [20, 14], [18, 4], [10, -6], [-6, -9], [-20, -6]])]);
    return [
      layer("Pernas", "e", 1, union([...line([[-6, -7], [-9, -30], [-3, -31]], 1.7), ...line([[2, -7], [0, -30], [6, -31]], 1.7)])),
      layer("Cegonha", "d", 2, body),
      layer("Asa", "c", 3, [blob([[8, 7], [-4, 10], [-18, 8], [-34, -2], [-24, -3], [-28, -8], [-16, -7], [-4, -5], [6, 0]])]),
      layer("Bico", "e", 2, [normalize([[27.6, 28.6], [47, 21.4], [28, 23.6]])]),
      layer("Olho", "b", 3, arc(23.4, 27, 1.8, 190, 350, 1.2)),
      layer("Trouxa", "c", 3, union([blob([[41, 20], [44, 16], [50.6, 6], [47, -3], [38, -5], [30, -1], [29, 7], [36, 15]]), ...icon("bow", 9, 41.4, 20.6)])),
      layer("Bolinhas", "d", 4, [[36, 7], [43, 9], [40, 0.6], [46, 2.6], [33.6, 1]].flatMap(([x, y]) => circle(2.4, x, y))),
      layer("Nuvens", "d", 1, [...puff(-34, 26, 30), ...puff(34, -26, 30)]),
      stars([[-6, 34, 8], [-46, 6, 6], [2, 24, 5]]),
    ];
  }
  // Ursinho dormindo deitado na lua.
  const moon = subtract(circle(76, 0, 2), circle(66, 13, 13));
  const [hx, hy] = [2, 12];
  return [
    layer("Lua", "e", 1, soft(moon, 1.2, 0.2)),
    layer("Corpo", "c", 2, union([blob([[-24, -2], [-13, 7], [2, 6], [16, 0], [24, -10], [17, -19], [2, -22], [-14, -19], [-25, -12]]), ...oval(-22, -15, 16, 11, 24), ...oval(20, -17, 17, 11, -14)])),
    layer("Barriga", "d", 3, [...oval(0, -10, 20, 14, 8), ...oval(-24, -15.6, 7, 6), ...oval(23, -17.6, 7, 6)]),
    layer("Orelhas", "c", 3, [...circle(14, hx - 15, hy + 14), ...circle(14, hx + 15, hy + 14)]),
    layer("Orelhas", "d", 4, [...circle(7.4, hx - 15, hy + 14), ...circle(7.4, hx + 15, hy + 14)]),
    layer("Cabeça", "c", 4, oval(hx, hy, 42, 34)),
    layer("Focinho", "d", 5, oval(hx, hy - 5.6, 17, 12)),
    layer("Rosto", "b", 6, union([...arc(hx - 11, hy + 2, 3.4, 200, 340, 1.5), ...arc(hx + 11, hy + 2, 3.4, 200, 340, 1.5), ...oval(hx, hy - 2.8, 5, 3.4), ...line([[hx, hy - 4], [hx, hy - 7]], 1.1), ...arc(hx, hy - 6, 2.6, 200, 340, 1.1)])),
    stars([[-46, 26, 9], [44, 34, 10], [-38, 40, 6], [46, 8, 6], [22, 40, 5]]),
    layer("Nuvens", "d", 1, [...puff(-40, -20, 28), ...puff(41, -26, 30)]),
  ];
}
const BOARDS = { circle: "Redonda", cloud: "Nuvem", arch: "Arco", scallop: "Ondulada", heart: "Coração" } as const;
/** Fundo de uns 168 mm. */
function board(kind: string): Poly[] {
  if (kind === "cloud") return fitted(soft(union([...circle(80, -44, -8), ...circle(92, -12, 24), ...circle(82, 34, 18), ...circle(74, 48, -14), ...rr(150, 72, 34, 0, -36)]), 1, 4), 170, 160);
  if (kind === "arch") return soft(unite(circle(148, 0, 8), [rect(-74, -82, 74, 8)]), 8, 0.1);
  if (kind === "scallop") return fitted(soft(union([...circle(150), ...Array.from({ length: 18 }, (_, i) => circle(26, Math.cos((i * Math.PI) / 9) * 71, Math.sin((i * Math.PI) / 9) * 71)[0])]), 0.1, 1), 170, 170);
  if (kind === "heart") return fitted(soft(transform(shape("heart"), 170, 0, 0, 0), 8, 90), 172, 168);
  return circle(168);
}
/** Meio da faixa e da linha de baixo. O coração e a nuvem pedem outro lugar. */
const LAYOUT: Record<string, { band: number; small: number; scene: [number, number, number] }> = {
  circle: { band: -30, small: -59, scene: [0, 27, 1] },
  scallop: { band: -30, small: -58, scene: [0, 26, 0.95] },
  arch: { band: -33, small: -63, scene: [0, 26, 1] },
  cloud: { band: -28, small: -57, scene: [0, 26, 0.9] },
  heart: { band: -13, small: -40, scene: [0, 28, 0.74] },
};
const BAND = -30;
const isSmall = (object: { y: number }) => object.y < -46;
const birthText = (text: string, small: string): DesignObject[] => [textAt(LOBSTER, text, 0, BAND, fitText(text, 116, 22)), ...(small ? [textAt(ANTON, small, 0, -59, fitText(small, 86, 7))] : [])];
const birth = (label: string, small: string): DesignPreset => ({ key: label, label, objects: ({ text }) => birthText(text, small) });

export const maternitySign: StudioModel = {
  label: "Placa porta-maternidade",
  summary: "Cena em relevo de várias camadas, faixa com o nome e uma linha para data, peso e altura.",
  formats: null,
  usesBorder: false,
  styled: true,
  patternOn: "a",
  elevation: 0.1,
  azimuth: -0.2,
  canvas: 200,
  maxNames: 4,
  presets: { size: 140, keep: () => false, own: [birth("Com data", "12 . 03 . 2027"), birth("Peso e altura", "3,250 KG  |  49 CM"), birth("Tudo", "12/03/27  |  3,250 KG  |  49 CM"), birth("Bem-vindo", "SEJA MUITO BEM-VINDO"), birth("Bem-vinda", "SEJA MUITO BEM-VINDA"), birth("Cheguei", "CHEGUEI, MUNDO!"), birth("Só o nome", "")] },
  defaults: {
    theme: "bear", board: "circle", size: 1, depth: 3, rise: 0.8, frame: true, holes: true, ...PATTERN_DEFAULTS,
    colorA: "#DCE9F2", colorB: "#3E3A52", colorC: "#C79A6B", colorD: "#FFFFFF", colorE: "#F3C969", colorP: "#C9DCE9",
  },
  groups: [
    {
      label: "Placa",
      open: true,
      fields: [
        choice("theme", "Tema", Object.fromEntries(Object.entries(THEMES).map(([kind, name]) => [kind, [name, () => union(scene(kind).flatMap((item) => item.region))]])) as Record<string, [string, () => Poly[]]>),
        choice("board", "Formato", Object.fromEntries(Object.entries(BOARDS).map(([kind, name]) => [kind, [name, () => board(kind)]])) as Record<string, [string, () => Poly[]]>),
        { kind: "toggle", key: "frame", label: "Moldura" },
        { kind: "toggle", key: "holes", label: "Furos para a fita", hint: "Dois, em cima, para fita de até 8 mm." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE", "colorP"], { Céu: ["#DCE9F2", "#3E3A52", "#C79A6B", "#FFFFFF", "#F3C969", "#C9DCE9"], Rosé: ["#F7DDE2", "#7A3B52", "#D9A48F", "#FFFFFF", "#E88FA8", "#F0CBD3"], Sálvia: ["#DDE6D8", "#3F5545", "#B98F66", "#FFFDF6", "#E3B45F", "#CBD8C5"], Areia: ["#F1E7D8", "#5B4636", "#C49A6C", "#FFFFFF", "#D98F62", "#E5D7C2"], Noite: ["#2E3560", "#FFFFFF", "#C79A6B", "#F4F1FF", "#F3C969", "#3B4377"], Lilás: ["#E6DDF4", "#4A3575", "#B596DD", "#FFFFFF", "#F2B84B", "#D8CBEC"] }),
        { kind: "color", key: "colorA", label: "Fundo", hint: "A placa." },
        { kind: "color", key: "colorC", label: "Figura", hint: "O bichinho, o balão ou o avião." },
        { kind: "color", key: "colorD", label: "Claro", hint: "As nuvens e a faixa do nome." },
        { kind: "color", key: "colorE", label: "Destaque", hint: "As estrelas, a lua e a moldura." },
        { kind: "color", key: "colorB", label: "Nome e traços", hint: "As letras e o rosto." },
      ],
    },
    { label: "Medidas", open: true, fields: [field("size", "Tamanho", [0.6, 1.4, 0.05], "1 tem 168 mm e cabe na mesa de 180. Acima disso, só na de 256.", { unit: "×" }), field("depth", "Espessura do fundo", [2, 5, 0.2]), field("rise", "Altura de cada camada", [0.4, 1.4, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 160 }, objects: birthText(text, "12 . 03 . 2027"), border: noBorder }),
  printNotes: ["Passe uma fita de cetim pelos furos e pendure na maçaneta. Sem furos, use fita dupla face que não marca a porta.", "Deixe o nome e a data para o fim: dá para imprimir assim que o bebê nascer.", NO_SUPPORT],
  build(design, params): Built {
    const kind = String(params.board);
    const at = LAYOUT[kind] ?? LAYOUT.circle;
    const [s, T, rise] = [num(params, "size"), num(params, "depth"), num(params, "rise")];
    const holes = on(params, "holes") ? [-1, 1].flatMap((side) => { const x = side * (kind === "heart" ? 40 : 34); const top = boundsOf(intersect(board(kind), [rect(x - 0.2, 0, x + 0.2, 200)]))?.maxY ?? 60; return turned(rr(10, 3.4, 1.6), side * -22, x, top - 8.4); }) : [];
    const back = subtract(board(kind), holes);
    const names: Design = { ...design, objects: design.objects.filter((object) => !isSmall(object)) };
    const lines: Design = { ...design, objects: design.objects.filter(isSmall) };
    const drawn = moved(designRegion(names), 0, at.band - BAND);
    const small = moved(designRegion(lines), 0, at.small + 59);
    const wide = Math.min(148, Math.max(96, (boundsOf(drawn)?.maxX ?? 50) * 2 + 18));
    // Faixa com as pontas dobradas para trás.
    const band = rr(wide, 29, 2.4, 0, at.band);
    const half = Math.min(84, wide / 2 + 13);
    const tails = [-1, 1].flatMap((side) => [normalize([[side * (wide / 2 - 9), at.band - 20], [side * half, at.band - 20], [side * (half - 7), at.band - 6.5], [side * half, at.band + 7], [side * (wide / 2 - 9), at.band + 7]])]);
    const [sx, sy, k] = at.scene;
    const placed = scene(String(params.theme)).map((item) => ({ ...item, region: moved(transform(item.region, k, 0, 0, 0), sx, sy) }));
    const inside = offset(back, -(on(params, "frame") ? 6.6 : 2));
    const ribbon = unite(band, tails);
    const cut = placed.map((item) => ({ ...item, region: subtract(intersect(item.region, inside), offset(ribbon, 1)) }));
    const frame = on(params, "frame") ? subtract(subtract(offset(back, -2.2), offset(back, -4.4)), unite(offset(ribbon, 1), offset(holes, 1.4))) : [];
    const kept = intersect(drawn, offset(band, -1.6));
    const below = subtract(intersect(small, inside), offset(ribbon, 0.8));
    const busy = union([...cut.flatMap((item) => item.region), ...ribbon, ...offset(below, 1.4)]);
    const print = patternRegion(subtract(inside, offset(busy, 1.2)), params, below);
    const big = (slab: Slab): Slab => ({ ...slab, region: transform(slab.region, s, 0, 0, 0) });
    const lost = area(subtract(drawn, kept)) + area(subtract(small, below));
    const slabs = clean([
      { part: "Placa", color: "a", region: offset(back, -0.3), z0: 0, z1: 0.4 },
      { part: "Placa", color: "a", region: back, z0: 0.4, z1: T - 0.4 },
      { part: "Placa", color: "a", region: offset(back, -0.4), z0: T - 0.4, z1: T },
      { part: "Moldura", color: "e", region: frame, z0: T, z1: T + rise },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      ...reliefOf(cut, T, rise),
      { part: "Pontas da faixa", color: "d", region: subtract(tails, band), z0: T, z1: T + rise },
      { part: "Faixa", color: "d", region: band, z0: T, z1: T + rise * 2.5 },
      { part: "Filete da faixa", color: "e", region: subtract(offset(band, -1), offset(band, -1.8)), z0: T + rise * 2.5, z1: T + rise * 3 },
      ...paint("Nome", kept, T + rise * 2.5, T + rise * 3.75, names),
      ...paint("Data", below, T, T + rise, lines),
    ] as Slab[]).map(big);
    const whole = boundsOf(unite(back, tails))!;
    return {
      objects: [{ name: "Placa", slabs }],
      warnings: lost > 2 ? ["Parte do texto passa da faixa ou da placa e foi cortada. Diminua no editor."] : [],
      ground: whole.minY * s,
      size: { width: (whole.maxX - whole.minX) * s, height: (whole.maxY - whole.minY) * s, depth: Math.max(...slabs.map((slab) => slab.z1)) },
      flat: [...slabs].filter((slab) => slab.z0 >= 0.4 || slab.part !== "Placa").map((slab) => ({ ...slab, region: transform(slab.region, 1 / s, 0, 0, 0) })),
      thumb: slabs,
    };
  },
};

// ---- Plaquinhas de mesversário ----

const DISCS: Partial<Record<ShapeKind, string>> = { scallop: "Ondulada", circle: "Redonda", heart: "Coração", cloud: "Nuvem", star: "Estrela", hexagon: "Hexágono" };
const SETS: Record<string, [string, string[]]> = {
  sky: ["Céu", ["moon", "star", "cloud", "planet", "rocket", "balloon", "sparkle", "star", "moon", "cloud", "balloon", "crown"]],
  garden: ["Jardim", ["flower", "butterfly", "leaf", "tulip", "drop", "flower", "butterfly", "leaf", "tulip", "flower", "butterfly", "crown"]],
  toys: ["Brinquedos", ["balloon", "ball", "rocket", "gift", "house", "balloon", "ball", "rocket", "gift", "star", "balloon", "crown"]],
  love: ["Corações", ["heart", "bow", "heart", "sparkle", "heart", "bow", "heart", "sparkle", "heart", "bow", "heart", "crown"]],
};
const discOf = (kind: string, size: number): Poly[] => {
  const drawn = soft(transform(shape(kind as ShapeKind), 100, 0, 0, 0), kind === "star" ? 5 : 1.5, kind === "heart" ? 60 : 0.5);
  const box = boundsOf(drawn)!;
  const k = size / Math.max(box.maxX - box.minX, box.maxY - box.minY);
  return lighten(transform(drawn, k, 0, -((box.minX + box.maxX) / 2) * k, -((box.minY + box.maxY) / 2) * k), 0.02);
};
/** Onde o número, a palavra e a figura ficam em cada formato, em partes do tamanho. */
const FACE: Record<string, { y: number; k: number }> = { heart: { y: 0.07, k: 0.72 }, star: { y: -0.02, k: 0.68 }, cloud: { y: -0.03, k: 0.62 } };
const STAND_Y = 0;

export const monthPlaques: StudioModel = {
  label: "Plaquinhas de mesversário",
  summary: "Doze plaquinhas, de 1 mês a 1 ano, e a base com o nome do bebê para a foto de cada mês.",
  formats: null,
  usesBorder: false,
  elevation: 0.16,
  azimuth: -0.22,
  canvas: 150,
  maxNames: 2,
  presets: { size: 110, keep: () => false, own: [{ key: "nome", label: "Só o nome", objects: ({ text }) => [textAt(LOBSTER, text, 0, STAND_Y, fitText(text, 88, 13))] }, { key: "mes", label: "Mês do nome", objects: ({ text }) => [textAt(LOBSTER, `Mesversário de ${text}`, 0, STAND_Y, fitText(`Mesversário de ${text}`, 88, 11))] }, { key: "cresce", label: "Crescendo", objects: ({ text }) => [textAt(LOBSTER, `${text} está crescendo`, 0, STAND_Y, fitText(`${text} está crescendo`, 88, 11))] }] },
  defaults: {
    outline: "scallop", set: "sky", size: 62, depth: 3, relief: 0.8, frame: true, clearance: 0.2,
    colorA: "#BFD9E8", colorB: "#3E3A52", colorC: "#F6D9A8", colorD: "#F4C6CF", colorE: "#C9DDBF",
  },
  groups: [
    {
      label: "Plaquinhas",
      open: true,
      fields: [
        choice("outline", "Formato", Object.fromEntries(Object.entries(DISCS).map(([kind, name]) => [kind, [name, () => discOf(kind, 40)]])) as Record<string, [string, () => Poly[]]>),
        choice("set", "Figuras", Object.fromEntries(Object.entries(SETS).map(([key, [label, icons]]) => [key, [label, () => fitted(iconOutline(icons[0]), 30, 30)]])) as Record<string, [string, () => Poly[]]>),
        { kind: "toggle", key: "frame", label: "Filete em volta" },
        field("size", "Tamanho", [45, 85, 1]),
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorC", "colorD", "colorE", "colorB"], { Algodão: ["#BFD9E8", "#F6D9A8", "#F4C6CF", "#C9DDBF", "#3E3A52"], Terra: ["#E7C9A9", "#D9A07C", "#BFC7A6", "#F1E3CC", "#5B4636"], Rosa: ["#F7C6D3", "#FBE3E8", "#E99BB2", "#F9DCC4", "#7A3B52"], Azul: ["#A9CBE8", "#DDEBF6", "#7FAFD8", "#F3E6C4", "#1F3B5C"], Branco: ["#FFFFFF", "#FFFFFF", "#FFFFFF", "#FFFFFF", "#8A7A66"] }, "As plaquinhas alternam entre as quatro primeiras cores."),
        { kind: "color", key: "colorA", label: "Cor 1", hint: "1, 5 e 9 meses e a base." },
        { kind: "color", key: "colorC", label: "Cor 2", hint: "2, 6 e 10 meses." },
        { kind: "color", key: "colorD", label: "Cor 3", hint: "3, 7 e 11 meses." },
        { kind: "color", key: "colorE", label: "Cor 4", hint: "4 e 8 meses e 1 ano." },
        { kind: "color", key: "colorB", label: "Letras", hint: "Números, figuras e o nome." },
      ],
    },
    { label: "Medidas", fields: [field("depth", "Espessura", [2.4, 5, 0.2]), field("relief", "Altura do relevo", [0.4, 1.4, 0.2]), field("clearance", "Folga do rasgo da base", [0.05, 0.5, 0.05])] },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "square", size: 110 }, objects: [textAt(LOBSTER, text, 0, STAND_Y, fitText(text, 88, 13))], border: noBorder }),
  printNotes: ["O arquivo já sai separado em placas de impressão. Uma cor por placa economiza troca de filamento.", "As plaquinhas entram no rasgo da base e trocam todo mês.", NO_SUPPORT, "São enfeite de foto: deixe fora do alcance do bebê."],
  build(design, params): Built {
    const [size, T, rise] = [num(params, "size"), num(params, "depth"), num(params, "relief")];
    const kind = String(params.outline);
    // Um pé reto embaixo: é o que entra no rasgo.
    const foot = 26;
    const round = discOf(kind, size);
    const low = boundsOf(round)!.minY;
    const plate = soft(unite(round, [rect(-foot / 2, low - 5, foot / 2, low + size * 0.16)]), 0.1, 2);
    const { y, k } = FACE[kind] ?? { y: 0, k: 0.86 };
    const span = size * k;
    const icons = SETS[String(params.set)]?.[1] ?? SETS.sky[1];
    const line = on(params, "frame") ? subtract(offset(round, -1.6), offset(round, -2.5)) : [];
    const tones: SlabColor[] = ["a", "c", "d", "e"];
    const pieces = Array.from({ length: 12 }, (_, i): { name: string; slabs: Slab[] } => {
      const [count, unit] = i === 11 ? ["1", "ANO"] : [String(i + 1), i ? "MESES" : "MÊS"];
      const cy = y * size;
      const art = union([
        ...word(NUMBER_FONT, count, span * 0.5, span * 0.38, 0, cy + span * 0.02),
        ...word(NUMBER_FONT, unit, span * 0.42, span * 0.115, 0, cy - span * 0.275),
        ...fitted(iconOutline(icons[i]), span * 0.2, span * 0.17, 0, cy + span * 0.33),
      ]);
      const color = tones[i % 4];
      const name = i === 11 ? "1 ano" : `${count} ${i ? "meses" : "mês"}`;
      return {
        name,
        slabs: clean([
          { part: "Plaquinha", color, region: offset(plate, -0.3), z0: 0, z1: 0.4 },
          { part: "Plaquinha", color, region: plate, z0: 0.4, z1: T - 0.4 },
          { part: "Plaquinha", color, region: offset(plate, -0.4), z0: T - 0.4, z1: T },
          { part: "Letras", color: "b", region: unite(art, line), z0: T, z1: T + rise },
        ] as Slab[]),
      };
    });
    const HIGH = 20;
    const loose = num(params, "clearance");
    const deep = 7;
    const drawn = designRegion(design);
    const base = nameBase({
      y: STAND_Y, band: 15, height: HIGH, half: 54, front: 17, back: 17,
      cut: (z) => (z > HIGH - deep ? [rect(-foot / 2 - loose, -T / 2 - loose, foot / 2 + loose, T / 2 + loose)] : []),
      steps: [HIGH - deep], colors: { base: "a", plate: "c" }, design, params, drawn, corner: 6,
    });
    // Na tela, a de 1 mês vai na base e as outras ficam em volta.
    const seat = STAND_Y + HIGH / 2 - deep - (low - 5);
    const shown = pieces.map(({ name, slabs }, i): BuiltObject => {
      const up = (dy: number) => slabs.map((slab) => ({ ...slab, region: moved(slab.region, 0, dy) }));
      if (i === 0) return { name, slabs: up(seat), shiftZ: -T / 2 };
      // Uma de cada lado da base e três fileiras de três acima.
      if (i < 3) return { name, slabs: up(STAND_Y - HIGH / 2 - (low - 5)), shiftX: (i === 1 ? -1 : 1) * (54 + 5 + size / 2), shiftZ: -T / 2 };
      const [row, col] = [Math.floor((i - 3) / 3), (i - 3) % 3];
      return { name, slabs: up(seat + (row + 1) * (size + 7)), shiftX: (col - 1) * (size + 9), shiftZ: -T / 2 };
    });
    const total = size * 2 + 118;
    return {
      objects: [...base.objects, ...pieces.map((piece): BuiltObject => ({ ...piece, hidden: true }))],
      ghosts: shown,
      warnings: area(subtract(drawn, base.used)) > 1 ? ["O nome passa da plaquinha da base e foi cortado. Diminua no editor."] : [],
      ground: STAND_Y - HIGH / 2,
      size: { width: total, height: HIGH + size * 4 + 21, depth: 34 },
      largest: { width: 108, height: size + 5 },
      flat: base.flat,
      thumb: clean([...pieces[0].slabs, ...pieces[4].slabs.map((slab) => ({ ...slab, region: moved(slab.region, size + 4, 0) })), ...pieces[8].slabs.map((slab) => ({ ...slab, region: moved(slab.region, 0, -size - 10) })), ...pieces[11].slabs.map((slab) => ({ ...slab, region: moved(slab.region, size + 4, -size - 10) }))]),
      notes: ["Doze plaquinhas e uma base."],
    };
  },
};
