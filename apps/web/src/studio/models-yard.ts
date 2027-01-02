/** Jardim e aquário: vaso de rede, clipe de planta, sementeira, mangueira, tutor de tomate, gotejador de PET, ferramentas e estação de mudas. */
import { rr, soft } from "./bits";
import { crisp, filled, RAINY, sideways } from "./daily-bits";
import { designRegion } from "./design";
import { boundsOf, intersect, normalize, offset, rect, strokeLines, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { circle, clean, EMPTY, field, inlaidFace, mirror, moods, NO_SUPPORT, num, on, patternGroup, PATTERN_DEFAULTS, type Built, type BuiltObject, type Params, type Slab, type StudioModel } from "./model-kit";
import { bar, BIG, box, flat, ghostField, HEAVY, holes, hoop, INKS, prop, rooted, wall, WALL_NOTE, type Face } from "./makers";
import { named, printOn } from "./models-class";
import { color, cutWarning, pair, standing, turnedPart } from "./models-school";
import { plateOutline } from "./plates";
import { BASE, noBorder } from "./school-bits";
import { renameBeside } from "./snug";

const GREENS: [string, string][] = [["Só o nome", ""], ["Folha", "leaf"], ["Flor", "flower"], ["Sol", "sun"], ["Gota", "drop"], ["Coração", "heart"], ["Borboleta", "butterfly"]];
const leafText = (value: string, icon: string) => pair(value, icon, 0, 54, 13, 13);
/** Folhagem de tela, de `n` folhas em volta de um ponto. */
const sprout = (name: string, x: number, y: number, z: number, high: number, n = 5): BuiltObject => ({ name, lay: { y: z, z: -y }, shiftX: x, slabs: [turnedPart("Caule", "#5E9A4A", standing([[0, 1.3], [high, 0.8]], 10)), ...clean(Array.from({ length: n }, (_, i): Slab => { const a = (i * 137 * Math.PI) / 180; const r = high * 0.22; return { part: `Folha ${i % 2}`, color: i % 2 ? "#6BB356" : "#4F8A4C", region: transform([normalize(Array.from({ length: 16 }, (_, k): Point => { const t = (k / 16) * Math.PI * 2; return [r * (1 + Math.cos(t)) * 0.5, Math.sin(t) * r * 0.26 * (1 + 0.3 * Math.cos(t))]; }))], 1, (a * 180) / Math.PI, 0, 0), z0: high * (0.45 + (i / n) * 0.5), z1: high * (0.45 + (i / n) * 0.5) + 1.2 }; }))] });

/** Peça que imprime com a face escrita na mesa: aba com o nome e o resto que sobe dela. */
function facedown(spec: Pick<StudioModel, "label" | "summary" | "defaults" | "printNotes" | "elevation" | "azimuth"> & {
  piece: string; tint: string; fields: StudioModel["groups"][number]["fields"]; measures: StudioModel["groups"][number]["fields"];
  /** O contorno da face, o que a atravessa, o lugar do nome e o que nasce acima dela. */
  plan: (params: Params) => { face: Poly[]; gone: Poly[]; room: [number, number, number, number]; slabs: Slab[]; high: number; ghosts?: BuiltObject[] };
}): StudioModel {
  const [a, b, , p] = INKS[spec.tint];
  const tones = Object.fromEntries(Object.entries(INKS).map(([key, [one, two, , four]]) => [key, [one, two, four]]));
  return {
    ...BASE, label: spec.label, summary: spec.summary, elevation: spec.elevation, azimuth: spec.azimuth, canvas: 90, maxNames: 8,
    presets: { size: 58, keep: () => false, own: named(leafText) },
    defaults: { ...PATTERN_DEFAULTS, ...spec.defaults, colorA: a, colorB: b, colorP: p },
    groups: [
      { label: spec.piece, open: true, fields: spec.fields },
      { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorP"], tones), color("colorA", "Peça"), color("colorB", "Nome")] },
      { label: "Medidas", fields: spec.measures },
      patternGroup(),
    ],
    defaultDesign: (_, value) => ({ format: { kind: "bar", size: 58 }, objects: leafText(value, ""), border: noBorder }),
    rename: renameBeside(38, 13),
    printNotes: spec.printNotes,
    build(design0, params): Built {
      const one = spec.plan(params);
      const face = subtract(one.face, one.gone);
      const [w, h, x, y] = one.room;
      const design = filled(design0, w, h, x, y, 1.4);
      const drawn = designRegion(design);
      const kept = intersect(drawn, offset(face, -1));
      const print = printOn(intersect(face, [rect(x - w / 2 - 3, y - h / 2 - 3, x + w / 2 + 3, y + h / 2 + 3)]), params, kept);
      const box = boundsOf(one.face)!;
      const size = { width: box.maxX - box.minX, height: one.high, depth: box.maxY - box.minY };
      return {
        objects: [{ name: spec.piece, lid: { y: 0 }, slabs: clean([...inlaidFace(spec.piece, face, kept, 2.6, design, print).map((slab) => (slab.part === "Desenho" ? { ...slab, part: "Nome" } : slab)), ...one.slabs.map((slab) => ({ ...slab, region: mirror(slab.region) }))]) }],
        ghosts: on(params, "ghost") ? one.ghosts : [],
        warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(Math.max(size.width, size.depth) > 177 ? BIG : [])],
        ground: -one.high,
        size,
        largest: { width: size.width, height: size.depth },
        flat: [{ part: spec.piece, color: "a", region: face, z0: 0, z1: 1 }, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.2 }, { part: "Nome", color: "b", region: kept, z0: 1, z1: 1.6 }],
      };
    },
  };
}

