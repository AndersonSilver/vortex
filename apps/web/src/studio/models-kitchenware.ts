/** Cozinha e bar: alça de copo térmico, estação de tamper, etiqueta de prateleira, desfolhador, quadro de tampinhas, descanso de colher e clipe de pacote. */
import { blob, fitted, moved, rr, soft } from "./bits";
import { crisp, sideways, text } from "./daily-bits";
import { iconOutline } from "./design";
import { boundsOf, intersect, normalize, offset, rect, shape, strokeLines, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, field, listed, NO_SUPPORT, num, on, type BuiltObject, type Params, type Slab } from "./model-kit";
import { box, flat, ghostField, prop, type Face, type Ink } from "./makers";
import { loop } from "./models-tags";
import { standing, turnedPart } from "./models-school";
import { plateOutline } from "./plates";
import { paperBag } from "./props";
import { UPPER, write } from "./school-bits";

const COOK: [string, string][] = [["Só o nome", ""], ["Xícara", "coffee"], ["Chapéu de chef", "chefhat"], ["Coração", "heart"], ["Folha", "leaf"], ["Estrela", "star"], ["Morango", "strawberry"], ["Cenoura", "carrot"]];
const WASH = "Lave à mão, com água morna. Plástico impresso tem ranhura: não vai à lava-louças.";

// ---- Alça de copo térmico ----

