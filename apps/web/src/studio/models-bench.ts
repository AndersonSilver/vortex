/** Hobby, oficina e mesa: fio, tintas, costura, violão, bordado, capo, celular, relógio, notebook, cabos, ferramentas, bits e pilhas. */
import { rr, soft } from "./bits";
import { crisp, sideways } from "./daily-bits";
import { intersect, normalize, offset, rect, strokeLines, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { circle, clean, field, listed, NO_SUPPORT, num, on, type BuiltObject, type Params, type Slab } from "./model-kit";
import { bar, box, can, curl, flat, ghostField, HEAVY, holes, hoop, LIGHT, prop, rooted, stairs, wall, WALL_NOTE, type Arm, type Face } from "./makers";
import { scallop } from "./models-partyware";
import { standing, turnedPart } from "./models-school";
import { plateOutline } from "./plates";
import { write } from "./school-bits";

const CRAFT: [string, string][] = [["Só o nome", ""], ["Coração", "heart"], ["Flor", "flower"], ["Tesoura", "scissors"], ["Estrela", "star"], ["Borboleta", "butterfly"], ["Gato", "cat"]];
const MUSIC: [string, string][] = [["Só o nome", ""], ["Violão", "guitar"], ["Nota", "note"], ["Raio", "bolt"], ["Estrela", "star"], ["Caveira", "skull"], ["Coração", "heart"]];
const SHOP: [string, string][] = [["Só o nome", ""], ["Chave", "wrench"], ["Raio", "bolt"], ["Casa", "house"], ["Carro", "car"], ["Estrela", "star"], ["Caveira", "skull"]];
const DESK: [string, string][] = [["Só o nome", ""], ["Raio", "bolt"], ["Notebook", "laptop"], ["Videogame", "gamepad"], ["Estrela", "star"], ["Coração", "heart"], ["Café", "coffee"]];

// ---- Tigela de fio ----

export const yarnBowl = can({
  label: "Tigela de fio para tricô e crochê",
  summary: "O novelo gira dentro e o fio sai pela fenda em curva, sem pular nem embolar. Com o nome de quem tece.",
  piece: "Tigela",
  icon: "", icons: CRAFT,
  tint: "Rosa", elevation: 0.46, azimuth: 0.6,
  paints: ["Tigela", "Nome", "Placa"],
  defaults: { dia: 134, high: 84, slot: 5, ghost: true },
  fields: [ghostField],
  measures: [field("dia", "Diâmetro", [100, 172, 1], "134 mm guarda um novelo de 100 g."), field("high", "Altura", [60, 120, 1]), field("slot", "Largura da fenda", [3, 9, 0.5])],
  can: (params) => {
    const [R, high, w] = [num(params, "dia") / 2, num(params, "high"), num(params, "slot")];
    const t = 2.6;
    // A fenda desce reta da borda e vira numa diagonal de 45 graus: prende o fio e imprime sem ponte.
    const low = high * 0.38;
    const knee = high * 0.74;
    const ease = 14;
    const shift = (z: number) => { const u = Math.max(0, knee - z); return u < ease ? (u * u) / (2 * ease) : u - ease / 2; };
    const slope = (z: number) => Math.min(1, Math.max(0, knee - z) / ease);
    const cut = (z: number): Poly[] => {
      if (z < low) return [];
      const round = Math.min(1, Math.sqrt(Math.max(0, 1 - Math.max(0, 1 - (z - low) / (w / 2)) ** 2)) + 0.05);
      const wide = w * Math.hypot(1, slope(z)) * round;
      return transform([rect(R - 8, -wide / 2, R + 4, wide / 2)], 1, -28 + (shift(z) / R) * (180 / Math.PI), 0, 0);
    };
    const steps = Math.round((knee - low) / 0.8);
    const levels = [3, ...Array.from({ length: steps + 1 }, (_, i) => low + ((knee - low) * i) / steps), high - 0.6, high];
    return {
      R, from: 4, to: Math.min(high, 46), top: high, plate: Math.min(92, R * 1.3),
      slabs: [
        { part: "Tigela", color: "a", region: circle(R * 2 - 1.6), z0: 0, z1: 0.8 },
        { part: "Tigela", color: "a", region: circle(R * 2), z0: 0.8, z1: 3 },
        ...levels.slice(1).map((z, i): Slab => { const mid = (z + levels[i]) / 2; const last = i === levels.length - 2; return { part: "Tigela", color: "a", region: subtract(hoop(R - (last ? 0.4 : 0), R - t + (last ? 0.4 : 0)), cut(mid)), z0: levels[i], z1: z }; }),
      ] as Slab[],
      ghosts: (bottom) => [{ name: "Novelo", lay: { y: bottom + 3.2, z: 0 }, slabs: [turnedPart("Novelo", "#8A66E0", standing(Array.from({ length: 49 }, (_, i): [number, number] => { const a = (i / 48) * Math.PI; return [R * 0.68 * (1 - Math.cos(a)), Math.max(0.6, Math.sin(a) * R * 0.72 * (1 + 0.025 * Math.sin(i * 2.6)))]; }), 56))] }],
    };
  },
  notes: ["Lixe a fenda com lixa 400: rebarba puxa o fio.", "Ficou leve e anda na mesa? Cole feltro embaixo ou ponha umas moedas no fundo.", NO_SUPPORT],
});

// ---- Tintas ----

const POTS = ["#C3273E", "#F2762E", "#FFC93C", "#4FAE5B", "#2F8FE0", "#6B3FD1", "#F4F4F2", "#23252D", "#8A5A3A", "#E5557F"];
export const paintRack = box({
  label: "Rack de tintas com nome",
  summary: "Degraus com furo para cada frasco de tinta, conta-gotas ou pote. Escolha o diâmetro e quantas fileiras.",
  piece: "Rack",
  icon: "palette", icons: [["Só o nome", ""], ["Paleta", "palette"], ["Estrela", "star"], ["Coração", "heart"], ["Raio", "bolt"], ["Caveira", "skull"]],
  tint: "Carbono",
  paints: ["Rack", "Nome", "Placa"],
  defaults: { rows: 3, each: 26, step: 20, sink: 14, wide: 172, ghost: true },
  fields: [field("rows", "Fileiras", [1, 4, 1], "", { unit: "" }), ghostField],
  measures: [field("each", "Diâmetro do frasco", [18, 46, 0.5], "Conta-gotas: 25 mm. Pote de 20 ml: 33 mm. Acrílica de 60 ml: 38 mm."), field("sink", "Quanto ele entra", [6, 24, 1]), field("step", "Altura de cada degrau", [8, 32, 1]), field("wide", "Largura", [90, 240, 1])],
  plan: (params) => {
    const [d, W, sink] = [num(params, "each") + 0.8, num(params, "wide"), num(params, "sink")];
    const n = Math.max(1, Math.floor((W - 4) / (d + 2.4)));
    const pitch = (W - 3) / n;
    const low = Math.max(30, sink + 4);
    const steps = stairs(W, d + 4, Array.from({ length: num(params, "rows") }, (_, j) => low + j * num(params, "step")), { sink, holes: (_, y) => holes(n, d, pitch, y) });
    return { ...steps, ghosts: (bottom) => steps.ys.flatMap((y, j) => Array.from({ length: n }, (_, i) => { const r = d / 2 - 0.8; const hex = POTS[(i + j * 3) % POTS.length] as "a"; return prop(`Tinta ${i}-${j}`, [turnedPart("Frasco", hex, standing(crisp([[0, 1], [0.1, r - 0.6], [2, r], [50, r], [56, r * 0.5]]), 32)), turnedPart("Bico", j % 2 ? "#F4F4F2" : "#23252D", standing(crisp([[56, r * 0.56], [64, r * 0.5], [78, 1.6], [78.1, 0.4]]), 24))], (i - (n - 1) / 2) * pitch, y, bottom + low + j * num(params, "step") - sink + 0.1); })) };
  },
  notes: ["Guarde o frasco deitado ou de bico para baixo se a tinta separar; aqui ele fica em pé.", "É oco por baixo: gasta pouco e não pede suporte.", NO_SUPPORT],
});

// ---- Costura ----

export const sewingTidy = box({
  label: "Organizador de costura com nome",
  summary: "Pinos para carretel, furos para bobina e um vão para tesourinha, alfinete e fita métrica.",
  piece: "Organizador",
  icon: "", icons: CRAFT,
  tint: "Uva",
  paints: ["Organizador", "Nome", "Placa"],
  defaults: { spools: 5, bobbin: 21, wide: 168, ghost: true },
  fields: [field("spools", "Carretéis", [3, 7, 1], "", { unit: "" }), ghostField],
  measures: [field("bobbin", "Diâmetro da bobina", [18, 27, 0.5], "A de máquina doméstica tem perto de 20,5 mm."), field("wide", "Largura", [130, 230, 1])],
  plan: (params) => {
    const [W, n, b] = [num(params, "wide"), num(params, "spools"), num(params, "bobbin") + 0.8];
    const [D, low, high] = [104, 32, 46];
    const yb = D / 2 - 19;
    const pitch = Math.min(36, (W - 8) / n);
    const count = Math.floor((W * 0.52) / (b + 2.4));
    const bx = (i: number) => -W / 2 + 6 + b / 2 + i * (b + 2.4);
    const right = W / 2 - 4 - W * 0.2;
    const peg = Array.from({ length: n }, (_, i) => circle(5.6, (i - (n - 1) / 2) * pitch, yb)).flat();
    return {
      W, D, front: low,
      zones: [{ region: rr(W, D, 8), top: low }, { region: rr(W, 38, 8, 0, yb), top: high }],
      wells: [
        { region: Array.from({ length: count * 2 }, (_, k) => circle(b, bx(k % count), -D / 2 + 5 + b / 2 + Math.floor(k / count) * (b + 3))).flat(), floor: low - 9 },
        { region: rr(W * 0.4 - 4, 46, 6, right, -D / 2 + 29), floor: 2.4 },
        { region: [-1, 1].flatMap((s) => rr(W / 2 - 4, 33, 5, (s * W) / 4, yb)), floor: -1, to: high - 3 },
      ],
      more: [{ part: "Organizador", color: "a", region: peg, z0: high - 0.1, z1: high + 30 }, { part: "Organizador", color: "a", region: offset(peg, -0.6), z0: high + 30, z1: high + 31 }] as Slab[],
      ghosts: (bottom) => [
        ...Array.from({ length: n }, (_, i) => { const r = Math.min(13, pitch / 2 - 1.4); return prop(`Carretel ${i}`, [turnedPart("Carretel", "#EFE5D0", standing(crisp([[0, 3], [0.1, r], [2.4, r], [2.5, 3]]), 36)), turnedPart("Linha", POTS[(i * 3) % 6] as "a", standing(crisp([[2.5, r - 1], [34, r - 1]]), 36)), turnedPart("Ponta", "#EFE5D0", standing(crisp([[34, 3], [34.1, r], [36.4, r], [36.5, 3]]), 36))], (i - (n - 1) / 2) * pitch, yb, bottom + high); }),
        ...Array.from({ length: count * 2 }, (_, k) => prop(`Bobina ${k}`, [turnedPart("Bobina", POTS[(k * 7 + 2) % 10] as "a", standing(crisp([[0, 1], [0.1, b / 2 - 0.8], [11, b / 2 - 0.8], [11.1, 3]]), 28))], bx(k % count), -D / 2 + 5 + b / 2 + Math.floor(k / count) * (b + 3), bottom + low - 8.9)),
      ],
    };
  },
  notes: ["Os pinos de carretel quebram se levarem pancada: imprima com cinco paredes.", "Ímã de geladeira colado no vão grande segura agulha e alfinete.", "O vão debaixo dos carretéis fecha por ponte: use ventilação no máximo.", NO_SUPPORT],
});

// ---- Violão ----

export const guitarHanger = wall({
  label: "Suporte de violão de parede",
  summary: "Garfo largo para violão, guitarra, baixo ou cavaquinho, com o nome de quem toca na placa.",
  icon: "guitar", icons: MUSIC,
  tint: "Carbono",
  paints: ["Placa", "Nome", "Filete e frase", "Braços"],
  tone: "#8A5A3A",
  size: [140, 108, 9], drop: 24,
  line: "", below: 110,
  plates: ["rounded", "arch", "colonial", "ticket"],
  defaults: { neck: 50, reach: 88, ghost: false },
  measures: [field("neck", "Vão do braço", [32, 66, 1], "Violão: 50 a 54 mm. Guitarra: 46. Cavaquinho e ukulele: 38."), field("reach", "Comprimento dos braços", [70, 110, 1])],
  arms: (params, T): Arm[] => [-1, 1].map((s): Arm => ({ x: s * (num(params, "neck") / 2 + HEAVY.wide / 2), tang: HEAVY, side: rooted(bar(num(params, "reach"), 22), T, HEAVY) })),
  ghosts: (params, row, T) => { const w = num(params, "neck"); const z = T + num(params, "reach") * 0.55; return [{ name: "Violão", slabs: clean([
    { part: "Mão", color: "#3A2417", region: transform(soft([normalize([[-w * 0.44, 4], [w * 0.44, 4], [w * 0.72, 30], [w * 0.66, 120], [-w * 0.66, 120], [-w * 0.72, 30]])], 4), 1, 0, 0, row + 6), z0: z - 8, z1: z + 8 },
    { part: "Braço", color: "#5B3A24", region: [rect(-w * 0.44, row - 130, w * 0.44, row + 14)], z0: z - 11, z1: z + 8 },
    { part: "Tarraxas", color: "#D5D9E1", region: [-1, 1].flatMap((s) => [44, 68, 92].flatMap((y) => rr(14, 9, 4, s * w * 0.84, row + y))), z0: z - 5, z1: z + 1 },
    { part: "Trastes", color: "#C9CED8", region: [0, 1, 2, 3].map((i) => rect(-w * 0.44, row - 24 - i * 30, w * 0.44, row - 22.8 - i * 30)), z0: z + 8, z1: z + 8.8 },
  ] as Slab[]) }]; },
  notes: ["Instrumento caro merece cuidado: pendure primeiro algo do mesmo peso por um dia.", "PETG ou ABS, seis paredes e 50% de preenchimento. Parafusos de 5 mm com bucha de 8, em alvenaria. Não use em drywall.", "Com o instrumento pendurado, a mão dele cobre parte da placa.", "Cole feltro ou EVA nos braços: plástico e borracha podem marcar o verniz.", WALL_NOTE, NO_SUPPORT],
});

// ---- Bordado ----

const CARDS: Record<string, [label: string, draw: (w: number, h: number) => Poly[]]> = {
  bone: ["Clássica", (w, h) => soft(union([...rr(w, h * 0.26, 5, 0, h * 0.37), ...rr(w, h * 0.26, 5, 0, -h * 0.37), ...rr(w * 0.7, h * 0.9, 3)]), 0.8, 2.4)],
  cat: ["Gatinho", (w, h) => soft(union([...rr(w, h * 0.32, 8, 0, h * 0.26), normalize([[-w * 0.49, h * 0.26], [-w * 0.43, h * 0.6], [-w * 0.1, h * 0.38]]), normalize([[w * 0.49, h * 0.26], [w * 0.43, h * 0.6], [w * 0.1, h * 0.38]]), ...rr(w, h * 0.26, 7, 0, -h * 0.37), ...rr(w * 0.7, h * 0.8, 3)]), 1, 2.4)],
  flower: ["Flor", (w, h) => soft(union([...transform(scallop(w * 1.04, 8), 1, 0, 0, h * 0.28), ...rr(w, h * 0.26, 7, 0, -h * 0.37), ...rr(w * 0.66, h * 0.8, 3)]), 0.8, 2.4)],
};
const cardFace = (kind: string) => (params: Params): Face => {
  const [w, h] = [num(params, "size"), num(params, "size") * 1.22];
  const notch = Array.from({ length: 4 }, (_, i) => [-1, 1].map((s) => rect(s * w * 0.35 - 1.4, -h * 0.13 + i * h * 0.085 - 0.5, s * w * 0.35 + 1.4, -h * 0.13 + i * h * 0.085 + 0.5))).flat();
  return { plate: CARDS[kind][1](w, h), cuts: [...notch, ...circle(4, 0, h * ({ bone: 0.44, cat: 0.355, flower: 0.41 }[kind] ?? 0.41))], room: [w * 0.82, h * 0.15, 0, h * ({ bone: 0.335, cat: 0.22, flower: 0.27 }[kind] ?? 0.27)], bare: true };
};
export const flossCards = flat({
  label: "Organizador de linhas de bordado",
  summary: "Uma cartela para cada meada, com o número da cor embaixo e o seu nome em cima. Cole a lista e saem todas.",
  piece: "Cartela",
  icon: "", icons: CRAFT,
  tint: "Creme",
  paints: ["Cartela", "Nome", "Número da cor"],
  canvas: 150, maxNames: 1,
  defaults: { size: 36, list: "310, 321, 743, 699, 797, 550, 3713, 895" },
  fields: [{ kind: "text", key: "list", label: "Números das cores", hint: "Separe por vírgula, até vinte.", placeholder: "310, 321, 743", most: 140 }],
  measures: [field("size", "Largura", [30, 60, 1])],
  thick: [1.6, 1.2, 2.4], trim: false,
  shapes: Object.fromEntries(Object.entries(CARDS).map(([kind, [label]]) => [kind, [label, cardFace(kind)]])),
  variants: { list: (params) => { const list = listed(params, "list").slice(0, 20); return list.length ? list : ["310"]; }, across: 4 },
  inks: (_, params, variant) => { const h = num(params, "size") * 1.22; return [{ part: "Número", color: "c", high: 0.6, region: write(variant || "310", num(params, "size") * 0.8, h * 0.15, 0, -h * 0.38) }]; },
  notes: ["Enrole a meada entre as duas pontas e prenda o fim num dos dentes.", "Cabe numa caixa organizadora comum de bijuteria.", "Confira o número na etiqueta da linha antes de imprimir todas.", NO_SUPPORT],
});

// ---- Capo, afinador e palhetas ----

export const gearTidy = box({
  label: "Organizador de capo, afinador e palhetas",
  summary: "Um lugar em cima do amplificador ou da mesa para o que some na hora de tocar.",
  piece: "Organizador",
  icon: "note", icons: MUSIC,
  tint: "Carbono",
  paints: ["Organizador", "Nome", "Placa"],
  defaults: { picks: 4, capo: 26, tuner: 32, wide: 150, ghost: true },
  fields: [field("picks", "Fendas de palheta", [2, 8, 1], "", { unit: "" }), ghostField],
  measures: [field("capo", "Largura do capo", [16, 40, 1]), field("tuner", "Largura do afinador", [22, 50, 1]), field("wide", "Largura", [130, 200, 1])],
  plan: (params) => {
    const [W, n, capo, tuner] = [num(params, "wide"), num(params, "picks"), num(params, "capo") + 2, num(params, "tuner") + 2];
    const [D, low, high] = [80, 31, 46];
    const yb = D / 2 - 19;
    const cx = -W / 2 + 4 + (W * 0.58 - 6) / 2;
    const tx = W / 2 - 4 - (W * 0.42 - 6) / 2;
    const pitch = (W - 20) / n;
    return {
      W, D, front: low,
      zones: [{ region: rr(W, D, 8), top: low }, { region: rr(W, 38, 8, 0, yb), top: high }],
      wells: [
        { region: rr(W * 0.58 - 8, Math.min(32, capo), 5, cx, yb), floor: 8 },
        { region: rr(W * 0.42 - 6, Math.min(32, tuner), 5, tx, yb), floor: 14 },
        { region: Array.from({ length: n }, (_, i) => rr(Math.min(27, pitch - 4), 4, 1.9, (i - (n - 1) / 2) * pitch, -D / 2 + 13)).flat(), floor: low - 13 },
        { region: rr(W - 12, 15, 6, 0, -D / 2 + 29), floor: 12 },
      ],
      ghosts: (bottom) => Array.from({ length: n }, (_, i): BuiltObject => ({ name: `Palheta ${i}`, shiftZ: D / 2 - 13 - 0.5, slabs: clean([{ part: "Palheta", color: POTS[(i * 3 + 1) % 10] as "a", region: transform(soft([normalize([[-10, 9], [10, 9], [0, -13]])], 3.4), 1, 0, (i - (n - 1) / 2) * pitch, bottom + low + 2), z0: 0, z1: 1 }] as Slab[]) })),
    };
  },
  notes: ["O vão comprido do meio guarda corda avulsa, slide e chave de tarraxa.", "Cole feltro embaixo se for ficar em cima do amplificador: ele vibra.", NO_SUPPORT],
});

// ---- Celular ----

export const phoneCard = flat({
  label: "Suporte de celular tamanho cartão",
  summary: "Três peças finas que moram na carteira e montam um suporte de mesa. Bom brinde de empresa, com nome e telefone.",
  piece: "Cartão",
  icon: "", icons: DESK,
  tint: "Uva",
  paints: ["Cartão", "Nome", "Frase e filete", "Pernas"],
  tone: "#2B2350",
  maxNames: 12, canvas: 110, elevation: 0.3, azimuth: -0.6,
  defaults: { thick: 11, lean: 20, ghost: true },
  line: "",
  lineLabel: "Telefone ou frase",
  fields: [ghostField],
  measures: [field("thick", "Espessura do celular", [7, 18, 0.5], "Com a capinha."), field("lean", "Inclinação", [10, 32, 1], "", { unit: "°" })],
  thick: [2.2, 1.8, 2.8],
  shapes: {
    rounded: ["Reto", () => cardPlate(rr(85.6, 40, 3.2, 0, 20))],
    wave: ["Curvo", () => cardPlate(soft([normalize([[-42.8, 0], [42.8, 0], [42.8, 30], [30, 36], [0, 40], [-30, 36], [-42.8, 30]])], 3))],
  },
  also: ({ params, T }) => {
    const a = (num(params, "lean") * Math.PI) / 180;
    const room = num(params, "thick") + 1;
    const loose = 0.25;
    const along = (from: Point, long: number): Point => [from[0] - Math.sin(a) * long, from[1] + Math.cos(a) * long];
    // De lado, com a mesa em y = 0 e a frente para +x. O celular apoia na trave inclinada.
    const sole: Point = [-T - 4 - room, 9];
    const top = along(sole, 43);
    const body = union([rect(-54, 0, 8, 6.4), rect(-T - 4, 0, 8, 17), ...strokeLines([[sole, top]], 6), ...strokeLines([[along(sole, 30), [-51, 3.4]]], 5), normalize([[sole[0] - 3, 9.4], [sole[0] - 3, 2], [-T - 2, 2], [-T - 2, 9.4 - Math.tan(a) * 3]])]);
    const leg = subtract(intersect(soft(body, 0.8, 2), [rect(-90, 0, 90, 90)]), [rect(-T - loose, 8.5, loose, 40)]);
    const phone: BuiltObject = { name: "Celular", swing: { y: 9.6, z: sole[0] + 3, degrees: num(params, "lean") }, slabs: clean([
      { part: "Celular", color: "#1B1D24", region: rr(73, 150, 9, 0, 75.5 + 9.6), z0: sole[0] + 3.2, z1: sole[0] + 3 + room - 1 },
      { part: "Tela", color: "#6DB4EE", region: rr(68, 145, 7, 0, 75.5 + 9.6), z0: sole[0] + 2 + room, z1: sole[0] + 2.3 + room },
    ] as Slab[]) };
    return {
      objects: [-1, 1].map((s) => sideways(s < 0 ? "Perna esquerda" : "Perna direita", transform(leg, 1, 0, T, 0), 3, s * 27, "d", "pernas")),
      ghosts: on(params, "ghost") ? [phone] : [], ground: 0, size: { width: 85.6, height: 52, depth: 64 }, largest: { width: 85.6, height: 54 },
    };
  },
  notes: ["Encaixe as duas pernas nos rasgos do cartão, de baixo para cima. Desmontadas, as três peças têm a altura e a largura de um cartão.", "Para brinde, imprima vários de uma vez: cole a lista de nomes e baixe todos.", "Celular com capinha grossa? Meça antes.", NO_SUPPORT],
});
/** O cartão com os dois rasgos de baixo, onde as pernas cruzam. */
const cardPlate = (plate: Poly[]): Face => ({ plate, bare: true, cuts: [-1, 1].map((s) => rect(s * 27 - 1.7, -1, s * 27 + 1.7, 8.7)), room: [73, 23, 0, 23] });

// ---- Relógio ----

export const watchStand = flat({
  label: "Suporte de relógio inteligente",
  summary: "Segura o carregador magnético em pé, com o cabo escondido atrás e o seu nome embaixo.",
  piece: "Suporte",
  icon: "", icons: DESK,
  tint: "Carbono",
  paints: ["Suporte e pé", "Nome", "Frase e filete"],
  maxNames: 6, canvas: 120, elevation: 0.22, azimuth: -0.5,
  defaults: { puck: 28.4, deep: 6, cord: 4.4, ghost: true },
  line: "",
  fields: [ghostField],
  measures: [field("puck", "Diâmetro do carregador", [22, 42, 0.1], "Meça o seu com paquímetro. Cada marca tem um."), field("deep", "Espessura do carregador", [3, 9, 0.1]), field("cord", "Largura do cabo", [3, 7, 0.2])],
  thick: [9, 8, 12],
  shapes: {
    drop: ["Gota", (params) => watchFace(params, (d) => soft(unite(circle(d + 24), [rect(-(d + 24) / 2 + 3, -d - 34, (d + 24) / 2 - 3, 0)]), 6))],
    arch: ["Arco", (params) => watchFace(params, (d) => transform(plateOutline("arch", d + 34, d + 62), 1, 0, 0, -(d + 62) / 2 + d / 2 + 15))],
    square: ["Reto", (params) => watchFace(params, (d) => rr(d + 30, d + 54, 10, 0, -(d + 54) / 2 + d / 2 + 15))],
  },
  sunk: (_, params) => ({ region: circle(num(params, "puck") + 0.3), deep: num(params, "deep") }),
  foot: (params) => num(params, "puck") + 20,
  also: ({ params, T }) => {
    const r = num(params, "puck") / 2;
    return { ghosts: on(params, "ghost") ? [{ name: "Relógio", slabs: clean([
      { part: "Carregador", color: "#F4F4F2", region: circle(r * 2), z0: T - num(params, "deep"), z1: T + 0.2 },
      { part: "Pulseira", color: "#7A4FD0", region: rr(122, 22, 8), z0: T + 2, z1: T + 6 },
      { part: "Caixa", color: "#C9CED8", region: rr(45, 39, 12), z0: T + 0.4, z1: T + 10 },
      { part: "Visor", color: "#14161C", region: rr(41, 35, 10), z0: T + 10, z1: T + 10.6 },
      { part: "Hora", color: "#6DB4EE", region: write("10:09", 32, 12, 0, 0), z0: T + 10.6, z1: T + 10.9 },
    ] as Slab[]) }] : [] };
  },
  notes: ["O carregador entra pela frente e o cabo desce pelo rasgo. Não vem com ele.", "O relógio segura pelo ímã do próprio carregador: se ele escorregar, cole um fio de fita antiderrapante no apoio.", "O corpo tem bom peso com 30% de preenchimento.", NO_SUPPORT],
});
function watchFace(params: Params, draw: (d: number) => Poly[]): Face {
  const d = num(params, "puck");
  const cord = num(params, "cord");
  const plate = draw(d);
  // O rasgo do cabo atravessa a placa: desce do carregador até a borda de baixo do nome.
  return { plate, bare: true, cuts: rr(cord, 16, cord / 2 - 0.01, 0, -d / 2 - 2), room: [d + 12, 15, 0, -d / 2 - 21] };
}

// ---- Notebook ----

export const laptopDock = box({
  label: "Suporte vertical de notebook",
  summary: "O notebook fechado fica em pé e libera a mesa. De um a três vãos, para notebook, tablet e teclado.",
  piece: "Suporte",
  icon: "", icons: DESK,
  tint: "Carbono",
  paints: ["Suporte", "Nome", "Placa"],
  defaults: { bays: 2, slot: 19, slim: 11, long: 150, high: 46, ghost: true },
  fields: [field("bays", "Vãos", [1, 3, 1], "", { unit: "" }), ghostField],
  measures: [field("slot", "Vão do notebook", [12, 32, 0.5], "A espessura dele fechado, mais 2 mm para o feltro."), field("slim", "Vão dos outros", [8, 30, 0.5]), field("long", "Comprimento", [110, 200, 1]), field("high", "Altura", [36, 70, 1])],
  plan: (params) => {
    const [n, W, high] = [num(params, "bays"), num(params, "long"), num(params, "high")];
    const widths = [num(params, "slot"), ...Array.from({ length: n - 1 }, () => num(params, "slim"))];
    const t = 11;
    const D = Math.max(76, widths.reduce((sum, w) => sum + w + t, t));
    let y = -(widths.reduce((sum, w) => sum + w + t, -t)) / 2;
    const slots = widths.map((w) => { const at = y + w / 2; y += w + t; return { w, at }; });
    return {
      W, D, front: high, zones: [{ region: rr(W, D, 8), top: high }],
      wells: [{ region: slots.map(({ w, at }) => rect(-W, at - w / 2, W, at + w / 2)), floor: 6 }, { region: slots.map(({ w, at }) => rect(-W, at - w / 2 - 0.8, W, at + w / 2 + 0.8)), floor: high - 1 }],
      ghosts: (bottom) => slots.slice(0, 2).map(({ w, at }, i): BuiltObject => ({ name: `Aparelho ${i}`, shiftZ: -at, slabs: clean([{ part: "Aparelho", color: i ? "#23252D" : "#C9CED8", region: rr(i ? 240 : 310, i ? 168 : 214, 10, 0, bottom + 6.1 + (i ? 84 : 107)), z0: -(w - 2) / 2, z1: (w - 2) / 2 }] as Slab[]) })),
    };
  },
  notes: ["Cole feltro por dentro dos vãos: não risca e firma.", "Deixe a saída de ar livre e não ligue o notebook quente aqui fechado.", "Use 30% de preenchimento ou mais: o peso embaixo é o que segura.", NO_SUPPORT],
});

// ---- Cabos ----

export const cableDock = box({
  label: "Organizador de cabos USB com nome",
  summary: "Cada cabo na sua fenda, com a ponta à mão e sem cair atrás da mesa. Etiqueta em relevo em cada vaga.",
  piece: "Organizador",
  icon: "", icons: DESK,
  tint: "Uva",
  paints: ["Organizador", "Nome", "Placa e etiquetas"],
  defaults: { list: "USB-C, Micro, Fone, Mouse, HDMI", slot: 5, head: 13, pitch: 27, ghost: true },
  fields: [{ kind: "text", key: "list", label: "Cabos", hint: "Separe por vírgula, até oito.", placeholder: "USB-C, Fone", most: 80 }, ghostField],
  measures: [field("slot", "Espessura do cabo", [3, 9, 0.5]), field("head", "Largura do conector", [8, 22, 0.5]), field("pitch", "Espaço de cada cabo", [20, 40, 1])],
  plan: (params) => {
    const names = listed(params, "list").slice(0, 8);
    const n = Math.max(1, names.length);
    const [slot, head, pitch] = [num(params, "slot"), num(params, "head"), num(params, "pitch")];
    const W = Math.max(70, n * pitch + 8);
    const [D, high] = [50, 30];
    const x = (i: number) => (i - (n - 1) / 2) * pitch;
    // O conector deita no berço da frente; o cabo desce pela fenda de trás.
    const bed = -D / 2 + 30;
    return {
      W, D, front: high, zones: [{ region: rr(W, D, 7), top: high }],
      wells: [
        { region: names.flatMap((_, i) => [rect(x(i) - slot / 2, bed, x(i) + slot / 2, D)]), floor: -1 },
        { region: names.flatMap((_, i) => rr(head, 17, 3, x(i), bed - 6)), floor: high - 9 },
      ],
      more: [{ part: "Etiquetas", color: "c", region: names.flatMap((name, i) => write(name, pitch - 5, 6, x(i), -D / 2 + 8)), z0: high, z1: high + 0.8 }] as Slab[],
      ghosts: (bottom) => names.map((_, i) => prop(`Cabo ${i}`, clean([{ part: "Conector", color: POTS[(i * 3 + 6) % 10] as "a", region: rr(head - 2, 15, 2, 0, -6), z0: high - 8.9, z1: high + 1 }, { part: "Ponta", color: "#C9CED8", region: rr(head - 5, 7, 1, 0, -16), z0: high + 1, z1: high + 1.1 }, { part: "Cabo", color: POTS[(i * 3 + 6) % 10] as "a", region: circle(slot - 1, 0, 4), z0: 0.2, z1: high - 2 }] as Slab[]), x(i), bed, bottom)),
    };
  },
  notes: ["Prenda na mesa com fita dupla face: um puxão no cabo leva a peça junto.", "A etiqueta fica em relevo: numa cor só ela também aparece.", NO_SUPPORT],
});

// ---- Ferramentas ----

export const toolRack = wall({
  label: "Organizador de ferramentas de parede",
  summary: "Ganchos para chave e alicate e um garfo para o martelo, com o nome da oficina na placa.",
  icon: "wrench", icons: SHOP,
  tint: "Oficina",
  tints: { Oficina: ["#2E313C", "#FFC93C", "#FFC93C", "#3C404D"], Carbono: ["#2A2D37", "#FFFFFF", "#F2762E", "#3C404D"], Branco: ["#F7F7F5", "#1D1F27", "#7A4FD0", "#E4E5EA"], Céu: ["#2F8FE0", "#FFFFFF", "#FFE08A", "#6DB4EE"], Folha: ["#4F8A4C", "#FFFFFF", "#FFE08A", "#6BA368"] },
  paints: ["Placa", "Nome", "Filete e frase", "Ganchos"],
  tone: "#FFC93C",
  size: [176, 84, 7], drop: 20,
  line: "cada coisa no seu lugar", below: 150,
  fields: [field("hooks", "Ganchos", [2, 5, 1], "", { unit: "" }), { kind: "toggle", key: "fork", label: "Garfo para martelo" }],
  defaults: { hooks: 3, fork: true, reach: 24, gap: 28 },
  measures: [field("reach", "Tamanho do gancho", [18, 36, 1]), field("gap", "Vão do garfo", [20, 40, 1])],
  arms: (params, T): Arm[] => {
    const [n, fork, gap] = [num(params, "hooks"), on(params, "fork"), num(params, "gap")];
    const left = fork ? [-58, 58 - gap - 14 - 22] : [-58, 58];
    return [...Array.from({ length: n }, (_, i): Arm => ({ x: left[0] + ((left[1] - left[0]) * i) / (n - 1), tang: LIGHT, side: rooted(curl(num(params, "reach")), T, LIGHT) })), ...(fork ? [-1, 1].map((s): Arm => ({ x: 58 - (gap + 14) / 2 + (s * (gap + 14)) / 2, tang: HEAVY, side: rooted(bar(46, 13), T, HEAVY) })) : [])];
  },
  ghosts: (params, row, T) => on(params, "fork") ? [{ name: "Martelo", slabs: clean([{ part: "Cabo", color: "#B98A55", region: transform(rr(19, 168, 7, 0, -66), 1, 0, 58 - (num(params, "gap") + 14) / 2, row), z0: T + 18, z1: T + 32 }, { part: "Cabeça", color: "#8D94A3", region: transform(soft([normalize([[-30, 9], [-30, 27], [26, 27], [44, 20], [26, 9]])], 2), 1, 0, 58 - (num(params, "gap") + 14) / 2, row - 1), z0: T + 13, z1: T + 37 }] as Slab[]) }, { name: "Chave", slabs: clean([{ part: "Chave", color: "#C9CED8", region: transform(subtract(unite(unite(circle(22), [rect(-5, -104, 5, 0)]), circle(26, 0, -112)), [...circle(13), ...rr(11, 26, 1, 0, -122)]), 1, 0, -58, row - 12), z0: T + 11, z1: T + 16 }] as Slab[]) }] : [],
  notes: ["PETG, cinco paredes. Até 1 kg por gancho e 2 kg no garfo.", "Ferramenta que corta: com a proteção, e fora do alcance de criança.", WALL_NOTE, NO_SUPPORT],
});

// ---- Bits ----

export const bitRack = box({
  label: "Suporte de bits hexagonais com nome",
  summary: "Furo sextavado de 1/4 para cada bit, em degraus, com o tipo escrito no começo de cada fileira.",
  piece: "Suporte",
  icon: "wrench", icons: SHOP,
  tint: "Oficina",
  paints: ["Suporte", "Nome", "Placa e etiquetas"],
  defaults: { list: "PH, PZ, TORX, ALLEN", cols: 8, hex: 6.35, loose: 0.35, ghost: true },
  fields: [{ kind: "text", key: "list", label: "Fileiras", hint: "Separe por vírgula, até cinco. Uma etiqueta para cada degrau.", placeholder: "PH, PZ, TORX", most: 50 }, field("cols", "Bits por fileira", [4, 14, 1], "", { unit: "" }), ghostField],
  measures: [field("hex", "Medida do sextavado", [4, 12, 0.05], "1/4 de polegada tem 6,35 mm entre as faces."), field("loose", "Folga", [0.1, 0.8, 0.05], "Duro para entrar? Aumente.")],
  plan: (params) => {
    const rows = listed(params, "list").slice(0, 5);
    const names = rows.length ? rows : ["PH"];
    const [n, across] = [num(params, "cols"), num(params, "hex") + num(params, "loose")];
    const pitch = across + 5.4;
    const label = 27;
    const W = Math.max(84, label + n * pitch + 7);
    const hexAt = (x: number, y: number): Poly => normalize(Array.from({ length: 6 }, (_, i): Point => { const a = (i * Math.PI) / 3; const r = across / 2 / Math.cos(Math.PI / 6); return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }));
    const x = (i: number) => -W / 2 + label + 4 + pitch / 2 + i * pitch;
    const heights = names.map((_, j) => 24 + j * 9);
    const steps = stairs(W, 17, heights, { sink: 12, holes: (_, y) => Array.from({ length: n }, (_, i) => hexAt(x(i), y)) });
    return {
      ...steps,
      more: names.map((name, j) => ({ part: "Etiquetas", color: "c", region: write(name, label - 4, 7, -W / 2 + label / 2 + 2, steps.ys[j]), z0: heights[j], z1: heights[j] + 0.8 })) as Slab[],
      ghosts: (bottom) => steps.ys.flatMap((y, j) => Array.from({ length: n }, (_, i) => prop(`Bit ${i}-${j}`, clean([{ part: "Bit", color: "#AEB4C0", region: transform([hexAt(0, 0)], 0.94, 0, 0, 0), z0: 0, z1: 16 }, { part: "Ponta", color: ["#C3273E", "#2F8FE0", "#FFC93C", "#4FAE5B", "#6B3FD1"][j % 5] as "a", region: circle(4.4), z0: 16, z1: 25 }] as Slab[]), x(i), y, bottom + heights[j] - 11.9))),
    };
  },
  notes: ["A folga muda com o filamento: teste com três bits antes de encher.", "Um ímã de geladeira colado no fundo prende o suporte no armário de aço.", NO_SUPPORT],
});

// ---- Pilhas ----

export const batteryRack = box({
  label: "Porta-pilhas AA e AAA com nome",
  summary: "As pilhas em pé, cada uma no seu furo: você vê na hora quantas restam. Escolha quantas de cada.",
  piece: "Porta-pilhas",
  icon: "bolt", icons: DESK,
  tint: "Céu",
  paints: ["Porta-pilhas", "Nome", "Placa"],
  defaults: { aa: 16, aaa: 14, cols: 8, sink: 26, ghost: true },
  fields: [field("cols", "Pilhas por fileira", [4, 10, 1], "", { unit: "" }), field("aa", "Pilhas AA", [0, 40, 1], "", { unit: "" }), field("aaa", "Pilhas AAA", [0, 40, 1], "", { unit: "" }), ghostField],
  measures: [field("sink", "Quanto elas entram", [16, 38, 1])],
  plan: (params) => {
    const [n, sink] = [num(params, "cols"), num(params, "sink")];
    const [big, small] = [15, 11];
    const W = Math.max(90, n * (big + 2) + 7);
    const place = (count: number, d: number, per: number) => Array.from({ length: count }, (_, k): [number, number] => [k % per, Math.floor(k / per)]).map(([i, j]) => ({ i, j, d, per }));
    const perSmall = Math.floor((W - 7) / (small + 2));
    const aa = place(num(params, "aa"), big, n);
    const aaa = place(num(params, "aaa") || (num(params, "aa") ? 0 : 1), small, perSmall);
    const [ra, rb] = [Math.ceil(aa.length / n), Math.ceil(aaa.length / perSmall)];
    const D = ra * (big + 2) + rb * (small + 2) + (ra && rb ? 3 : 0) + 7;
    const back = D / 2 - 3.5;
    const spots = [
      ...aa.map(({ i, j, d }) => ({ x: (i - (n - 1) / 2) * (big + 2), y: back - (big + 2) * (j + 0.5), d })),
      ...aaa.map(({ i, j, d }) => ({ x: (i - (perSmall - 1) / 2) * (small + 2), y: back - ra * (big + 2) - (ra ? 3 : 0) - (small + 2) * (j + 0.5), d })),
    ];
    const high = Math.max(30, sink + 3);
    return {
      W, D, front: high, zones: [{ region: rr(W, D, 6), top: high }],
      wells: [{ region: spots.flatMap(({ x, y, d }) => circle(d, x, y)), floor: high - sink }],
      ghosts: (bottom) => spots.filter((_, i) => i % 9 !== 7).map(({ x, y, d }, i) => { const long = d > 13 ? 49 : 43; const r = d / 2 - 0.4; return prop(`Pilha ${i}`, [turnedPart("Corpo", "#23252D", standing(crisp([[0, 1], [0.1, r], [long * 0.72, r]]), 24)), turnedPart("Topo", d > 13 ? "#C9A45C" : "#F2762E", standing(crisp([[long * 0.72, r], [long, r], [long + 0.1, 2.8], [long + 1.4, 2.6], [long + 1.5, 0.4]]), 24))], x, y, bottom + high - sink + 0.1); }),
    };
  },
  notes: ["Só guarda: não carrega. Pilha usada vai para o ponto de coleta, não para o lixo comum.", "Não guarde pilha solta junto com moeda ou clipe: dá curto.", "Fora do alcance de criança.", NO_SUPPORT],
});
