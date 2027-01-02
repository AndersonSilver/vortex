/** Banheiro e penteadeira: secador e chapinha, saboneteira, algodão, esmaltes, gancho de porta, barbear, estojo de escova e escadinha de perfumes. */
import { rr, soft } from "./bits";
import { crisp, sideways } from "./daily-bits";
import { offset, rect, subtract, transform, union, unite } from "./geometry";
import { circle, clean, field, NO_SUPPORT, num, on, type BuiltObject, type Slab } from "./model-kit";
import { bar, box, curl, flat, ghostField, HEAVY, holes, prop, rooted, stairs, wall, WALL_NOTE, type Arm, type Face } from "./makers";
import { standing, turnedPart } from "./models-school";
import { scallop } from "./models-partyware";
import { towel } from "./props";

const WET = "Fica na água ou no vapor: imprima em PETG. Lave com sabão de vez em quando: a ranhura das camadas junta limo.";
const PRETTY: [string, string][] = [["Só o nome", ""], ["Coração", "heart"], ["Flor", "flower"], ["Laço", "bow"], ["Estrela", "star"], ["Borboleta", "butterfly"], ["Gota", "drop"], ["Lua", "moon"]];
/** Frasco de tela: corpo, gargalo e tampa. */
export const flask = (x: number, y: number, z: number, r: number, high: number, glass: string, cap: string): BuiltObject => prop("Frasco", [turnedPart("Vidro", glass as "a", standing(crisp([[0, 1], [0.1, r - 1], [2, r], [high * 0.62, r], [high * 0.7, r * 0.5], [high * 0.72, r * 0.5]]), 40)), turnedPart("Tampa", cap as "a", standing(crisp([[high * 0.72, r * 0.62], [high, r * 0.54], [high + 0.1, 0.5]]), 32))], x, y, z);
const SHADES = ["#E5557F", "#B12A4B", "#F2A65A", "#6B3FD1", "#E9B8C6", "#2F6FB0", "#7A1F2F", "#3FA38A"];

// ---- Secador e chapinha ----

export const hairRack = wall({
  label: "Suporte de secador e chapinha",
  summary: "Dois garfos na parede: o secador num, a chapinha no outro. O nome do salão ou de quem usa fica em cima.",
  icon: "", icons: PRETTY,
  tint: "Rosa",
  paints: ["Placa", "Nome", "Filete e frase", "Braços"],
  tone: "#8C2F50",
  size: [176, 84, 7], drop: 20,
  plates: ["rounded", "ticket", "arch"],
  line: "",
  fields: [{ kind: "toggle", key: "iron", label: "Garfo da chapinha" }],
  defaults: { iron: true, dryer: 42, slim: 26, reach: 78 },
  measures: [field("dryer", "Vão do secador", [30, 48, 1], "O cabo passa no vão e a cabeça apoia nos braços."), field("slim", "Vão da chapinha", [18, 30, 1]), field("reach", "Comprimento dos braços", [50, 110, 1])],
  arms: (params, T): Arm[] => {
    const pair = (x: number, gap: number, reach: number) => [-1, 1].map((s): Arm => ({ x: x + s * (gap / 2 + 7), tang: HEAVY, side: rooted(bar(reach), T, HEAVY) }));
    return on(params, "iron") ? [...pair(-32, num(params, "dryer"), num(params, "reach")), ...pair(42, num(params, "slim"), num(params, "reach") * 0.8)] : pair(0, num(params, "dryer"), num(params, "reach"));
  },
  notes: ["Guarde só com o aparelho desligado, fora da tomada e frio: chapinha quente derrete qualquer plástico.", "PETG ou ABS, quatro paredes. Longe do box: vapor e tomada não combinam.", WALL_NOTE, NO_SUPPORT],
});

// ---- Saboneteira ----

