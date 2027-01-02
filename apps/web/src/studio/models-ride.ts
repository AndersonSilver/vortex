/** Carro, bicicleta e botas: organizador do banco, clipe de óculos, cestinha de porta-copos, suporte de botas, cestinha, plaquinha e porta-garrafa de bike. */
import { rr, soft } from "./bits";
import { crisp, HEAT, RAINY, sideways } from "./daily-bits";
import { normalize, offset, rect, subtract, transform, union, unite, type Poly } from "./geometry";
import { circle, clean, field, NO_SUPPORT, num, on, type BuiltObject, type Params, type Slab } from "./model-kit";
import { bar, box, can, curl, flat, ghostField, HEAVY, hoop, LIGHT, prop, rooted, wall, WALL_NOTE, type Arm, type Face } from "./makers";
import { scallop } from "./models-partyware";
import { standing, turnedPart } from "./models-school";
import { plateOutline } from "./plates";
import { shades } from "./props";
import { write } from "./school-bits";

const WHEELS: [string, string][] = [["Só o nome", ""], ["Carro", "car"], ["Estrela", "star"], ["Coração", "heart"], ["Raio", "bolt"], ["Coroa", "crown"]];
const KIDS: [string, string][] = [["Só o nome", ""], ["Raio", "bolt"], ["Estrela", "star"], ["Foguete", "rocket"], ["Borboleta", "butterfly"], ["Coração", "heart"], ["Gato", "cat"], ["Cachorro", "dog"], ["Coroa", "crown"]];

// ---- Organizador do banco ----

export const seatTidy = box({
  label: "Organizador do banco de trás",
  summary: "Porta-copo e vãos para lanche, lenço e brinquedo, com o nome da criança. Encaixa em outro igual pelos lados.",
  piece: "Organizador",
  icon: "", icons: KIDS,
  tint: "Carbono", elevation: 0.56,
  paints: ["Organizador", "Nome", "Placa"],
  defaults: { cup: 74, wide: 156, deep: 92, high: 60, belt: true, ghost: true },
  fields: [{ kind: "toggle", key: "belt", label: "Passagem do cinto", hint: "Um túnel atrás, por onde o cinto de segurança prende a peça." }, ghostField],
  measures: [field("cup", "Diâmetro do copo", [55, 90, 1]), field("wide", "Largura", [130, 200, 1]), field("deep", "Fundura", [80, 140, 1]), field("high", "Altura", [50, 110, 1])],
  plan: (params) => {
    const [W, high, cup] = [num(params, "wide"), num(params, "high"), num(params, "cup") + 2];
    const belt = on(params, "belt") && high > 58;
    const D = Math.max(num(params, "deep"), cup + 7) + (belt ? 9 : 0);
    const y = belt ? -4.5 : 0;
    const key = (x: number, loose: number): Poly[] => [normalize([[x - 1, -5 - loose], [x + 5 + loose, -8 - loose], [x + 5 + loose, 8 + loose], [x - 1, 5 + loose]])];
    const outline = subtract(unite(rr(W, D, 7), key(W / 2, 0)), key(-W / 2, 0.35));
    const left = -W / 2 + 9.4;
    const free = W - cup - 9.4 - 1.8 - 2.2;
    const x = left + cup + 2.2 + free / 2;
    const d = D - (belt ? 9 : 0) - 4;
    return {
      W, D, outline, front: high, plate: W - 16,
      zones: [{ region: outline, top: high }],
      wells: [{ region: circle(cup, left + cup / 2, y), floor: 2.4 }, { region: subtract(rr(cup, d, 5, left + cup / 2, y), circle(cup + 4.4, left + cup / 2, y)), floor: 2.4 }, { region: [...rr(free, d / 2 - 1.2, 5, x, y - d / 4 - 0.6), ...rr(free, d / 2 - 1.2, 5, x, y + d / 4 + 0.6)], floor: 2.4 }, ...(belt ? [{ region: [rect(-W, D / 2 - 9, W, D / 2 - 3)], floor: 4, to: Math.min(54, high - 5) }] : [])],
      ghosts: (bottom) => [prop("Copo", [turnedPart("Copo", "#3E9BE0", standing(crisp([[0, 1], [0.1, cup / 2 - 5], [112, cup / 2 - 1.4], [112.1, 1]]), 56)), turnedPart("Tampa", "#FFFFFF", standing(crisp([[112, cup / 2], [122, cup / 2], [122.1, 7], [140, 5], [140.1, 1]]), 48))], left + cup / 2, y, bottom + 2.5)],
    };
  },
  notes: [HEAT, "Prenda com o cinto do meio. Peça solta vira projétil numa freada: nunca ao alcance dos pés de quem dirige.", "Nada de vidro nem de bebida quente.", "Os módulos entram um no outro de cima para baixo.", NO_SUPPORT],
});

