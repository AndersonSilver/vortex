/**
 * Oficina e utilidades: moldes de termoformagem, mini microfone, cortador em grade, suporte de
 * palito, mini azulejos, painel de palhinha, chaveiro de cenoura, contador de raspadinha e teste
 * de botton.
 */
import { designRegion, formatOutline, objectOutline, type Design } from "./design";
import { area, boundsOf, intersect, offset, rect, subtract, transform, union, unite, type Poly } from "./geometry";
import {
  circle,
  clean,
  colorFields,
  COLORS,
  field,
  fitText,
  iconAt,
  inlaidFace,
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
  plural,
  textAt,
  topTab,
  type BuiltObject,
  type Field,
  type Slab,
  type SlabColor,
  type StudioModel,
} from "./model-kit";
import { carrot } from "./art";
import { cane } from "./models-more";
import { splitWide } from "./models-gifts";
import { fluted } from "./models-screw";
import { FOOD_NOTE } from "./models-tools";

const threeColors = { ...COLORS, colorC: "#E3C9A0" };
const noBorder = { enabled: false, width: 1.6 };
const RING_NOTE = "A argola não vem no arquivo: é de metal, comprada à parte.";
const colorC = (label: string, hint: string): Field => ({ kind: "color", key: "colorC", label, hint });
const numberAt = (text: string, x: number, y: number, size: number): Poly[] => objectOutline(textAt(NUMBER_FONT, text, x, y, size));

// ---- Molde de termoformagem ----

export const thermoMold: StudioModel = {
  label: "Molde de termoformagem",
  summary: "Macho e fêmea para dar volume a uma placa de PLA fina aquecida: enfeites leves e abaulados.",
  formats: ["heart", "circle", "star", "scallop", "square", "hexagon", "cloud"],
  usesBorder: false,
  elevation: 0.75,
  defaults: { dome: 14, sheet: 1, reliefHeight: 1.4, flange: 9, plate: 5, ...threeColors },
  groups: [
    {
      label: "Molde",
      open: true,
      fields: [
        field("dome", "Altura do volume", [4, 30, 1]),
        field("sheet", "Espessura da placa a moldar", [0.4, 2, 0.1], "A folga entre macho e fêmea."),
        field("reliefHeight", "Altura do desenho", [0.6, 3, 0.2]),
        field("flange", "Aba em volta", [6, 20, 1]),
        field("plate", "Espessura das bases", [3, 10, 0.5]),
      ],
    },
    { label: "Cores", open: true, fields: [...colorFields(["Cor do macho", "A peça que empurra."], ["Cor do desenho", "O relevo do macho."]), colorC("Cor da fêmea", "A peça que recebe.")] },
  ],
  defaultDesign: (font, text) => ({ format: { kind: "heart", size: 84 }, objects: [textAt(font, text, 0, 4, fitText(text, 46, 19.5))], border: noBorder }),
  printNotes: [
    "Imprima a placa a moldar com 0,8 a 1 mm, em PLA, já com as cores que quiser. Amoleça em água a uns 70 °C, ponha sobre o macho e feche com a fêmea até esfriar.",
    "Água quente queima: use pinça e luva.",
    "Imprima os moldes em PETG ou ABS, que não amolecem junto, com quatro paredes.",
    "Os dois furos das abas recebem pinos de 5 mm, que vêm no arquivo, para as metades fecharem no lugar.",
    NO_SUPPORT,
  ],
  build(design, params) {
    const outline = formatOutline(design);
    const dome = num(params, "dome");
    const sheet = num(params, "sheet");
    const plate = num(params, "plate");
    const bounds = boundsOf(outline)!;
    const flange = num(params, "flange");
    const edge = [rect(bounds.minX - flange, bounds.minY - flange, bounds.maxX + flange, bounds.maxY + flange)];
    const block = offset(offset(edge, -6), 6);
    const pins = [circle(5.3, bounds.minX - flange + 5.6, bounds.maxY + flange - 5.6), circle(5.3, bounds.maxX + flange - 5.6, bounds.maxY + flange - 5.6), circle(5.3, bounds.minX - flange + 5.6, bounds.minY - flange + 5.6), circle(5.3, bounds.maxX + flange - 5.6, bounds.minY - flange + 5.6)].flat();
    const steps = 14;
    // Perfil abaulado: cresce rápido na beira e fica quase plano no alto, onde vai o desenho.
    const at = (i: number) => {
      const angle = (i / steps) * (Math.PI / 2) * 0.92;
      return { scale: 0.5 + 0.5 * Math.cos(angle) ** 0.7, z: (dome * Math.sin(angle)) / Math.sin((Math.PI / 2) * 0.92) };
    };
    const reach = at(steps).scale;
    const top = transform(outline, reach * 0.94, 0, 0, 0);
    const drawn = intersect(designRegion(design), top);
    const relief = num(params, "reliefHeight");
    const male: Slab[] = [{ part: "Macho", color: "a", region: subtract(block, pins), z0: 0, z1: plate }];
    const female: Slab[] = [];
    const cavity = offset(outline, sheet);
    const floor = plate + relief;
    const block2 = mirror(block);
    const holes2 = mirror(pins);
    const deep = floor + dome;
    // Onde o vão afunila, todo furo da região afunila junto. O canto do pino fica aberto até a
    // beira: deixa de ser furo e segue reto.
    const slots = holes2.map((pin) => {
      const box = boundsOf([pin])!;
      const [left, low] = [box.minX < 0, box.minY < (bounds.minY + bounds.maxY) / 2];
      return rect(left ? -500 : box.minX, low ? -500 : box.minY, left ? box.maxX : 500, low ? box.maxY : 500);
    });
    female.push({ part: "Fêmea", color: "c", region: subtract(block2, holes2), z0: 0, z1: floor - relief });
    female.push({ part: "Fêmea", color: "c", region: subtract(subtract(block2, holes2), mirror(offset(drawn, sheet * 0.7))), z0: floor - relief, z1: floor });
    for (let i = 0; i < steps; i++) {
      const [from, to] = [at(i), at(i + 1)];
      male.push({ part: "Macho", color: "a", region: transform(outline, from.scale, 0, 0, 0), z0: plate + from.z, z1: plate + to.z, taper: to.scale / from.scale });
      // A fêmea é o vão do mesmo volume, virado: do fundo para a boca ela abre.
      const hollow = mirror(transform(cavity, to.scale, 0, 0, 0));
      female.push({ part: "Fêmea", color: "c", region: subtract(subtract(block2, slots), hollow), z0: deep - to.z, z1: deep - from.z, taper: 1, taperHoles: from.scale / to.scale });
    }
    male.push(...paint("Desenho", drawn, plate + dome, plate + dome + relief, design));
    const shift = (bounds.maxX - bounds.minX) / 2 + flange + 4;
    return {
      objects: [
        { name: "Macho", slabs: clean(male), lay: { y: 0, z: 0 }, shiftX: -shift },
        { name: "Fêmea", slabs: clean(female), lay: { y: 0, z: 0 }, shiftX: shift },
        { name: "Pinos", slabs: clean([{ part: "Pinos", color: "a", region: [-13.5, -4.5, 4.5, 13.5].flatMap((x) => circle(5, x, 0)), z0: 0, z1: plate + 9 }]), lay: { y: 0, z: (bounds.maxY - bounds.minY) / 2 + flange + 26 } },
      ],
      warnings: [...(drawn.length ? [] : ["Sem desenho, o enfeite sai liso."]), ...(area(subtract(designRegion(design), drawn)) > 0.5 ? ["O desenho passa do alto do volume e foi cortado. Diminua-o ou leve-o para o centro."] : [])],
      flat: [{ part: "Macho", color: "a", region: outline, z0: 0, z1: 1 }, ...paint("Desenho", drawn, 1, 2, design)],
      ground: 0,
    };
  },
};

