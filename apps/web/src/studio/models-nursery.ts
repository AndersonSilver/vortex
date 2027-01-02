/** Bebê e família: árvore, tag de chá de bebê, pezinhos, moldura do ultrassom, régua, divisória, laços e aniversários. */
import { blob, fitted, moved, rr, soft, turned } from "./bits";
import { text } from "./daily-bits";
import { iconOutline } from "./design";
import { boundsOf, intersect, offset, rect, shape, strokeLines, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, field, listed, mirror, NO_SUPPORT, num, on, type Params, type Slab } from "./model-kit";
import { flat, type Face, type Ink } from "./makers";
import { loop } from "./models-tags";
import { scallop } from "./models-partyware";
import { plateOutline } from "./plates";
import { magnetField, magnetHole, UPPER, write } from "./school-bits";

const BABY: [string, string][] = [["Só o nome", ""], ["Coração", "heart"], ["Estrela", "star"], ["Lua", "moon"], ["Nuvem", "cloud"], ["Ursinho", "bear"], ["Coelho", "bunny"], ["Coroa", "crown"], ["Borboleta", "butterfly"], ["Balão", "balloon"]];
const SWEET: Record<string, string[]> = { Areia: ["#F4E8D6", "#7A5A3C", "#C79A6B", "#FAF2E6"], Rosa: ["#F7C6D4", "#8C2F50", "#C2577F", "#FBDDE6"], Céu: ["#BFDDF2", "#1F4E79", "#3E7FB8", "#D9ECF8"], Menta: ["#BFE5D9", "#1F5A4B", "#3C8B74", "#D8F0E8"], Lilás: ["#D5C7F0", "#4B2A9E", "#8A66E0", "#E6DDF7"], Branco: ["#FBFBF9", "#5B432C", "#C79A4A", "#ECE8E0"], Uva: ["#6B3FD1", "#FFFFFF", "#FFC94D", "#8A66E0"] };

// ---- Árvore da família ----

const LEAVES = { round: "Redondas", heart: "Corações", leaf: "Folhas" } as const;
/** Onde fica cada pessoa: fileiras que abrem para cima, em volta do tronco. */
function crown(count: number, W: number): Point[] {
  const rows = count <= 3 ? [count] : count <= 5 ? [2, count - 2] : count <= 8 ? [2, 3, count - 5] : [2, 4, 3, count - 9];
  const pitch = W * (rows.length > 3 ? 0.225 : 0.25);
  return rows.filter((n) => n > 0).flatMap((n, i) => Array.from({ length: n }, (_, j): Point => { const t = j - (n - 1) / 2; return [t * W * (n > 3 ? 0.245 : n === 2 ? 0.44 - i * 0.02 : 0.31), W * 0.02 + i * pitch - Math.abs(t) * W * 0.03]; }));
}
const family = (params: Params) => { const names = listed(params, "names").slice(0, 12); return names.length ? names : ["Ana"]; };
const medal = (kind: string, d: number, x: number, y: number): Poly[] => (kind === "heart" ? soft(fitted(shape("heart"), d * 1.1, d, x, y), 1.2) : kind === "leaf" ? moved([blob([[-d * 0.5, -d * 0.36], [-d * 0.5, -d * 0.36], [-d * 0.38, d * 0.22], [d * 0.06, d * 0.44], [d * 0.54, d * 0.38], [d * 0.54, d * 0.38], [d * 0.42, -d * 0.2], [-d * 0.02, -d * 0.44]])], x, y) : circle(d, x, y));

