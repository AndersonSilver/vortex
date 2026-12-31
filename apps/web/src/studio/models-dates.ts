/** Datas do ano: Páscoa, Dia das Mães, Dia dos Pais, Halloween e festa junina. Quase tudo em camadas planas, que imprimem deitadas. */
import { blob, dot, fitted, moved, ringOf, rr, sheet, soft, turned, twin } from "./bits";
import { designRegion, iconOutline, type Design, type DesignObject, type DesignPreset } from "./design";
import { area, boundsOf, intersect, normalize, offset, rect, shape, strokeLines, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, field, fitText, iconAt, moods, num, NUMBER_FONT, on, paint, patternGroup, patternRegion, PATTERN_DEFAULTS, textAt, type Built, type BuiltObject, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { ANTON, LOBSTER } from "./models-mug";
import { reliefOf, type Layer } from "./people";
import { plateField, plateOutline } from "./plates";

const CUT = "Parte do desenho passa da peça e foi cortada. Diminua ou mude de lugar no editor.";
const RAD = Math.PI / 180;
const noBorder = { enabled: false, width: 1.6 };
const shifted = (design: Design, x: number, y: number): Design => ({ ...design, objects: design.objects.map((object) => ({ ...object, x: object.x + x, y: object.y + y })) });
const oval = (w: number, h: number, x = 0, y = 0, turn = 0): Poly[] => transform(circle(1).map((poly) => normalize(poly.outer.map(([a, b]): Point => [a * w, b * h]))), 1, turn, x, y);
const flipX = (polys: Poly[]) => polys.map((poly) => ({ outer: [...poly.outer].reverse().map(([x, y]): Point => [-x, y]), holes: poly.holes.map((hole) => [...hole].reverse().map(([x, y]): Point => [-x, y])) }));
const cutOff = (all: Poly[], kept: Poly[]) => (area(all) - area(kept) > 1 ? [CUT] : []);

/** Chapa que fica em pé e quanto dela entra na base. */
const [T, DEEP, FLOOR] = [3, 6, 10];
const slotAt = (width: number, y: number, x = 0): Poly => rect(x - width / 2 - 0.25, y - T / 2 - 0.15, x + width / 2 + 0.25, y + T / 2 + 0.15);
/** Base com rasgos: as chapas entram com o pé em y = 0. */
function stage(color: SlabColor, region: Poly[], slots: Poly[], more: Slab[] = []): BuiltObject {
  return {
    name: "Base",
    lay: { y: DEEP - FLOOR, z: 0 },
    slabs: clean([
      { part: "Base", color, region: offset(region, -0.3), z0: 0, z1: 0.4 },
      { part: "Base", color, region, z0: 0.4, z1: FLOOR - DEEP },
      { part: "Base", color, region: subtract(region, slots), z0: FLOOR - DEEP, z1: FLOOR - 0.6 },
      { part: "Base", color, region: subtract(offset(region, -0.6), slots), z0: FLOOR - 0.6, z1: FLOOR },
      ...more,
    ] as Slab[]),
  };
}
const planted = (y: number) => -y - T / 2;

// ---- Páscoa ----

const EARS = { up: "Em pé", fold: "Uma caída" } as const;
const DRESS = { bow: "Laço", flower: "Flor", crown: "Coroa", none: "Nada" } as const;
const easter = (label: string, line: string): DesignPreset => ({ key: label, label, objects: ({ text }) => easterText(text, line) });
const easterText = (text: string, line: string): DesignObject[] => [textAt(LOBSTER, text, 0, line ? 3 : 0, fitText(text, 74, line ? 12 : 15)), ...(line ? [textAt(ANTON, line, 0, -7.4, fitText(line, 70, 4))] : [])];

export const easterBunny: StudioModel = {
  label: "Coelho porta-ovo",
  summary: "Coelhinho abraçado ao ovo de Páscoa, com faixa de nome na frente. Ajusta ao tamanho do ovo.",
  formats: null,
  usesBorder: false,
  styled: false,
  elevation: 0.16,
  azimuth: -0.35,
  canvas: 120,
  presets: { size: 80, keep: () => false, own: [easter("Só o nome", ""), easter("Feliz Páscoa", "FELIZ PÁSCOA"), easter("Do coelhinho", "O COELHINHO PASSOU AQUI"), easter("Minha primeira", "MINHA PRIMEIRA PÁSCOA"), easter("Doce Páscoa", "UMA DOCE PÁSCOA")] },
  defaults: {
    egg: 52, ears: "fold", dress: "bow", sample: true,
    colorA: "#FFFFFF", colorB: "#FFFFFF", colorC: "#B79BEA", colorD: "#F6C445", colorE: "#7B4FD6",
  },
  groups: [
    {
      label: "Coelho",
      open: true,
      fields: [
        field("egg", "Diâmetro do ovo", [38, 80, 1], "Ovo de galinha tem uns 44 mm; ovo de chocolate de 100 g, uns 60. Meça o seu no lugar mais largo."),
        choice("ears", "Orelhas", EARS),
        choice("dress", "Na cabeça", DRESS),
        { kind: "toggle", key: "sample", label: "Mostrar o ovo", hint: "Só na tela." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE"], {
          Lilás: ["#FFFFFF", "#FFFFFF", "#B79BEA", "#F6C445", "#7B4FD6"], Chocolate: ["#C99A6B", "#FFF1DC", "#5A3420", "#F2B632", "#8A5A34"], Menta: ["#FFFFFF", "#FFFFFF", "#8FD3BF", "#F28AB2", "#2F8F77"], Rosa: ["#FFFFFF", "#FFFFFF", "#F6B3C8", "#7CC8EE", "#E4577E"], Cinza: ["#BFC3CC", "#FFFFFF", "#5B6172", "#F6C445", "#3F7FD0"],
        }),
        { kind: "color", key: "colorA", label: "Coelho", hint: "O pelo." },
        { kind: "color", key: "colorC", label: "Contorno e base", hint: "Em volta do coelho e o chão." },
        { kind: "color", key: "colorE", label: "Faixa", hint: "O fundo do nome." },
        { kind: "color", key: "colorB", label: "Nome", hint: "As letras." },
        { kind: "color", key: "colorD", label: "Enfeite", hint: "O laço e o filete da faixa." },
      ],
    },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 80 }, objects: easterText(text, "FELIZ PÁSCOA"), border: noBorder }),
  printNotes: ["Coelho e faixa imprimem deitados e entram nos rasgos da base. Sem suporte.", "O ovo apoia no anel. Serve para ovo cozido pintado, de plástico ou de chocolate embrulhado."],
  build(design, params): Built {
    const d = num(params, "egg");
    const tall = d * 0.65;
    const cup = d * 0.36;
    const cupH = Math.round(d * 0.26);
    // Apoiado no anel, o fundo do ovo desce um pouco para dentro dele.
    const eggMid = DEEP + cupH + tall * 0.68;
    const eggTop = eggMid + tall;
    // Ovo grande, cabeça menor: a chapa inteira tem de caber na mesa.
    const q = Math.min(Math.max(0.86, d / 54), (170 - eggTop) / 84);
    const [hx, hy] = [0, eggTop + 15 * q];
    const at = (region: Poly[]) => transform(region, q, 0, hx, hy);
    const PINK = "#F5A3B7" as SlabColor;
    const ear = (side: number) => ({ out: oval(17, 54, side * 14, 41, -side * 11), into: oval(8, 38, side * 14.4, 41, -side * 11) });
    const folded = params.ears === "fold";
    const right = folded ? { out: unite(intersect(ear(1).out, [rect(-60, -60, 60, 46)]), [blob([[11, 44], [16, 52], [26, 51], [37, 41], [40, 28], [34, 25], [27, 32], [21, 40]])]), into: [blob([[20, 45], [27, 45], [34, 37], [35, 31], [30, 35], [24, 41]])] } : ear(1);
    const head = oval(64, 50);
    const arms = [-1, 1].flatMap((side) => oval(15, 27, side * (d / 2 + 5), eggMid - 2, side * 14));
    const torso = [twin([[0, hy], [22 * q, hy - 8], [d * 0.5, eggMid + 8], [d * 0.5 + 2, eggMid - tall * 0.6], [d * 0.42, 0], [d * 0.42, 0], [0, 0]])];
    const layers: Layer[] = [
      { part: "Coelho", color: "a", region: unite(torso, arms), step: 1 },
      { part: "Coelho", color: "a", region: at(union([...ear(-1).out, ...right.out])), step: 1 },
      { part: "Orelha por dentro", color: PINK, region: at([...ear(-1).into, ...right.into]), step: 1.5 },
      { part: "Coelho", color: "a", region: at(head), step: 2 },
      { part: "Bochecha", color: PINK, region: at([...oval(9, 6, -21, -6), ...oval(9, 6, 21, -6)]), step: 3 },
      { part: "Rosto", color: "#2A2027", region: at([...oval(6.4, 8.6, -12.6, 3), ...oval(6.4, 8.6, 12.6, 3), ...strokeLines([Array.from({ length: 25 }, (_, i): Point => { const x = -6 + i * 0.5; return [x, -11 - Math.abs(Math.sin((x / 6) * Math.PI)) * 2.8]; })], 1.5)]), step: 3 },
      { part: "Brilho", color: "#FFFFFF", region: at([...circle(2.4, -11.4, 5.2), ...circle(2.4, 13.8, 5.2)]), step: 4 },
      { part: "Focinho", color: PINK, region: at(oval(8, 5.4, 0, -7)), step: 4 },
    ];
    const kind = String(params.dress);
    if (kind !== "none") layers.push({ part: "Enfeite", color: "d", region: at(kind === "bow" ? fitted(iconOutline("bow"), 26, 17, folded ? -14 : 0, 21) : kind === "crown" ? fitted(iconOutline("crown"), 24, 15, 0, 27) : fitted(iconOutline("flower"), 17, 17, folded ? -20 : 18, 19)), step: 4 });
    if (kind === "flower") layers.push({ part: "Miolo", color: "#FFFFFF", region: at(circle(5, folded ? -20 : 18, 19)), step: 5 });
    const foot = Math.round(d * 0.84);
    const outline = soft(unite(offset(union(layers.flatMap((layer) => layer.region)), 2.6), [rect(-foot / 2, 0, foot / 2, 12)]), 0.8, 2);
    const plate = unite(intersect(outline, [rect(-200, DEEP + 0.4, 200, 400)]), [rect(-foot / 2, 0, foot / 2, DEEP + 1)]);
    const seen = [rect(-200, DEEP + 0.8, 200, 400)];
    const bunny: Slab[] = clean([...sheet("Contorno", "c", plate, 0, T, { edge: 0 }), ...reliefOf(layers.map((layer) => ({ ...layer, region: intersect(layer.region, seen) })), T, 0.5)] as Slab[]);
    // ---- Faixa ----
    const all0 = designRegion(design);
    const letters = boundsOf(all0);
    const bandW = Math.min(150, Math.max(d + 26, (letters ? Math.max(-letters.minX, letters.maxX) * 2 : 40) + 13));
    const bandH = 24;
    const bandY = DEEP + 1 + bandH / 2;
    const band = rr(bandW, bandH, 6, 0, bandY);
    const local = shifted(design, 0, bandY);
    const all = designRegion(local);
    const drawn = intersect(all, offset(band, -1.8));
    const paws = [-1, 1].flatMap((side) => oval(17, 14, side * bandW * 0.3, bandY + bandH / 2 + 2));
    const pads = [-1, 1].flatMap((side) => [...oval(6.4, 4.8, side * bandW * 0.3, bandY + bandH / 2 + 1), ...[-1, 0, 1].flatMap((i) => circle(2.6, side * bandW * 0.3 + i * 4, bandY + bandH / 2 + 5.6 - Math.abs(i) * 1))]);
    const bandFoot = bandW * 0.7;
    const front: Slab[] = clean([
      ...sheet("Faixa", "e", unite(unite(band, offset(paws, 1.6)), [rect(-bandFoot / 2, 0, bandFoot / 2, 12)]), 0, T, { edge: 0 }),
      { part: "Filete da faixa", color: "d", region: subtract(ringOf(offset(band, -1), 0, 0.9), unite(offset(drawn, 0.6), offset(paws, 0.6))), z0: T, z1: T + 0.6 },
      { part: "Patas", color: "a", region: subtract(paws, offset(drawn, 0.6)), z0: T, z1: T + 1 },
      { part: "Almofadas", color: PINK, region: subtract(pads, offset(drawn, 0.6)), z0: T + 1, z1: T + 1.4 },
      ...paint("Nome", drawn, T, T + 1, local),
    ] as Slab[]);
    // ---- Base ----
    const [backY, frontY] = [d / 2 + 5, -d / 2 - 6];
    const floor = rr(Math.max(bandW - 6, d + 34), backY - frontY + 18, 12, 0, (backY + frontY) / 2);
    const base = stage("c", floor, [slotAt(foot, backY), slotAt(bandFoot, frontY)], [
      { part: "Anel do ovo", color: "c", region: subtract(circle(cup * 2 + 5.2), circle(cup * 2)), z0: FLOOR, z1: FLOOR + cupH - 1 },
      { part: "Anel do ovo", color: "c", region: subtract(circle(cup * 2 + 4.2), circle(cup * 2 + 1)), z0: FLOOR + cupH - 1, z1: FLOOR + cupH },
    ]);
    const tones = ["#7CC8EE", "#FFFFFF", "#F28AB2", "#FFFFFF", "#F6C445", "#FFFFFF", "#8FD3BF"] as SlabColor[];
    const egg: Slab[] = Array.from({ length: 48 }, (_, i): Slab => { const t = -1 + (i + 0.5) / 24; return { part: `Ovo ${i}`, color: i > 12 && i < 38 ? tones[Math.floor((i - 13) / 3.6) % 7] : "#F28AB2", region: circle(d * Math.sqrt(1 - t * t) * (1 - 0.13 * t)), z0: eggMid + (t - 1 / 48) * tall, z1: eggMid + (t + 1 / 48) * tall }; });
    const box = boundsOf(plate)!;
    return {
      objects: [{ name: "Coelho", slabs: bunny, shiftZ: planted(backY) }, { name: "Faixa", slabs: front, shiftZ: planted(frontY) }, base],
      ghosts: on(params, "sample") ? [{ name: "Ovo", slabs: egg, lay: { y: 0, z: 0 } }] : [],
      warnings: cutOff(all, drawn),
      ground: DEEP - FLOOR,
      size: { width: Math.max(bandW, box.maxX - box.minX), height: box.maxY + FLOOR - DEEP, depth: backY - frontY + 18 },
      largest: { width: Math.max(bandW, box.maxX - box.minX), height: box.maxY },
      thumb: bunny,
      flat: front.map((slab) => ({ ...slab, region: moved(slab.region, 0, -bandY) })),
    };
  },
};

