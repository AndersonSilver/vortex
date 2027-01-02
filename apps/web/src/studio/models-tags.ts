/** Chaveiros e peças de bolso: laço, carro, capacete, placa de prova, coração partido e organizador de cabo. */
import { blob, fitted, moved, rr, soft } from "./bits";
import { filled, HEAT, slate, text } from "./daily-bits";
import { designRegion, iconOutline, type Design } from "./design";
import { area, boundsOf, intersect, normalize, offset, rect, subtract, transform, unite, type Point, type Poly } from "./geometry";
import { circle, clean, EMPTY, field, fitText, mirror, moods, NO_SUPPORT, num, on, paint, patternGroup, PATTERN_DEFAULTS, type Built, type BuiltObject, type Slab, type StudioModel } from "./model-kit";
import { flat, MARKS, type Face } from "./makers";
import { couple, coupleText, slotIn } from "./models-feast";
import { printOn } from "./models-class";
import { fitEach } from "./hand";
import { color, cutWarning } from "./models-school";
import { plateOutline } from "./plates";
import { BASE, noBorder, write } from "./school-bits";

/** Argola de `d` mm presa na peça em (x, y). */
export const loop = (plate: Poly[], x: number, y: number, d = 4.6): { plate: Poly[]; hole: Poly[] } => ({ plate: soft(unite(plate, circle(d + 5, x, y)), 0, 1.6), hole: circle(d, x, y) });
const scaled = (points: Point[], k: number, x = 0, y = 0): Poly => normalize(points.map(([px, py]): Point => [(px - 50) * k + x, py * k + y]));

// ---- Laço ----

export const bowKeychain = flat({
  label: "Chaveiro nome com laço",
  summary: "O nome numa plaquinha com um laço em cima, no estilo coquette. Para mochila, chave e bolsa.",
  piece: "Chaveiro",
  icon: "", icons: [["Só o nome", ""], ["Coração", "heart"], ["Flor", "flower"], ["Estrela", "star"], ["Borboleta", "butterfly"], ["Cereja", "strawberry"]],
  tint: "Rosa",
  paints: ["Chaveiro", "Nome", "Laço e filete"],
  maxNames: 30, canvas: 110,
  defaults: { size: 78 },
  measures: [field("size", "Largura", [56, 120, 1])],
  shapes: Object.fromEntries((["rounded", "cloud", "ticket", "oval"] as const).map((kind) => [kind, [{ rounded: "Retangular", cloud: "Nuvem", ticket: "Etiqueta", oval: "Oval" }[kind], (params): Face => {
    const W = num(params, "size");
    const H = W * (kind === "cloud" ? 0.5 : 0.36);
    const plate = plateOutline(kind, W, H);
    const top = H / 2 + W * 0.09;
    const bow = offset(fitted(iconOutline("bow"), W * 0.44, W * 0.3, 0, top), 1.6);
    const one = loop(unite(plate, bow), 0, top + W * 0.15);
    return { plate: one.plate, cuts: one.hole, room: [W * (kind === "oval" || kind === "cloud" ? 0.72 : 0.86), H * 0.56, 0, kind === "cloud" ? -H * 0.05 : -H * 0.08] };
  }]])),
  inks: (face, params) => { const W = num(params, "size"); const H = W * (params.body === "cloud" ? 0.5 : 0.36); return [{ part: "Laço", color: "c", region: subtract(fitted(iconOutline("bow"), W * 0.44, W * 0.3, 0, H / 2 + W * 0.09), offset(face.cuts ?? [], 1.2)), high: 1.2 }]; },
  notes: ["Faça o nome e o laço em filamento silk ou com brilho: é o que dá o acabamento.", "Peça pequena: não é indicada para menores de 3 anos.", NO_SUPPORT],
});

// ---- Carro ----