export const familyTree = flat({
  label: "Árvore da família com nomes",
  summary: "Tronco com o sobrenome e uma folha para cada pessoa, até doze. Vazada: pesa pouco e a parede aparece por trás.",
  piece: "Árvore",
  icon: "", icons: [["Só o nome", ""], ["Coração", "heart"], ["Casa", "house"], ["Folha", "leaf"]],
  tint: "Floresta", tints: { Floresta: ["#6B4A32", "#FFF8EC", "#5E8F57", "#7E5B41"], Outono: ["#5B3B2A", "#FFF3DC", "#D98A3D", "#734F3B"], Branco: ["#FBFBF9", "#2E3340", "#C79A4A", "#E8E6E0"], Preto: ["#23252D", "#FFFFFF", "#8A66E0", "#3A3D49"], Rosé: ["#8C4653", "#FFF6F2", "#D98C98", "#A25F6B"] },
  paints: ["Tronco e galhos", "Nomes", "Folhas"],
  canvas: 180, maxNames: 2, elevation: 0.12,
  defaults: { size: 160, names: "Vó Rosa, Vô João, Ana, Carlos, Léo, Bia, Theo", nail: true },
  fields: [
    { kind: "text", key: "names", label: "Pessoas", hint: "Separe por vírgula, até doze. De baixo para cima: avós, pais, filhos.", placeholder: "Vó Rosa, Vô João, Ana, Carlos", most: 160 },
    { kind: "toggle", key: "nail", label: "Furo para pendurar", hint: "Dois furos de 3 mm. Sem eles, use fita dupla face." },
  ],
  measures: [field("size", "Largura", [120, 240, 1], "Até 176 mm cabe na mesa de 180 mm.")],
  thick: [3.2, 2.4, 5], trim: false,
  shapeLabel: "Folhas",
  shapes: Object.fromEntries(Object.entries(LEAVES).map(([kind, name]) => [kind, [name, (params): Face => {
    const W = num(params, "size");
    const d = W * 0.215;
    const spots = crown(family(params).length, W);
    const foot: Point = [0, -W * 0.3];
    const sign = rr(W * 0.66, W * 0.17, 5, 0, -W * 0.385);
    const fork: Point = [0, -W * 0.13];
    const curve = ([x, y]: Point): Point[] => Array.from({ length: 13 }, (_, i): Point => { const t = i / 12; const [bx, by] = [x * 0.35, fork[1] + (y - fork[1]) * 0.25]; return [(1 - t) ** 2 * fork[0] + 2 * t * (1 - t) * bx + t * t * x, (1 - t) ** 2 * fork[1] + 2 * t * (1 - t) * by + t * t * y]; });
    const trunk = [blob([[-W * 0.035, fork[1] + 4], [-W * 0.04, -W * 0.2], [-W * 0.11, foot[1] - 2], [-W * 0.11, foot[1] - 2], [W * 0.11, foot[1] - 2], [W * 0.11, foot[1] - 2], [W * 0.04, -W * 0.2], [W * 0.035, fork[1] + 4]])];
    const leaves = spots.flatMap(([x, y]) => medal(kind, d, x, y));
    const plate = soft(unite(union([...trunk, ...sign, ...strokeLines(spots.map(curve), W * 0.034)]), leaves), 0, 2.4);
    const nails = on(params, "nail") ? [-1, 1].flatMap((side) => circle(3.2, side * W * 0.29, -W * 0.385)) : [];
    return { plate, cuts: nails, room: [W * 0.5, W * 0.125, 0, -W * 0.385] };
  }]])),
  inks: (_, params) => {
    const W = num(params, "size");
    const d = W * 0.215;
    const names = family(params);
    const spots = crown(names.length, W);
    const words = names.flatMap((name, i) => write(name, d * 0.8, d * 0.27, ...spots[i]));
    const discs = spots.flatMap(([x, y]) => offset(medal(String(params.body), d, x, y), -1.2));
    return [{ part: "Folhas", color: "c", high: 0.6, region: subtract(discs, words) }, { part: "Pessoas", color: "b", high: 1, region: words }];
  },
  notes: ["Quem chega depois cabe: acrescente o nome e imprima de novo.", "Passa de doze pessoas? Faça uma árvore para cada lado da família.", NO_SUPPORT],
});

// ---- Tag de chá de bebê ----

export const showerTag = flat({
  label: "Tag de chá de bebê com nome",
  summary: "Etiqueta redonda para a lembrancinha: nome do bebê, figura e data. Saem dezenas numa mesa só.",
  piece: "Tag",
  icon: "bear", icons: BABY, stacked: true,
  tint: "Areia", tints: SWEET,
  paints: ["Tag", "Nome e figura", "Frase e filete"],
  maxNames: 30, canvas: 110,
  defaults: { size: 52 },
  line: "CHÁ DE BEBÊ", verso: "",
  measures: [field("size", "Tamanho", [36, 90, 1])],
  thick: [2, 1.6, 3],
  shapes: {
    round: ["Redonda", (params) => tagFace(circle(num(params, "size")), params, [0.68, 0.66, 0, -0.03])],
    scallop: ["Babado", (params) => tagFace(scallop(num(params, "size"), 18), params, [0.64, 0.62, 0, -0.03])],
    cloud: ["Nuvem", (params) => tagFace(plateOutline("cloud", num(params, "size") * 1.2, num(params, "size") * 0.9), params, [0.8, 0.54, 0, -0.08])],
    heart: ["Coração", (params) => tagFace(soft(fitted(shape("heart"), num(params, "size") * 1.1, num(params, "size")), 2), params, [0.66, 0.54, 0, 0.05])],
  },
  notes: ["Passe uma fita de cetim de até 4 mm pelo furo.", "Para muitas iguais, multiplique no fatiador: cabem de nove a doze na mesa de 180 mm.", "Peça pequena: fica na embalagem, longe do bebê.", NO_SUPPORT],
});
function tagFace(plate: Poly[], params: Params, [w, h, x, y]: [number, number, number, number]): Face {
  const d = num(params, "size");
  const top = boundsOf(intersect(plate, [rect(-1.5, -300, 1.5, 300)]))!.maxY;
  const one = loop(plate, 0, top + 2.2, 4.4);
  return { plate: one.plate, cuts: one.hole, room: [d * w, d * h, d * x, d * y] };
}