// ---- Dia das Mães ----

const FLOWERS = { rose: "Rosas", tulip: "Tulipas", daisy: "Margaridas", sunflower: "Girassóis", gerbera: "Gérberas", mix: "Sortidas" } as const;
type Flower = Exclude<keyof typeof FLOWERS, "mix">;
const petalRing = (count: number, reach: number, w: number, h: number, phase = 0) => union(Array.from({ length: count }, (_, i) => { const a = phase + (i * 360) / count; return oval(h, w, Math.cos(a * RAD) * reach, Math.sin(a * RAD) * reach, a)[0]; }));
/** Uma flor de frente, de raio 1, em camadas que sobem. `main` é a cor dela. */
function flowerOf(kind: Flower, main: SlabColor, heart: SlabColor): { color: SlabColor; region: Poly[]; step: number }[] {
  switch (kind) {
    case "rose": {
      const swirl = Array.from({ length: 40 }, (_, i): Point => { const a = i * 24 * RAD; const r = 0.06 + i * 0.0088; return [Math.cos(a) * r, Math.sin(a) * r]; });
      const seams = [petalRing(5, 0.5, 0.84, 0.9, 18), petalRing(5, 0.32, 0.62, 0.66, 54)].flatMap((region) => ringOf(region, 0.05, 0));
      return [{ color: main, region: petalRing(5, 0.56, 0.98, 0.9, 54), step: 1 }, { color: heart, region: seams, step: 1.4 }, { color: main, region: petalRing(5, 0.5, 0.84, 0.9, 18), step: 2 }, { color: main, region: petalRing(5, 0.32, 0.62, 0.66, 54), step: 3 }, { color: heart, region: strokeLines([swirl], 0.07), step: 4 }];
    }
    case "tulip":
      return [{ color: heart, region: [twin([[0, 0.98], [0.34, 0.7], [0.36, 0], [0, -0.6]])], step: 1 }, { color: main, region: union([blob([[-0.78, 1], [-0.3, 0.62], [0.02, 0.1], [0.1, -0.7], [-0.36, -0.84], [-0.76, -0.4], [-0.86, 0.3]]), blob([[0.78, 1], [0.86, 0.3], [0.76, -0.4], [0.36, -0.84], [-0.1, -0.7], [-0.02, 0.1], [0.3, 0.62]])]), step: 2 }];
    case "daisy":
      return [{ color: "#FFFFFF", region: petalRing(12, 0.62, 0.3, 0.76), step: 1 }, { color: "d", region: circle(0.62), step: 2 }, { color: "#E89A2C", region: Array.from({ length: 6 }, (_, i) => dot(0.055, Math.cos(i * 60 * RAD) * 0.17, Math.sin(i * 60 * RAD) * 0.17)), step: 3 }];
    case "sunflower":
      return [{ color: "#E59A1E", region: petalRing(14, 0.66, 0.3, 0.7, 13), step: 1 }, { color: "#FFC928", region: petalRing(14, 0.6, 0.27, 0.66), step: 2 }, { color: "#5A3420", region: circle(0.88), step: 3 }, { color: "#8A5A34", region: Array.from({ length: 24 }, (_, i) => { const r = 0.09 * Math.sqrt(i + 0.6) * 0.86; const a = i * 137.5 * RAD; return dot(0.045, Math.cos(a) * r, Math.sin(a) * r); }), step: 4 }];
    default:
      return [{ color: main, region: petalRing(18, 0.64, 0.21, 0.72), step: 1 }, { color: heart, region: ringOf(circle(0.94), 0, 0.09), step: 1.6 }, { color: main, region: petalRing(12, 0.36, 0.2, 0.48, 15), step: 2 }, { color: "d", region: circle(0.42), step: 3 }];
  }
}
const VASES = { classic: "Clássico", jar: "Pote", cup: "Xícara", heart: "Coração", basket: "Cesto" } as const;
/** Frente do vaso, com o fundo em y = 0 e a boca em y = 78. */
function vaseFront(kind: string): Poly[] {
  if (kind === "jar") return [twin([[0, 78], [26, 78], [26, 78], [27, 72], [27, 70], [38, 60], [40, 50], [40, 14], [36, 3], [28, 0], [28, 0], [0, 0]])];
  if (kind === "cup") return unite([twin([[0, 74], [46, 74], [46, 74], [45, 50], [36, 20], [24, 5], [24, 5], [30, 0], [30, 0], [0, 0]])], subtract(oval(36, 36, 48, 46), oval(20, 20, 48, 46)));
  if (kind === "heart") return soft(unite(fitted(shape("heart"), 98, 86, 0, 43), [rect(-24, 0, 24, 14)]), 1.5, 5);
  if (kind === "basket") return soft([normalize([[-46, 72], [46, 72], [36, 0], [-36, 0]])], 4, 1);
  return [twin([[0, 78], [34, 78], [34, 78], [31, 70], [29, 64], [38, 48], [41, 34], [36, 14], [24, 3], [26, 0], [26, 0], [0, 0]])];
}
const bouquet = (label: string, make: (text: string) => string, line: string): DesignPreset => ({ key: label, label, objects: ({ text }) => bouquetText(make(text), line) });
const bouquetText = (text: string, line: string): DesignObject[] => [textAt(LOBSTER, text, 0, line ? 4 : 0, fitText(text, 62, line ? 17 : 20)), ...(line ? [textAt(ANTON, line, 0, -11, fitText(line, 56, 4.6))] : [])];