/** De lado, com a frente para a direita, numa caixa de 100 de largura. Nenhum é carro de verdade. */
const CARS: Record<string, [label: string, body: Point[], glass: Point[][]]> = {
  hatch: ["Compacto", [[2, 12], [2, 30], [7, 35], [20, 38], [33, 56], [66, 57], [84, 53], [96, 36], [98, 16], [95, 10], [5, 10]].map(([x, y]): Point => [100 - x, y]), [[[18, 38], [33, 51], [48, 52], [48, 38]], [[52, 38], [52, 52], [63, 51], [76, 38]]]],
  sedan: ["Sedã", [[2, 12], [2, 29], [9, 34], [26, 37], [39, 54], [65, 54], [80, 37], [96, 33], [98, 16], [95, 10], [5, 10]], [[[33, 37], [42, 49.5], [51, 49.5], [51, 37]], [[55, 37], [55, 49.5], [62.5, 49.5], [73, 37]]]],
  suv: ["Utilitário", [[2, 13], [2, 34], [6, 58], [66, 60], [80, 41], [96, 36], [98, 16], [95, 11], [5, 11]], [[[10, 41], [12, 54], [36, 54.6], [36, 41]], [[40, 41], [40, 54.6], [63, 55], [73, 41]]]],
  pickup: ["Picape", [[2, 13], [2, 37], [34, 37], [38, 58], [66, 58], [79, 39], [96, 35], [98, 16], [95, 11], [5, 11]], [[[42, 40], [43, 53], [64, 53], [72, 40]]]],
  van: ["Van", [[2, 12], [2, 56], [6, 61], [74, 61], [92, 40], [98, 32], [98, 16], [95, 10], [5, 10]], [[[58, 41], [58, 55], [72, 55], [83, 41]]]],
};
const WHEELS: Point[] = [[22, 11], [78, 11]];
const carK = (params: { size?: unknown }) => Number(params.size) / 100;

export const carKeychain = flat({
  label: "Chaveiro silhueta de carro com nome",
  summary: "Cinco silhuetas de carro, com o nome na lataria e o telefone atrás. Para quem acabou de tirar a carta ou de comprar o carro.",
  piece: "Chaveiro",
  icon: "", icons: MARKS,
  tint: "Uva",
  paints: ["Lataria", "Nome", "Rodas, vidros e filete"],
  maxNames: 30, canvas: 120,
  defaults: { size: 88 },
  verso: "(11) 90000-0000",
  shapeLabel: "Carro",
  measures: [field("size", "Largura", [66, 130, 1])],
  shapes: Object.fromEntries(Object.entries(CARS).map(([kind, [name, body]]) => [kind, [name, (params): Face => {
    const k = carK(params);
    const plate = soft(unite([scaled(body, k)], WHEELS.flatMap(([x, y]) => circle(21 * k, (x - 50) * k, y * k))), 1.4, 1.2);
    const roof = boundsOf(intersect([scaled(body, k)], [rect(-6 * k, 0, 6 * k, 100)]))!.maxY;
    const one = loop(plate, 0, roof + 2);
    const belt = { hatch: 37, sedan: 36, suv: 40, pickup: 38, van: 40 }[kind] ?? 37;
    return { plate: one.plate, cuts: one.hole, room: [82 * k, (belt - 24) * k, 0, ((belt + 22.5) / 2) * k] };
  }]])),
  inks: (_, params) => { const k = carK(params); const [, , glass] = CARS[String(params.body)] ?? CARS.hatch; return [{ part: "Rodas e vidros", color: "c", high: 0.8, region: [...WHEELS.flatMap(([x, y]) => subtract(circle(16.5 * k, (x - 50) * k, y * k), subtract(circle(9.6 * k, (x - 50) * k, y * k), circle(4 * k, (x - 50) * k, y * k)))), ...glass.map((one) => soft([scaled(one, k)], 0.6)).flat()] }]; },
  notes: [HEAT, "As silhuetas são genéricas de propósito: modelo e logotipo de montadora são marca registrada.", NO_SUPPORT],
});

// ---- Capacete com número ----

const SHELLS: Record<string, [label: string, body: Point[], visor: Point[], number: [x: number, y: number, w: number, h: number]]> = {
  full: ["Fechado", [[10, 8], [10, 8], [5, 34], [10, 62], [26, 82], [50, 90], [74, 83], [90, 64], [95, 44], [94, 22], [86, 8], [86, 8]], [[48, 60], [70, 64], [100, 62], [100, 38], [72, 37], [52, 42]], [33, 69, 34, 19]],
  cross: ["Trilha", [[10, 8], [10, 8], [5, 34], [10, 62], [26, 81], [48, 88], [68, 86], [106, 88], [106, 88], [109, 82], [109, 82], [84, 68], [90, 54], [82, 42], [104, 28], [108, 18], [98, 8], [70, 6]], [[50, 62], [70, 65], [82, 64], [86, 54], [79, 44], [56, 44]], [33, 69, 34, 18]],
  open: ["Aberto", [[14, 12], [14, 12], [5, 38], [10, 62], [26, 81], [50, 89], [74, 82], [89, 64], [93, 48], [93, 48], [66, 46], [60, 36], [58, 12], [58, 12]], [[60, 66], [100, 64], [100, 49.5], [66, 49.5]], [34, 69, 34, 18]],
};