// ---- Vaso de rede ----

export const netPot = facedown({
  label: "Vaso de rede para hidroponia",
  summary: "Cestinho vazado que apoia na boca do pote ou do aquário, com uma aba para o nome da planta. Raiz na água, folha no seco.",
  piece: "Vaso", tint: "Folha", elevation: 0.66, azimuth: -0.3,
  defaults: { mouth: 60, deep: 52, lip: 7, slots: 10, ghost: false },
  fields: [field("slots", "Fendas", [6, 16, 1], "", { unit: "" }), ghostField],
  measures: [field("mouth", "Diâmetro do cesto", [30, 120, 1], "Um pouco menor que a boca do pote ou o furo da calha."), field("deep", "Altura", [30, 100, 1]), field("lip", "Aba em volta", [5, 16, 1])],
  printNotes: [RAINY, "Imprime de boca para baixo, com o nome na mesa: sai liso e sem suporte. O fundo fecha em cone, com uma grade pequena no meio.", "Encha com argila expandida ou espuma fenólica. Troque a água toda semana: água parada cria mosquito.", "Em aquário com peixe, use PETG sem pigmento metálico e enxágue bem antes.", NO_SUPPORT],
  plan: (params) => {
    const [R, H, lip, n] = [num(params, "mouth") / 2, num(params, "deep"), num(params, "lip"), num(params, "slots")];
    const [tw, th] = [Math.max(52, R * 1.3), 20];
    const y = -(R + lip + th / 2 - 3);
    const face = soft(unite(circle((R + lip) * 2), rr(tw, th, 6, 0, y)), 0, 4);
    const k = 0.74;
    const at = (z: number) => 1 - ((1 - k) * (z - 2.6)) / (Math.max(10, H - 2 - Math.floor(Math.max(4, Math.min(R * k - 9, H - 14)))) - 2.6);
    const wall = (z0: number, z1: number, gaps: boolean): Slab => { const r = R * at(z0); const gap = (r * Math.PI * 2 * 0.46) / n; return { part: "Vaso", color: "a", region: subtract(hoop(r, r - 1.8), gaps ? Array.from({ length: n }, (_, i) => transform([rect(0, -gap / 2, r + 2, gap / 2)], 1, (i * 360) / n, 0, 0)).flat() : []), z0, z1, taper: at(z1) / at(z0) }; };
    // O fundo fecha em cone de 45 graus: só os últimos milímetros saem por ponte.
    const end = R * k;
    const cone = Math.max(4, Math.min(end - 9, H - 14));
    const from = H - 2 - Math.floor(cone);
    const ring = (z0: number, i: number): Slab => { const r = end - i; const gap = (r * Math.PI * 2 * 0.42) / n; return { part: "Vaso", color: "a", region: subtract(hoop(r, r - 2.6), i < 2 || i > cone - 2 ? [] : Array.from({ length: n }, (_, j) => transform([rect(0, -gap / 2, r + 2, gap / 2)], 1, (j * 360) / n, 0, 0)).flat()), z0, z1: z0 + 1, taper: (r - 1) / r }; };
    const rings = Math.floor(cone);
    const grid = intersect(circle((end - rings + 0.6) * 2), union([...hoop(end - rings + 0.6, end - rings - 2.4), ...Array.from({ length: 40 }, (_, i) => rect(-R, (i - 20) * 4.6 - 1, R, (i - 20) * 4.6 + 1))]));
    return {
      face, gone: circle(R * 2 - 3.6), room: [tw - 9, th - 8.5, 0, y - 1.4], high: H,
      slabs: [wall(2.6, 8, false), wall(8, from, true), ...Array.from({ length: rings }, (_, i) => ring(from + i, i)), { part: "Vaso", color: "a", region: grid, z0: H - 2, z1: H }] as Slab[],
      ghosts: [sprout("Planta", 0, 0, -H * 0.5, H * 2.2, 9)],
    };
  },
});