// ---- Mini microfone ----

export const miniMic: StudioModel = {
  label: "Mini microfone com logo",
  summary: "Microfone de brinquedo para as suas entrevistas: o transmissor sem fio vai dentro do cubo, com três faces trocáveis.",
  formats: null,
  usesBorder: false,
  keepsFirstFont: true,
  styled: true,
  elevation: 0.24,
  azimuth: -0.5,
  defaults: { unitWidth: 29, unitDepth: 18, unitHeight: 34, wall: 2.4, faceDepth: 1.8, handleLength: 78, handleDiameter: 22, clearance: 0.25, ...threeColors, ...PATTERN_DEFAULTS },
  groups: [
    {
      label: "Transmissor",
      open: true,
      fields: [field("unitWidth", "Largura", [15, 50, 0.5], "Meça o seu com a presilha. As medidas de abertura são só um ponto de partida."), field("unitDepth", "Profundidade", [8, 50, 0.5]), field("unitHeight", "Altura", [15, 60, 0.5])],
    },
    { label: "Cabo e faces", open: true, fields: [field("handleLength", "Comprimento do cabo", [40, 150, 1]), field("handleDiameter", "Grossura do cabo", [16, 34, 1]), field("faceDepth", "Espessura das faces", [1.4, 3, 0.2]), field("clearance", "Folga dos encaixes", [0.1, 0.6, 0.05])] },
    patternGroup(),
    { label: "Cores", open: true, fields: [...colorFields(["Cor das faces", "O fundo do logo."], ["Cor do desenho", "Embutido nas faces."]), colorC("Cor do microfone", "Cubo, cabo e cabeça.")] },
  ],
  defaultDesign: (_font, text) => ({ format: { kind: "square", size: 40 }, objects: [textAt(NUMBER_FONT, text, 0, -4, fitText(text, 22, 8)), iconAt("star", 0, 9, 10)], border: noBorder }),
  opening: { colorC: "#1D1D21" },
  printNotes: [
    "As faces deslizam por cima nos trilhos do cubo: troque o logo sem cola.",
    "Não testado com nenhuma marca de transmissor: meça o seu e imprima primeiro só o cubo.",
    "A cabeça tem furos para o som passar. Não aperte o transmissor contra ela.",
    NO_SUPPORT,
  ],
  build(design, params) {
    const wall = num(params, "wall");
    const face = num(params, "faceDepth");
    const gap = num(params, "clearance");
    const [uw, ud, uh] = [num(params, "unitWidth") + 1, num(params, "unitDepth") + 1, num(params, "unitHeight")];
    // Cubo quadrado visto de cima, do tamanho do maior lado mais parede e trilho.
    const side = Math.max(uw, ud) + (wall + face + gap) * 2 + 2;
    const half = side / 2;
    const rail = 2.4;
    const height = uh + 6;
    const floor = 6;
    const square = (size: number, radius: number) => offset([rect(-size / 2 + radius, -size / 2 + radius, size / 2 - radius, size / 2 - radius)], radius);
    const cube = square(side, 2.4);
    const hollow = [rect(-uw / 2, -ud / 2, uw / 2, ud / 2)];
    const plateWidth = side - rail * 2 - 1.6;
    // O trilho: um rasgo largo por dentro e uma boca mais estreita na face, que segura a placa.
    const track = union([rect(-plateWidth / 2 - gap, -half + 0.8, plateWidth / 2 + gap, -half + 0.8 + face + gap), rect(-plateWidth / 2 + 1.4, -half - 1, plateWidth / 2 - 1.4, -half + 1)]);
    const tracks = [0, 90, -90].flatMap((angle) => transform(track, 1, angle, 0, 0));
    const peg = num(params, "handleDiameter") * 0.6;
    const body: Slab[] = [
      { part: "Cubo", color: "c", region: subtract(cube, circle(peg + gap * 2)), z0: 0, z1: 4.6 },
      { part: "Cubo", color: "c", region: cube, z0: 4.6, z1: floor },
      { part: "Cubo", color: "c", region: subtract(cube, union([...tracks, ...hollow])), z0: floor, z1: floor + height },
    ];
    const plateHeight = height - 0.4;
    const plate = offset([rect(-plateWidth / 2 + 0.6, -plateHeight / 2 + 0.6, plateWidth / 2 - 0.6, plateHeight / 2 - 0.6)], 0.6);
    const seen = offset([rect(-plateWidth / 2 + 2, -plateHeight / 2 + 1.6, plateWidth / 2 - 2, plateHeight / 2 - 1.6)], 0);
    const drawn = intersect(designRegion(design), seen);
    const print = patternRegion(seen, params, drawn);
    const faces: BuiltObject[] = [0, 90, -90].map((turn, i) => {
      const distance = half - 0.8 - face;
      return {
        name: `Face ${i + 1}`,
        slabs: clean(inlaidFace("Face", plate, drawn, face, design, print)),
        faceDown: true,
        turn,
        shiftZ: turn === 0 ? distance + face : 0,
        shiftX: turn === 0 ? 0 : Math.sign(turn) * (distance + face),
      };
    });
    // Cabo afunilado com o pino do cubo; a cabeça é meia esfera sobre um anel.
    const long = num(params, "handleLength");
    const thick = num(params, "handleDiameter");
    const grip = fluted(thick / 2, 18, 0.7);
    const cubeAt = long;
    const headRadius = half * 0.94;
    const dome: Slab[] = [];
    const lid = 3;
    const steps = 12;
    const vent = Array.from({ length: 7 }, (_, i) => rect(-headRadius, (i - 3) * 4.4 - 0.9, headRadius, (i - 3) * 4.4 + 0.9));
    const cap = subtract(circle(headRadius * 2), intersect(vent, circle(headRadius * 1.1)));
    dome.push({ part: "Cabeça", color: "c", region: subtract(square(side, 2.4), intersect(vent, circle(headRadius * 1.1))), z0: 0, z1: lid });
    for (let i = 0; i < steps; i++) {
      const scale = (k: number) => Math.cos((k / steps) * (Math.PI / 2) * 0.9);
      const z = (k: number) => lid + headRadius * 0.95 * Math.sin((k / steps) * (Math.PI / 2) * 0.9);
      dome.push({ part: "Cabeça", color: "c", region: transform(cap, scale(i), 0, 0, 0), z0: z(i), z1: z(i + 1), taper: scale(i + 1) / scale(i) });
    }
    const lugs = subtract(square(Math.min(uw, ud) - 1, 1), square(Math.min(uw, ud) - 4, 0.6));
    const middle = cubeAt + floor + height / 2;
    return {
      objects: [
        ...faces,
        { name: "Cubo", slabs: clean(body), lay: { y: -middle + cubeAt, z: 0 } },
        {
          name: "Cabo",
          slabs: clean([
            { part: "Cabo", color: "c", region: transform(grip, 0.82, 0, 0, 0), z0: 0, z1: long * 0.25, taper: 0.9 / 0.82 },
            { part: "Cabo", color: "c", region: transform(grip, 0.9, 0, 0, 0), z0: long * 0.25, z1: long, taper: 1 / 0.9 },
            { part: "Cabo", color: "c", region: circle(peg), z0: long, z1: long + 4.2 },
          ]),
          lay: { y: -middle, z: 0 },
        },
        { name: "Cabeça", slabs: clean(dome), lay: { y: -middle + cubeAt + floor + height, z: 0 } },
        { name: "Anel da cabeça", slabs: clean([{ part: "Anel", color: "c", region: lugs, z0: 0, z1: 3 }]), lay: { y: -middle + cubeAt + floor + height - 3, z: 0 } },
      ],
      warnings: [
        ...(drawn.length ? [] : ["As faces estão sem desenho."]),
        ...(area(subtract(designRegion(design), drawn)) > 0.5 ? ["Parte do desenho passa da face e foi cortada. Diminua-o."] : []),
      ],
      notes: [`Cada face tem ${plateWidth.toFixed(0)} × ${plateHeight.toFixed(0)} mm. Cole o anel por baixo da cabeça: ele a centraliza no cubo.`],
      flat: [{ part: "Face", color: "a", region: plate, z0: 0, z1: 1 }, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.5 }, ...paint("Desenho", drawn, 1, 2, design)],
      ground: -middle,
    };
  },
};