export const helmetKeychain = flat({
  label: "Chaveiro capacete com número",
  summary: "Capacete de lado com a viseira em outra cor, o nome embaixo e o número da moto ou do kart em cima.",
  piece: "Chaveiro",
  icon: "", icons: MARKS,
  tint: "Carbono",
  paints: ["Capacete", "Nome", "Viseira, número e filete"],
  maxNames: 30, canvas: 110,
  defaults: { size: 70, number: "27" },
  verso: "(11) 90000-0000",
  shapeLabel: "Capacete",
  fields: [{ kind: "text", key: "number", label: "Número", hint: "Vazio não sai.", placeholder: "27", most: 4 }],
  measures: [field("size", "Largura", [52, 110, 1])],
  shapes: Object.fromEntries(Object.entries(SHELLS).map(([kind, [name, body]]) => [kind, [name, (params): Face => {
    const k = num(params, "size") / 100;
    const plate = soft(transform([blob(body)], k, 0, -50 * k, 0), 2 * k);
    const one = loop(plate, (18 - 50) * k, 82 * k);
    return { plate: one.plate, cuts: one.hole, room: kind === "open" ? [43 * k, 22 * k, -17.5 * k, 30 * k] : [74 * k, 20 * k, 0, 22 * k] };
  }]])),
  inks: (face, params) => {
    const k = num(params, "size") / 100;
    const [, , visor, [x, y, w, h]] = SHELLS[String(params.body)] ?? SHELLS.full;
    return [
      { part: "Viseira", color: "c", high: 0.8, region: intersect(soft([scaled(visor, k)], 2 * k), offset(face.plate, -1.6)) },
      { part: "Número", color: "c", high: 0.8, region: write(text(params, "number"), w * k, h * k, (x - 46) * k, (y - 2) * k) },
    ];
  },
  notes: [HEAT, "Não copie pintura nem patrocínio de piloto de verdade: precisa de licença.", NO_SUPPORT],
});

// ---- Placa de prova ----

const RACES: Record<string, [label: string, draw: (w: number) => Poly[]]> = {
  cross: ["Motocross", (w) => soft([normalize([[-w * 0.36, w * 0.44], [w * 0.36, w * 0.44], [w * 0.5, w * 0.24], [w * 0.44, -w * 0.2], [w * 0.2, -w * 0.44], [-w * 0.2, -w * 0.44], [-w * 0.44, -w * 0.2], [-w * 0.5, w * 0.24]])], w * 0.05)],
  kart: ["Kart", (w) => rr(w, w * 0.86, w * 0.1)],
  bib: ["Corrida de rua", (w) => subtract(rr(w, w * 0.8, w * 0.03), [-1, 1].flatMap((sx) => [-1, 1].flatMap((sy) => circle(w * 0.035, sx * w * 0.44, sy * w * 0.345))))],
  round: ["Rali", (w) => circle(w)],
};