// ---- Pezinhos ----

/** Um pé direito de bebê, de sola, numa caixa de 1 de altura. */
function foot(h: number, x: number, y: number, angle: number, flip: boolean): Poly[] {
  const sole = [blob([[-0.02, 0.2], [0.17, 0.16], [0.2, 0.02], [0.13, -0.16], [0.14, -0.34], [0.04, -0.48], [-0.1, -0.44], [-0.15, -0.28], [-0.12, -0.1], [-0.18, 0.06]], 10)];
  const toes: [number, number, number][] = [[-0.16, 0.31, 0.155], [-0.03, 0.345, 0.115], [0.075, 0.325, 0.1], [0.165, 0.275, 0.09], [0.235, 0.2, 0.08]];
  const one = [...sole, ...toes.flatMap(([tx, ty, d]) => circle(d, tx, ty))];
  return turned(transform(flip ? mirror(one) : one, h, 0, 0, 0), angle, x, y);
}
export const feetMagnet = flat({
  label: "Ímã de pezinhos com nome e data",
  summary: "Os dois pezinhos do bebê com nome, data, peso e altura. Ímã atrás para a geladeira, ou lembrança de maternidade.",
  piece: "Ímã",
  icon: "", icons: BABY,
  tint: "Rosa", tints: SWEET,
  paints: ["Placa", "Nome", "Filete e frase", "Pezinhos"],
  tone: "#C2577F",
  maxNames: 20, canvas: 120,
  defaults: { size: 72, magnet: "10x2" },
  line: "12·01·2027 · 3,2 kg · 49 cm",
  fields: [magnetField("O ímã entra por trás, com uma gota de cola.")],
  measures: [field("size", "Tamanho", [50, 110, 1])],
  thick: [4, 2.4, 6],
  shapes: {
    heart: ["Coração", (params) => { const d = num(params, "size"); return { plate: soft(fitted(shape("heart"), d * 1.12, d * 1.06), 3), room: [d * 0.7, d * 0.2, 0, -d * 0.11], line: [d * 0.8, d * 0.07, 0, d * 0.055] }; }],
    cloud: ["Nuvem", (params) => { const d = num(params, "size"); return { plate: plateOutline("cloud", d * 1.25, d * 0.98), room: [d * 0.94, d * 0.34, 0, -d * 0.24] }; }],
    round: ["Redondo", (params) => { const d = num(params, "size"); return { plate: circle(d * 1.06), room: [d * 0.68, d * 0.28, 0, -d * 0.2] }; }],
    square: ["Quadrado", (params) => { const d = num(params, "size"); return { plate: rr(d, d, 8), room: [d * 0.84, d * 0.34, 0, -d * 0.25] }; }],
  },
  inks: (_, params) => {
    const d = num(params, "size");
    const [h, y] = params.body === "heart" ? [d * 0.36, d * 0.29] : [d * 0.42, d * (params.body === "cloud" ? 0.13 : 0.2)];
    return [{ part: "Pezinhos", color: "d", high: 1, region: [...foot(h, -h * 0.34, y, 10, false), ...foot(h, h * 0.34, y, -10, true)] }];
  },
  hollow: (face, params) => { const { hole, deep } = magnetHole(params, face.plate); return { region: hole, deep }; },
  notes: ["Cole o ímã bem firme e confira: ímã solto é perigo grave se for engolido. Fica fora do alcance de criança.", "Sem ímã, a placa pode ficar mais fina: 2,4 mm.", NO_SUPPORT],
});

