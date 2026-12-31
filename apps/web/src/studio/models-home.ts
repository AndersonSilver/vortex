/** Casa: aparador de livros, porta-controle, porta-temperos, prateleira de parede e porta-papel. */
import { moved, ringOf, rr, sheet, soft } from "./bits";
import type { CrestSpot } from "./crests";
import { designRegion, type Design, type DesignObject, type DesignPreset } from "./design";
import { area, boundsOf, intersect, normalize, offset, rect, subtract, transform, union, unite, type Poly } from "./geometry";
import { choice, circle, clean, field, figureAt, fillHoles, fitText, iconAt, mirror, moods, num, on, paint, patternGroup, patternRegion, PATTERN_DEFAULTS, textAt, type Built, type BuiltObject, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { figureFit } from "./figures";
import { ANTON, LOBSTER } from "./models-mug";
import { teamField } from "./models-teams";
import { keyholes, plateField, plateOutline, screwHoles } from "./plates";

const CUT = "Parte do desenho passa da peça e foi cortada. Diminua ou mude de lugar no editor.";
const only = (design: Design, test: (object: DesignObject) => boolean): Design => ({ ...design, objects: design.objects.filter(test) });
const slid = (design: Design, x: number, y: number): Design => ({ ...design, objects: design.objects.map((object) => ({ ...object, x: object.x + x, y: object.y + y })) });
const upright = (slabs: Slab[], distance: number): Slab[] => slabs.map((slab) => ({ ...slab, upright: { distance, turn: 0 } }));
/** Livros de mostra: lombadas de alturas e cores diferentes, com um friso. `x` é onde começam. */
function books(x: number, low: number, width: number, front: number): Slab[] {
  const TONES: SlabColor[] = ["#3E6C8F", "#D9B26A", "#A4443F", "#6F8F6A", "#E3DCCB", "#54456F", "#C97B4A"];
  const out: Slab[] = [];
  for (let i = 0, at = x; at < x + width - 6; i++) {
    const w = Math.min([17, 11, 22, 14, 19, 12, 25][i % 7], x + width - at);
    const h = [132, 118, 141, 124, 136, 128, 114][i % 7];
    const tone = TONES[i % 7];
    out.push({ part: `Livro ${i}`, color: tone, region: rr(w - 0.6, h, 1.4, at + w / 2, low + h / 2), z0: front - 95, z1: front });
    out.push({ part: `Friso ${i}`, color: i % 7 === 4 ? "#A4443F" : "#F3E7C9", region: [rect(at + 1.4, low + h * 0.78, at + w - 2, low + h * 0.8), rect(at + 1.4, low + h * 0.2, at + w - 2, low + h * 0.22)], z0: front, z1: front + 0.2 });
    at += w;
  }
  return out;
}

// ---- Aparador de livros ----

const END = { mid: 52, h: 128, foot: 74 };
const ends = (label: string, left: string, right: string, plate = "cloud"): DesignPreset & { plate?: string } => ({ key: label, label, plate, objects: ({ text }) => endsOf(text, left, right) });
const endsOf = (text: string, left: string, right: string): DesignObject[] => [
  figureAt(left, -END.mid, 7, figureFit(left, 66, 70)),
  textAt(LOBSTER, text, -END.mid, -43, fitText(text, 74, 21)),
  figureAt(right, END.mid, 7, figureFit(right, 66, 70)),
  textAt(ANTON, "MEUS LIVROS", END.mid, -43, 11),
];
const halves = (label: string, figure: string, left: string, right: string): DesignPreset => ({
  key: label,
  label,
  objects: ({ text }) => [figureAt(figure, 0, 12, figureFit(figure, 128, 96)), textAt(LOBSTER, left || text, -34, -51, fitText(left || text, 52, 14)), textAt(ANTON, right, 34, -51, fitText(right, 50, 9))],
});

export const bookends: StudioModel = {
  label: "Aparador de livros",
  summary: "Um par para segurar os livros em pé: cada lado com seu bichinho e nome, ou um bicho só partido pelos livros.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.12,
  azimuth: -0.42,
  canvas: 230,
  presets: {
    size: 105,
    keep: () => false,
    own: [
      ends("Coelho e unicórnio", "bunny", "unicorn"), ends("Dinossauros", "trex", "longneck"), ends("Safári", "lion", "elephant"), ends("Espaço", "rocket", "astronaut"), ends("Castelo", "princess", "castle"), ends("Fundo do mar", "whale", "octopus"),
      halves("Dinossauro partido", "longneck", "", "LÊ TUDO"), halves("Elefante partido", "elephant", "", "NÃO ESQUECE"), halves("Trem partido", "train", "", "VIAJA LENDO"), halves("Baleia partida", "whale", "", "MERGULHA"),
    ],
  },
  defaults: {
    plate: "house", mode: "pair", halo: 3, books: 110, foot: true, height: 128, ...PATTERN_DEFAULTS,
    colorA: "#8FC7E8", colorB: "#FFFFFF", colorC: "#FFFFFF", colorD: "#2F5F94",
  },
  groups: [
    {
      label: "Aparador",
      open: true,
      fields: [
        choice("mode", "Como é o par", { pair: "Uma placa de cada lado", split: "Desenho partido no meio" }, { hint: "Partido: o que está à esquerda do centro vai para um lado e o resto para o outro." }),
        plateField(["cloud", "house", "arch", "rounded"], [80, 100]),
        field("height", "Altura", [90, 175, 1]),
        field("halo", "Contorno do desenho", [1.6, 6, 0.2]),
        { kind: "toggle", key: "foot", label: "Pé por baixo dos livros", hint: "O peso deles é que segura o aparador no lugar." },
        field("books", "Livros na tela", [40, 200, 5], "Só para ver como fica."),
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD"], {
          Céu: ["#8FC7E8", "#FFFFFF", "#FFFFFF", "#2F5F94"], Rosa: ["#F4B6C8", "#FFFFFF", "#FFFFFF", "#A93F60"], Floresta: ["#7FA98A", "#FFF6E2", "#FFF6E2", "#2F5240"], Areia: ["#E6CFAF", "#7A4F2C", "#FFF8EC", "#7A4F2C"], Roxo: ["#7B4FE0", "#FFFFFF", "#D9CBFA", "#2E1A66"], Noite: ["#26315E", "#FFE08A", "#3C4A85", "#FFE08A"],
        }),
        { kind: "color", key: "colorA", label: "Placa", hint: "O fundo de cada lado." },
        { kind: "color", key: "colorB", label: "Desenho e letras", hint: "O que fica em relevo." },
        { kind: "color", key: "colorC", label: "Filete", hint: "A linha na borda da placa." },
        { kind: "color", key: "colorD", label: "Sombra e apoio", hint: "O contorno do desenho e a parte de trás." },
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 100 }, objects: endsOf(text, "bunny", "unicorn"), border: { enabled: false, width: 1.6 } }),
  printNotes: ["As duas frentes imprimem deitadas e os dois apoios em pé, tudo sem suporte.", "Cole cada frente no apoio com cola instantânea ou epóxi. Feltro embaixo do pé evita que escorregue."],
  build(design, params): Built {
    // Um desenho no meio da mesa só faz sentido partido.
    const split = params.mode === "split" || design.objects.some((object) => object.kind !== "text" && Math.abs(object.x) < 10);
    const scale = num(params, "height") / END.h;
    const low = -END.h / 2;
    const all = designRegion(design);
    const halo = num(params, "halo");
    const back = fillHoles(soft(offset(all, halo), 1));
    const strip = rr(132, 20, 6, 0, low + 10);
    const boxes = split
      ? [intersect(unite(back, strip), [rect(-200, low, -0.01, 200)]), intersect(unite(back, strip), [rect(0.01, low, 200, 200)])]
      : [-1, 1].map((side) => moved(plateOutline(String(params.plate), 98, END.h), side * END.mid, 0));
    const T = 3.2;
    const s = (region: Poly[]) => transform(region, scale, 0, 0, 0);
    const art = { ...design, objects: design.objects.map((object) => ({ ...object, x: object.x * scale, y: object.y * scale, size: object.size * scale })) };
    const fronts = boxes.map((outline) => {
      const drawn = intersect(all, offset(outline, split ? 0.01 : -1.2));
      const shade = split ? [] : intersect(back, offset(outline, -0.8));
      const trim = split ? [] : subtract(ringOf(offset(outline, -2.4), 0, 1), offset(shade, 0.5));
      const print = split ? [] : patternRegion(offset(outline, -4.4), params, shade);
      return { outline, drawn, slabs: clean([
        ...sheet("Placa", split ? "d" : "a", s(outline), 0, T, { edge: split ? 0 : 0.4 }),
        { part: "Estampa", color: "p", region: s(print), z0: T, z1: T + 0.4 },
        { part: "Filete", color: "c", region: s(trim), z0: T, z1: T + 0.6 },
        { part: "Contorno", color: "d", region: s(shade), z0: T, z1: T + 0.6 },
        ...(split ? [{ part: "Faixa", color: "a" as SlabColor, region: s(intersect(intersect(offset(strip, -1.4), outline), [rect(-200, low, 200, low + 40)])), z0: T, z1: T + 0.6 }] : []),
        ...paint("Desenho", s(drawn), T + (split ? 0 : 0.6), T + 1.4 + (split ? 0.6 : 0), art),
      ]) };
    });
    // O apoio: aba colada na frente, tubo que não deixa torcer e pé por baixo dos livros.
    const W = 34;
    const stand = (side: -1 | 1): BuiltObject => {
      const outline = fronts[side < 0 ? 0 : 1].outline;
      const edge = boundsOf(s(intersect(outline, [rect(-300, low, 300, low + 24)])))!;
      const wall = side < 0 ? edge.maxX - 3 : edge.minX + 3;
      const tall = Math.min(92, END.h * 0.7) * scale;
      const floor = low * scale;
      const tube = rr(W, tall, 3, wall + (side * W) / 2, floor + tall / 2).flatMap((poly) => intersect([poly], [rect(-400, floor, 400, 400)]));
      // Tudo nasce na mesa: o tubo só ocupa o que a frente esconde e o pé começa na primeira camada.
      const flange = intersect(tube, offset(s(outline), -1));
      const span = (from: number, to: number) => rect(Math.min(from, to), floor, Math.max(from, to), floor + 2.4);
      const foot = on(params, "foot") ? unite([span(wall + side, wall - side * END.foot)], intersect([span(wall, wall + side * W)], s(outline))) : [];
      const skin = subtract(flange, offset(flange, -2.4));
      return {
        name: side < 0 ? "Apoio esquerdo" : "Apoio direito",
        faceDown: true,
        slabs: clean([
          { part: "Apoio", color: "d", region: mirror(unite(flange, foot)), z0: 0, z1: 3 },
          { part: "Apoio", color: "d", region: mirror(unite(skin, foot)), z0: 3, z1: 92 },
        ] as Slab[]),
      };
    };
    const gap = num(params, "books");
    const inner = [boundsOf(s(intersect(boxes[0], [rect(-300, low, 300, low + 24)])))!.maxX - 3, boundsOf(s(intersect(boxes[1], [rect(-300, low, 300, low + 24)])))!.minX + 3];
    const shifts = [-gap / 2 - inner[0], gap / 2 - inner[1]];
    const lost = area(subtract(all, unite(fronts[0].drawn, fronts[1].drawn))) > (split ? 8 : 2);
    const outer = [boundsOf(s(boxes[0]))!.minX + shifts[0], boundsOf(s(boxes[1]))!.maxX + shifts[1]];
    const tallest = Math.max(...boxes.map((box) => boundsOf(s(box))!.maxY));
    return {
      objects: [
        { name: "Frente esquerda", slabs: fronts[0].slabs, shiftX: shifts[0] },
        { name: "Frente direita", slabs: fronts[1].slabs, shiftX: shifts[1] },
        { ...stand(-1), shiftX: shifts[0] },
        { ...stand(1), shiftX: shifts[1] },
      ],
      ghosts: [{ name: "Livros", slabs: books(-gap / 2, low * scale + 2.4, gap, -4) }],
      warnings: [...(lost ? [CUT] : []), ...(split && fronts.some(({ outline }) => outline.length > 1) ? ["Há pedaço solto. Encoste o desenho na faixa de baixo ou aumente o contorno."] : [])],
      ground: low * scale,
      size: { width: outer[1] - outer[0], height: tallest - low * scale, depth: 97 },
      largest: { width: Math.max(...boxes.map((box) => { const b = boundsOf(s(box))!; return b.maxX - b.minX; })), height: tallest - low * scale },
      flat: fronts.flatMap(({ slabs }) => slabs).map((slab) => ({ ...slab, region: transform(slab.region, 1 / scale, 0, 0, 0) })),
    };
  },
};