export const flowerBouquet: StudioModel = {
  label: "Buquê com nome no vaso",
  summary: "Flores que não murcham, em três camadas de profundidade, com o nome no vaso.",
  formats: null,
  usesBorder: false,
  styled: false,
  elevation: 0.1,
  azimuth: -0.35,
  canvas: 100,
  presets: { size: 66, keep: () => false, own: [bouquet("Só o nome", (text) => text, ""), bouquet("Feliz Dia das Mães", (text) => text, "FELIZ DIA DAS MÃES"), bouquet("Mãe", () => "Mãe", "MEU PRIMEIRO AMOR"), bouquet("Te amo", (text) => text, "TE AMO PARA SEMPRE"), bouquet("Vovó", (text) => `Vó ${text}`, "COLO E BOLO"), bouquet("Obrigado", (text) => text, "OBRIGADO POR TUDO")] },
  defaults: {
    flower: "mix", vase: "classic", filler: true, ...PATTERN_DEFAULTS, colorP: "#4F8A5B",
    colorA: "#FFFFFF", colorB: "#B23A62", colorC: "#E4577E", colorD: "#F2B632", colorE: "#B79BEA",
  },
  groups: [
    {
      label: "Buquê",
      open: true,
      fields: [
        choice("flower", "Flores", Object.fromEntries(Object.entries(FLOWERS).map(([kind, name]) => [kind, kind === "mix" ? name : [name, () => union(flowerOf(kind as Flower, "c", "d").flatMap(({ region }) => transform(region, 20, 0, 0, 0)))]])) as Record<string, string | [string, () => Poly[]]>),
        choice("vase", "Vaso", Object.fromEntries(Object.entries(VASES).map(([kind, name]) => [kind, [name, () => vaseFront(kind)]])) as Record<string, [string, () => Poly[]]>),
        { kind: "toggle", key: "filler", label: "Florzinhas miúdas", hint: "As bolinhas brancas entre as flores." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE", "colorP"], {
          Jardim: ["#FFFFFF", "#B23A62", "#E4577E", "#F2B632", "#B79BEA", "#4F8A5B"], Vermelho: ["#F6EDE6", "#8E1F24", "#C6313A", "#F2B632", "#F28AB2", "#2F6B4F"], "Pôr do sol": ["#FFF1DC", "#A34A2C", "#EE8240", "#F2C230", "#E4577E", "#6B8E4E"], Azul: ["#1F3E78", "#FFFFFF", "#6FA8E8", "#F2C94C", "#FFFFFF", "#3F7F62"], Roxo: ["#EEE6FA", "#5B2BC9", "#7B4FD6", "#F2B632", "#E88AC0", "#4F8A5B"],
        }),
        { kind: "color", key: "colorA", label: "Vaso", hint: "E a base." },
        { kind: "color", key: "colorB", label: "Nome", hint: "As letras do vaso." },
        { kind: "color", key: "colorC", label: "Flores", hint: "A cor principal. Margarida e girassol têm cor própria." },
        { kind: "color", key: "colorE", label: "Segunda cor das flores", hint: "Metade delas." },
        { kind: "color", key: "colorD", label: "Miolos e filete", hint: "O centro das flores." },
        { kind: "color", key: "colorP", label: "Folhas", hint: "E os cabos." },
      ],
    },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 66 }, objects: bouquetText(text, "FELIZ DIA DAS MÃES"), border: noBorder }),
  printNotes: ["As duas camadas de flores e o vaso imprimem deitados, sem suporte, e entram na base um atrás do outro.", "Encaixe primeiro a de trás. Uma gota de cola em cada rasgo deixa firme."],
  build(design, params): Built {
    const pick = (i: number): Flower => (params.flower === "mix" ? (["rose", "daisy", "tulip", "gerbera", "rose", "sunflower", "tulip", "daisy"] as Flower[])[i % 8] : (params.flower as Flower));
    const plan = [
      { y: 8, spots: [[-46, 96, 15.5, 1], [-24, 135, 17, 2], [18, 146, 17.5, 4], [47, 103, 16, 6], [44, 134, 13, 3]] },
      { y: -2, spots: [[-31, 106, 18, 0], [1, 118, 21, 5], [31, 98, 18, 3]] },
    ];
    const LEAF: SlabColor = "p";
    const root: Point = [0, 58];
    const planes = plan.map(({ y, spots }, plane): BuiltObject => {
      const stems = spots.map(([x, top]) => strokeLines([Array.from({ length: 9 }, (_, i): Point => { const t = i / 8; return [root[0] + x * 0.18 * (1 - t) + (x - x * 0.18) * t ** 1.5 + x * 0.18 * t, root[1] + (top - root[1]) * t]; })], 4)).flat();
      const leaf = (x: number, top: number, turn: number, size: number) => transform([twin([[0, 1], [0.17, 0.72], [0.23, 0.42], [0.13, 0.1], [0, 0]])], size, turn, x, top);
      const leaves = plane === 0
        ? [...leaf(-14, 66, 52, 50), ...leaf(14, 66, -52, 50), ...leaf(-4, 74, 12, 88), ...leaf(8, 74, -26, 78), ...leaf(-10, 70, 34, 78)]
        : [...leaf(-12, 62, 66, 44), ...leaf(12, 62, -66, 44), ...leaf(-6, 76, 24, 48), ...leaf(10, 76, -16, 52)];
      const veins = (plane === 0 ? [[-14, 66, 52, 50], [14, 66, -52, 50]] : [[-12, 62, 66, 44], [12, 62, -66, 44]]).flatMap(([x, top, turn, size]) => strokeLines([[[x, top], [x - Math.sin(turn * RAD) * size * 0.84, top + Math.cos(turn * RAD) * size * 0.84]]], 0.8));
      const tiny = on(params, "filler") ? (plane === 0 ? [[-52, 122], [-2, 160], [34, 118], [-38, 118], [58, 122]] : [[-12, 134], [20, 126], [-48, 88], [48, 84], [14, 142]]) : [];
      const twigs = tiny.flatMap(([x, top]) => strokeLines([[[x * 0.3, 72], [x * 0.75, top - (top - 72) * 0.3], [x, top]]], 2.6));
      const layers: Layer[] = [
        { part: "Folhas", color: LEAF, region: union([...stems, ...leaves, ...twigs]), step: 0 },
        { part: "Nervura", color: "#FFFFFF", region: veins, step: 0.5 },
        ...tiny.map(([x, top]): Layer => ({ part: "Miúdas", color: "#FFFFFF", region: petalRing(5, 2.5, 3.6, 3.6, 90).map((poly) => moved([poly], x, top)[0]), step: 0.8 })),
        ...tiny.map(([x, top]): Layer => ({ part: "Miolos", color: "d", region: circle(2.6, x, top), step: 1.2 })),
      ];
      const order = [...spots].sort((a, b) => a[2] - b[2]);
      order.forEach(([x, top, r, i], n) => {
        const kind = pick(i);
        const main: SlabColor = i % 2 ? "e" : "c";
        const inner: SlabColor = kind === "tulip" ? (i % 2 ? "c" : "e") : "b";
        flowerOf(kind, main, inner).forEach((one) => layers.push({ part: "Flores", color: one.color, region: transform(one.region, r, kind === "tulip" ? -x * 0.35 : (i * 37) % 60, x, top), step: one.step + 1 + n * 0.001 }));
      });
      const foot = [rect(-19, 0, 19, 74)];
      const body = soft(unite(union(layers.flatMap((layer) => layer.region)), foot), 0.4, 0.8);
      return { name: plane === 0 ? "Flores de trás" : "Flores do meio", shiftZ: planted(y), slabs: clean([...sheet("Folhas", LEAF, body, 0, 2.4, { edge: 0 }), { part: "Folhas", color: LEAF, region: foot, z0: 2.4, z1: T }, ...reliefOf(layers.filter((layer) => layer.step > 0), 2.4, 0.4)] as Slab[]) };
    });
    // ---- Vaso ----
    const lift = 5;
    const kind = String(params.vase);
    const front = moved(vaseFront(kind), 0, lift);
    const box = boundsOf(front)!;
    const middle = lift + (kind === "classic" ? 37 : kind === "heart" ? 50 : 38);
    const local = shifted(design, 0, middle);
    const all = designRegion(local);
    const drawn = intersect(all, offset(front, -2));
    const vaseFoot = 46;
    const lines = kind === "basket" ? subtract(Array.from({ length: 7 }, (_, i) => rect(-80, lift + 6 + i * 10, 80, lift + 7 + i * 10)).flatMap((poly) => intersect([poly], offset(front, -2.6))), offset(drawn, 2)) : [];
    const bands = kind === "heart" ? [] : intersect([rect(-90, box.maxY - 8.4, 90, box.maxY - 6.8), rect(-90, lift + 5, 90, lift + 6.4)], offset(front, -1.8));
    const vase: Slab[] = clean([
      ...sheet("Vaso", "a", unite(front, [rect(-vaseFoot / 2, 0, vaseFoot / 2, lift + 3)]), 0, T, { edge: 0 }),
      { part: "Filete do vaso", color: "d", region: subtract(unite(ringOf(offset(intersect(front, [rect(-200, DEEP + 0.4, 200, 300)]), -0.9), 0, 0.9), bands), offset(drawn, 0.7)), z0: T, z1: T + 0.6 },
      { part: "Trama", color: "d", region: lines, z0: T, z1: T + 0.6 },
      ...paint("Nome", drawn, T, T + 1, local),
    ] as Slab[]);
    const base = stage("a", rr(96, 44, 12, 0, -2), [...plan.map(({ y }) => slotAt(38, y)), slotAt(vaseFoot, -12)], [{ part: "Filete da base", color: "d", region: ringOf(rr(91, 39, 9.6, 0, -2), 0, 0.9), z0: FLOOR, z1: FLOOR + 0.4 }]);
    const full = boundsOf(planes.flatMap((plane) => plane.slabs.flatMap((slab) => slab.region)))!;
    return {
      objects: [{ name: "Vaso", slabs: vase, shiftZ: planted(-12) }, planes[1], planes[0], base],
      warnings: cutOff(all, drawn),
      ground: DEEP - FLOOR,
      size: { width: full.maxX - full.minX, height: full.maxY + FLOOR - DEEP, depth: 44 },
      largest: { width: full.maxX - full.minX, height: full.maxY },
      thumb: [...planes[1].slabs, ...vase.map((slab) => ({ ...slab, z0: slab.z0 + 9, z1: slab.z1 + 9 }))],
      flat: vase.map((slab) => ({ ...slab, region: moved(slab.region, 0, -middle) })),
    };
  },
};

