/** Volta às aulas, na lição: tabuada de correr, roda das sílabas, mapa do Brasil, Braille, régua de leitura, memória e dominó. */
import { CAPITALS, REGIONS, stateRings } from "./brazil";
import { moved, rr, soft, turned } from "./bits";
import { designRegion, iconOutline, type Design, type DesignObject } from "./design";
import { figureCarved, figureFit, FIGURE_THEMES, FIGURES } from "./figures";
import { area, boundsOf, intersect, normalize, offset, rect, shape, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, EMPTY, field, fitText, iconAt, listed, mirror, moods, NO_SUPPORT, num, on, paint, patternGroup, PATTERN_DEFAULTS, patternRegion, ringTab, textAt, type Built, type BuiltObject, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { named, printOn } from "./models-class";
import { renameFirst } from "./models-learn";
import { art, band, CLASS, CLASSROOM, color, cutWarning, EDGES, FREDOKA, pair, SMALL, tones } from "./models-school";
import { BASE, deepest, hueOf, huesField, LAY, magnetField, magnetHole, noBorder, seated, token, tray, write, type Mark } from "./school-bits";
import { renameBeside } from "./snug";

// ---- Tabuada de correr ----

const slideText = (text: string, icon: string) => pair(text, icon, 0, 100, 9.5, 10);

export const slideTable: StudioModel = {
  ...BASE,
  label: "Tabuada deslizante",
  summary: "Duas réguas correm sobre a tabela. Onde elas se cruzam está a resposta.",
  elevation: 0.2,
  azimuth: -0.28,
  canvas: 130,
  maxNames: 8,
  presets: { size: 110, keep: () => false, own: named(slideText) },
  defaults: {
    sum: "times", row: 7, col: 8, squares: true, cell: 13, loose: 0.4, ...PATTERN_DEFAULTS,
    colorA: "#FFFFFF", colorB: "#2B2350", colorC: "#F0558C", colorD: "#3E9BE0", colorE: "#FFD34E", colorP: "#E4E8F4",
  },
  groups: [
    {
      label: "Tabela",
      open: true,
      fields: [
        choice("sum", "Conta", { times: "Multiplicar", plus: "Somar" }),
        { kind: "toggle", key: "squares", label: "Destacar a diagonal", hint: "1 × 1, 2 × 2, 3 × 3: é por ela que a tabela se repete." },
        field("row", "Linha mostrada", [1, 10, 1], "Só na tela: as réguas correm de verdade.", { unit: "" }),
        field("col", "Coluna mostrada", [1, 10, 1], "", { unit: "" }),
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE", "colorP"], { Festa: ["#FFFFFF", "#2B2350", "#F0558C", "#3E9BE0", "#FFD34E", "#E4E8F4"], Noite: ["#232A55", "#FFFFFF", "#FF8A3D", "#2FB59B", "#3F4A86", "#3F4A86"], Uva: ["#F1ECFB", "#3A2370", "#7A4FD0", "#FFC94D", "#D5C6F3", "#D5C6F3"], Menta: ["#F3FBF8", "#17544A", "#2FB59B", "#FF8A5C", "#BFE8DC", "#BFE8DC"] }),
        color("colorA", "Tabela"), color("colorB", "Números e nome"), color("colorC", "Régua deitada"), color("colorD", "Régua em pé"), color("colorE", "Destaques", "Os números da beira e a diagonal."),
      ],
    },
    { label: "Medidas", fields: [field("cell", "Tamanho da casa", [11, 19, 0.5], "13 mm cabe na mesa de 180 mm."), field("loose", "Folga das réguas", [0.2, 0.9, 0.05], "Régua presa? Aumente.")] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 110 }, objects: slideText(text, "star"), border: noBorder }),
  rename: renameBeside(83, 9.5),
  printNotes: ["Três peças: a tabela e duas réguas. Encaixe primeiro a régua deitada, depois a em pé: curve de leve e solte por baixo das beiradas.", "Os números ficam rentes à face, para a régua não enroscar. Camada de 0,16 mm deixa os menores mais limpos.", "PETG curva melhor que PLA na hora de montar.", NO_SUPPORT],
  build(design0, params): Built {
    const [c, loose] = [num(params, "cell"), num(params, "loose")];
    const G = c * 11;
    const [T, ts, lip] = [1.8, 1.6, 1.8];
    const g = G / 2;
    const title = 13;
    // A régua deitada corre no andar de baixo, entre as paredes dos lados; a em pé, por cima dela.
    const [endX, endY] = [g + 4, g + 5.6];
    const [halfW, halfH] = [endX + loose + 2.4, endY + loose + 2.4];
    const plate = rr(halfW * 2, halfH * 2 + title, 5, 0, title / 2);
    const at = (i: number) => -g + (i + 0.5) * c;
    const marks: Poly[] = [];
    const lit: Poly[] = [rect(-g, g - c, g, g), rect(-g, -g, -g + c, g - c + 0.01)];
    for (let r = 1; r <= 10; r++) {
      if (on(params, "squares")) lit.push(...rr(c - 1, c - 1, 2, at(r), -at(r)));
      marks.push(...write(String(r), c * 0.72, c * 0.48, at(r), -at(0)), ...write(String(r), c * 0.72, c * 0.48, at(0), -at(r)));
      for (let n = 1; n <= 10; n++) marks.push(...write(String(params.sum === "plus" ? r + n : r * n), c * 0.72, c * 0.32, at(n), -at(r)));
    }
    marks.push(...turned(unite(rr(c * 0.44, c * 0.11, 0.4), rr(c * 0.11, c * 0.44, 0.4)), params.sum === "plus" ? 0 : 45, at(0), -at(0)));
    const glow = subtract(union(lit), marks);
    const design = seated(design0, halfW * 2 - 14, title - 3.6, 0, halfH + title / 2 - 0.6);
    const drawn = designRegion(design);
    const head = [rect(-halfW, halfH + 0.2, halfW, halfH + title)];
    const kept = intersect(drawn, offset(plate, -1));
    const print = printOn(intersect(head, plate), params, kept);
    const level = T + ts + 0.4;
    const ledge = [rect(-endX - loose - 0.5, g + 2, endX + loose + 0.5, endY + loose + 0.5), rect(-endX - loose - 0.5, -endY - loose - 0.5, endX + loose + 0.5, -g - 2)];
    const sides = (into: number) => [rect(endX + loose - into, -halfH, halfW, halfH), rect(-halfW, -halfH, -endX - loose + into, halfH)];
    // A faixa do nome sobe junto com a parede de cima: no fundo, a beirada a esconderia.
    const ends = (into: number) => [rect(-halfW, endY + loose - into, halfW, halfH + title), rect(-halfW, -halfH, halfW, -endY - loose + into)];
    const inside = (polys: Poly[]) => intersect(union(polys), plate);
    const slabs: Slab[] = [
      { part: "Tabela", color: "a", region: offset(plate, -0.3), z0: 0, z1: 0.4 },
      { part: "Tabela", color: "a", region: plate, z0: 0.4, z1: T - 0.4 },
      { part: "Tabela", color: "a", region: subtract(plate, [...glow, ...marks]), z0: T - 0.4, z1: T },
      { part: "Destaques", color: "e", region: glow, z0: T - 0.4, z1: T },
      { part: "Números", color: "b", region: marks, z0: T - 0.4, z1: T },
      { part: "Tabela", color: "a", region: inside([...sides(0), ...ends(0), ...ledge]), z0: T, z1: level },
    ];
    const steps = 6;
    for (let i = 0; i < steps; i++) {
      const into = (lip * (i + 1)) / steps;
      const z = (n: number) => (lip * n) / steps;
      // A beirada que segura cada régua abre em 45 graus: imprime no ar sem suporte.
      slabs.push({ part: "Tabela", color: "a", region: inside([...sides(into), ...ends(0)]), z0: level + z(i), z1: level + z(i + 1) });
      slabs.push({ part: "Tabela", color: "a", region: inside(ends(into)), z0: level + ts + 0.4 + z(i), z1: level + ts + 0.4 + z(i + 1) });
    }
    if (ts + 0.4 > lip) slabs.push({ part: "Tabela", color: "a", region: inside(ends(0)), z0: level + lip, z1: level + ts + 0.4 });
    const face = level + ts + 0.4 + lip;
    slabs.push({ part: "Estampa", color: "p", region: print, z0: face, z1: face + num(params, "patternHeight") }, ...paint("Nome", kept, face, face + 0.8, design));
    const windows = Array.from({ length: 11 }, (_, i) => rr(c - 2.6, c - 2.6, 1.6, at(i), 0)).flat();
    const wide = c + 2.4;
    const [lying, upright] = [subtract(rr(endX * 2, wide, 1.6), windows), subtract(rr(endY * 2, wide, 1.6), windows)];
    const ruler = (region: Poly[], tone: SlabColor): Slab[] => clean([{ part: "Régua", color: tone, region: offset(region, -0.2), z0: 0, z1: 0.4 }, { part: "Régua", color: tone, region, z0: 0.4, z1: ts }]);
    const [row, col] = [num(params, "row"), num(params, "col")];
    return {
      objects: [
        { name: "Tabela", slabs: clean(slabs), tray: "tabela" },
        { name: "Régua deitada", slabs: ruler(moved(lying, 0, -at(row)), "c"), shiftZ: T + 0.1, tray: "deitada" },
        { name: "Régua em pé", slabs: ruler(turned(upright, 90, at(col), 0), "d"), shiftZ: level + 0.1, tray: "em pé" },
      ],
      warnings: [...cutWarning(drawn, kept), ...(halfH * 2 + title > 177 ? ["Passa da mesa de 180 mm. Diminua a casa ou use a de 256 mm."] : [])],
      ground: -halfH,
      size: { width: halfW * 2, height: halfH * 2 + title, depth: level + ts + 0.4 + lip },
      flat: [{ part: "Tabela", color: "a", region: intersect(head, plate), z0: 0, z1: 1 } as Slab, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.2 } as Slab, ...paint("Nome", kept, 1, 2, design), { part: "Casas", color: "a", region: intersect(plate, [rect(-halfW, -halfH, halfW, halfH + 0.2)]), z0: 0, z1: 1 } as Slab, { part: "Destaques", color: "e", region: glow, z0: 1, z1: 1.1 } as Slab, { part: "Números", color: "b", region: marks, z0: 1, z1: 1.2 } as Slab].map((slab) => ({ ...slab, region: moved(slab.region, 0, -(halfH + title / 2 - 0.6)) })),
    };
  },
};

