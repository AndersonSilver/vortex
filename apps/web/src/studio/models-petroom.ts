/** Mais coisas de bicho: comedouro lento, pata na mão, barril de petisco, porta-guia, arranhador, pazinha de areia e comedouro de pássaros. */
import { fitted, rr, soft } from "./bits";
import { filled, RAINY } from "./daily-bits";
import { designRegion, iconOutline } from "./design";
import { intersect, offset, rect, shape, strokeLines, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, EMPTY, field, inlaidFace, moods, NO_SUPPORT, num, on, patternGroup, PATTERN_DEFAULTS, type Built, type BuiltObject, type Params, type Slab, type StudioModel } from "./model-kit";
import { box, curl, flat, ghostField, LIGHT, prop, rooted, wall, WALL_NOTE } from "./makers";
import { named, printOn } from "./models-class";
import { color, cutWarning, pair, turnedPart, standing } from "./models-school";
import { fluted, neckSlab, skirtSlabs } from "./models-screw";
import { plateOutline } from "./plates";
import { BASE, noBorder } from "./school-bits";
import { renameBeside } from "./snug";

const PETS: [string, string][] = [["Só o nome", ""], ["Patinha", "paw"], ["Cachorro", "dog"], ["Gato", "cat"], ["Coração", "heart"], ["Estrela", "star"]];
const FOOD = "Ração e água: use PETG, cinco camadas de tampo, e lave à mão todo dia com água morna e sabão. Não vai à lava-louças.";

// ---- Comedouro lento ----

const RIDGES: Record<string, [label: string, draw: (w: number, d: number) => Poly[]]> = {
  waves: ["Ondas", (w, d) => strokeLines([-1.5, -0.5, 0.5, 1.5].map((j) => Array.from({ length: 41 }, (_, i): Point => [-w * 0.4 + (w * 0.8 * i) / 40, j * d * 0.215 + Math.sin((i / 40) * Math.PI * 4 + (j > 0 ? Math.PI : 0)) * d * 0.045])), 5)],
  maze: ["Labirinto", (w, d) => strokeLines([[0.17, 40, 400], [0.29, 220, 520], [0.41, 20, 340]].flatMap(([k, from, to]) => [[from, from + (to - from) * 0.44], [from + (to - from) * 0.56, to]].map(([a, b]) => Array.from({ length: 25 }, (_, i): Point => { const at = ((a + ((b - a) * i) / 24) * Math.PI) / 180; return [Math.cos(at) * w * k, Math.sin(at) * d * k]; }))), 5)],
  bones: ["Ossinhos", (w, d) => ([[-0.24, 0.24, 20], [0.2, 0.25, -30], [0, 0, 0], [-0.24, -0.23, -25], [0.23, -0.24, 20]] as const).flatMap(([x, y, turn]) => transform(soft(union([rect(-11, -3.6, 11, 3.6), ...[-1, 1].flatMap((a) => [-1, 1].flatMap((b) => circle(10, a * 12, b * 4)))]), 0.5, 2), 1, turn, x * w, y * d))],
  posts: ["Pinos", (w, d) => Array.from({ length: 25 }, (_, i): Point => [((i % 5) - 2) * w * 0.17 + (Math.floor(i / 5) % 2 ? w * 0.085 : 0), (Math.floor(i / 5) - 2) * d * 0.17]).filter(([x]) => x < w * 0.4).flatMap(([x, y]) => circle(11, x, y))],
};
const bowl = (params: Params) => rr(num(params, "wide"), num(params, "wide") * 0.86, num(params, "wide") * 0.24);
export const slowFeeder = box({
  label: "Comedouro lento com nome",
  summary: "Tigela com obstáculos no fundo: o bicho come devagar, engole menos ar e se distrai. Quatro desenhos e três portes.",
  piece: "Comedouro",
  icon: "paw", icons: PETS,
  tint: "Céu", elevation: 0.8,
  paints: ["Comedouro", "Nome", "Placa"],
  defaults: { ridge: "waves", wide: 168, high: 40, bump: 20, ghost: false },
  fields: [choice("ridge", "Obstáculos", Object.fromEntries(Object.entries(RIDGES).map(([kind, [label, draw]]) => [kind, [label, () => subtract(rr(100, 86, 24), draw(94, 80))]]))), ghostField],
  measures: [field("wide", "Largura", [110, 220, 1], "110 a 130 para gato e cão pequeno; 170 para médio; 220 para grande, na mesa de 256 mm."), field("high", "Altura da borda", [26, 60, 1]), field("bump", "Altura dos obstáculos", [8, 36, 1], "Focinho curto pede obstáculo baixo, de 8 a 12 mm.")],
  plan: (params) => {
    const outline = bowl(params);
    const [W, high] = [num(params, "wide"), num(params, "high")];
    const inner = offset(outline, -3);
    const ridges = intersect((RIDGES[String(params.ridge)] ?? RIDGES.waves)[1](W - 6, W * 0.86 - 6), offset(inner, -7));
    const bump = Math.min(num(params, "bump"), high - 6);
    return {
      W, D: W * 0.86, outline, front: high, plate: W * 0.62,
      zones: [{ region: outline, top: high }],
      wells: [{ region: subtract(inner, ridges), floor: 2.8 }, { region: inner, floor: 2.8 + bump }],
      ghosts: (bottom) => [prop("Ração", clean(Array.from({ length: 56 }, (_, i): Slab => { const a = i * 2.4; const r = Math.sqrt(i / 56) * W * 0.38; const at: Point = [Math.cos(a) * r, Math.sin(a) * r * 0.84]; return { part: `Grão ${i % 2}`, color: i % 2 ? "#9A6237" : "#B57A45", region: intersect([rect(at[0] - 0.1, at[1] - 0.1, at[0] + 0.1, at[1] + 0.1)], ridges).length ? [] : circle(8, ...at), z0: 0, z1: 5 }; })), 0, 0, bottom + 2.9)],
    };
  },
  notes: [FOOD, "Cole quatro pés de silicone embaixo: o comedouro não anda pela cozinha.", "Roeu a borda? Troque. Caco de plástico faz mal.", "Cão com problema de estômago ou de focinho: fale antes com quem cuida da saúde dele.", NO_SUPPORT],
});

