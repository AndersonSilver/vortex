/**
 * Vasos que se montam: lapidado com letra nas faces, autoirrigável, bolso de parede, torre de módulos e
 * moldura com treliça. Todos geométricos, sem suporte, e com o nome em peça própria ou em relevo.
 */
import { moved, rr, sheet, soft } from "./bits";
import { bulge, edged, EDGES, faceted, foliage, pot, SKINS, smoothly, soil, solidPart, sprig, succulent } from "./ceramics";
import { filled, RAINY } from "./daily-bits";
import { objectOutline, type Design, type DesignPreset } from "./design";
import { boundsOf, intersect, normalize, offset, rect, strokeLines, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, EMPTY, field, moods, NO_SUPPORT, num, on, paint, textAt, type Built, type BuiltObject, type Field, type Params, type Slab, type StudioModel } from "./model-kit";
import { DEEP, MONT, PLAYFAIR, slab, SPARTAN, standingWords, trayShape } from "./models-decor";
import { color, FREDOKA, LILITA, PACIFICO } from "./models-school";
import { stitch, type Shell } from "./mug";
import { noBorder } from "./school-bits";

const { PI, cos, sin, min, max } = Math;
type P3 = [number, number, number];
const ghostField: Field = { kind: "toggle", key: "ghost", label: "Mostrar plantado", hint: "Só na tela." };
const SWAP = "O nome em outra cor troca de filamento a cada camada dele. Para gastar menos tempo e plástico, deixe nome e vaso da mesma cor: o relevo aparece do mesmo jeito.";
const LEAK = "Três paredes e camada de 0,2 mm deixam o pote mais estanque. Para água parada, passe verniz por dentro.";
const TONES: Record<string, string[]> = {
  "Areia e terracota": ["#E6D7C0", "#7A3B22", "#B8613C"], Pedra: ["#DAD8D2", "#33363F", "#9A9C9F"], "Branco e sálvia": ["#F1EEE7", "#33363F", "#8FA58A"], Carbono: ["#2E313C", "#E8C27A", "#4A4E5B"], Sálvia: ["#8FA58A", "#FFFFFF", "#F0EADB"],
  Terracota: ["#C2694A", "#FFF3E6", "#8E4630"], "Branco e uva": ["#F4F2EE", "#6B3FD1", "#6B3FD1"], Menta: ["#A9DCCB", "#17544A", "#F4F2EE"],
};
const LETTERS: [string, { name: string; url: string }][] = [["Redonda", LILITA], ["Clássica", PLAYFAIR], ["Moderna", MONT], ["Fofa", FREDOKA], ["Cursiva", PACIFICO], ["Geométrica", SPARTAN]];
const presetsOf = (size: number): DesignPreset[] => LETTERS.map(([name, font]) => ({ key: name, label: name, objects: ({ text }) => [textAt(font, text, 0, 0, size)] }));

interface Piece { label: string; summary: string; tone: string; paints: [string, string, string?]; defaults: Params; font: { name: string; url: string }; size: number; elevation?: number; azimuth?: number; main: StudioModel["groups"]; sizes: Field[]; notes: string[] }
const planter = (piece: Piece, build: StudioModel["build"]): StudioModel => {
  const [a, b, c] = TONES[piece.tone];
  return {
    label: piece.label, summary: piece.summary, formats: null, usesBorder: false, elevation: piece.elevation ?? 0.34, azimuth: piece.azimuth ?? -0.3, canvas: 110, maxNames: 4,
    presets: { size: 90, keep: () => false, own: presetsOf(piece.size) },
    defaults: { ...piece.defaults, ghost: true, colorA: a, colorB: b, colorC: c },
    groups: [
      ...piece.main,
      { label: "Cores", open: true, fields: [moods(piece.paints[2] ? ["colorA", "colorB", "colorC"] : ["colorA", "colorB"], TONES), color("colorA", piece.paints[0]), color("colorB", piece.paints[1]), ...(piece.paints[2] ? [color("colorC", piece.paints[2])] : [])] },
      { label: "Medidas", fields: piece.sizes },
    ],
    defaultDesign: (_, value) => ({ format: { kind: "bar", size: 90 }, objects: [textAt(piece.font, value, 0, 0, piece.size)], border: noBorder }),
    printNotes: piece.notes,
    build,
  };
};
const inkOf = (design: Design) => union(design.objects.flatMap(objectOutline));
/** Zona lisa na frente, com a beirada desmanchando: é onde o nome assenta. `hw` em radianos, `hh` em mm. */
const clearing = (hw: number, hh: number, z0: number, r: number) => (angle: number, z: number) => {
  const a = Math.atan2(sin(angle), cos(angle));
  const d = Math.hypot(max(0, Math.abs(a) - hw) * r, max(0, Math.abs(z - z0) - hh));
  return min(1, d / 5);
};

// ---- Vaso lapidado ----