// ---- Roda das sílabas ----

const SOUNDS: Record<string, [string, string[]]> = {
  simple: ["Consoantes", ["B", "C", "D", "F", "G", "H", "J", "L", "M", "N", "P", "R", "S", "T", "V", "X", "Z", "CH", "LH", "NH"]],
  blends: ["Encontros", ["BR", "CR", "DR", "FR", "GR", "PR", "TR", "VR", "BL", "CL", "FL", "GL", "PL", "TL", "CH", "LH", "NH", "RR", "SS", "VL"]],
};
const wheelText = (text: string, icon: string): DesignObject[] => [textAt(FREDOKA, text, 0, -24, fitText(text, 44, 11)), ...(icon ? [iconAt(icon, 0, 21, 12)] : [])];

export const syllableWheel: StudioModel = {
  ...BASE,
  label: "Roda das sílabas",
  summary: "Gire o disco de cima: cada vogal encosta numa consoante e forma cinco sílabas por vez.",
  elevation: 0.16,
  azimuth: -0.26,
  canvas: 110,
  maxNames: 10,
  presets: { size: 60, keep: () => false, own: named(wheelText) },
  defaults: {
    sounds: "simple", lower: false, turn: 0, size: 150, depth: 2.4, loose: 0.3, ...PATTERN_DEFAULTS,
    colorA: "#2FB59B", colorB: "#FFFFFF", colorC: "#FFF3D6", colorD: "#17544A", colorP: "#74D2BF",
  },
  groups: [
    {
      label: "Roda",
      open: true,
      fields: [
        choice("sounds", "Disco de baixo", Object.fromEntries(Object.entries(SOUNDS).map(([key, [label]]) => [key, label])), { hint: "Consoantes para começar. Encontros (BR, CL, NH) para quem já lê." }),
        { kind: "toggle", key: "lower", label: "Minúsculas" },
        field("turn", "Girar", [0, 19, 1], "Só na tela: a peça gira de verdade.", { unit: "" }),
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorP"], { Menta: ["#2FB59B", "#FFFFFF", "#FFF3D6", "#17544A", "#74D2BF"], Uva: ["#7A4FD0", "#FFFFFF", "#FFC94D", "#2B2350", "#9D7AE2"], Céu: ["#3E9BE0", "#FFFFFF", "#FFD34E", "#17375E", "#7FC1F0"], Chiclete: ["#F0558C", "#FFFFFF", "#FFD1E0", "#7A1F4A", "#F985AE"], Noite: ["#232A55", "#FFFFFF", "#FF8A3D", "#1B1F3B", "#3F4A86"] }),
        color("colorA", "Disco de cima"), color("colorB", "Vogais e nome"), color("colorC", "Disco de baixo", "Também o botão do meio."), color("colorD", "Consoantes"),
      ],
    },
    { label: "Encaixe", fields: [field("size", "Diâmetro", [120, 200, 2], "Abaixo de 176 mm cabe na A1 mini."), field("loose", "Folga do giro", [0.15, 0.6, 0.05]), field("depth", "Espessura de cada disco", [2, 3.6, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 76 }, objects: wheelText(text, "star"), border: noBorder }),
  rename: renameFirst(44, 11),
  printNotes: ["Três peças: disco de baixo, disco de cima e botão. O botão entra com pressão no pino. Se ficar solto, uma gota de cola só no botão.", "As consoantes ficam rentes à face, para o disco de cima deslizar.", NO_SUPPORT],
  build(wanted, params): Built {
    const [R, T, loose] = [num(params, "size") / 2, num(params, "depth"), num(params, "loose")];
    const k = R / 75;
    const design = { ...wanted, objects: wanted.objects.map((object) => ({ ...object, x: object.x * k, y: object.y * k, size: object.size * k })) };
    const list = (SOUNDS[String(params.sounds)] ?? SOUNDS.simple)[1];
    const say = (text: string) => (on(params, "lower") ? text.toLocaleLowerCase("pt-BR") : text);
    const [disc, post, step] = [56 * k, 9, 18];
    const turn = num(params, "turn") * step;
    const ink = list.flatMap((sound, i) => turned(write(say(sound), 15 * k, 9.5 * k, 0, 65.4 * k), -i * step));
    const lines = list.flatMap((_, i) => turned([rect(-0.35, disc + 1.4, 0.35, R - 2)], -(i + 0.5) * step));
    const outline = circle(R * 2);
    const marks = [...ink, ...lines];
    const base = clean([
      { part: "Disco de baixo", color: "c", region: offset(outline, -0.3), z0: 0, z1: 0.4 },
      { part: "Disco de baixo", color: "c", region: outline, z0: 0.4, z1: T - 0.6 },
      { part: "Disco de baixo", color: "c", region: subtract(outline, marks), z0: T - 0.6, z1: T },
      { part: "Consoantes", color: "d", region: marks, z0: T - 0.6, z1: T },
      { part: "Disco de baixo", color: "c", region: circle(post), z0: T, z1: T * 2 + 3 },
      { part: "Disco de baixo", color: "c", region: circle(post - 0.8), z0: T * 2 + 3, z1: T * 2 + 3.4 },
    ] as Slab[]).map((slab) => ({ ...slab, region: turned(slab.region, turn) }));
    // Uma seta para cada vogal: a ponta diz de qual consoante ela é.
    const points = [0, 1, 2, 3, 4].flatMap((i) => turned([normalize([[-8 * k, disc - 3], [8 * k, disc - 3], [0, disc + 2.6 * k]])], -i * 72));
    const top = soft(unite(circle(disc * 2), points), 1, 1);
    const plate = subtract(top, circle(post + loose * 2));
    const vowels = [..."AEIOU"].flatMap((vowel, i) => turned(write(say(vowel), 13 * k, 12 * k, 0, 45 * k), -i * 72));
    const cap = circle(20 * k);
    const drawn = designRegion(design);
    const kept = subtract(intersect(drawn, offset(plate, -2)), offset([...cap, ...vowels], 1));
    const rim = subtract(subtract(offset(top, -1), offset(top, -2)), offset(kept, 0.6));
    const print = printOn(offset(top, -2), params, kept, [...vowels, ...cap]);
    const front = clean([
      { part: "Disco de cima", color: "a", region: offset(plate, -0.3), z0: 0, z1: 0.4 },
      { part: "Disco de cima", color: "a", region: plate, z0: 0.4, z1: T },
      { part: "Vogais", color: "b", region: [...vowels, ...rim], z0: T, z1: T + 0.8 },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      ...paint("Nome", kept, T, T + 0.8, design),
    ] as Slab[]);
    const button = clean([
      { part: "Botão", color: "c", region: subtract(offset(cap, -0.3), circle(post + 0.1)), z0: 0, z1: 0.4 },
      { part: "Botão", color: "c", region: subtract(cap, circle(post + 0.1)), z0: 0.4, z1: 2.6 },
      { part: "Botão", color: "c", region: cap, z0: 2.6, z1: 3.8 },
      { part: "Botão", color: "c", region: offset(cap, -0.6), z0: 3.8, z1: 4.4 },
    ] as Slab[]);
    return {
      objects: [{ name: "Disco de cima", slabs: front, shiftZ: T + 0.2 }, { name: "Disco de baixo", slabs: base }, { name: "Botão", slabs: button, shiftZ: T * 2 + 0.5 }],
      warnings: [...(drawn.length ? cutWarning(drawn, kept) : []), ...(R > 88 ? ["Passa da mesa de 180 mm. Use a de 256 mm."] : [])],
      ground: -R,
      size: { width: R * 2, height: R * 2, depth: T * 2 + 5 },
      flat: front.map((slab) => ({ ...slab, region: transform(slab.region, 1 / k, 0, 0, 0) })),
      thumb: [...base, ...front.map((slab) => ({ ...slab, z0: slab.z0 + T, z1: slab.z1 + T })), ...button.map((slab) => ({ ...slab, z0: slab.z0 + T * 2, z1: slab.z1 + T * 2 }))],
    };
  },
};

// ---- Mapa do Brasil de encaixe ----

const mapText = (text: string, icon: string): DesignObject[] => [textAt(FREDOKA, text, 0, 0, fitText(text, 52, 13)), ...(icon ? [iconAt(icon, 0, -15, 11)] : [])];
const stateShape = (key: string): Poly[] => union(stateRings(key).map((ring) => normalize(ring)));

export const brazilMap: StudioModel = {
  ...BASE,
  label: "Mapa do Brasil de encaixe",
  summary: "Estados ou regiões como peças de quebra-cabeça, com a sigla em cima, numa bandeja com o nome.",
  elevation: 0.98,
  azimuth: -0.12,
  canvas: 80,
  maxNames: 2,
  presets: { size: 56, keep: () => false, own: named(mapText) },
  defaults: {
    split: "states", labels: true, capitals: false, hint: true, magnet: "none", tones: "Arco-íris", size: 158, tall: 5, loose: 0.3, ...PATTERN_DEFAULTS,
    colorA: "#DCEFFA", colorB: "#17375E", colorC: "#2FA36B", colorD: "#FFFFFF", colorP: "#BFDDF2",
  },
  groups: [
    {
      label: "Mapa",
      open: true,
      fields: [
        choice("split", "Peças", { states: "Estados", regions: "Regiões" }, { hint: "Cinco regiões para os pequenos. Estados do fundamental em diante." }),
        { kind: "toggle", key: "labels", label: "Sigla na peça", hint: "Sem ela, vira prova: a criança precisa saber qual é." },
        { kind: "toggle", key: "capitals", label: "Marcar a capital", hint: "Um ponto no lugar certo." },
        { kind: "toggle", key: "hint", label: "Divisas no fundo da bandeja" },
        magnetField("Só nas peças em que ele cabe."),
      ],
    },
    { label: "Cores", open: true, fields: [huesField("Cores das regiões"), color("colorC", "Peças", "", (params) => params.tones === "one"), color("colorD", "Siglas"), color("colorA", "Bandeja", "O mar."), color("colorB", "Nome", "Também as divisas no fundo.")] },
    { label: "Medidas", fields: [field("size", "Largura do mapa", [120, 236, 2], "158 mm cabe na mesa de 180 mm. Em 230 mm os estados pequenos ficam bem melhores."), field("tall", "Altura das peças", [3, 10, 0.5]), field("loose", "Folga", [0.15, 0.7, 0.05])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 56 }, objects: mapText(text, "star"), border: noBorder }),
  rename: renameFirst(52, 13),
  printNotes: ["Cada região é de uma cor e vai numa placa: imprima uma de cada vez, sem AMS.", "O Distrito Federal sai junto com Goiás. Em mapa pequeno, Sergipe sai junto com Alagoas, com a divisa riscada.", "Contornos da malha territorial do IBGE, simplificados para imprimir. Não serve para medir.", SMALL, NO_SUPPORT],
  build(design0, params): Built {
    const [W, tall, loose] = [num(params, "size"), num(params, "tall"), num(params, "loose")];
    const k = W / 1000;
    const H = 1.0264 * W;
    const scaled = (polys: Poly[]) => transform(polys, k, 0, 0, 0);
    const small = (key: string) => area(scaled(stateShape(key))) < 46;
    const joined = (key: string) => (key === "GO" ? ["GO", "DF"] : key === "AL" && small("SE") ? ["AL", "SE"] : [key]);
    const regions = Object.entries(REGIONS);
    const wanted = params.split === "regions" ? regions.map(([name, keys], i) => ({ name, label: name.toLocaleUpperCase("pt-BR"), keys, region: i })) : regions.flatMap(([, keys], i) => keys.filter((key) => key !== "DF" && !(key === "SE" && small("SE"))).map((key) => ({ name: joined(key).join(" e "), label: key, keys: joined(key), region: i })));
    const states = new Map(Object.values(REGIONS).flat().map((key) => [key, scaled(stateShape(key))]));
    const pieces = wanted.map((one) => {
      const whole = union(one.keys.flatMap((key) => offset(states.get(key)!, 0.03)));
      // Ilha e ponta fina quebram: fica o maior pedaço, com as quinas quebradas.
      const main = soft(offset(whole, -loose / 2), 0.5, 0.3).sort((a, b) => area([b]) - area([a])).slice(0, 1);
      const at = deepest(main);
      const long = params.split === "regions";
      const mark = on(params, "labels") ? write(one.label, at.r * (long ? 2.4 : 1.7), Math.min(at.r * 0.95, 9), at.x, at.y) : [];
      const tallEnough = mark.length && boundsOf(mark)!.maxY - boundsOf(mark)!.minY >= 2.3;
      const dots = on(params, "capitals") ? one.keys.filter((key) => key in CAPITALS && key !== "DF").map((key): Point => [CAPITALS[key][0] * k, CAPITALS[key][1] * k]) : [];
      const dot = dots.flatMap(([x, y]) => { const near = deepestNear(main, x, y, 1.5); return near ? circle(1.9, ...near) : []; });
      const seam = one.keys.length === 2 && !long ? subtract(intersect(offset(states.get(one.keys[0])!, 0.3), offset(states.get(one.keys[1])!, 0.3)), offset(subtract(offset(main, 2), main), 0.6)) : [];
      return { ...one, main, ink: [...(tallEnough ? mark : []), ...subtract(unite(dot, seam), tallEnough ? offset(mark, 0.4) : [])], tone: hueOf(params, one.region) };
    });
    const nation = union([...states.values()].flatMap((one) => offset(one, 0.05)));
    const mainland = nation.sort((a, b) => area([b]) - area([a])).slice(0, 1).map((poly) => ({ outer: poly.outer, holes: [] }));
    const well = offset(mainland, loose + 0.1);
    const outline = rr(W + 16, H + 14, 8);
    const floor = 1.6;
    const high = floor + Math.min(3, tall - 1);
    const spot = { x: -W * 0.315, y: -H * 0.32 };
    const design = seated(design0, W * 0.34, W * 0.24, spot.x, spot.y);
    const drawn = designRegion(design);
    const kept = subtract(intersect(drawn, offset(outline, -2)), offset(well, 1.2));
    const borders = on(params, "hint") ? intersect(subtract(mainland, pieces.flatMap(({ main }) => offset(main, -0.35))), offset(mainland, -0.8)) : [];
    const hints: Mark[] = borders.length ? [{ part: "Divisas", color: "b", region: borders }] : [];
    const print = printOn(subtract(outline, well), params, kept, well);
    const board = clean([...tray("Bandeja", "a", outline, well, floor, high, hints), { part: "Estampa", color: "p", region: print, z0: high, z1: high + num(params, "patternHeight") }, ...paint("Nome", kept, high, high + 0.8, design)] as Slab[]);
    return {
      objects: [
        { name: "Bandeja", slabs: board, lay: LAY, tray: "bandeja" },
        ...pieces.map(({ name, main, ink, tone }): BuiltObject => {
          const { hole, deep } = magnetHole(params, main);
          return { name, slabs: clean(token("Peça", tone, main, ink.length ? [{ part: "Sigla", color: "d", region: ink }] : [], tall, { hole, deep })), lay: { y: floor, z: 0 }, tray: String(tone) };
        }),
      ],
      warnings: [...(drawn.length ? cutWarning(drawn, kept) : []), ...(H + 14 > 177 ? ["Passa da mesa de 180 mm. Use a de 256 mm."] : []), ...(W < 150 && params.split === "states" ? ["Mapa pequeno: os estados do Nordeste ficam miúdos e sem sigla."] : [])],
      ground: 0,
      size: { width: W + 16, height: H + 14, depth: floor + tall },
      flat: [{ part: "Bandeja", color: "a", region: outline, z0: 0, z1: 1 } as Slab, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.2 } as Slab, ...paint("Nome", kept, 1, 2, design), ...pieces.map(({ main, tone }, i): Slab => ({ part: `Peça ${i}`, color: tone, region: main, z0: 1, z1: 1.5 })), { part: "Sigla", color: "d", region: pieces.flatMap(({ ink }) => ink), z0: 1.5, z1: 2 } as Slab].map((slab) => ({ ...slab, region: moved(slab.region, -spot.x, -spot.y) })),
    };
  },
};
/** O ponto mais perto do pedido que ainda fica `r` mm para dentro da peça. */
function deepestNear(polys: Poly[], x: number, y: number, r: number): Point | null {
  const inner = offset(polys, -r);
  if (!inner.length) return null;
  let [best, far]: [Point, number] = [[x, y], Infinity];
  if (intersect(inner, circle(0.2, x, y)).length) return [x, y];
  for (const { outer } of inner) for (const [px, py] of outer) { const d = Math.hypot(px - x, py - y); if (d < far) [best, far] = [[px, py], d]; }
  return best;
}

// ---- Nome em Braille ----

/** Pontos de cada letra, na grafia Braille para a língua portuguesa. */
const BRAILLE: Record<string, string> = {
  a: "1", b: "12", c: "14", d: "145", e: "15", f: "124", g: "1245", h: "125", i: "24", j: "245", k: "13", l: "123", m: "134", n: "1345", o: "135", p: "1234", q: "12345", r: "1235", s: "234", t: "2345", u: "136", v: "1236", w: "2456", x: "1346", y: "13456", z: "1356",
  ç: "12346", á: "12356", é: "123456", í: "34", ó: "346", ú: "23456", â: "16", ê: "126", ô: "1456", ã: "345", õ: "246", à: "1246", "-": "36", ".": "3", ",": "2", "1": "1", "2": "12", "3": "14", "4": "145", "5": "15", "6": "124", "7": "1245", "8": "125", "9": "24", "0": "245",
};
const [CAPITAL, NUMBER] = ["46", "3456"];
/** As celas de um texto: sinal de maiúscula antes da letra grande e sinal de número antes do primeiro algarismo. */
function cells(text: string): { list: string[]; unknown: string[] } {
  const [list, unknown]: [string[], string[]] = [[], []];
  let digits = false;
  for (const char of text.trim()) {
    const low = char.toLocaleLowerCase("pt-BR");
    const number = /[0-9]/.test(char);
    if (number && !digits) list.push(NUMBER);
    digits = number;
    if (char === " ") { list.push(""); continue; }
    if (!(low in BRAILLE)) { unknown.push(char); continue; }
    if (low !== char) list.push(CAPITAL);
    list.push(BRAILLE[low]);
  }
  return { list, unknown };
}
const TAGS = { bar: "Placa", clouds: "Nuvens", waves: "Ondas", dino: "Dino" } as const;
const brailleText = (text: string, icon: string) => pair(text, icon, 0, 78, 17, 16);

export const brailleTag: StudioModel = {
  ...BASE,
  label: "Placa com nome em Braille",
  summary: "O nome em letra grande e em Braille, nas medidas de leitura. Para mochila, carteira ou porta.",
  elevation: 0.3,
  azimuth: -0.22,
  canvas: 110,
  maxNames: CLASSROOM,
  presets: { size: 84, keep: () => false, own: named(brailleText) },
  defaults: {
    body: "bar", hang: "ring", second: "", sameInk: false, depth: 2.6, relief: 1, ...PATTERN_DEFAULTS,
    colorA: "#FFC93C", colorB: "#2B2350", colorC: "#2B2350", colorP: "#FFE08A",
  },
  groups: [
    {
      label: "Placa",
      open: true,
      fields: [
        choice("body", "Formato", art(TAGS, (kind) => band(kind, 44, 22, 4).plate)),
        choice("hang", "Como prende", { ring: "Argola", holes: "Dois furos", none: "Fita ou cola" }),
        { kind: "text", key: "second", label: "Segunda linha em Braille", hint: "Turma, sala ou sobrenome. Sai só em Braille, embaixo do nome.", placeholder: "Sala 2", most: 22 },
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorP"], { Sol: ["#FFC93C", "#2B2350", "#2B2350", "#FFE08A"], Contraste: ["#1B1F3B", "#FFFFFF", "#FFC93C", "#2C3260"], Céu: ["#3E9BE0", "#FFFFFF", "#17375E", "#7FC1F0"], Menta: ["#2FB59B", "#FFFFFF", "#17544A", "#74D2BF"], Chiclete: ["#F0558C", "#FFFFFF", "#7A1F4A", "#F985AE"] }), color("colorA", "Placa"), color("colorB", "Nome", "Contraste forte ajuda quem tem baixa visão."), color("colorC", "Pontos do Braille")] },
    { label: "Medidas", fields: [field("depth", "Espessura", [2, 5, 0.2]), field("relief", "Altura do nome", [0.6, 2, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 84 }, objects: brailleText(text, ""), border: noBorder }),
  rename: renameBeside(58, 17),
  printNotes: ["O Braille acompanha o nome sozinho. As medidas dos pontos não mudam com o tamanho da placa: é o que o dedo reconhece.", "Antes de entregar, peça a quem lê Braille que confira a placa impressa.", "Imprima devagar e com camada de 0,12 a 0,16 mm, para o topo dos pontos sair redondo. Não lixe.", CLASS, NO_SUPPORT],
  build(design0, params): Built {
    const first = design0.objects.find((object) => object.kind === "text");
    const lines = [first?.kind === "text" ? first.text : "", String(params.second ?? "")].filter((line) => line.trim()).map(cells);
    const long = Math.max(0, ...lines.map(({ list }) => list.length)) * 6.6;
    const T = num(params, "depth");
    const box = boundsOf(designRegion(design0));
    const [nameW, nameH] = box ? [Math.min(box.maxX - box.minX, 150), box.maxY - box.minY] : [30, 10];
    const inner = Math.max(nameW, long, 34);
    const rows = lines.length * 10.8;
    const [W, H] = [inner + 16, nameH + rows + 15];
    const one = band(String(params.body), W, H, 5);
    const design = seated(design0, inner, nameH, 0, H / 2 - 6 - nameH / 2);
    const tab = params.hang === "ring" ? ringTab(one.plate, 5, true, 1.5) : null;
    const plate = tab ? soft(unite(one.plate, tab.tab), 0.2, 1.4) : one.plate;
    const holes = tab ? tab.hole : params.hang === "holes" ? [-1, 1].flatMap((side) => circle(4.2, side * (W / 2 - 4.6), H / 2 - 6 - nameH / 2)) : [];
    const region = subtract(plate, holes);
    const drawn = designRegion(design);
    const kept = subtract(intersect(drawn, offset(plate, -0.8)), offset(holes, 1));
    const points = lines.flatMap(({ list }, row) => list.flatMap((cell, i) => [...cell].map((dot): Point => { const n = Number(dot) - 1; return [-(list.length * 6.6) / 2 + 3.3 + i * 6.6 + (n > 2 ? 1.35 : -1.35), -H / 2 + 7.6 + (lines.length - 1 - row) * 10.8 + (1 - (n % 3)) * 2.7]; })));
    const dots = (d: number) => points.flatMap(([x, y]) => circle(d, x, y));
    const quiet = lines.map(({ list }, row) => rr(list.length * 6.6 + 3, 10.4, 2, 0, -H / 2 + 7.6 + (lines.length - 1 - row) * 10.8)).flat();
    // Estampa embaixo dos pontos confundiria a leitura com o dedo.
    const print = printOn(subtract(region, [...one.trim]), params, kept, [...quiet, ...holes]);
    const slabs = clean([
      { part: "Placa", color: "a", region: offset(region, -0.3), z0: 0, z1: 0.4 },
      { part: "Placa", color: "a", region, z0: 0.4, z1: T - 0.4 },
      { part: "Placa", color: "a", region: offset(region, -0.4), z0: T - 0.4, z1: T },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      { part: "Braille", color: "c", region: dots(2), z0: T, z1: T + 0.25 },
      { part: "Braille", color: "c", region: dots(1.7), z0: T + 0.25, z1: T + 0.45 },
      { part: "Braille", color: "c", region: dots(1.1), z0: T + 0.45, z1: T + 0.65 },
      ...paint("Nome", kept, T, T + num(params, "relief"), design),
    ] as Slab[]);
    const unknown = [...new Set(lines.flatMap((line) => line.unknown))];
    const whole = boundsOf(plate)!;
    return {
      objects: [{ name: "Placa", slabs }],
      warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(unknown.length ? [`Sem sinal em Braille aqui: ${unknown.join(" ")}. Tire do nome ou escreva por extenso.`] : []), ...(whole.maxX - whole.minX > 177 ? ["Passa da mesa de 180 mm. Divida o nome em duas linhas."] : [])],
      ground: whole.minY,
      flat: slabs.map((slab) => ({ ...slab, region: moved(slab.region, 0, -(H / 2 - 6 - nameH / 2)) })),
      thumb: slabs,
    };
  },
};

// ---- Régua de leitura ----

const guideText = (text: string, icon: string) => pair(text, icon, 0, 96, 12, 13);

export const readingGuide: StudioModel = {
  ...BASE,
  label: "Régua de leitura com nome",
  summary: "A janela mostra uma linha por vez e esconde o resto. Ajuda quem se perde no texto.",
  elevation: 0.34,
  azimuth: -0.22,
  canvas: 130,
  maxNames: 20,
  presets: { size: 100, keep: () => false, own: named(guideText) },
  defaults: {
    body: "bar", lines: "1", line: 8, width: 150, signs: true, mark: true, depth: 1.6, ...PATTERN_DEFAULTS,
    colorA: "#3E9BE0", colorB: "#FFFFFF", colorC: "#FFD34E", colorP: "#7FC1F0",
  },
  groups: [
    {
      label: "Régua",
      open: true,
      fields: [
        choice("body", "Borda de cima", art(EDGES, (kind) => band(kind, 44, 16, 4).plate)),
        choice("lines", "Janela", { "1": "Uma linha", "2": "Duas linhas", "3": "Três linhas" }),
        { kind: "toggle", key: "signs", label: "Bolinha no começo, seta no fim", hint: "Lembra de onde a leitura parte e para onde vai." },
        { kind: "toggle", key: "mark", label: "Marcador de página na ponta", hint: "Um corte prende a régua na folha quando a leitura para." },
      ],
    },
    { label: "Cores", open: true, fields: [tones, color("colorA", "Régua"), color("colorB", "Nome"), color("colorC", "Sinais", "A bolinha, a seta e a crista do Dino.")] },
    { label: "Medidas", open: true, fields: [field("line", "Altura de uma linha", [5, 14, 0.5], "Livro infantil pede 9 a 12 mm. Romance, 6 mm."), field("width", "Comprimento", [110, 200, 2], "150 mm cobre a página de um livro comum."), field("depth", "Espessura", [1.2, 2.4, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 100 }, objects: guideText(text, "book"), border: noBorder }),
  rename: renameBeside(79, 12),
  printNotes: ["Fina e leve: desliza sobre a folha sem virar a página.", CLASS, "Mesa limpa e lisa deixa o verso liso, que é o que corre no papel. " + NO_SUPPORT],
  build(design0, params): Built {
    const [W, T] = [num(params, "width"), num(params, "depth")];
    const open = num(params, "line") * Number(params.lines);
    const [low, high] = [5, 19];
    const H = low + open + high;
    const one = band(String(params.body), W, H, 4);
    const window = rr(W - 22, open, 1.2, 0, -H / 2 + low + open / 2);
    const slit = on(params, "mark") ? [rect(W / 2 - 5.2, -H / 2 - 1, W / 2 - 4.4, -H / 2 + low + open + 2)] : [];
    const y = H / 2 - high / 2 + 0.4;
    const design = seated(design0, W - 16, high - 4.4, 0, y);
    const drawn = designRegion(design);
    const region = subtract(one.plate, [...window, ...slit]);
    const kept = intersect(drawn, offset(region, -0.6));
    const middle = -H / 2 + low + open / 2;
    const side = Math.min(5, open - 1);
    const signs = on(params, "signs") ? [...circle(side, -W / 2 + 5.6, middle), ...(slit.length ? [] : transform([normalize([[-0.42, -0.5], [0.5, 0], [-0.42, 0.5]])], side, 0, W / 2 - 5.6, middle)), ...(slit.length ? transform([normalize([[-0.42, -0.5], [0.5, 0], [-0.42, 0.5]])], Math.min(4, side), 0, W / 2 - 7.8, H / 2 - high + 2.6) : [])] : [];
    const print = printOn(subtract(region, one.trim), params, kept, [...window, ...slit, ...signs]);
    const slabs = clean([
      { part: "Régua", color: "a", region: offset(region, -0.25), z0: 0, z1: 0.4 },
      { part: "Régua", color: "a", region, z0: 0.4, z1: T - 0.4 },
      { part: "Régua", color: "a", region: subtract(region, [...signs, ...one.trim]), z0: T - 0.4, z1: T },
      { part: "Sinais", color: "c", region: [...intersect(signs, offset(region, -0.3)), ...one.trim], z0: T - 0.4, z1: T },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      ...paint("Nome", kept, T, T + 0.6, design),
    ] as Slab[]);
    const whole = boundsOf(one.plate)!;
    return {
      objects: [{ name: "Régua", slabs, print: { brim: false } }],
      warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(W > 176 ? ["Passa da mesa de 180 mm. Use a de 256 mm."] : [])],
      ground: whole.minY,
      flat: slabs.map((slab) => ({ ...slab, region: moved(slab.region, 0, -y) })),
      thumb: slabs,
    };
  },
};

// ---- Jogo da memória ----

const TILES = { soft: "Quadrada", round: "Redonda", hexagon: "Sextavada", heart: "Coração" } as const;
const tileShape = (kind: string, s: number): Poly[] => (kind === "round" ? circle(s) : kind === "hexagon" ? soft(transform(shape("hexagon"), s * 1.06, 0, 0, 0), 2, 0) : kind === "heart" ? transform(shape("heart"), s * 1.16, 0, 0, 0) : rr(s, s, 4.5));
const THINGS = ["star", "heart", "rocket", "butterfly", "flower", "paw", "ball", "crown", "moon", "cloud", "balloon", "house", "book", "car", "plane", "icecream"] as const;
const themeKeys = Object.keys(FIGURE_THEMES);
const backText = (text: string, icon: string): DesignObject[] => [textAt(FREDOKA, text, 0, icon ? -6 : 0, fitText(text, 25, 8)), ...(icon ? [iconAt(icon, 0, 6, 11)] : [])];
/** Peça de duas faces: o verso, igual em todas, sai rente à mesa; a frente, no alto. */
export function twoFaced(part: string, tone: SlabColor, region: Poly[], back: Poly[], print: Poly[], front: Mark[], thick: number, design: Design): Slab[] {
  const foot = offset(region, -0.3);
  return clean([
    { part, color: tone, region: subtract(foot, mirror([...back, ...print])), z0: 0, z1: 0.4 },
    { part: "Estampa", color: "p", region: mirror(print), z0: 0, z1: 0.4 },
    ...paint("Verso", back, 0, 0.4, design).map((slab) => ({ ...slab, region: intersect(mirror(slab.region), foot) })),
    ...token(part, tone, region, front, thick).filter((slab) => slab.z0 >= 0.4),
  ]);
}
/** Na tela: a peça deitada com o verso para cima, no lugar `z`. */
const faceDownAt = (z: number, thick: number) => ({ lay: { y: 0, z: -z }, swing: { y: thick / 2, z: -z, degrees: 180 }, turn: 180 });

export const memoryGame: StudioModel = {
  ...BASE,
  label: "Jogo da memória com nome",
  summary: "Pares de figuras de um lado, o nome da criança do outro.",
  elevation: 0.86,
  azimuth: -0.2,
  canvas: 46,
  maxNames: 4,
  presets: { size: 30, keep: () => false, own: named(backText) },
  defaults: {
    body: "soft", theme: themeKeys[0], pairs: 8, closed: true, size: 34, depth: 2.6, ...PATTERN_DEFAULTS,
    colorA: "#FFF6E4", colorB: "#7A4FD0", colorC: "#2B2350", colorP: "#F1DDB8",
  },
  groups: [
    {
      label: "Jogo",
      open: true,
      fields: [
        choice("body", "Peça", art(TILES, (kind) => tileShape(kind, 34))),
        choice("theme", "Figuras", { ...Object.fromEntries(themeKeys.map((key) => [key, String((FIGURE_THEMES as Record<string, unknown>)[key])])), things: "Variadas" }),
        field("pairs", "Pares", [4, 16, 1], "Cada tema vai até as figuras que tem; as que faltam vêm das variadas.", { unit: "" }),
        { kind: "toggle", key: "closed", label: "Mostrar algumas viradas", hint: "Só na tela." },
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorP"], { Creme: ["#FFF6E4", "#7A4FD0", "#2B2350", "#F1DDB8"], Céu: ["#DCEFFA", "#3E9BE0", "#17375E", "#BFDDF2"], Menta: ["#E4F6F1", "#2FB59B", "#17544A", "#C2E8DE"], Chiclete: ["#FFE8F0", "#F0558C", "#7A1F4A", "#FFD1E0"], Noite: ["#232A55", "#FFC93C", "#FFFFFF", "#3F4A86"] }), color("colorA", "Peças"), color("colorB", "Verso", "O nome."), color("colorC", "Figuras")] },
    { label: "Medidas", fields: [field("size", "Tamanho da peça", [28, 54, 1]), field("depth", "Espessura", [2, 5, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "square", size: 34 }, objects: backText(text, "star"), border: noBorder }),
  rename: renameFirst(25, 8),
  printNotes: ["Todas as peças têm a mesma cor e o mesmo verso: ninguém descobre o par pela beirada.", "O verso encosta na mesa e a figura fica em cima, as duas lisas. A cor troca só nas primeiras e nas últimas camadas.", "Peça pequena: a partir dos 3 anos.", NO_SUPPORT],
  build(design0, params): Built {
    const [S, T, count] = [num(params, "size"), num(params, "depth"), num(params, "pairs")];
    const k = S / 34;
    const region = tileShape(String(params.body), S);
    const design = { ...design0, objects: design0.objects.map((object) => ({ ...object, x: object.x * k, y: object.y * k, size: object.size * k })) };
    const drawn = designRegion(design);
    const back = intersect(drawn, offset(region, -1.4));
    const print = patternRegion(subtract(offset(region, -1.6), offset(back, 0.8)), params, back);
    const round = params.body === "round" || params.body === "heart";
    const room = S * (round ? 0.64 : 0.76);
    const theme = FIGURES.filter((one) => one.theme === params.theme).map((one) => one.key);
    const keys = [...theme.map((key) => ({ key, figure: true })), ...THINGS.map((key) => ({ key: key as string, figure: false }))].slice(0, count);
    const cols = Math.ceil(Math.sqrt(count * 2));
    const rows = Math.ceil((count * 2) / cols);
    const pitch = S + 6;
    // Na tela, cada figura e o par dela ficam longe um do outro.
    const order = [...keys.map((_, i) => i), ...keys.map((_, i) => (i + Math.ceil(keys.length / 2)) % keys.length)];
    const faces = keys.map(({ key, figure }): Poly[] => {
      const raw = figure ? figureCarved(key) : iconOutline(key);
      const box = boundsOf(raw)!;
      const fit = figure ? figureFit(key, room, room) : room / Math.max(box.maxX - box.minX, box.maxY - box.minY);
      return intersect(transform(raw, fit, 0, (-(box.minX + box.maxX) / 2) * fit, (-(box.minY + box.maxY) / 2) * fit + (params.body === "heart" ? S * 0.06 : 0)), offset(region, -1));
    });
    const made = faces.map((face) => twoFaced("Peça", "a", region, back, print, [{ part: "Figura", color: "c", region: face }], T, design));
    const objects = order.map((which, i): BuiltObject => {
      const [x, z] = [((i % cols) - (cols - 1) / 2) * pitch, (Math.floor(i / cols) - (rows - 1) / 2) * pitch];
      const hidden = on(params, "closed") && (i * 7) % 5 < 2;
      return { name: `Peça ${i + 1}`, slabs: made[which], ...(hidden ? faceDownAt(z, T) : { lay: { y: 0, z } }), shiftX: x };
    });
    return {
      objects,
      warnings: drawn.length ? cutWarning(drawn, back) : [EMPTY],
      ground: 0,
      size: { width: S, height: S, depth: T },
      flat: [{ part: "Peça", color: "a", region, z0: 0, z1: 1 } as Slab, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.2 } as Slab, ...paint("Verso", back, 1, 2, design)].map((slab) => ({ ...slab, region: transform(slab.region, 1 / k, 0, 0, 0) })),
      thumb: [{ part: "Peça", color: "a", region: unite(moved(region, -S * 0.54, 0), moved(region, S * 0.54, 0)), z0: 0, z1: 1 } as Slab, { part: "Figura", color: "c", region: moved(faces[0], S * 0.54, 0), z0: 1, z1: 2 } as Slab, ...paint("Verso", back, 1, 2, design).map((slab) => ({ ...slab, region: moved(slab.region, -S * 0.54, 0) }))],
    };
  },
};

// ---- Dominó ----

const PIPS: Record<number, Point[]> = { 0: [], 1: [[0, 0]], 2: [[-1, 1], [1, -1]], 3: [[-1, 1], [0, 0], [1, -1]], 4: [[-1, 1], [1, 1], [-1, -1], [1, -1]], 5: [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]], 6: [[-1, 1], [1, 1], [-1, 0], [1, 0], [-1, -1], [1, -1]] };
const MARKS = ["star", "heart", "flower", "paw", "rocket", "ball", "crown", "butterfly", "moon", "car", "cat", "dino", "strawberry", "balloon"] as const;
const MARK_NAMES: Record<string, string> = { star: "Estrela", heart: "Coração", flower: "Flor", paw: "Patinha", rocket: "Foguete", ball: "Bola", crown: "Coroa", butterfly: "Borboleta", moon: "Lua", car: "Carro", cat: "Gatinho", dino: "Dinossauro", strawberry: "Morango", balloon: "Balão" };
const dominoText = (text: string, icon: string) => pair(text, icon, 0, 34, 9, 9);

export const dominoSet: StudioModel = {
  ...BASE,
  label: "Dominó com nome",
  summary: "De pontos, de figuras ou de número com quantidade. O nome vai no verso de cada pedra.",
  elevation: 0.86,
  azimuth: -0.2,
  canvas: 56,
  maxNames: 3,
  presets: { size: 38, keep: () => false, own: named(dominoText) },
  defaults: {
    kind: "dots", most: "6", figures: MARKS.slice(0, 7).join(","), long: 42, depth: 3.4, ...PATTERN_DEFAULTS,
    colorA: "#FFFFFF", colorB: "#E5483D", colorC: "#2B2350", colorP: "#E6E3DA",
  },
  groups: [
    {
      label: "Dominó",
      open: true,
      fields: [
        choice("kind", "Tipo", { dots: "Pontos", mixed: "Número e quantidade", figures: "Figuras" }, { hint: "Número e quantidade: a criança encosta o 3 em três bolinhas." }),
        choice("most", "Pedras", { "3": "10 pedras", "4": "15 pedras", "6": "28 pedras" }, { hint: "Menos pedras para os menores." }),
        { kind: "picks", key: "figures", label: "Figuras", hint: "Valem as primeiras: 4, 5 ou 7, conforme o número de pedras.", options: MARKS.map((key) => ({ key, label: MARK_NAMES[key], art: () => iconOutline(key) })), most: 7, when: (params) => params.kind === "figures" },
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorP"], { Clássico: ["#FFFFFF", "#E5483D", "#2B2350", "#E6E3DA"], Noite: ["#232A55", "#FF8A3D", "#FFFFFF", "#3F4A86"], Chiclete: ["#FFE8F0", "#F0558C", "#7A1F4A", "#FFD1E0"], Menta: ["#E4F6F1", "#2FB59B", "#17544A", "#C2E8DE"], Madeira: ["#D9B78F", "#6B3A17", "#3B2413", "#C79A6B"] }), color("colorA", "Pedras"), color("colorB", "Nome", "O verso."), color("colorC", "Pontos e figuras")] },
    { label: "Medidas", fields: [field("long", "Comprimento da pedra", [34, 64, 1]), field("depth", "Espessura", [2.6, 7, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 42 }, objects: dominoText(text, ""), border: noBorder }),
  rename: renameBeside(24, 9),
  printNotes: ["O verso encosta na mesa e os pontos ficam em cima, rentes à face. A cor troca só nas primeiras e nas últimas camadas.", "Com menos pedras, cada jogador recebe menos: bom para dois ou três.", SMALL, NO_SUPPORT],
  build(design0, params): Built {
    const [L, T, most] = [num(params, "long"), num(params, "depth"), Number(params.most)];
    const h = L / 2;
    const k = L / 42;
    const region = rr(L, h, 2.8 * k);
    const design = { ...design0, objects: design0.objects.map((object) => ({ ...object, x: object.x * k, y: object.y * k, size: object.size * k })) };
    const drawn = designRegion(design);
    const back = intersect(drawn, offset(region, -1.2));
    const print = patternRegion(subtract(offset(region, -1.4), offset(back, 0.8)), params, back);
    const chosen = listed(params, "figures");
    const marks = [...chosen, ...MARKS.filter((key) => !chosen.includes(key))];
    const half = (n: number, side: -1 | 1): Poly[] => {
      const x = (side * L) / 4;
      if (params.kind === "figures") return (() => { const raw = iconOutline(marks[n]); const box = boundsOf(raw)!; const fit = (h * 0.66) / Math.max(box.maxX - box.minX, box.maxY - box.minY); return transform(raw, fit, 0, x - ((box.minX + box.maxX) / 2) * fit, -((box.minY + box.maxY) / 2) * fit); })();
      if (params.kind === "mixed" && side < 0) return write(String(n), h * 0.7, h * 0.56, x, 0);
      return PIPS[n].flatMap(([px, py]) => circle(h * 0.19, x + px * h * 0.26, py * h * 0.28));
    };
    const stones = Array.from({ length: most + 1 }, (_, a) => Array.from({ length: most + 1 - a }, (_, b) => [a, a + b] as const)).flat();
    const cols = most > 4 ? 4 : most > 3 ? 3 : 2;
    const rows = Math.ceil(stones.length / cols);
    const objects = stones.map(([a, b], i): BuiltObject => {
      const front: Mark[] = [{ part: "Pontos", color: "c", region: [...half(a, -1), ...half(b, 1), ...rr(0.9, h * 0.72, 0.4)] }];
      const slabs = twoFaced("Pedra", "a", region, back, print, front, T, design);
      const place = { shiftX: ((i % cols) - (cols - 1) / 2) * (L + 5) };
      const z = (Math.floor(i / cols) - (rows - 1) / 2) * (h + 5);
      return { name: `Pedra ${a}-${b}`, slabs, ...place, ...(i === stones.length - 1 || i === 0 ? faceDownAt(z, T) : { lay: { y: 0, z } }) };
    });
    return {
      objects,
      warnings: drawn.length ? cutWarning(drawn, back) : [EMPTY],
      ground: 0,
      size: { width: L, height: h, depth: T },
      flat: [{ part: "Pedra", color: "a", region, z0: 0, z1: 1 } as Slab, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.2 } as Slab, ...paint("Verso", back, 1, 2, design)].map((slab) => ({ ...slab, region: transform(slab.region, 1 / k, 0, 0, 0) })),
      thumb: [{ part: "Pedra", color: "a", region: unite(moved(region, 0, h * 0.58), moved(region, 0, -h * 0.58)), z0: 0, z1: 1 } as Slab, { part: "Pontos", color: "c", region: moved([...half(Math.min(3, most), -1), ...half(most, 1), ...rr(0.9, h * 0.72, 0.4)], 0, -h * 0.58), z0: 1, z1: 2 } as Slab, ...paint("Verso", back, 1, 2, design).map((slab) => ({ ...slab, region: moved(slab.region, 0, h * 0.58) }))],
    };
  },
};