// ---- Cortador em grade ----

export const gridCutter: StudioModel = {
  label: "Cortador de retângulos em grade",
  summary: "Corta vários retângulos iguais de uma vez: bala, brownie, biscoito, massinha e argila.",
  formats: null,
  usesBorder: false,
  elevation: 0.75,
  defaults: { cellWidth: 40, cellHeight: 28, columns: 4, rows: 4, height: 16, wall: 1.6, blade: 0.6, rim: 5, ...COLORS },
  groups: [
    {
      label: "Grade",
      open: true,
      fields: [field("cellWidth", "Largura de cada corte", [10, 120, 1]), field("cellHeight", "Altura de cada corte", [10, 120, 1]), field("columns", "Colunas", [1, 10, 1], undefined, { unit: "" }), field("rows", "Linhas", [1, 10, 1], undefined, { unit: "" })],
    },
    { label: "Lâmina", open: true, fields: [field("height", "Altura do cortador", [8, 35, 1]), field("wall", "Espessura da parede", [0.8, 3, 0.2]), field("blade", "Espessura do fio", [0.4, 1.2, 0.1], "Os últimos 4 mm."), field("rim", "Aba de apoio", [2, 12, 0.5])] },
    { label: "Cores", fields: colorFields(["Cor do cortador", "Tudo."], ["Cor do nome", "Se houver texto, na aba."]) },
  ],
  defaultDesign: () => ({ format: { kind: "square", size: 150 }, objects: [], border: noBorder }),
  printNotes: ["Sai com a aba na mesa e o fio para cima.", "Passe farinha ou óleo no fio antes de cortar.", FOOD_NOTE, NO_SUPPORT],
  build(design, params) {
    const [w, h] = [num(params, "cellWidth"), num(params, "cellHeight")];
    const [columns, rows] = [Math.round(num(params, "columns")), Math.round(num(params, "rows"))];
    const cells: Poly[] = [];
    for (let i = 0; i < columns; i++) for (let j = 0; j < rows; j++) cells.push(rect((i - columns / 2) * w, (j - rows / 2) * h, (i - columns / 2 + 1) * w, (j - rows / 2 + 1) * h));
    const total = rect((-columns / 2) * w, (-rows / 2) * h, (columns / 2) * w, (rows / 2) * h);
    const grid = (thickness: number) => subtract(offset([total], thickness / 2, true), cells.flatMap((cell) => offset([cell], -thickness / 2, true)));
    const rim = num(params, "rim");
    const wall = num(params, "wall");
    const height = num(params, "height");
    const flange = offset([total], rim);
    const low = subtract(flange, cells.flatMap((cell) => offset([cell], -Math.max(wall / 2, 1.4), true)));
    const slabs: Slab[] = [
      { part: "Cortador", color: "a", region: low, z0: 0, z1: 2.4 },
      { part: "Cortador", color: "a", region: grid(wall), z0: 2.4, z1: height - 4 },
      { part: "Cortador", color: "a", region: grid((wall + num(params, "blade")) / 2), z0: height - 4, z1: height - 2 },
      { part: "Cortador", color: "a", region: grid(num(params, "blade")), z0: height - 2, z1: height },
    ];
    const label = intersect(designRegion(design), subtract(low, offset(grid(wall), 0.4)));
    slabs.push(...paint("Nome", label, 2.4, 3.2, design));
    return { objects: [{ name: "Cortador", slabs: clean(slabs), lay: { y: 0, z: 0 } }], warnings: [], notes: [`${columns * rows} cortes de ${w} × ${h} mm, medidos no fio.`], ground: 0 };
  },
};