// ---- Gotejador ----

export const bottleDripper = facedown({
  label: "Gotejador de garrafa PET com nome",
  summary: "Rosqueia na garrafa de refrigerante e espeta na terra: a planta bebe devagar enquanto você viaja. A aba diz qual planta é.",
  piece: "Gotejador", tint: "Céu", elevation: 0.5, azimuth: -0.3,
  defaults: { long: 105, drip: 1.6, loose: 0.35, ghost: false },
  fields: [ghostField],
  measures: [field("long", "Comprimento da ponta", [70, 150, 1]), field("drip", "Furo de saída", [1, 4, 0.2], "1,6 mm esvazia devagar. Terra muito solta pede menos."), field("loose", "Folga da rosca", [0.2, 0.7, 0.05], "Dura para girar? Aumente.")],
  printNotes: [RAINY, "Serve na boca comum de garrafa PET de refrigerante e de água com gás (rosca de 28 mm). Garrafa de água sem gás costuma ter outra rosca: prove antes.", "Faça um furo de alfinete no fundo da garrafa para entrar ar. Quanto maior o furo, mais rápido pinga.", "Quatro paredes, para não vazar pelo lado.", NO_SUPPORT],
  plan: (params) => {
    const [L, loose] = [num(params, "long"), num(params, "loose")];
    const R = 18;
    const neck = 12;
    const [low, high] = [12.5 + loose, 13.75 + loose];
    const face = soft(unite(circle(R * 2), rr(56, 21, 6, 0, -R - 8)), 0, 4);
    const bore = num(params, "drip") / 2;
    const top = neck + 3 + high - 2.4;
    const outAt = (z: number) => (z < neck + 3 ? R - Math.max(0, z - neck) * 0.7 : Math.max(bore + 1.6, (R - 2.1) + ((bore + 1.6 - (R - 2.1)) * (z - neck - 3)) / (L - neck - 3)));
    // A água desce por um funil de 45 graus até o canal.
    const inAt = (z: number) => (z < neck ? high : z < top ? Math.max(2.2, high - (z - neck)) : z < L - 8 ? 2.2 : Math.max(bore, 2.2 - ((z - L + 8) * (2.2 - bore)) / 6));
    const steps = Math.round(L - neck);
    return {
      face, gone: circle(high * 2), room: [45, 10.5, 0, -R - 10.4], high: L,
      slabs: [
        { part: "Gotejador", color: "a", region: hoop(R, high + 0.7), z0: 2.6, z1: neck },
        { part: "Gotejador", color: "a", region: hoop(high + 0.8, low), z0: 2.6, z1: neck, thread: { side: "inner", wall: high + 0.8, low, high, pitch: 2.7, starts: 1 } },
        ...Array.from({ length: steps }, (_, i): Slab => { const z = neck + i; const [a, b] = [outAt(z), outAt(z + 1)]; const into = Math.min(inAt(z + 0.5), b - 1.2); return { part: "Gotejador", color: "a", region: hoop(a, into), z0: z, z1: z + 1 }; }),
      ] as Slab[],
      ghosts: [{ name: "Garrafa", lay: { y: 0, z: 0 }, slabs: [turnedPart("Garrafa", "#BFD8EA", standing(crisp([[-9, 11], [2, 11], [2.1, 15], [4, 15], [6, 13], [40, 32], [70, 44], [190, 44], [205, 40], [206, 1]]), 56))] }],
    };
  },
});