// ---- Moldura do ultrassom ----

export const scanFrame = flat({
  label: "Moldura do ultrassom e do bebê",
  summary: "Duas janelas lado a lado: o ultrassom e a primeira foto, com nome em cima e legenda embaixo de cada uma.",
  piece: "Moldura",
  icon: "heart", icons: BABY,
  tint: "Branco", tints: SWEET,
  paints: ["Moldura e pé", "Nome", "Filete e legendas"],
  canvas: 180, maxNames: 2, elevation: 0.12,
  defaults: { pw: 70, ph: 92, one: "NA BARRIGA", two: "NO COLO", mount: "stand", ghost: true },
  fields: [
    { kind: "text", key: "one", label: "Legenda da esquerda", placeholder: "NA BARRIGA", most: 20 },
    { kind: "text", key: "two", label: "Legenda da direita", placeholder: "NO COLO", most: 20 },
    choice("mount", "Onde fica", { stand: "Em pé, com base", none: "Na parede, com fita" }),
    { kind: "toggle", key: "ghost", label: "Mostrar as fotos", hint: "Só na tela." },
  ],
  measures: [field("pw", "Largura da foto", [50, 100, 1], "Foto 7 × 10: 70 e 100 mm. Com 70 mm as duas cabem na mesa de 180 mm."), field("ph", "Altura da foto", [50, 130, 1])],
  thick: [4.4, 3.6, 6],
  shapes: { rounded: ["Reta", (params) => scanFace(params)], soft: ["Cantos redondos", (params) => scanFace(params)] },
  foot: (params) => (params.mount === "stand" ? num(params, "pw") * 1.7 : 0),
  inks: (_, params) => { const [pw, ph] = [num(params, "pw"), num(params, "ph")]; return [{ part: "Legendas", color: "c", region: ([["one", -1], ["two", 1]] as const).flatMap(([key, s]) => write(UPPER(text(params, key)), pw - 12, 5.4, (s * (pw + 9)) / 2, -ph / 2 - 8)) }]; },
  hollow: (_, params) => { const [pw, ph] = [num(params, "pw"), num(params, "ph")]; return { region: [-1, 1].flatMap((s) => rr(pw + 1, ph + 1, 1, (s * (pw + 9)) / 2, 0)), deep: num(params, "depth") - 1.6 }; },
  also: ({ params, T }) => {
    if (!on(params, "ghost")) return {};
    const [pw, ph] = [num(params, "pw"), num(params, "ph")];
    const at = (s: number) => (s * (pw + 9)) / 2;
    const fan = intersect([blob([[0, ph * 0.3], [0, ph * 0.3], [pw * 0.4, -ph * 0.26], [pw * 0.4, -ph * 0.26], [0, -ph * 0.38], [-pw * 0.4, -ph * 0.26], [-pw * 0.4, -ph * 0.26]])], [rect(-pw / 2, -ph / 2, pw / 2, ph / 2)]);
    const child = union([...circle(pw * 0.26, -pw * 0.1, -ph * 0.06), blob([[pw * 0.02, -ph * 0.02], [pw * 0.24, -ph * 0.12], [pw * 0.16, -ph * 0.27], [-pw * 0.06, -ph * 0.24], [-pw * 0.04, -ph * 0.12]])]);
    const z = T - 1.8;
    return { ghosts: [{ name: "Fotos", slabs: clean([
      { part: "Filme", color: "#14161C", region: [rect(at(-1) - pw / 2, -ph / 2, at(-1) + pw / 2, ph / 2)], z0: z - 0.3, z1: z },
      { part: "Leque", color: "#5C6370", region: moved(fan, at(-1), 0), z0: z, z1: z + 0.1 },
      { part: "Bebê", color: "#C9CED8", region: moved(child, at(-1), 0), z0: z + 0.1, z1: z + 0.2 },
      { part: "Foto", color: "#DCEBF5", region: [rect(at(1) - pw / 2, -ph / 2, at(1) + pw / 2, ph / 2)], z0: z - 0.3, z1: z },
      { part: "Manta", color: "#F7C6D4", region: moved([blob([[-pw * 0.3, -ph * 0.5], [-pw * 0.3, -ph * 0.5], [-pw * 0.34, -ph * 0.16], [0, ph * 0.02], [pw * 0.34, -ph * 0.16], [pw * 0.3, -ph * 0.5], [pw * 0.3, -ph * 0.5]])], at(1), 0), z0: z, z1: z + 0.1 },
      { part: "Rosto", color: "#E9BE98", region: circle(pw * 0.38, at(1), ph * 0.1), z0: z + 0.1, z1: z + 0.2 },
    ] as Slab[]) }] };
  },
  notes: ["As fotos entram por trás, no rebaixo. Prenda com dois pedaços de fita.", "Ultrassom é papel térmico e apaga: escaneie e imprima em papel de foto antes de emoldurar.", NO_SUPPORT],
});
function scanFace(params: Params): Face {
  const [pw, ph] = [num(params, "pw"), num(params, "ph")];
  const W = pw * 2 + 9 + 24;
  const plate = rr(W, ph + 46, params.body === "soft" ? 14 : 4, 0, 4);
  const cuts = [-1, 1].flatMap((s) => rr(pw - 5, ph - 5, params.body === "soft" ? 8 : 2, (s * (pw + 9)) / 2, 0));
  return { plate, cuts, room: [W - 34, 15.5, 0, ph / 2 + 14] };
}