// ---- Suporte de palito ----

export const stickStand: StudioModel = {
  label: "Suporte de palito",
  summary: "Base com furo para palito, haste de balão, topo de bolo ou bandeirinha ficar em pé na mesa.",
  formats: ["circle", "scallop", "heart", "hexagon", "star"],
  usesBorder: false,
  keepsFirstFont: true,
  elevation: 0.6,
  defaults: { stick: 4, clearance: 0.15, plate: 3, hub: 16, heavy: false, reliefHeight: 0.8, ...COLORS },
  groups: [
    {
      label: "Suporte",
      open: true,
      fields: [
        field("stick", "Diâmetro do palito", [1.5, 12, 0.1], "Churrasco tem 3 mm; pirulito, 4 mm; cake pop, 3,5 a 4,5 mm."),
        field("clearance", "Folga do furo", [0, 0.5, 0.05]),
        field("hub", "Altura do furo", [8, 40, 1]),
        field("plate", "Espessura da base", [2, 10, 0.5]),
        { kind: "toggle", key: "heavy", label: "Vão para peso", hint: "Rebaixo embaixo para colar moeda ou massa: firma peça alta." },
        field("reliefHeight", "Altura do relevo", [0.4, 2, 0.2]),
      ],
    },
    { label: "Cores", open: true, fields: colorFields(["Cor do suporte", "A base e o tubo."], ["Cor do desenho", "O relevo da base."]) },
  ],
  defaultDesign: (_font, text) => ({ format: { kind: "scallop", size: 72 }, objects: [textAt(NUMBER_FONT, text, 0, -17.5, fitText(text, 40, 8.5))], border: noBorder }),
  printNotes: ["Palito solto? Uma volta de fita no pé dele resolve.", NO_SUPPORT],
  build(design, params) {
    const outline = formatOutline(design);
    const hole = circle(num(params, "stick") + num(params, "clearance") * 2);
    const plate = num(params, "plate");
    const hub = num(params, "hub");
    const wide = num(params, "stick") + 5;
    const heavy = on(params, "heavy");
    const pocket = heavy ? offset(outline, -5) : [];
    const lift = heavy ? 3 : 0;
    const drawn = subtract(intersect(designRegion(design), offset(outline, -2)), circle(wide * 1.75));
    const top = lift + plate;
    const slabs: Slab[] = [
      // O rebaixo tem nervuras, para o tampo passar por cima sem suporte.
      { part: "Suporte", color: "a", region: heavy ? unite(subtract(outline, pocket), intersect([...circle(wide * 1.6), rect(-0.8, -200, 0.8, 200), rect(-200, -0.8, 200, 0.8), ...transform([rect(-200, -0.8, 200, 0.8), rect(-0.8, -200, 0.8, 200)], 1, 45, 0, 0)], outline)) : [], z0: 0, z1: lift },
      { part: "Suporte", color: "a", region: outline, z0: lift, z1: lift + 1 },
      { part: "Suporte", color: "a", region: subtract(outline, hole), z0: lift + 1, z1: top - 0.6 },
      { part: "Suporte", color: "a", region: subtract(offset(outline, -0.6), hole), z0: top - 0.6, z1: top },
      { part: "Filete", color: "b", region: subtract(subtract(offset(outline, -2), offset(outline, -3)), offset(drawn, 0.6)), z0: top, z1: top + num(params, "reliefHeight") },
      ...paint("Desenho", drawn, top, top + num(params, "reliefHeight"), design),
    ];
    // Tubo com pé alargado, para não quebrar na emenda com a base.
    const steps = 8;
    for (let i = 0; i < steps; i++) {
      const grow = (k: number) => 1 + 0.75 * (1 - Math.sin((k / steps) * (Math.PI / 2)));
      const flare = hub * 0.35;
      slabs.push({ part: "Suporte", color: "a", region: subtract(circle(wide * grow(i)), hole), z0: top + (flare * i) / steps, z1: top + (flare * (i + 1)) / steps, taper: grow(i + 1) / grow(i), taperHoles: 1 });
    }
    slabs.push({ part: "Suporte", color: "a", region: subtract(circle(wide), hole), z0: top + hub * 0.35, z1: top + hub });
    const stick: Slab = { part: "Palito", color: "#E8D3B0", region: circle(num(params, "stick")), z0: lift + 1, z1: top + hub + 45 };
    return { objects: [{ name: "Suporte", slabs: clean(slabs), lay: { y: 0, z: 0 } }], ghosts: [{ name: "Palito", slabs: [stick], lay: { y: 0, z: 0 } }], warnings: [], flat: clean(slabs).filter((slab) => slab.z1 <= top + 1 || slab.z1 > top + hub - 0.1), ground: 0 };
  },
};

