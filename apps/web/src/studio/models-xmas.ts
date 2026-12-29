/**
 * Modelos de Natal: flocos de neve, enfeites com nome, porta-retrato de árvore, contagem
 * regressiva, calendário do advento, árvore de encaixe e etiqueta de presente.
 */
import { designRegion, formatOutline, iconOutline, objectOutline } from "./design";
import { area, boundsOf, intersect, offset, rect, shape, strokeLines, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import {
  circle,
  clean,
  colorFields,
  COLORS,
  EMPTY,
  field,
  fillHoles,
  fitText,
  iconAt,
  mirror,
  NO_SUPPORT,
  num,
  NUMBER_FONT,
  on,
  paint,
  PATTERN_DEFAULTS,
  patternGroup,
  patternHeightField,
  patternRegion,
  ringTab,
  samplePhoto,
  textAt,
  topTab,
  type BuiltObject,
  type Slab,
  type StudioModel,
} from "./model-kit";

const HANG_NOTE = "Pendure com fita ou barbante pelo furo.";

/** Um texto escrito pelo próprio modelo, na fonte dos números, já no lugar. */
const label = (text: string, size: number, x = 0, y = 0): Poly[] => objectOutline(textAt(NUMBER_FONT, text, x, y, size));

/** Ramo de floco em pé, de (0, 0) para cima, com pares de galhos a 45 graus. */
function branch(length: number, width: number, twigs: [number, number][]): Poly[] {
  const lines: Point[][] = [[[0, 0], [0, length]]];
  for (const [at, size] of twigs) {
    const y = length * at;
    const reach = length * size;
    lines.push([[-reach, y + reach], [0, y], [reach, y + reach]]);
  }
  return strokeLines(lines, width);
}

/** Repete uma região em volta do centro. */
const repeat = (count: number, polys: Poly[], start = 0): Poly[] =>
  Array.from({ length: count }, (_, i) => transform(polys, 1, start + (i * 360) / count, 0, 0)).flat();

/** Ramos que saem do aro para dentro, alternando compridos e curtos. */
function innerFlake(radius: number, reach: number, width: number): Poly[] {
  const long = transform(branch(reach, width, [[0.12, 0.3], [0.46, 0.26]]), 1, 180, 0, radius);
  const short = transform(branch(reach * 0.62, width, [[0.3, 0.32]]), 1, 180, 0, radius);
  return [...repeat(8, long, 22.5), ...repeat(8, short)];
}

// ---- Floco de neve com nome ----

export const snowflake: StudioModel = {
  label: "Enfeite floco de neve",
  summary: "Aro com ramos de floco e o nome no centro, vazado ou com fundo colorido.",
  formats: ["circle", "scallop", "hexagon"],
  usesBorder: true,
  defaults: { depth: 3, reliefHeight: 1, ringWidth: 3.2, lineWidth: 1.8, backing: true, backingDepth: 0.8, holeDiameter: 4, colorA: "#FFFFFF", colorB: "#B3202C", colorC: "#B3202C" },
  groups: [
    {
      label: "Enfeite",
      open: true,
      fields: [
        field("depth", "Espessura do floco", [1.6, 6, 0.2]),
        field("reliefHeight", "Altura do nome", [0.4, 3, 0.2]),
        field("ringWidth", "Largura do aro", [2, 8, 0.2]),
        field("lineWidth", "Largura dos ramos", [1.2, 4, 0.2]),
        field("holeDiameter", "Diâmetro do furo", [2.5, 8, 0.5]),
      ],
    },
    { label: "Fundo", open: true, fields: [{ kind: "toggle", key: "backing", label: "Com fundo colorido", hint: "Desligado, o floco fica vazado." }, field("backingDepth", "Espessura do fundo", [0.4, 3, 0.2], undefined, { when: (params) => on(params, "backing") })] },
    {
      label: "Cores",
      open: true,
      fields: [
        ...colorFields(["Cor do floco", "Aro, ramos e contorno do nome."], ["Cor do nome", "As letras."]),
        { kind: "color", key: "colorC", label: "Cor do fundo", hint: "O disco de trás.", when: (params) => on(params, "backing") },
      ],
    },
  ],
  defaultDesign: (font, text) => ({ format: { kind: "circle", size: 92 }, objects: [textAt(font, text, 0, 0, fitText(text, 104, 32))], border: { enabled: true, width: 1.8 } }),
  opening: { colorA: "#FFFFFF", colorB: "#B3202C", colorC: "#B3202C" },
  printNotes: ["Para a família toda, use “Vários nomes de uma vez”.", HANG_NOTE, NO_SUPPORT],
  build(design, params) {
    const outline = formatOutline(design);
    const radius = design.format.size / 2;
    const inner = offset(outline, -num(params, "ringWidth"));
    const drawn = intersect(designRegion(design), outline);
    const contour = intersect(fillHoles(offset(drawn, design.border.enabled ? design.border.width : 1)), outline);
    const ring = subtract(outline, inner);
    const { tab, hole } = topTab(outline, num(params, "holeDiameter"));
    // Os ramos param antes do nome: encostados nele, atrapalham a leitura.
    const width = num(params, "lineWidth");
    const branches = subtract(intersect(innerFlake(radius - 1, radius * 0.5, width), outline), offset(contour, 1.6));
    const attached = union([...ring, ...branches]).filter((poly) => area(intersect([poly], ring)) > 1);
    let body = union([...attached, ...tab, ...contour]);
    const warnings: string[] = [];
    if (body.length > 1 && drawn.length) {
      // Nome curto não alcança o aro: dois ramos o seguram pelos lados.
      const bounds = boundsOf(contour)!;
      const y = (bounds.minY + bounds.maxY) / 2;
      const arms = intersect([rect(-radius, y - width / 2, radius, y + width / 2)], outline);
      body = union([...body, ...arms]);
      if (body.length > 1 && !on(params, "backing")) warnings.push("Um pedaço do nome não encosta em nada e sairia solto. Aumente a borda ou ligue o fundo.");
    }
    body = subtract(body, hole);
    const floor = on(params, "backing") ? num(params, "backingDepth") : 0;
    const top = floor + num(params, "depth");
    const slabs: Slab[] = [
      { part: "Fundo", color: "c", region: subtract(unite(outline, tab), hole), z0: 0, z1: floor },
      { part: "Floco", color: "a", region: body, z0: floor, z1: top },
      ...paint("Nome", subtract(drawn, offset(hole, 0.8)), top, top + num(params, "reliefHeight"), design),
    ];
    return { objects: [{ name: "Enfeite", slabs: clean(slabs) }], warnings, ground: boundsOf(outline)!.minY };
  },
};

// ---- Floco giratório ----

export const spinningSnowflake: StudioModel = {
  label: "Enfeite que gira",
  summary: "O anel com o nome gira preso dentro de uma guirlanda de floco. Sai montado da impressora.",
  formats: ["circle"],
  usesBorder: true,
  styled: true,
  defaults: { depth: 6, gap: 0.4, ringWidth: 4.5, reliefHeight: 1, holeDiameter: 4, ...COLORS, colorC: "#D4AF37" },
  groups: [
    {
      label: "Enfeite",
      open: true,
      fields: [
        field("depth", "Espessura", [5, 10, 0.4]),
        field("gap", "Folga entre os anéis", [0.25, 0.8, 0.05], "Colou? Aumente. Balança demais? Diminua."),
        field("ringWidth", "Largura do anel do nome", [3.5, 9, 0.5]),
        field("reliefHeight", "Altura do nome", [0.4, 3, 0.2]),
        field("holeDiameter", "Diâmetro do furo", [2.5, 8, 0.5]),
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        ...colorFields(["Cor do anel", "O anel que gira e o contorno do nome."], ["Cor do nome", "As letras."]),
        { kind: "color", key: "colorC", label: "Cor da guirlanda", hint: "O floco de fora." },
      ],
    },
  ],
  defaultDesign: (font, text) => ({ format: { kind: "circle", size: 66 }, objects: [textAt(font, text, 0, 0, fitText(text, 76, 27))], border: { enabled: true, width: 1.8 } }),
  printNotes: [
    "Imprima deitado e sem suporte: qualquer suporte no vão prende o anel.",
    "Gire com cuidado na primeira vez, para soltar o que colou na primeira camada. Ligue a compensação de pé de elefante no fatiador.",
    HANG_NOTE,
  ],
  build(design, params) {
    const radius = design.format.size / 2;
    const gap = num(params, "gap");
    const depth = num(params, "depth");
    const wall = 3.2;
    // A borda do anel estufa no meio da altura e a guirlanda acompanha: é o que impede de sair.
    const bulge = 1.2;
    const outerRadius = radius + bulge + gap + wall;
    const drawn = intersect(designRegion(design), circle(radius * 2 - 2));
    const contour = intersect(fillHoles(offset(drawn, design.border.enabled ? design.border.width : 1)), circle(radius * 2));
    const hollow = circle((radius - num(params, "ringWidth")) * 2);
    const ring = (r: number) => subtract(circle(r * 2), hollow);
    let name = contour;
    const loose = union([...ring(radius), ...name]).length > 1;
    if (loose && drawn.length) {
      const bounds = boundsOf(contour)!;
      const y = (bounds.minY + bounds.maxY) / 2;
      name = union([...name, ...intersect([rect(-radius, y - 1, radius, y + 1)], circle(radius * 2))]);
    }
    const arm = branch(radius * 0.36, 2.4, [[0.12, 0.34], [0.5, 0.3]]);
    const wreath = union([...circle(outerRadius * 2), ...repeat(12, transform(arm, 1, 0, 0, outerRadius - 1)), ...repeat(12, transform(shape("circle"), 5, 0, 0, outerRadius + 1), 15)]);
    const { tab, hole } = topTab(wreath, num(params, "holeDiameter"));
    const outside = subtract(unite(wreath, tab), hole);
    const profile = (z: number) => bulge * Math.max(0, Math.min(1, (z - 1) / bulge, (depth - 1 - z) / bulge));
    const step = 0.2;
    const count = Math.round(depth / step);
    const inner: Slab[] = [];
    const outer: Slab[] = [];
    for (let i = 0; i < count; ) {
      // Camadas seguidas com a mesma medida viram uma fatia só.
      const size = profile((i + 0.5) * step);
      let end = i + 1;
      while (end < count && Math.abs(profile((end + 0.5) * step) - size) < 0.001) end++;
      const range = { z0: i * step, z1: end * step };
      inner.push({ part: "Anel", color: "a", region: ring(radius + size), ...range });
      outer.push({ part: "Guirlanda", color: "c", region: subtract(outside, circle((radius + size + gap) * 2)), ...range });
      i = end;
    }
    const nameTop = depth / 2;
    const nameBody = subtract(name, ring(radius));
    const slabs: Slab[] = [
      ...outer,
      ...inner,
      { part: "Contorno", color: "a", region: nameBody, z0: 0, z1: nameTop },
      ...paint("Nome", subtract(drawn, ring(radius)), nameTop, nameTop + num(params, "reliefHeight"), design),
    ];
    return {
      objects: [{ name: "Enfeite", slabs: clean(slabs) }],
      warnings: union([...ring(radius), ...name]).length > 1 ? ["Um pedaço do nome não encosta no anel e sairia solto. Aumente a borda do desenho."] : [],
      ground: boundsOf(outside)!.minY,
    };
  },
};

// ---- Enfeite com nome ----

export const xmasOrnament: StudioModel = {
  label: "Enfeite de Natal com nome",
  summary: "Bola, pinheiro, sino, meia, biscoito ou estrela com o nome em relevo.",
  formats: ["bauble", "tree", "bell", "stocking", "gingerbread", "star", "house", "heart"],
  usesBorder: false,
  defaults: { plateDepth: 2.8, reliefHeight: 1, holeDiameter: 4, ...COLORS },
  groups: [
    { label: "Enfeite", open: true, fields: [field("plateDepth", "Espessura", [1.6, 6, 0.2]), field("reliefHeight", "Altura do relevo", [0.4, 3, 0.2]), field("holeDiameter", "Diâmetro do furo", [2.5, 8, 0.5])] },
    { label: "Cores", open: true, fields: colorFields(["Cor do enfeite", "O corpo."], ["Cor do relevo", "O nome e o filete."]) },
  ],
  defaultDesign: (font, text) => ({ format: { kind: "bauble", size: 78 }, objects: [textAt(font, text, 0, -4, fitText(text, 86, 30))], border: { enabled: false, width: 1.6 } }),
  printNotes: ["Troque o formato no editor para fazer um jogo de enfeites combinando.", HANG_NOTE, NO_SUPPORT],
  build(design, params) {
    const outline = formatOutline(design);
    const { tab, hole } = topTab(outline, num(params, "holeDiameter"));
    const plate = subtract(unite(outline, tab), hole);
    const depth = num(params, "plateDepth");
    const relief = subtract(intersect(designRegion(design), outline), offset(hole, 1));
    const slabs: Slab[] = [{ part: "Enfeite", color: "a", region: plate, z0: 0, z1: depth }, ...paint("Relevo", relief, depth, depth + num(params, "reliefHeight"), design)];
    return { objects: [{ name: "Enfeite", slabs: clean(slabs) }], warnings: relief.length ? [] : ["O enfeite está sem nome. Abra o editor e coloque um texto."], ground: boundsOf(plate)!.minY };
  },
};

// ---- Porta-retrato de árvore ----

export const photoOrnament: StudioModel = {
  label: "Enfeite porta-retrato",
  summary: "Guirlanda de azevinho com laço em volta de uma foto redonda. A tampa de trás encaixa.",
  formats: null,
  usesBorder: true,
  defaults: { photo: 54, clearance: 0.2, holeDiameter: 4, colorA: "#1F5C3F", colorB: "#B3202C", colorC: "#5E9A72", colorP: "#FFFFFF" },
  groups: [
    {
      label: "Foto",
      open: true,
      fields: [field("photo", "Diâmetro da foto", [30, 100, 1], "Corte a foto redonda neste tamanho."), field("clearance", "Folga da tampa", [0.05, 0.6, 0.05], "De cada lado."), field("holeDiameter", "Diâmetro do furo", [2.5, 8, 0.5])],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        ...colorFields(["Cor da guirlanda", "O aro e metade das folhas."], ["Cor do laço e das frutinhas", "E do nome."]),
        { kind: "color", key: "colorC", label: "Cor das folhas claras", hint: "A outra metade." },
        { kind: "color", key: "colorP", label: "Cor da faixa do nome", hint: "Atrás das letras." },
      ],
    },
  ],
  defaultDesign: (font, text) => ({ format: { kind: "circle", size: 90 }, objects: [textAt(font, text, 0, -37, fitText(text, 52, 15)), iconAt("bow", 0, 35, 30)], border: { enabled: true, width: 1.8 } }),
  opening: { colorA: "#1F5C3F", colorB: "#B3202C", colorC: "#6DB083", colorP: "#FFFFFF" },
  printNotes: ["Coloque a foto por trás e empurre a tampa até o fundo.", "Acrílico fino na frente da foto protege da umidade; some a espessura dele se for usar.", HANG_NOTE, NO_SUPPORT],
  build(design, params) {
    const photo = num(params, "photo");
    const hole = photo / 2 + 0.3;
    const ringOut = hole + 9;
    const middle = (hole + ringOut) / 2 + 0.4;
    const texts = { ...design, objects: design.objects.filter((object) => object.kind === "text") };
    const drawn = designRegion(design);
    const name = designRegion(texts);
    const band = name.length ? fillHoles(offset(name, design.border.enabled ? design.border.width : 1.2)) : [];
    const icons = designRegion({ ...design, objects: design.objects.filter((object) => object.kind !== "text") });
    const window = circle((hole - 1.6) * 2);
    const count = Math.max(14, Math.round((middle * Math.PI * 2) / 11));
    const leaf = iconOutline("leaf");
    const leaves = (odd: number) =>
      Array.from({ length: count }, (_, i) => i)
        .filter((i) => i % 2 === odd)
        .flatMap((i) => {
          const angle = (i / count) * Math.PI * 2;
          const sway = odd ? 34 : -34;
          return transform(leaf, 8, (angle * 180) / Math.PI + 90 + sway + 90, Math.cos(angle) * (middle + (odd ? 1.6 : -1)), Math.sin(angle) * (middle + (odd ? 1.6 : -1)));
        });
    const dark = subtract(union(leaves(0)), window);
    const light = subtract(union(leaves(1)), window);
    const berries = Array.from({ length: Math.round(count / 3) }, (_, i) => {
      const angle = ((i * 3 + 0.5) / count) * Math.PI * 2;
      return [...circle(3.4, Math.cos(angle) * middle, Math.sin(angle) * middle), ...circle(3.4, Math.cos(angle + 0.09) * (middle + 2.4), Math.sin(angle + 0.09) * (middle + 2.4))];
    }).flat();
    const bows = subtract(icons, window);
    const cover = [...offset(bows, 0.5), ...offset(band, 0.5)];
    const back = union([...circle(ringOut * 2), ...offset(dark, 0.8), ...offset(light, 0.8), ...offset(bows, 1), ...band]);
    const { tab, hole: eye } = topTab(back, num(params, "holeDiameter"));
    const plate = subtract(unite(back, tab), eye);
    const [seat, lip] = [3.2, 4.4];
    const slabs: Slab[] = [{ part: "Guirlanda", color: "a", region: subtract(plate, circle(hole * 2)), z0: 0, z1: seat }];
    // A aba que segura a foto avança aos poucos: em degraus baixos não precisa de suporte.
    for (let i = 0; i < 6; i++) slabs.push({ part: "Guirlanda", color: "a", region: subtract(plate, circle((hole - ((i + 1) * 1.6) / 6) * 2)), z0: seat + i * 0.2, z1: seat + (i + 1) * 0.2 });
    slabs.push(
      { part: "Folhas claras", color: "c", region: subtract(light, cover), z0: lip, z1: lip + 0.6 },
      { part: "Guirlanda", color: "a", region: subtract(dark, [...offset(light, 0.4), ...cover]), z0: lip, z1: lip + 1.2 },
      { part: "Frutinhas", color: "b", region: subtract(berries, cover), z0: lip, z1: lip + 1.8 },
      { part: "Faixa", color: "p", region: subtract(band, window), z0: lip, z1: lip + 1 },
      ...paint("Laço", subtract(bows, offset(band, 0.4)), lip, lip + 1.4, design),
      ...paint("Nome", subtract(name, window), lip + 1, lip + 1.8, texts),
    );
    const lid = circle((hole - num(params, "clearance")) * 2);
    return {
      objects: [
        { name: "Guirlanda", slabs: clean(slabs) },
        { name: "Tampa", slabs: clean([{ part: "Tampa", color: "a", region: lid, z0: 0, z1: 2 }]), shiftZ: 0.4 },
      ],
      ghosts: [samplePhoto(window, seat - 0.3)],
      warnings: drawn.length && area(intersect(drawn, window)) > area(drawn) * 0.35 ? ["O desenho cobre boa parte da foto e será cortado na janela."] : [],
      ground: boundsOf(plate)!.minY,
    };
  },
};