// ---- Pata na mão ----

const finger = (x: number, y: number, long: number, turn: number, w: number): Poly[] => { const a = (turn * Math.PI) / 180; return strokeLines([[[x, y], [x + Math.sin(a) * long, y + Math.cos(a) * long]]], w); };
/** Mão aberta vista pela palma, em 100 de altura, centrada. */
const hand = (): Poly[] => soft(union([...rr(46, 48, 17, 0, -24), ...finger(-16, -10, 40, -11, 12), ...finger(-5.4, -6, 48, -3, 12.6), ...finger(5.8, -6, 46, 5, 12.4), ...finger(16.5, -10, 36, 14, 11), ...finger(-15, -34, 32, -54, 13)]), 0.5, 1.4);
export const pawHand = flat({
  label: "Pata na mão com nome",
  summary: "A mão aberta e a patinha dentro dela, com nome e datas. Lembrança de quem foi, ou de quem acabou de chegar.",
  piece: "Placa",
  icon: "", icons: [["Só o nome", ""], ["Coração", "heart"], ["Estrela", "star"]],
  tint: "Areia",
  tints: { Areia: ["#FFF8EC", "#5B432C", "#E3C39A", "#EFE5D0"], Carbono: ["#2A2D37", "#FFFFFF", "#D9B48C", "#3C404D"], Lavanda: ["#E6DDF7", "#4B2A9E", "#B79BEA", "#D6C9F0"], Céu: ["#D9ECF8", "#1F4E79", "#8CC0E6", "#C6E0F2"], Rosa: ["#FBDDE6", "#8C2F50", "#EFA3BC", "#F6CBD8"] },
  paints: ["Placa", "Nome", "Mão, frase e filete", "Patinha"],
  tone: "#5B432C",
  maxNames: 6, canvas: 140,
  defaults: { size: 120, stand: true },
  line: "2014 · 2026",
  lineLabel: "Datas ou frase",
  fields: [{ kind: "toggle", key: "stand", label: "Fica em pé na base" }],
  measures: [field("size", "Tamanho", [80, 170, 1])],
  thick: [4, 3, 5],
  shapes: {
    arch: ["Arco", (params) => { const s = num(params, "size"); return { plate: plateOutline("arch", s * 0.8, s), room: [s * 0.66, s * 0.22, 0, -s * 0.34] }; }],
    heart: ["Coração", (params) => { const s = num(params, "size"); return { plate: soft(fitted(shape("heart"), s * 1.12, s), 3), room: [s * 0.52, s * 0.17, 0, -s * 0.19] }; }],
    round: ["Redonda", (params) => { const s = num(params, "size"); return { plate: circle(s), room: [s * 0.6, s * 0.2, 0, -s * 0.28] }; }],
    house: ["Casinha", (params) => { const s = num(params, "size"); return { plate: soft([{ outer: [[-s * 0.4, -s * 0.5], [s * 0.4, -s * 0.5], [s * 0.4, s * 0.16], [0, s * 0.52], [-s * 0.4, s * 0.16]], holes: [] }], 4), room: [s * 0.66, s * 0.22, 0, -s * 0.35] }; }],
  },
  inks: (_, params) => {
    const s = num(params, "size");
    const [k, y] = ({ heart: [0.44, 0.1], arch: [0.58, 0.1], round: [0.56, 0.13], house: [0.54, 0.05] } as Record<string, [number, number]>)[String(params.body)] ?? [0.44, 0.1];
    const palm = transform(hand(), (s * k) / 100, 0, 0, s * y);
    const paw = fitted(iconOutline("paw"), s * k * 0.34, s * k * 0.34, 0, s * (y - k * 0.24));
    return [{ part: "Mão", color: "c", high: 0.8, region: subtract(palm, offset(paw, 0.5)) }, { part: "Patinha", color: "d", high: 1.2, region: paw }];
  },
  foot: (params) => (on(params, "stand") ? num(params, "size") * 0.46 : 0),
  notes: ["Fica bonita em filamento fosco ou efeito mármore.", "Sem a base, serve de quadrinho: prenda com fita dupla face.", NO_SUPPORT],
});