export const soapTray = box({
  label: "Saboneteira vazada com nome",
  summary: "O sabonete fica no seco, em cima das frestas, e a água cai no fundo. A grade sai inteira para lavar.",
  piece: "Saboneteira",
  icon: "", icons: PRETTY,
  tint: "Menta", elevation: 0.62,
  paints: ["Saboneteira e grade", "Nome", "Placa"],
  defaults: { wide: 120, deep: 88, high: 26, ghost: true },
  fields: [ghostField],
  measures: [field("wide", "Comprimento", [96, 170, 1]), field("deep", "Largura", [70, 120, 1]), field("high", "Altura", [22, 40, 1])],
  plan: (params) => {
    const [W, D, high] = [num(params, "wide"), num(params, "deep"), num(params, "high")];
    const inner = rr(W - 6, D - 6, 9);
    const count = Math.floor((W - 24) / 9);
    const slits = Array.from({ length: count }, (_, i) => rr(4.4, D - 26, 2.1, (i - (count - 1) / 2) * 9, 0)).flat();
    const grate = rr(W - 6.8, D - 6.8, 8.6);
    const seat = high - 9;
    // A grade descansa em seis apoios que sobem do fundo e sai inteira para lavar.
    const rests = [-1, 0, 1].flatMap((s) => [-1, 1].flatMap((f) => rr(9, 9, 2, s * (W / 2 - 8), f * (D / 2 - 6))));
    return {
      W, D, front: high, zones: [{ region: rr(W, D, 12), top: high }],
      wells: [{ region: inner, floor: seat }, { region: subtract(inner, rests), floor: 2.2 }],
      extras: (bottom) => [{ name: "Grade", tray: "grade", lay: { y: bottom + seat + 0.1, z: 0 }, slabs: clean([
        { part: "Grade", color: "a", region: subtract(offset(grate, -0.3), slits), z0: 0, z1: 0.4 }, { part: "Grade", color: "a", region: subtract(grate, slits), z0: 0.4, z1: 3 },
      ] as Slab[]) }],
      ghosts: (bottom) => [prop("Sabonete", clean([0, 1, 2, 3, 4].map((i): Slab => ({ part: "Sabonete", color: "#F7EBDD", region: rr(W * 0.62 - Math.abs(i - 2) ** 2 * 1.4, D * 0.58 - Math.abs(i - 2) ** 2 * 1.4, 12), z0: i * 4, z1: (i + 1) * 4 }))), 0, 0, bottom + seat + 3.2)],
    };
  },
  notes: [WET, "Tire a grade e esvazie o fundo uma vez por semana.", NO_SUPPORT],
});

// ---- Algodão e cotonete ----

export const cottonBox = box({
  label: "Porta-algodão e cotonete com nome",
  summary: "Um tubo para a pilha de discos de algodão, com fenda para o dedo, e um vão para os cotonetes em pé.",
  piece: "Porta-algodão",
  icon: "", icons: PRETTY,
  tint: "Rosa",
  paints: ["Corpo", "Nome", "Placa"],
  defaults: { pad: 58, high: 78, ghost: true },
  fields: [ghostField],
  measures: [field("pad", "Diâmetro do algodão", [50, 72, 1], "O disco comum tem 57 ou 58 mm."), field("high", "Altura", [50, 120, 1])],
  plan: (params) => {
    const [d, high] = [num(params, "pad") + 3, num(params, "high")];
    const [W, D] = [d + 52, d + 7];
    const [x1, x2] = [-W / 2 + 3.4 + d / 2, W / 2 - 3.4 - 21];
    return {
      W, D, front: high,
      zones: [{ region: rr(W, D, 12), top: high }],
      wells: [{ region: circle(d, x1, 0), floor: 2.4 }, { region: rr(42, D - 7, 10, x2, 0), floor: Math.max(2.4, high - 62) }, { region: [rect(x1 - 11, 0, x1 + 11, D)], floor: 16 }],
      ghosts: (bottom) => [
        ...Array.from({ length: 9 }, (_, i) => prop(`Disco ${i}`, clean([{ part: "Disco", color: i % 2 ? "#FFFFFF" : "#F1EFEA", region: circle(d - 3, x1, 0), z0: 0, z1: 5.2 }] as Slab[]), 0, 0, bottom + 2.6 + i * 5.6)),
        ...Array.from({ length: 26 }, (_, i) => { const [x, y] = [x2 - 15 + (i % 6) * 6, -18 + Math.floor(i / 6) * 9 + (i % 2) * 3]; return prop(`Cotonete ${i}`, [turnedPart("Haste", "#DCE6F2", standing([[0, 1], [66, 1]], 8)), turnedPart("Ponta", "#FFFFFF", standing([[65, 1.2], [68, 2.4], [74, 2.3], [77, 0.4]], 12))], x, y, bottom + Math.max(2.4, high - 62) + (i % 3)); }),
      ],
    };
  },
  notes: ["Longe do respingo: algodão úmido não serve.", "Cabem uns 30 discos e um pacote de 75 cotonetes.", NO_SUPPORT],
});