export const tumblerHandle = flat({
  label: "Alça de copo térmico com nome",
  summary: "Alça com o nome no cabo e dois aros que abraçam o copo. Você dá as medidas do seu, de 590 ml a 1,2 litro.",
  piece: "Alça",
  icon: "", icons: [["Só o nome", ""], ["Estrela", "star"], ["Coração", "heart"], ["Raio", "bolt"], ["Coroa", "crown"]],
  tint: "Carbono",
  paints: ["Alça e aros", "Nome", "Filete"],
  canvas: 180, maxNames: 4, elevation: 0.24, azimuth: -0.5,
  defaults: { top: 98, low: 84, apart: 78, wide: 24, gap: 42, loose: 0.6, ghost: true },
  fields: [ghostField],
  measures: [
    field("top", "Diâmetro do copo no aro de cima", [60, 115, 0.5], "Meça com um barbante em volta e divida por 3,14."),
    field("low", "Diâmetro do copo no aro de baixo", [55, 112, 0.5], "O aro para onde o copo engrossa: o de baixo é menor."),
    field("apart", "Distância entre os aros", [50, 120, 1]),
    field("gap", "Vão para a mão", [32, 60, 1]),
    field("wide", "Largura do cabo", [18, 32, 1]),
    field("loose", "Folga do aro", [0.2, 2, 0.1]),
  ],
  thick: [12, 9, 16],
  shapes: { round: ["Arredondada", (params) => grip(params, 16)], square: ["Reta", (params) => grip(params, 5)] },
  also: ({ params, T, face }) => {
    const apart = num(params, "apart");
    const b = boundsOf(face.plate)!;
    const objects = ([["top", 1], ["low", -1]] as const).map(([key, s]): BuiltObject => {
      const r = (num(params, key) + num(params, "loose")) / 2;
      const wall = 3.2;
      // O aro deita na mesa; a lingueta da alça entra de cima no rasgo dele.
      const body = subtract(unite(circle(r * 2 + wall * 2), [rect(r - 1, -T / 2 - 4, r + 13, T / 2 + 4)]), union([...circle(r * 2), rect(r + 2.4 - 0.25, -T / 2 - 0.3, r + 2.4 + 4.3, T / 2 + 0.3), rect(r + 2.4 + 3.8, -3.3, r + 14, 3.3)]));
      const y = s * (apart / 2);
      return { name: s > 0 ? "Aro de cima" : "Aro de baixo", lay: { y: y - 7, z: T / 2 }, shiftX: b.minX - r - 2.4, tray: "aros", slabs: clean([
        { part: "Aro", color: "a", region: offset(body, -0.3), z0: 0, z1: 0.4 },
        { part: "Aro", color: "a", region: body, z0: 0.4, z1: 13.6 },
        { part: "Aro", color: "a", region: offset(body, -0.3), z0: 13.6, z1: 14 },
      ] as Slab[]) };
    });
    const [r1, r0] = [num(params, "top") / 2, num(params, "low") / 2];
    const k = (r1 - r0) / apart;
    const low = -apart / 2 - 62;
    const cup: BuiltObject = { name: "Copo", lay: { y: low, z: T / 2 }, shiftX: b.minX - r1 - 2.4, slabs: [turnedPart("Copo", "#C9CED8", standing(crisp([[0, 1], [0.1, r0 - 8], [36, r0 - 7], [48, r0 - 1.6], [62, r0 - 0.8], [62 + apart, r1 - 0.4], [62 + apart + 36, r1 + k * 36]]), 64)), turnedPart("Tampa", "#3A3E4B", standing(crisp([[98 + apart, r1 + k * 36], [106 + apart, r1 + k * 36], [106.1 + apart, 1]]), 64))] };
    return { objects, ghosts: on(params, "ghost") ? [cup] : [], ground: on(params, "ghost") ? low : b.minY, size: { width: r1 * 2 + b.maxX - b.minX, height: apart + 30, depth: r1 * 2 }, largest: { width: Math.max(r1 * 2 + 20, b.maxX - b.minX), height: b.maxY - b.minY }, warnings: num(params, "low") > num(params, "top") ? ["O aro de baixo está maior que o de cima: o copo passa direto. Confira as medidas."] : [] };
  },
  notes: ["Cole os dois aros na alça com uma gota de cola instantânea depois de provar no copo.", "PETG, 5 paredes: o copo cheio pesa mais de 1 kg. PLA racha com o tempo.", "Meça o seu copo: o aro para onde ele engrossa, sem forçar.", NO_SUPPORT],
});
/** A alça de lado: cabo na vertical, duas pontes e, no fim de cada uma, a lingueta que entra no aro. */
function grip(params: Params, r: number): Face {
  const [apart, gap, wide] = [num(params, "apart"), num(params, "gap"), num(params, "wide")];
  const H = apart + 26;
  const W = gap + wide;
  const outer = rr(W + 20, H, r + 8, W / 2 - 6, 0);
  const inner = rr(gap, apart - 16, Math.min(r, gap / 2 - 1), gap / 2 + 4, 0);
  const body = intersect(subtract(outer, inner), [rect(4, -H, W + 40, H)]);
  const arms = [1, -1].map((s) => rect(3.6, s * (apart / 2) - 7, 14, s * (apart / 2) + 7));
  const plate = soft(unite(body, arms), 0.6, 1.6);
  const x = 4 + gap + (boundsOf(plate)!.maxX - 4 - gap) / 2;
  return { plate, room: [boundsOf(plate)!.maxX - 4 - gap - 7, Math.min(apart - 6, 90), x, 0], spin: -90 };
}

// ---- Estação de tamper ----