// ---- Mini azulejos ----

export const miniTiles: StudioModel = {
  label: "Mini azulejos de metrô",
  summary: "Paredinha de azulejos chanfrados com rejunte de outra cor. Cenário de foto, casinha de boneca ou placa com nome.",
  formats: ["rectangle", "square", "portrait", "arch", "circle"],
  usesBorder: true,
  styled: true,
  defaults: { tileWidth: 15, tileHeight: 7.5, grout: 0.8, back: 1.6, tileDepth: 1.6, bevel: 0.8, half: true, reliefHeight: 1.6, ...threeColors },
  groups: [
    {
      label: "Azulejos",
      open: true,
      fields: [field("tileWidth", "Largura", [4, 50, 0.5]), field("tileHeight", "Altura", [3, 50, 0.5]), field("grout", "Rejunte", [0.4, 3, 0.1]), field("bevel", "Chanfro", [0, 2, 0.1]), { kind: "toggle", key: "half", label: "Fileiras desencontradas" }],
    },
    { label: "Espessuras", fields: [field("back", "Fundo", [0.8, 4, 0.2]), field("tileDepth", "Azulejo", [0.8, 4, 0.2]), field("reliefHeight", "Desenho por cima", [0.6, 4, 0.2])] },
    { label: "Cores", open: true, fields: [...colorFields(["Cor dos azulejos", "A frente."], ["Cor do desenho", "O texto por cima."]), colorC("Cor do rejunte", "O fundo.")] },
  ],
  defaultDesign: (font, text) => ({ format: { kind: "rectangle", size: 160 }, objects: [textAt(font, text, 0, 0, fitText(text, 118, 36))], border: { enabled: true, width: 1.6 } }),
  opening: { colorA: "#FFFFFF", colorB: "#1D1D21", colorC: "#B9BDC7" },
  printNotes: ["Sem o texto, vira parede de cenário: apague o desenho no editor e faça várias placas.", NO_SUPPORT],
  build(design, params) {
    const outline = formatOutline(design);
    const bounds = boundsOf(outline)!;
    const [w, h, grout] = [num(params, "tileWidth"), num(params, "tileHeight"), num(params, "grout")];
    const drawn = intersect(designRegion(design), offset(outline, -1));
    const contour = drawn.length ? intersect(offset(drawn, design.border.enabled ? design.border.width : 0), outline) : [];
    const tiles: Poly[] = [];
    const rows = Math.ceil((bounds.maxY - bounds.minY) / h) + 1;
    const columns = Math.ceil((bounds.maxX - bounds.minX) / w) + 2;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < columns; i++) {
        const x = bounds.minX + i * w - (on(params, "half") && j % 2 ? w / 2 : 0);
        const y = bounds.maxY - (j + 1) * h;
        tiles.push(rect(x + grout / 2, y + grout / 2, x + w - grout / 2, y + h - grout / 2));
      }
    }
    const whole = subtract(intersect(tiles, outline), contour).filter((tile) => area([tile]) > 1);
    const back = num(params, "back");
    const top = back + num(params, "tileDepth");
    const bevel = Math.min(num(params, "bevel"), num(params, "tileDepth") - 0.2);
    const steps = Math.round(bevel / 0.2);
    const slabs: Slab[] = [
      { part: "Rejunte", color: "c", region: outline, z0: 0, z1: back },
      { part: "Azulejos", color: "a", region: whole, z0: back, z1: top - bevel },
      ...Array.from({ length: steps }, (_, i): Slab => ({ part: "Azulejos", color: "a", region: whole.flatMap((tile) => offset([tile], -0.2 * (i + 1), true)), z0: top - bevel + 0.2 * i, z1: top - bevel + 0.2 * (i + 1) })),
      { part: "Contorno", color: "c", region: contour, z0: back, z1: top },
      ...paint("Desenho", drawn, top, top + num(params, "reliefHeight"), design),
    ];
    return { objects: [{ name: "Azulejos", slabs: clean(slabs) }], warnings: [], ground: bounds.minY };
  },
};