// ---- Contagem regressiva ----

export const countdown: StudioModel = {
  label: "Contagem regressiva de Natal",
  summary: "Disco que gira e mostra quantos dias faltam, de 24 a 1, até a estrela chegar no alto.",
  formats: ["circle"],
  usesBorder: false,
  styled: true,
  defaults: { frontDepth: 2.8, reliefHeight: 1, wheelDepth: 1.6, clearance: 0.15, ...COLORS, colorC: "#F4F4F2", ...PATTERN_DEFAULTS },
  groups: [
    {
      label: "Discos",
      open: true,
      fields: [field("frontDepth", "Espessura da frente", [2.4, 5, 0.2]), field("reliefHeight", "Altura do relevo", [0.4, 2, 0.2]), field("wheelDepth", "Espessura do disco dos números", [1.2, 3, 0.2]), field("clearance", "Folga do pino", [0.05, 0.5, 0.05])],
    },
    patternGroup([patternHeightField]),
    {
      label: "Cores",
      open: true,
      fields: [
        ...colorFields(["Cor da frente", "A frente e os números."], ["Cor do relevo", "O texto e a estrela."]),
        { kind: "color", key: "colorC", label: "Cor do disco dos números", hint: "Clara, para o número aparecer." },
      ],
    },
  ],
  defaultDesign: (font, text) => ({
    format: { kind: "circle", size: 110 },
    objects: [textAt(font, "Faltam", 0, 11, 13), textAt(font, "dias para o", 0, -7, 10), textAt(font, text, 0, -26, fitText(text, 74, 21))],
    border: { enabled: false, width: 1.6 },
  }),
  opening: { colorC: "#FFF6E0" },
  printNotes: [
    "Encaixe: o pino da peça de trás atravessa o disco e cola no furo da frente. Não passe cola no disco.",
    "Todo dia, gire o disco um número. No Natal a estrela chega ao alto.",
    NO_SUPPORT,
  ],
  build(design, params) {
    const radius = design.format.size / 2;
    const frontDepth = num(params, "frontDepth");
    const wheelDepth = num(params, "wheelDepth");
    const numberDepth = 0.6;
    const at = radius - 11;
    const size = Math.min(9, radius * 0.15);
    const slot = 360 / 25;
    const outline = formatOutline(design);
    const window = offset([rect(-size * 0.54, at - size * 0.56, size * 0.54, at + size * 0.56)], 1.4);
    const { tab, hole } = ringTab(outline, 4, false, 2.6);
    const plate = subtract(unite(outline, tab), [...hole, ...window]);
    const post = 12;
    const socketDepth = Math.min(1.8, frontDepth - 0.8);
    const frame = subtract(offset(window, 1.8), window);
    const drawn = subtract(intersect(designRegion(design), offset(outline, -1)), offset(window, 2.4));
    const rim = subtract(offset(outline, -1.4), offset(outline, -2.6));
    const print = patternRegion(offset(subtract(plate, tab), -3.2), params, [...drawn, ...offset(window, 2)]);
    const front: Slab[] = [
      { part: "Frente", color: "a", region: subtract(plate, circle(post + num(params, "clearance") * 2)), z0: 0, z1: socketDepth },
      { part: "Frente", color: "a", region: plate, z0: socketDepth, z1: frontDepth },
      { part: "Estampa", color: "p", region: print, z0: frontDepth, z1: frontDepth + num(params, "patternHeight") },
      { part: "Filete", color: "b", region: union([...subtract(rim, offset(window, 1.8)), ...frame]), z0: frontDepth, z1: frontDepth + 0.8 },
      ...paint("Relevo", drawn, frontDepth, frontDepth + num(params, "reliefHeight"), design),
    ];
    // Estrela na casa do Natal; ela passa da borda e é por onde se gira o disco.
    const star = transform(shape("star"), 17, 0, 0, radius + 2.4);
    const digits: Poly[] = [];
    for (let day = 24; day >= 1; day--) digits.push(...transform(label(String(day), size * 0.84, 0, at), 1, (24 - day) * slot, 0, 0));
    const starTurn = 24 * slot;
    const starAt = transform(star, 1, starTurn, 0, 0);
    const inner = transform(shape("star"), 11, 0, 0, at);
    const ticks = repeat(25, [rect(-0.4, at - size, 0.4, at + size)], slot / 2);
    const wheel = subtract(unite(circle(radius * 2), offset(starAt, 1.4)), circle(post + 0.8));
    const wheelSlabs: Slab[] = [
      { part: "Disco", color: "c", region: wheel, z0: 0, z1: wheelDepth },
      { part: "Números", color: "a", region: union([...digits, ...ticks]), z0: wheelDepth, z1: wheelDepth + numberDepth },
      { part: "Estrela", color: "b", region: union([...subtract(starAt, circle(radius * 2)), ...transform(inner, 1, starTurn, 0, 0)]), z0: wheelDepth, z1: wheelDepth + numberDepth },
    ];
    const play = 0.4;
    const wheelAt = -(wheelDepth + numberDepth + play / 2);
    const backDepth = 1.6;
    const reach = wheelDepth + numberDepth + play + socketDepth - 0.2;
    const backSlabs: Slab[] = [
      { part: "Trás", color: "a", region: circle(radius * 0.9), z0: 0, z1: backDepth },
      { part: "Trás", color: "a", region: circle(post), z0: backDepth, z1: backDepth + reach },
    ];
    return {
      objects: [
        { name: "Frente", slabs: clean(front) },
        { name: "Disco dos números", slabs: clean(wheelSlabs), shiftZ: wheelAt },
        { name: "Trás", slabs: clean(backSlabs), shiftZ: wheelAt - play / 2 - backDepth },
      ],
      warnings: [],
      flat: [
        { part: "Disco", color: "c", region: unite(circle(radius * 2), offset(starAt, 1.4)), z0: -3, z1: -2 },
        { part: "Estrela", color: "b", region: subtract(starAt, circle(radius * 2)), z0: -2, z1: -1.5 },
        { part: "Números", color: "a", region: intersect(digits, window), z0: -2, z1: -1.4 },
        ...clean(front),
      ],
      ground: -radius,
    };
  },
};