export const tamperStation = box({
  label: "Estação de tamper e distribuidor",
  summary: "Um lugar para o tamper, o distribuidor e o porta-filtro da máquina de espresso, com o nome na frente.",
  piece: "Estação",
  icon: "coffee", icons: COOK,
  tint: "Oficina",
  paints: ["Estação", "Nome", "Placa"],
  defaults: { bean: 58.4, tools: 2, holder: false, deep: 16, high: 34, ghost: true },
  fields: [field("tools", "Peças redondas", [1, 3, 1], "Tamper, distribuidor e peneira.", { unit: "" }), { kind: "toggle", key: "holder", label: "Apoio do porta-filtro" }, ghostField],
  measures: [field("bean", "Diâmetro da peça", [49, 60, 0.1], "51, 53, 54 ou 58 mm, conforme a máquina. Meça a sua."), field("deep", "Quanto ela desce", [8, 24, 1]), field("high", "Altura", [28, 50, 1])],
  plan: (params) => {
    const d = num(params, "bean") + 1;
    const count = num(params, "tools") + (on(params, "holder") ? 1 : 0);
    const pitch = d + 5;
    const W = Math.max(96, pitch * count + 7);
    const D = d + 16;
    const high = num(params, "high");
    const xs = Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * pitch);
    const well = (x: number) => circle(d, x, 1);
    const neck = on(params, "holder") ? [rect(xs[count - 1] - 15, -D, xs[count - 1] + 15, 1)] : [];
    return {
      W, D, zones: [{ region: rr(W, D, 7), top: high }],
      wells: [{ region: xs.flatMap(well), floor: high - num(params, "deep") }, { region: neck, floor: Math.max(high - 12, high - num(params, "deep")) }, { region: xs.flatMap((x) => circle(d - 16, x, 1)), floor: 2 }],
      front: on(params, "holder") ? Math.max(20, high - 12) : high,
      warnings: high < 33 && on(params, "holder") ? ["Com menos de 33 mm de altura a placa do nome fica baixa."] : [],
      ghosts: (bottom) => xs.map((x, i) => {
        const z = bottom + high - num(params, "deep");
        if (on(params, "holder") && i === count - 1) return prop("Porta-filtro", [turnedPart("Cesto", "#C9CED8", standing(crisp([[0, 1], [0.1, d / 2 - 4], [24, d / 2 - 1.5], [24.1, d / 2 + 3], [32, d / 2 + 3], [32.1, d / 2 - 3]]), 56)), ...clean([{ part: "Cabo", color: "#2B2D36", region: rr(17, 96, 7, 0, -d / 2 - 44), z0: 13, z1: 29 }] as Slab[])], x, 1, z);
        return prop(`Tamper ${i}`, [turnedPart("Base", "#D5D9E1", standing(crisp([[0, 1], [0.1, d / 2 - 0.8], [22, d / 2 - 0.8], [22.1, 1]]), 56)), turnedPart("Cabo", i ? "#B98A55" : "#2B2D36", standing([[22, 9], [34, 8], [52, 15], [68, 15], [74, 9], [75, 0.5]], 40))], x, 1, z);
      }),
    };
  },
  notes: ["Feltro fino no fundo dos vãos evita risco na base do tamper.", "Meça a sua peça: máquinas da mesma marca usam tamanhos diferentes.", NO_SUPPORT],
});

// ---- Etiqueta de prateleira ----

export const shelfLabel = flat({
  label: "Etiquetas clipe de prateleira",
  summary: "Uma etiqueta para cada item da lista, com um clipe que morde a borda da prateleira. Despensa, loja e armário.",
  piece: "Etiqueta",
  icon: "", icons: [["Só o texto", ""], ...COOK.slice(1)],
  tint: "Branco",
  paints: ["Etiqueta", "Texto", "Filete e linha", "Clipe"],
  tone: "#7A4FD0",
  canvas: 120, maxNames: 20, elevation: 0.26, azimuth: -0.5,
  defaults: { size: 74, high: 24, shelf: 18, bite: 26 },
  line: "",
  measures: [field("size", "Largura", [44, 140, 1]), field("high", "Altura", [18, 50, 1]), field("shelf", "Espessura da prateleira", [2, 40, 0.5], "MDF comum tem 15 ou 18 mm; vidro, 6 ou 8."), field("bite", "Quanto o clipe entra", [14, 44, 1])],
  thick: [2, 1.6, 3],
  shapes: Object.fromEntries((["rounded", "ticket", "oval"] as const).map((kind) => [kind, [{ rounded: "Reta", ticket: "Ingresso", oval: "Oval" }[kind], (params): Face => { const [W, H] = [num(params, "size"), num(params, "high")]; return { plate: plateOutline(kind, W, H), room: [W * (kind === "oval" ? 0.72 : 0.86), H * 0.7, 0, 0] }; }]])),
  also: ({ params, T }) => {
    const [shelf, bite, W] = [num(params, "shelf"), num(params, "bite"), num(params, "size")];
    const w = Math.min(34, W - 10);
    const t = 2.6;
    // De lado: x sai da prateleira, y sobe. As duas pernas fecham 0,8 mm para morder.
    const half = shelf / 2;
    const side = soft(union([rect(-t, -half - t, 0, half + t), normalize([[-t, half], [-t, half + t], [-bite, half + t - 0.9], [-bite - 2, half + 1.8], [-bite, half - 0.9]]), normalize([[-t, -half], [-bite, -half + 0.9], [-bite - 2, -half - 1.8], [-bite, -half - t + 0.9], [-t, -half - t]])]), 0.5, 0.8);
    const shifted = transform(side, 1, 0, 0, 0);
    const clip = sideways("Clipe", shifted, w, 0, "d", "clipe");
    const board: BuiltObject = { name: "Prateleira", slabs: clean([{ part: "Prateleira", color: "#B98A55", region: [rect(-W * 0.8, -half + 0.05, W * 0.8, half - 0.05)], z0: -70, z1: -t - 0.05 }] as Slab[]) };
    return { objects: [clip], ghosts: [board], ground: -half - t - 2, size: { width: W, height: Math.max(num(params, "high"), shelf + t * 2), depth: bite + T }, largest: { width: W, height: num(params, "high") } };
  },
  notes: ["A etiqueta cola na frente do clipe com fita dupla face ou uma gota de cola: assim você troca o texto sem trocar o clipe.", "Cole a lista da despensa em “Vários nomes de uma vez”: arroz, feijão, café, macarrão.", "Meça a prateleira com paquímetro ou régua. Ficou solto? Diminua 0,5 mm.", NO_SUPPORT],
});