// ---- Régua de crescimento ----

export const growthRuler = flat({
  label: "Régua de crescimento de encaixe",
  summary: "Gomos de 15 cm que se encaixam na parede, com número a cada 5 cm e o nome no de cima. Comece na altura que quiser.",
  piece: "Gomo",
  icon: "star", icons: BABY,
  tint: "Menta", tints: SWEET,
  paints: ["Régua", "Nome e números", "Riscos"],
  canvas: 180, maxNames: 1, elevation: 0.1, azimuth: -0.2,
  defaults: { from: 60, count: 5, size: 44 },
  fields: [field("from", "Começa em", [0, 90, 5], "60 cm poupa material: antes disso o bebê ainda não fica em pé.", { unit: "cm" }), field("count", "Gomos de 15 cm", [2, 10, 1], "Cinco gomos a partir de 60 cm vão até 135 cm.", { unit: "" })],
  measures: [field("size", "Largura", [36, 70, 1])],
  thick: [2.4, 1.8, 4], trim: false,
  shapes: { bar: ["Reta", (params) => rulerFace(params, 2)], wave: ["Ondas", (params) => rulerFace(params, 9)] },
  variants: { list: (params) => Array.from({ length: num(params, "count") }, (_, i) => `${num(params, "from") + (num(params, "count") - i) * 15} cm`), across: 10, solo: true },
  inks: (_, params, variant, index): Ink[] => {
    const W = num(params, "size");
    const top = parseInt(variant || "75", 10);
    const ticks = Array.from({ length: 15 }, (_, i) => i + 1).map((cm) => { const y = 75 - cm * 10; const long = (top - cm) % 10 === 0 ? 15 : (top - cm) % 5 === 0 ? 11 : 6; return rect(-W / 2 + 1.4, y - 0.5, -W / 2 + long, y + 0.5); });
    const numbers = [0, 5, 10].filter((cm) => cm > 0 || index > 0).flatMap((cm) => write(String(top - cm), W * 0.46, 11, W * 0.14, 75 - cm * 10 - (cm ? 0 : 7.4)));
    return [{ part: "Riscos", color: "c", region: ticks }, { part: "Números", color: "b", high: 0.8, region: numbers }];
  },
  notes: ["Meça do chão antes de colar: o número de baixo do primeiro gomo é a altura em que ele começa.", "Prenda com fita dupla face de boa aderência, uma tira por gomo, sem furar a parede.", "Anote a data a lápis ao lado do risco, ou cole um adesivo.", "Com AMS, todos os gomos saem com a mesma troca de cor: agrupe-os na mesma mesa.", NO_SUPPORT],
});
function rulerFace(params: Params, soften: number): Face {
  const W = num(params, "size");
  const knob = (y: number, grow: number) => unite(circle(13 + grow * 2, W * 0.12, y + 8), [rect(W * 0.12 - 3.4 - grow, y - 1, W * 0.12 + 3.4 + grow, y + 6)]);
  const side = soften > 4 ? Array.from({ length: 5 }, (_, i) => circle(30, W / 2 - 11.4, -60 + i * 30)).flat() : [];
  const body = soften > 4 ? unite([rect(-W / 2, -75, W / 2 - 8, 75)], intersect(side, [rect(-W, -75, W, 75)])) : [rect(-W / 2, -75, W / 2, 75)];
  return { plate: unite(body, knob(75, 0)), cuts: knob(-75, 0.15), room: [W * 0.74, 20, W * 0.02, 75 - 20] };
}