/** Anéis de um sólido de `n` lados. `half` gira em meias faces, sempre para o mesmo lado: entre dois anéis desencontrados nascem triângulos. */
const jewel = (n: number, levels: [z: number, r: number, half: number][], drain: number): Shell => {
  const ring = (z: number, r: number, half: number): P3[] => Array.from({ length: n }, (_, j) => { const a = ((j - half / 2 + 0.5) / n) * PI * 2; return [sin(a) * r, -cos(a) * r, z]; });
  const last = levels[levels.length - 1];
  return stitch([...levels.map(([z, r, half]) => ring(z, r, half)), ...(drain ? [ring(last[0], drain / 2, last[2]), ring(0, drain / 2, last[2])] : [])], drain > 0);
};
const WRITES = { initial: "Inicial em todas as faces", around: "Uma letra por face", front: "Nome na frente" } as const;
export const gemPlanter = planter({
  label: "Vaso lapidado com inicial", summary: "Cortado como pedra preciosa, com a inicial em cada face ou o nome dando a volta. Vem com pratinho.", tone: "Carbono", paints: ["Vaso", "Letras", "Pratinho"], font: PLAYFAIR, size: 24, elevation: 0.3, azimuth: -0.2,
  defaults: { write: "initial", faces: "8", drain: true, dish: true, wide: 104, high: 88, wall: 2.4, relief: 0.8 },
  main: [{ label: "Vaso", open: true, fields: [choice("write", "O que vai nas faces", WRITES), choice("faces", "Quantos lados", { "6": "6", "8": "8", "10": "10" }), { kind: "toggle", key: "drain", label: "Furo no fundo" }, { kind: "toggle", key: "dish", label: "Pratinho" }, ghostField] }],
  sizes: [field("wide", "Largura", [60, 170, 1]), field("high", "Altura", [50, 160, 1]), field("wall", "Parede", [1.6, 4, 0.2]), field("relief", "Altura da letra", [0.4, 1.6, 0.2])],
  notes: ["Imprime em pé. " + NO_SUPPORT, SWAP, LEAK, "O pratinho tem o mesmo corte do vaso: as faces alinham.", "Sem o furo, serve de cachepô: ponha o vasinho de plástico dentro."],
}, (design0, params): Built => {
  const n = Number(params.faces) || 8;
  const [R, H, wall] = [num(params, "wide") / 2 / cos(PI / (2 * n)), num(params, "high"), num(params, "wall")];
  const [low, top] = [H * 0.32, H * 0.72];
  const t = wall / cos(PI / n);
  const F = 3;
  const drain = on(params, "drain") ? 12 : 0;
  const at = (z: number) => (z < low ? 0.66 + (0.34 * z) / low : z > top ? 1 - (0.3 * (z - top)) / (H - top) : 1) * R;
  // O vão acompanha as faces por dentro. Onde os anéis desencontram, a parede engrossa um pouco.
  const shell = faceted(jewel(n, [[0, at(0), 1], [low, R, 2], [top, R, 2], [H, at(H), 3], [H, at(H) - t, 3], [top - 0.6, R - t * 1.16, 4], [low + 0.6, R - t * 1.16, 4], [F, at(F) - t * 1.6, 5]], drain));
  const flat = R * cos(PI / n);
  const room: [number, number] = [2 * R * sin(PI / n) - 7, top - low - 6];
  const mid = (low + top) / 2;
  const first = design0.objects.find((object) => object.kind === "text");
  const letters = first?.kind === "text" ? [...first.text].filter((char) => char.trim()) : [];
  const write = String(params.write);
  const relief = num(params, "relief");
  const faces: Slab[] = [];
  let shown: Poly[] = [];
  const put = (region: Poly[], i: number) => faces.push({ part: "Letras", color: "b", region: moved(region, 0, mid), z0: -0.3, z1: relief, upright: { distance: flat, turn: (i * 360) / n } });
  if (write === "front" || !letters.length || first?.kind !== "text") {
    const design = filled(design0, room[0], room[1], 0, 0, 2);
    shown = inkOf(design);
    for (const one of paint("Letras", shown, -0.3, relief, design)) faces.push({ ...one, region: moved(one.region, 0, mid), upright: { distance: flat, turn: 0 } });
  } else {
    // Todas as letras na mesma escala, para a palavra ler como uma só.
    const draw = (char: string) => objectOutline({ ...first, text: char, x: 0, y: 0, rotation: 0, arc: undefined });
    const list = write === "initial" ? Array.from({ length: n }, () => letters[0].toLocaleUpperCase("pt-BR")) : letters.slice(0, n);
    const outlines = list.map(draw);
    const boxes = outlines.map((one) => boundsOf(one));
    const k = min(...boxes.map((box) => (box ? min(room[0] / (box.maxX - box.minX), room[1] / (box.maxY - box.minY)) : 9)));
    const [y0, y1] = [min(...boxes.map((box) => box?.minY ?? 0)), max(...boxes.map((box) => box?.maxY ?? 0))];
    outlines.forEach((one, i) => {
      const box = boxes[i];
      if (!box) return;
      const region = transform(one, k, 0, (-(box.minX + box.maxX) / 2) * k, (-(y0 + y1) / 2) * k);
      put(region, write === "initial" ? i : i - Math.floor((list.length - 1) / 2));
      if (write === "initial" ? !i : i === Math.floor((list.length - 1) / 2)) shown = region;
    });
  }
  const objects: BuiltObject[] = [{ name: "Vaso", slabs: [solidPart("Vaso", "a", shell), ...faces.filter((one) => one.region.length)], lay: { y: 0, z: 0 }, tray: "a" }];
  const dish = on(params, "dish");
  const lift = dish ? 2.4 : 0;
  const r0 = at(0) + 5;
  if (dish) objects.push({ name: "Pratinho", slabs: [solidPart("Pratinho", "c", faceted(jewel(n, [[0, r0 - 2, 1], [9, r0 + 2.4, 1], [9, r0 + 0.2, 1], [2.4, r0 - 3.2, 1]], 0)))], lay: { y: -lift, z: 0 }, tray: "c" });
  const face = [normalize([[-room[0] / 2 - 3, -room[1] / 2 - 3], [room[0] / 2 + 3, -room[1] / 2 - 3], [room[0] / 2 + 3, room[1] / 2 + 3], [-room[0] / 2 - 3, room[1] / 2 + 3]])];
  const mouth = (at(H) - t) * cos(PI / n);
  return {
    objects,
    ghosts: on(params, "ghost") ? [soil(0, 0, H - 7, mouth - 0.5), ...[[0, -mouth * 0.34, 0.5, "sage"], [-mouth * 0.46, mouth * 0.28, 0.43, "lilac"], [mouth * 0.44, mouth * 0.3, 0.46, "lime"]].map(([x, y, r, tone], i) => succulent(`Suculenta ${i + 1}`, x as number, y as number, H - 7, mouth * (r as number) * 1.1, tone as "sage", i))] : [],
    warnings: [...(shown.length ? [] : [EMPTY]), ...(write === "around" && letters.length > n ? [`Cabem ${n} letras, uma por face. As outras ficaram de fora.`] : []), ...(R * 2 > 177 ? ["Passa da mesa de 180 mm. Use a de 256 mm."] : [])],
    ground: -lift,
    size: { width: R * 2, height: H + lift, depth: R * 2 },
    largest: { width: R * 2, height: R * 2 },
    flat: [slab("Face", "a", face, 0, 1), slab("Letras", "b", shown, 1, 2)],
  };
});

