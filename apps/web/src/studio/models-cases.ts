/** Estojos de tampa que corre: passaporte, comprimidos, chupeta, saquinhos, palhetas, iscas, dados, cartões de memória e parafusos. */
import { rr } from "./bits";
import { text } from "./daily-bits";
import { choice, circle, field, listed, NO_SUPPORT, num, on, type Params, type Slab } from "./model-kit";
import { ghostField, openField, prop, tin, type Ink, type Tin } from "./makers";
import { normalize, type Point, type Poly } from "./geometry";
import { bagRoll, pacifier, picks, pills, screws, tackle } from "./props";
import { UPPER, write } from "./school-bits";

const SLIDES = "A tampa corre no trilho e trava num ressalto no fim. Raspou? Passe uma vela ou aumente a folga em 0,05.";
const lineField = (placeholder: string) => ({ kind: "text", key: "line", label: "Linha pequena", hint: "Vazio não sai.", placeholder, most: 24 }) as const;

/** A linha pequena no alto da tampa, e o lugar que sobra para o nome. */
function headed(params: Params, W: number, D: number): Pick<Tin, "inks" | "room"> {
  const line = text(params, "line");
  const w = W - 26;
  if (!line) return {};
  return {
    inks: [{ part: "Linha pequena", color: "c", region: write(UPPER(line), w * 0.8, Math.min(7, D * 0.11), -4, D * 0.3) }] as Ink[],
    room: [w, D * 0.44, -4, -D * 0.1],
  };
}
/** Vãos lado a lado, com a escrita de cada um na tampa, em cima dele. */
function lanes(names: string[], w: number, d: number, rows = 1): Pick<Tin, "W" | "D" | "wells" | "inks" | "room" | "grip"> & { spots: Point[] } {
  const t = 1.6;
  const inner = names.length * (w + t) - t;
  const D = rows * (d + t) - t + 6.4;
  const W = inner + 9;
  const x = (i: number) => -W / 2 + 3.2 + w / 2 + i * (w + t);
  const y = (j: number) => ((rows - 1) / 2 - j) * (d + t);
  const label = Math.min(6.5, D * 0.16);
  const top = D / 2 - 5.2 - label / 2;
  const low = (-D / 2 + 3.4 + top - label / 2 - 2.5) / 2;
  const high = top - label / 2 - 2.5 - (-D / 2 + 3.4);
  return {
    W, D, spots: names.flatMap((_, i) => Array.from({ length: rows }, (_, j): Point => [x(i), y(j)])),
    wells: names.flatMap((_, i) => Array.from({ length: rows }, (_, j) => rr(w, d, Math.min(3, w / 2 - 0.2, d / 2 - 0.2), x(i), y(j))).flat()),
    inks: [{ part: "Etiquetas", color: "c", region: names.flatMap((name, i) => write(name, w - 1.6, label, x(i), top)) }],
    room: [W - 22, high, -5, low],
    grip: [low, Math.min(8, high / 2)],
  };
}

// ---- Passaporte ----