// ---- Divisória de cabideiro ----

export const closetDivider = flat({
  label: "Divisória de cabideiro por tamanho",
  summary: "Discos que separam as roupinhas por tamanho no cabideiro, um para cada etiqueta que você escrever, com o nome do bebê.",
  piece: "Divisória",
  icon: "", icons: BABY,
  tint: "Céu", tints: SWEET,
  paints: ["Divisória", "Nome", "Tamanho e filete"],
  canvas: 140, maxNames: 2,
  defaults: { size: 92, rod: 32, sizes: "RN, P, M, G, GG" },
  fields: [{ kind: "text", key: "sizes", label: "Tamanhos", hint: "Separe por vírgula, até dez. Serve também para dias da semana.", placeholder: "RN, P, M, G, GG", most: 90 }],
  measures: [field("size", "Tamanho", [76, 130, 1]), field("rod", "Diâmetro do varão", [14, 40, 0.5], "Meça o seu. O mais comum é 25 ou 32 mm.")],
  thick: [2.4, 2, 4],
  shapes: {
    round: ["Redonda", (params) => dividerFace(circle(num(params, "size")), params, 0)],
    cloud: ["Nuvem", (params) => dividerFace(plateOutline("cloud", num(params, "size") * 1.2, num(params, "size") * 0.98), params, -2)],
    bear: ["Ursinho", (params) => { const d = num(params, "size"); return dividerFace(soft(union([...circle(d * 0.94, 0, -d * 0.03), ...[-1, 1].flatMap((s) => circle(d * 0.3, s * d * 0.35, d * 0.37))]), 0, 3), params, 0); }],
  },
  variants: { list: (params) => { const list = listed(params, "sizes").slice(0, 10); return list.length ? list : ["RN"]; }, across: 3 },
  inks: (_, params, variant) => { const d = num(params, "size"); return [{ part: "Tamanho", color: "c", high: 0.8, region: write(variant || "RN", d * 0.46, d * 0.19, 0, -d * 0.35) }]; },
  notes: ["Entra por cima do varão, sem tirar a barra do lugar.", "Conforme o bebê cresce, é só trocar a lista e imprimir os próximos tamanhos.", NO_SUPPORT],
});
function dividerFace(plate: Poly[], params: Params, dy: number): Face {
  const [d, rod] = [num(params, "size"), num(params, "rod") + 1.4];
  const y = d * 0.13;
  // O varão entra por cima, sem forçar: o disco fica pendurado pelo peso.
  const mouth = [rect(-rod / 2, y, rod / 2, d)];
  return { plate: soft(subtract(plate, [...circle(rod, 0, y), ...mouth]), 1.2), room: [d * 0.66, d * 0.14, 0, y - rod / 2 - d * 0.105 + dy] };
}

// ---- Organizador de laços ----