// ---- Desfolhador ----

export const herbStripper = flat({
  label: "Desfolhador de ervas com nome",
  summary: "Passe o ramo no furo e puxe: as folhas ficam, o talo sai. Sete tamanhos, do tomilho à couve.",
  piece: "Desfolhador",
  icon: "", icons: [["Só o nome", ""], ["Folha", "leaf"], ["Coração", "heart"], ["Chapéu de chef", "chefhat"]],
  tint: "Folha",
  paints: ["Desfolhador", "Nome", "Filete"],
  canvas: 180, maxNames: 10,
  defaults: { size: 150 },
  measures: [field("size", "Comprimento", [110, 176, 1])],
  thick: [3, 2.4, 4],
  shapes: {
    leaf: ["Folha", (params) => stripper(params, "leaf")],
    bar: ["Reta", (params) => stripper(params, "bar")],
    fish: ["Peixe", (params) => stripper(params, "fish")],
  },
  notes: ["Puxe o ramo pela ponta mais grossa, no menor furo em que o talo passa.", "Use PETG ou filamento próprio para contato com alimento.", WASH, NO_SUPPORT],
});
function stripper(params: Params, kind: string): Face {
  const L = num(params, "size");
  const H = L * (kind === "bar" ? 0.3 : 0.4);
  const plate = kind === "bar" ? rr(L, H, H * 0.3) : kind === "fish"
    ? soft(unite([blob([[L * 0.5, 0], [L * 0.5, 0], [L * 0.3, H * 0.42], [0, H * 0.5], [-L * 0.3, H * 0.16], [-L * 0.3, -H * 0.16], [0, -H * 0.5], [L * 0.3, -H * 0.42]])], [normalize([[-L * 0.26, 0], [-L * 0.5, H * 0.46], [-L * 0.43, 0], [-L * 0.5, -H * 0.46]])]), 2, 4)
    : [blob([[L * 0.5, 0], [L * 0.5, 0], [L * 0.24, H * 0.46], [-L * 0.14, H * 0.46], [-L * 0.38, H * 0.16], [-L * 0.5, H * 0.07], [-L * 0.5, -H * 0.07], [-L * 0.38, -H * 0.16], [-L * 0.14, -H * 0.46], [L * 0.24, -H * 0.46]])];
  const sizes = [1.8, 2.6, 3.4, 4.4, 5.6, 7, 9];
  const span = L * (kind === "bar" ? 0.8 : kind === "fish" ? 0.44 : 0.5);
  const x0 = kind === "fish" ? -L * 0.16 : kind === "leaf" ? -L * 0.26 : -span / 2;
  const y = (x: number) => -H * (kind === "bar" ? 0.26 : 0.27) + (kind === "bar" ? 0 : 0.0016 * (x - x0 - span / 2) ** 2);
  const total = sizes.reduce((sum, d) => sum + d, 0);
  const pad = (span - total) / (sizes.length - 1);
  let at = x0;
  // Gota: o lado estreito é o que raspa a folha.
  const drops = sizes.flatMap((d) => { const x = at + d / 2; at += d + pad; return unite(circle(d, x, y(x)), [normalize([[x - d * 0.44, y(x) + d * 0.22], [x + d * 0.44, y(x) + d * 0.22], [x + 0.35, y(x) + d * 1.05], [x - 0.35, y(x) + d * 1.05]])]); });
  const hang = kind === "fish" ? circle(4, L * 0.33, H * 0.1) : circle(5, kind === "bar" ? L * 0.44 : -L * 0.42, kind === "bar" ? H * 0.24 : 0);
  return { plate, cuts: [...drops, ...hang], room: [L * (kind === "bar" ? 0.74 : 0.5), H * 0.34, kind === "fish" ? L * 0.04 : kind === "leaf" ? L * 0.04 : -L * 0.03, H * 0.16] };
}