export const passportCase = tin({
  label: "Estojo de passaporte com nome",
  summary: "Caixa fina de tampa corrediça para um ou mais passaportes e os cartões de embarque, com nome e destino na tampa.",
  piece: "Estojo",
  icon: "", icons: [["Só o nome", ""], ["Avião", "plane"], ["Mundo", "planet"], ["Coração", "heart"], ["Estrela", "star"], ["Sol", "sun"]],
  tint: "Carbono",
  paints: ["Estojo e tampa", "Nome", "Linha e ranhuras"],
  maxNames: 6,
  defaults: { books: 1, each: 5, line: "passaporte", ghost: true },
  fields: [field("books", "Quantos passaportes", [1, 4, 1], "", { unit: "" }), lineField("passaporte"), openField, ghostField],
  measures: [field("each", "Espessura de cada um", [4, 8, 0.5], "Com muitos carimbos e vistos ele engrossa. Meça o seu.")],
  tin: (params) => {
    const [W, D] = [138, 98];
    const deep = num(params, "books") * num(params, "each") + 1;
    return {
      W, D, deep, wells: rr(127, 90, 3, -2.2, 0), vents: circle(24, -2.2, 0),
      ...headed(params, W, D),
      ghosts: (z) => [prop("Passaporte", [{ part: "Passaporte", color: "#1E3A6E", region: rr(125, 88, 3), z0: 0, z1: deep - 1 }, { part: "Brasão", color: "#D9B45B", region: [...circle(22, 20, 0), ...rect2(-30, 0, 12, 46)], z0: deep - 1, z1: deep - 0.8 }] as Slab[], -2.2, 0, z)],
    };
  },
  notes: ["O passaporte brasileiro fechado mede perto de 125 × 88 mm. O furo no fundo serve para empurrá-lo para fora.", "Leve na bagagem de mão. Não bloqueia leitura por aproximação.", SLIDES, NO_SUPPORT],
});
const rect2 = (x: number, y: number, w: number, h: number): Poly[] => rr(w, h, 0.5, x, y);

// ---- Comprimidos ----