// ---- Clipe de aquário ----

export const aquaClip = flat({
  label: "Clipe de planta para aquário",
  summary: "Encaixa na borda do vidro e segura jiboia e outras mudas pelo caule, com a raiz na água. A plaquinha fica do lado de fora.",
  piece: "Plaquinha",
  icon: "leaf", icons: [...GREENS, ["Baleia", "whale"]],
  tint: "Menta",
  paints: ["Plaquinha", "Nome", "Filete", "Clipe"],
  tone: "#17544A",
  maxNames: 12, canvas: 100, elevation: 0.5, azimuth: -0.5,
  defaults: { size: 66, glass: 6, reach: 42, ghost: true },
  fields: [ghostField],
  measures: [field("glass", "Espessura do vidro", [3, 20, 0.5], "Meça com a moldura, se o aquário tiver."), field("size", "Largura", [44, 120, 1]), field("reach", "Comprimento dos dentes", [24, 70, 1])],
  thick: [2, 1.6, 3],
  shapes: {
    rounded: ["Reta", (params): Face => ({ plate: plateOutline("rounded", num(params, "size"), 26), room: [num(params, "size") - 11, 16, 0, 0] })],
    cloud: ["Nuvem", (params): Face => ({ plate: plateOutline("cloud", num(params, "size"), num(params, "size") * 0.5), room: [num(params, "size") * 0.7, num(params, "size") * 0.2, 0, -num(params, "size") * 0.03] })],
    oval: ["Oval", (params): Face => ({ plate: plateOutline("oval", num(params, "size"), 30), room: [num(params, "size") * 0.68, 15, 0, 0] })],
  },
  also: ({ params, T, face }) => {
    const [glass, reach, W] = [num(params, "glass"), num(params, "reach"), num(params, "size") - 4];
    const t = 2.8;
    const top = Math.min(15, boundsOf(face.plate)!.maxY + 1);
    const back = -t - glass;
    const clip = soft(union([rect(-t, -13, 0, top), rect(back - t, top - t, 0, top), normalize([[back - t, top], [back, top], [back + 0.5, top - 22], [back - t + 0.5, top - 24]])]), 0.6, 0.6);
    // O pente imprime deitado e entra no trilho do clipe: assim nenhum dente nasce no ar.
    const [deck, tongue] = [top - 6.4, 7];
    const inner = back - t;
    const rail = soft(unite(clip, [rect(inner - tongue, deck + 3.3, inner + 1, top), rect(inner - tongue, deck - 2.4, inner + 1, deck)]), 0.4, 0);
    const count = Math.max(2, Math.round((W + 7) / 13));
    const pitch = (W - 5) / (count - 1);
    const comb = soft(union([rect(-W / 2, 0.3, W / 2, tongue + 5), ...Array.from({ length: count }, (_, i) => rect(-W / 2 + i * pitch, 1, -W / 2 + i * pitch + 5, reach))]), 0.8, 1.6);
    const low = -70;
    const tank: BuiltObject = { name: "Aquário", slabs: clean([
      { part: "Vidro", color: "#CFE6EE", glass: true, region: [rect(-W * 1.1, low, W * 1.1, top - t - 0.1)], z0: back + 0.05, z1: -t - 0.05 },
      { part: "Água", color: "#7CC4E6", glass: true, region: [rect(-W * 1.1, low, W * 1.1, top - 20)], z0: back - 92, z1: back - 0.05 },
    ] as Slab[]) };
    const plants = Array.from({ length: count - 1 }, (_, i) => i).filter((i) => i % 2 === 0).map((i) => sprout(`Muda ${i}`, -W / 2 + i * pitch + 5 + (pitch - 5) / 2, -(inner - reach * 0.6), top - 34, 92, 7));
    return { objects: [sideways("Clipe", rail, W, 0, "d", "clipe"), { name: "Pente", tray: "clipe", lay: { y: deck + 0.1, z: inner }, slabs: clean([{ part: "Pente", color: "d", region: offset(comb, -0.3), z0: 0, z1: 0.4 }, { part: "Pente", color: "d", region: comb, z0: 0.4, z1: 3 }] as Slab[]) }], ghosts: on(params, "ghost") ? [tank, ...plants] : [], ground: on(params, "ghost") ? low : -24, size: { width: num(params, "size"), height: 32, depth: glass + reach + 8 + T }, largest: { width: num(params, "size"), height: Math.max(36, reach) } };
  },
  notes: ["PETG sem pigmento metálico. Enxágue em água corrente, sem sabão, antes de pôr no aquário.", "A plaquinha cola por fora, no seco.", "O pente entra pelo lado, no trilho do clipe. Trave com uma gota de silicone de aquário.", "Meça o vidro: o clipe entra justo.", NO_SUPPORT],
});