// ---- Vaso autoirrigável ----

export const wickPlanter = planter({
  label: "Vaso autoirrigável com nome", summary: "A planta bebe sozinha: a água fica no pote de fora e sobe pela terra do pé do cesto. Encha por trás, uma vez por semana.", tone: "Sálvia", paints: ["Pote", "Nome", "Cesto"], font: PACIFICO, size: 20, azimuth: -0.24,
  defaults: { skin: "quilt", form: "straight", wide: 108, high: 96, wall: 2.4, loose: 0.4, relief: 0.8 },
  main: [{ label: "Vaso", open: true, fields: [choice("skin", "Textura", SKINS), choice("form", "Formato", { straight: "Levemente aberto", bowl: "Cuia", cup: "Cálice" }), ghostField] }],
  sizes: [field("wide", "Largura", [80, 170, 1]), field("high", "Altura", [70, 170, 1]), field("wall", "Parede", [1.6, 4, 0.2]), field("loose", "Folga do cesto", [0.2, 0.8, 0.05]), field("relief", "Altura do nome", [0.4, 1.6, 0.2])],
  notes: ["Pote e cesto imprimem em pé. " + NO_SUPPORT, "Encha o pé do cesto com terra bem úmida antes de plantar: é ela que puxa a água.", "A água entra pela meia-lua atrás. Pare quando aparecer no fundo do cesto.", LEAK, SWAP, "PETG é melhor que PLA: fica sempre molhado."],
}, (design0, params): Built => {
  const [R, H, wall, loose] = [num(params, "wide") / 2, num(params, "high"), num(params, "wall"), num(params, "loose")];
  const forms: Record<string, [number, number][]> = { straight: [[0, 0.8], [0.5, 0.91], [1, 0.97]], bowl: [[0, 0.62], [0.25, 0.86], [0.6, 0.99], [1, 0.97]], cup: [[0, 0.68], [0.3, 0.72], [0.7, 0.9], [1, 0.97]] };
  const shape = smoothly(forms[String(params.form)] ?? forms.straight);
  const radius = (z: number) => R * shape(z / H) * 0.96;
  const mid = H * 0.5;
  const design = filled(design0, R * 1.35, H * 0.34, 0, 0, 2);
  const ink = inkOf(design);
  const box = boundsOf(ink);
  const skin = String(params.skin);
  const calm = box ? clearing((box.maxX - box.minX) / 2 / R + 0.05, (box.maxY - box.minY) / 2 + 2.5, mid, R) : undefined;
  const outer = pot({ high: H, radius, wall, floor: 3, skin, calm });
  // ---- Cesto: pé com fendas, funil a 45 graus e aba que apoia na boca ----
  const lip = radius(H) - wall - loose;
  const foot = 13;
  const deep = 16;
  const sink = 3.4;
  const tall = H - sink + 3;
  const body = max(foot + 8, min(lip - 3.2, radius(H * 0.55) - wall - 2));
  const shelf = tall - 4 - (lip - body);
  const half = 1.8;
  const spin = (rings: [number, number][]) => stitch(rings.map(([z, r]) => Array.from({ length: 144 }, (_, i): P3 => { const a = (i / 144) * PI * 2; return [sin(a) * r, -cos(a) * r, z]; })), true);
  const bucket = spin([[deep - 1, foot], [deep, foot], [deep + body - foot, body], [shelf, body], [shelf + lip - body, lip], [tall - 0.5, lip], [tall, lip - 0.5], [tall, body - half + 0.4], [tall - 0.5, body - half], [deep + body - foot + 0.7, body - half], [deep + 0.7, foot - half], [deep - 1, foot - half]]);
  const slots = Array.from({ length: 8 }, (_, i) => transform([rect(foot - 4, -1.6, foot + 2, 1.6)], 1, i * 45 + 22.5, 0, 0)).flat();
  const leg = subtract(circle(foot * 2), circle((foot - half) * 2));
  // A rega desce pela meia-lua de trás: a aba sai dali.
  const gap = transform(intersect(circle(24), [rect(-20, -20, 20, 20)]), 1, 0, 0, lip + 1);
  const basket: Slab[] = [
    ...clean([slab("Cesto", "c", unite(subtract(circle(foot * 2), circle((foot - 4) * 2)), [rect(-foot + 1, -1.4, foot - 1, 1.4), rect(-1.4, -foot + 1, 1.4, foot - 1)]), 0, 1.6), slab("Cesto", "c", subtract(leg, slots), 1.6, deep - 3), slab("Cesto", "c", leg, deep - 3, deep - 0.9)]),
    solidPart("Cesto", "c", () => bucket),
    { part: "Boca da rega", color: "c", region: subtract(gap, circle(body * 2 - 0.4)), z0: shelf - 1, z1: tall + 1, hole: true },
  ];
  const names = paint("Nome", ink, -0.4, num(params, "relief"), design).map((one): Slab => ({ ...one, region: moved(one.region, 0, mid), wrap: { radius: radius(mid), profile: radius } }));
  const mouth = body - half;
  const plate = rr(R * 1.6, H * 0.6, 8);
  return {
    objects: [{ name: "Pote", slabs: [solidPart("Pote", "a", outer), ...names], lay: { y: 0, z: 0 }, tray: "a" }, { name: "Cesto", slabs: basket, lay: { y: H + 3 - tall, z: 0 }, tray: "c" }],
    ghosts: on(params, "ghost") ? [soil(0, 0, H - 4, mouth - 0.4), foliage("Planta", 0, 0, H - 5, R * 1.7, 24)] : [],
    warnings: [...(ink.length ? [] : [EMPTY]), ...(R * 2.16 > 177 ? ["Passa da mesa de 180 mm. Use a de 256 mm."] : [])],
    notes: [`Cabe perto de ${Math.round((PI * (radius(8) - wall) ** 2 * (deep + 4)) / 5000) * 5} ml de água.`],
    ground: 0,
    size: { width: R * 2.1, height: H + 3, depth: R * 2.1 },
    largest: { width: R * 2.1, height: R * 2.1 },
    flat: [slab("Pote", "a", plate, 0, 1), ...paint("Nome", ink, 1, 2, design)],
  };
});