export const raceKeychain = flat({
  label: "Chaveiro placa de prova",
  summary: "Miniatura da placa de número: motocross, kart, rali ou corrida de rua, com nome, prova e data.",
  piece: "Chaveiro",
  icon: "", icons: MARKS,
  tint: "Branco", tints: { Branco: ["#F7F7F5", "#1D1F27", "#D6303C", "#E4E5EA"], Amarelo: ["#FFC93C", "#1D1F27", "#1D1F27", "#FFDB7D"], Preto: ["#23252D", "#FFFFFF", "#FFC93C", "#3A3D49"], Azul: ["#1F4FA8", "#FFFFFF", "#FFE08A", "#3E6BC0"], Verde: ["#2E8B57", "#FFFFFF", "#FFE08A", "#57A878"], Uva: ["#6B3FD1", "#FFFFFF", "#FFC94D", "#8A66E0"] },
  paints: ["Placa", "Nome", "Número e filete"],
  maxNames: 30, canvas: 110,
  defaults: { size: 66, number: "27" },
  line: "", lineLabel: "Prova e data",
  verso: "",
  shapeLabel: "Modalidade",
  fields: [{ kind: "text", key: "number", label: "Número", placeholder: "27", most: 5 }],
  measures: [field("size", "Tamanho", [48, 110, 1])],
  shapes: Object.fromEntries(Object.entries(RACES).map(([kind, [name, draw]]) => [kind, [name, (params): Face => {
    const w = num(params, "size");
    const plate = draw(w);
    const top = boundsOf(plate)!.maxY;
    const one = loop(plate, 0, top + 2.4);
    return { plate: one.plate, cuts: one.hole, room: [w * (kind === "cross" ? 0.56 : kind === "round" ? 0.62 : 0.82), w * 0.25, 0, -w * (kind === "round" ? 0.25 : 0.24)], line: [w * 0.6, w * 0.1, 0, w * (kind === "round" ? 0.34 : 0.33)] };
  }]])),
  inks: (_, params) => { const w = num(params, "size"); return [{ part: "Número", color: "c", high: 1, region: write(text(params, "number"), w * 0.7, w * 0.36, 0, w * (text(params, "line") ? 0.08 : 0.13)) }]; },
  notes: [HEAT, "Para a equipe inteira, cole a lista de nomes e troque o número peça por peça.", NO_SUPPORT],
});

// ---- Organizador de cabo ----

export const cableWrap = flat({
  label: "Organizador de cabo com nome",
  summary: "Enrole o cabo na cintura da peça e prenda a ponta no rasgo. O nome fica de fora, à vista.",
  piece: "Organizador",
  icon: "bolt", icons: [["Raio", "bolt"], ["Notebook", "laptop"], ["Celular", "phone"], ["Fone", "headset"], ["Câmera", "camera"], ["Videogame", "gamepad"], ["Avião", "plane"], ["Coração", "heart"], ["Só o nome", ""]],
  tint: "Carbono",
  paints: ["Organizador", "Nome", "Filete e etiqueta"],
  maxNames: 20, canvas: 130,
  defaults: { size: 74, waist: 46, kind: "CARREGADOR" },
  fields: [{ kind: "text", key: "kind", label: "O que é o cabo", hint: "Fica embaixo, por baixo do cabo enrolado. Vazio não sai.", placeholder: "CARREGADOR", most: 20 }],
  measures: [field("size", "Largura", [56, 110, 1]), field("waist", "Altura da cintura", [26, 80, 1], "46 mm guarda 2 m de cabo de celular.")],
  thick: [3, 2.4, 5],
  shapes: {
    tag: ["Etiqueta", (params) => spool(params, "rounded")],
    cloud: ["Nuvem", (params) => spool(params, "cloud")],
    oval: ["Oval", (params) => spool(params, "oval")],
  },
  inks: (_, params) => { const [W, waist] = [num(params, "size"), num(params, "waist")]; return [{ part: "Etiqueta", color: "c", high: 0.4, region: write(text(params, "kind"), W * 0.33, 6, 0, -waist / 2 - 15) }]; },
  notes: ["Passe a ponta do cabo no rasgo antes de enrolar e a outra no rasgo do outro lado quando acabar.", "Não aperte: cabo dobrado em quina quebra por dentro.", "Faça um de cada cor e você acha o cabo certo na mala sem desenrolar.", NO_SUPPORT],
});
function spool(params: Record<string, number | boolean | string>, kind: "rounded" | "cloud" | "oval"): Face {
  const [W, waist] = [num(params, "size"), num(params, "waist")];
  const H = kind === "rounded" ? 24 : 31;
  const head = plateOutline(kind, W, H);
  const body = rr(W, waist + 22, 7, 0, -(waist + 22) / 2 - 3);
  const bite = [-1, 1].flatMap((side) => rr(W * 0.56, waist, 6, side * W * 0.5, -waist / 2 - 4.5));
  const slit = [-1, 1].flatMap((side) => [...circle(4.6, side * W * 0.33, -waist - 13.5), ...[rect(side * W * 0.33 - 1.1, -waist - 30, side * W * 0.33 + 1.1, -waist - 13.5)]]);
  const plate = soft(unite(head, subtract(body, bite)), 1.2, 1);
  return { plate: moved(plate, 0, 0), cuts: slit, room: [W * (kind === "rounded" ? 0.86 : 0.7), H * 0.58, 0, kind === "cloud" ? -1.4 : 0] };
}