// ---- Sementeira ----

export const seedTray = box({
  label: "Sementeira com nome",
  summary: "Nove células com furo de drenagem, para a muda sair inteira empurrando por baixo. O nome da planta vai na frente.",
  piece: "Sementeira",
  icon: "leaf", icons: GREENS,
  tint: "Folha", elevation: 0.62,
  paints: ["Sementeira", "Nome", "Placa"],
  defaults: { cols: 3, rows: 3, cell: 44, deep: 44, ghost: true },
  fields: [field("cols", "Células na largura", [2, 6, 1], "", { unit: "" }), field("rows", "Células no fundo", [1, 5, 1], "", { unit: "" }), ghostField],
  measures: [field("cell", "Tamanho da célula", [26, 70, 1]), field("deep", "Altura", [32, 80, 1])],
  plan: (params) => {
    const [n, m, c, high] = [num(params, "cols"), num(params, "rows"), num(params, "cell"), num(params, "deep")];
    const t = 1.8;
    const [W, D] = [n * (c + t) + 3.4, m * (c + t) + 3.4];
    const spots = Array.from({ length: n * m }, (_, k): Point => [((k % n) - (n - 1) / 2) * (c + t), (Math.floor(k / n) - (m - 1) / 2) * (c + t)]);
    return {
      W, D, front: high, zones: [{ region: rr(W, D, 5), top: high }],
      wells: [{ region: spots.flatMap(([x, y]) => rr(c, c, 5, x, y)), floor: 2 }, { region: spots.flatMap(([x, y]) => circle(Math.min(16, c * 0.4), x, y)), floor: -1 }],
      ghosts: (bottom) => [prop("Terra", clean([{ part: "Terra", color: "#4A3324", region: spots.flatMap(([x, y]) => rr(c - 0.6, c - 0.6, 4.6, x, y)), z0: 0, z1: high - 9 }] as Slab[]), 0, 0, bottom + 2.1), ...spots.filter((_, i) => i % 4 !== 3).map(([x, y], i) => sprout(`Broto ${i}`, x, y, bottom + high - 8, 24 + (i % 3) * 9, 4))],
    };
  },
  notes: [RAINY, "Forre o furo com um pedaço de filtro de café: a terra fica e a água sai.", "Ponha numa bandeja. Regue por baixo.", "Para tirar a muda, empurre com o dedo pelo furo.", NO_SUPPORT],
});

// ---- Mangueira ----