// ---- Vaso bolso de parede ----

const BACKS = { arch: "Arco", peak: "Casinha", flat: "Reto" } as const;
const backOf = (kind: string, w: number, low: number, high: number): Poly[] => {
  const r = w / 2;
  if (kind === "peak") return soft([normalize([[-r, low], [r, low], [r, high - r * 0.62], [0, high], [-r, high - r * 0.62]])], 2, 0);
  if (kind === "flat") return soft([rect(-r, low, r, high)], 8, 0).concat([rect(-r, low, r, low + 12)]);
  return unite(intersect(circle(w, 0, high - r), [rect(-r, low, r, high + 1)]), [rect(-r, low, r, max(low + 1, high - r))]);
};
export const wallPlanter = planter({
  label: "Vaso de parede com nome", summary: "Meia cuia canelada com as costas em arco: dois parafusos e a planta sobe para a parede. O nome vai na frente.", tone: "Terracota", paints: ["Vaso", "Nome"], font: PACIFICO, size: 20, elevation: 0.3, azimuth: -0.42,
  defaults: { skin: "ribs", back: "arch", drain: false, wide: 124, high: 92, up: 46, wall: 2.4, relief: 0.8 },
  main: [{ label: "Vaso", open: true, fields: [choice("skin", "Textura", SKINS), choice("back", "Costas", Object.fromEntries(Object.entries(BACKS).map(([key, name]) => [key, [name, () => unite(backOf(key, 60, 20, 70), intersect(circle(60, 0, 22), [rect(-30, -10, 30, 22)]))]])) as Record<string, [string, () => Poly[]]>), { kind: "toggle", key: "drain", label: "Furo no fundo", hint: "Para usar na varanda. Dentro de casa, deixe fechado." }, ghostField] }],
  sizes: [field("wide", "Largura", [70, 174, 1]), field("high", "Altura do vaso", [50, 140, 1]), field("up", "Quanto as costas sobem", [24, 100, 1]), field("wall", "Parede", [1.6, 4, 0.2]), field("relief", "Altura do nome", [0.4, 1.6, 0.2])],
  notes: ["Imprime em pé, encostado nas próprias costas. " + NO_SUPPORT + " Ligue a borda de adesão (brim): as costas são altas e finas.", "Dois parafusos de até 4 mm, com bucha. Regado, um vaso de 12 cm passa de 600 g.", "Jiboia, hera e peperômia gostam de ficar penduradas.", SWAP, RAINY],
}, (design0, params): Built => {
  const [R, H, wall] = [num(params, "wide") / 2, num(params, "high"), num(params, "wall")];
  const shape = smoothly([[0, 0.46], [0.22, 0.66], [0.55, 0.88], [0.85, 0.985], [1, 1]]);
  const k = 0.94;
  const radius = (z: number) => R * k * shape(z / H);
  const mid = H * 0.6;
  const design = filled(design0, R * 1.3, H * 0.3, 0, 0, 2);
  const ink = inkOf(design);
  const box = boundsOf(ink);
  const calm = box ? clearing((box.maxX - box.minX) / 2 / R + 0.06, (box.maxY - box.minY) / 2 + 2.5, mid, R) : undefined;
  const T = 3.4;
  const shell = pot({ high: H, radius, wall, floor: 3, skin: String(params.skin), calm, half: T, drain: 0 });
  const top = H + num(params, "up");
  const back = backOf(String(params.back), R * 2 * k, H - 4, top);
  const spots: Point[] = [-1, 1].map((side) => [side * R * 0.42, H + num(params, "up") * (params.back === "peak" ? 0.3 : 0.42)]);
  const bore = (d: number) => spots.flatMap(([x, y]) => circle(d, x, y));
  const up = (region: Poly[], z0: number, z1: number): Slab => ({ part: "Vaso", color: "a", region, z0, z1, upright: { distance: 0, turn: 0 } });
  const plate = clean([up(subtract(back, bore(4.6)), 0, T - 1.6), up(subtract(back, bore(6.6)), T - 1.6, T - 0.8), up(subtract(offset(back, -0.3), bore(8.6)), T - 0.8, T)]);
  const names = paint("Nome", ink, -0.4, num(params, "relief"), design).map((one): Slab => ({ ...one, region: moved(one.region, 0, mid), wrap: { radius: radius(mid), profile: radius } }));
  const drip: Slab[] = on(params, "drain") ? [{ part: "Furo", color: "a", region: circle(9, 0, -radius(0) * 0.5), z0: -1, z1: 4, hole: true }] : [];
  const mouth = radius(H) - wall;
  const view = unite(unite(back, [rect(-R * k, H - 6, R * k, H)]), [normalize(Array.from({ length: 41 }, (_, i): Point => { const z = H * (1 - Math.abs(i - 20) / 20); return [(i < 20 ? -1 : 1) * radius(H - z), H - z]; }).filter((_, i) => i !== 20))]);
  return {
    objects: [{ name: "Vaso", slabs: [solidPart("Vaso", "a", shell), ...plate, ...names, ...drip], lay: { y: 0, z: 0 }, print: { brim: true }, tray: "a" }],
    ghosts: on(params, "ghost") ? [{ ...soil(0, 0, H - 6, 1), slabs: [{ part: "Terra", color: "#4A3A2E", region: intersect(circle(mouth * 2), [rect(-R * 2, -R * 2, R * 2, -T)]), z0: -2, z1: 0 }] }, ...[-0.46, 0.02, 0.48].map((x, i) => foliage(`Planta ${i + 1}`, x * mouth, -mouth * (i === 1 ? 0.52 : 0.38), H - 8, R * (i === 1 ? 1.25 : 1.02), 15, [["#4F8A4C", "#6BA65A"], ["#3F7A4A", "#86B35E"], ["#5B9450", "#7FB069"]][i], true))] : [],
    warnings: ink.length ? [] : [EMPTY],
    ground: 0,
    size: { width: R * 2, height: top, depth: R },
    largest: { width: R * 2, height: R },
    flat: [slab("Vaso", "a", moved(view, 0, -mid), 0, 1), ...paint("Nome", ink, 1, 2, design)],
  };
});