// ---- Esmaltes ----

const rackHeights = (rows: number, step: number, low: number) => Array.from({ length: rows }, (_, j) => low + j * step);
export const polishRack = box({
  label: "Expositor de esmaltes com nome",
  summary: "Arquibancada para os vidrinhos, com um rebaixo para cada um. Para a penteadeira ou o balcão da manicure.",
  piece: "Expositor",
  icon: "polish", icons: [["Só o nome", ""], ["Esmalte", "polish"], ...PRETTY.slice(1)],
  tint: "Rosa",
  paints: ["Expositor", "Nome", "Placa"],
  defaults: { rows: 3, each: 32, step: 18, wide: 170, ghost: true },
  fields: [field("rows", "Degraus", [2, 4, 1], "", { unit: "" }), ghostField],
  measures: [field("each", "Diâmetro do vidro", [24, 42, 0.5], "Os comuns vão de 26 a 32 mm."), field("step", "Altura de cada degrau", [10, 30, 1]), field("wide", "Largura", [90, 240, 1])],
  plan: (params) => {
    const [d, W] = [num(params, "each") + 1, num(params, "wide")];
    const n = Math.max(1, Math.floor((W - 4) / (d + 2)));
    const pitch = (W - 2) / n;
    const steps = stairs(W, d + 4, rackHeights(num(params, "rows"), num(params, "step"), 30), { sink: 6, holes: (_, y) => holes(n, d, pitch, y) });
    return { ...steps, ghosts: (bottom) => steps.ys.flatMap((y, j) => Array.from({ length: n }, (_, i) => flask((i - (n - 1) / 2) * pitch, y, bottom + 30 + j * num(params, "step") - 6, d / 2 - 1, 66, SHADES[(i + j * 3) % SHADES.length], "#23252D"))) };
  },
  notes: ["Longe do sol e do calor: o esmalte engrossa e a peça entorta.", "É oco por baixo: usa pouco material e imprime sem suporte.", "Acetona derrete e mancha alguns plásticos. Limpe com álcool.", NO_SUPPORT],
});

// ---- Gancho de porta ----