// ---- Porta-controle ----

const REMOTE_CREST: CrestSpot = { xs: [0], y: 9, width: 30, height: 30, inside: (object) => object.kind !== "text" };
const remotes = (label: string, line: string, icon: string): DesignPreset => ({ key: label, label, objects: ({ text }) => remoteText(text, line, icon) });
const remoteText = (text: string, line: string, icon: string): DesignObject[] => [textAt(LOBSTER, text, 0, -5, fitText(text, 96, 20)), textAt(ANTON, line, 0, -20, fitText(line, 92, 6.4)), iconAt(icon, 0, 13, 15)];
/** Controle de mostra: corpo escuro com botões. */
const gadget = (x: number, y: number, w: number, d: number, low: number, tall: number): Slab[] => [
  { part: "Controle", color: "#26272E", region: rr(w, d, Math.min(w, d) * 0.32, x, y), z0: low, z1: low + tall },
  ...upright(
    [
      { part: "Botões", color: "#D94A45", region: circle(6, x - w * 0.24, low + tall - 9), z0: 0, z1: 0.8 },
      { part: "Botões", color: "#C9CCD4", region: subtract(circle(w * 0.52, x, low + tall - 27), circle(w * 0.26, x, low + tall - 27)), z0: 0, z1: 0.8 },
      { part: "Botões", color: "#8A8D97", region: [-1, 0, 1].flatMap((i) => circle(5, x + i * w * 0.26, low + tall - 48)), z0: 0, z1: 0.8 },
    ],
    -y + d / 2,
  ),
];