// ---- Torre de módulos ----

const SPINS = { zig: "Um de cada lado", spiral: "Em espiral", front: "Todos à direita" } as const;
const TOPS = { pens: "Porta-canetas", plant: "Mais um vaso", both: "Canetas com divisória" } as const;
/** O anel de encaixe. `skirt` é o que sobra da parede por fora do sulco. */
const KEY = { deep: 3.4, skirt: 1.5, loose: 0.3 } as const;
export const towerPlanter = planter({
  label: "Torre de vasos de montar", summary: "Módulos que empilham e giram: cada andar tem um vasinho do lado, e o de cima guarda canetas. Monte de dois a quatro andares.", tone: "Areia e terracota", paints: ["Torre", "Nome", "Segunda cor"], font: SPARTAN, size: 15, elevation: 0.24, azimuth: -0.12,
  defaults: { floors: 2, spin: "zig", top: "pens", edge: "flutes", blend: true, drum: 68, cup: 62, step: 48, crown: 66, wall: 2.8, relief: 0.8 },
  main: [
    { label: "Torre", open: true, fields: [field("floors", "Andares com vasinho", [1, 4, 1], undefined, { unit: "" }), choice("spin", "Como giram", SPINS), choice("top", "No alto", TOPS), choice("edge", "Textura", EDGES), ghostField] },
  ],
  sizes: [field("drum", "Largura da torre", [50, 100, 1]), field("cup", "Largura do vasinho", [44, 90, 1]), field("step", "Altura de cada andar", [36, 80, 1]), field("crown", "Altura do de cima", [40, 120, 1]), field("wall", "Parede", [2.4, 4, 0.2]), field("relief", "Altura do nome", [0.4, 1.6, 0.2])],
  notes: ["Cada módulo imprime em pé, apoiado na mesa inteira. " + NO_SUPPORT, "Um anel em cima entra no sulco do de cima: gire até onde quiser. Sem cola, desmonta para regar.", "Andar fechado por outro vira esconderijo para chave ou moeda.", "Três andares ou mais: ponha umas pedrinhas na base, para dar peso.", LEAK],
}, (design0, params): Built => {
  const [R, r, S, wall] = [num(params, "drum") / 2, num(params, "cup") / 2, num(params, "step"), num(params, "wall")];
  const floors = num(params, "floors");
  const base = 46;
  const edge = String(params.edge);
  // As duas paredes viram uma só onde o vasinho encosta no tambor.
  const far = R + r - wall;
  const design = filled(design0, R * 1.5, base * 0.5, 0, 0, 2);
  const ink = inkOf(design);
  const box = boundsOf(ink);
  const F = KEY.deep + 1.4;
  const ring = (grow: number) => subtract(circle((R - KEY.skirt + grow) * 2), circle((R - wall - grow) * 2));
  const clear = (x: number, y: number) => (box && y < 0 ? min(1, max(0, Math.abs(Math.atan2(x, -y) * R) - (box.maxX - box.minX) / 2 - 3) / 5) : 1);
  /** Um andar: o tambor e, se tiver, o vasinho do lado. Sulco embaixo e anel em cima. */
  const level = (part: string, tone: "a" | "c", high: number, side: boolean, more: { groove?: boolean; tongue?: boolean; named?: boolean; split?: boolean }): Slab[] => {
    const drum = circle(R * 2);
    const plan = side ? soft(unite(drum, circle(r * 2, far, 0)), 0, 5) : drum;
    const skin = edged(plan, edge, more.named ? clear : undefined);
    const holes = [...circle((R - wall) * 2), ...(side ? circle((r - wall) * 2, far, 0) : [])];
    const cut = more.groove ? ring(KEY.loose) : [];
    const walls = subtract(skin, holes);
    const inside = more.split ? intersect(strokeLines([[[0, 0], [0, R * 2]], [[0, 0], [-R * 1.8, -R]], [[0, 0], [R * 1.8, -R]]], 1.8), circle(R * 2 - 1)) : [];
    return clean([
      slab(part, tone, subtract(offset(skin, -0.3), cut), 0, 0.4), slab(part, tone, subtract(skin, cut), 0.4, more.groove ? KEY.deep : F - 0.01), ...(more.groove ? [slab(part, tone, skin, KEY.deep, F)] : []),
      slab(part, tone, unite(walls, inside), F, high - 0.5), slab(part, tone, subtract(offset(unite(walls, inside), -0.3), []), high - 0.5, high),
      ...(more.tongue ? [slab(part, tone, ring(0), high - 0.01, high + KEY.deep - 1), slab(part, tone, offset(ring(0), -0.3), high + KEY.deep - 1, high + KEY.deep - 0.5)] : []),
    ]);
  };
  const turnOf = (i: number) => (params.spin === "spiral" ? i * 120 : params.spin === "front" ? 0 : i * 180) + (i % 2 ? -14 : 14);
  const blend = (i: number): "a" | "c" => (i % 2 ? "c" : "a");
  const objects: BuiltObject[] = [{ name: "Base", slabs: [...level("Base", "a", base, false, { tongue: true, named: true }), ...paint("Nome", ink, -0.4, num(params, "relief"), design).map((one): Slab => ({ ...one, region: moved(one.region, 0, base * 0.52), wrap: { radius: R } }))], lay: { y: 0, z: 0 }, tray: "a" }];
  const ghosts: BuiltObject[] = [];
  const planted = on(params, "ghost");
  const tones = ["sage", "lilac", "lime", "wine"] as const;
  let y = base;
  for (let i = 0; i < floors; i++) {
    const turn = turnOf(i);
    objects.push({ name: `Andar ${i + 1}`, slabs: level(`Andar ${i + 1}`, blend(i + 1), S, true, { groove: true, tongue: true }), lay: { y, z: 0 }, turn, tray: blend(i + 1) });
    if (planted) {
      const a = (turn * PI) / 180;
      const [x, z] = [far * cos(a), -far * sin(a)];
      const ground = { ...soil(x, 0, y + S - 6, r - wall - 0.3), shiftZ: z };
      ghosts.push(ground, i % 2 ? { ...foliage(`Planta ${i + 1}`, x, 0, y + S - 6, r * 1.9, 18), shiftZ: z } : { ...succulent(`Suculenta ${i + 1}`, x, 0, y + S - 7, r * 0.94, tones[i % 4], i), shiftZ: z });
    }
    y += S;
  }
  const crown = num(params, "crown");
  const last = String(params.top);
  objects.push({ name: "Topo", slabs: level("Topo", blend(floors + 1), crown, false, { groove: true, split: last === "both" }), lay: { y, z: 0 }, tray: blend(floors + 1) });
  if (planted) {
    if (last === "plant") ghosts.push(soil(0, 0, y + crown - 6, R - wall - 0.3), succulent("Suculenta do topo", 0, 0, y + crown - 7, R * 0.92, "lime"));
    else for (const [i, [x, d, hue, tall]] of ([[-12, 8, "#F2B632", 128], [10, 11, "#3E7BE0", 120], [15, -9, "#E5573D", 134], [-6, -12, "#2A2D37", 116]] as const).entries()) {
      const hex = Array.from({ length: 6 }, (_, k): Point => [cos((k * PI) / 3) * 3.6, sin((k * PI) / 3) * 3.6]);
      ghosts.push({ name: `Lápis ${i + 1}`, lay: { y: y + F, z: d }, shiftX: x, slabs: [slab("Lápis", hue, [normalize(hex)], 0, tall), { ...slab("Madeira", "#E7C79C", [normalize(hex)], tall, tall + 11), taper: 0.28 }, { ...slab("Grafite", "#3A3D46", transform([normalize(hex)], 0.28, 0, 0, 0), tall + 11, tall + 14.5), taper: 0.2 }] });
    }
  }
  const wide = R + far + r;
  return {
    objects,
    ghosts,
    warnings: [...(ink.length ? [] : [EMPTY]), ...(wide > 177 ? ["O andar com vasinho passa da mesa de 180 mm. Use a de 256 mm."] : []), ...(floors > 3 ? ["Com quatro andares, encoste a torre na parede ou ponha peso na base."] : [])],
    ground: 0,
    size: { width: far * 2 + r * 2, height: y + crown, depth: R * 2 },
    largest: { width: wide, height: max(R, r) * 2 },
    flat: [slab("Base", "a", rr(R * 2, base, 3), 0, 1), ...paint("Nome", ink, 1, 2, design)],
  };
});