export const bowHanger = flat({
  label: "Organizador de laços e presilhas",
  summary: "Nome em cima e tiras onde as presilhas prendem, com barra para as tiaras. Pendura na parede do quarto.",
  piece: "Organizador",
  icon: "bow", icons: [["Laço", "bow"], ...BABY],
  tint: "Rosa", tints: SWEET,
  paints: ["Organizador", "Nome e figura", "Filete"],
  canvas: 180, maxNames: 3, elevation: 0.12,
  defaults: { size: 140, strips: 3, long: 112, pegs: true, ghost: true },
  fields: [field("strips", "Tiras", [2, 5, 1], "", { unit: "" }), { kind: "toggle", key: "pegs", label: "Ganchos embaixo", hint: "Para tiara e elástico." }, { kind: "toggle", key: "ghost", label: "Mostrar os laços", hint: "Só na tela." }],
  measures: [field("size", "Largura", [100, 176, 1]), field("long", "Comprimento das tiras", [70, 120, 1])],
  thick: [3, 2.4, 5],
  shapes: Object.fromEntries((["cloud", "arch", "rounded"] as const).map((kind) => [kind, [{ cloud: "Nuvem", arch: "Arco", rounded: "Reta" }[kind], (params): Face => {
    const [W, long, count] = [num(params, "size"), num(params, "long"), num(params, "strips")];
    const H = W * (kind === "cloud" ? 0.38 : 0.3);
    const top = moved(plateOutline(kind, W, H), 0, long / 2);
    const low = long / 2 - H / 2 - long + 10;
    const xs = stripsAt(W, count);
    const bar = rr(W * 0.86, 11, 5, 0, low);
    const pegs = on(params, "pegs") ? [-1, 0, 1].flatMap((i) => strokeLines([[[i * W * 0.3 - 5, low], [i * W * 0.3 - 5, low], [i * W * 0.3 - 5, low - 13], [i * W * 0.3 - 2, low - 18], [i * W * 0.3 + 4, low - 19.5], [i * W * 0.3 + 10, low - 17], [i * W * 0.3 + 12, low - 12]].slice(1) as Point[]], 4.4)) : [];
    const plate = soft(unite(union([...top, ...bar, ...pegs]), xs.map((x) => rect(x - 7, low, x + 7, long / 2))), 0.6, 2);
    const nails = [-1, 1].flatMap((s) => circle(3.4, s * W * (kind === "cloud" ? 0.36 : 0.43), long / 2 - (kind === "cloud" ? H * 0.22 : 0)));
    return { plate, cuts: nails, room: [W * (kind === "cloud" ? 0.58 : 0.72), H * 0.52, 0, long / 2 - H * (kind === "rounded" ? 0 : 0.05)] };
  }]])),
  also: ({ params, T }) => {
    if (!on(params, "ghost")) return {};
    const [W, long, count] = [num(params, "size"), num(params, "long"), num(params, "strips")];
    const H = W * (params.body === "cloud" ? 0.38 : 0.3);
    const tones = ["#8C2F50", "#FFC93C", "#7A4FD0", "#FFFFFF", "#3E9BE0", "#FF7F66"];
    const first = long / 2 - H / 2 - 13;
    return { ghosts: [{ name: "Laços", slabs: clean(stripsAt(W, count).flatMap((x, i) => [0, 1, 2].filter((j) => first - j * 27 > -long / 2 - H / 2 + 26).map((j): Slab => ({ part: `Laço ${i}${j}`, color: tones[(i * 2 + j) % tones.length] as "a", region: fitted(iconOutline("bow"), 24, 20, x, first - j * 27), z0: T + 0.6, z1: T + 5 })))) }] };
  },
  notes: ["As tiras têm 14 mm: presilha bico de pato e clipe comum prendem direto nelas.", "Dois pregos ou fita dupla face. Não pendure dentro do berço nem ao alcance do bebê.", NO_SUPPORT],
});
const stripsAt = (W: number, count: number) => Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * ((W * 0.72) / Math.max(1, count - 1)));

// ---- Aniversários da família ----