// ---- Dia dos Pais ----

const HOLDS = { tools: "Ferramentas", beer: "Duas latas e petisco", grill: "Churrasco" } as const;
const dad = (label: string, icon: string, make: (text: string) => string, line: string): DesignPreset => ({ key: label, label, objects: ({ text }) => dadText(make(text), icon, line) });
const dadText = (text: string, icon: string, line: string): DesignObject[] => [...(icon ? [iconAt(icon, -58, 0, 21), iconAt(icon, 58, 0, 21)] : []), textAt(ANTON, text, 0, line ? 5 : 0, fitText(text, icon ? 82 : 120, 17)), ...(line ? [textAt(LOBSTER, line, 0, -11, fitText(line, icon ? 82 : 116, 9))] : [])];

export const dadCaddy: StudioModel = {
  label: "Suporte do pai",
  summary: "Para as ferramentas, as latas ou os espetos: o mesmo suporte com o nome do pai na frente.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.36,
  azimuth: -0.45,
  canvas: 180,
  presets: { size: 150, keep: () => false, own: [dad("Oficina", "wrench", (text) => `OFICINA DO ${text.toUpperCase()}`, "aqui tudo tem conserto"), dad("Super pai", "star", () => "SUPER PAI", "meu herói de verdade"), dad("Melhor pai", "trophy", () => "MELHOR PAI DO MUNDO", "campeão desde sempre"), dad("Boteco", "ball", (text) => `BOTECO DO ${text.toUpperCase()}`, "a saideira é por conta da casa"), dad("Rei da brasa", "crown", () => "REI DA BRASA", "hoje o churrasco é por minha conta"), dad("Só o nome", "", (text) => text.toUpperCase(), "")] },
  defaults: {
    holds: "tools", plate: "ticket", tall: 46, can: 67, sample: true, ...PATTERN_DEFAULTS,
    colorA: "#2A2C31", colorB: "#FFFFFF", colorC: "#C4502B", colorD: "#F2B632", colorE: "#FFFFFF",
  },
  groups: [
    {
      label: "Suporte",
      open: true,
      fields: [
        choice("holds", "Para guardar", HOLDS),
        plateField(["ticket", "rounded", "colonial", "arrow"], [84, 30]),
        field("tall", "Altura da placa", [40, 64, 1]),
        field("can", "Diâmetro da lata", [58, 72, 0.5], "Lata comum de 350 ml tem 66 mm; a fina, 58.", { when: (params) => params.holds === "beer" }),
        { kind: "toggle", key: "sample", label: "Mostrar cheio", hint: "Só na tela." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD"], { Oficina: ["#2A2C31", "#FFFFFF", "#C4502B", "#F2B632"], Marinho: ["#1D2B4F", "#FFFFFF", "#2C5FA8", "#F2C94C"], Boteco: ["#4B2E1E", "#FFF1DC", "#1F6B45", "#E8C48E"], Brasa: ["#1C1B1E", "#FFE08A", "#A3261E", "#F07A1E"], Roxo: ["#2B1A5A", "#FFFFFF", "#6C3FD1", "#F2C94C"] }),
        { kind: "color", key: "colorA", label: "Suporte", hint: "O corpo." },
        { kind: "color", key: "colorC", label: "Placa", hint: "O fundo do nome." },
        { kind: "color", key: "colorB", label: "Letras", hint: "Nome e frase." },
        { kind: "color", key: "colorD", label: "Filete", hint: "A linha em volta." },
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 100 }, objects: dadText(`OFICINA DO ${text.toUpperCase()}`, "wrench", "aqui tudo tem conserto"), border: noBorder }),
  printNotes: ["O corpo imprime em pé e a placa, deitada, sem suporte. Cole a placa na frente.", "Ferramenta é pesada: 4 paredes e 25% de preenchimento no corpo."],
  build(design, params): Built {
    const kind = String(params.holds);
    const beer = kind === "beer";
    const can = num(params, "can") + 1.4;
    const [W, D, H] = beer ? [174, can + 9, 40] : [170, 58, kind === "grill" ? 62 : 54];
    const body = rr(W, D, 8);
    const LOW = 3;
    type Well = { region: Poly[]; from: number };
    const wells: Well[] = [];
    const ghosts: Slab[] = [];
    const show = on(params, "sample");
    const steel = "#BFC4CE" as SlabColor;
    if (beer) {
      const snack = W - can * 2 - 16;
      const at = [-W / 2 + 4 + can / 2, -W / 2 + 8 + can * 1.5];
      wells.push(...at.map((x) => ({ region: circle(can, x, 0), from: LOW })));
      const room = rr(Math.max(12, snack), D - 9, 4, W / 2 - 4 - Math.max(12, snack) / 2, 0);
      wells.push({ region: room, from: LOW });
      if (show) at.forEach((x, i) => {
        const r = num(params, "can") / 2;
        const tone = (["#D8A21E", "#B8322F"] as SlabColor[])[i];
        const disc = (part: string, color: SlabColor, radius: number, z0: number, z1: number) => ghosts.push({ part: `${part} ${i}`, color, region: circle(radius * 2, x, 0), z0, z1 });
        disc("Fundo", steel, r - 3, 3, 6);
        disc("Lata", tone, r, 6, 112);
        disc("Faixa", "#FFFFFF", r + 0.15, 58, 82);
        disc("Ombro", steel, r - 2, 112, 115);
        disc("Boca", steel, r - 5.4, 115, 121);
      });
    } else {
      const tools: [number, number, number, SlabColor, number, number][] = [];
      if (kind === "tools") {
        // Fileira de trás para cabo grosso e a da frente para ponta fina.
        [-68, -46, -24].forEach((x, i) => { wells.push({ region: circle(15, x, 14), from: LOW }); tools.push([x, 14, 11.4, (["#D6453D", "#2F7FD0", "#F2B632"] as SlabColor[])[i], 4.4, 111 - i * 5]); });
        [-72, -56, -40, -24].forEach((x, i) => { wells.push({ region: circle(9, x, -11), from: LOW }); tools.push([x, -11, 7.6, (["#35B08A", "#EE8240", "#7B4FD6", "#2A2C31"] as SlabColor[])[i], 3, 111 - i * 4]); });
        wells.push({ region: rr(48, 15, 3, 14, 14), from: LOW }, { region: rr(48, 13, 3, 14, -10), from: LOW }, { region: rr(34, 42, 4, 61, 1), from: LOW });
        if (show) {
          // Alicate, em pé no vão comprido.
          const grip = (side: number): Poly[] => strokeLines([[[14 + side * 3, 70], [14 + side * 9, 88], [14 + side * 11, 112], [14 + side * 9, 128]]], 6.4);
          ghosts.push({ part: "Alicate", color: steel, region: union([normalize([[8, 16], [20, 16], [22, 60], [18, 74], [10, 74], [6, 60]])]), z0: -3, z1: 3, upright: { distance: -14, turn: 0 } }, { part: "Cabo do alicate", color: "#D6453D", region: [...grip(-1), ...grip(1)], z0: -3.6, z1: 3.6, upright: { distance: -14, turn: 0 } });
          // Trena e chave de boca.
          ghosts.push({ part: "Chave de boca", color: "#9AA0AC", region: soft(subtract(unite([rect(3, 10, 11, 92)], circle(22, 7, 98)), [rect(2.6, 99, 11.4, 120)]), 0.6), z0: -1.6, z1: 1.6, upright: { distance: 10, turn: 0 } });
          ghosts.push({ part: "Trena", color: "#F2C230", region: rr(27, 34, 6, 61, 1), z0: 4, z1: 62 }, { part: "Trena preta", color: "#26272C", region: rr(28, 22, 4, 61, 1), z0: 18, z1: 50 });
        }
      } else {
        wells.push(...[-70, -52, -34].map((x) => ({ region: circle(13, x, 13), from: LOW })), ...Array.from({ length: 7 }, (_, i) => ({ region: circle(6, -72 + i * 10, -11), from: LOW })), { region: rr(50, 38, 5, 14, 0), from: LOW }, { region: rr(34, 38, 5, 61, 0), from: LOW });
        if (show) {
          Array.from({ length: 7 }, (_, i) => { ghosts.push({ part: `Espeto ${i}`, color: steel, region: circle(3, -72 + i * 10, -11), z0: 3, z1: 128 + (i % 3) * 6 }, { part: `Cabo ${i}`, color: "#8A5A34", region: circle(7, -72 + i * 10, -11), z0: 128 + (i % 3) * 6, z1: 150 + (i % 3) * 6 }); return i; });
          [-70, -52, -34].forEach((x, i) => ghosts.push({ part: `Haste ${i}`, color: steel, region: circle(5, x, 13), z0: 3, z1: 90 }, { part: `Punho ${i}`, color: "#26272C", region: circle(11, x, 13), z0: 90, z1: 158 - i * 5 }));
          ghosts.push({ part: "Pote de sal", color: "#F4F4F2", region: circle(30, 14, 0), z0: 3, z1: 78 }, { part: "Tampa do sal", color: "#C6313A", region: circle(32, 14, 0), z0: 78, z1: 92 }, { part: "Molho", color: "#8E1F24", region: circle(28, 61, 0), z0: 3, z1: 84 }, { part: "Bico", color: "#F2B632", region: circle(16, 61, 0), z0: 84, z1: 98 });
        }
      }
      if (show) tools.forEach(([x, y, r, tone, blade, top], i) => ghosts.push({ part: `Haste ${i}`, color: steel, region: circle(blade, x, y), z0: 3, z1: top - 56 }, { part: `Cabo ${i}`, color: tone, region: subtract(circle(r * 2 - 4, x, y), Array.from({ length: 6 }, (_, k) => dot(1.3, x + Math.cos(k * 60 * RAD) * (r - 1.6), y + Math.sin(k * 60 * RAD) * (r - 1.6)))), z0: top - 56, z1: top - 4 }, { part: `Topo ${i}`, color: "#26272C", region: circle(r * 1.4, x, y), z0: top - 4, z1: top }));
    }
    const open = wells.flatMap(({ region }) => region);
    const slabs: Slab[] = clean([
      { part: "Suporte", color: "a", region: offset(body, -0.3), z0: 0, z1: 0.4 },
      { part: "Suporte", color: "a", region: body, z0: 0.4, z1: LOW },
      { part: "Suporte", color: "a", region: subtract(body, open), z0: LOW, z1: H - 0.6 },
      { part: "Suporte", color: "a", region: subtract(offset(body, -0.6), offset(open, 0.4)), z0: H - 0.6, z1: H },
    ] as Slab[]);
    // ---- Placa ----
    const [pw, ph] = [W - 6, num(params, "tall")];
    const face = moved(plateOutline(String(params.plate), pw, ph), 0, ph / 2 + 2);
    const local = shifted(design, 0, ph / 2 + 2);
    const all = designRegion(local);
    const drawn = intersect(all, offset(face, -2.4));
    const plate: Slab[] = clean([
      ...sheet("Placa", "c", face, 0, 2.4, { edge: 0 }),
      { part: "Filete", color: "d", region: subtract(ringOf(offset(face, -1.4), 0, 1), offset(drawn, 0.6)), z0: 2.4, z1: 3 },
      { part: "Estampa", color: "p", region: patternRegion(offset(face, -3.4), params, drawn), z0: 2.4, z1: 2.8 },
      ...paint("Nome", drawn, 2.4, 3.4, local),
    ] as Slab[]);
    return {
      objects: [{ name: "Suporte", slabs, lay: { y: 0, z: 0 }, print: { layerHeight: 0.24 } }, { name: "Placa do nome", slabs: plate, shiftZ: D / 2 }],
      ghosts: ghosts.length ? [{ name: "Cheio", slabs: ghosts, lay: { y: 0, z: 0 } }] : [],
      warnings: cutOff(all, drawn),
      ground: 0,
      size: { width: W, height: Math.max(H, ph + 2), depth: D + 2.4 },
      flat: plate.map((slab) => ({ ...slab, region: moved(slab.region, 0, -ph / 2 - 2) })),
    };
  },
};

// ---- Halloween ----

const GRINS = { classic: "Clássica", happy: "Alegre", cute: "Fofa", scary: "Assustadora", cat: "Gatinho" } as const;
/** Rosto da abóbora, de 100 de largura, com o meio em (0, 0). Ela imprime de cabeça para baixo: dente só desce do lábio de cima, e o de baixo é um arco liso. */
function grin(kind: string): Poly[] {
  const tri = (x: number, y: number, w: number, h: number, lean = 0) => normalize([[x - w / 2, y], [x + w / 2, y], [x + lean, y + h]]);
  const both = (make: (side: number) => Poly) => [make(-1), make(1)];
  const smile = (w: number, y: number, dip: number, thick: number): Poly[] => [normalize([...Array.from({ length: 21 }, (_, i): Point => { const t = -1 + i / 10; return [t * w, y - dip * (1 - t * t) - thick * (1 - t * t) * 0.9]; }), ...Array.from({ length: 21 }, (_, i): Point => { const t = 1 - i / 10; return [t * w, y - dip * (1 - t * t) * 0.72 + 1]; })])];
  if (kind === "happy") return [...both((side) => tri(side * 23, 6, 20, 19)), tri(0, -7, 9, 9), ...subtract(smile(38, -8, 15, 15), [rect(-15, -25, -6, 0), rect(6, -25, 15, 0)])];
  if (kind === "cute") return [...both((side) => twin([[0, 13], [6.4, 6], [8, -2], [5, -8], [0, -10]].map(([x, y]): Point => [x, y]))).map((poly, i) => moved([poly], (i ? 1 : -1) * 21, 8)[0]), ...smile(19, -14, 7, 7)];
  if (kind === "scary") return [normalize([[-40, 22], [-12, 7], [-15, 1], [-34, 3]]), normalize([[40, 22], [34, 3], [15, 1], [12, 7]]), tri(0, -9, 11, 10), normalize([[-42, -8], [-33, -17], [-25, -11], [-16, -20], [-8, -13], [0, -22], [8, -13], [16, -20], [25, -11], [33, -17], [42, -8], [37, -23], [27, -32], [14, -37], [0, -38.6], [-14, -37], [-27, -32], [-37, -23]])];
  if (kind === "cat") return [...both((side) => normalize([[side * 12, 4], [side * 24, 18], [side * 36, 5], [side * 24, -2]])), normalize([[-6, -8], [0, -14], [6, -8], [0, -3]]), ...both((side) => normalize([[side * 2, -20], [side * 9, -26], [side * 20, -15], [side * 24, -17], [side * 10, -33], [side * 1, -27]])), ...both((side) => normalize([[side * 28, -9], [side * 46, -5], [side * 46, -8], [side * 28, -12]]))];
  return [...both((side) => tri(side * 23, 3, 23, 22, side * 3)), tri(0, -9, 12, 11), ...subtract(smile(42, -7, 17, 16), [rect(-25, -26, -15, 0), rect(4, -31, 14, 0)])];
}
const spooky = (label: string, icon: string, line: string): DesignPreset => ({ key: label, label, objects: ({ text }) => spookyText(text, icon, line) });
const spookyText = (text: string, icon: string, line: string): DesignObject[] => [...(icon ? [iconAt(icon, -42, 0, 12), iconAt(icon, 42, 0, 12)] : []), textAt(NUMBER_FONT, text, 0, line ? 3 : 0, fitText(text, icon ? 62 : 84, line ? 11 : 13)), ...(line ? [textAt(ANTON, line, 0, -5.6, fitText(line, icon ? 62 : 84, 3.8))] : [])];

export const pumpkinLamp: StudioModel = {
  label: "Abóbora luminária",
  summary: "Abóbora de gomos com rosto vazado, tampa que abre e luz dentro, com o nome numa placa na frente.",
  formats: null,
  usesBorder: false,
  styled: false,
  elevation: 0.16,
  azimuth: -0.12,
  canvas: 130,
  presets: { size: 96, keep: () => false, own: [spooky("Só o nome", "", ""), spooky("Fantasma", "ghost", "DOCES OU TRAVESSURAS?"), spooky("Caveira", "skull", "ENTRE SE TIVER CORAGEM"), spooky("Lua", "moon", "NOITE DAS BRUXAS"), spooky("Doces", "candy", "PEGUE SÓ UM DOCE")] },
  defaults: {
    face: "classic", size: 118, ribs: 10, wall: 2, light: true,
    colorA: "#EF7D1A", colorB: "#FFFFFF", colorC: "#26202E", colorD: "#FFD95A", colorE: "#5B7F3A",
  },
  groups: [
    {
      label: "Abóbora",
      open: true,
      fields: [
        choice("face", "Rosto", Object.fromEntries(Object.entries(GRINS).map(([kind, name]) => [kind, [name, () => grin(kind)]])) as Record<string, [string, () => Poly[]]>),
        field("size", "Largura", [84, 160, 1], "A partir de 100 cabe uma vela de LED comum, de 38 mm."),
        field("ribs", "Gomos", [6, 14, 1], undefined, { unit: "" }),
        { kind: "toggle", key: "light", label: "Tubo de luz", hint: "Um cilindro fino por dentro que espalha a luz e esconde a vela de LED." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE"], { Clássica: ["#EF7D1A", "#FFFFFF", "#26202E", "#FFD95A", "#5B7F3A"], Fantasma: ["#F4F4F2", "#FFFFFF", "#3A3350", "#FFE08A", "#6C6480"], Bruxa: ["#5B2BC9", "#B8F04A", "#1C1630", "#B8F04A", "#2F6B4F"], Rosa: ["#F28AB2", "#FFFFFF", "#5A2A44", "#FFF1B8", "#8FB37A"], Preta: ["#232027", "#EF7D1A", "#EF7D1A", "#FFB43A", "#EF7D1A"] }),
        { kind: "color", key: "colorA", label: "Abóbora", hint: "O corpo e a tampa." },
        { kind: "color", key: "colorE", label: "Cabinho", hint: "O talo da tampa." },
        { kind: "color", key: "colorC", label: "Base e placa", hint: "O chão e o fundo do nome." },
        { kind: "color", key: "colorB", label: "Nome", hint: "As letras." },
        { kind: "color", key: "colorD", label: "Luz e filete", hint: "O tubo de dentro e a linha da placa." },
      ],
    },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 100 }, objects: spookyText(text, "ghost", "DOCES OU TRAVESSURAS?"), border: noBorder }),
  printNotes: ["A abóbora imprime de cabeça para baixo, sem suporte, e fica solta em volta do anel da base: levante para trocar a vela.", "A tampa assenta no funil da boca, sem cola.", "Só use vela de LED: o plástico amolece com fogo.", "No tubo de luz, PLA branco ou amarelo claro, sem preenchimento."],
  build(design, params): Built {
    const R = num(params, "size") / 2;
    const ribs = num(params, "ribs");
    const H = R * 1.5;
    const wall = num(params, "wall") || 2;
    const profile = (z: number) => R * (1 - 0.36 * Math.abs((z / H) * 2 - 1) ** 2.4);
    const lobed = (r: number, depth = 0.075): Poly => normalize(Array.from({ length: ribs * 14 }, (_, i): Point => { const a = (i / (ribs * 14)) * Math.PI * 2 - Math.PI / 2; const k = r * (1 - depth + depth * Math.abs(Math.cos((a + Math.PI / 2) * (ribs / 2))) ** 0.7); return [Math.cos(a) * k, Math.sin(a) * k]; }));
    const face = transform(grin(String(params.face)), (R * 2 * 0.74) / 100, 0, 0, H * 0.6);
    const STEP = 0.6;
    const count = Math.round(H / STEP);
    // A boca de cima é um funil de 45 graus: a tampa assenta nele, e de cabeça para baixo ele imprime sozinho.
    const LEDGE = 3.4;
    const upside = flipX;
    const body: Slab[] = [];
    for (let i = 0; i < count; i++) {
      const [z0, z1] = [i * STEP, (i + 1) * STEP];
      const height = H - (z0 + z1) / 2;
      const r = profile(height) - (i === 0 ? 0.25 : 0);
      const fat = z0 < LEDGE ? (z0 + z1) / 2 : 0;
      const strip = intersect(face, [rect(-R, height - STEP / 2, R, height + STEP / 2)]);
      const gone = strip.map((poly) => { const box = boundsOf([poly])!; return rect(box.minX, -R - 4, box.maxX, 0); });
      body.push({ part: "Abóbora", color: "a", region: upside(subtract(subtract([lobed(r)], [lobed(r - wall - fat)]), gone)), z0, z1 });
    }
    // ---- Tampa ----
    const mouth = profile(H) - wall - 0.4;
    const DOME = R * 0.2;
    const lid: Slab[] = [
      ...Array.from({ length: 8 }, (_, i): Slab => ({ part: "Tampa", color: "a", region: [lobed(mouth - LEDGE + ((i + 0.5) * LEDGE) / 8)], z0: (i * LEDGE) / 8, z1: ((i + 1) * LEDGE) / 8 })),
      ...Array.from({ length: Math.round(DOME / 0.6) }, (_, i): Slab => { const t = (i + 1) / Math.round(DOME / 0.6); return { part: "Tampa", color: "a", region: [lobed(mouth * (0.3 + 0.7 * Math.sqrt(1 - t * t * 0.94)))], z0: LEDGE + i * 0.6, z1: LEDGE + (i + 1) * 0.6 }; }),
    ];
    const tip = LEDGE + Math.round(DOME / 0.6) * 0.6;
    const stemH = R * 0.34;
    const star = (r: number, x: number): Poly => normalize(Array.from({ length: 40 }, (_, i): Point => { const a = (i / 40) * Math.PI * 2; const k = r * (0.84 + 0.16 * Math.cos(a * 5)); return [x + Math.cos(a) * k, Math.sin(a) * k]; }));
    const stem: Slab[] = Array.from({ length: Math.round(stemH / 0.6) }, (_, i): Slab => { const t = (i * 0.6) / stemH; return { part: "Cabinho", color: "e", region: [star(R * (0.2 - 0.09 * Math.sqrt(t)), R * 0.13 * t * t)], z0: tip + i * 0.6, z1: tip + (i + 1) * 0.6 }; });
    // ---- Base ----
    const signY = -R - 6;
    const signW = Math.min(150, Math.max(R * 1.7, 96));
    const floor = unite(circle(R * 1.62), rr(signW + 6, 20, 8, 0, signY + 1));
    const signFoot = signW * 0.76;
    const base = stage("c", soft(unite(floor, [rect(-signW * 0.3, signY, signW * 0.3, 0)]), 2, 10), [slotAt(signFoot, signY)], [{ part: "Anel de centro", color: "c", region: ringOf(circle((profile(0) - wall - 0.5) * 2 * 0.925), 0, 1.8), z0: FLOOR, z1: FLOOR + 3 }]);
    // ---- Placa ----
    const [signH, signMid] = [23, DEEP + 1 + 11.5];
    const board = soft(unite(rr(signW, signH - 3, 5, 0, signMid - 1.5), [-0.36, 0, 0.36].flatMap((x, i) => circle(i === 1 ? 26 : 20, x * signW, signMid + (i === 1 ? 2 : 2.6)))), 1, 3);
    const local = shifted(design, 0, signMid - 1.5);
    const all = designRegion(local);
    const drawn = intersect(all, offset(board, -1.8));
    const sign: Slab[] = clean([
      ...sheet("Placa", "c", unite(board, [rect(-signFoot / 2, 0, signFoot / 2, DEEP + 4)]), 0, T, { edge: 0 }),
      { part: "Filete da placa", color: "d", region: subtract(ringOf(offset(board, -1), 0, 0.9), offset(drawn, 0.6)), z0: T, z1: T + 0.6 },
      ...paint("Nome", drawn, T, T + 1, local),
    ] as Slab[]);
    const deck = DEEP;
    const tubeR = profile(2) * 0.66;
    const tubeH = H * 0.84;
    const objects: BuiltObject[] = [
      { name: "Abóbora", slabs: clean(body), lid: { y: deck + H }, print: { thinWalls: true } },
      { name: "Tampa", slabs: clean([...lid, ...stem]), lay: { y: deck + H - LEDGE, z: 0 } },
      { name: "Placa do nome", slabs: sign, shiftZ: planted(signY) },
      base,
    ];
    if (on(params, "light")) objects.push({ name: "Tubo de luz", lay: { y: deck, z: 0 }, slabs: clean([{ part: "Luz", color: "d", region: ringOf(circle(tubeR * 2), 0, 0.84), z0: 0, z1: tubeH }] as Slab[]), print: { thinWalls: true } });
    return {
      objects,
      warnings: [...cutOff(all, drawn), ...(R < 50 && on(params, "light") ? ["Neste tamanho a vela de LED comum não passa. Use fio de fada ou um LED pequeno."] : [])],
      ground: DEEP - FLOOR,
      size: { width: Math.max(R * 2, signW), height: FLOOR + H + tip - LEDGE + stemH, depth: R * 2 + 14 },
      largest: { width: Math.max(R * 2, signW + 6), height: R * 1.81 + 17 },
      flat: sign.map((slab) => ({ ...slab, region: moved(slab.region, 0, -signMid + 1.5) })),
    };
  },
};