// ---- Calendário do advento ----

export const adventCalendar: StudioModel = {
  label: "Calendário do advento",
  summary: "Casinha com 24 gavetas numeradas e um texto no telhado.",
  formats: null,
  usesBorder: false,
  styled: true,
  defaults: { columns: 6, cell: 24, depth: 28, wall: 1.6, clearance: 0.4, reliefHeight: 1, ...COLORS, colorC: "#F4F4F2" },
  groups: [
    {
      label: "Casinha",
      open: true,
      fields: [
        field("columns", "Gavetas por fileira", [4, 8, 1], "São sempre 24 no total.", { unit: "" }),
        field("cell", "Lado da gaveta", [18, 36, 1], "Por fora. O doce tem que caber uns 4 mm menor."),
        field("depth", "Fundura", [20, 60, 1]),
        field("wall", "Espessura das paredes", [1.2, 3, 0.2]),
        field("clearance", "Folga das gavetas", [0.2, 1, 0.05], "Emperrando, aumente."),
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        ...colorFields(["Cor das gavetas", "E do desenho do telhado."], ["Cor dos números", "Embutidos nas gavetas."]),
        { kind: "color", key: "colorC", label: "Cor da casinha", hint: "Paredes e telhado." },
      ],
    },
  ],
  defaultDesign: (font, text) => ({
    format: { kind: "square", size: 160 },
    objects: [textAt(font, text, 0, 37, fitText(text, 108, 20)), iconAt("snowflake", 0, 60, 15), iconAt("holly", -52, 32, 12), iconAt("holly", 52, 32, 12)],
    border: { enabled: false, width: 1.6 },
  }),
  rename: (design) => design,
  opening: { colorA: "#B3202C", colorB: "#FFFFFF", colorC: "#FFF6E8" },
  printNotes: ["São 25 peças em várias mesas. A casinha imprime deitada, com a frente para cima, e as gavetas com o número contra a mesa.", "Teste a folga com a casinha e uma gaveta antes de imprimir as 24.", NO_SUPPORT],
  build(design, params) {
    const columns = Math.round(num(params, "columns"));
    const rows = Math.ceil(24 / columns);
    const cell = num(params, "cell");
    const wall = num(params, "wall");
    const depth = num(params, "depth");
    const pitch = cell + wall;
    const width = columns * pitch + wall;
    const height = rows * pitch + wall;
    const roof = width * 0.36;
    const eave = 3;
    const base = -height / 2 - roof / 2 + 0.5;
    const top = base + height;
    const house = union([
      rect(-width / 2, base, width / 2, top),
      { outer: [[-width / 2 - eave, top - 1.5], [width / 2 + eave, top - 1.5], [width / 2 + eave, top + 2], [0, top + roof], [-width / 2 - eave, top + 2]], holes: [] },
    ]);
    const spots = Array.from({ length: 24 }, (_, i) => ({
      day: i + 1,
      x: -width / 2 + wall + (i % columns) * pitch + cell / 2,
      y: top - wall - Math.floor(i / columns) * pitch - cell / 2,
    }));
    const cells = spots.map(({ x, y }) => rect(x - cell / 2, y - cell / 2, x + cell / 2, y + cell / 2));
    const gable = intersect(offset(house, -1.6), [rect(-width, top, width, top + roof)]);
    const drawn = intersect(designRegion(design), gable);
    const trim = subtract(intersect(offset(house, -1.4), [rect(-width, top + 0.6, width, top + roof)]), offset(intersect(house, [rect(-width, top - 0.6, width, top + roof)]), -2.6));
    const back = 1.4;
    const shelf: Slab[] = [
      { part: "Casinha", color: "c", region: house, z0: 0, z1: back },
      { part: "Casinha", color: "c", region: subtract(house, cells), z0: back, z1: depth },
      { part: "Filete", color: "a", region: trim, z0: depth, z1: depth + 0.8 },
      ...paint("Desenho", drawn, depth, depth + num(params, "reliefHeight"), design).map((slab): Slab => (slab.color === "b" ? { ...slab, color: "a" } : slab)),
    ];
    const side = cell - num(params, "clearance") * 2;
    const long = depth - back - 0.6;
    const digits = spots.map(({ day, x, y }) => label(String(day), Math.min(11, cell * 0.42), x, y - cell * 0.06));
    const fronts = spots.map(({ x, y }) => subtract(offset(offset([rect(x - side / 2, y - side / 2, x + side / 2, y + side / 2)], -1), 1), circle(7, x, y + side / 2 + 0.6)));
    const drawers: BuiltObject[] = spots.map(({ day, x, y }, i) => {
      const box = [rect(x - side / 2, y - side / 2, x + side / 2, y + side / 2)];
      const room = [rect(x - side / 2 + 1.2, y - side / 2 + 1.2, x + side / 2 - 1.2, y + side / 2 + 5)];
      const low = [rect(x - side / 2 - 1, y - side / 2 - 1, x + side / 2 + 1, y + side / 2 - 2)];
      return {
        name: `Gaveta ${day}`,
        faceDown: true,
        shiftZ: depth,
        slabs: clean([
          { part: "Gaveta", color: "a", region: mirror(subtract(fronts[i], digits[i])), z0: 0, z1: 0.6 },
          { part: "Número", color: "b", region: mirror(digits[i]), z0: 0, z1: 0.6 },
          { part: "Gaveta", color: "a", region: mirror(fronts[i]), z0: 0.6, z1: 1.6 },
          // Fundo e laterais em U; a parede de trás fecha por cima, em ponte.
          { part: "Gaveta", color: "a", region: mirror(intersect(subtract(box, room), low)), z0: 1.6, z1: long - 1.2 },
          { part: "Gaveta", color: "a", region: mirror(intersect(box, low)), z0: long - 1.2, z1: long },
        ]),
      };
    });
    return {
      objects: [{ name: "Casinha", slabs: clean(shelf) }, ...drawers],
      warnings: [],
      flat: [
        ...clean(shelf),
        { part: "Gaveta", color: "a", region: fronts.flat(), z0: depth, z1: depth + 0.4 },
        { part: "Número", color: "b", region: digits.flat(), z0: depth, z1: depth + 0.5 },
      ],
      ground: base,
    };
  },
};