// ---- Óculos no quebra-sol ----

export const visorClip = flat({
  label: "Clipe de óculos para quebra-sol",
  summary: "Morde o quebra-sol e segura a haste dos óculos, com o nome virado para você.",
  piece: "Plaquinha",
  icon: "", icons: WHEELS,
  tint: "Carbono",
  paints: ["Plaquinha", "Nome", "Filete", "Clipe"],
  tone: "#F2762E",
  maxNames: 12, canvas: 90, elevation: 0.2, azimuth: -0.7,
  defaults: { size: 58, visor: 16, temple: 6, grip: 44, ghost: true },
  fields: [ghostField],
  measures: [field("visor", "Espessura do quebra-sol", [5, 32, 0.5], "Meça a borda. Os comuns vão de 12 a 20 mm."), field("temple", "Espessura da haste", [3, 12, 0.5]), field("size", "Largura da plaquinha", [40, 90, 1]), field("grip", "Comprimento do clipe", [30, 70, 1])],
  thick: [2, 1.6, 3],
  shapes: {
    rounded: ["Reta", (params): Face => ({ plate: plateOutline("rounded", num(params, "size"), 24), room: [num(params, "size") - 10, 14.5, 0, 0] })],
    oval: ["Oval", (params): Face => ({ plate: plateOutline("oval", num(params, "size"), 28), room: [num(params, "size") * 0.7, 14, 0, 0] })],
    ticket: ["Ingresso", (params): Face => ({ plate: plateOutline("ticket", num(params, "size"), 24), room: [num(params, "size") * 0.76, 14, 0, 0] })],
  },
  also: ({ params, T }) => {
    const [visor, gap, grip] = [num(params, "visor"), num(params, "temple"), num(params, "grip")];
    const t = 2.6;
    const wide = Math.min(26, num(params, "size") - 8);
    // De lado: a plaquinha em x = 0, a haste no vão aberto em cima, o quebra-sol na boca de trás.
    const back = -t - gap;
    const up = 9;
    const low = up - visor;
    const mouth = back - t;
    const side = soft(union([
      rect(-t, -10, 0, 10), rect(back - t, -10, 0, -10 + t), rect(back - t, Math.min(-10, low - t), back, up + t),
      normalize([[mouth + 1, up], [mouth + 1, up + t], [mouth - grip, up + t - 1.6], [mouth - grip - 3, up + 2.2], [mouth - grip, up - 1.6]]),
      normalize([[mouth + 1, low], [mouth - grip, low + 1.6], [mouth - grip - 3, low - 2.2], [mouth - grip, low - t + 1.6], [mouth + 1, low - t]]),
    ]), 0.6, 1);
    const flap: BuiltObject = { name: "Quebra-sol", slabs: clean([{ part: "Quebra-sol", color: "#B9B2A6", region: rr(178, visor - 0.3, Math.min(6, visor / 2 - 0.3), 0, (up + low) / 2), z0: mouth - 96, z1: mouth - 0.4 }] as Slab[]) };
    return { objects: [sideways("Clipe", side, wide, 0, "d", "clipe")], ghosts: on(params, "ghost") ? [flap, shades(-4, back + gap / 2)] : [], ground: Math.min(-14, low - 4), size: { width: num(params, "size"), height: visor + 12, depth: grip + gap + 12 + T }, largest: { width: Math.max(num(params, "size"), grip + gap + 14), height: visor + 14 } };
  },
  notes: [HEAT, "A plaquinha cola na frente do clipe.", "Não cubra o airbag nem a visão: fica na borda do quebra-sol recolhido.", "Frouxo? Diminua a espessura em 0,5 mm.", NO_SUPPORT],
});