/** Braço com berço curvo, de três apoios: a mangueira não dobra. */
export const hoseRack = wall({
  label: "Suporte de mangueira com nome",
  summary: "Três braços largos na parede, onde a mangueira enrola sem dobrar. Com a placa do quintal, da casa ou da horta.",
  icon: "", icons: GREENS,
  tint: "Folha",
  paints: ["Placa", "Nome", "Filete e frase", "Braços"],
  tone: "#2A2D37",
  size: [176, 86, 8], drop: 22,
  line: "", below: 150,
  defaults: { reach: 96, spread: 96 },
  measures: [field("reach", "Comprimento dos braços", [60, 130, 1], "96 mm guarda uns 15 m de mangueira de meia polegada."), field("spread", "Distância entre os de fora", [70, 112, 1])],
  arms: (params, T) => [-1, 0, 1].map((i) => ({ x: (i * num(params, "spread")) / 2, tang: HEAVY, side: rooted(bar(num(params, "reach"), 24), T, HEAVY) })),
  ghosts: (params, row, T) => { const w = num(params, "spread") + 14; return [0, 1, 2, 3, 4].map((i): BuiltObject => ({ name: `Mangueira ${i}`, slabs: clean([{ part: "Mangueira", color: i % 2 ? "#4FAE5B" : "#3F9650", region: transform(subtract(rr(w + 62, 190, 74), rr(w + 36, 164, 61)), 1, 0, 0, row - 66), z0: T + 9 + i * 14, z1: T + 21 + i * 14 }] as Slab[]) })); },
  notes: [RAINY, "Esvazie a mangueira antes de guardar: cheia, ela pesa o dobro.", "ASA ou PETG, cinco paredes e 40% de preenchimento. Até 4 kg. Parafusos de 5 mm com bucha de 8.", WALL_NOTE, NO_SUPPORT],
});

// ---- Tutor ----