// ---- Árvore de encaixe ----

export const xmasTree: StudioModel = {
  label: "Árvore de Natal de encaixe",
  summary: "Duas silhuetas que se cruzam e param em pé numa base redonda com o nome em volta.",
  formats: ["circle", "scallop", "hexagon"],
  usesBorder: false,
  styled: true,
  elevation: 0.42,
  defaults: { height: 120, depth: 4, clearance: 0.2, baseDepth: 6, reliefHeight: 0.8, ...COLORS, colorC: "#B3202C", colorP: "#D4AF37" },
  groups: [
    {
      label: "Árvore",
      open: true,
      fields: [field("height", "Altura", [60, 170, 1]), field("depth", "Espessura", [3, 8, 0.2]), field("clearance", "Folga dos encaixes", [0.05, 0.6, 0.05], "De cada lado.")],
    },
    { label: "Base", fields: [field("baseDepth", "Altura da base", [4, 14, 0.5]), field("reliefHeight", "Altura do relevo", [0.4, 2, 0.2])] },
    {
      label: "Cores",
      open: true,
      fields: [
        ...colorFields(["Cor da árvore", "As duas folhas e a base."], ["Cor das bolinhas e do nome", "O relevo."]),
        { kind: "color", key: "colorC", label: "Cor das outras bolinhas", hint: "Alternam com as claras." },
        { kind: "color", key: "colorP", label: "Cor da estrela e do festão", hint: "Dourado combina." },
      ],
    },
  ],
  defaultDesign: (font, text) => ({ format: { kind: "circle", size: 92 }, objects: [textAt(font, text, 0, -34, fitText(text, 84, 9), { arc: -34 })], border: { enabled: false, width: 1.6 } }),
  opening: { colorB: "#FFF6E0", colorC: "#C4212F", colorP: "#E2B93B" },
  printNotes: ["Encaixe uma folha na outra, por cima, e as duas no rasgo em cruz da base.", "No editor aparece a base vista de cima: é nela que vai o nome.", NO_SUPPORT],
  build(design, params) {
    const height = num(params, "height");
    const depth = num(params, "depth");
    const clearance = num(params, "clearance");
    const baseDepth = num(params, "baseDepth");
    const outline = formatOutline(design);
    const half = height * 0.33;
    const trunk = Math.max(7, height * 0.09);
    const sink = Math.min(baseDepth - 1.2, 4);
    // Três andares de galhos com a barra ondulada, do pé (y = 0) ao topo.
    const tier = (low: number, high: number, reach: number): Poly => {
      const scallops = 5;
      const edge: Point[] = Array.from({ length: scallops * 8 + 1 }, (_, i) => {
        const t = i / (scallops * 8);
        return [reach - t * reach * 2, low - Math.abs(Math.sin(t * Math.PI * scallops)) * height * 0.022];
      });
      return { outer: [[0, high], ...edge.reverse()], holes: [] };
    };
    const tree = offset(offset(union([tier(height * 0.12, height * 0.6, half), tier(height * 0.36, height * 0.8, half * 0.78), tier(height * 0.6, height, half * 0.54)]), -0.8), 0.8);
    const foot = [rect(-trunk, -sink, trunk, height * 0.2)];
    const leafShape = unite(tree, foot);
    const slotWidth = depth / 2 + clearance;
    const middle = height * 0.46;
    const star = transform(shape("star"), height * 0.17, 0, 0, height * 1.01);
    const lines = [0.26, 0.5, 0.72].map((at, i) => {
      const reach = half * [0.9, 0.7, 0.44][i];
      return Array.from({ length: 21 }, (_, k): Point => {
        const t = k / 20;
        return [-reach + t * reach * 2, height * (at - 0.035 + 0.1 * t * (i % 2 ? -1 : 1)) - Math.sin(t * Math.PI) * height * 0.045];
      });
    });
    const inside = offset(tree, -1.4);
    const garland = intersect(strokeLines(lines, Math.max(1.6, height * 0.018)), inside);
    const spots: [number, number][] = [[-0.5, 0.17], [0.05, 0.16], [0.56, 0.19], [-0.27, 0.31], [0.32, 0.36], [-0.46, 0.41], [0.12, 0.46], [-0.2, 0.55], [0.3, 0.6], [-0.22, 0.68], [0.1, 0.78], [-0.06, 0.88]];
    const balls = (odd: number) => spots.filter((_, i) => i % 2 === odd).flatMap(([x, y]) => circle(height * (0.036 + (odd ? 0.006 : 0)) * 1.2, x * half * 1.1, y * height));
    const side = (slit: Poly, withStar: boolean): Slab[] => {
      const cut = subtract(leafShape, [slit]);
      const free = subtract(inside, offset([slit], 0.5));
      const body = withStar ? unite(cut, star) : cut;
      const crown = withStar ? star : [];
      const [red, white] = [subtract(intersect(balls(0), free), offset(crown, 0.5)), subtract(intersect(balls(1), free), offset(crown, 0.5))];
      const wave = subtract(intersect(garland, free), [...offset(red, 0.6), ...offset(white, 0.6), ...offset(crown, 0.5)]);
      return clean([
        { part: "Árvore", color: "a", region: body, z0: 0, z1: depth },
        { part: "Festão", color: "p", region: unite(wave, crown), z0: depth, z1: depth + 0.8 },
        { part: "Bolinhas", color: "c", region: red, z0: depth, z1: depth + 1 },
        { part: "Bolinhas claras", color: "b", region: white, z0: depth, z1: depth + 1 },
      ]);
    };
    const front = side(rect(-slotWidth, -sink - 1, slotWidth, middle), true);
    const cross = side(rect(-slotWidth, middle, slotWidth, height * 1.3), false);
    const across = trunk + clearance;
    const slots = union([rect(-across, -slotWidth, across, slotWidth), rect(-slotWidth, -across, slotWidth, across)]);
    const drawn = subtract(intersect(designRegion(design), offset(outline, -0.8)), offset(slots, 1.2));
    const rim = subtract(offset(outline, -1.2), offset(outline, -2.4));
    const plate: Slab[] = [
      { part: "Base", color: "a", region: outline, z0: 0, z1: baseDepth - sink },
      { part: "Base", color: "a", region: subtract(outline, slots), z0: baseDepth - sink, z1: baseDepth },
      { part: "Filete", color: "p", region: subtract(rim, offset(drawn, 0.6)), z0: baseDepth, z1: baseDepth + 0.6 },
      ...paint("Nome", drawn, baseDepth, baseDepth + num(params, "reliefHeight"), design),
    ];
    return {
      objects: [
        { name: "Árvore, frente", slabs: front, shiftZ: -depth / 2 },
        // Girada em torno do meio dela: o deslocamento vira para o lado.
        { name: "Árvore, lado", slabs: cross, turn: 90, shiftX: -depth / 2 },
        { name: "Base", slabs: clean(plate), lay: { y: -baseDepth, z: 0 } },
      ],
      warnings: [],
      flat: clean(plate),
      thumb: front,
      ground: -baseDepth,
    };
  },
};