// ---- Quadro de tampinhas ----

export const capBoard = flat({
  label: "Quadro de tampinhas com nome",
  summary: "A coleção de tampinhas de garrafa vira quadro: cada uma encaixa no seu lugar, no formato que você escolher.",
  piece: "Quadro",
  icon: "", icons: [["Só o nome", ""], ["Estrela", "star"], ["Coração", "heart"], ["Raio", "bolt"], ["Coroa", "crown"]],
  tint: "Carbono",
  paints: ["Quadro", "Nome", "Filete"],
  canvas: 180, maxNames: 2,
  defaults: { size: 174, cap: 32.4, deep: 4.6, ghost: true },
  fields: [ghostField],
  measures: [field("size", "Tamanho", [110, 250, 1], "Até 176 mm cabe na mesa de 180 mm."), field("cap", "Diâmetro da tampinha", [26, 34, 0.1], "A de garrafa comum tem perto de 32 mm na borda. Meça a sua."), field("deep", "Quanto ela entra", [3, 6, 0.2])],
  thick: [6.4, 5, 9],
  shapes: {
    square: ["Quadrado", (params) => capFace(rr(num(params, "size"), num(params, "size"), 8), params)],
    heart: ["Coração", (params) => capFace(soft(fitted(shape("heart"), num(params, "size"), num(params, "size") * 0.98), 4), params)],
    round: ["Redondo", (params) => capFace(circle(num(params, "size")), params)],
    mug: ["Caneca", (params) => { const W = num(params, "size"); return capFace(soft(unite(rr(W * 0.74, W * 0.98, 9, -W * 0.13), subtract(rr(W * 0.42, W * 0.56, W * 0.12, W * 0.25, 0), rr(W * 0.22, W * 0.34, W * 0.06, W * 0.27, 0))), 2, 3), params, W * 0.74, -W * 0.13); }],
  },
  sunk: (face, params) => ({ region: capSpots(face.plate, face.room, num(params, "cap")).flatMap(([x, y]) => circle(num(params, "cap"), x, y)), deep: num(params, "deep") }),
  also: ({ params, T, face }) => {
    const spots = capSpots(face.plate, face.room, num(params, "cap"));
    const tones = ["#C3273E", "#1F4FA8", "#2FA36B", "#FFC93C", "#F4F4F2", "#F2762E", "#23252D"];
    const floor = T - num(params, "deep");
    return {
      ghosts: on(params, "ghost") ? [{ name: "Tampinhas", slabs: clean(spots.filter((_, i) => i % 7 !== 5).flatMap(([x, y], i): Slab[] => [
        { part: `Tampinha ${i}`, color: tones[(i * 3) % 7] as "a", region: union(Array.from({ length: 21 }, (_, n) => circle(4, x + Math.cos((n / 21) * Math.PI * 2) * 13.8, y + Math.sin((n / 21) * Math.PI * 2) * 13.8)).flat().concat(circle(28, x, y))), z0: floor, z1: floor + 3 },
        { part: `Topo ${i}`, color: tones[(i * 3) % 7] as "a", region: circle(26.6, x, y), z0: floor + 3, z1: floor + 5.8 },
        { part: `Marca ${i}`, color: tones[(i * 3 + 4) % 7] as "a", region: fitted(iconOutline(["star", "crown", "leaf", "bolt"][i % 4]), 14, 14, x, y), z0: floor + 5.8, z1: floor + 6 },
      ])) }] : [],
      notes: [`Cabem ${spots.length} tampinhas.`],
    };
  },
  notes: ["A tampinha entra por pressão. Frouxa? Uma gota de cola quente atrás resolve.", "Marca estampada na tampinha é da marca: o quadro é seu, mas não use logotipo no desenho de uma peça para vender.", NO_SUPPORT],
});
/** Fila por fila, cada trecho livre recebe quantas couberem, centradas. Tenta várias alturas e fica com a que rende mais. */
function capSpots(plate: Poly[], [rw, rh, rx, ry]: Face["room"], d: number): Point[] {
  const free = offset(subtract(plate, [rect(rx - rw / 2 - 2, ry - rh / 2 - 1, rx + rw / 2 + 2, ry + rh / 2 + 1)]), -d / 2 - 2.6);
  const b = boundsOf(free);
  if (!b) return [];
  const pitch = d + 1.8;
  const fill = (from: number): Point[] => {
    const out: Point[] = [];
    for (let y = b.maxY - 0.1 - from; y >= b.minY; ) {
      const spans = intersect([rect(b.minX - 1, y - 0.05, b.maxX + 1, y + 0.05)], free).map((poly) => boundsOf([poly])!).sort((one, other) => one.minX - other.minX);
      let last = -Infinity;
      const found = spans.flatMap(({ minX, maxX }) => {
        const left = Math.max(minX, last + pitch);
        const n = maxX < left ? 0 : Math.floor((maxX - left) / pitch) + 1;
        const start = (left + maxX) / 2 - ((n - 1) * pitch) / 2;
        if (n) last = start + (n - 1) * pitch;
        return Array.from({ length: n }, (_, i): Point => [start + i * pitch, y]);
      });
      out.push(...found);
      y -= found.length ? pitch : 2;
    }
    return out;
  };
  return Array.from({ length: 12 }, (_, i) => fill((i * pitch) / 12)).reduce((one, other) => (other.length > one.length ? other : one));
}
function capFace(plate: Poly[], params: Params, wide = num(params, "size"), cx = 0): Face {
  const S = num(params, "size");
  const b = boundsOf(plate)!;
  const heart = params.body === "heart" || params.body === "round";
  const room: Face["room"] = heart ? [S * 0.62, S * 0.13, cx, params.body === "heart" ? S * 0.16 : 0] : [wide * 0.84, S * 0.13, cx, b.minY + S * 0.1];
  return { plate, room };
}