// ---- Barril de petisco ----

const barrelText = (value: string, icon: string) => pair(value, icon, 0, 60, 16, 15);
const TONES: Record<string, string[]> = { Coral: ["#FF7F66", "#FFFFFF", "#2F8FE0", "#FFA592"], Céu: ["#2F8FE0", "#FFFFFF", "#FFC93C", "#6DB4EE"], Uva: ["#6B3FD1", "#FFFFFF", "#FFC94D", "#8A66E0"], Folha: ["#4F8A4C", "#FFFFFF", "#F2762E", "#6BA368"], Carbono: ["#2A2D37", "#FFFFFF", "#F2762E", "#3C404D"] };
export const treatBarrel: StudioModel = {
  ...BASE,
  label: "Rolinho de petisco com nome",
  summary: "O bicho empurra, o rolinho gira e o petisco cai pelo furo. Abre de rosca para encher e lavar, com o nome na tampa.",
  elevation: 0.46, azimuth: -0.5, canvas: 100, maxNames: 2,
  presets: { size: 60, keep: () => false, own: named(barrelText) },
  defaults: { dia: 72, high: 62, gap: 16, ports: 2, clearance: 0.4, apart: false, ...PATTERN_DEFAULTS, colorA: TONES.Coral[0], colorB: TONES.Coral[1], colorC: TONES.Coral[2], colorP: TONES.Coral[3] },
  groups: [
    { label: "Rolinho", open: true, fields: [field("ports", "Saídas de petisco", [1, 4, 1], "Mais saídas, mais fácil.", { unit: "" }), { kind: "toggle", key: "apart", label: "Mostrar aberto", hint: "Só na tela." }] },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorP"], TONES), color("colorA", "Tampa"), color("colorB", "Nome"), color("colorC", "Corpo")] },
    { label: "Medidas", fields: [field("dia", "Diâmetro", [60, 100, 1], "Tem de ser maior que a boca do cachorro: na dúvida, aumente."), field("high", "Altura do corpo", [44, 90, 1]), field("gap", "Largura da saída", [8, 28, 1], "Uma vez e meia o tamanho do petisco."), field("clearance", "Folga da rosca", [0.2, 0.8, 0.05], "Dura para girar? Aumente.")] },
    patternGroup(),
  ],
  defaultDesign: (_, value) => ({ format: { kind: "bar", size: 60 }, objects: barrelText(value, "paw"), border: noBorder }),
  rename: renameBeside(44, 15),
  printNotes: ["É passatempo com gente por perto, não mordedor. Não deixe com cão que rói: pedaço de plástico engolido é emergência.", FOOD, "PETG, quatro paredes e 25% de preenchimento.", "Imprima antes uma tampa só para acertar a folga da rosca.", NO_SUPPORT],
  build(design0, params): Built {
    const [R, H, gap] = [num(params, "dia") / 2, num(params, "high"), num(params, "gap")];
    const jar = { radius: R, body: H, neck: 9, clearance: num(params, "clearance"), starts: 2 };
    const inner = R - (2 + jar.clearance + 1.2 + 1.6);
    const ring = (out: number, into: number) => subtract(circle(out * 2), circle(into * 2));
    // As pontas afinam em 45 graus: rola melhor e não machuca o focinho.
    const cut = 6;
    const ports = Array.from({ length: num(params, "ports") }, (_, i) => transform([rect(0, -gap / 2, R + 4, gap / 2)], 1, (i * 360) / num(params, "ports") + 90, 0, 0)).flat();
    const [p0, p1] = [H * 0.36, H * 0.36 + gap];
    const body = clean([
      { part: "Corpo", color: "c", region: circle((R - cut) * 2), z0: 0, z1: 0.01 + 2.4, taper: (R - cut + 2.4) / (R - cut) },
      ...Array.from({ length: 4 }, (_, i): Slab => { const a = R - cut + 2.4 + i * 0.9; const wallAt = Math.min(a - 2.4, inner); return { part: "Corpo", color: "c", region: ring(a, Math.max(4, wallAt)), z0: 2.4 + i * 0.9, z1: 2.4 + (i + 1) * 0.9, taper: (a + 0.9) / a }; }),
      { part: "Corpo", color: "c", region: ring(R, inner), z0: 6, z1: p0 },
      // Saída com o alto em bico, a 45 graus.
      { part: "Corpo", color: "c", region: subtract(ring(R, inner), ports), z0: p0, z1: p1 - gap * 0.3 },
      ...[0, 1, 2, 3, 4, 5].map((i): Slab => ({ part: "Corpo", color: "c", region: subtract(ring(R, inner), Array.from({ length: num(params, "ports") }, (_, n) => transform([rect(0, -gap * (0.5 - 0.075 * (i + 0.5)), R + 4, gap * (0.5 - 0.075 * (i + 0.5)))], 1, (n * 360) / num(params, "ports") + 90, 0, 0)).flat()), z0: p1 - gap * 0.3 + i * gap * 0.075, z1: p1 - gap * 0.3 + (i + 1) * gap * 0.075 })),
      { part: "Corpo", color: "c", region: ring(R, inner), z0: p1 + gap * 0.15, z1: H },
      neckSlab("Corpo", "c", jar),
    ] as Slab[]);
    const grip = fluted(R, Math.round(R * 0.7), 1);
    const face = circle((R - 3.4) * 2);
    const design = filled(design0, (R - 7) * 1.66, (R - 7) * 0.9, 0, 0, 1.3);
    const drawn = designRegion(design);
    const kept = intersect(drawn, offset(face, -1));
    const print = printOn(face, params, kept);
    const top = 6;
    const lid = clean([
      ...inlaidFace("Tampa", face, kept, 0.8, design, print),
      ...Array.from({ length: 6 }, (_, i): Slab => ({ part: "Tampa", color: "a", region: intersect(grip, circle((R - 3.4 + (i + 1) * 0.6) * 2)), z0: 0.8 + i * 0.5, z1: 0.8 + (i + 1) * 0.5 })),
      { part: "Tampa", color: "a", region: grip, z0: 3.8, z1: top },
      ...skirtSlabs("Tampa", "a", jar, top, grip),
    ] as Slab[]);
    const total = H + jar.neck + 0.6 + top;
    return {
      objects: [{ name: "Tampa", slabs: lid, lid: { y: total + (on(params, "apart") ? 34 : 0) }, tray: "tampa" }, { name: "Corpo", slabs: body, lay: { y: 0, z: 0 }, tray: "corpo" }],
      warnings: drawn.length ? cutWarning(drawn, kept) : [EMPTY],
      ground: 0,
      size: { width: R * 2, height: total, depth: R * 2 },
      largest: { width: R * 2, height: R * 2 },
      flat: [{ part: "Tampa", color: "a", region: face, z0: 0, z1: 1 }, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.2 }, { part: "Nome", color: "b", region: kept, z0: 1, z1: 1.6 }],
    };
  },
};