const RAILS = { w: 8, pin: 7.4, neck: 3.8, boss: 13.6 };
export const plantTrellis = flat({
  label: "Tutor de tomate de montar",
  summary: "Módulos de 15 cm que se encaixam um no outro conforme o tomateiro cresce, com a placa do nome no de cima.",
  piece: "Módulo de cima",
  icon: "", icons: GREENS,
  tint: "Folha",
  paints: ["Tutor", "Nome", "Filete"],
  canvas: 180, maxNames: 4, elevation: 0.06, azimuth: -0.3,
  defaults: { wide: 92, mods: 2, rise: 150, loose: 0.25, ghost: true },
  fields: [field("mods", "Módulos", [1, 6, 1], "Com a ponta: 2 módulos dão 40 cm.", { unit: "" }), ghostField],
  measures: [field("wide", "Largura", [60, 170, 1]), field("rise", "Altura do módulo", [90, 162, 1]), field("loose", "Folga do encaixe", [0.1, 0.5, 0.05])],
  thick: [5, 4, 8], trim: false,
  shapes: {
    arch: ["Arco", (params) => trellis(params, "arch")],
    straight: ["Reta", (params) => trellis(params, "straight")],
    diamond: ["Losangos", (params) => trellis(params, "diamond")],
  },
  also: ({ params, T, outline }) => {
    const [rise, n] = [num(params, "rise"), num(params, "mods")];
    const body = (region: Poly[], name: string): BuiltObject => ({ name, tray: name, slabs: clean([{ part: "Tutor", color: "a", region: offset(region, -0.3), z0: 0, z1: 0.4 }, { part: "Tutor", color: "a", region, z0: 0.4, z1: T - 0.4 }, { part: "Tutor", color: "a", region: offset(region, -0.4), z0: T - 0.4, z1: T }] as Slab[]) });
    const W = num(params, "wide");
    const more = Array.from({ length: n - 1 }, (_, i) => body(transform(frameOf(params, String(params.body), true), 1, 0, 0, -(i + 1) * rise), `Módulo ${i + 2}`));
    const tip = [-1, 1].map((s) => unite([normalize([[s * (W / 2 - RAILS.boss / 2) - 4, 0], [s * (W / 2 - RAILS.boss / 2) + 4, 0], [s * (W / 2 - RAILS.boss / 2) + 4, -80], [s * (W / 2 - RAILS.boss / 2), -104], [s * (W / 2 - RAILS.boss / 2) - 4, -80]])], knob(s * (W / 2 - RAILS.boss / 2), 0, 0)));
    const foot = -n * rise;
    const soil: BuiltObject = { name: "Terra", slabs: clean([{ part: "Terra", color: "#5A3F2C", region: [rect(-W * 0.9, foot - 104, W * 0.9, foot - 56)], z0: -46, z1: 46 }] as Slab[]) };
    const box = boundsOf(outline)!;
    return {
      objects: [...more, ...tip.map((region, i) => body(transform(region, 1, 0, 0, foot), `Ponta ${i + 1}`))],
      ghosts: on(params, "ghost") ? [soil, sprout("Muda", 0, -9, foot - 56, 50 + n * rise * 0.7, 16)] : [],
      ground: foot - 104,
      size: { width: W, height: box.maxY - foot + 104, depth: T },
      largest: { width: W, height: box.maxY - box.minY },
    };
  },
  notes: [RAINY, "Encaixe os módulos na vertical, de cima para baixo, com a peça deitada. Ao ar livre, uma gota de cola em cada encaixe.", "Amarre o caule com fita larga e solta, nunca com arame.", "Ferro fincado atrás ajuda quando passar de quatro módulos.", NO_SUPPORT],
});
/** O pino redondo de encaixe, e o furo dele com folga. */
const knob = (x: number, y: number, loose: number): Poly[] => unite([rect(x - RAILS.neck / 2 - loose, y - 1, x + RAILS.neck / 2 + loose, y + 5)], circle(RAILS.pin + loose * 2, x, y + 7));
/** De y = -rise a 0. Os trilhos têm furo embaixo e, nos módulos do meio, pino em cima. */
function frameOf(params: Params, kind: string, pins: boolean): Poly[] {
  const [W, H, loose] = [num(params, "wide"), num(params, "rise"), num(params, "loose")];
  const x = W / 2 - RAILS.boss / 2;
  const rails = [-1, 1].flatMap((s) => [rect(s * x - RAILS.w / 2, -H, s * x + RAILS.w / 2, 0), ...rr(RAILS.boss, 20, 3, s * x, -H + 10)]);
  const rungs = kind === "diamond" ? strokeLines([[[-x, -H + 14], [x, -H * 0.5], [-x, -4]], [[x, -H + 14], [-x, -H * 0.5], [x, -4]]], 4.4) : [0.2, 0.55, 0.9].map((k) => rect(-x, -H * (1 - k) - 2.4, x, -H * (1 - k) + 2.4));
  const whole = intersect(soft(union([...rails, ...rungs]), 0, 2.4), [rect(-W, -H, W, 0)]);
  return subtract(unite(whole, pins ? [-1, 1].flatMap((s) => knob(s * x, 0, 0)) : []), [-1, 1].flatMap((s) => knob(s * x, -H, loose)));
}
function trellis(params: Params, kind: string): Face {
  const W = num(params, "wide");
  const low = frameOf(params, kind, false);
  const plate = kind === "arch" ? plateOutline("arch", W - 5.6, 34) : rr(W - 5.6, 26, 5);
  const b = boundsOf(plate)!;
  return { plate: soft(unite(low, transform(plate, 1, 0, 0, -b.minY - 14)), 0, 1.4), room: [W * (kind === "arch" ? 0.74 : 0.86), kind === "arch" ? 17 : 15, 0, -b.minY - 14 + (kind === "arch" ? -2 : 0)] };
}

// ---- Ferramentas de jardim ----

