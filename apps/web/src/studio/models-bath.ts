/** Pia e penteadeira: porta-escovas da família e organizador de maquiagem. */
import { rr } from "./bits";
import { crisp, filled, RAINY } from "./daily-bits";
import { designRegion } from "./design";
import { intersect, offset, rect, subtract, union, unite, type Poly } from "./geometry";
import { choice, clean, EMPTY, field, listed, moods, NO_SUPPORT, num, on, paint, patternGroup, PATTERN_DEFAULTS, type Built, type BuiltObject, type Slab, type StudioModel } from "./model-kit";
import { named, printOn } from "./models-class";
import { color, cutWarning, pair, standing, turnedPart } from "./models-school";
import { BASE, grooves, noBorder, RAIL, seated, slidingPlate, write } from "./school-bits";
import { renameBeside } from "./snug";

const BATHS = { Céu: ["#DDEAF4", "#1F4E79", "#FFFFFF", "#C4DCEC"], Menta: ["#9ADBCB", "#17544A", "#FFFFFF", "#D7F0E9"], Areia: ["#EADBC4", "#5B432C", "#FFFBF3", "#F1E6D2"], Rosa: ["#F4B8C9", "#8C2F50", "#FFFFFF", "#FBE2EA"], Uva: ["#7A4FD0", "#2B2350", "#FFFFFF", "#E5DCF8"], Grafite: ["#3A3E4B", "#3A3E4B", "#F4F4F2", "#DCDDE2"] };

// ---- Porta-escovas ----

const familyText = (value: string, icon: string) => pair(value, icon, 0, 96, 12, 13);