export const remoteHolder: StudioModel = {
  label: "Porta-controle remoto",
  summary: "Caixinha em degraus para os controles da sala, com nome, frase ou escudo na frente.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.3,
  azimuth: -0.5,
  canvas: 170,
  crest: REMOTE_CREST,
  presets: {
    size: 90,
    keep: () => false,
    own: [remotes("Sala", "QUEM ACHOU, GUARDA", "heart"), remotes("Dono do controle", "O CONTROLE É MEU", "crown"), remotes("Pipoca e filme", "SESSÃO PIPOCA", "star"), remotes("Futebol", "HOJE TEM JOGO", "ball"), remotes("Gamer", "MODO SOFÁ ATIVADO", "gamepad"), remotes("Paz no lar", "PAZ NO LAR COMEÇA AQUI", "house")],
  },
  defaults: {
    cols: 2, rows: 2, slotW: 56, slotD: 28, low: 62, rise: 20, wall: 2.4, straps: false, ghosts: true, team: "", ...PATTERN_DEFAULTS, colorP: "#8F6BE8",
    colorA: "#6C3FD1", colorB: "#FFFFFF", colorC: "#2B1A5A", colorD: "#F2B84B",
  },
  groups: [
    {
      label: "Compartimentos",
      open: true,
      fields: [
        field("cols", "Lado a lado", [1, 3, 1], undefined, { unit: "" }),
        field("rows", "Fileiras", [1, 3, 1], "A de trás é mais alta: dá para ver todos.", { unit: "" }),
        field("slotW", "Largura de cada vão", [38, 80, 1], "Controle comum tem até 50 mm."),
        field("slotD", "Profundidade de cada vão", [18, 45, 1]),
        field("low", "Altura da frente", [45, 110, 1]),
        field("rise", "Quanto cada degrau sobe", [0, 40, 1]),
        { kind: "toggle", key: "straps", label: "Passador para velcro", hint: "Dois rasgos atrás, para prender uma cinta no braço do sofá." },
        { kind: "toggle", key: "ghosts", label: "Mostrar os controles", hint: "Só na tela." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        teamField,
        { kind: "color", key: "colorA", label: "Caixa", hint: "O corpo." },
        { kind: "color", key: "colorB", label: "Letras", hint: "O relevo da frente." },
        { kind: "color", key: "colorC", label: "Base e borda", hint: "Uma faixa embaixo e o contorno do nome." },
        { kind: "color", key: "colorD", label: "Filete", hint: "A moldura da frente." },
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 90 }, objects: remoteText(text, "QUEM ACHOU, GUARDA", "heart"), border: { enabled: false, width: 1.6 } }),
  printNotes: ["A caixa imprime em pé e a frente, deitada, tudo sem suporte: a letra sai nítida e gasta pouca troca de cor.", "Cole a frente no rebaixo que já vem na parede."],
  build(design, params): Built {
    const [cols, rows, sw, sd, w] = [num(params, "cols"), num(params, "rows"), num(params, "slotW"), num(params, "slotD"), num(params, "wall")];
    const [width, depth] = [cols * sw + (cols + 1) * w, rows * sd + (rows + 1) * w];
    const [first, rise] = [num(params, "low"), num(params, "rise")];
    const outline = rr(width, depth, 6);
    const front = depth / 2;
    const at = (r: number, c: number) => ({ x: -width / 2 + w + sw / 2 + c * (sw + w), y: -depth / 2 + w + sd / 2 + r * (sd + w) });
    const cells = Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => ({ r, ...at(r, c) }))).flat();
    const holes = cells.flatMap(({ x, y }) => rr(sw, sd, 3.4, x, y));
    const from = (r: number) => (r === 0 ? outline : intersect(outline, [rect(-width, -depth / 2 + r * (sd + w), width, depth)]));
    const tops = Array.from({ length: rows }, (_, r) => first + r * rise);
    const FLOOR = 2.4;
    const SKIRT = 7;
    const strap = on(params, "straps") ? [-1, 1].map((side) => rect(side * width * 0.3 - 1.6, depth / 2 - w - 0.01, side * width * 0.3 + 1.6, depth / 2 + 1)) : [];
    const body: Slab[] = [
      { part: "Base", color: "c", region: offset(outline, -0.4), z0: 0, z1: 0.4 },
      { part: "Base", color: "c", region: outline, z0: 0.4, z1: FLOOR },
      { part: "Base", color: "c", region: subtract(outline, holes), z0: FLOOR, z1: SKIRT },
    ];
    let z = SKIRT;
    for (let r = 0; r < rows; r++) {
      const region = subtract(from(r), holes);
      const top = tops[r];
      const [s0, s1] = [top - 46, top - 18];
      if (r === rows - 1 && strap.length && s0 > z) body.push({ part: "Caixa", color: "a", region, z0: z, z1: s0 }, { part: "Caixa", color: "a", region: subtract(region, strap), z0: s0, z1: s1 }, { part: "Caixa", color: "a", region, z0: s1, z1: top - 1.6 });
      else body.push({ part: "Caixa", color: "a", region, z0: z, z1: top - 1.6 });
      body.push({ part: "Borda", color: "c", region: subtract(region, r < rows - 1 ? from(r + 1) : []), z0: top - 1.6, z1: top });
      if (r < rows - 1) body.push({ part: "Caixa", color: "a", region: subtract(from(r + 1), holes), z0: top - 1.6, z1: top });
      z = top;
    }
    // ---- Frente ----
    const [mid, tall] = [(SKIRT + first - 1.6) / 2, first - 1.6 - SKIRT];
    const face = rr(width - 13, tall - 3, 3, 0, mid);
    const fit = Math.min(1, (tall - 7) / 48, (width - 20) / 98);
    const sized = transform(designRegion(design), fit, 0, 0, mid);
    const drawn = intersect(sized, offset(face, -1.6));
    const halo = intersect(fillHoles(offset(drawn, 1.4)), offset(face, -1));
    const trim = subtract(ringOf(face, 0, 1), offset(halo, 0.6));
    const print = patternRegion(offset(face, -1.8), params, halo);
    const art: Design = { ...design, objects: design.objects.map((object) => ({ ...object, x: object.x * fit, y: object.y * fit + mid, size: object.size * fit })) };
const PLATE = 1.6;
    const panel: Slab[] = clean([
      ...sheet("Frente", "a", face, 0, PLATE, { edge: 0 }),
      { part: "Filete", color: "d", region: trim, z0: PLATE, z1: PLATE + 0.8 },
      { part: "Estampa", color: "p", region: print, z0: PLATE, z1: PLATE + 0.4 },
      { part: "Contorno", color: "c", region: halo, z0: PLATE, z1: PLATE + 0.6 },
      ...paint("Desenho", drawn, PLATE + 0.6, PLATE + 1.4, art),
    ] as Slab[]);
    // O rebaixo da frente: a parede recua onde a placa entra.
    const SINK = 0.8;
    const pocket = [rect(-face[0].outer.reduce((most, [x]) => Math.max(most, x), 0) - 0.2, -front - 1, face[0].outer.reduce((most, [x]) => Math.max(most, x), 0) + 0.2, -front + SINK)];
    const [cut0, cut1] = [boundsOf(face)!.minY - 0.2, boundsOf(face)!.maxY + 0.2];
    const shell = body.flatMap((slab): Slab[] => {
      const stops = [slab.z0, ...[cut0, cut1].filter((z) => z > slab.z0 + 0.01 && z < slab.z1 - 0.01), slab.z1];
      return stops.slice(0, -1).map((z0, i) => ({ ...slab, z0, z1: stops[i + 1], region: z0 >= cut0 - 0.01 && stops[i + 1] <= cut1 + 0.01 ? subtract(slab.region, pocket) : slab.region }));
    });
    const tallest = tops[rows - 1];
    const ghosts: BuiltObject[] = on(params, "ghosts") ? [{ name: "Controles", lay: { y: 0, z: 0 }, slabs: cells.filter((_, i) => i % 4 !== 2).flatMap(({ x, y, r }, i) => gadget(x + (i % 2 ? 3 : -3), y, Math.min(sw - 12, 40 + (i % 3) * 3), Math.min(sd - 7, 17), FLOOR, tops[r] + 44 + (i % 3) * 9)) }] : [];
    const show = (region: Poly[]) => transform(moved(region, 0, -mid), 1 / fit, 0, 0, 0);
    return {
      objects: [{ name: "Porta-controle", slabs: clean(shell), lay: { y: 0, z: 0 }, print: { layerHeight: 0.24, thinWalls: true } }, { name: "Frente", slabs: panel, shiftZ: front - SINK }],
      ghosts,
      warnings: area(sized) - area(drawn) > 1 ? [CUT] : [],
      ground: 0,
      size: { width, height: tallest, depth: depth + 1.4 },
      flat: [
        { part: "Caixa", color: "a", region: show(rr(width, first, 3, 0, first / 2)), z0: 0, z1: 0.6 },
        { part: "Base", color: "c", region: show([rect(-width / 2 + 0.5, 0.5, width / 2 - 0.5, SKIRT)]), z0: 0.6, z1: 0.8 },
        { part: "Filete", color: "d", region: show(trim), z0: 0.6, z1: 1 },
        { part: "Estampa", color: "p", region: show(print), z0: 0.6, z1: 0.9 },
        { part: "Contorno", color: "c", region: show(halo), z0: 0.6, z1: 1.1 },
        ...paint("Desenho", show(drawn), 1.1, 1.6, design),
      ],
    };
  },
};