// ---- Cestinha de porta-copos ----

export const cupBasket = can({
  label: "Cestinha de porta-copos do carro",
  summary: "Encaixa no porta-copos e vira cesta para chave, moeda, controle do portão e álcool em gel.",
  piece: "Cestinha",
  icon: "", icons: WHEELS,
  tint: "Carbono", elevation: 0.5,
  paints: ["Cestinha", "Nome", "Placa"],
  defaults: { hole: 72, deep: 46, top: 104, rim: 48, split: true, ghost: false },
  fields: [{ kind: "toggle", key: "split", label: "Divisória no meio" }],
  measures: [field("hole", "Diâmetro do porta-copos", [58, 96, 0.5], "Meça o seu, no fundo."), field("deep", "Quanto ela entra", [28, 80, 1]), field("top", "Diâmetro de cima", [84, 150, 1]), field("rim", "Altura de cima", [44, 80, 1])],
  can: (params) => {
    const [r1, R, deep] = [num(params, "hole") / 2 - 0.5, Math.max(num(params, "top"), num(params, "hole") + 10) / 2, num(params, "deep")];
    const w = 2;
    const rise = R - r1;
    const z1 = deep + rise;
    const top = z1 + num(params, "rim");
    const steps = Math.ceil(rise / 0.5);
    const split = (z: number): Poly[] => { const r = z < deep ? r1 : Math.min(R, r1 + z - deep); return on(params, "split") ? [rect(-r + 1, -0.9 + 4, r - 1, 0.9 + 4)] : []; };
    const slab = (region: Poly[], z0: number, z1: number): Slab => ({ part: "Cestinha", color: "a", region, z0, z1 });
    return {
      R, from: z1 + 1, to: top, top,
      slabs: [
        slab(circle(r1 * 2 - 1.4), 0, 0.6), slab(circle(r1 * 2), 0.6, 2.4),
        slab(unite(hoop(r1, r1 - w), split(3)), 2.4, deep),
        ...Array.from({ length: steps }, (_, i) => { const [a, b] = [r1 + (rise * i) / steps, r1 + (rise * (i + 1)) / steps]; return slab(unite(hoop(b, a - w - 0.6), split(deep + a - r1)), deep + (rise * i) / steps, deep + (rise * (i + 1)) / steps); }),
        slab(unite(hoop(R, R - w), split(z1)), z1, top - 8), slab(hoop(R, R - w), top - 8, top - 0.5), slab(hoop(R - 0.4, R - w + 0.4), top - 0.5, top),
      ],
    };
  },
  notes: [HEAT, "Confira se ela não encosta no câmbio nem no freio de mão.", "Álcool em gel no sol pode vazar e pegar fogo: não deixe o frasco no carro fechado.", NO_SUPPORT],
});

// ---- Botas e luvas ----