export const doorHook = flat({
  label: "Gancho de porta com inicial",
  summary: "Passa por cima da porta, sem furo, e segura a toalha. Um para cada pessoa da casa, com a inicial ou o nome.",
  piece: "Medalhão",
  icon: "", icons: PRETTY,
  tint: "Céu",
  paints: ["Medalhão", "Nome", "Filete", "Gancho"],
  tone: "#17375E",
  maxNames: 8, canvas: 90, elevation: 0.14, azimuth: -0.6,
  defaults: { size: 54, door: 35, wide: 24, reach: 34, drop: 92, ghost: true },
  fields: [ghostField],
  measures: [field("door", "Espessura da porta", [18, 50, 0.5], "A interna comum tem 35 mm. Meça a sua."), field("size", "Tamanho do medalhão", [40, 90, 1]), field("reach", "Tamanho do gancho", [20, 50, 1]), field("drop", "Descida", [70, 140, 1]), field("wide", "Largura da haste", [16, 36, 1])],
  thick: [3, 2.4, 4],
  shapes: {
    round: ["Redondo", (params): Face => ({ plate: circle(num(params, "size")), room: [num(params, "size") * 0.72, num(params, "size") * 0.5, 0, 0] })],
    flower: ["Flor", (params): Face => ({ plate: scallop(num(params, "size"), 9), room: [num(params, "size") * 0.68, num(params, "size") * 0.46, 0, 0] })],
    square: ["Quadrado", (params): Face => ({ plate: rr(num(params, "size"), num(params, "size"), 9), room: [num(params, "size") * 0.8, num(params, "size") * 0.6, 0, 0] })],
  },
  also: ({ params, T }) => {
    const [door, reach, drop, size] = [num(params, "door"), num(params, "reach"), num(params, "drop"), num(params, "size")];
    const t = 3.2;
    const top = size / 2 + 12;
    const low = top - drop;
    const strap = union([rect(-t, low, 0, top), rect(-door - t * 2, top - t, 0, top), rect(-door - t * 2, top - 42, -door - t, top)]);
    // O gancho nasce rente às costas da haste, para não empurrar a porta.
    const foot = subtract(transform(curl(reach, 6.4), 1, 0, -1.6, low + 2), [rect(-20, -400, -t, 400)]);
    const side = subtract(subtract(soft(unite(strap, foot), 0.8, 2.4), [rect(-door - t, low - 40, -t, top - t)]), [rect(-0.02, low + 12, 60, top + 1)]);
    const panel: BuiltObject = { name: "Porta", slabs: clean([{ part: "Porta", color: "#D9CDBB", region: [rect(-size * 1.5, low - 46, size * 1.5, top - t - 0.2)], z0: -door - t, z1: -t - 0.1 }] as Slab[]) };
    return { objects: [sideways("Gancho", side, num(params, "wide"), 0, "d", "gancho")], ghosts: on(params, "ghost") ? [panel, towel(low - reach * 0.42 - 4, 3.4 + reach / 2, 104)] : [], ground: on(params, "ghost") ? low - reach * 0.42 - 110 : low - 24, size: { width: size, height: drop, depth: door + reach }, largest: { width: door + reach + 16, height: drop + 16 } };
  },
  notes: ["Cole o medalhão na haste com cola instantânea. A peça da haste imprime deitada: assim ela aguenta a toalha molhada.", "Confira a folga entre a porta e o batente: a haste tem 3,2 mm.", "PETG, cinco paredes. Até 2 kg.", NO_SUPPORT],
});

// ---- Barbear ----