// ---- Porta-temperos ----

const SPICES: Record<string, string[]> = {
  "Do dia a dia": ["SAL", "PIMENTA", "ORÉGANO", "ALHO", "PÁPRICA", "COMINHO", "LOURO", "CÚRCUMA"],
  Churrasco: ["SAL GROSSO", "CHIMICHURRI", "PIMENTA", "ALHO", "PÁPRICA", "LEMON", "ERVAS", "FUMAÇA"],
  Doces: ["CANELA", "CRAVO", "BAUNILHA", "CACAU", "NOZ", "ANIS", "COCO", "GENGIBRE"],
  Chás: ["CAMOMILA", "HORTELÃ", "BOLDO", "MATE", "HIBISCO", "CIDREIRA", "PRETO", "VERDE"],
};
const TINTS: SlabColor[] = ["#F3F0E8", "#4A3A2C", "#7C8B4A", "#E9DDB8", "#B8421F", "#A8793A", "#5E7041", "#E0A020"];
const JAR = { pitch: 44, row: 26 };
/** O lugar de cada etiqueta no editor: a fileira de baixo é a da frente. */
const tagSpot = (i: number, cols: number) => ({ x: ((i % cols) - (cols - 1) / 2) * JAR.pitch, y: Math.floor(i / cols) * JAR.row });
const tagsOf = (names: string[], cols = 3): DesignObject[] => names.slice(0, cols).map((name, i) => { const { x, y } = tagSpot(i, cols); return textAt(ANTON, name, x, y, fitText(name, 34, 8.6)); });
/** O título fica no painel de trás, acima dos potes. */
const SIGN = 78;
const isSign = (object: DesignObject) => object.y > SIGN - 32;
const spiceArt = (text: string, names: string[], icon = "chefhat"): DesignObject[] => [textAt(LOBSTER, text, 0, SIGN - 4, fitText(text, 112, 26)), iconAt(icon, 0, SIGN + 16, 17), ...tagsOf(names)];