// ---- Painel de palhinha ----

export const rattanPanel: StudioModel = {
  label: "Painel de palhinha",
  summary: "Trama de palhinha para porta de armário, fundo de estante ou cabeceira. Maior que a mesa, sai em partes de encaixe.",
  formats: null,
  usesBorder: true,
  styled: true,
  defaults: { width: 300, height: 220, cell: 14, thread: 1.4, depth: 2, frame: 8, frameDepth: 3, ...threeColors },
  groups: [
    { label: "Painel", open: true, fields: [field("width", "Largura", [60, 1200, 5]), field("height", "Altura", [60, 1200, 5]), field("frame", "Moldura", [5, 30, 1]), field("frameDepth", "Espessura da moldura", [1.6, 8, 0.2])] },
    { label: "Trama", open: true, fields: [field("cell", "Tamanho da trama", [6, 30, 1]), field("thread", "Largura do fio", [0.8, 3, 0.1]), field("depth", "Espessura do fio", [0.8, 5, 0.2])] },
    { label: "Cores", open: true, fields: [...colorFields(["Cor da moldura", "A volta."], ["Cor do desenho", "Se houver texto ou ícone."]), colorC("Cor da palhinha", "A trama.")] },
  ],
  defaultDesign: () => ({ format: { kind: "square", size: 150 }, objects: [], border: { enabled: true, width: 2 } }),
  opening: { colorA: "#C99B62", colorC: "#E3C08C" },
  printNotes: ["As partes se encaixam pela moldura e são coladas. Elas têm o tamanho da mesa escolhida no editor.", "Desenho posto no editor fica cheio, no meio da trama.", NO_SUPPORT],
  build(design, params) {
    const [w, h] = [num(params, "width"), num(params, "height")];
    const outline = [rect(-w / 2, -h / 2, w / 2, h / 2)];
    const inside = offset(outline, -num(params, "frame"), true);
    const bed = (design.bed ?? 180) - 12;
    const columns = Math.ceil(w / bed);
    const rows = Math.ceil(h / bed);
    // Travessas onde o painel se divide: é por elas que as partes se encaixam.
    const bars = [
      ...Array.from({ length: columns - 1 }, (_, i) => -w / 2 + ((i + 1) * w) / columns).map((x) => rect(x - 7, -h / 2, x + 7, h / 2)),
      ...Array.from({ length: rows - 1 }, (_, i) => -h / 2 + ((i + 1) * h) / rows).map((y) => rect(-w / 2, y - 7, w / 2, y + 7)),
    ];
    const frame = unite(subtract(outline, inside), bars);
    const open = subtract(outline, frame);
    const drawn = intersect(designRegion(design), open);
    const solid = drawn.length ? intersect(offset(drawn, design.border.enabled ? design.border.width : 0), outline) : [];
    const mesh = subtract(cane(offset(open, 0.4), num(params, "cell"), num(params, "thread")), solid);
    const depth = num(params, "depth");
    const frameDepth = num(params, "frameDepth");
    const quarter = (polys: Poly[]) => polys.map((poly) => ({ outer: poly.outer.map(([x, y]) => [y, -x] as [number, number]), holes: poly.holes.map((hole) => hole.map(([x, y]) => [y, -x] as [number, number])) }));
    const back = (polys: Poly[]) => polys.map((poly) => ({ outer: poly.outer.map(([x, y]) => [-y, x] as [number, number]), holes: poly.holes.map((hole) => hole.map(([x, y]) => [-y, x] as [number, number])) }));
    // Corta em colunas e, girando um quarto de volta, em linhas.
    const cells = splitWide(outline, bed).flatMap((column) => splitWide(quarter(column), bed).map(back));
    const objects = cells.map((cell, i): BuiltObject => ({
      name: cells.length > 1 ? `Parte ${i + 1}` : "Painel",
      slabs: clean([
        { part: "Moldura", color: "a", region: intersect(frame, cell), z0: 0, z1: frameDepth },
        { part: "Palhinha", color: "c", region: subtract(intersect(mesh, cell), frame), z0: 0, z1: depth },
        { part: "Fundo do desenho", color: "a", region: intersect(subtract(solid, frame), cell), z0: 0, z1: depth },
        ...paint("Desenho", intersect(drawn, cell), depth, depth + 1, design),
      ]),
    }));
    return {
      objects,
      warnings: [],
      notes: [cells.length > 1 ? `Painel de ${w} × ${h} mm em ${cells.length} partes.` : `Painel de ${w} × ${h} mm numa peça só.`],
      flat: [{ part: "Palhinha", color: "c", region: mesh, z0: 0, z1: 1 }, { part: "Moldura", color: "a", region: frame, z0: 1, z1: 2 }, { part: "Fundo do desenho", color: "a", region: solid, z0: 1, z1: 2 }, ...paint("Desenho", drawn, 2, 3, design)],
      ground: -h / 2,
    };
  },
};

// ---- Chaveiro de cenoura ----