export const shaveStand = box({
  label: "Suporte de barbear com nome",
  summary: "O aparelho em pé, o pincel e o pote de creme, cada um no seu lugar, com o nome na frente.",
  piece: "Suporte",
  icon: "", icons: [["Só o nome", ""], ["Estrela", "star"], ["Coroa", "crown"], ["Raio", "bolt"], ["Âncora", "ring"]],
  tint: "Carbono",
  paints: ["Suporte", "Nome", "Placa"],
  defaults: { razor: 16, brush: 34, pot: 62, ghost: true },
  fields: [ghostField],
  measures: [field("razor", "Cabo do aparelho", [9, 26, 0.5], "No ponto mais grosso."), field("brush", "Base do pincel", [22, 48, 0.5]), field("pot", "Diâmetro do pote", [30, 84, 1], "Creme, sabão ou loção.")],
  plan: (params) => {
    const [razor, brush, pot] = [num(params, "razor") + 1, num(params, "brush") + 1, num(params, "pot") + 1.4];
    const back = Math.max(razor, brush) + 8;
    const W = Math.max(108, pot + 34);
    const D = back + pot + 8;
    const yb = D / 2 - back / 2;
    const yf = -D / 2 + 4 + pot / 2;
    const [low, high] = [30, 62];
    return {
      W, D, front: low,
      zones: [{ region: rr(W, D, 8), top: low }, { region: rr(W, back, 8, 0, yb), top: high }],
      wells: [{ region: circle(pot), floor: low - 12 }, { region: circle(razor, -W * 0.26, yb), floor: high - 48 }, { region: circle(brush, W * 0.2, yb), floor: high - 14 }, { region: circle(5, -W * 0.26, yb), floor: -1 }].map((well, i) => (i ? well : { ...well, region: transform(well.region, 1, 0, 0, yf) })),
      ghosts: (bottom) => [
        prop("Aparelho", [turnedPart("Cabo", "#C9CED8", standing(crisp([[0, 2], [2, razor / 2 - 0.8], [96, razor / 2 - 1.4], [104, 3]]), 32)), ...clean([{ part: "Cabeça", color: "#D5D9E1", region: rr(43, 9, 3), z0: 104, z1: 112 }] as Slab[])], -W * 0.26, yb, bottom + high - 47.8),
        prop("Pincel", [turnedPart("Base", "#5B2A1C", standing(crisp([[0, 1], [0.1, brush / 2 - 1], [12, brush / 2 - 1.4], [26, brush * 0.3], [42, brush * 0.38], [46, brush * 0.3]]), 40)), turnedPart("Cerdas", "#E9DDC8", standing([[46, brush * 0.28], [70, brush * 0.52], [88, brush * 0.5], [96, brush * 0.28], [98, 0.5]], 40))], W * 0.2, yb, bottom + high - 13.8),
        prop("Pote", [turnedPart("Pote", "#E6E2DA", standing(crisp([[0, 1], [0.1, pot / 2 - 1], [30, pot / 2 - 1], [30.1, pot / 2 - 5]]), 48)), turnedPart("Tampa", "#23252D", standing(crisp([[30, pot / 2 - 0.6], [44, pot / 2 - 0.6], [44.1, 1]]), 48))], 0, yf, bottom + low - 11.8),
      ],
    };
  },
  notes: [WET, "O furo no fundo do vão do aparelho deixa a água sair: a lâmina seca e dura mais.", "Guarde longe de criança.", NO_SUPPORT],
});

// ---- Estojo de escova ----