export const spiceRack: StudioModel = {
  label: "Porta-temperos com etiqueta",
  summary: "Lugar para os potes de tempero, com uma etiqueta na frente de cada um e um painel com o nome atrás.",
  formats: null,
  usesBorder: false,
  styled: false,
  elevation: 0.32,
  azimuth: -0.42,
  canvas: 200,
  presets: { size: 180, keep: () => false, own: Object.entries(SPICES).map(([label, names]) => ({ key: label, label, objects: ({ text }) => spiceArt(text, names, label === "Chás" ? "leaf" : label === "Doces" ? "heart" : label === "Churrasco" ? "burst" : "chefhat") })) },
  defaults: {
    cols: 3, rows: 1, jar: 44, nest: 9, step: 24, tag: "rounded", sign: "arch", ghosts: true,
    colorA: "#F4EFE6", colorB: "#2B2B30", colorC: "#FFFFFF", colorD: "#6E8B5B",
  },
  groups: [
    {
      label: "Potes",
      open: true,
      fields: [
        field("jar", "Diâmetro do pote", [34, 58, 0.5], "Meça o fundo do pote. A folga de 1 mm já entra na conta."),
        field("cols", "Potes por fileira", [2, 4, 1], undefined, { unit: "" }),
        field("rows", "Degraus", [1, 3, 1], "Com mais de um, os potes da frente cobrem as etiquetas de trás.", { unit: "" }),
        field("nest", "Quanto o pote entra", [4, 14, 0.5]),
        field("step", "Altura do degrau", [20, 40, 1]),
        { kind: "toggle", key: "ghosts", label: "Mostrar os potes", hint: "Só na tela." },
      ],
    },
    {
      label: "Etiquetas e cores",
      open: true,
      fields: [
        choice("sign", "Painel de trás", { arch: "Arco", house: "Casinha", rounded: "Reto", cloud: "Nuvem", none: "Sem painel" }),
        choice("tag", "Formato da etiqueta", { rounded: "Reta", ticket: "Bilhete", pill: "Comprimido" }),
        moods(["colorA", "colorB", "colorC", "colorD"], {
          Clara: ["#F4EFE6", "#2B2B30", "#FFFFFF", "#6E8B5B"], Preta: ["#26262B", "#26262B", "#F2ECDD", "#C99A4B"], Terracota: ["#C8694A", "#5A2A1B", "#FFF3E4", "#F0C48A"], Sálvia: ["#A9BC9C", "#33472E", "#FFFDF5", "#4F6B46"], Madeira: ["#B98352", "#4A2E18", "#FBF0DC", "#5E3A1F"],
        }),
        { kind: "color", key: "colorA", label: "Escadinha", hint: "O corpo." },
        { kind: "color", key: "colorC", label: "Etiqueta", hint: "O fundo do nome." },
        { kind: "color", key: "colorB", label: "Letras", hint: "O nome do tempero." },
        { kind: "color", key: "colorD", label: "Filete e bordas", hint: "O fio da etiqueta e a beirada dos degraus." },
      ],
    },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 100 }, objects: spiceArt(text, SPICES["Do dia a dia"]), border: { enabled: false, width: 1.6 } }),
  printNotes: ["A escadinha imprime em pé; painel e etiquetas, deitados: a letra pequena sai nítida.", "Cole o painel atrás e cada etiqueta no rebaixo da frente. Trocou o tempero? Imprima só a etiqueta nova.", "Use 10% de enchimento na escadinha."],
  build(design, params): Built {
    const [cols, rows, step] = [num(params, "cols"), num(params, "rows"), num(params, "step")];
    const jar = num(params, "jar") + 1;
    const pitch = Math.max(jar + 4, 40);
    const [width, depth] = [cols * pitch + 6, rows * (jar + 5) + 3];
    const outline = rr(width, depth, 5);
    const from = (r: number) => (r === 0 ? outline : intersect(outline, [rect(-width, -depth / 2 + r * (jar + 5), width, depth)]));
    const spot = (r: number, c: number) => ({ x: (c - (cols - 1) / 2) * pitch, y: -depth / 2 + 3 + jar / 2 + r * (jar + 5) });
    const nest = Math.min(num(params, "nest"), step - 4);
    // Cada etiqueta do editor vai para o pote dela.
    const kx = pitch / JAR.pitch;
    const tagW = Math.min(pitch - 4, 40 * kx);
    const tagH = Math.min(step - 7, 15);
    const label = params.tag === "ticket" ? plateOutline("ticket", tagW, tagH) : rr(tagW, tagH, params.tag === "pill" ? tagH / 2 - 0.05 : 2.4);
    const TAG = 1.6;
    const SINK = 0.8;
    const signed = params.sign !== "none";
    const tags = Array.from({ length: rows * cols }, (_, i) => {
      const [r, c] = [Math.floor(i / cols), i % cols];
      const home = { x: (c - (cols - 1) / 2) * JAR.pitch, y: r * JAR.row };
      const own = only(design, (object) => !(signed && isSign(object)) && Math.abs(object.x - home.x) <= JAR.pitch / 2 && Math.abs(object.y - home.y) <= JAR.row / 2);
      const at = { x: spot(r, c).x, y: r * step + step / 2 };
      const local = slid(own, -home.x, -home.y);
      const drawn = intersect(designRegion(local), offset(label, -1.4));
      return { r, c, home, at, local, drawn, names: own.objects.length };
    });
    const pockets = (r: number) => tags.filter((tag) => tag.r === r).flatMap(({ at }) => moved(offset(label, 0.2), at.x, at.y));
    const body: Slab[] = [];
    for (let r = 0; r < rows; r++) {
      const [z0, z1] = [r * step, (r + 1) * step];
      const front = -depth / 2 + r * (jar + 5);
      const region = from(r);
      // A parede da frente é uma placa em pé com o rebaixo das etiquetas; o resto recua esse tanto.
      const strip = [rect(-width / 2 + 5.5, front - 0.01, width / 2 - 5.5, front + SINK)];
      const solid = subtract(region, strip);
      const wells = Array.from({ length: cols }, (_, c) => { const { x, y } = spot(r, c); return circle(jar, x, y); }).flat();
      const next = r < rows - 1 ? from(r + 1) : [];
      const lip = subtract(ringOf(offset(wells, 1.4), 0, 1.2), next);
      if (r === 0) body.push({ part: "Escadinha", color: "a", region: offset(solid, -0.3), z0: 0, z1: 0.4 });
      body.push(
        { part: "Escadinha", color: "a", region: solid, z0: r === 0 ? 0.4 : z0, z1: z1 - nest },
        { part: "Escadinha", color: "a", region: subtract(solid, wells), z0: z1 - nest, z1 },
        { part: "Aros", color: "d", region: subtract(lip, strip), z0: z1, z1: z1 + 0.6 },
        ...upright([{ part: "Escadinha", color: "a", region: subtract([rect(-width / 2 + 5.4, z0, width / 2 - 5.4, z1)], pockets(r)), z0: -0.1, z1: SINK }], -front - SINK),
      );
    }
    const line = ringOf(offset(label, -0.7), 0, 0.5);
    const tagSlabs = ({ local, drawn }: (typeof tags)[number]): Slab[] => clean([
      { part: "Etiqueta", color: "c", region: label, z0: 0, z1: TAG },
      { part: "Filete", color: "d", region: subtract(line, offset(drawn, 0.4)), z0: TAG, z1: TAG + 0.4 },
      ...paint("Nome", drawn, TAG, TAG + 0.6, local),
    ] as Slab[]);
    const jars: Slab[] = tags.flatMap(({ r, c }, i): Slab[] => {
      const { x, y } = spot(r, c);
      const z = (r + 1) * step - nest;
      const d = jar - 1.4;
      return [
        { part: "Tempero", color: TINTS[i % TINTS.length], region: circle(d, x, y), z0: z, z1: z + 52 },
        { part: "Vidro", color: "#E4EEF0", region: circle(d, x, y), z0: z + 52, z1: z + 64 },
        { part: "Vidro", color: "#E4EEF0", region: circle(d * 0.86, x, y), z0: z + 64, z1: z + 68 },
        { part: "Tampa", color: "#2A2A2F", region: circle(d * 0.92, x, y), z0: z + 68, z1: z + 82 },
      ];
    });
    // ---- Painel ----
    const P = 3.6;
    const top = rows * step + 73 + 46;
    const panel = signed ? unite(moved(plateOutline(String(params.sign), width, 92), 0, top - 46), [rect(-width / 2 + 0.6, 0, width / 2 - 0.6, top - 60)]) : [];
    const signArt = slid(only(design, isSign), 0, top - 25 - SIGN);
    const signAll = designRegion(signArt);
    const signDrawn = intersect(signAll, offset(panel, -2));
    const signTrim = subtract(ringOf(offset(panel, -2.4), 0, 1), offset(signDrawn, 0.8));
    const board: BuiltObject[] = signed ? [{ name: "Painel", shiftZ: -depth / 2 - P, slabs: clean([
      ...sheet("Painel", "a", panel, 0, P),
      { part: "Filete do painel", color: "d", region: signTrim, z0: P, z1: P + 0.6 },
      ...paint("Título", signDrawn, P, P + 1.2, signArt).map((slab): Slab => (slab.color === "b" ? { ...slab, color: "d" } : slab)),
    ] as Slab[]) }] : [];
    const k = 1 / kx;
    const plates = tags.flatMap((tag, i): BuiltObject[] => tag.drawn.length ? [{ name: `Etiqueta ${i + 1}`, slabs: tagSlabs(tag).map((slab) => ({ ...slab, region: moved(slab.region, tag.at.x, tag.at.y) })), shiftZ: depth / 2 - tag.r * (jar + 5) - SINK }] : []);
    return {
      objects: [{ name: "Escadinha", slabs: clean(body), lay: { y: 0, z: 0 }, print: { layerHeight: 0.24 } }, ...board, ...plates],
      ghosts: on(params, "ghosts") ? [{ name: "Potes", slabs: jars, lay: { y: 0, z: 0 } }] : [],
      warnings: design.objects.some((object) => object.x < -cols * JAR.pitch / 2 || object.x > cols * JAR.pitch / 2 || (object.y > rows * JAR.row - JAR.row / 2 && !(signed && isSign(object)))) ? ["Há etiqueta sem pote. Aumente os potes por fileira ou os degraus, ou mova o nome no editor."] : [],
      ground: 0,
      size: { width, height: signed ? top : rows * step, depth: depth + (signed ? P : 0) },
      notes: [`${plates.length} etiquetas e ${rows * cols} potes.`],
      flat: [
        ...Array.from({ length: rows }, (_, r): Slab => ({ part: "Escadinha", color: "a", region: rr(cols * JAR.pitch + 4, JAR.row - 0.8, 2, 0, r * JAR.row), z0: 0, z1: 0.6 })),
        ...(signed ? board[0].slabs.map((slab): Slab => ({ ...slab, region: moved(intersect(slab.region, [rect(-400, top - 62, 400, top + 9)]), 0, SIGN + 25 - top), z0: slab.z0 * 0.2, z1: slab.z1 * 0.2 + (slab.part === "Painel" ? 0 : 0.6) })) : []),
        ...tags.flatMap(({ home, drawn, local }): Slab[] => [
          { part: "Etiqueta", color: "c", region: moved(transform(label, k, 0, 0, 0), home.x, home.y), z0: 0.6, z1: 1 },
          { part: "Filete", color: "d", region: moved(transform(line, k, 0, 0, 0), home.x, home.y), z0: 1, z1: 1.2 },
          ...paint("Nome", moved(drawn, home.x, home.y), 1.2, 1.6, slid(local, home.x, home.y)),
        ]),
      ],
    };
  },
};

// ---- Prateleira ----

const SHELF = { w: 170, h: 118, y: -34 };
const shelfArt = (text: string, icons: string[]): DesignObject[] => [textAt(LOBSTER, text, 0, 6, fitText(text, 100, 40)), iconAt(icons[0], -26, 36, 15, 12), iconAt(icons[1], 10, 40, 11, -12), iconAt(icons[2] ?? icons[1], 50, 26, 10, 10)];
const shelfSet = (label: string, icons: string[]): DesignPreset => ({ key: label, label, objects: ({ text }) => shelfArt(text, icons) });
const HANGERS = { none: "Nada", drops: "Gotas", hearts: "Corações", stars: "Estrelas", moons: "Luas" } as const;