// ---- Porta-guia ----

export const leashRack = wall({
  label: "Porta-guia de parede",
  summary: "Ganchos para guia, coleira e peitoral perto da porta, com o nome do pet. De dois a cinco ganchos.",
  icon: "paw", icons: PETS,
  tint: "Coral",
  paints: ["Placa", "Nome", "Filete e frase", "Ganchos"],
  tone: "#2B2350",
  plates: ["rounded", "cloud", "arch", "ticket"],
  size: [172, 78, 6], drop: 17,
  line: "hora do passeio",
  fields: [field("count", "Ganchos", [2, 5, 1], "", { unit: "" })],
  defaults: { count: 3, reach: 24 },
  measures: [field("reach", "Tamanho do gancho", [18, 38, 1])],
  arms: (params, T) => { const n = num(params, "count"); const span = num(params, "width") * (params.plate === "rounded" || params.plate === "ticket" ? 0.56 : 0.46); return Array.from({ length: n }, (_, i) => ({ x: (i / (n - 1) - 0.5) * span, tang: LIGHT, side: rooted(curl(num(params, "reach")), T, LIGHT) })); },
  below: 130,
  ghosts: (params, row, T) => [-1, 1].map((s): BuiltObject => ({ name: `Guia ${s}`, turn: -90, shiftX: s * num(params, "width") * 0.28 + 4, slabs: clean([{ part: "Guia", color: s > 0 ? "#2F8FE0" : "#2A2D37", region: transform(subtract(unite(circle(24, 0, 0), [rect(-12, -84, 12, 0)]), unite(circle(17, 0, 0), [rect(-8.5, -76, 8.5, 0)])), 1, 0, T + 4 + num(params, "reach") / 2, row - 5), z0: 1, z1: 7 }] as Slab[]) })),
  notes: [WALL_NOTE, "Para guia, coleira e peitoral. Não prenda o bicho nele: o puxão arranca a bucha.", NO_SUPPORT],
});