const MONTHS = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
/** "Ana 12/03" vira [3, 12, "Ana"]. O que não tem data fica de fora. */
const birthdays = (params: Params) => listed(params, "dates").map((item) => { const found = item.match(/^(.*?)\s*(\d{1,2})\s*[/.-]\s*(\d{1,2})/); return found ? { name: found[1].trim(), day: Number(found[2]), month: Number(found[3]) } : null; }).filter((one): one is { name: string; day: number; month: number } => !!one && one.month >= 1 && one.month <= 12);
export const birthdayGarland = flat({
  label: "Guirlanda de aniversários da família",
  summary: "Placa com o sobrenome e doze plaquinhas de mês penduradas, com o nome e o dia de cada aniversário. Você escreve a lista.",
  piece: "Placa",
  icon: "heart", icons: [["Coração", "heart"], ["Balão", "balloon"], ["Presente", "gift"], ["Casa", "house"], ["Estrela", "star"], ["Só o nome", ""]],
  tint: "Branco", tints: SWEET,
  paints: ["Placas", "Nome e pessoas", "Meses e filete"],
  canvas: 180, maxNames: 1, elevation: 0.08, azimuth: -0.2,
  defaults: { size: 176, dates: "Ana 12/01, Léo 03/02, Vó Rosa 19/03, Carlos 08/05, Bia 27/05, Theo 15/08, Vô João 02/10, Lia 21/12", empty: true },
  line: "NOSSOS ANIVERSÁRIOS",
  fields: [
    { kind: "text", key: "dates", label: "Aniversários", hint: "Nome e dia/mês, separados por vírgula. Até três por mês.", placeholder: "Ana 12/01, Léo 03/02", most: 400 },
    { kind: "toggle", key: "empty", label: "Imprimir os meses sem ninguém", hint: "Sem eles, a guirlanda fica só com os meses da sua família." },
  ],
  measures: [field("size", "Largura", [150, 240, 1], "Até 176 mm cabe na mesa de 180 mm.")],
  thick: [2.4, 2, 4],
  shapes: Object.fromEntries((["rounded", "cloud", "ticket"] as const).map((kind) => [kind, [{ rounded: "Reta", cloud: "Nuvem", ticket: "Ingresso" }[kind], (params): Face => {
    const W = num(params, "size");
    const H = kind === "cloud" ? W * 0.36 : 44;
    const spots = monthColumns(params);
    const plate = plateOutline(kind, W, H);
    const nails = [-1, 1].flatMap((s) => circle(3.4, s * W * (kind === "cloud" ? 0.32 : 0.46), kind === "cloud" ? -H * 0.12 : H / 2 - 8));
    return { plate, cuts: [...nails, ...spots.map((x) => circle(3, x, -H / 2 + 5)).flat()], room: [W * (kind === "cloud" ? 0.54 : 0.76), H * 0.56, 0, kind === "cloud" ? 0 : H * 0.07] };
  }]])),
  also: ({ params, T, face }) => {
    const W = num(params, "size");
    const low = boundsOf(face.plate)!.minY;
    const columns = monthColumns(params);
    const pitch = columns.length > 1 ? columns[1] - columns[0] : W;
    const [w, h] = [Math.min(pitch - 5, 46), 30];
    const months = shownMonths(params);
    const people = birthdays(params);
    const cord: Slab[] = [];
    const objects = months.map((month, i) => {
      const [x, y] = [columns[i % columns.length], low - 12 - h / 2 - Math.floor(i / columns.length) * (h + 12)];
      const plate = moved(plateOutline("ticket", w, h), x, y);
      const last = i + columns.length >= months.length;
      const outline = subtract(plate, [...circle(2.8, x, y + h / 2 - 3.6), ...(last ? [] : circle(2.8, x, y - h / 2 + 3.4))]);
      cord.push({ part: "Fio", color: "#C9B79C", region: [rect(x - 0.5, y + h / 2 - 4, x + 0.5, y + h / 2 + (i < columns.length ? 17 : 15.6))], z0: T * 0.4, z1: T * 0.4 + 0.8 });
      const mine = people.filter((one) => one.month === month).sort((a, b) => a.day - b.day).slice(0, 3);
      const name = write(MONTHS[month - 1], w * 0.6, 5, x, y + h / 2 - 9);
      const lines = mine.flatMap((one, j) => write(`${one.day} ${one.name}`, w - 7, mine.length > 2 ? 3.9 : 4.6, x, y + 1.2 - j * (mine.length > 2 ? 5.2 : 6.4) - (mine.length === 1 ? 2 : 0)));
      return { name: `Mês ${MONTHS[month - 1]}`, slabs: clean([
        { part: "Mês", color: "a", region: offset(outline, -0.3), z0: 0, z1: 0.4 },
        { part: "Mês", color: "a", region: outline, z0: 0.4, z1: T },
        { part: "Nome do mês", color: "c", region: name, z0: T, z1: T + 0.6 },
        { part: "Pessoas", color: "b", region: lines, z0: T, z1: T + 0.6 },
      ] as Slab[]) };
    });
    const rows = Math.ceil(months.length / columns.length);
    const bottom = low - 12 - rows * (h + 12) + 8;
    return { objects, ghosts: [{ name: "Fio", slabs: clean(cord) }], ground: bottom, size: { width: W, height: boundsOf(face.plate)!.maxY - bottom, depth: T + 0.8 }, warnings: people.length < listed(params, "dates").length ? ["Um aniversário ficou de fora: escreva nome e dia/mês, como “Ana 12/03”."] : [] };
  },
  notes: ["Ligue as plaquinhas com barbante, fio encerado ou argolinhas de 6 mm.", "Nasceu alguém? Reescreva a lista e imprima só o mês dele.", NO_SUPPORT],
});
const shownMonths = (params: Params) => { const all = Array.from({ length: 12 }, (_, i) => i + 1); const busy = new Set(birthdays(params).map(({ month }) => month)); const list = on(params, "empty") ? all : all.filter((month) => busy.has(month)); return list.length ? list : all; };
const monthColumns = (params: Params) => { const W = num(params, "size"); const count = Math.min(4, shownMonths(params).length); const pitch = params.body === "cloud" ? W * 0.2 : W * 0.245; return Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * pitch); };