// ---- Descanso de colher ----

export const spoonRest = flat({
  label: "Descanso de colher com nome",
  summary: "Prato raso que segura a colher suja ao lado do fogão, com apoio para até três cabos e o nome no fundo.",
  piece: "Descanso",
  icon: "", icons: COOK,
  tint: "Coral",
  paints: ["Descanso", "Nome", "Frase"],
  canvas: 160, maxNames: 4, elevation: 0.9, azimuth: -0.3,
  defaults: { size: 130, rim: 9, slots: 2, ghost: false },
  line: "", trim: false,
  fields: [field("slots", "Apoios de cabo", [1, 3, 1], "", { unit: "" }), ghostField],
  measures: [field("size", "Comprimento", [100, 175, 1]), field("rim", "Altura da borda", [6, 16, 0.5])],
  thick: [1.8, 1.4, 3],
  shapes: {
    spoon: ["Colher", (params) => { const L = num(params, "size"); return { plate: [blob([[-L * 0.5, 0], [-L * 0.34, L * 0.27], [0, L * 0.31], [L * 0.24, L * 0.2], [L * 0.5, L * 0.16], [L * 0.5, L * 0.16], [L * 0.5, -L * 0.16], [L * 0.5, -L * 0.16], [L * 0.24, -L * 0.2], [0, -L * 0.31], [-L * 0.34, -L * 0.27]])], room: [L * 0.56, L * 0.28, -L * 0.1, 0] }; }],
    round: ["Redondo", (params) => { const L = num(params, "size"); return { plate: circle(L * 0.9), room: [L * 0.6, L * 0.3, 0, 0] }; }],
    leaf: ["Folha", (params) => { const L = num(params, "size"); return { plate: [blob([[-L * 0.5, 0], [-L * 0.5, 0], [-L * 0.22, L * 0.28], [L * 0.14, L * 0.3], [L * 0.4, L * 0.18], [L * 0.5, L * 0.1], [L * 0.5, L * 0.1], [L * 0.5, -L * 0.1], [L * 0.5, -L * 0.1], [L * 0.4, -L * 0.18], [L * 0.14, -L * 0.3], [-L * 0.22, -L * 0.28]])], room: [L * 0.54, L * 0.26, -L * 0.03, 0] }; }],
    cloud: ["Nuvem", (params) => { const L = num(params, "size"); return { plate: plateOutline("cloud", L, L * 0.66), room: [L * 0.64, L * 0.26, 0, -L * 0.06] }; }],
  },
  also: ({ params, T, outline }) => {
    const rim = num(params, "rim");
    const b = boundsOf(outline)!;
    const wall = subtract(outline, offset(outline, -2));
    const slots = num(params, "slots");
    const ys = Array.from({ length: slots }, (_, i) => (i - (slots - 1) / 2) * Math.min(17, (num(params, "size") * 0.3) / slots));
    const bite = (d: number) => ys.map((y) => rect(b.maxX - (b.maxX - b.minX) * 0.1, y - d / 2, b.maxX + 20, y + d / 2));
    const steps = [0, 1, 2, 3].map((i): Slab => ({ part: "Borda", color: "a", region: subtract(wall, bite(5 + i * 1.7)), z0: T + (rim * (i + 2)) / 6, z1: T + (rim * (i + 3)) / 6 - (i === 3 ? 0.4 : 0) }));
    const spoon = (y: number, i: number): BuiltObject => ({ name: `Colher ${i}`, slabs: clean([{ part: "Colher", color: i % 2 ? "#3A3E4B" : "#B98A55", region: unite([blob([[-34, 0], [-22, 13], [2, 11], [12, 0], [2, -11], [-22, -13]])], [rect(4, -3.4, 130, 3.4)]).map((poly) => ({ ...poly, outer: poly.outer.map(([x, py]): Point => [x + b.minX * 0.2, py + y]) })), z0: T + rim * 0.34 + 1, z1: T + rim * 0.34 + 6 }] as Slab[]) });
    return {
      slabs: [{ part: "Borda", color: "a", region: wall, z0: T, z1: T + rim / 3 }, ...steps, { part: "Borda", color: "a", region: subtract(subtract(offset(outline, -0.4), offset(outline, -1.6)), bite(10.1)), z0: T + rim - 0.4, z1: T + rim }],
      ghosts: on(params, "ghost") ? [spoon(ys[0], 0)] : [],
    };
  },
  notes: ["Colher quente amolece o PLA: use PETG e espere uns segundos antes de apoiar.", WASH, NO_SUPPORT],
});