export const bootRack = wall({
  label: "Suporte de botas e luvas",
  summary: "Dois braços longos para a bota secar de cabeça para baixo e dois ganchos para as luvas, com nome em cima.",
  icon: "bolt", icons: [["Só o nome", ""], ["Raio", "bolt"], ["Estrela", "star"], ["Caveira", "skull"], ["Coroa", "crown"], ["Montanha", "pine"]],
  tint: "Carbono",
  paints: ["Placa", "Nome", "Filete e frase", "Braços"],
  tone: "#D6453D",
  size: [176, 88, 8], drop: 22,
  line: "", below: 90,
  defaults: { reach: 128, apart: 100 },
  measures: [field("reach", "Comprimento dos braços", [90, 150, 1], "A bota entra pelo cano."), field("apart", "Distância entre as botas", [84, 112, 1])],
  arms: (params, T): Arm[] => [...[-1, 1].map((s): Arm => ({ x: (s * num(params, "apart")) / 2, tang: HEAVY, side: rooted(lift(num(params, "reach")), T, HEAVY) })), ...[-1, 1].map((s): Arm => ({ x: s * 15, tang: LIGHT, side: rooted(curl(22), T, LIGHT) }))],
  notes: ["Tire o excesso de água antes e deixe a parede ventilada.", "ASA ou PETG, seis paredes e 40% de preenchimento. Até 1,5 kg por braço.", WALL_NOTE, NO_SUPPORT],
});
/** Braço longo que sobe em rampa: a bota escorrega para perto da parede. */
function lift(reach: number): Poly[] {
  const k = Math.tan((18 * Math.PI) / 180);
  return soft([normalize([[-4, -8.8], [-4, 8.8], [6, 8.8], [reach, 7 + reach * k], [reach + 3, reach * k], [reach, reach * k - 4], [10, -7]])], 2.4, 3);
}

// ---- Cestinha de bike ----

export const bikeBasket = box({
  label: "Cestinha de bike infantil com nome",
  summary: "Cesta ripada para o guidão, com furos para duas tiras de velcro e o nome da criança na frente.",
  piece: "Cestinha",
  icon: "butterfly", icons: KIDS,
  tint: "Rosa",
  paints: ["Cestinha", "Nome", "Placa"],
  defaults: { wide: 150, deep: 100, high: 92, ghost: false },
  measures: [field("wide", "Largura", [110, 200, 1]), field("deep", "Fundura", [80, 140, 1]), field("high", "Altura", [70, 120, 1])],
  plan: (params) => {
    const [W, D, high] = [num(params, "wide"), num(params, "deep"), num(params, "high")];
    const t = 2.6;
    const inner = rr(W - t * 2, D - t * 2, 15.4);
    // Ripas: os vãos atravessam só a parede, entre o fundo e a faixa de cima.
    const pitch = 15;
    const nx = Math.floor((W - 40) / pitch);
    const ny = Math.floor((D - 40) / pitch);
    const gaps = [
      ...Array.from({ length: ny + 1 }, (_, i) => (i - ny / 2) * pitch).flatMap((y) => [-1, 1].map((s) => rect(s * (W / 2) - 6, y - 4, s * (W / 2) + 6, y + 4))),
      ...Array.from({ length: nx + 1 }, (_, i) => (i - nx / 2) * pitch).filter((x) => Math.abs(Math.abs(x) - 30) > 10).map((x) => rect(x - 4, D / 2 - 6, x + 4, D / 2 + 6)),
    ];
    const straps = [-1, 1].flatMap((s) => [-1, 1].map((e) => rect(s * 30 + e * 7 - 2, D / 2 - 6, s * 30 + e * 7 + 2, D / 2 + 6)));
    const drain = Array.from({ length: 12 }, (_, i) => circle(7, ((i % 4) - 1.5) * W * 0.2, (Math.floor(i / 4) - 1) * D * 0.24)).flat();
    return {
      W, D, outline: rr(W, D, 18), front: Math.min(high, 46), plate: W - 44,
      zones: [{ region: rr(W, D, 18), top: high }],
      wells: [{ region: inner, floor: 2.4 }, { region: drain, floor: -1 }, { region: gaps, floor: 14, to: high - 14 }, { region: straps, floor: high - 46, to: high - 16 }],
    };
  },
  notes: [RAINY, "Prenda com duas tiras de velcro de 25 mm em volta do guidão, bem apertadas. Confira se não pega no freio, no cabo nem na roda.", "Até 500 g: peso no guidão muda a direção. Nada que possa cair na roda.", NO_SUPPORT],
});