export const carrotKeychain: StudioModel = {
  label: "Chaveiro de cenoura com nome",
  summary: "Cenourinha com o nome na vertical, para a cesta de Páscoa, a mochila ou a lancheira.",
  formats: null,
  usesBorder: false,
  styled: true,
  defaults: { length: 78, depth: 3, reliefHeight: 0.8, holeDiameter: 4, ...threeColors },
  groups: [
    { label: "Chaveiro", open: true, fields: [field("length", "Comprimento", [50, 140, 1]), field("depth", "Espessura", [1.6, 6, 0.2]), field("reliefHeight", "Altura do nome", [0.4, 2, 0.2]), field("holeDiameter", "Diâmetro do furo", [2.5, 8, 0.5])] },
    { label: "Cores", open: true, fields: [...colorFields(["Cor da cenoura", "O corpo."], ["Cor do nome", "O relevo."]), colorC("Cor das folhas", "As ramas.")] },
  ],
  defaultDesign: (font, text) => ({ format: { kind: "square", size: 60 }, objects: [textAt(font, text, 0, 0, fitText(text, 41, 13.5), { rotation: 90 })], border: noBorder }),
  opening: { colorA: "#F07F2E", colorB: "#FFFFFF", colorC: "#3F9B55" },
  printNotes: ["Use Vários nomes de uma vez para a turma inteira.", RING_NOTE, NO_SUPPORT],
  build(design, params) {
    const art = carrot();
    const all = boundsOf([...art.body[0], ...art.leaves[0]])!;
    const scale = num(params, "length") / (all.maxY - all.minY);
    const place = (polys: Poly[]) => transform(polys, scale, 0, 0, 0);
    const own = place(art.body[0]);
    // O corpo fica com o meio no centro da mesa do editor, onde o nome nasce.
    const drop = -((boundsOf(own)!.minY + boundsOf(own)!.maxY) / 2) - 2;
    const move = (polys: Poly[]) => transform(place(polys), 1, 0, 0, drop);
    const body = move(art.body[0]);
    const leaves = move(art.leaves[0]);
    const { tab, hole } = topTab(unite(offset(leaves, 1), body), num(params, "holeDiameter"));
    const backing = subtract(union([...body, ...offset(leaves, 0.6), ...tab]), hole);
    const depth = num(params, "depth");
    const drawn = intersect(designRegion(design), offset(body, -0.6));
    const marks = subtract(move(art.marks[0]), offset(drawn, 1));
    const rise = num(params, "reliefHeight");
    const slabs: Slab[] = [
      { part: "Folhas", color: "c", region: subtract(backing, body), z0: 0, z1: depth - 0.6 },
      { part: "Folhas", color: "c", region: subtract(union([...leaves, ...tab]), unite(hole, body)), z0: depth - 0.6, z1: depth },
      // Riscos afundados no corpo.
      { part: "Cenoura", color: "a", region: subtract(body, hole), z0: 0, z1: depth - 0.6 },
      { part: "Cenoura", color: "a", region: subtract(body, [...marks, ...hole]), z0: depth - 0.6, z1: depth },
      ...paint("Nome", drawn, depth, depth + rise, design),
    ];
    return {
      objects: [{ name: "Chaveiro", slabs: clean(slabs) }],
      warnings: area(subtract(designRegion(design), drawn)) > 0.5 ? ["O nome passa do corpo da cenoura e foi cortado. Diminua o texto."] : [],
      ground: boundsOf(backing)!.minY,
    };
  },
};

// ---- Contador de raspadinha ----

