/**
 * Letreiro neon: canal com parede fina para o tubo de LED flexível ou para a fita com difusor.
 * A letra de uma linha só é desenhada aqui, porque fonte comum só tem contorno.
 */
import { moved, rr, soft } from "./bits";
import { objectOutline, type Design, type DesignObject, type DesignPreset } from "./design";
import { area, boundsOf, insidePoly, intersect, offset, rect, strokeLines, subtract, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, field, fillHoles, fitText, iconAt, moods, num, NUMBER_FONT, on, plural, textAt, type Built, type BuiltObject, type Slab, type StudioModel } from "./model-kit";
import { plateOutline } from "./plates";

// ---- Letra de uma linha, numa altura de 10 ----

const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number): Point[] => {
  const steps = Math.max(4, Math.ceil(Math.abs(to - from) / 9));
  return Array.from({ length: steps + 1 }, (_, i) => { const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
};
type Glyph = [width: number, lines: Point[][]];
const oval = (w: number): Point[] => arc(w / 2, 5, w / 2, 5, 90, 450);
const GLYPHS: Record<string, Glyph> = {
  A: [6.6, [[[0, 0], [3.3, 10], [6.6, 0]], [[1.2, 3.5], [5.4, 3.5]]]],
  B: [6, [[[0, 5.3], [0, 10], ...arc(3.1, 7.65, 2.4, 2.35, 90, -90), [0, 5.3]], [[3.1, 5.3], ...arc(3.3, 2.65, 2.7, 2.65, 90, -90), [0, 0], [0, 5.3]]]],
  C: [6.6, [arc(3.8, 5, 3.8, 5, 46, 314)]],
  D: [6.6, [[[0, 0], [0, 10], ...arc(2.2, 5, 4.4, 5, 90, -90), [0, 0]]]],
  E: [5.2, [[[5.2, 10], [0, 10], [0, 0], [5.2, 0]], [[0, 5.1], [4.4, 5.1]]]],
  F: [5.2, [[[5.2, 10], [0, 10], [0, 0]], [[0, 5.1], [4.4, 5.1]]]],
  G: [7.2, [[...arc(3.8, 5, 3.8, 5, 46, 330), [7.2, 4.6], [4.4, 4.6]]]],
  H: [6.2, [[[0, 0], [0, 10]], [[6.2, 0], [6.2, 10]], [[0, 5.1], [6.2, 5.1]]]],
  I: [0, [[[0, 0], [0, 10]]]],
  J: [4.4, [[[4.4, 10], ...arc(2.2, 2.4, 2.2, 2.4, 0, -165)]]],
  K: [6, [[[0, 0], [0, 10]], [[5.6, 10], [0, 4.4]], [[2.1, 6.2], [6, 0]]]],
  L: [5, [[[0, 10], [0, 0], [5, 0]]]],
  M: [7.8, [[[0, 0], [0.5, 10], [3.9, 3.4], [7.3, 10], [7.8, 0]]]],
  N: [6.4, [[[0, 0], [0, 10], [6.4, 0], [6.4, 10]]]],
  O: [7.4, [oval(7.4)]],
  P: [5.8, [[[0, 0], [0, 10], ...arc(3, 7.2, 2.8, 2.8, 90, -90), [0, 4.4]]]],
  Q: [7.4, [oval(7.4), [[4.8, 2.6], [7.6, -0.8]]]],
  R: [6, [[[0, 0], [0, 10], ...arc(3, 7.2, 2.8, 2.8, 90, -90), [0, 4.4]], [[3, 4.4], [6, 0]]]],
  S: [5.8, [[...arc(2.9, 7.55, 2.75, 2.45, 28, 262), ...arc(2.9, 2.55, 2.9, 2.55, 82, -152)]]],
  T: [6.4, [[[0, 10], [6.4, 10]], [[3.2, 10], [3.2, 0]]]],
  U: [6.4, [[[0, 10], ...arc(3.2, 3.2, 3.2, 3.2, 180, 360), [6.4, 10]]]],
  V: [6.6, [[[0, 10], [3.3, 0], [6.6, 10]]]],
  W: [9.4, [[[0, 10], [2.4, 0], [4.7, 7.4], [7, 0], [9.4, 10]]]],
  X: [6.2, [[[0, 0], [6.2, 10]], [[0, 10], [6.2, 0]]]],
  Y: [6.4, [[[0, 10], [3.2, 4.8], [6.4, 10]], [[3.2, 4.8], [3.2, 0]]]],
  Z: [6, [[[0, 10], [6, 10], [0, 0], [6, 0]]]],
  "0": [6, [oval(6)]],
  "1": [2.6, [[[0, 7.6], [2.6, 10], [2.6, 0]]]],
  "2": [5.6, [[...arc(2.8, 7.2, 2.7, 2.8, 165, -25), [0, 0], [5.6, 0]]]],
  "3": [5.6, [[...arc(2.6, 7.6, 2.5, 2.4, 150, -90), ...arc(2.6, 2.6, 3, 2.6, 90, -150)]]],
  "4": [6, [[[4.4, 0], [4.4, 10], [0, 3], [6, 3]]]],
  "5": [5.6, [[[5, 10], [0.6, 10], [0.3, 5.4], ...arc(2.6, 3.1, 3, 3.1, 105, -140)]]],
  "6": [5.8, [[[4.4, 10], ...arc(2.9, 3.1, 2.9, 3.1, 150, 510)]]],
  "7": [5.6, [[[0, 10], [5.6, 10], [1.8, 0]]]],
  "8": [5.8, [arc(2.9, 7.6, 2.4, 2.4, -90, 270), arc(2.9, 2.6, 2.9, 2.6, 90, 450)]],
  "9": [5.8, [[[1.4, 0], ...arc(2.9, 6.9, 2.9, 3.1, -30, 330)]]],
  "&": [7, [[[7, 0], [1.6, 7], ...arc(3, 8.1, 1.9, 1.9, 200, -20), [0.8, 3.8], ...arc(2.9, 2.3, 2.7, 2.3, 150, 330), [6.8, 4.4]]]],
  "!": [0, [[[0, 10], [0, 3.2]], [[0, 0.3], [0, 0]]]],
  "?": [5, [[...arc(2.5, 7.5, 2.4, 2.5, 165, -40), [2.5, 4.2], [2.5, 3.2]], [[2.5, 0.3], [2.5, 0]]]],
  ".": [0, [[[0, 0.3], [0, 0]]]],
  ",": [0.8, [[[0.8, 0.4], [0, -1.4]]]],
  "'": [0, [[[0, 10], [0, 8]]]],
  "-": [3.4, [[[0, 5], [3.4, 5]]]],
  "+": [4.4, [[[0, 5], [4.4, 5]], [[2.2, 2.8], [2.2, 7.2]]]],
  "@": [8, [[...arc(4, 5, 1.9, 1.9, 0, 360), [6, 3.6], ...arc(4, 5, 4, 5, -14, 300)]]],
  "/": [4, [[[0, 0], [4, 10]]]],
  "#": [6, [[[1.4, 0], [2.4, 10]], [[4, 0], [5, 10]], [[0, 3.4], [6, 3.4]], [[0.4, 6.8], [6.4, 6.8]]]],
};
/** Acentos, em volta do meio da letra. */
const MARKS: Record<string, Point[]> = {
  "\u0301": [[-0.6, 11.9], [1.2, 13.8]],
  "\u0300": [[0.6, 11.9], [-1.2, 13.8]],
  "\u0302": [[-1.8, 11.9], [0, 13.6], [1.8, 11.9]],
  "\u0303": [[-2.2, 12.2], [-1.1, 13.3], [1.1, 12.1], [2.2, 13.2]],
  "\u0308": [[-1.6, 12.6], [-1.6, 12.4]],
  "\u0327": [[0, -0.2], [0.8, -1.6], [-0.7, -2.4]],
};
/** Quina de tubo: o LED não dobra em ponta. */
function bent(points: Point[], radius: number): Point[] {
  const out: Point[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b, c] = [points[i - 1], points[i], points[i + 1]];
    const [p, q] = [Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(c[0] - b[0], c[1] - b[1])];
    const cut = Math.min(radius, p * 0.45, q * 0.45);
    if (cut < 0.12) { out.push(b); continue; }
    const from: Point = [b[0] + ((a[0] - b[0]) * cut) / p, b[1] + ((a[1] - b[1]) * cut) / p];
    const to: Point = [b[0] + ((c[0] - b[0]) * cut) / q, b[1] + ((c[1] - b[1]) * cut) / q];
    for (let s = 0; s <= 5; s++) { const t = s / 5; out.push([0, 1].map((k) => (1 - t) ** 2 * from[k] + 2 * t * (1 - t) * b[k] + t * t * to[k]) as Point); }
  }
  out.push(points[points.length - 1]);
  return out;
}
/** As linhas de um texto, com 10 de altura, começando em x = 0. */
function lettering(text: string, spacing: number): Point[][] {
  const lines: Point[][] = [];
  let x = 0;
  let last = 0;
  for (const char of text.toUpperCase().normalize("NFD")) {
    if (char === " ") { x += 4; continue; }
    const mark = MARKS[char];
    if (mark) { lines.push(mark.map(([a, b]): Point => [last + a, b])); if (char === "\u0308") lines.push(mark.map(([a, b]): Point => [last - a, b])); continue; }
    const glyph = GLYPHS[char];
    if (!glyph) continue;
    lines.push(...glyph[1].map((line) => bent(line, 1.1).map(([a, b]): Point => [x + a, b])));
    last = x + glyph[0] / 2;
    x += glyph[0] + spacing;
  }
  return lines;
}
const place = (lines: Point[][], object: DesignObject): Point[][] => {
  const turn = (object.rotation * Math.PI) / 180;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return lines.map((line) => line.map(([x, y]): Point => [object.x + x * c - y * s, object.y + x * s + y * c]));
};
/** O caminho do tubo de cada objeto do desenho. */
function tubes(design: Design, tube: number): Point[][] {
  return design.objects.flatMap((object) => {
    const outline = objectOutline({ ...object, x: 0, y: 0, rotation: 0 });
    const box = boundsOf(outline);
    if (!box) return [];
    if (object.kind === "text") {
      return object.text.split("\n").flatMap((row, i, rows) => {
        const lines = lettering(row, 3.4);
        const all = lines.flat();
        if (!all.length) return [];
        const right = Math.max(...all.map(([x]) => x));
        const k = rows.length > 1 ? (box.maxY - box.minY) / (rows.length * 15) : Math.min((box.maxX - box.minX) / Math.max(right, 6), object.size * 0.13);
        const [cx, cy] = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
        return place(lines.map((line) => line.map(([x, y]): Point => [cx + (x - right / 2) * k, cy + (y - 5 + ((rows.length - 1) / 2 - i) * 15) * k])), object);
      });
    }
    // Contorno: o tubo corre por dentro da borda, com as pontas arredondadas.
    const round = soft(outline, tube * 0.3, tube * 0.45);
    const deep = offset(round, -tube * 0.5);
    // Letra fina demais para o tubo correr por dentro: ele vai na borda.
    const edge = deep.length >= round.length ? deep : round;
    return place(edge.flatMap(({ outer, holes }) => [outer, ...holes]).map((ring): Point[] => [...ring, ring[0]]), object);
  });
}

// ---- O letreiro ----

const LIGHTS = { flex: "Neon flexível", cob: "Fita de LED com difusor", deco: "Só enfeite, sem luz" } as const;
/** Largura por dentro do canal, altura da parede e espessura dela. */
const CHANNEL = { flex: { inner: 6.4, high: 8, wall: 1.6, top: 12 }, cob: { inner: 5, high: 10, wall: 1.4, top: 11.2 }, deco: { inner: 5.6, high: 6, wall: 0, top: 6 } } as const;
type Light = keyof typeof CHANNEL;
const BACKS = { contour: "Acompanha a letra", rounded: "Retangular", oval: "Oval", cloud: "Nuvem", ticket: "Cantos cavados" } as const;
const signText = (text: string, icon = "", more = ""): DesignObject[] => [
  textAt(NUMBER_FONT, text.toUpperCase(), icon && !more ? -26 : 0, more ? 26 : 0, fitText(text, icon ? 165 : 200, 62)),
  ...(more ? [textAt(NUMBER_FONT, more, 0, -34, fitText(more, 190, 38))] : []),
  ...(icon ? [iconAt(icon, more ? 0 : 112, more ? -34 : 2, 44)] : []),
];
const sign = (label: string, icon = "", more = ""): DesignPreset => ({ key: label, label, objects: ({ text }) => signText(text, icon, more) });
const wordy = (label: string, words: string, icon = ""): DesignPreset => ({ key: label, label, objects: () => signText(words, icon) });

export const neonSign: StudioModel = {
  label: "Letreiro neon de LED",
  summary: "Nome ou frase em linha de luz, com canal para neon flexível ou fita de LED. Letreiro grande sai em partes que se encaixam.",
  formats: null,
  usesBorder: false,
  elevation: 0.06,
  azimuth: -0.26,
  canvas: 340,
  maxNames: 2,
  presets: { size: 270, keep: () => false, own: [sign("Nome e coração", "heart"), sign("Só o nome"), sign("Nome e raio", "bolt"), sign("Nome e lua", "moon"), wordy("Good vibes", "GOOD VIBES"), wordy("Aberto", "ABERTO"), wordy("Bar", "BAR", "star"), wordy("Café", "CAFÉ", "coffee"), wordy("Game on", "GAME ON"), wordy("Love", "LOVE", "heart")] },
  defaults: {
    light: "flex", back: "contour", margin: 11, thick: 3, room: 0, spacers: true, glow: true, split: true, bed: 176, colorA: "#17171D", colorB: "#FF4FA3", colorC: "#4FE3FF",
  },
  groups: [
    {
      label: "Letreiro",
      open: true,
      fields: [
        choice("light", "O que acende", LIGHTS, { hint: "Neon flexível de 6 mm é o mais fácil. A fita vai de pé no canal, com o difusor por cima." }),
        choice("back", "Fundo", BACKS),
        { kind: "toggle", key: "glow", label: "Mostrar aceso", hint: "Só na tela.", when: (params) => params.light !== "deco" },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorB", "colorC", "colorA"], { "Rosa e ciano": ["#FF4FA3", "#4FE3FF", "#17171D"], Quente: ["#FFD27A", "#FF7A45", "#17171D"], Roxo: ["#B06BFF", "#FF6BD5", "#17171D"], Verde: ["#6BFF9E", "#E4FF6B", "#17171D"], Branco: ["#FFF4DC", "#FFF4DC", "#F2F0EA"] }),
        { kind: "color", key: "colorB", label: "Luz do texto", hint: "A cor do LED que você vai comprar, ou do tubo impresso." },
        { kind: "color", key: "colorC", label: "Luz das figuras", hint: "O coração, a estrela…" },
        { kind: "color", key: "colorA", label: "Fundo", hint: "A placa e o canal." },
      ],
    },
    {
      label: "Medidas e parede",
      open: true,
      fields: [
        field("margin", "Sobra em volta da letra", [7, 25, 1]),
        field("thick", "Espessura do fundo", [2, 5, 0.2]),
        field("room", "Folga do canal", [-0.3, 1, 0.1], "O LED tem de entrar justo. Imprima uma letra antes.", { when: (params) => params.light !== "deco" }),
        { kind: "toggle", key: "spacers", label: "Quatro furos e afastadores", hint: "Deixam 10 mm atrás para o fio passar." },
        { kind: "toggle", key: "split", label: "Dividir para caber na mesa" },
        field("bed", "Largura de cada parte", [120, 250, 1], "Um pouco menos que a mesa da impressora.", { when: (params) => on(params, "split") }),
      ],
    },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "rectangle", size: 270 }, objects: signText(text, "heart"), border: { enabled: false, width: 1.6 } }),
  rename: (design, name) => ({ ...design, objects: design.objects.map((object, i) => (i === 0 && object.kind === "text" ? { ...object, text: name.toUpperCase(), size: fitText(name, design.objects.length > 1 ? 165 : 200, 62) } : object)) }),
  printNotes: [
    "O LED, a fonte e o fio são comprados à parte. Use LED de 5 V ou 12 V com fonte pronta: nada de ligar direto na tomada.",
    "Cada linha tem um furo de 6 mm no começo, para o fio passar para trás.",
    "O neon flexível só corta nas marcas dele. Confira o passo do corte antes de comprar.",
    "PETG aguenta melhor o calor do LED do que PLA.",
    "As partes encaixam como quebra-cabeça: uma gota de cola em cada orelha.",
    "Não precisa de suporte.",
  ],
  build(design, params): Built {
    const light = (String(params.light) in CHANNEL ? params.light : "flex") as Light;
    const { high, wall, top } = CHANNEL[light];
    const inner = CHANNEL[light].inner + (light === "deco" ? 0 : num(params, "room"));
    const outer = inner + wall * 2;
    const words = tubes({ ...design, objects: design.objects.filter((object) => object.kind === "text") }, outer);
    const figures = tubes({ ...design, objects: design.objects.filter((object) => object.kind !== "text") }, outer);
    const lines = [...words, ...figures];
    if (!lines.length) return { objects: [], warnings: ["Escreva um nome no editor: letras, números e & ! ? @ viram linha de luz."], ground: 0 };
    const draw = (paths: Point[][], width: number) => union(strokeLines(paths, width));
    const walls = draw(lines, outer);
    const gap = draw(lines, inner);
    const T = num(params, "thick");
    const margin = num(params, "margin");
    const box = boundsOf(walls)!;
    const [cx, cy] = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
    const kind = String(params.back);
    const [w, h] = [box.maxX - box.minX + margin * 2, box.maxY - box.minY + margin * 2];
    const grow = kind === "oval" ? [1.12, 1.25] : kind === "cloud" ? [1.12, 1.4] : [1, 1];
    // As ilhas viram uma peça só: uma tira passa por trás de todas.
    const spine = rr(w - margin * 2, Math.min(h * 0.4, 26), 6, cx, cy);
    const hugging = fillHoles(offset(offset(unite(walls, []), margin + 9), -9));
    const plate = kind === "contour" ? (hugging.length > 1 ? fillHoles(soft(unite(hugging, spine), 0.1, 6)) : hugging) : moved(plateOutline(kind, w * grow[0], h * grow[1]), cx, cy);
    const wires = light === "deco" ? [] : lines.flatMap((line) => circle(6, ...line[0]));
    // Furos de parede: o ponto livre mais perto de cada canto.
    const free = subtract(offset(plate, -5.4), offset(walls, 4.6));
    const edge = boundsOf(plate)!;
    const spots: Point[] = [];
    if (on(params, "spacers"))
      for (const [x, y] of [[edge.minX, edge.maxY], [edge.maxX, edge.maxY], [edge.minX, edge.minY], [edge.maxX, edge.minY]] as Point[]) {
        const ring = free.flatMap(({ outer: points }) => points);
        const best = ring.filter((point) => spots.every((other) => Math.hypot(point[0] - other[0], point[1] - other[1]) > 24)).sort((a, b) => Math.hypot(a[0] - x, (a[1] - y) * 1.6) - Math.hypot(b[0] - x, (b[1] - y) * 1.6))[0];
        if (best) spots.push(best);
      }
    const screws = spots.flatMap((spot) => circle(4.6, ...spot));
    const back = subtract(plate, [...screws, ...wires]);

    // ---- Partes ----
    const limit = num(params, "bed");
    const wide = edge.maxX - edge.minX;
    const parts = on(params, "split") ? Math.ceil(wide / limit) : 1;
    const seams: number[] = [];
    for (let i = 1; i < parts; i++) {
      const ideal = edge.minX + (wide * i) / parts;
      // Sobra de cada lado: a emenda pode andar até onde as duas partes ainda cabem.
      const slack = Math.max(0, (limit * parts - wide) / 2 - 7);
      const options = Array.from({ length: Math.floor(slack / 1.5) * 2 + 1 }, (_, k) => ideal + (k - Math.floor(slack / 1.5)) * 1.5);
      const cost = (x: number) => area(intersect(walls, [rect(x - 2, edge.minY, x + 2, edge.maxY)])) * 3 + Math.abs(x - ideal) * 0.6;
      seams.push(options.reduce((best, x) => (cost(x) < cost(best) ? x : best), ideal));
    }
    const bounds = [edge.minX - 50, ...seams, edge.maxX + 50];
    const knobs = seams.map((x) => {
      const column = intersect(plate, [rect(x - 9, edge.minY, x + 12, edge.maxY)]);
      const tall = boundsOf(intersect(plate, [rect(x - 0.2, edge.minY, x + 0.2, edge.maxY)]))!;
      const ys = [0.24, 0.5, 0.76].map((t) => tall.minY + (tall.maxY - tall.minY) * t).filter((y, i) => (tall.maxY - tall.minY > 44 ? i !== 1 : i === 1) && column.some((poly) => insidePoly([x + 6, y], poly)));
      return ys.flatMap((y) => unite(circle(10, x + 6, y), [rect(x - 1, y - 2.8, x + 5, y + 2.8)]));
    });
    const zone = (i: number, more = 0): Poly[] => {
      let own: Poly[] = [rect(bounds[i], edge.minY - 50, bounds[i + 1], edge.maxY + 50)];
      if (i < seams.length) own = unite(own, knobs[i]);
      if (i > 0) own = subtract(own, offset(knobs[i - 1], 0.15 + more));
      return own;
    };
    const flatZone = (i: number): Poly[] => [rect(bounds[i], edge.minY - 50, bounds[i + 1], edge.maxY + 50)];
    const cut = (region: Poly[], i: number) => (parts > 1 ? intersect(region, zone(i)) : region);
    const cutFlat = (region: Poly[], i: number) => (parts > 1 ? intersect(region, flatZone(i)) : region);
    const channel = subtract(walls, gap);
    const colored = (paths: Point[][], color: "b" | "c", part: string, from: number, to: number, width: number): Slab[] =>
      // Topo arredondado do tubo.
      ([[from, to - width * 0.4, 1], [to - width * 0.4, to - width * 0.18, 0.86], [to - width * 0.18, to - width * 0.05, 0.64], [to - width * 0.05, to, 0.36]] as const).map(([z0, z1, k]) => ({ part, color, region: draw(paths, width * k), z0, z1 }));
    const board = (i: number): Slab[] => [
      { part: "Fundo", color: "a", region: cut(offset(back, -0.3), i), z0: 0, z1: 0.4 },
      { part: "Fundo", color: "a", region: cut(back, i), z0: 0.4, z1: T },
      ...(light === "deco"
        ? [...(words.length ? colored(words, "b", "Texto", T, T + high, inner) : []), ...(figures.length ? colored(figures, "c", "Figuras", T, T + high, inner) : [])].map((slab) => ({ ...slab, region: cutFlat(slab.region, i) }))
        : [{ part: "Canal", color: "a" as const, region: cutFlat(channel, i), z0: T, z1: T + high }]),
    ];
    const objects: BuiltObject[] = Array.from({ length: parts }, (_, i) => ({ name: parts > 1 ? `Fundo ${i + 1}` : "Letreiro", slabs: clean(board(i)) }));
    const caps: BuiltObject[] = [];
    if (light === "cob") {
      // Difusor: tampa com duas abas que entram justas no canal.
      const skirt = subtract(draw(lines, inner - 0.3), draw(lines, inner - 2.1));
      const lids = draw(lines, outer);
      lids.forEach((lid, i) => {
        const own = (region: Poly[]) => intersect(region, [{ outer: lid.outer, holes: lid.holes }]);
        const middle = boundsOf([lid])!;
        const at = (middle.minX + middle.maxX) / 2;
        const flip = (region: Poly[]) => region.map((poly) => ({ outer: poly.outer.map(([x, y]): Point => [2 * at - x, y]).reverse(), holes: poly.holes.map((hole) => hole.map(([x, y]): Point => [2 * at - x, y]).reverse()) }));
        caps.push({
          name: `Difusor ${i + 1}`,
          hidden: true,
          slabs: clean([
            { part: "Difusor", color: "#F6F4EE", region: flip(offset([lid], -0.4)), z0: 0, z1: 0.4 },
            { part: "Difusor", color: "#F6F4EE", region: flip([lid]), z0: 0.4, z1: 1.2 },
            { part: "Difusor", color: "#F6F4EE", region: flip(own(skirt)), z0: 1.2, z1: 4 },
          ] as Slab[]),
        });
      });
    }
    const posts = spots.map((spot, i): BuiltObject => ({
      name: `Afastador ${i + 1}`,
      shiftZ: -10,
      slabs: clean([{ part: "Afastador", color: "a", region: subtract(circle(11, ...spot), circle(4.8, ...spot)), z0: 0, z1: 10 }]),
    }));
    const lit = light !== "deco";
    const shine: BuiltObject[] = lit
      ? [
          {
            name: "Luz",
            glow: on(params, "glow"),
            slabs: clean([
              ...(words.length ? colored(words, "b", "Luz do texto", T + (light === "cob" ? high : 1), T + top, light === "cob" ? outer : 6) : []),
              ...(figures.length ? colored(figures, "c", "Luz das figuras", T + (light === "cob" ? high : 1), T + top, light === "cob" ? outer : 6) : []),
            ]),
          },
        ]
      : [];
    const long = lines.reduce((total, line) => total + line.slice(1).reduce((sum, point, i) => sum + Math.hypot(point[0] - line[i][0], point[1] - line[i][1]), 0), 0);
    const pieces = Math.max(...objects.map((object) => { const own = boundsOf(object.slabs[1].region)!; return own.maxX - own.minX; }));
    return {
      objects: [...objects, ...caps, ...posts],
      ghosts: shine,
      warnings: [
        ...(on(params, "spacers") && spots.length < 4 ? ["Não coube furo nos quatro cantos. Aumente a sobra em volta da letra."] : []),
        ...(figures.length + words.length > 0 && area(gap) < long * inner * 0.78 ? ["As linhas estão muito juntas e os canais se misturam. Aumente o letreiro no editor."] : []),
      ],
      ground: edge.minY,
      size: { width: wide, height: edge.maxY - edge.minY, depth: T + (lit ? top : high) },
      largest: { width: pieces, height: edge.maxY - edge.minY },
      flat: clean([
        { part: "Fundo", color: "a", region: plate, z0: 0, z1: 1 },
        ...(words.length ? [{ part: "Luz do texto", color: "b", region: draw(words, 6), z0: 1, z1: 2 } as Slab] : []),
        ...(figures.length ? [{ part: "Luz das figuras", color: "c", region: draw(figures, 6), z0: 1, z1: 2 } as Slab] : []),
      ]),
      notes: [
        ...(lit ? [`Leva uns ${(long / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: 1 })} m de LED, em ${plural(lines.length, "trecho", "trechos")}.`] : []),
        ...(parts > 1 ? [`O fundo sai em ${parts} partes.`] : []),
      ],
    };
  },
};