const DAYS: Record<string, string[]> = { week: ["SEG", "TER", "QUA", "QUI", "SEX", "SÁB", "DOM"], sunday: ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"], letters: ["S", "T", "Q", "Q", "S", "S", "D"] };
export const pillBox = tin({
  label: "Organizador de comprimidos da semana",
  summary: "Sete vãos, com os dias em português na tampa que corre: abre um dia de cada vez. Até três horários por dia.",
  piece: "Organizador",
  icon: "heart", icons: [["Só o nome", ""], ["Coração", "heart"], ["Cruz", "cross"], ["Sol", "sun"], ["Lua", "moon"], ["Flor", "flower"]],
  tint: "Menta",
  paints: ["Caixa e tampa", "Nome", "Dias e ranhuras"],
  tints: { Menta: ["#9ADBCB", "#17544A", "#1F6F62", "#BDE8DD"], Branco: ["#F7F7F5", "#1D1F27", "#7A4FD0", "#E4E5EA"], Céu: ["#2F8FE0", "#FFFFFF", "#FFE08A", "#6DB4EE"], Uva: ["#6B3FD1", "#FFFFFF", "#FFC94D", "#8A66E0"], Rosa: ["#F29AB6", "#FFFFFF", "#8C2F50", "#F7BACD"] },
  defaults: { days: "week", times: 1, cell: 19, deep: 13, ghost: true },
  fields: [choice("days", "Dias", { week: "Começa na segunda", sunday: "Começa no domingo", letters: "Só a inicial" }), field("times", "Horários por dia", [1, 3, 1], "Com dois, manhã em cima e noite embaixo.", { unit: "" }), openField, ghostField],
  measures: [field("cell", "Tamanho do vão", [15, 22.5, 0.5]), field("deep", "Profundidade", [8, 24, 1])],
  tin: (params) => {
    const [cell, times] = [num(params, "cell"), num(params, "times")];
    const d = times > 1 ? cell : cell + 9;
    const box = lanes(DAYS[String(params.days)] ?? DAYS.week, cell, d, times);
    return { ...box, deep: num(params, "deep"), ghosts: (z) => box.spots.map(([x, y], i) => prop(`Remédio ${i}`, pills(i, d), x, y, z)) };
  },
  notes: ["Não tem trava para criança: guarde fora do alcance delas.", "Não veda umidade. Remédio que precisa ficar na cartela ou na geladeira não vai aqui; na dúvida, pergunte ao farmacêutico.", SLIDES, NO_SUPPORT],
});

// ---- Chupeta ----

export const pacifierCase = tin({
  label: "Estojo de chupeta com nome",
  summary: "Caixinha arejada com argola para prender na bolsa. A chupeta que cai no passeio tem reserva limpa.",
  piece: "Estojo",
  icon: "bear", icons: [["Só o nome", ""], ["Ursinho", "bear"], ["Coelho", "bunny"], ["Coração", "heart"], ["Estrela", "star"], ["Lua", "moon"], ["Nuvem", "cloud"], ["Laço", "bow"]],
  tint: "Rosa",
  paints: ["Estojo e tampa", "Nome", "Ranhuras"],
  defaults: { wide: 48, tall: 40, deep: 46, vents: true, ghost: true },
  fields: [{ kind: "toggle", key: "vents", label: "Furos para arejar" }, openField, ghostField],
  measures: [field("wide", "Largura da chupeta", [36, 62, 1], "O escudo, no lado maior."), field("tall", "Altura da chupeta", [30, 52, 1], "O escudo, no lado menor."), field("deep", "Do bico à argola", [32, 62, 1])],
  tin: (params) => {
    const [w, d] = [num(params, "wide") + 4, num(params, "tall") + 4];
    const at = -1.5;
    return { W: w + 11, D: d + 6.4, deep: num(params, "deep") + 2, wells: rr(w, d, 12, at, 0), loop: true, vents: on(params, "vents") ? [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((j) => circle(4, at + i * 10, j * 9))) : [], ghosts: (z) => [prop("Chupeta", pacifier(w - 7, d - 7, 27.5), at, 0, z)] };
  },
  notes: ["Lave o estojo com água e sabão antes do primeiro uso e sempre que lavar a chupeta. Não vai ao esterilizador nem à água fervente: deforma.", "É estojo, não brinquedo: a tampa sai inteira. Não deixe com o bebê.", "Use PETG de cor clara, para ver a sujeira.", SLIDES, NO_SUPPORT],
});

// ---- Saquinhos ----

export const wasteBags = tin({
  label: "Porta-saquinhos para passeio",
  summary: "O rolo de saquinhos fica dentro e sai um por vez pela fenda. Argola para a guia e o nome do pet na tampa.",
  piece: "Porta-saquinhos",
  icon: "paw", icons: [["Só o nome", ""], ["Patinha", "paw"], ["Cachorro", "dog"], ["Gato", "cat"], ["Coração", "heart"], ["Estrela", "star"]],
  tint: "Folha",
  paints: ["Caixa e tampa", "Nome", "Linha e ranhuras"],
  defaults: { roll: 32, long: 60, line: "", ghost: true },
  fields: [lineField("(11) 90000-0000"), openField, ghostField],
  measures: [field("roll", "Diâmetro do rolo", [24, 42, 1], "Os rolos comuns têm de 28 a 34 mm."), field("long", "Comprimento do rolo", [50, 80, 1])],
  tin: (params) => {
    const [d, L] = [num(params, "roll") + 3, num(params, "long") + 3];
    const [W, D] = [L + 10, d + 6.4];
    return { W, D, deep: d, wells: rr(L, d, 3, -1, 0), loop: true, vents: [...rr(L - 14, 3.4, 1.6, -1, 0), ...circle(9, -1, 0)], ...headed(params, W, D), ghosts: (z) => [prop("Rolo", bagRoll(d - 3, L - 4), -1, 0, z)] };
  },
  notes: ["Passe a ponta do primeiro saquinho pela fenda do fundo antes de fechar: o círculo no meio ajuda o dedo.", "Prenda na guia com um mosquetão ou uma argola de chaveiro.", SLIDES, NO_SUPPORT],
});

// ---- Palhetas ----

export const pickCase = tin({
  label: "Estojo de palhetas com nome",
  summary: "Caixinha de bolso com dois ou três vãos para separar as palhetas por espessura.",
  piece: "Estojo",
  icon: "", icons: [["Só o nome", ""], ["Violão", "guitar"], ["Nota", "note"], ["Raio", "bolt"], ["Estrela", "star"], ["Caveira", "skull"], ["Coração", "heart"]],
  tint: "Carbono",
  paints: ["Estojo e tampa", "Nome", "Linha e ranhuras"],
  defaults: { bays: 2, deep: 9, line: "", ghost: true },
  fields: [field("bays", "Vãos", [1, 4, 1], "", { unit: "" }), lineField("banda"), openField, ghostField],
  measures: [field("deep", "Profundidade", [5, 18, 1], "Cada palheta comum tem perto de 1 mm.")],
  tin: (params) => {
    const n = num(params, "bays");
    const W = n * 30 - 1.6 + 9.6;
    const D = 39;
    return { W, D, deep: num(params, "deep"), wells: Array.from({ length: n }, (_, i) => rr(28.4, 32, 6, -W / 2 + 3.4 + 14.2 + i * 30, 0)).flat(), vents: Array.from({ length: n }, (_, i) => circle(11, -W / 2 + 17.6 + i * 30, 0)).flat(), ...headed(params, W, D), ghosts: (z) => Array.from({ length: n }, (_, i) => prop(`Palhetas ${i}`, picks(i), -W / 2 + 17.6 + i * 30, 0, z)) };
  },
  notes: ["Serve na palheta comum, de 30 × 26 mm, e na triangular pequena. Empurre pelo furo do fundo para tirar.", SLIDES, NO_SUPPORT],
});

// ---- Iscas ----

export const baitBox = tin({
  label: "Caixa de iscas com nome",
  summary: "Divisões para anzol, chumbada, girador e isca artificial pequena. Você escolhe quantas colunas e fileiras.",
  piece: "Caixa",
  icon: "", icons: [["Só o nome", ""], ["Estrela", "star"], ["Baleia", "whale"], ["Sol", "sun"], ["Raio", "bolt"], ["Gota", "drop"]],
  tint: "Folha",
  paints: ["Caixa e tampa", "Nome", "Linha e ranhuras"],
  defaults: { cols: 4, rows: 2, long: 130, wide: 86, deep: 20, line: "boa pescaria", ghost: true },
  fields: [field("cols", "Colunas", [1, 7, 1], "", { unit: "" }), field("rows", "Fileiras", [1, 4, 1], "", { unit: "" }), lineField("boa pescaria"), openField, ghostField],
  measures: [field("long", "Comprimento", [80, 175, 1]), field("wide", "Largura", [50, 130, 1]), field("deep", "Profundidade", [10, 40, 1])],
  tin: (params) => {
    const [W, D, n, m] = [num(params, "long"), num(params, "wide"), num(params, "cols"), num(params, "rows")];
    const [w, d] = [(W - 9.6 + 1.6) / n - 1.6, (D - 6.4 + 1.6) / m - 1.6];
    const spots = Array.from({ length: n * m }, (_, k): Point => [-W / 2 + 3.4 + w / 2 + (k % n) * (w + 1.6), -D / 2 + 3.2 + d / 2 + Math.floor(k / n) * (d + 1.6)]);
    return { W, D, deep: num(params, "deep"), wells: spots.flatMap(([x, y]) => rr(w, d, Math.min(4, w / 2 - 0.2, d / 2 - 0.2), x, y)), ...headed(params, W, D), ghosts: (z) => spots.map(([x, y], k) => prop(`Isca ${k}`, tackle((k % n) + Math.floor(k / n) * 2, w, d), x, y, z)) };
  },
  notes: ["Anzol solto fura: feche a tampa até o ressalto e guarde longe de criança.", "No barco e no sol, use PETG ou ASA. Molhou? Deixe aberta para secar e o anzol não enferrujar.", "Não veda: se cair na água, entra água.", SLIDES, NO_SUPPORT],
});

// ---- Dados ----

const gem = (sides: number, d: number, spin = 0): Poly[] => [normalize(Array.from({ length: sides }, (_, i): Point => { const a = ((i / sides) * 360 + spin) * (Math.PI / 180); return [(Math.cos(a) * d) / 2, (Math.sin(a) * d) / 2]; }))];
export const diceVault = tin({
  label: "Estojo de dados de RPG com nome",
  summary: "Um vão para cada dado do jogo de sete: não batem, não rolam e não somem. Nome do personagem e nível na tampa.",
  piece: "Estojo",
  icon: "", icons: [["Só o nome", ""], ["Coroa", "crown"], ["Caveira", "skull"], ["Explosão", "burst"], ["Raio", "bolt"], ["Lua", "moon"], ["Gema", "gem"], ["Estrela", "star"]],
  tint: "Uva",
  paints: ["Estojo e tampa", "Nome", "Linha e ranhuras"],
  defaults: { sets: 1, die: 24, deep: 23, line: "nível 5", ghost: true },
  fields: [field("sets", "Jogos de sete dados", [1, 2, 1], "", { unit: "" }), lineField("nível 5"), openField, ghostField],
  measures: [field("die", "Vão de cada dado", [20, 30, 0.5], "24 mm recebe o d20 comum, de 20 a 22 mm."), field("deep", "Profundidade", [18, 32, 1])],
  tin: (params) => {
    const d = num(params, "die");
    const step = d + 1.8;
    const rows = num(params, "sets") * 2;
    const W = 4 * step + 9;
    const D = (rows - 1) * step * 0.88 + d + 6.6;
    const spots = Array.from({ length: rows }, (_, j) => Array.from({ length: j % 2 ? 3 : 4 }, (_, i): Point => [-W / 2 + 3.4 + d / 2 + (i + (j % 2 ? 0.5 : 0)) * step, ((rows - 1) / 2 - j) * step * 0.88])).flat();
    const faces: [number, number][] = [[3, 21], [4, 20], [3, 20], [5, 21], [5, 21], [5, 22], [6, 21]];
    const tones = ["#C3273E", "#2F8FE0", "#FFC93C", "#2FA36B"];
    return {
      W, D, deep: num(params, "deep"), wells: spots.flatMap(([x, y]) => circle(d, x, y)), ...headed(params, W, D),
      ghosts: (z) => spots.map(([x, y], i) => prop(`Dado ${i}`, [{ part: "Dado", color: tones[Math.floor(i / 7) + (i % 2)] as "a", region: gem(faces[i % 7][0], Math.min(faces[i % 7][1], d - 1), 90), z0: 0, z1: 15, taper: 0.72 }] as Slab[], x, y, z)),
    };
  },
  notes: ["Cole um círculo de feltro no fundo de cada vão: não faz barulho e não risca.", "Dado de metal é pesado: use 1 mm a mais de profundidade e não solte a tampa.", SLIDES, NO_SUPPORT],
});

// ---- Cartões de memória ----

export const cardVault = tin({
  label: "Caixa de cartões SD e microSD",
  summary: "Um vão raso para cada cartão, que não bate no outro. Você escolhe quantos SD e quantos microSD.",
  piece: "Caixa",
  icon: "camera", icons: [["Só o nome", ""], ["Câmera", "camera"], ["Videogame", "gamepad"], ["Nuvem", "cloud"], ["Raio", "bolt"], ["Estrela", "star"]],
  tint: "Carbono",
  paints: ["Caixa e tampa", "Nome", "Linha e ranhuras"],
  defaults: { sd: 3, micro: 3, loose: 0.8, line: "backup", ghost: true },
  fields: [field("sd", "Colunas de SD", [0, 5, 1], "Dois cartões por coluna.", { unit: "" }), field("micro", "Colunas de microSD", [0, 6, 1], "Quatro cartões por coluna.", { unit: "" }), lineField("backup"), openField, ghostField],
  measures: [field("loose", "Folga do cartão", [0.4, 1.4, 0.1])],
  tin: (params) => {
    const loose = num(params, "loose");
    const [sd, micro] = [num(params, "sd"), num(params, "micro") || (num(params, "sd") ? 0 : 1)];
    const [a, b, c, e] = [24 + loose, 32 + loose, 11 + loose, 15 + loose];
    const D = 2 * b + 1.6 + 6.6;
    const W = Math.max(44, sd * (a + 1.6) + micro * (c + 1.6) - 1.6 + 9);
    const cards: { x: number; y: number; w: number; h: number }[] = [];
    let x = -W / 2 + 3.4;
    for (let i = 0; i < sd; i++, x += a + 1.6) for (const s of [1, -1]) cards.push({ x: x + a / 2, y: (s * (b + 1.6)) / 2, w: a, h: b });
    for (let i = 0; i < micro; i++, x += c + 1.6) for (let j = 0; j < 4; j++) cards.push({ x: x + c / 2, y: (1.5 - j) * (e + 2), w: c, h: e });
    return {
      W, D, deep: 2.6, wells: cards.flatMap(({ x, y, w, h }) => rr(w, h, 0.8, x, y)), vents: cards.flatMap(({ x, y, w }) => circle(w > 20 ? 11 : 6, x, y)), ...headed(params, W, D),
      ghosts: (z) => cards.map(({ x, y, w, h }, i) => prop(`Cartão ${i}`, [{ part: "Cartão", color: w > 20 ? "#20242F" : "#1B1D24", region: rr(w - loose, h - loose, 0.8), z0: 0, z1: w > 20 ? 2.1 : 1 }, { part: "Rótulo", color: ["#2F8FE0", "#E0503A", "#FFC93C"][i % 3], region: rr(w - loose - 3, (h - loose) * 0.55, 0.6, 0, h * 0.06), z0: w > 20 ? 2.1 : 1, z1: w > 20 ? 2.3 : 1.2 }] as Slab[], x, y, z)),
    };
  },
  notes: ["O cartão entra com a etiqueta para cima. Empurre pelo furo do fundo para tirar.", "Não protege de água nem de ímã forte.", SLIDES, NO_SUPPORT],
});

// ---- Parafusos ----

export const screwBox = tin({
  label: "Caixa de parafusos com etiquetas",
  summary: "Um vão para cada medida da sua lista, com a etiqueta em alto-relevo na tampa. Parafuso, bucha, arruela, conta e botão.",
  piece: "Caixa",
  icon: "", icons: [["Só o nome", ""], ["Chave", "wrench"], ["Raio", "bolt"], ["Casa", "house"], ["Carro", "car"], ["Estrela", "star"]],
  tint: "Oficina",
  tints: { Oficina: ["#2E313C", "#FFC93C", "#FFFFFF", "#3C404D"], Uva: ["#6B3FD1", "#FFFFFF", "#FFC94D", "#8A66E0"], Branco: ["#F7F7F5", "#1D1F27", "#7A4FD0", "#E4E5EA"], Coral: ["#FF7F66", "#FFFFFF", "#2B2350", "#FFA592"], Folha: ["#4F8A4C", "#FFFFFF", "#FFE08A", "#6BA368"] },
  paints: ["Caixa e tampa", "Nome", "Etiquetas e ranhuras"],
  defaults: { list: "M2, M3, M4, M5, M6, M8", cell: 24, wide: 62, deep: 20, ghost: true },
  fields: [{ kind: "text", key: "list", label: "Etiquetas", hint: "Separe por vírgula, até dez. Uma para cada vão.", placeholder: "M2, M3, M4", most: 90 }, openField, ghostField],
  measures: [field("cell", "Largura de cada vão", [14, 40, 1]), field("wide", "Comprimento do vão", [34, 110, 1]), field("deep", "Profundidade", [10, 40, 1])],
  tin: (params) => { const names = listed(params, "list").slice(0, 10); const [cell, wide, deep] = [num(params, "cell"), num(params, "wide"), num(params, "deep")]; const box = lanes(names.length ? names : ["M3"], cell, wide); return { ...box, deep, ghosts: (z) => box.spots.map(([x, y], i) => prop(`Parafusos ${i}`, screws(i, cell, wide, deep), x, y, z)) }; },
  notes: ["A tampa abre um vão de cada vez, da esquerda para a direita: ponha primeiro o que mais usa.", "Parafuso é pesado: três paredes e 15% de preenchimento bastam, mas não carregue pela tampa.", SLIDES, NO_SUPPORT],
});