// ---- Vaso moldura ----

const FRAMES = { arch: "Arco", round: "Redonda", hexagon: "Hexágono", house: "Casinha", drop: "Gota" } as const;
const NETS = { rays: "Raios", lattice: "Losangos", lines: "Linhas", branch: "Ramo", none: "Aberta" } as const;
/** Contorno de fora da moldura, com a base em y = 0. */
function frameShape(kind: string, w: number, h: number): Poly[] {
  const r = w / 2;
  if (kind === "round") return intersect(circle(Math.min(w, h) * 1.02, 0, Math.min(w, h) * 0.37), [rect(-w, 0, w, h * 2)]);
  if (kind === "hexagon") return [normalize([[-r * 0.62, 0], [r * 0.62, 0], [r, h * 0.44], [r * 0.62, h], [-r * 0.62, h], [-r, h * 0.44]])];
  if (kind === "house") return [normalize([[-r * 0.86, 0], [r * 0.86, 0], [r * 0.86, h * 0.62], [0, h], [-r * 0.86, h * 0.62]])];
  if (kind === "drop") return [normalize([...Array.from({ length: 61 }, (_, i): Point => { const t = 0.12 + (0.88 * i) / 60; return [r * sin(PI * t ** 0.62) ** 0.8 * (1 - 0.12 * t), (h * (t - 0.12)) / 0.88]; }), ...Array.from({ length: 60 }, (_, i): Point => { const t = 0.12 + (0.88 * (60 - i)) / 60; return [-r * sin(PI * t ** 0.62) ** 0.8 * (1 - 0.12 * t), (h * (t - 0.12)) / 0.88]; })])];
  return unite(circle(w, 0, h - r), [rect(-r, 0, r, h - r)]);
}
function netOf(kind: string, inner: Poly[], low: number, w: number, h: number): Poly[] {
  const lines: Point[][] = [];
  if (kind === "rays") for (let i = -5; i <= 5; i++) { const a = (i * 15 * PI) / 180; lines.push([[sin(a) * w * 0.17, low + cos(a) * w * 0.17], [sin(a) * h * 1.5, low + cos(a) * h * 1.5]]); }
  if (kind === "rays") lines.push(Array.from({ length: 31 }, (_, i): Point => { const a = ((i / 30) * 2 - 1) * 1.5; return [sin(a) * w * 0.17, low + cos(a) * w * 0.17]; }), [[-w * 0.17, low], [w * 0.17, low]]);
  if (kind === "lattice") for (let x = -h * 2; x < h * 2; x += 19) lines.push([[x, 0], [x + h * 1.2, h * 1.7]], [[x, 0], [x - h * 1.2, h * 1.7]]);
  if (kind === "lines") for (let x = -w; x < w; x += 11) lines.push([[x, 0], [x, h * 2]]);
  if (kind === "lines" || kind === "lattice") lines.push([[-w, low], [w, low]]);
  const branch = kind === "branch" ? unite(moved(sprig("fern", h - low + 4, w * 0.06, 0.1).solid, 0, low), strokeLines([[[-w, low], [w, low]]], 2.4)) : [];
  return intersect(unite(strokeLines(lines, 2), branch), intersect(offset(inner, 1), [rect(-w, low - 1.2, w, h * 2)]));
}
export const framePlanter = planter({
  label: "Vaso moldura com treliça", summary: "Um arco em volta da planta, com treliça para a trepadeira subir, pote que sai para regar e o nome em pé na frente.", tone: "Branco e sálvia", paints: ["Moldura e base", "Nome", "Pote"], font: LILITA, size: 24, elevation: 0.2, azimuth: -0.3,
  defaults: { frame: "arch", net: "rays", skin: "spiral", edge: "flutes", wide: 132, high: 158, bar: 7, thick: 9, cup: 62, tall: 24, loose: 0.3 },
  main: [{ label: "Moldura", open: true, fields: [choice("frame", "Formato", Object.fromEntries(Object.entries(FRAMES).map(([key, name]) => [key, [name, () => { const one = frameShape(key, 60, 70); return subtract(one, offset(one, -6)); }]])) as Record<string, [string, () => Poly[]]>), choice("net", "Treliça", NETS), choice("skin", "Textura do pote", SKINS), choice("edge", "Borda da base", EDGES), ghostField] }],
  sizes: [field("wide", "Largura", [90, 240, 1]), field("high", "Altura", [100, 250, 1], "Até 172 mm cabe na mesa de 180 mm."), field("bar", "Grossura do aro", [5, 14, 0.5]), field("thick", "Profundidade do aro", [6, 16, 1]), field("cup", "Largura do pote", [44, 110, 1]), field("tall", "Altura do nome", [12, 40, 1]), field("loose", "Folga dos encaixes", [0.1, 0.5, 0.05], "Não entrou? Aumente.")],
  notes: ["Moldura e nome imprimem deitados; base e pote, em pé. " + NO_SUPPORT, "A moldura desce no rasgo da base. Uma gota de cola deixa firme.", "Hoya, hera e jiboia-mini sobem bem. Amarre com fita macia nas primeiras semanas.", "O pote sai inteiro para regar na pia.", "Cada letra do nome entra num encaixe só dela na base."],
}, (design0, params): Built => {
  const [W, H, bar, T, loose] = [num(params, "wide"), num(params, "high"), num(params, "bar"), num(params, "thick"), num(params, "loose")];
  const r = num(params, "cup") / 2;
  const tallPot = min(r * 1.7, H * 0.42);
  const F = 7;
  const deep = 4;
  const outline = frameShape(String(params.frame), W, H);
  const inner = offset(outline, -bar);
  // Embaixo a moldura é aberta: o pote apoia na base e os dois pés entram nos rasgos.
  const legs = unite(subtract(subtract(outline, inner), [rect(-W, -1, W, 0.01)]), []);
  const gate = (boundsOf(intersect(outline, [rect(-W, 0, W, 2)]))?.maxX ?? W / 2) - bar * 1.15;
  const open = subtract(legs, [rect(-gate, -1, gate, bar + 0.6)]);
  const feet = intersect(open, [rect(-W, 0, W, 1)]).flatMap((poly) => { const one = boundsOf([poly])!; return [rect(one.minX, -deep, one.maxX, 1.5)]; });
  const net = netOf(String(params.net), inner, tallPot + 9, W, H);
  const frame = union([...open, ...feet, ...net]);
  // ---- Base ----
  const D = max(r * 2 + 34, 78);
  const long = max(W + 12, 120);
  const swell = 2 * bulge(String(params.edge));
  const plan = trayShape("oval", long - swell, D - swell);
  const skirt = edged(plan, String(params.edge));
  const back = D / 2 - r - 11;
  const words = standingWords(design0, long - D * 0.5, num(params, "tall"), 0.4, 0);
  const wordT = 6;
  const wordZ = D / 2 - 11;
  const slots = [
    ...feet.map((poly) => { const one = boundsOf([poly])!; return rect(one.minX - loose, back - T / 2 - loose, one.maxX + loose, back + T / 2 + loose); }),
  ];
  // Cada letra entra num encaixe só dela.
  const pits = words.feet.map(([from, to]) => rect(from - loose, -wordZ - wordT / 2 - loose, to + loose, -wordZ + wordT / 2 + loose));
  const potY = back - 1.5;
  const seat = circle((r * 0.9 + 0.5) * 2, 0, potY - 2);
  const upper = subtract(skirt, slots);
  const base = clean([
    slab("Base", "a", offset(skirt, -0.3), 0, 0.4), slab("Base", "a", skirt, 0.4, F - deep), slab("Base", "a", upper, F - deep, F - DEEP), slab("Base", "a", subtract(upper, pits), F - DEEP, F - 1), slab("Base", "a", subtract(upper, [...pits, ...seat]), F - 1, F - 0.4), slab("Base", "a", subtract(offset(skirt, -0.4), [...slots, ...pits, ...seat]), F - 0.4, F),
  ]);
  const shape = smoothly([[0, 0.84], [0.3, 0.97], [0.62, 1], [1, 0.95]]);
  const cup = pot({ high: tallPot, radius: (z) => r * 0.94 * shape(z / tallPot), wall: 2, floor: 2.4, skin: String(params.skin) });
  const mouth = r * 0.94 * shape(1) - 2;
  const gap = potY - 2;
  const objects: BuiltObject[] = [
    { name: "Moldura", slabs: clean(sheet("Moldura", "a", frame, 0, T, { edge: 0.5 })), shiftZ: -back - T / 2, tray: "a" },
    { name: "Base", slabs: base, lay: { y: -F, z: 0 }, tray: "a" },
    { name: "Pote", slabs: [solidPart("Pote", "c", cup)], lay: { y: -1, z: -gap }, tray: "c" },
    ...(words.main.length ? [{ name: "Nome", slabs: clean(sheet("Nome", "b", union([...words.main, ...words.over]), 0, wordT)), shiftZ: wordZ - wordT / 2, tray: "b" } as BuiltObject] : []),
  ];
  const all = boundsOf([...words.main, ...words.over]);
  const drawn = boundsOf(inkOf(design0));
  const face = all && drawn ? moved(union([...words.face, ...words.over]), 0, (drawn.minY + drawn.maxY) / 2 - (all.minY + all.maxY) / 2) : [];
  return {
    objects,
    ghosts: on(params, "ghost") ? [soil(0, gap, tallPot - 6, mouth - 0.3), foliage("Planta", 0, gap, tallPot - 7, H * 0.5, 22)] : [],
    warnings: [...(words.main.length ? [] : [EMPTY]), ...(max(W, H + deep) > 177 || long + 4 > 178 ? ["Passa da mesa de 180 mm. Use a de 256 mm."] : []), ...(gate < r + 1 ? ["O pote está mais largo que o vão da moldura. Diminua o pote ou alargue a moldura."] : [])],
    ground: -F,
    size: { width: long, height: H + F, depth: D },
    largest: { width: max(W, long), height: H + deep },
    flat: [slab("Nome", "b", face, 0, 1)],
  };
});
