/** Coleção e esporte: caixa de deck e porta-medalhas. */
import { fitted, rr } from "./bits";
import { filled, sideways, text } from "./daily-bits";
import { designRegion, iconOutline, type Design } from "./design";
import { boundsOf, intersect, offset, rect, strokeLines, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { placed } from "./hand";
import { choice, circle, clean, EMPTY, field, fitText, iconAt, listed, mirror, moods, NO_SUPPORT, num, on, paint, patternGroup, PATTERN_DEFAULTS, textAt, type Built, type BuiltObject, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { printOn } from "./models-class";
import { art, color, cutWarning, LILITA, pair } from "./models-school";
import { HOOK_WIDE, hookSide, TANG } from "./models-wall";
import { edgeAt, hangCuts, plateField, plateOutline, plateSlabs } from "./plates";
import { BASE, noBorder, UPPER, write } from "./school-bits";
import { renameBeside } from "./snug";

// ---- Caixa de deck ----

const CARDS: Record<string, [name: string, w: number, h: number]> = { standard: ["Padrão, 63 × 88 mm", 63, 88], small: ["Menor, 59 × 86 mm", 59, 86], deck: ["Baralho, 57 × 89 mm", 57, 89] };
/** Quanto o protetor soma na largura, na altura e na espessura de cada carta. */
const SLEEVES: Record<string, [name: string, side: number, tall: number, thick: number]> = { none: ["Sem protetor", 0, 0, 0.31], one: ["Com protetor", 3.4, 3.4, 0.5], two: ["Protetor duplo", 6, 6, 0.66] };
const deckText = (value: string, icon: string) => [...(icon ? [iconAt(icon, 0, 15, 36)] : []), textAt(LILITA, value, 0, icon ? -20 : 0, fitText(value, 52, 16))];
const DECKS: [string, string][] = [["Raio", "bolt"], ["Coroa", "crown"], ["Caveira", "skull"], ["Fantasma", "ghost"], ["Gema", "gem"], ["Estrela", "star"], ["Planeta", "planet"], ["Folha", "leaf"], ["Dinossauro", "dino"], ["Robô", "robot"], ["Só o nome", ""]];

export const deckBox: StudioModel = {
  ...BASE,
  label: "Caixa de deck com nome",
  summary: "Caixa para cartas de jogo, do tamanho do seu deck, com protetor ou sem. Tem gaveta para dados e fichas.",
  elevation: 0.16,
  azimuth: -0.46,
  canvas: 110,
  maxNames: 4,
  presets: { size: 60, keep: () => false, own: DECKS.map(([label, icon]) => ({ key: label, label, objects: ({ text: value }) => deckText(value, icon) })) },
  defaults: {
    card: "standard", sleeve: "one", count: 60, dice: true, line: "DECK", open: false, wall: 2.4, loose: 0.15, ...PATTERN_DEFAULTS,
    colorA: "#4B2A9E", colorB: "#FFFFFF", colorC: "#FFC94D", colorP: "#6B47C4",
  },
  groups: [
    {
      label: "Caixa",
      open: true,
      fields: [
        choice("card", "Tamanho da carta", Object.fromEntries(Object.entries(CARDS).map(([key, [name]]) => [key, name]))),
        choice("sleeve", "Protetor (sleeve)", Object.fromEntries(Object.entries(SLEEVES).map(([key, [name]]) => [key, name]))),
        field("count", "Quantas cartas", [20, 110, 1]),
        { kind: "toggle", key: "dice", label: "Vão para dados e fichas" },
        { kind: "text", key: "line", label: "Linha pequena", hint: "O nome do deck. Vazio não sai.", placeholder: "DECK AZUL", most: 22 },
        { kind: "toggle", key: "open", label: "Mostrar aberta", hint: "Só na tela." },
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorP"], { Uva: ["#4B2A9E", "#FFFFFF", "#FFC94D", "#6B47C4"], Fogo: ["#B9303F", "#FFF1E0", "#FFC93C", "#CC5561"], Água: ["#1F4FA8", "#FFFFFF", "#9FD3EF", "#3E6BC0"], Floresta: ["#2F6B45", "#FFFDF2", "#D9C26A", "#4A8660"], Sombra: ["#2E313C", "#E6E8EC", "#8A66E0", "#434756"], Luz: ["#F4EBDD", "#5B432C", "#C79A4A", "#E6D9C4"] }), color("colorA", "Caixa"), color("colorB", "Nome e figura"), color("colorC", "Moldura e linha")] },
    { label: "Ajuste", fields: [field("wall", "Parede", [2, 3.6, 0.2]), field("loose", "Folga da tampa", [0.05, 0.5, 0.05], "Tampa frouxa? Diminua. Dura? Aumente.")] },
    patternGroup(),
  ],
  defaultDesign: (_, value) => ({ format: { kind: "bar", size: 60 }, objects: deckText(value, "bolt"), border: noBorder }),
  printNotes: ["A tampa imprime com o nome na mesa: sai liso, sem relevo para desgastar na mochila.", "A espessura por carta é uma estimativa. Meça o seu monte e mude a quantidade até a profundidade bater.", "Não use personagem nem marca de jogo no desenho de peça para vender: precisa de licença.", NO_SUPPORT],
  build(design0, params): Built {
    const [, cw, ch] = CARDS[String(params.card)] ?? CARDS.standard;
    const [, sw, sh, each] = SLEEVES[String(params.sleeve)] ?? SLEEVES.one;
    const [wall, loose] = [num(params, "wall"), num(params, "loose")];
    const dice = on(params, "dice") ? 22 : 0;
    const [iw, ih] = [cw + sw + 2.2, ch + sh + 2.2 + (dice ? dice + 1.4 : 0)];
    const stack = Math.max(16, num(params, "count") * each + 1.6);
    const [W, H] = [iw + wall * 2, ih + wall * 2];
    const outline = rr(W, H, 4.5);
    const inner = rr(iw, ih, 1.6);
    const shell = subtract(outline, inner);
    const half = wall / 2;
    const collar = subtract(offset(outline, -half - loose / 2), inner);
    const socket = subtract(outline, offset(outline, -half + loose / 2));
    const floor = 1.8;
    const lap = Math.min(9, stack * 0.3);
    const low = floor + stack * 0.62;
    const total = floor * 2 + stack;
    const split = dice ? [rect(-iw / 2, -ih / 2 + dice, iw / 2, -ih / 2 + dice + 1.4)] : [];
    const thumb = circle(18, W / 2 + 3, H * 0.06);
    const body = clean([
      { part: "Caixa", color: "a", region: offset(outline, -0.4), z0: 0, z1: 0.4 },
      { part: "Caixa", color: "a", region: outline, z0: 0.4, z1: floor },
      { part: "Caixa", color: "a", region: unite(shell, split), z0: floor, z1: low },
      { part: "Caixa", color: "a", region: unite(collar, split), z0: low, z1: low + lap - 0.5 },
      { part: "Caixa", color: "a", region: unite(offset(collar, -0.25), split), z0: low + lap - 0.5, z1: low + lap },
    ] as Slab[]);
    // ---- Tampa, com a frente na mesa ----
    const line = UPPER(text(params, "line"));
    const frame = offset(outline, -5);
    const strip = line ? 12 : 0;
    const design: Design = filled(design0, W - 22, H - 26 - strip, 0, strip / 2, 1.35);
    const drawn = designRegion(design);
    const kept = intersect(drawn, offset(frame, -2.6));
    const words = line ? write(line, W - 26, 5.6, 0, -H / 2 + 14.4) : [];
    const edge = subtract(subtract(frame, offset(frame, -1.2)), [-1, 1].flatMap((sx) => [-1, 1].flatMap((sy) => circle(9, sx * (W / 2 - 5), sy * (H / 2 - 5)))));
    const gems = [-1, 1].flatMap((sx) => [-1, 1].flatMap((sy) => transform([rect(-1.7, -1.7, 1.7, 1.7)], 1, 45, sx * (W / 2 - 6.6), sy * (H / 2 - 6.6))));
    const print = printOn(offset(frame, -1.4), params, kept, words);
    const ink: Slab[] = [
      { part: "Moldura", color: "c", region: [...edge, ...gems, ...words], z0: 0, z1: 0.6 },
      { part: "Estampa", color: "p", region: print, z0: 0, z1: 0.6 },
      ...paint("Nome", kept, 0, 0.6, design),
    ];
    const tall = total - low;
    const lid = clean([
      ...ink.map((slab): Slab => ({ ...slab, region: mirror(slab.region) })),
      { part: "Tampa", color: "a", region: mirror(subtract(offset(outline, -0.4), ink.flatMap((slab) => slab.region))), z0: 0, z1: 0.6 },
      { part: "Tampa", color: "a", region: outline, z0: 0.6, z1: floor },
      { part: "Tampa", color: "a", region: shell, z0: floor, z1: Math.max(floor + 0.1, tall - lap - 0.3) },
      { part: "Tampa", color: "a", region: socket, z0: Math.max(floor + 0.1, tall - lap - 0.3), z1: tall - 4 },
      { part: "Tampa", color: "a", region: mirror(subtract(socket, thumb)), z0: tall - 4, z1: tall },
    ] as Slab[]);
    const open = on(params, "open");
    const pile: BuiltObject = { name: "Cartas", shiftX: open ? W * 0.56 : 0, slabs: clean([{ part: "Cartas", color: "#F4F1EA", region: rr(cw + sw, ch + sh, 3, 0, dice ? (dice + 1.4) / 2 : 0), z0: floor + 0.2, z1: floor + stack * 0.8 }, { part: "Verso", color: "#3E6BC0", region: rr(cw + sw - 7, ch + sh - 7, 2, 0, dice ? (dice + 1.4) / 2 : 0), z0: floor + stack * 0.8, z1: floor + stack * 0.8 + 0.2 }] as Slab[]) };
    const cubes: BuiltObject = { name: "Dados", shiftX: W * 0.56, slabs: clean([-1, 0, 1].flatMap((i): Slab[] => [{ part: `Dado ${i}`, color: ["#D6303C", "#F7F7F5", "#2FA36B"][i + 1] as SlabColor, region: rr(15, 15, 2, i * 19, -ih / 2 + dice / 2), z0: floor + 0.2, z1: floor + 15 }, { part: `Ponto ${i}`, color: (i === 0 ? "#1D1F27" : "#FFFFFF") as SlabColor, region: [[-4, -4], [0, 0], [4, 4]].flatMap(([dx, dy]) => circle(2.8, i * 19 + dx, -ih / 2 + dice / 2 + dy)), z0: floor + 15, z1: floor + 15.2 }]) as Slab[]) };
    return {
      objects: [
        { name: "Tampa", slabs: lid, faceDown: true, shiftZ: open ? tall : total, shiftX: open ? -W * 0.56 : 0, tray: "tampa" },
        { name: "Caixa", slabs: body, shiftX: open ? W * 0.56 : 0, tray: "caixa" },
      ],
      ghosts: open ? [pile, ...(dice ? [cubes] : [])] : [],
      warnings: drawn.length ? cutWarning(drawn, kept) : [EMPTY],
      ground: -H / 2,
      size: { width: W, height: H, depth: total },
      largest: { width: W, height: H },
      flat: [{ part: "Tampa", color: "a", region: outline, z0: 0, z1: 1 }, ...ink.map((slab): Slab => ({ ...slab, z0: 1, z1: 1.6 }))],
    };
  },
};

// ---- Porta-medalhas ----

const SPORTS: Record<string, string> = { run: "Corrida", bike: "Bike", swim: "Natação", tri: "Triatlo", ball: "Futebol", basketball: "Basquete", dumbbell: "Treino", trophy: "Troféu", none: "Sem figura" };
/** Boneco de traço, desenhado aqui, num quadro de uns 16 por 16. */
function athlete(kind: string): Poly[] {
  const lines = (list: Point[][], wide = 2.3) => strokeLines(list, wide);
  const wheel = (x: number) => subtract(circle(9.6, x, 0), circle(6.6, x, 0));
  const wave = (y: number): Point[] => Array.from({ length: 33 }, (_, i) => [-9 + (i / 32) * 18, y + Math.sin((i / 32) * Math.PI * 4) * 1]);
  if (kind === "run") return union([...circle(4, 3.6, 13.6), ...lines([[[1.8, 10.4], [-0.4, 5]]], 3.2), ...lines([[[-0.4, 5], [3.6, 2.8], [2.2, -2.6]], [[-0.4, 5], [-2.6, 0.8], [-7, 1.2]], [[1.8, 10.4], [4.8, 7.4], [7.6, 9.2]], [[1.6, 10.6], [-2.8, 9.8], [-4.4, 6.4]]])]);
  if (kind === "bike") return union([...wheel(-6.6), ...wheel(6.6), ...circle(4, 5, 13.2), ...lines([[[-3, 8], [1.8, 10.8]]], 3.2), ...lines([[[1.8, 10.8], [4.6, 6.4]], [[-3, 8], [1.4, 5], [0, 0.2]]]), ...lines([[[-6.6, 0], [-2.6, 5.4], [4.4, 5.6], [6.6, 0]], [[-2.6, 5.4], [0, 0], [4.4, 5.6]]], 1.3)]);
  if (kind === "swim") return union([...circle(4, 6, 6.6), ...lines([[[-7, 4], [2, 6.4]]], 3.2), ...lines([[[2, 6.6], [-0.6, 10.6], [4.6, 11.8]]]), ...lines([wave(0.4), wave(-3.2)], 1.5)]);
  return [];
}
function sportMark(kind: string, w: number, h: number, x: number, y: number): Poly[] {
  if (kind === "none") return [];
  if (kind === "tri") { const k = Math.min(w / 62, h / 19); return (["swim", "bike", "run"] as const).flatMap((one, i) => transform(athlete(one), k, 0, x + (i - 1) * 21.5 * k, y - 5.4 * k)); }
  return kind in { run: 1, bike: 1, swim: 1 } ? fitted(athlete(kind), w, h, x, y) : fitted(iconOutline(kind), w, h, x, y);
}
const medalText = (value: string, icon: string) => pair(value, icon, 0, 128, 24, 22);

export const medalRack: StudioModel = {
  ...BASE,
  label: "Porta-medalhas com nome",
  summary: "Nome, esporte, prova e tempos na placa, com uma fila de ganchos para as medalhas.",
  elevation: 0.14,
  azimuth: -0.38,
  canvas: 180,
  maxNames: 3,
  presets: { size: 130, keep: () => false, own: ([["Só o nome", ""], ["Raio", "bolt"], ["Estrela", "star"], ["Coroa", "crown"], ["Coração", "heart"]] as const).map(([label, icon]) => ({ key: label, label, objects: ({ text: value }) => medalText(value, icon) })) },
  defaults: {
    plate: "rounded", sport: "run", line: "CADA MEDALHA, UMA HISTÓRIA", marks: "5K 24:10, 10K 51:32, 21K 1:58", hooks: 5, width: 176, height: 96, depth: 5, clearance: 0.25, ghost: true, ...PATTERN_DEFAULTS,
    colorA: "#2E313C", colorB: "#FFFFFF", colorC: "#FFC93C", colorD: "#FFC93C", colorP: "#434756",
  },
  groups: [
    {
      label: "Porta-medalhas",
      open: true,
      fields: [
        choice("sport", "Esporte", art(SPORTS, (kind) => (kind === "none" ? rr(30, 3, 1.4) : sportMark(kind, 46, 34, 0, 0)))),
        { kind: "text", key: "line", label: "Prova, ano ou frase", hint: "Vazio não sai.", placeholder: "MARATONA DO RIO 2027", most: 38 },
        { kind: "text", key: "marks", label: "Tempos e distâncias", hint: "Separe por vírgula, até quatro. Vazio não sai.", placeholder: "5K 24:10, 10K 51:32", most: 60 },
        field("hooks", "Ganchos", [3, 8, 1]),
        plateField(["rounded", "ticket", "arch"], [100, 56]),
        { kind: "toggle", key: "ghost", label: "Mostrar as medalhas", hint: "Só na tela." },
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorD", "colorP"], { Asfalto: ["#2E313C", "#FFFFFF", "#FFC93C", "#FFC93C", "#434756"], Largada: ["#D6453D", "#FFFFFF", "#FFE08A", "#2E313C", "#DF6A63"], Azul: ["#1F4FA8", "#FFFFFF", "#9FD3EF", "#FFC93C", "#3E6BC0"], Uva: ["#4B2A9E", "#FFFFFF", "#FFC94D", "#FFC94D", "#6B47C4"], Claro: ["#F4F4F2", "#1D1F27", "#D6453D", "#D6453D", "#DDDEE3"] }), color("colorA", "Placa"), color("colorB", "Nome"), color("colorC", "Figura, frase e tempos"), color("colorD", "Ganchos")] },
    { label: "Medidas", fields: [field("width", "Largura", [140, 250, 1], "Até 176 mm cabe na mesa de 180 mm."), field("height", "Altura", [84, 140, 1]), field("depth", "Espessura", [4, 8, 0.5]), field("clearance", "Folga dos ganchos", [0.1, 0.6, 0.05])] },
    patternGroup(),
  ],
  defaultDesign: (_, value) => ({ format: { kind: "bar", size: 130 }, objects: medalText(value, ""), border: noBorder }),
  rename: renameBeside(99.4, 24),
  printNotes: ["Os ganchos entram por trás da placa antes de ela ir para a parede: a própria parede os trava.", "Quatro parafusos de 4 mm com bucha. Cada gancho segura de três a quatro medalhas.", "Ganchos deitados na mesa, com as camadas no sentido da força.", NO_SUPPORT],
  build(design0, params): Built {
    const [W, H, T, loose] = [num(params, "width"), num(params, "height"), num(params, "depth"), num(params, "clearance")];
    const kind = String(params.plate);
    const roof = kind === "arch" ? 11 : 0;
    const outline = plateOutline(kind, W, H);
    const count = num(params, "hooks");
    const row = -H / 2 + 17;
    const xs = Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * ((W - 58) / (count - 1)));
    const slot = (y: number, half: number) => xs.map((x) => rect(x - HOOK_WIDE / 2 - loose, y - half - loose, x + HOOK_WIDE / 2 + loose, y + half + loose));
    const inset = offset(outline, -9);
    const high = H / 2 - 11 - (kind === "arch" ? 20 : 0);
    const spots: Point[] = [[edgeAt(inset, high, -1), high], [edgeAt(inset, high, 1), high], [edgeAt(inset, row, -1), row], [edgeAt(inset, row, 1), row]];
    const heads = spots.flatMap(([x, y]) => circle(11, x, y));
    const cuts = [...hangCuts({ hang: "front" } as Params, spots, T), { region: slot(row, TANG.half), from: 0, to: T }, { region: slot(row, TANG.flange), from: 0, to: TANG.thick + 0.1 }];
    // ---- De cima para baixo: figura e nome, frase, tempos, ganchos ----
    const line = UPPER(text(params, "line"));
    const marks = listed(params, "marks").slice(0, 4);
    const top = H / 2 - 8 - roof;
    const floor = row + TANG.half + 5;
    const marksH = marks.length ? 11 : 0;
    const lineH = line ? 9 : 0;
    const body = top - floor - marksH - lineH;
    const mid = top - body / 2;
    const sport = String(params.sport);
    const room = W - 42;
    const sportW = sport === "none" ? 0 : sport === "tri" ? room * 0.44 : Math.min(room * 0.24, body * 1.1);
    const gap = sportW ? 7 : 0;
    const nameBox = { w: room - sportW - gap, h: Math.min(body - 3, 30) };
    const design1 = filled(design0, nameBox.w, nameBox.h, 0, mid, 1.3);
    const nameW = (() => { const box = boundsOf(designRegion(design1)); return box ? box.maxX - box.minX : 40; })();
    const signRaw = sportMark(sport, sportW, Math.min(body - 2, 34), 0, mid);
    const signBox = boundsOf(signRaw);
    const signW = signBox ? signBox.maxX - signBox.minX : 0;
    const from = -(signW + gap + nameW) / 2;
    const sign = transform(signRaw, 1, 0, from + signW / 2, 0);
    const design = placed(design1, 1, from + signW + gap + nameW / 2);
    const drawn = designRegion(design);
    const kept = intersect(drawn, subtract(offset(outline, -3), heads));
    const words = line ? write(line, room, 5.8, 0, floor + marksH + lineH / 2) : [];
    const cellW = marks.length ? Math.min(44, (room + 6) / marks.length) : 0;
    const chips = marks.map((mark, i) => { const x = (i - (marks.length - 1) / 2) * cellW; return { ring: subtract(rr(cellW - 3.4, 9, 4.3, x, floor + 4.6), rr(cellW - 5.4, 7, 3.3, x, floor + 4.6)), words: write(mark, cellW - 9, 4.6, x, floor + 4.6) }; });
    const golden = [...sign, ...words, ...chips.flatMap((chip) => [...chip.ring, ...chip.words])];
    const rim = subtract(offset(outline, -2.6), offset(outline, -3.8));
    const print = printOn(subtract(offset(outline, -3.4), [...heads, ...offset(slot(row, TANG.half), 2), ...chips.flatMap(({ ring }) => ring.map((poly) => ({ outer: poly.outer, holes: [] })))]), params, kept, [...sign, ...words]);
    const plate = [
      ...clean(plateSlabs("Placa", "a", outline, T, cuts)),
      ...clean([
        { part: "Dourado", color: "c", region: [...rim, ...golden], z0: T, z1: T + 0.8 },
        { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
        ...paint("Nome", kept, T, T + 1.2, design),
      ] as Slab[]),
    ];
    const side = transform(hookSide("peg", T), 1, 0, 0, row);
    const medal = (x: number, i: number): BuiltObject => {
      const [drop, z] = [row - 64 - (i % 2) * 15, T + 9 + (i % 2) * 5];
      const ribbon = ["#1F4FA8", "#D6303C", "#2FA36B", "#4B2A9E", "#F2762E"][i % 5];
      return { name: `Medalha ${i}`, slabs: clean([
        { part: "Fita", color: ribbon, region: subtract([rect(x - 11, drop + 20, x + 11, row + 6)], []), z0: z, z1: z + 1 },
        { part: "Fita clara", color: "#FFFFFF", region: [rect(x - 2.5, drop + 20, x + 2.5, row + 6)], z0: z + 1, z1: z + 1.2 },
        { part: "Medalha", color: ["#D9A93A", "#C9CED8", "#B8753C"][i % 3], region: circle(42, x, drop), z0: z - 0.6, z1: z + 2 },
        { part: "Aro", color: ["#F0C95A", "#E6E9EE", "#CF9058"][i % 3], region: [...subtract(circle(42, x, drop), circle(37, x, drop)), ...fitted(iconOutline("star"), 20, 20, x, drop)], z0: z + 2, z1: z + 2.8 },
      ] as Slab[]) };
    };
    const show = on(params, "ghost");
    return {
      objects: [{ name: "Placa", slabs: plate, tray: "placa" }, ...xs.map((x, i) => sideways(`Gancho ${i + 1}`, side, HOOK_WIDE, x, "d", "ganchos"))],
      ghosts: show ? xs.map(medal) : [],
      warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(W > 177 ? ["Passa da mesa de 180 mm. Use a de 256 mm."] : []), ...(body < 18 ? ["Ficou pouca altura para o nome. Aumente a altura da placa ou tire a linha dos tempos."] : [])],
      ground: show ? row - 102 : -H / 2,
      size: { width: W, height: H, depth: T + 26 },
      largest: { width: W, height: H },
      flat: plate,
    };
  },
};