// ---- Arranhador ----

export const catScratcher = box({
  label: "Arranhador de gato para papelão",
  summary: "Moldura que segura tiras de papelão de caixa velha. Gastou, é só trocar o papelão: a moldura com o nome fica.",
  piece: "Moldura",
  icon: "cat", icons: PETS,
  tint: "Areia", elevation: 0.66,
  paints: ["Moldura", "Nome", "Placa"],
  defaults: { long: 168, wide: 104, high: 38, ghost: true },
  fields: [ghostField],
  measures: [field("long", "Comprimento", [110, 250, 1], "Até 176 mm cabe na mesa de 180 mm."), field("wide", "Largura", [70, 176, 1]), field("high", "Altura", [26, 60, 1])],
  plan: (params) => {
    const [W, D, high] = [num(params, "long"), num(params, "wide"), num(params, "high")];
    const inner = rr(W - 7, D - 7, 2);
    const keep = 7;
    return {
      W, D, front: high,
      zones: [{ region: rr(W, D, 5), top: high }],
      // Fundo vazado, com uma cruz: gasta menos e o pó do papelão sai.
      wells: [{ region: inner, floor: 2.4 }, { region: [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => rr((W - 7) / 2 - keep * 1.5, (D - 7) / 2 - keep * 1.5, 6, x * (W - 7) * 0.25, y * (D - 7) * 0.25))), floor: -1 }],
      ghosts: (bottom) => [prop("Papelão", clean([0, 1, 2].map((tone): Slab => ({ part: `Tira ${tone}`, color: ["#C9A16E", "#B98D58", "#D8B381"][tone] as "a", region: Array.from({ length: Math.floor((D - 9) / 4) }, (_, i) => i).filter((i) => i % 3 === tone).map((i) => rect(-W / 2 + 4.5, -D / 2 + 4.6 + i * 4, W / 2 - 4.5, -D / 2 + 8.4 + i * 4)), z0: 0, z1: high - 1 + tone * 0.7 }))), 0, 0, bottom + 2.5)],
    };
  },
  notes: ["Tira do tamanho da moldura por dentro, da altura dela. Corte com as ondas do papelão em pé: é a ponta delas que o gato arranha. Encha até ficar justo, sem cola.", "Use papelão limpo, sem fita, grampo nem tinta forte.", "Antiderrapante embaixo evita que a moldura corra.", NO_SUPPORT],
});