// ---- Etiqueta de presente ----

export const giftTag: StudioModel = {
  label: "Etiqueta de presente",
  summary: "Etiqueta fina com o nome de quem ganha, para amarrar no pacote.",
  formats: ["tag", "ticket", "house", "scallop", "bauble", "portrait", "heart", "tree"],
  usesBorder: false,
  defaults: { plateDepth: 1.2, reliefHeight: 0.6, holeDiameter: 5, ...COLORS },
  groups: [
    { label: "Etiqueta", open: true, fields: [field("plateDepth", "Espessura", [0.8, 3, 0.2]), field("reliefHeight", "Altura do relevo", [0.2, 2, 0.2]), field("holeDiameter", "Diâmetro do furo", [2.5, 10, 0.5])] },
    { label: "Cores", open: true, fields: colorFields(["Cor da etiqueta", "O fundo."], ["Cor do relevo", "O nome e o filete."]) },
  ],
  defaultDesign: (font, text) => ({
    format: { kind: "tag", size: 48 },
    objects: [textAt(font, "Para", 0, 11, 6), textAt(font, text, 0, -3, fitText(text, 52, 19)), iconAt("gift", 0, -24, 14)],
    border: { enabled: false, width: 1.6 },
  }),
  rename: (design, name) => {
    // O maior texto é o nome; o "Para" fica.
    const biggest = design.objects.reduce<(typeof design.objects)[number] | null>((best, object) => (object.kind === "text" && object.size > (best?.size ?? 0) ? object : best), null);
    return { ...design, objects: design.objects.map((object) => (object === biggest && object.kind === "text" ? { ...object, text: name, size: Math.min(object.size, fitText(name, design.format.size * 0.8, object.size)) } : object)) };
  },
  printNotes: ["Uma etiqueta por pessoa: escreva os nomes em “Vários nomes de uma vez”.", NO_SUPPORT],
  build(design, params) {
    const outline = formatOutline(design);
    const bounds = boundsOf(outline)!;
    const diameter = num(params, "holeDiameter");
    const edge = boundsOf(intersect(outline, [rect(-1, bounds.minY, 1, bounds.maxY)]))!;
    const hole = circle(diameter, 0, edge.maxY - diameter / 2 - 3.6);
    const depth = num(params, "plateDepth");
    const relief = num(params, "reliefHeight");
    const eyelet = subtract(offset(hole, 1.4), hole);
    const drawn = subtract(intersect(designRegion(design), offset(outline, -0.6)), offset(hole, 2));
    if (!drawn.length) return { objects: [], warnings: [EMPTY], ground: 0 };
    const slabs: Slab[] = [
      { part: "Etiqueta", color: "a", region: subtract(outline, hole), z0: 0, z1: depth },
      { part: "Ilhós", color: "b", region: eyelet, z0: depth, z1: depth + relief },
      ...paint("Relevo", drawn, depth, depth + relief, design),
    ];
    return { objects: [{ name: "Etiqueta", slabs: clean(slabs) }], warnings: [], ground: bounds.minY };
  },
};