export const brushCase = box({
  label: "Estojo de escova de dentes 2 em 1",
  summary: "Dois vãos no mesmo estojo: a escova e o creme pequeno, ou duas escovas. Encaixa no meio, cabe na mesa de 180 mm e respira.",
  piece: "Estojo",
  icon: "", icons: PRETTY,
  tint: "Céu", elevation: 0.24, canvas: 120, maxNames: 8,
  paints: ["Estojo e tampa", "Nome", "Placa"],
  defaults: { long: 200, bay: 20, apart: true, loose: 0.25, ghost: true },
  fields: [{ kind: "toggle", key: "apart", label: "Mostrar aberto", hint: "Só na tela." }, ghostField],
  measures: [field("long", "Comprimento por dentro", [170, 240, 1], "A escova comum tem de 18 a 20 cm."), field("bay", "Largura de cada vão", [17, 30, 0.5]), field("loose", "Folga do encaixe", [0.1, 0.6, 0.05])],
  plan: (params) => {
    const [bay, long, loose] = [num(params, "bay"), num(params, "long"), num(params, "loose")];
    const [W, D] = [bay * 2 + 10, bay + 8];
    const body = Math.round(long * 0.55);
    const outline = rr(W, D, 7);
    const neck = offset(outline, -2 - loose);
    const capLong = long - body + 2;
    const inner = offset(outline, -2);
    const cap = clean([
      { part: "Tampa", color: "a", region: subtract(offset(outline, -0.4), holes(3, 3, 10, 0)), z0: 0, z1: 0.4 },
      { part: "Tampa", color: "a", region: subtract(outline, holes(3, 3, 10, 0)), z0: 0.4, z1: 2 },
      { part: "Tampa", color: "a", region: subtract(outline, inner), z0: 2, z1: capLong },
    ] as Slab[]);
    return {
      W, D, outline, front: body - 2, tall: body - 10, spin: 90, plate: W - 12,
      zones: [{ region: outline, top: body }, { region: neck, top: body + 11 }],
      wells: [{ region: [-1, 1].flatMap((s) => rr(bay, bay, 5, s * (bay / 2 + 0.7), 0)), floor: 2 }, { region: [-1, 1].flatMap((s) => circle(4, s * (bay / 2 + 0.7), 0)), floor: -1 }],
      extras: (bottom) => [{ name: "Tampa", slabs: cap, lid: { y: bottom + body + capLong + 0.1 + (on(params, "apart") ? 62 : 0) }, tray: "tampa" }],
      ghosts: (bottom) => (on(params, "apart") ? [prop("Escova", clean([{ part: "Cabo", color: "#3FA38A", region: rr(11, 7, 3), z0: 0, z1: 150 }, { part: "Pescoço", color: "#3FA38A", region: rr(6, 5, 2.4), z0: 150, z1: 168 }, { part: "Cabeça", color: "#3FA38A", region: rr(11, 5, 2.4), z0: 168, z1: 194 }, { part: "Cerdas", color: "#FFFFFF", region: rr(9, 10, 1, 0, -7), z0: 170, z1: 192 }] as Slab[]), -(bay / 2 + 0.7), 0, bottom + 2.2)] : []),
    };
  },
  notes: ["Guarde a escova seca. Os furos nas duas pontas deixam o ar passar.", "PETG, que aguenta a umidade. Lave com água e sabão uma vez por semana.", "A tampa entra 11 mm e segura por atrito. Frouxa? Diminua a folga em 0,05.", NO_SUPPORT],
});

// ---- Perfumes ----

export const perfumeSteps = box({
  label: "Escadinha de perfumes com nome",
  summary: "Degraus largos para os frascos aparecerem todos, com uma bordinha que segura. Oca por baixo, gasta pouco.",
  piece: "Escadinha",
  icon: "", icons: PRETTY,
  tint: "Areia",
  paints: ["Escadinha", "Nome", "Placa"],
  defaults: { rows: 3, tread: 48, step: 24, wide: 172, ghost: true },
  fields: [field("rows", "Degraus", [2, 3, 1], "", { unit: "" }), ghostField],
  measures: [field("tread", "Fundura do degrau", [34, 58, 1]), field("step", "Altura de cada degrau", [12, 40, 1]), field("wide", "Largura", [110, 250, 1], "Até 176 mm cabe na mesa de 180 mm.")],
  plan: (params) => {
    const [W, tread] = [num(params, "wide"), num(params, "tread")];
    const steps = stairs(W, tread, rackHeights(num(params, "rows"), num(params, "step"), 28), { lip: 4 });
    const n = Math.floor(W / 46);
    return { ...steps, front: 32, ghosts: (bottom) => steps.ys.flatMap((y, j) => Array.from({ length: n }, (_, i) => flask((i - (n - 1) / 2) * (W / n), y + 2, bottom + 28.1 + j * num(params, "step"), 14 + ((i + j) % 3) * 2, 62 + ((i * 2 + j) % 3) * 14, ["#F0C8A0", "#E9B8C6", "#BFD8EA", "#E7D9A6", "#C9B8E8"][(i + j * 2) % 5], j % 2 ? "#C9A45C" : "#23252D"))) };
  },
  notes: ["Longe do sol: o perfume estraga e o PLA entorta.", "Cada degrau aguenta uns quatro frascos cheios. Três paredes e 15% de preenchimento bastam.", NO_SUPPORT],
});