// ---- Pazinha de areia ----

export const scoopStand = box({
  label: "Suporte da pazinha de areia",
  summary: "A pá do banheiro do gato fica em pé, com a ponta escondida e os grãos caindo dentro. Lava fácil.",
  piece: "Suporte",
  icon: "cat", icons: PETS,
  tint: "Carbono",
  paints: ["Suporte", "Nome", "Placa"],
  defaults: { wide: 118, thick: 46, high: 72, ghost: true },
  fields: [ghostField],
  measures: [field("wide", "Largura da pá", [80, 160, 1], "Meça a sua, e some 1 cm."), field("thick", "Espessura da pá", [25, 70, 1]), field("high", "Altura", [45, 110, 1])],
  plan: (params) => {
    const [w, d, high] = [num(params, "wide"), num(params, "thick"), num(params, "high")];
    const [W, D] = [w + 5.2, d + 5.2];
    return {
      W, D, front: high,
      zones: [{ region: rr(W, D, 9), top: high }],
      wells: [{ region: rr(w, d, 6.6), floor: 2.4 }],
      ghosts: (bottom) => [{ name: "Pá", shiftZ: -4, slabs: clean([{ part: "Pá", color: "#8A66E0", region: transform(subtract(unite(rr(w - 16, 92, 12, 0, 46), rr(24, 120, 10, 0, 140)), [...Array.from({ length: 5 }, (_, i) => rr(6, 56, 2.9, (i - 2) * 14, 44)).flat(), ...circle(8, 0, 190)]), 1, 0, 0, bottom + 4), z0: 0, z1: 5 }] as Slab[]) }],
    };
  },
  notes: ["Forre o fundo com um pedaço de papel: na hora de limpar, é só trocar.", "Lave com água e sabão neutro. Água sanitária com areia molhada solta gás: não misture.", NO_SUPPORT],
});

// ---- Comedouro de pássaros ----