export const cloudShelf: StudioModel = {
  label: "Prateleira nuvem infantil",
  summary: "Prateleira de parede em forma de nuvem com o nome, ganchinhos embaixo e mãos-francesas que encaixam.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.24,
  azimuth: -0.42,
  canvas: 200,
  presets: { size: 130, keep: () => false, own: [shelfSet("Estrelas", ["star", "star", "star"]), shelfSet("Lua e estrelas", ["moon", "star", "sparkle"]), shelfSet("Corações", ["heart", "heart", "heart"]), shelfSet("Borboletas", ["butterfly", "flower", "butterfly"]), shelfSet("Espaço", ["rocket", "star", "planet"]), shelfSet("Balões", ["balloon", "star", "balloon"]), shelfSet("Coroa", ["crown", "sparkle", "heart"])] },
  defaults: {
    plate: "cloud", width: 174, deep: 78, hooks: "drops", rail: true, toys: true, ...PATTERN_DEFAULTS,
    colorA: "#FFFFFF", colorB: "#4E8CC9", colorC: "#BFE0F7", colorD: "#F4C64F",
  },
  groups: [
    {
      label: "Prateleira",
      open: true,
      fields: [
        plateField(["cloud", "house", "arch", "rounded"], [100, 62]),
        field("width", "Largura", [130, 250, 1]),
        field("deep", "Profundidade", [50, 110, 1]),
        choice("hooks", "Pinos embaixo", HANGERS, { hint: "Três pinos para mochila leve, tiara ou colar. A figura é a ponta do pino." }),
        { kind: "toggle", key: "rail", label: "Beirada", hint: "Uma borda baixa que não deixa os brinquedos escorregarem." },
        { kind: "toggle", key: "toys", label: "Mostrar os brinquedos", hint: "Só na tela." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD"], {
          Céu: ["#FFFFFF", "#4E8CC9", "#BFE0F7", "#F4C64F"], Rosa: ["#FFFFFF", "#D9628A", "#F9CFDC", "#F4C64F"], Lilás: ["#F6F0FF", "#7E57C2", "#D7C5F3", "#F3B6CF"], Sálvia: ["#FFFBF2", "#5E7F5A", "#C5D6BC", "#D9A860"], Noite: ["#2D3765", "#FFE08A", "#465290", "#FFE08A"],
        }),
        { kind: "color", key: "colorA", label: "Nuvem", hint: "A placa da parede." },
        { kind: "color", key: "colorB", label: "Nome", hint: "As letras." },
        { kind: "color", key: "colorC", label: "Prateleira", hint: "A tábua, os apoios e o contorno do nome." },
        { kind: "color", key: "colorD", label: "Figuras", hint: "Estrelas, filete e pontas dos pinos." },
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 120 }, objects: shelfArt(text, ["moon", "star", "star"]), border: { enabled: false, width: 1.6 } }),
  printNotes: ["Todas as partes imprimem deitadas e sem suporte. A tábua e os apoios passam pelos rasgos da placa: cole com epóxi.", "Prenda com dois parafusos e bucha. É para brinquedo leve: não passe de 1 kg e não ponha em cima do berço.", "Use 4 paredes e 25% de enchimento."],
  build(design, params): Built {
    const scale = num(params, "width") / SHELF.w;
    const s = (region: Poly[]) => transform(region, scale, 0, 0, 0);
    const outline = plateOutline(String(params.plate), SHELF.w, SHELF.h);
    const T = 5;
    const B = 4;
    const all = designRegion(design);
    const isText = (object: DesignObject) => object.kind === "text";
    const kept = intersect(all, offset(outline, -1.4));
    const names = intersect(designRegion(only(design, isText)), kept);
    const halo = intersect(fillHoles(offset(names, 2)), offset(outline, -0.8));
    const figures = subtract(kept, names);
    const trim = subtract(ringOf(offset(outline, -2.6), 0, 1), offset(unite(halo, figures), 0.8));
    const print = patternRegion(offset(outline, -4.6), params, unite(halo, figures));
    // Rasgos: a tábua entra com três linguetas e cada apoio com uma.
    const shelfY = SHELF.y * scale;
    const half = (boundsOf(intersect(outline, [rect(-200, SHELF.y - 4, 200, SHELF.y + 4)]))!.maxX - 5) * scale;
    const tongue = [-0.62, 0, 0.62].map((x) => ({ x: x * half, w: 24 }));
    const armX = half * 0.36;
    const armTall = 21;
    const slots = [
      ...tongue.map(({ x, w }) => rect(x - w / 2 - 0.15, shelfY - 0.15, x + w / 2 + 0.15, shelfY + B + 0.15)),
      ...[-1, 1].map((side) => rect(side * armX - B / 2 - 0.15, shelfY - armTall + 2 - 0.15, side * armX + B / 2 + 0.15, shelfY - 4 + 0.15)),
    ];
    const hooked = params.hooks !== "none";
    const low = boundsOf(outline)!.minY * scale;
    const pegs = hooked ? [-0.78, 0, 0.78].map((x) => ({ x: x * half, y: Math.max(shelfY - 13, low + 12) })) : [];
    const PEG = 7;
    const sockets = pegs.flatMap(({ x, y }) => circle(PEG + 0.3, x, y));
    const holes = [-1, 1].map((side): [number, number] => [side * half * 0.62, shelfY + 26 * scale]);
    const cuts = keyholes(holes, T);
    const art = { ...design, objects: design.objects.map((object) => ({ ...object, x: object.x * scale, y: object.y * scale, size: object.size * scale })) };
    const drilled = subtract(s(outline), unite(slots, sockets));
    const levels = [...new Set([0, 0.4, ...cuts.flatMap(({ from, to }) => [from, to]), T - 0.4, T])].filter((z) => z >= 0 && z <= T).sort((a, b) => a - b);
    const plate = clean([
      ...levels.slice(0, -1).map((z0, i): Slab => { const z1 = levels[i + 1]; const open = cuts.filter(({ from, to }) => from < z1 - 0.01 && to > z0 + 0.01).flatMap(({ region }) => region); return { part: "Placa", color: "a", region: subtract(z0 === 0 ? offset(drilled, -0.3) : z1 === T ? offset(drilled, -0.4) : drilled, open), z0, z1 }; }),
      { part: "Estampa", color: "p", region: subtract(s(print), offset(unite(slots, sockets), 0.6)), z0: T, z1: T + 0.4 },
      { part: "Filete", color: "d", region: subtract(s(trim), offset(unite(slots, sockets), 0.6)), z0: T, z1: T + 0.6 },
      { part: "Contorno", color: "c", region: subtract(s(halo), offset(slots, 0.4)), z0: T, z1: T + 0.8 },
      ...paint("Nome", subtract(s(names), offset(slots, 0.4)), T + 0.8, T + 1.8, only(art, isText)),
      ...paint("Figuras", subtract(s(figures), offset(slots, 0.4)), T, T + 1.2, only(art, (object) => !isText(object))).map((slab): Slab => (slab.color === "b" ? { ...slab, color: "d" } : slab)),
    ]);
    // ---- Tábua ----
    const D = num(params, "deep");
    const lobes = params.plate === "cloud" ? union([rr(half * 2 - 8, D - 22, 10, 0, 4), ...Array.from({ length: 5 }, (_, i) => circle([28, 34, 40, 34, 28][i] * (half / 80), (i - 2) * half * 0.41, -D / 2 + [20, 17, 19, 17, 20][i] * (half / 80))).flat()].flat()) : rr(half * 2, D, 12);
    const back = D / 2;
    const shaped = unite(intersect(offset(offset(unite(lobes, [rect(-half, back - 30, half, back)]), 7), -7), [rect(-half, -400, half, back)]), [rect(-half, back - 14, half, back)]);
    const front = boundsOf(shaped)!.minY;
    const board = unite(shaped, tongue.map(({ x, w }) => rect(x - w / 2, back - 1, x + w / 2, back + T)));
    const lip = on(params, "rail") ? intersect(ringOf(offset(shaped, -0.01), 0, 2.4), [rect(-half - 1, front - 1, half + 1, back - 1)]) : [];
    const armSlots = [-1, 1].map((side) => rect(side * armX - B / 2 - 0.15, back - 34, side * armX + B / 2 + 0.15, back - 8));
    const shelf = clean([
      { part: "Tábua", color: "c", region: subtract(offset(board, -0.3), armSlots), z0: 0, z1: 0.4 },
      { part: "Tábua", color: "c", region: subtract(board, armSlots), z0: 0.4, z1: 1.6 },
      { part: "Tábua", color: "c", region: board, z0: 1.6, z1: B },
      { part: "Beirada", color: "a", region: lip, z0: B, z1: B + 5 },
    ] as Slab[]);
    // ---- Apoios ---- de lado: x é a profundidade a partir da placa, y a altura.
    const reach = Math.min(D - 12, 52);
    const bow: [number, number][] = Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * (Math.PI / 2); return [reach * Math.cos(a) ** 0.9, -3 - (armTall - 1) * Math.sin(a)]; });
    const arm = unite([normalize([[0, 0], [reach, 0], ...bow])], [rect(8.2, -0.5, 33.8, 1.4), rect(-T, -armTall + 2, 1, -4)]);
    const armHole = circle(9, 11, -9.6);
    const support = (side: number): BuiltObject => ({
      name: side < 0 ? "Apoio esquerdo" : "Apoio direito",
      turn: -90,
      shiftX: side * armX + B / 2,
      shiftZ: T,
      slabs: clean([{ part: "Apoio", color: "c", region: moved(subtract(arm, armHole), 0, shelfY), z0: 0, z1: B }]),
    });
    const tip = params.hooks === "drops" ? "drop" : params.hooks === "hearts" ? "heart" : params.hooks === "stars" ? "star" : "moon";
    const tipShape = hooked ? (() => { const raw = designRegion({ ...design, objects: [iconAt(tip, 0, 0, 17)] }); return soft(raw, 1); })() : [];
    // Pino impresso em pé, com a figura na mesa.
    const pins = pegs.map(({ x, y }, i): BuiltObject => ({
      name: `Pino ${i + 1}`,
      faceDown: true,
      shiftX: x,
      shiftZ: T + 26,
      slabs: clean([
        { part: "Ponta", color: "d", region: mirror(offset(tipShape, -0.3)), z0: 0, z1: 0.4 },
        { part: "Ponta", color: "d", region: mirror(tipShape), z0: 0.4, z1: 4 },
        { part: "Pino", color: "d", region: circle(PEG), z0: 4, z1: 26 + T - 0.4 },
      ].map((slab) => ({ ...slab, region: moved(slab.region, 0, y) })) as Slab[]),
    }));
    const ghosts: BuiltObject[] = on(params, "toys") ? [{ name: "Brinquedos", slabs: [
      { part: "Bloco", color: "#F08A5D", region: rr(17, 17, 1.6, -half * 0.78, shelfY + B + 8.5), z0: 36, z1: 53 },
      { part: "Letra", color: "#FFFFFF", region: transform(designRegion({ ...design, objects: [iconAt("star", 0, 0, 10)] }), 1, 0, -half * 0.78, shelfY + B + 8.5), z0: 53, z1: 53.5 },
      { part: "Bloco", color: "#6AB187", region: rr(14, 14, 1.6, -half * 0.52, shelfY + B + 7), z0: 40, z1: 54 },
      ...Array.from({ length: 12 }, (_, i): Slab => { const [a, b] = [i, i + 1].map((k) => -Math.cos((k / 12) * Math.PI)); return { part: "Bola", color: "#E9C46A", region: circle(18 * Math.sqrt(1 - ((a + b) / 2) ** 2), half * 0.7, shelfY + B + 9), z0: 46 + a * 9, z1: 46 + b * 9 }; }),
    ] as Slab[] }] : [];
    const box = boundsOf(s(outline))!;
    return {
      objects: [{ name: "Placa", slabs: plate }, { name: "Tábua", slabs: shelf, lay: { y: shelfY, z: T + back } }, support(-1), support(1), ...pins],
      ghosts,
      warnings: area(all) - area(kept) > 1 ? [CUT] : [],
      ground: box.minY,
      size: { width: box.maxX - box.minX, height: box.maxY - box.minY, depth: T + back - front },
      flat: [...plate.map((slab) => ({ ...slab, region: transform(slab.region, 1 / scale, 0, 0, 0) })), { part: "Tábua", color: "c", region: transform([rect(-half, shelfY, half, shelfY + B)], 1 / scale, 0, 0, 0), z0: T, z1: T + 2 }],
    };
  },
};