// ---- Plaquinha de bike ----

export const bikePlate = flat({
  label: "Plaquinha de bike infantil",
  summary: "Placa de piloto para o guidão, com número e nome. Prende com abraçadeira, sem ferramenta.",
  piece: "Plaquinha",
  icon: "bolt", icons: KIDS,
  tint: "Coral",
  paints: ["Placa", "Nome", "Número e filete"],
  maxNames: 6, canvas: 130,
  defaults: { size: 120, number: "7" },
  fields: [{ kind: "text", key: "number", label: "Número", hint: "Vazio não sai.", placeholder: "7", most: 3 }],
  measures: [field("size", "Largura", [80, 170, 1])],
  thick: [2.6, 2, 4],
  shapes: {
    plate: ["De prova", (params) => bikeFace(params, (W) => [normalize([[-W * 0.42, W * 0.36], [W * 0.42, W * 0.36], [W * 0.5, W * 0.18], [W * 0.38, -W * 0.3], [W * 0.14, -W * 0.38], [-W * 0.14, -W * 0.38], [-W * 0.38, -W * 0.3], [-W * 0.5, W * 0.18]])], 0.36)],
    shield: ["Escudo", (params) => bikeFace(params, (W) => [normalize([[-W * 0.44, W * 0.38], [0, W * 0.44], [W * 0.44, W * 0.38], [W * 0.44, -W * 0.02], [W * 0.26, -W * 0.3], [0, -W * 0.44], [-W * 0.26, -W * 0.3], [-W * 0.44, -W * 0.02]])], 0.37)],
    cloud: ["Nuvem", (params) => bikeFace(params, (W) => plateOutline("cloud", W, W * 0.72), 0.24)],
    flower: ["Flor", (params) => bikeFace(params, (W) => scallop(W * 0.94, 10), 0.34)],
  },
  inks: (face, params) => { const number = String(params.number ?? "").trim(); const S = num(params, "size"); return number ? [{ part: "Número", color: "c", high: 1, region: write(number, S * 0.34, S * 0.2, 0, (face.room[1] / 2 + face.room[3]) + S * 0.15) }] : []; },
  notes: [RAINY, "Duas abraçadeiras de náilon em cima e uma embaixo. Corte a sobra rente: ponta de abraçadeira arranha.", "Não prenda em cabo de freio.", NO_SUPPORT],
});
function bikeFace(params: Params, draw: (W: number) => Poly[], high: number): Face {
  const W = num(params, "size");
  const plate = soft(draw(W), 7, 3);
  const top = W * high * 0.78;
  const holes = [...[-1, 1].flatMap((s) => [0, 1].flatMap((i) => rr(3, 6.4, 1.4, s * (W * (high > 0.3 ? 0.24 : 0.13) + i * 9), top))), ...[0, 1].flatMap((i) => rr(3, 6.4, 1.4, (i - 0.5) * 9, -W * (high > 0.3 ? 0.31 : 0.26)))];
  const number = String(params.number ?? "").trim() !== "";
  return { plate, bare: true, cuts: holes, room: number ? [W * 0.66, W * 0.26, 0, -W * 0.1] : [W * 0.66, W * 0.42, 0, -W * 0.02] };
}

// ---- Garrafinha de bike ----