export const birdTable = box({
  label: "Comedouro de pássaros de montar",
  summary: "Bandejas que se empilham em quatro colunas, com telhado e furo para pendurar. Comece com uma e acrescente outras.",
  piece: "Bandeja",
  icon: "", icons: [["Só o nome", ""], ["Folha", "leaf"], ["Pintinho", "chick"], ["Flor", "flower"], ["Sol", "sun"], ["Casa", "house"]],
  tint: "Folha", elevation: 0.24, canvas: 180,
  paints: ["Bandejas e colunas", "Nome", "Placa", "Telhado"],
  tone: "#B0522E",
  defaults: { floors: 1, side: 136, gap: 84, loose: 0.3, ghost: true },
  fields: [field("floors", "Bandejas", [1, 3, 1], "", { unit: "" }), ghostField],
  measures: [field("side", "Lado da bandeja", [110, 150, 1]), field("gap", "Altura das colunas", [60, 130, 1]), field("loose", "Folga do encaixe", [0.15, 0.6, 0.05])],
  plan: (params) => {
    const [S0, gap, loose, n] = [num(params, "side"), num(params, "gap"), num(params, "loose"), num(params, "floors")];
    const high = 21;
    const at = S0 / 2 - 15;
    const posts: Point[] = [[-at, -at], [at, -at], [at, at], [-at, at]];
    const boss = posts.flatMap(([x, y]) => circle(15, x, y));
    const bores = posts.flatMap(([x, y]) => circle(7 + loose * 2, x, y));
    const outline = rr(S0, S0, 9);
    const drain = Array.from({ length: 16 }, (_, i) => circle(2.4, ((i % 4) - 1.5) * S0 * 0.17, (Math.floor(i / 4) - 1.5) * S0 * 0.17)).flat();
    const wells = [{ region: subtract(offset(outline, -2.6), boss), floor: 2.2 }, { region: [...bores, ...drain], floor: -1 }, { region: boss, floor: 13 }];
    const tray = clean([
      { part: "Bandeja", color: "a", region: subtract(offset(outline, -0.3), [...bores, ...drain]), z0: 0, z1: 0.4 },
      { part: "Bandeja", color: "a", region: subtract(outline, [...bores, ...drain]), z0: 0.4, z1: 2.2 },
      { part: "Bandeja", color: "a", region: subtract(unite(subtract(outline, offset(outline, -2.6)), boss), bores), z0: 2.2, z1: 13 },
      { part: "Bandeja", color: "a", region: subtract(outline, offset(outline, -2.6)), z0: 13, z1: high },
    ] as Slab[]);
    const step = 13 + gap;
    // Coluna: pino em cima e embaixo, cada um com menos da metade do furo da bandeja.
    const column = clean([{ part: "Coluna", color: "a", region: circle(6.6), z0: 0, z1: 0.4 }, { part: "Coluna", color: "a", region: circle(7), z0: 0.4, z1: 6 }, { part: "Coluna", color: "a", region: circle(7), z0: 6, z1: 8, taper: 12 / 7 }, { part: "Coluna", color: "a", region: circle(12), z0: 8, z1: gap + 6 }, { part: "Coluna", color: "a", region: circle(7), z0: gap + 6, z1: gap + 11.6 }, { part: "Coluna", color: "a", region: circle(6.4), z0: gap + 11.6, z1: gap + 12 }] as Slab[]);
    const cap = rr(S0 - 18, S0 - 18, 9);
    const wide = (Math.min(176, S0 + 34) / (S0 - 18));
    const roof = clean([
      { part: "Telhado", color: "d", region: subtract(offset(cap, -0.3), circle(5)), z0: 0, z1: 0.4 },
      { part: "Telhado", color: "d", region: subtract(cap, circle(5)), z0: 0.4, z1: 2.4 },
      { part: "Telhado", color: "d", region: subtract(boss, bores), z0: 2.4, z1: 12 },
      { part: "Telhado", color: "d", region: subtract(cap, offset(cap, -2)), z0: 2.4, z1: 2.4 + ((S0 - 18) * (wide - 1)) / 2, taper: wide },
    ] as Slab[]);
    return {
      W: S0, D: S0, outline, front: high, plate: S0 - 30,
      zones: [{ region: outline, top: high }], wells,
      extras: (bottom) => [
        ...Array.from({ length: n - 1 }, (_, i): BuiltObject => ({ name: `Bandeja ${i + 2}`, slabs: tray, lay: { y: bottom + (i + 1) * step, z: 0 }, tray: `bandeja ${i + 2}` })),
        ...Array.from({ length: n }, (_, f) => posts.map(([x, y], i): BuiltObject => ({ name: `Coluna ${f * 4 + i + 1}`, slabs: column, lay: { y: bottom + f * step + 7, z: -y }, shiftX: x, tray: "colunas" }))).flat(),
        { name: "Telhado", slabs: roof, lid: { y: bottom + n * step + 12.4 }, tray: "telhado" },
      ],
      ghosts: (bottom) => [prop("Cordão", [turnedPart("Cordão", "#E9E4D8", standing([[0, 1.1], [60, 1.1]], 10))], 0, 0, bottom + n * step + 12)],
    };
  },
  notes: [RAINY, "Cole os pinos com cola de PVC ou instantânea depois de conferir a altura.", "Passe um cordão de 4 mm pelo furo do telhado e dê o nó por dentro; para duas ou três bandejas, passe um por coluna.", "Ofereça semente e fruta. Troque todo dia e lave toda semana: comida velha adoece as aves. Longe de janela e de gato.", NO_SUPPORT],
});