// ---- Porta-papel ----

const ROLL_CREST: CrestSpot = { xs: [0], y: 44, width: 40, height: 40, inside: (object) => object.kind !== "text" };
const roll = (label: string, icon: string, big: string, small: string): DesignPreset => ({ key: label, label, objects: ({ text }) => rollText(text, icon, big, small) });
const rollText = (text: string, icon: string, big: string, small: string): DesignObject[] => [iconAt(icon, 0, 53, 19), textAt(LOBSTER, big || text, 0, 27, fitText(big || text, 122, 27)), textAt(ANTON, small, 0, 6, fitText(small, 122, 9))];

export const paperHolder: StudioModel = {
  label: "Porta-papel divertido",
  summary: "Suporte de papel higiênico para a parede, com frase, nome ou escudo em cima do rolo.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.12,
  azimuth: -0.5,
  canvas: 180,
  crest: ROLL_CREST,
  presets: {
    size: 130,
    keep: () => false,
    own: [
      roll("O trono", "crown", "O Trono", "SENTE-SE, VOSSA MAJESTADE"),
      roll("Trono de alguém", "crown", "", "ESTE TRONO TEM DONO"),
      roll("Escritório", "wifi", "Escritório", "REUNIÃO RÁPIDA, EU JURO"),
      roll("Leia o rolo", "book", "Boa leitura", "O CELULAR TAMBÉM DESCANSA"),
      roll("Acabou, repõe", "heart", "Acabou? Repõe!", "O PRÓXIMO AGRADECE"),
      roll("Pensamentos", "sparkle", "Sala de ideias", "AS MELHORES NASCEM AQUI"),
      roll("Jogo", "ball", "Vestiário", "INTERVALO DE 15 MINUTOS"),
      roll("Gamer", "gamepad", "Fase final", "SALVE ANTES DE SAIR"),
    ],
  },
  defaults: {
    plate: "arch", width: 150, side: "right", wide: 104, depth: 5, trim: true, ghost: true, team: "", ...PATTERN_DEFAULTS,
    colorA: "#2F3E5C", colorB: "#FFFFFF", colorC: "#F2B84B", colorD: "#F2B84B",
  },
  groups: [
    {
      label: "Suporte",
      open: true,
      fields: [
        plateField(["arch", "rounded", "house", "cloud"], [90, 90]),
        choice("side", "O rolo entra por", { right: "Direita", left: "Esquerda" }),
        field("width", "Largura da placa", [120, 200, 1]),
        field("wide", "Largura do rolo", [92, 130, 1], "Rolo comum tem 100 mm. O braço já leva folga."),
        { kind: "toggle", key: "trim", label: "Filete na borda" },
        { kind: "toggle", key: "ghost", label: "Mostrar o rolo", hint: "Só na tela." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        teamField,
        { kind: "color", key: "colorA", label: "Placa", hint: "O fundo da frase." },
        { kind: "color", key: "colorB", label: "Letras", hint: "A frase e a figura." },
        { kind: "color", key: "colorC", label: "Filete", hint: "A linha da borda." },
        { kind: "color", key: "colorD", label: "Braço", hint: "Onde o rolo gira." },
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 120 }, objects: rollText(text, "crown", "O Trono", "SENTE-SE, VOSSA MAJESTADE"), border: { enabled: false, width: 1.6 } }),
  printNotes: ["Placa e braço imprimem deitados, sem suporte. O braço atravessa a placa e trava por trás: passe cola no encaixe antes de parafusar.", "Prenda com dois parafusos de até 4,5 mm. Use 4 paredes no braço."],
  build(design, params): Built {
    const [W0, H0] = [150, 150];
    const scale = num(params, "width") / W0;
    const s = (region: Poly[]) => transform(region, scale, 0, 0, 0);
    const side = params.side === "left" ? -1 : 1;
    const outline = plateOutline(String(params.plate), W0, H0);
    const T = num(params, "depth");
    const B = 14;
    const reach = 68;
    const long = num(params, "wide") + 12;
    const armY = -50 * scale;
    // Braço visto de cima: sai da parede, vira e corre na frente dela, com a ponta levantada.
    const rootX = -side * (long / 2 + 3);
    const slot = [rect(rootX - 8.15, armY - B / 2 - 0.15, rootX + 8.15, armY + B / 2 + 0.15)];
    const lockRoom = [rect(rootX - 11.2, armY - B / 2 - 0.2, rootX + 11.2, armY + B / 2 + 0.2)];
    const all = designRegion(design);
    const free = subtract(offset(outline, on(params, "trim") ? -4.4 : -1.6), [rect(-200, -200, 200, -8)]);
    const kept = intersect(all, free);
    const trim = on(params, "trim") ? ringOf(offset(outline, -2.4), 0, 1) : [];
    const screws = screwHoles([[side * 30 * scale, -36 * scale], [side * 48 * scale, -36 * scale]], T);
    const print = patternRegion(offset(outline, -4.6), params, offset(kept, 1));
    const whole = s(outline);
    const levels = [...new Set([0, 0.4, 2.4, ...screws.flatMap(({ from, to }) => [from, to]), T - 0.4, T])].filter((z) => z >= 0 && z <= T).sort((a, b) => a - b);
    const plate = clean([
      ...levels.slice(0, -1).map((z0, i): Slab => {
        const z1 = levels[i + 1];
        const open = [...screws.filter(({ from, to }) => from < z1 - 0.01 && to > z0 + 0.01).flatMap(({ region }) => region), ...(z1 <= 2.4 ? lockRoom : slot)];
        return { part: "Placa", color: "a", region: subtract(z0 === 0 ? offset(whole, -0.3) : z1 === T ? offset(whole, -0.4) : whole, union(open)), z0, z1 };
      }),
      { part: "Estampa", color: "p", region: subtract(s(print), offset(union([...slot, ...screws.flatMap(({ region }) => region)]), 1)), z0: T, z1: T + 0.4 },
      { part: "Filete", color: "c", region: subtract(s(trim), offset(slot, 0.6)), z0: T, z1: T + 0.8 },
      ...paint("Desenho", s(kept), T, T + 1.2, { ...design, objects: design.objects.map((object) => ({ ...object, x: object.x * scale, y: object.y * scale, size: object.size * scale })) }),
    ]);
    // Em planta: x ao longo da parede, y para fora dela. A trava alargada fica atrás da placa.
    const thick = 13;
        const tipX = rootX + side * (long + 6);
    const lo = (a: number, b: number) => [Math.min(a, b), Math.max(a, b)] as const;
    const [ax, bx] = lo(rootX - side * 8, rootX + side * (8 - 16 + thick + 3));
    const [cx, dx] = lo(rootX - side * 8, tipX);
    const plan0 = union([
      rect(rootX - 11, 0.1, rootX + 11, 2.3),
      rect(rootX - 8, 0.1, rootX + 8, T + 2),
      rect(ax, T, bx, reach),
      ...rr(dx - cx, thick, 6.4, (cx + dx) / 2, reach - thick / 2),
      ...circle(thick + 7, tipX - side * 5, reach - thick / 2 + 1.6),
    ]);
    const arm = offset(offset(plan0, 6), -6);
    // A curva de dentro é suave, mas nada passa da placa para trás.
    const shaped = unite(plan0, intersect(arm, [rect(-300, T + 0.4, 300, 300)]));
    const bevel = (z: number) => Math.max(0, 2.4 - Math.sqrt(Math.max(0, 2.4 ** 2 - Math.max(0, z - (B - 2.4)) ** 2)));
    const out = intersect(shaped, [rect(-300, T + 1, 300, 300)]);
    const root = subtract(shaped, out);
    const armSlabs: Slab[] = clean([
      { part: "Braço", color: "d", region: root, z0: 0, z1: B },
      { part: "Braço", color: "d", region: offset(out, -0.4), z0: 0, z1: 0.4 },
      { part: "Braço", color: "d", region: out, z0: 0.4, z1: B - 2.4 },
      ...Array.from({ length: 8 }, (_, i): Slab => ({ part: "Braço", color: "d", region: offset(out, -bevel(B - 2.4 + ((i + 0.5) * 2.4) / 8)), z0: B - 2.4 + (i * 2.4) / 8, z1: B - 2.4 + ((i + 1) * 2.4) / 8 })),
    ] as Slab[]);
    const flipY = (region: Poly[]) => region.map((poly) => normalize(poly.outer.map(([x, y]): [number, number] => [x, -y]), poly.holes.map((hole) => hole.map(([x, y]): [number, number] => [x, -y]))));
    // O rolo: papel, tubo e a ponta que cai na frente.
    const R = 50;
    const rollX = rootX + side * (long / 2 + 6);
    const cz = reach - thick / 2;
    const cyl = (outer: number, inner: number, a: number, b: number, color: SlabColor): Slab => ({ part: `Rolo ${color}`, color, region: subtract(circle(outer * 2, 0, 0), circle(inner * 2, 0, 0)), z0: a, z1: b });
    const w = num(params, "wide");
    const sheets: Slab[] = [cyl(R, 21, 0, w, "#FBFAF7"), cyl(21, 19.6, -0.2, w + 0.2, "#C9A67E"), { part: "Folha", color: "#FFFFFF", region: [rect(-R - 0.1, -R - 26, -R + 0.6, 0)], z0: 0.4, z1: w - 0.4 }];
    const paper: BuiltObject[] = on(params, "ghost") ? [{
      name: "Rolo", turn: 90, shiftX: rollX - w / 2, shiftZ: cz,
      slabs: sheets.map((slab) => ({ ...slab, region: moved(slab.region, 0, armY - 12) })),
    }] : [];
    const box = boundsOf(whole)!;
    return {
      objects: [{ name: "Placa", slabs: plate }, { name: "Braço", slabs: armSlabs.map((slab) => ({ ...slab, region: flipY(slab.region) })), lay: { y: armY - B / 2, z: 0 } }],
      ghosts: paper,
      warnings: area(all) - area(kept) > 1 ? [CUT] : [],
      ground: box.minY,
      size: { width: Math.max(box.maxX, tipX, -tipX) - Math.min(box.minX, tipX), height: box.maxY - box.minY, depth: reach },
      flat: plate.map((slab) => ({ ...slab, region: transform(slab.region, 1 / scale, 0, 0, 0) })),
    };
  },
};