export const bottleCage = can({
  label: "Porta-garrafinha de bike com nome",
  summary: "Copo ripado que segura a garrafinha no quadro, com a furação padrão de dois parafusos.",
  piece: "Porta-garrafa",
  icon: "bolt", icons: KIDS,
  tint: "Céu",
  paints: ["Porta-garrafa", "Nome", "Placa"],
  defaults: { bottle: 73, high: 112, loose: 0.8, ghost: false },
  fields: [ghostField],
  measures: [field("bottle", "Diâmetro da garrafinha", [55, 80, 0.5], "A de ciclismo comum tem 73 ou 74 mm."), field("high", "Altura", [92, 150, 1]), field("loose", "Folga", [0.2, 2, 0.1])],
  can: (params) => {
    const inner = (num(params, "bottle") + num(params, "loose")) / 2;
    const [R, high] = [inner + 2.6, num(params, "high")];
    const part = "Porta-garrafa";
    const spine = spineOf(R, inner);
    const ring = unite(hoop(R, inner), spine);
    // Ripas em pé, da faixa do nome até a borda: o topo cede e abraça a garrafinha.
    const gaps = Array.from({ length: 12 }, (_, i) => i).filter((i) => i % 12 !== 3).map((i) => transform([rect(inner - 2, -5.4, R + 3, 5.4)], 1, i * 30, 0, 0)).flat();
    const z1 = 56;
    const holes = [16, 80];
    const levels = [...new Set([2.8, z1, high - 9, high - 0.5, ...holes.flatMap((z) => Array.from({ length: 11 }, (_, i) => z - 2.75 + i * 0.55)), ...holes.flatMap((z) => [z - 5, z + 5])])].filter((z) => z >= 2.8 && z <= high - 0.5).sort((a, b) => a - b);
    const bolt = (z: number): Poly[] => holes.flatMap((h) => { const off = z - h; const half = Math.abs(off) < 2.75 ? (off > 1.9 ? 2.75 * 1.41 - off : Math.sqrt(2.75 ** 2 - off ** 2)) : 0; return [...(half > 0.1 ? [rect(-half, inner - 2, half, R + 20)] : []), ...(Math.abs(off) < 5 ? [rect(-5, inner - 2, 5, inner + 2.4)] : [])]; });
    return {
      R, from: 6, to: z1 - 3, top: high, plate: Math.min(62, R * 1.5),
      slabs: [
        { part, color: "a", region: subtract(offset(unite(circle(R * 2), spine), -0.3), circle(16)), z0: 0, z1: 0.4 },
        { part, color: "a", region: subtract(unite(circle(R * 2), spine), circle(16)), z0: 0.4, z1: 2.8 },
        ...levels.slice(1).map((z, i): Slab => { const mid = (z + levels[i]) / 2; return { part, color: "a", region: subtract(subtract(ring, mid > z1 && mid < high - 9 ? gaps : []), bolt(mid)), z0: levels[i], z1: z }; }),
        { part, color: "a", region: offset(ring, -0.3), z0: high - 0.5, z1: high },
      ] as Slab[],
      ghosts: (bottom) => [{ name: "Garrafinha", lay: { y: bottom + 2.9, z: 0 }, slabs: [turnedPart("Garrafa", "#F4F4F2", standing(crisp([[0, 1], [0.1, inner - 3], [4, inner - 0.6], [128, inner - 0.6], [134, inner - 5], [142, inner - 5], [150, inner - 0.8], [164, inner - 2], [172, inner - 13]]), 56)), turnedPart("Tampa", "#23252D", standing(crisp([[172, inner - 12], [184, inner - 20], [196, 9], [204, 9], [204.1, 1]]), 40))] }],
    };
  },
  notes: [RAINY, "Dois parafusos M5 a 64 mm um do outro, que é a furação padrão do quadro. A cabeça fica rebaixada por dentro.", "PETG ou ASA, cinco paredes e 40% de preenchimento. Prove com a garrafa cheia antes de sair.", "Para passeio e bike infantil. Em trilha, use um de metal.", "A borda de cima fecha por ponte de 11 mm entre as ripas.", NO_SUPPORT],
});
/** A espinha chata atrás, onde os parafusos apertam no quadro. */
const spineOf = (R: number, inner: number): Poly[] => subtract([rect(-13, 0, 13, R + 2.4)], circle(inner * 2));