export const gardenRack = wall({
  label: "Suporte de ferramentas de jardim",
  summary: "Garfos na parede para pazinha, rastelinho e tesoura de poda, com o nome da horta em cima.",
  icon: "flower", icons: GREENS,
  tint: "Creme",
  paints: ["Placa", "Nome", "Filete e frase", "Braços"],
  tone: "#4F8A4C",
  size: [176, 82, 7], drop: 20,
  line: "", below: 170,
  fields: [field("count", "Ferramentas", [2, 4, 1], "", { unit: "" })],
  defaults: { count: 3, gap: 24, reach: 44 },
  measures: [field("gap", "Vão para o cabo", [16, 32, 1], "O cabo passa no vão e a parte larga apoia."), field("reach", "Comprimento dos braços", [30, 80, 1])],
  arms: (params, T) => { const n = num(params, "count"); const step = Math.min(num(params, "gap") + 14, 130 / n); return Array.from({ length: n + 1 }, (_, i) => ({ x: (i - n / 2) * step, tang: HEAVY, side: rooted(bar(num(params, "reach"), 13), T, HEAVY) })); },
  ghosts: (params, row, T) => { const n = num(params, "count"); const step = Math.min(num(params, "gap") + 14, 130 / n); const z = T + num(params, "reach") * 0.5; return Array.from({ length: n }, (_, i): BuiltObject => ({ name: `Ferramenta ${i}`, slabs: clean([
    { part: "Cabo", color: "#B98A55", region: transform(soft(unite(rr(13, 92, 6, 0, -44), rr(21, 22, 9, 0, 14)), 2), 1, 0, (i - (n - 1) / 2) * step, row), z0: z - 7, z1: z + 7 },
    { part: "Metal", color: "#AEB4C0", region: transform(i % 3 === 1 ? [...strokeLines([[[0, -88], [0, -112]], [[-15, -140], [-15, -116], [15, -116], [15, -140]], [[0, -112], [0, -142]]], 4)] : unite(strokeLines([[[0, -88], [0, -106]]], 5), rr(26, 50, 11, 0, -126)), 1, 0, (i - (n - 1) / 2) * step, row), z0: z - 2, z1: z + 2 },
  ] as Slab[]) })); },
  notes: [RAINY, "Ferramenta de ponta: pendure com ela para baixo e fora do alcance de criança.", "Limpe a terra antes de pendurar. Até 1,5 kg por vão.", WALL_NOTE, NO_SUPPORT],
});

// ---- Estação de mudas ----

export const cuttingBar = box({
  label: "Estação de propagação com nome",
  summary: "Base para tubos ou vidrinhos com água, onde o galho cria raiz à vista. De dois a seis lugares.",
  piece: "Base",
  icon: "leaf", icons: GREENS,
  tint: "Areia", elevation: 0.34,
  paints: ["Base", "Nome", "Placa"],
  defaults: { count: 4, tube: 25, deep: 30, high: 36, ghost: true },
  fields: [field("count", "Tubos", [2, 6, 1], "", { unit: "" }), ghostField],
  measures: [field("tube", "Diâmetro do tubo", [12, 50, 0.5], "Tubo de ensaio comum: 16, 20 ou 25 mm. Serve vidrinho de tempero."), field("deep", "Quanto ele entra", [14, 60, 1]), field("high", "Altura da base", [28, 70, 1])],
  plan: (params) => {
    const [n, d, high] = [num(params, "count"), num(params, "tube") + 1, num(params, "high")];
    const pitch = d + 11;
    const [W, D] = [Math.max(90, n * pitch + 8), d + 22];
    const floor = Math.max(3, high - num(params, "deep"));
    return {
      W, D, front: high, zones: [{ region: rr(W, D, 9), top: high }], wells: [{ region: holes(n, d, pitch, 0), floor }],
      ghosts: (bottom) => Array.from({ length: n }, (_, i) => { const x = (i - (n - 1) / 2) * pitch; const r = d / 2 - 0.6; return [prop(`Tubo ${i}`, [turnedPart("Água", "#8FCBE6", standing(crisp([[0, 1], [3, r * 0.8], [8, r], [66, r], [66.1, 1]]), 32)), { ...turnedPart("Vidro", "#DCECF2", standing(crisp([[0, 1], [3, r * 0.84], [8, r + 0.4], [110, r + 0.4], [112, r + 1.6], [114, r + 1.6], [114.1, r - 1]]), 32)), glass: true }], x, 0, bottom + floor + 0.1), sprout(`Galho ${i}`, x, 0, bottom + floor + 40, 104 + (i % 2) * 24, 6)]; }).flat(),
    };
  },
  notes: ["Troque a água a cada três dias: água parada cria mosquito.", "Comprou o tubo? Meça antes de imprimir.", "Longe do sol direto: o PLA entorta. PETG aguenta mais.", NO_SUPPORT],
});