// ---- Festa junina ----

const june = (label: string, make: (text: string) => string, line: string): DesignPreset => ({ key: label, label, objects: ({ text }) => juneText(make(text), line) });
const juneText = (text: string, line: string): DesignObject[] => [textAt(LOBSTER, text, 0, line ? 3.4 : 0, fitText(text, 78, line ? 14 : 17)), ...(line ? [textAt(ANTON, line, 0, -8.2, fitText(line, 74, 4.6))] : [])];
const [POLE, ROPE_Y] = [64, 132];

export const juneParty: StudioModel = {
  label: "Arraial de mesa",
  summary: "Fogueira, bandeirinhas, balões e milho em duas camadas, com a placa do arraial pendurada no meio.",
  formats: null,
  usesBorder: false,
  styled: false,
  elevation: 0.12,
  azimuth: -0.35,
  canvas: 120,
  presets: { size: 84, keep: () => false, own: [june("Arraiá", (text) => `Arraiá d${/a$/i.test(text) ? "a" : "o"} ${text}`, "PULA A FOGUEIRA, IAIÁ"), june("São João", () => "São João", "VIVA SÃO JOÃO!"), june("Aniversário", (text) => text, "TÁ FAZENDO ANO, SÔ!"), june("Mesa de doces", () => "Doces da roça", "PODE PEGAR, UAI"), june("Só o nome", (text) => text, "")] },
  defaults: {
    flags: 9, lanterns: true, corn: true, fire: 0.85,
    colorA: "#6B4226", colorB: "#FFFFFF", colorC: "#D6362F", colorD: "#F6C22D", colorE: "#2F7FD0", colorP: "#3C9A5F",
  },
  groups: [
    {
      label: "Arraial",
      open: true,
      fields: [
        field("flags", "Bandeirinhas", [5, 11, 1], undefined, { unit: "" }),
        field("fire", "Tamanho da fogueira", [0.7, 1.2, 0.05], undefined, { unit: "×" }),
        { kind: "toggle", key: "lanterns", label: "Balões nos mastros" },
        { kind: "toggle", key: "corn", label: "Milho dos lados" },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE", "colorP"], { Arraial: ["#6B4226", "#FFFFFF", "#D6362F", "#F6C22D", "#2F7FD0", "#3C9A5F"], Doce: ["#8A5A34", "#FFFFFF", "#F06C9B", "#FFD166", "#6CC5E8", "#8DD3A8"], Noite: ["#3A2A20", "#FFF1DC", "#EE5A24", "#F9CA24", "#5B2BC9", "#1E8F7A"], Rústico: ["#5A3B22", "#FFF1DC", "#A3352B", "#D9A441", "#3B5B7A", "#6B7F3F"] }),
        { kind: "color", key: "colorA", label: "Madeira", hint: "Mastros, lenha e base." },
        { kind: "color", key: "colorB", label: "Letras", hint: "O que vai na placa." },
        { kind: "color", key: "colorC", label: "Bandeirinha 1 e placa", hint: "Vermelho, no padrão." },
        { kind: "color", key: "colorD", label: "Bandeirinha 2 e fogo", hint: "Amarelo, no padrão." },
        { kind: "color", key: "colorE", label: "Bandeirinha 3", hint: "Azul, no padrão." },
        { kind: "color", key: "colorP", label: "Bandeirinha 4 e palha", hint: "Verde, no padrão." },
      ],
    },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 84 }, objects: juneText(`Arraiá d${/a$/i.test(text) ? "a" : "o"} ${text}`, "PULA A FOGUEIRA, IAIÁ"), border: noBorder }),
  printNotes: ["As duas camadas imprimem deitadas, sem suporte, e entram na base.", "A corda tem 2,6 mm: tire da mesa com calma, começando pelos mastros."],
  build(design, params): Built {
    const TONES: SlabColor[] = ["c", "d", "e", "p"];
    const rope = (x: number) => ROPE_Y - 13 * (1 - (x / POLE) ** 2);
    const cord = Array.from({ length: 41 }, (_, i): Point => { const x = -POLE + (i / 40) * POLE * 2; return [x, rope(x)]; });
    const count = num(params, "flags");
    const gap = (POLE * 2 - 8) / count;
    const flagW = Math.min(13, gap - 1.4);
    const flags = Array.from({ length: count }, (_, i) => {
      const x = -POLE + 4 + gap * (i + 0.5);
      const y = rope(x) + 0.6;
      const tilt = Math.atan((26 * x) / POLE ** 2) / RAD;
      const h = flagW * 1.45;
      return { color: TONES[i % 4], region: turned([normalize([[-flagW / 2, 0], [flagW / 2, 0], [flagW / 2, -h], [0, -h + flagW * 0.42], [-flagW / 2, -h]])], tilt, x, y) };
    });
    // Placa, pendurada na corda entre duas bandeirinhas.
    const boardY = 85;
    const [bw, bh] = [90, 29];
    const board = soft([normalize([[-bw / 2, -bh / 2 + 2], [-bw / 2 + 3, 0], [-bw / 2, bh / 2 - 1], [-10, bh / 2], [bw / 2, bh / 2 - 2], [bw / 2 - 3, 1], [bw / 2, -bh / 2], [8, -bh / 2 + 0.6]])], 2, 1).map((poly) => moved([poly], 0, boardY)[0]);
    const local = shifted(design, 0, boardY);
    const all = designRegion(local);
    const drawn = intersect(all, offset(board, -2.4));
    const hangers = [-32, 32].flatMap((x) => strokeLines([[[x, rope(x)], [x * 1.06, boardY + bh / 2 - 2]]], 2.6));
    const poles = [-POLE, POLE].flatMap((x) => rr(6.4, ROPE_Y + 6, 2, x, (ROPE_Y + 6) / 2));
    const knobs = [-POLE, POLE].flatMap((x) => fitted(iconOutline("star"), 15, 15, x, ROPE_Y + 9));
    const lantern = (x: number, y: number): { color: SlabColor; region: Poly[] }[] => {
      const whole = [twin([[0, 17], [5, 16], [5, 16], [13, 5], [13, 5], [13, 1], [13, 1], [5, -13], [5, -13], [0, -13]].map(([a, b]): Point => [a, b]))];
      return [{ color: "c", region: moved(whole, x, y) }, { color: "d", region: moved(intersect(whole, [rect(-20, 0, 20, 6)]), x, y) }, { color: "e", region: moved(intersect(whole, [rect(-3.2, -20, 3.2, 0), rect(-3.2, 6, 3.2, 20)]), x, y) }, { color: "d", region: moved(union([rect(-4.4, -16, 4.4, -13)]), x, y) }];
    };
    const lanterns = on(params, "lanterns") ? [...lantern(-POLE, 74), ...lantern(POLE, 74)] : [];
    const bar = [rect(-POLE, 0, POLE, DEEP + 4)];
    const back = soft(unite(union([...strokeLines([cord], 2.6), ...flags.flatMap(({ region }) => region), ...board, ...hangers, ...poles, ...knobs, ...lanterns.flatMap(({ region }) => region)]), bar), 0.3, 0.5);
    const top: Slab[] = clean([
      ...sheet("Madeira", "a", back, 0, T, { edge: 0 }),
      ...flags.map(({ color, region }): Slab => ({ part: "Bandeirinhas", color, region: offset(region, -0.2), z0: T, z1: T + 0.8 })),
      { part: "Estrelas", color: "d", region: knobs, z0: T, z1: T + 0.8 },
      ...lanterns.map(({ color, region }, i): Slab => ({ part: "Balões", color, region: i % 4 ? region : subtract(region, lanterns.slice(i + 1, i + 3).flatMap((one) => one.region)), z0: T, z1: T + 0.8 })),
      { part: "Placa", color: "c", region: board, z0: T, z1: T + 0.8 },
      { part: "Filete da placa", color: "d", region: subtract(ringOf(offset(board, -1.2), 0, 0.9), offset(drawn, 0.6)), z0: T + 0.8, z1: T + 1.4 },
      ...paint("Nome", drawn, T + 0.8, T + 1.8, local),
    ] as Slab[]);
    // ---- Fogueira e milho ----
    const f = num(params, "fire");
    const fire = (region: Poly[]) => transform(region, f, 0, 0, DEEP + 3);
    const flame = (points: Point[]) => fire([blob(points)]);
    const log = (x: number, y: number, turn: number, long = 62) => fire(turned(rr(long, 9, 3), turn, x, y));
    const ends = ([[-29, 1.4, 14], [29, 1.4, -14]] as const).flatMap(([x, y]) => fire(circle(9.6, x, y + 3.4)));
    const layers: Layer[] = [
      { part: "Fogo de fora", color: "c", region: flame([[-24, 8], [-27, 24], [-20, 36], [-17, 29], [-11, 42], [-9, 52], [-2, 66], [1, 52], [6, 46], [10, 56], [16, 40], [19, 32], [23, 38], [27, 22], [23, 8], [0, 2]]), step: 1 },
      { part: "Fogo do meio", color: "#F48A1F", region: flame([[-17, 8], [-19, 20], [-13, 29], [-9, 26], [-4, 40], [-1, 49], [3, 38], [8, 36], [11, 41], [16, 26], [18, 16], [16, 7], [0, 2]]), step: 2 },
      { part: "Fogo de dentro", color: "d", region: flame([[-9, 6], [-11, 15], [-6, 23], [-1, 33], [2, 26], [7, 24], [10, 14], [8, 6], [0, 2]]), step: 3 },
      { part: "Lenha", color: "a", region: union([...log(0, 8, 16), ...log(0, 8, -16)]), step: 4 },
      { part: "Lenha", color: "#8A5A34", region: union([...log(0, 1.6, 4, 58)]), step: 5 },
      { part: "Lenha", color: "#C99A6B", region: ends, step: 6 },
      { part: "Anéis da lenha", color: "a", region: ends.flatMap((poly) => ringOf(offset([poly], -1.8 * f), 0, 0.8)), step: 7 },
    ];
    if (on(params, "corn")) {
      for (const side of [-1, 1]) {
        const at = (region: Poly[]) => transform(side < 0 ? region : flipX(region), 1, side * -7, side * 48, DEEP + 3);
        const cob = [twin([[0, 46], [6, 43], [9.4, 32], [9.6, 16], [6, 4], [0, 1]])];
        layers.push(
          { part: "Milho", color: "d", region: at(cob), step: 2 },
          { part: "Grãos", color: "#E59A1E", region: at(intersect([...[-4.8, 0, 4.8].map((x) => rect(x - 0.35, 0, x + 0.35, 50)), ...Array.from({ length: 8 }, (_, i) => rect(-12, 8 + i * 4.8, 12, 8.7 + i * 4.8))], offset(cob, -0.8))), step: 2.4 },
          { part: "Palha", color: "p", region: at(union([blob([[-1, 1], [-9, 6], [-14, 18], [-13, 34], [-8, 24], [-2, 14]]), blob([[1, 1], [2, 12], [8, 20], [15, 30], [14, 14], [8, 4]])])), step: 3 },
        );
      }
    }
    const footW = on(params, "corn") ? 112 : 70 * f;
    const ground = rr(footW, 9, 3, 0, DEEP + 3);
    const front = soft(unite(unite(union(layers.flatMap((layer) => layer.region)), ground), [rect(-footW / 2 + 4, 0, footW / 2 - 4, DEEP + 3)]), 0.5, 1);
    const seen = [rect(-200, DEEP + 0.4, 200, 300)];
    const blaze: Slab[] = clean([...sheet("Lenha", "a", unite(intersect(front, seen), [rect(-footW / 2 + 4, 0, footW / 2 - 4, DEEP + 1)]), 0, 2.4, { edge: 0 }), { part: "Lenha", color: "a", region: [rect(-footW / 2 + 4, 0, footW / 2 - 4, DEEP)], z0: 2.4, z1: T }, ...reliefOf(layers.map((layer) => ({ ...layer, region: intersect(layer.region, seen) })), 2.4, 0.4)] as Slab[]);
    const base = stage("a", rr(154, 46, 12), [slotAt(POLE * 2, 9), slotAt(footW - 8, -9)], [{ part: "Filete da base", color: "d", region: ringOf(rr(148, 40, 9), 0, 1), z0: FLOOR, z1: FLOOR + 0.4 }]);
    const box = boundsOf(back)!;
    return {
      objects: [{ name: "Bandeirinhas", slabs: top, shiftZ: planted(9) }, { name: "Fogueira", slabs: blaze, shiftZ: planted(-9) }, base],
      warnings: cutOff(all, drawn),
      ground: DEEP - FLOOR,
      size: { width: Math.max(154, box.maxX - box.minX), height: box.maxY + FLOOR - DEEP, depth: 46 },
      largest: { width: Math.max(154, box.maxX - box.minX), height: box.maxY },
      thumb: top,
      flat: top.map((slab) => ({ ...slab, region: moved(slab.region, 0, -boardY) })),
    };
  },
};