export const scratchCounter: StudioModel = {
  label: "Contador de metas",
  summary: "Quadro de números cobertos por pastilhas: tire uma a cada passo até a meta. Seguidores, vendas, treinos, dias.",
  formats: null,
  usesBorder: false,
  styled: true,
  defaults: { count: 50, columns: 10, step: 1, cell: 13, sheet: 2, clearance: 0.2, covers: 30, ...threeColors, ...PATTERN_DEFAULTS },
  groups: [
    {
      label: "Contagem",
      open: true,
      fields: [
        field("count", "Quantos números", [10, 120, 1], undefined, { unit: "" }),
        field("step", "De quanto em quanto", [1, 1000, 1], "10 conta 10, 20, 30.", { unit: "" }),
        field("columns", "Por linha", [4, 14, 1], undefined, { unit: "" }),
        field("cell", "Tamanho do quadradinho", [9, 24, 0.5]),
        field("covers", "Pastilhas no lugar, na prévia", [0, 120, 1], "Só na tela. O arquivo leva todas.", { unit: "" }),
      ],
    },
    { label: "Encaixe", fields: [field("sheet", "Espessura da pastilha", [1.4, 4, 0.2]), field("clearance", "Folga da pastilha", [0.05, 0.6, 0.05])] },
    patternGroup([patternHeightField]),
    { label: "Cores", open: true, fields: [...colorFields(["Cor do quadro", "A placa."], ["Cor dos números e do título", "O relevo."]), colorC("Cor das pastilhas", "O que se tira.")] },
  ],
  defaultDesign: (font, text) => ({ format: { kind: "square", size: 150 }, objects: [textAt(font, text, 0, 0, fitText(text, 104, 17))], border: noBorder }),
  printNotes: ["Todas as pastilhas saem juntas num objeto só, em outra cor.", "Pastilha presa demais? Aumente a folga. O recorte ao lado de cada uma é para a unha.", NO_SUPPORT],
  build(design, params) {
    const count = Math.round(num(params, "count"));
    const columns = Math.round(num(params, "columns"));
    const rows = Math.ceil(count / columns);
    const cell = num(params, "cell");
    const wall = 1.4;
    const pitch = cell + wall;
    const title = boundsOf(designRegion(design));
    const space = title ? title.maxY - title.minY + 8 : 0;
    const [wide, tall] = [columns * pitch + 7, rows * pitch + 7 + space];
    const outline = offset([rect(-wide / 2 + 5, -tall / 2 + 5, wide / 2 - 5, tall / 2 - 5)], 5);
    const centers = Array.from({ length: count }, (_, i) => [((i % columns) - (columns - 1) / 2) * pitch, tall / 2 - space - 3.5 - pitch / 2 - Math.floor(i / columns) * pitch] as const);
    const square = (x: number, y: number, size: number): Poly[] => offset([rect(x - size / 2 + 1, y - size / 2 + 1, x + size / 2 - 1, y + size / 2 - 1)], 1);
    const wells = centers.flatMap(([x, y]) => square(x, y, cell));
    const nails = centers.flatMap(([x, y]) => circle(3.4, x + cell / 2, y));
    const numbers = centers.flatMap(([x, y], i) => {
      const text = String((i + 1) * Math.round(num(params, "step")));
      return numberAt(text, x, y, Math.min(cell * 0.5, (cell * 0.86) / (text.length * 0.62)));
    });
    const lift = title ? tall / 2 - space / 2 - 1.5 - (title.minY + title.maxY) / 2 : 0;
    const drawn = intersect(transform(designRegion(design), 1, 0, 0, lift), offset(outline, -2));
    const floor = 1.4;
    const digit = 0.4;
    const sheet = num(params, "sheet");
    const top = floor + digit + sheet * 0.6;
    const moved: Design = { ...design, objects: design.objects.map((object) => ({ ...object, y: object.y + lift })) };
    const head = title ? intersect(offset(outline, -1.6), [rect(-wide, tall / 2 - space, wide, tall)]) : [];
    const print = patternRegion(head, params, drawn);
    const board: Slab[] = [
      { part: "Quadro", color: "a", region: outline, z0: 0, z1: floor },
      { part: "Números", color: "b", region: numbers, z0: floor, z1: floor + digit },
      { part: "Quadro", color: "a", region: subtract(outline, [...wells, ...nails]), z0: floor, z1: top },
      { part: "Estampa", color: "p", region: print, z0: top, z1: top + num(params, "patternHeight") },
      ...paint("Título", drawn, top, top + 0.8, moved),
    ];
    const tile = (list: readonly (readonly [number, number])[]) => list.flatMap(([x, y]) => square(x, y, cell - num(params, "clearance") * 2));
    const shown = tile(centers.slice(count - Math.min(count, Math.round(num(params, "covers")))));
    return {
      objects: [{ name: "Quadro", slabs: clean(board) }, { name: "Pastilhas", slabs: clean([{ part: "Pastilhas", color: "c", region: tile(centers), z0: 0, z1: sheet }]), hidden: true }],
      // Na tela aparecem só as que ainda não foram tiradas; o arquivo leva todas.
      ghosts: [{ name: "Pastilhas no lugar", slabs: [{ part: "Pastilhas", color: "c", region: shown, z0: floor + digit, z1: floor + digit + sheet }] }],
      warnings: drawn.length ? [] : ["Falta o título. Acrescente um texto no editor."],
      notes: [`${plural(count, "pastilha", "pastilhas")}, de ${Math.round(num(params, "step"))} a ${count * Math.round(num(params, "step"))}.`],
      flat: [...board, { part: "Pastilhas", color: "c" as SlabColor, region: shown, z0: 20, z1: 21 }],
      thumb: [...board, { part: "Pastilhas", color: "c", region: shown, z0: 20, z1: 21 }],
      ground: -tall / 2,
    };
  },
};

// ---- Teste de tamanho de botton ----

export const buttonTest: StudioModel = {
  label: "Teste de tamanho de botton",
  summary: "Cinco anéis com medidas próximas: veja em qual o seu botton entra justo e use esse número nos outros modelos.",
  formats: null,
  usesBorder: false,
  elevation: 0.75,
  defaults: { button: 44, step: 0.2, depth: 3, ...COLORS },
  groups: [
    { label: "Teste", open: true, fields: [field("button", "Medida do meio", [15, 80, 0.1], "O diâmetro que você mediu no botton."), field("step", "Diferença entre os anéis", [0.1, 1, 0.05]), field("depth", "Altura do anel", [2, 8, 0.5])] },
    { label: "Cores", open: true, fields: colorFields(["Cor dos anéis", "Tudo."], ["Cor dos números", "O relevo."]) },
  ],
  defaultDesign: () => ({ format: { kind: "square", size: 150 }, objects: [], border: noBorder }),
  printNotes: ["O número de cada anel é o diâmetro de dentro, em milímetros.", "O anel certo segura o botton de cabeça para baixo, sem precisar forçar.", NO_SUPPORT],
  build(design, params) {
    const button = num(params, "button");
    const step = num(params, "step");
    const depth = num(params, "depth");
    const pitch = button + 12;
    const objects = [-2, -1, 0, 1, 2].map((k, i): BuiltObject => {
      const size = button + k * step;
      const label = size.toFixed(2).replace(/0$/, "").replace(".", ",");
      const tab = offset([rect(-11, -size / 2 - 11, 11, -size / 2)], 2);
      const ring = subtract(unite(circle(size + 5), tab), circle(size));
      const text = intersect(numberAt(label, 0, -size / 2 - 7.4, 6), offset(tab, -0.8));
      return {
        name: `Anel ${label}`,
        slabs: clean([{ part: "Anel", color: "a", region: ring, z0: 0, z1: depth }, ...paint("Número", text, depth, depth + 0.8, design)]),
        lay: { y: 0, z: i < 3 ? -pitch / 2 : pitch / 2 + 10 },
        shiftX: i < 3 ? (i - 1) * pitch : (i - 3.5) * pitch,
      };
    });
    const flat = objects.flatMap((object, i) => object.slabs.map((slab): Slab => ({ ...slab, region: transform(slab.region, 1, 0, i < 3 ? (i - 1) * pitch : (i - 3.5) * pitch, i < 3 ? pitch / 2 + 5 : -pitch / 2 - 5) })));
    return { objects, warnings: [], flat, ground: 0 };
  },
};