// ---- Clipe de pacote ----

export const bagSeal = flat({
  label: "Clipe de pacote com nome do alimento",
  summary: "Canaleta e vareta que fecham o pacote de ponta a ponta, com a etiqueta do que tem dentro e a validade.",
  piece: "Canaleta",
  icon: "", icons: COOK,
  tint: "Menta",
  paints: ["Clipe", "Nome", "Frase e filete", "Vareta"],
  tone: "#17544A",
  canvas: 180, maxNames: 12, elevation: 0.46,
  defaults: { size: 120, apart: false, tight: 0, ghost: true },
  line: "",
  lineLabel: "Validade ou frase",
  fields: [{ kind: "toggle", key: "apart", label: "Mostrar aberto", hint: "Só na tela." }, ghostField],
  measures: [field("size", "Largura do pacote", [70, 172, 1], "Café de 500 g: 110 mm. Arroz de 5 kg: 170 mm ou mais."), field("tight", "Aperto", [-0.4, 0.6, 0.1], "Escapa? Aumente. Não entra? Diminua.")],
  thick: [2.2, 1.8, 3],
  shapes: { rounded: ["Reta", (params) => sealFace(params, "rounded")], cloud: ["Nuvem", (params) => sealFace(params, "cloud")], ticket: ["Ingresso", (params) => sealFace(params, "ticket")] },
  also: ({ params, T }) => {
    const L = num(params, "size") + 8;
    const tight = num(params, "tight");
    // Canal de boca estreita: 7 mm por dentro, 5 na boca. A vareta entra de cima, por cima do plástico.
    const wallAt = (half: number) => [rect(-L / 2, half, L / 2, 6.4), rect(-L / 2, -6.4, L / 2, -half)];
    const channel = [3.2, 3.5, 3.5, 3.3, 2.9, 2.6, 2.6, 2.8, 3.1].map((half, i): Slab => ({ part: "Canaleta", color: "a", region: wallAt(half - (i > 3 && i < 7 ? tight * 0.2 : 0)), z0: T + i * 0.85, z1: T + (i + 1) * 0.85 }));
    const shape0 = [2, 2.7, 3, 3, 2.7, 2].map((half, i): Slab => ({ part: "Vareta", color: "d", region: rr(L - 1, (half + tight * 0.3) * 2, 1.2), z0: i * 0.95, z1: (i + 1) * 0.95 }));
    const grip = rr(16, 15, 4, L / 2 + 3, 0);
    const open = on(params, "apart");
    const rod: BuiltObject = { name: "Vareta", tray: "vareta", slabs: clean([{ part: "Vareta", color: "d", region: offset(grip, -0.3), z0: 0, z1: 0.4 }, { part: "Vareta", color: "d", region: grip, z0: 0.4, z1: 2.85 }, ...shape0] as Slab[]), shiftZ: open ? T + 20 : T + 1 };
    const show = on(params, "ghost");
    const bag = paperBag(num(params, "size") - 3, 9, 168);
    return { slabs: channel, objects: [rod], ghosts: show ? [bag] : [], ...(show ? { ground: 9 - 168 } : {}), size: { width: L + 12, height: 44, depth: T + 8 }, largest: { width: L + 12, height: 44 } };
  },
  notes: ["Dobre a boca do pacote duas vezes, encaixe na canaleta e aperte a vareta por cima, de uma ponta à outra.", "PETG abre e fecha mais vezes sem trincar que PLA.", "Cole a lista da despensa e baixe todos: café, açúcar, farinha, ração.", NO_SUPPORT],
});
function sealFace(params: Params, kind: "rounded" | "cloud" | "ticket"): Face {
  const L = num(params, "size") + 8;
  const w = Math.min(L - 6, 104);
  const h = kind === "cloud" ? 42 : 28;
  const y = -6 - h / 2;
  const plate = soft(unite(rr(L, 12.8, 2), [...moved(plateOutline(kind, w, h + 6), 0, y), rect(-w * 0.34, -14, w * 0.34, 0)]), 0.4, 2);
  return { plate, room: [w * (kind === "cloud" ? 0.66 : 0.84), h * (kind === "cloud" ? 0.52 : 0.7), 0, y - 2] };
}
export { COOK, WASH };