// ---- Coração partido do casal ----

const BREAKS = { zigzag: "Raio", puzzle: "Quebra-cabeça", wave: "Onda" } as const;
/** A linha do corte, de cima para baixo, numa altura `h`. */
function cutLine(kind: string, w: number, h: number): Point[] {
  const y = (t: number) => h * (0.62 - t * 1.24);
  if (kind === "wave") return Array.from({ length: 41 }, (_, i): Point => [Math.sin((i / 40) * Math.PI * 3) * w * 0.07, y(i / 40)]);
  if (kind === "puzzle") {
    const knob = (cy: number, side: number): Point[] => Array.from({ length: 21 }, (_, i): Point => { const a = Math.PI * 0.78 - (i / 20) * Math.PI * 1.56; return [side * (w * 0.085 + Math.cos(a) * w * 0.07), cy + Math.sin(a) * w * 0.07]; });
    return [[0, y(0)], ...knob(h * 0.12, 1), ...knob(-h * 0.17, -1), [0, y(1)]];
  }
  return [[0, y(0)], [w * 0.07, h * 0.24], [-w * 0.08, h * 0.12], [w * 0.07, -h * 0.02], [-w * 0.06, -h * 0.14], [w * 0.04, -h * 0.27], [0, y(1)]];
}

export const brokenHeart: StudioModel = {
  ...BASE,
  label: "Coração partido do casal",
  summary: "Duas metades que se encaixam e formam um coração: uma para cada um, com nome e a data dividida atrás.",
  elevation: 0.18,
  azimuth: -0.24,
  canvas: 110,
  maxNames: 12,
  presets: { size: 130, keep: () => false, own: [{ key: "names", label: "Dois nomes", objects: ({ text: value }) => coupleText(value) }] },
  defaults: {
    cut: "zigzag", verso: "DESDE 12·06·2026", trim: true, apart: 9, flip: false, size: 74, depth: 3, gap: 0.2, ...PATTERN_DEFAULTS,
    colorA: "#C3273E", colorB: "#FFFFFF", colorC: "#FFD9DF", colorD: "#F29AB6", colorP: "#D9566A",
  },
  groups: [
    {
      label: "Coração",
      open: true,
      fields: [
        { kind: "choice", key: "cut", label: "Corte", options: Object.entries(BREAKS).map(([key, label]) => ({ key, label, art: () => heartHalves(key, 46, 1.2).flat() })) },
        { kind: "text", key: "verso", label: "Recado atrás", hint: "Lê-se inteiro com as metades juntas. Vazio não sai.", placeholder: "DESDE 12·06·2026", most: 24 },
        { kind: "toggle", key: "trim", label: "Filete em volta" },
        { kind: "toggle", key: "flip", label: "Mostrar o verso", hint: "Só na tela." },
        field("apart", "Distância entre as metades", [0, 30, 1], "Só na tela."),
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorD", "colorB", "colorC"], { Paixão: ["#C3273E", "#F29AB6", "#FFFFFF", "#FFD9DF"], Noite: ["#22304F", "#D9B36C", "#FFFFFF", "#FFE9BF"], Uva: ["#6B3FD1", "#B79CF0", "#FFFFFF", "#FFE08A"], Praia: ["#2F8FE0", "#FFB347", "#FFFFFF", "#FFF3D0"], Clássico: ["#23252D", "#F4F4F2", "#C3273E", "#C9A24A"] }), color("colorA", "Metade da esquerda"), color("colorD", "Metade da direita"), color("colorB", "Nomes"), color("colorC", "Filete")] },
    { label: "Medidas", fields: [field("size", "Largura do coração", [56, 120, 1]), field("depth", "Espessura", [2, 5, 0.2]), field("gap", "Folga do encaixe", [0.1, 0.5, 0.05], "Não entra? Aumente.")] },
    patternGroup(),
  ],
  defaultDesign: (_, value) => ({ format: { kind: "bar", size: 130 }, objects: coupleText(value), border: noBorder }),
  rename: (design, name) => { const put = couple(name); let at = 0; return { ...design, objects: design.objects.map((object) => (object.kind === "text" && at < 2 && put[at] ? { ...object, text: put[at], size: fitText(put[at++], 46, 15) } : object)) }; },
  printNotes: ["Escreva os dois nomes com “&” no meio: Marina & Pedro.", "Cada metade imprime na cor dela. Uma cor só também fica bonito.", "Peça pequena: não é indicada para menores de 3 anos.", NO_SUPPORT],
  build(design0, params): Built {
    const [W, T] = [num(params, "size"), num(params, "depth")];
    const halves = heartHalves(String(params.cut), W, num(params, "gap"));
    const apart = on(params, "flip") ? -num(params, "apart") / 2 : num(params, "apart") / 2;
    const H = W * 0.92;
    const verso = write(text(params, "verso"), W * 0.72, 7, 0, H * 0.08);
    const all: Slab[][] = [];
    const warnings: string[] = [];
    let empty = true;
    const spaces = halves.map((half, side) => {
      const one = loop(half, (side ? 1 : -1) * W * 0.27, H * 0.5 + 1.4);
      const outline = subtract(one.plate, one.hole);
      return { outline, free: offset(outline, on(params, "trim") ? -3 : -1.2) };
    });
    const sideOf = (design: Design, side: number): Design => ({ ...design, objects: design.objects.filter((object) => (object.x < 0 ? 0 : 1) === side) });
    const whole = fitEach(design0, W, () => ({
      ...design0,
      objects: spaces.flatMap(({ free }, side) => {
        const mine = sideOf(design0, side);
        // Cada nome procura a altura em que cabe maior: o corte entra mais fundo numas que noutras.
        const size = boundsOf(designRegion(mine));
        if (!size) return mine.objects;
        const wide = (size.maxX - size.minX) / (size.maxY - size.minY);
        const spots = [0.2, 0.14, 0.08, 0.02, -0.04].map((t) => ({ y: H * t, ...slotIn(moved(free, 0, -H * t), wide, W * 0.2) }));
        const best = spots.reduce((one, other) => (other.h > one.h + 0.6 ? other : one));
        return filled(mine, 400, best.h * 0.94, best.x, best.y, 3).objects;
      }),
    }));
    spaces.forEach(({ outline, free }, side) => {
      const design = sideOf(whole, side);
      const drawn = designRegion(design);
      if (drawn.length) empty = false;
      const kept = intersect(drawn, free);
      if (area(subtract(drawn, kept)) > 1) warnings.push(...cutWarning(drawn, kept));
      const rim = on(params, "trim") ? subtract(subtract(offset(outline, -1.2), offset(outline, -2.2)), offset(kept, 0.6)) : [];
      const tone = side ? "d" : "a";
      all.push(clean([
        ...slate(side ? "Metade direita" : "Metade esquerda", tone, outline, T, [{ part: "Recado", color: "b", region: mirror(intersect(mirror(verso), offset(outline, -1))) }]),
        { part: "Filete", color: "c", region: rim, z0: T, z1: T + 0.6 },
        { part: "Estampa", color: "p", region: printOn(offset(outline, on(params, "trim") ? -2 : -0.4), params, kept), z0: T, z1: T + num(params, "patternHeight") },
        ...paint("Nome", kept, T, T + 0.8, design),
      ] as Slab[]));
    });
    const objects = all.map((slabs, side): BuiltObject => ({ name: side ? "Metade direita" : "Metade esquerda", slabs, turn: on(params, "flip") ? 180 : 0, shiftX: side ? apart : -apart, tray: `metade ${side}` }));
    return {
      objects,
      warnings: [...(empty ? [EMPTY] : []), ...new Set(warnings)],
      ground: -H * 0.55,
      size: { width: W + Math.abs(apart) * 2, height: H * 1.1, depth: T + 0.8 },
      largest: { width: W * 0.6, height: H * 1.1 },
      flat: all.flat(),
    };
  },
};
function heartHalves(kind: string, w: number, gap: number): Poly[][] {
  const heart = soft(fitted(iconOutline("heart"), w, w * 0.92), 1);
  const line = cutLine(kind, w, w * 0.92);
  const left = [normalize([...line, [-w, -w], [-w, w]])];
  const right = subtract([rect(-w, -w, w, w)], left);
  return [intersect(heart, offset(left, -gap / 2)), intersect(heart, offset(right, -gap / 2))].map((half) => transform(half, 1, 0, 0, 0));
}