export const brushStand: StudioModel = {
  ...BASE,
  label: "Porta-escovas com os nomes da família",
  summary: "Um lugar para cada escova, com o nome embaixo, vaga para a pasta e bandeja que recolhe a água.",
  elevation: 0.34,
  azimuth: -0.36,
  canvas: 180,
  maxNames: 4,
  presets: { size: 110, keep: () => false, own: named(familyText) },
  defaults: {
    names: "Ana, Léo, Bia", paste: true, tray: true, cell: 26, tall: 74, wall: 1.4, ghost: true, ...PATTERN_DEFAULTS,
    colorA: "#9ADBCB", colorB: "#17544A", colorC: "#FFFFFF", colorP: "#D7F0E9",
  },
  groups: [
    {
      label: "Porta-escovas",
      open: true,
      fields: [
        { kind: "text", key: "names", label: "Quem usa", hint: "Separe por vírgula, até seis. O nome de cada um fica embaixo da escova dele.", placeholder: "Ana, Léo, Bia", most: 80 },
        { kind: "toggle", key: "paste", label: "Vaga para a pasta" },
        { kind: "toggle", key: "tray", label: "Bandeja de água", hint: "Sai para lavar." },
        { kind: "toggle", key: "ghost", label: "Mostrar as escovas", hint: "Só na tela." },
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorP"], BATHS), color("colorA", "Porta-escovas"), color("colorC", "Placa"), color("colorB", "Nomes")] },
    { label: "Medidas", fields: [field("cell", "Vão de cada escova", [20, 42, 1], "26 mm serve para escova comum e para a maioria das elétricas finas."), field("tall", "Altura", [60, 100, 1]), field("wall", "Parede", [1, 2.4, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, value) => ({ format: { kind: "bar", size: 110 }, objects: familyText(value, "heart"), border: noBorder }),
  rename: renameBeside(79.1, 12),
  printNotes: [RAINY, "O fundo é vazado: a água cai na bandeja. Lave os dois uma vez por semana.", "Entrou gente na família? A placa é separada: imprima só ela.", NO_SUPPORT],
  build(design0, params): Built {
    const names = listed(params, "names").slice(0, 6);
    const people = names.length ? names : ["Ana"];
    const [cell, H, t] = [num(params, "cell"), num(params, "tall"), num(params, "wall")];
    const paste = on(params, "paste") ? Math.max(40, cell) : 0;
    const spans = [...people.map(() => cell), ...(paste ? [paste] : [])];
    const W = spans.reduce((sum, one) => sum + one + t, t);
    const D = Math.max(cell, paste ? 32 : 0) + t * 2;
    const outline = rr(W, D, 7);
    const inner = offset(outline, -t);
    let x = -W / 2 + t;
    const cells = spans.map((w) => { const center = x + w / 2; x += w + t; return { x: center, w }; });
    const walls = cells.slice(1).map(({ x: c, w }) => rect(c - w / 2 - t, -D / 2, c - w / 2, D / 2));
    const shell = intersect(union([...subtract(outline, inner), ...walls]), outline);
    const [pw, ph] = [W - 15, 33];
    const back = -D / 2;
    const ledge = 2.6;
    const foot = unite(outline, [rect(-pw / 2 - RAIL.loose - 2.2, back - RAIL.thick - RAIL.loose, pw / 2 + RAIL.loose + 2.2, back + 1)]);
    const drains = cells.flatMap(({ x: c, w }) => [-1, 0, 1].flatMap((i) => rr(Math.min(5, w * 0.2), D - 16, 2, c + i * w * 0.28, 0)));
    const base = subtract(foot, drains);
    const body = clean([
      { part: "Corpo", color: "a", region: offset(base, -0.3), z0: 0, z1: 0.4 },
      { part: "Corpo", color: "a", region: base, z0: 0.4, z1: 1.6 },
      { part: "Corpo", color: "a", region: unite(shell, subtract(foot, outline)), z0: 1.6, z1: ledge },
      { part: "Corpo", color: "a", region: unite(shell, grooves(pw, back)), z0: ledge, z1: ledge + ph + 0.6 },
      { part: "Corpo", color: "a", region: shell, z0: ledge + ph + 0.6, z1: H - 0.6 },
      { part: "Corpo", color: "a", region: offset(shell, -0.25), z0: H - 0.6, z1: H },
    ] as Slab[]);
    // ---- Placa: o título em cima e cada nome na coluna dele ----
    const plate = rr(pw, ph, 2);
    const design = filled(design0, pw - 12, 11.5, 0, 6.6, 1.2);
    const drawn = designRegion(design);
    const kept = intersect(drawn, [rect(-pw / 2 + 2.6, -2, pw / 2 - 2.6, ph / 2 - 1)]);
    const tags = people.flatMap((name, i) => { const { x: c } = cells[i]; const edge = pw / 2 - 2.4; const half = cell / 2 - 1; return write(name, half * 2, 5.6, Math.max(half - edge, Math.min(edge - half, c)), -9.4); });
    const tube = paste ? write("Pasta", 24, 5.6, Math.min(cells[cells.length - 1].x, pw / 2 - 16), -9.4) : [];
    const rule = [rect(-pw / 2 + 5, -3.1, pw / 2 - 5, -2.3)];
    const words = [...tags, ...tube];
    const print = printOn(intersect(plate, [rect(-pw / 2 + 1.6, -ph, pw / 2 - 1.6, ph)]), params, kept, [...words, ...rule]);
    const lift = on(params, "tray") ? 4.2 : 0;
    const center = ledge + ph / 2 + 0.1;
    const bottom = -center - lift;
    const sill = rr(W + 9, D + 15, 9, 0, -2);
    const dish: BuiltObject = {
      name: "Bandeja",
      tray: "bandeja",
      lay: { y: bottom, z: 0 },
      slabs: clean([
        { part: "Bandeja", color: "c", region: offset(sill, -0.3), z0: 0, z1: 0.4 },
        { part: "Bandeja", color: "c", region: sill, z0: 0.4, z1: 1.2 },
        { part: "Bandeja", color: "c", region: unite(subtract(sill, offset(sill, -1.6)), intersect(cells.slice(0, -1).map(({ x: c, w }) => rect(c + w / 2, -D / 2 + 4, c + w / 2 + t, D / 2 - 4)).concat([rect(-W / 2 + 6, -D / 2 + 1, W / 2 - 6, -D / 2 + 3), rect(-W / 2 + 6, D / 2 - 3, W / 2 - 6, D / 2 - 1)]), sill)), z0: 1.2, z1: lift },
        { part: "Bandeja", color: "c", region: subtract(sill, offset(sill, -1.6)), z0: lift, z1: lift + 3 },
      ] as Slab[]),
    };
    const hues = ["#3E7BE0", "#E5483D", "#FFC93C", "#7A4FD0", "#2FA36B", "#FF8A3D"];
    const ghosts = on(params, "ghost") ? [...people.map((_, i) => brushGhost(cells[i].x, 2, -center + 2, hues[i % hues.length], i)), ...(paste ? [tubeGhost(cells[cells.length - 1].x, -center + 2)] : [])] : [];
    return {
      objects: [
        { name: "Placa dos nomes", slabs: clean([...slidingPlate(pw, ph, design, kept, print, params), { part: "Nomes", color: "b", region: words, z0: RAIL.thick, z1: RAIL.thick + 0.8 }, { part: "Filete", color: "a", region: rule, z0: RAIL.thick, z1: RAIL.thick + 0.4 }] as Slab[]), shiftZ: D / 2 + RAIL.loose * 0.6, tray: "placa" },
        { name: "Porta-escovas", slabs: body, lay: { y: -center, z: 0 }, tray: "corpo" },
        ...(lift ? [dish] : []),
      ],
      ghosts,
      warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(W + 9 > 177 ? ["Passa da mesa de 180 mm. Tire uma vaga, diminua o vão ou use a de 256 mm."] : [])],
      ground: bottom,
      size: { width: lift ? W + 9 : W, height: H + lift, depth: lift ? D + 15 : D + 4 },
      largest: { width: lift ? W + 9 : W, height: D + 15 },
      flat: [{ part: "Placa", color: "c", region: plate, z0: 0, z1: 1 }, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.2 }, { part: "Nomes", color: "b", region: words, z0: 1, z1: 2 }, ...paint("Nome", kept, 1, 2, design)],
    };
  },
};
function brushGhost(x: number, y: number, z: number, hex: string, i: number): BuiltObject {
  const at = (region: Poly[]) => region;
  return {
    name: `Escova ${i + 1}`,
    lay: { y: z, z: 0 },
    shiftX: x,
    slabs: clean([
      { part: "Cabo", color: hex, region: at(rr(11, 7, 3.2, 0, y)), z0: 0, z1: 104 },
      { part: "Cabo", color: hex, region: at(rr(7, 5.4, 2.6, 0, y)), z0: 104, z1: 138 },
      { part: "Cabo", color: "#F7F7F5", region: at(rr(10.6, 5, 2.4, 0, y)), z0: 138, z1: 166 },
      { part: "Cerdas", color: "#DCE9F5", region: [rect(-4.2, y - 12, 4.2, y - 2.4)], z0: 141, z1: 163 },
    ] as Slab[]),
  };
}
function tubeGhost(x: number, z: number): BuiltObject {
  return { name: "Pasta", shiftX: x, lay: { y: z, z: 0 }, slabs: [turnedPart("Tampa", "#3E7BE0", standing(crisp([[0, 1], [0.1, 12], [20, 12], [20.1, 1]]), 40)), ...clean(Array.from({ length: 48 }, (_, n): Slab => { const i = n / 4; return { part: "Tubo", color: "#F7F7F5", region: rr(25 + i, 24 - i * 1.9, Math.max(0.8, 11.8 - i * 0.99), 0, 0), z0: 20 + n * 2.4, z1: 22.4 + n * 2.4 }; }))] };
}

// ---- Organizador de maquiagem ----

/** Cada fila, de trás para a frente: fundura, altura e as divisões. */
const VANITY: Record<string, [name: string, rows: [deep: number, tall: number, parts: number[]][]]> = {
  full: ["Completo", [[44, 78, [1, 1, 1]], [30, 52, [1, 1, 1, 1, 1]], [27, 33, [1, 1, 1, 1, 1]]]],
  brushes: ["Pincéis", [[48, 90, [1, 1, 1]], [44, 60, [1.4, 1]]]],
  lips: ["Batons", [[27, 62, [1, 1, 1, 1, 1]], [27, 48, [1, 1, 1, 1, 1]], [27, 34, [1, 1, 1, 1, 1]]]],
};
const split = (parts: number[], w: number, y0: number, y1: number, t: number): Poly[] => {
  const total = parts.reduce((sum, part) => sum + part, 0);
  let at = -w / 2;
  return parts.slice(0, -1).map((part) => { at += (part / total) * w; return rect(at - t / 2, y0, at + t / 2, y1); });
};
const vanityText = (value: string, icon: string) => pair(value, icon, 0, 96, 15, 16);

export const makeupTidy: StudioModel = {
  ...BASE,
  label: "Organizador de maquiagem com nome",
  summary: "Degraus para pincéis, paletas e batons, com o nome na frente. Três arrumações.",
  elevation: 0.42,
  azimuth: -0.42,
  canvas: 160,
  maxNames: 4,
  presets: { size: 110, keep: () => false, own: named(vanityText) },
  defaults: {
    body: "full", width: 142, wall: 1.2, ghost: true, ...PATTERN_DEFAULTS,
    colorA: "#F4B8C9", colorB: "#8C2F50", colorC: "#FFFFFF", colorP: "#FBE2EA",
  },
  groups: [
    {
      label: "Organizador",
      open: true,
      fields: [
        choice("body", "Arrumação", Object.fromEntries(Object.entries(VANITY).map(([key, [name, rows]]) => [key, [name, () => { let y = 16; const k = 32 / rows.reduce((sum, [deep]) => sum + deep, 0); return subtract(rr(46, 36, 3), rows.flatMap(([deep, , parts]) => { const y1 = y; y -= deep * k; return subtract([rect(-21, y + 0.5, 21, y1 - 0.5)], split(parts, 42, y, y1, 1.2)); })); }]])), { hint: "Batom pede vão de 25 mm; pincel, o copo fundo de trás." }),
        { kind: "toggle", key: "ghost", label: "Mostrar o que vai dentro", hint: "Só na tela." },
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorP"], BATHS), color("colorA", "Organizador"), color("colorC", "Placa"), color("colorB", "Nome")] },
    { label: "Medidas", fields: [field("width", "Largura", [110, 176, 1]), field("wall", "Parede", [1, 2, 0.2], "1,2 mm já fica firme e gasta pouco.")] },
    patternGroup(),
  ],
  defaultDesign: (_, value) => ({ format: { kind: "bar", size: 110 }, objects: vanityText(value, "sparkle"), border: noBorder }),
  rename: renameBeside(75.2, 15),
  printNotes: ["Sai de uma cor só, em pé. A placa do nome imprime deitada e desce nos trilhos da frente.", "Mudou o nome? Imprima só a placa.", NO_SUPPORT],
  build(design0, params): Built {
    const [W, t] = [num(params, "width"), num(params, "wall")];
    const [, rows] = VANITY[String(params.body)] ?? VANITY.full;
    const D = rows.reduce((sum, [deep]) => sum + deep, 0) + t * 2;
    const outline = rr(W, D, 5);
    const ring = subtract(outline, offset(outline, -t));
    // As divisões são mais finas que a volta: já se apoiam umas nas outras.
    const thin = Math.max(0.8, t - 0.4);
    // Cada fila só guarda as paredes dela, da altura da fila da frente para cima.
    let y = D / 2 - t;
    const bands = rows.map(([deep, tall, parts], i) => { const [y1, y0] = [y, y - deep]; y = y0; return { tall, y0: i === rows.length - 1 ? -D / 2 : y0, fences: split(parts, W - t * 2, y0, y1, thin), front: i === rows.length - 1 ? [] : [rect(-W / 2, y0 - thin / 2, W / 2, y0 + thin / 2)] }; });
    const levels = [...new Set(bands.map(({ tall }) => tall))].sort((a, b) => a - b);
    const low = levels[0];
    const at = (z: number) => { const live = bands.filter(({ tall }) => tall > z); const edge = Math.min(...live.map(({ y0 }) => y0)) - thin / 2; return intersect(union([...ring, ...live.flatMap(({ fences, front }) => [...fences, ...front])]), intersect(outline, [rect(-W, edge, W, D)])); };
    const [pw, ph] = [W - 18, low - 6];
    const ledge = 2.6;
    const foot = unite(outline, [rect(-pw / 2 - RAIL.loose - 2.2, -D / 2 - RAIL.thick - RAIL.loose, pw / 2 + RAIL.loose + 2.2, -D / 2 + 1)]);
    const body = clean([
      { part: "Corpo", color: "a", region: offset(foot, -0.3), z0: 0, z1: 0.4 },
      { part: "Corpo", color: "a", region: foot, z0: 0.4, z1: 1.4 },
      { part: "Corpo", color: "a", region: unite(at(0), subtract(foot, outline)), z0: 1.4, z1: ledge },
      { part: "Corpo", color: "a", region: unite(at(0), grooves(pw, -D / 2)), z0: ledge, z1: low },
      ...levels.slice(1).map((z1, i): Slab => ({ part: "Corpo", color: "a", region: at(levels[i]), z0: levels[i], z1 })),
    ] as Slab[]);
    const plate = rr(pw, ph, 2);
    const design = seated(design0, pw - 9, ph - 7);
    const drawn = designRegion(design);
    const kept = intersect(drawn, [rect(-pw / 2 + 2.6, -ph / 2 + 1, pw / 2 - 2.6, ph / 2 - 1)]);
    const print = printOn(intersect(plate, [rect(-pw / 2 + 1.6, -ph, pw / 2 - 1.6, ph)]), params, kept);
    const center = ledge + ph / 2 + 0.1;
    const spots = bands.flatMap(({ tall, y0 }, i) => { const [deep, , parts] = rows[i]; const total = parts.reduce((sum, part) => sum + part, 0); let x = -W / 2 + t; return parts.map((part) => { const w = ((W - t * 2) * part) / total; x += w; return { x: x - w / 2, y: (i === rows.length - 1 ? y0 + t : y0) + deep / 2, tall, deep, w }; }); });
    const ghosts = on(params, "ghost") ? spots.flatMap((spot, i) => vanityGhost(spot, i, -center)) : [];
    return {
      objects: [
        { name: "Placa do nome", slabs: slidingPlate(pw, ph, design, kept, print, params), shiftZ: D / 2 + RAIL.loose * 0.6, tray: "placa" },
        { name: "Organizador", slabs: body, lay: { y: -center, z: 0 }, tray: "corpo" },
      ],
      ghosts,
      warnings: drawn.length ? cutWarning(drawn, kept) : [EMPTY],
      ground: -center,
      size: { width: W, height: levels[levels.length - 1], depth: D + RAIL.thick + 1 },
      largest: { width: W, height: D + 4 },
      flat: [{ part: "Placa", color: "c", region: plate, z0: 0, z1: 1 }, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.2 }, ...paint("Nome", kept, 1, 2, design)],
    };
  },
};
/** Pincéis no fundo, estojos no meio e batons na frente. */
function vanityGhost(spot: { x: number; y: number; tall: number; deep: number; w: number }, i: number, y: number): BuiltObject[] {
  const one = (name: string, dx: number, dy: number, slabs: Slab[]): BuiltObject => ({ name: `${name} ${i}-${dx}`, slabs, lay: { y: y + 1.4, z: -(spot.y + dy) }, shiftX: spot.x + dx });
  if (spot.deep > 40) {
    const tones = ["#2B2D36", "#B98A55", "#D9A7B5"];
    return ([[-8, 6, 0], [7, -4, 1], [-2, -8, 2]] as const).map(([dx, dy, k]) => { const h = 104 + ((i * 7 + k * 11) % 22); return one("Pincel", dx, dy, [turnedPart("Cabo", tones[k] as "a", standing(crisp([[0, 1], [0.1, 2.4], [h * 0.6, 4], [h, 3]]), 24)), turnedPart("Virola", "#C9CED8", standing(crisp([[h, 3.2], [h + 16, 4.4]]), 24)), turnedPart("Cerdas", "#5B4036", standing([[h + 16, 4.4], [h + 26, 8.4], [h + 36, 7], [h + 41, 0.5]], 24))]); });
  }
  if (spot.tall > 50) return [one("Estojo", 0, 0, clean([{ part: "Estojo", color: ["#3A2F3A", "#C98D9A", "#E8D3C4", "#8C2F50", "#2B2D36"][i % 5], region: rr(Math.min(spot.w - 5, 11), spot.deep - 5, 2), z0: 0, z1: spot.tall + 12 }] as Slab[]))];
  const hex = ["#B9303F", "#D9657F", "#7B2038", "#E58A7B", "#A84370"][i % 5];
  return [one("Batom", 0, 0, [turnedPart("Base", "#2B2D36", standing(crisp([[0, 1], [0.1, 9.6], [30, 9.6], [30.1, 1]]), 32)), turnedPart("Miolo", "#D9B36C", standing(crisp([[30, 8], [40, 8], [40.1, 1]]), 32)), turnedPart("Batom", hex as "a", standing(crisp([[40, 6], [54, 6], [60, 3], [61, 0.4]]), 32))])];
}
