/** Volta às aulas, na mesa e na sala: organizador, armário, porta-marcadores, passe, moedas, roleta, primeiro dia e mochilinha. */
import { fitted, moved, rr, soft, turned } from "./bits";
import { designRegion, iconOutline } from "./design";
import { boundsOf, intersect, normalize, offset, rect, subtract, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, EMPTY, field, listed, mirror, moods, NO_SUPPORT, num, on, paint, patternGroup, PATTERN_DEFAULTS, railBase, type Built, type BuiltObject, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { named, pencilUp, printOn } from "./models-class";
import { twoFaced } from "./models-lesson";
import { art, CLASS, CLASSROOM, color, cutWarning, pair, SMALL, tones } from "./models-school";
import { hangCuts, hangField } from "./plates";
import { BASE, byTray, grooves, halves, hueOf, huesField, noBorder, RAIL, seated, slidingPlate, token, write } from "./school-bits";
import { renameBeside } from "./snug";

const split = (params: Params, key: string, most: number) => String(params[key] ?? "").split(/[,;\n]/).map((item) => item.trim()).filter(Boolean).slice(0, most);
const symbol = (key: string, side: number, x: number, y: number) => fitted(iconOutline(key), side, side, x, y);

// ---- Organizador de mesa ----

const TIDY: Record<string, [name: string, back: number[], front: number[]]> = {
  notes: ["Recados e clipes", [1, 1, 1], [0.63, 0.37]],
  pens: ["Muitos lápis", [1, 1, 1, 1], [1]],
  small: ["Miudezas", [1, 1], [1, 1, 1]],
};
/** As divisórias de uma fileira, vistas de cima. */
const fences = (parts: number[], w: number, y0: number, y1: number, t: number): Poly[] => {
  const all = parts.reduce((sum, one) => sum + one, 0);
  return parts.slice(0, -1).map((_, i) => { const x = -w / 2 + (w * parts.slice(0, i + 1).reduce((sum, one) => sum + one, 0)) / all; return rect(x - t / 2, y0, x + t / 2, y1); });
};
const deskText = (text: string, icon: string) => pair(text, icon, 0, 96, 17, 18);

export const deskTidy: StudioModel = {
  ...BASE,
  label: "Organizador de mesa com nome",
  summary: "Lápis atrás, recados e clipes na frente, com o nome numa placa que troca sem cola.",
  elevation: 0.4,
  azimuth: -0.42,
  canvas: 140,
  maxNames: 6,
  presets: { size: 104, keep: () => false, own: named(deskText) },
  defaults: {
    body: "notes", width: 130, deep: 78, tall: 78, low: 34, wall: 1.2, ghost: true, ...PATTERN_DEFAULTS,
    colorA: "#7A4FD0", colorB: "#2B2350", colorC: "#FFFFFF", colorP: "#E5DCF8",
  },
  groups: [
    {
      label: "Organizador",
      open: true,
      fields: [
        choice("body", "Divisões", Object.fromEntries(Object.entries(TIDY).map(([key, [name, back, front]]) => [key, [name, () => subtract(rr(44, 30, 3), subtract(subtract(rr(41, 27, 2), [rect(-22, -2, 22, -0.6)]), [...fences(back, 41, -1, 14, 1.4), ...fences(front, 41, -14, -1, 1.4)]))]]))),
        { kind: "toggle", key: "ghost", label: "Mostrar os lápis", hint: "Só na tela." },
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorP"], { Uva: ["#7A4FD0", "#2B2350", "#FFFFFF", "#E5DCF8"], Céu: ["#3E9BE0", "#17375E", "#FFFFFF", "#D6EAFA"], Menta: ["#9ADBCB", "#17544A", "#FFFFFF", "#D7F0E9"], Chiclete: ["#F9A8C4", "#B32763", "#FFFFFF", "#FDE2EC"], Carbono: ["#2A2D3A", "#2A2D3A", "#FFC93C", "#FFE08A"], Giz: ["#F4F1EA", "#FFFFFF", "#E5533D", "#F08A79"] }), color("colorA", "Organizador"), color("colorC", "Placa"), color("colorB", "Nome")] },
    { label: "Medidas", fields: [field("width", "Largura", [110, 176, 2], "Com 130 mm, o bloco de recados de 76 mm cabe na frente."), field("deep", "Profundidade", [66, 110, 2]), field("tall", "Altura atrás", [60, 110, 1]), field("low", "Altura na frente", [30, 46, 1]), field("wall", "Parede", [0.8, 2, 0.2], "1,2 mm já fica firme e gasta pouco.")] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 104 }, objects: deskText(text, "star"), border: noBorder }),
  rename: renameBeside(72, 17),
  printNotes: ["O organizador sai de uma cor só, em pé. A placa do nome imprime deitada e desce nos trilhos da frente.", "Trocou de dono? Imprima só a placa.", NO_SUPPORT],
  build(design0, params): Built {
    const [W, D, H, low, t] = [num(params, "width"), num(params, "deep"), num(params, "tall"), num(params, "low"), num(params, "wall")];
    const [, back, front] = TIDY[String(params.body)] ?? TIDY.notes;
    const outline = rr(W, D, 4);
    const middle = -D / 2 + Math.round(D * 0.45);
    const inner = offset(outline, -t);
    const rows = [rect(-W / 2, middle - t / 2, W / 2, middle + t / 2)];
    const behind = [rect(-W / 2, middle - t / 2, W / 2, D)];
    const high = fences(back, W - t * 2, middle, D / 2, t);
    const short = fences(front, W - t * 2, -D / 2, middle, t);
    const shell = intersect(union([...subtract(outline, inner), ...rows, ...high, ...short]), outline);
    const top = intersect(union([...subtract(outline, inner), ...rows, ...high]), intersect(outline, behind));
    const [pw, ph] = [W - 18, low - 6];
    const ledge = 2.6;
    const rails = grooves(pw, -D / 2);
    // A lateral desce da altura de trás até a da frente numa curva só.
    const far = -D / 2 + 5;
    const curve = Array.from({ length: 17 }, (_, i): Point => { const s = i / 16; return [middle + (far - middle) * s, low + (H - low) * (1 - s) ** 2.2]; });
    const wing = [normalize([[middle + 1, low - 0.6], [middle + 1, H], ...curve, [far, low - 0.6]])];
    const sides: Slab[] = [90, -90].map((turn) => ({ part: "Corpo", color: "a", region: turn > 0 ? wing : mirror(wing), z0: 0, z1: t, upright: { distance: W / 2 - t, turn } }));
    const foot = unite(outline, [rect(-pw / 2 - RAIL.loose - 2.2, -D / 2 - RAIL.thick - RAIL.loose, pw / 2 + RAIL.loose + 2.2, -D / 2 + 1)]);
    const slabs = clean([
      { part: "Corpo", color: "a", region: offset(foot, -0.3), z0: 0, z1: 0.4 },
      { part: "Corpo", color: "a", region: foot, z0: 0.4, z1: 1.4 },
      { part: "Corpo", color: "a", region: unite(shell, subtract(foot, outline)), z0: 1.4, z1: ledge },
      { part: "Corpo", color: "a", region: unite(shell, rails), z0: ledge, z1: low },
      { part: "Corpo", color: "a", region: top, z0: low, z1: H },
      ...sides,
    ] as Slab[]);
    const plate = rr(pw, ph, 2);
    const design = seated(design0, pw - 9, ph - 4);
    const drawn = designRegion(design);
    const kept = intersect(drawn, [rect(-pw / 2 + 2.6, -ph / 2 + 1, pw / 2 - 2.6, ph / 2 - 1)]);
    const print = printOn(intersect(plate, [rect(-pw / 2 + 1.6, -ph, pw / 2 - 1.6, ph)]), params, kept);
    const center = ledge + ph / 2 + 0.1;
    const pencils = ([[-0.36, 0.3, "#FF6B6B", 172], [-0.3, 0.18, "#FFC93C", 160], [-0.02, 0.28, "#2FA36B", 176], [0.06, 0.2, "#3E7BE0", 164], [0.34, 0.28, "#FF8A3D", 168]] as const);
    return {
      objects: [
        { name: "Placa do nome", slabs: slidingPlate(pw, ph, design, kept, print, params), shiftZ: D / 2 + RAIL.loose * 0.6, tray: "placa" },
        { name: "Organizador", slabs, lay: { y: -center, z: 0 }, tray: "corpo" },
      ],
      ghosts: on(params, "ghost") ? pencils.map(([x, y, hex, long], i) => ({ ...pencilUp(`Lápis ${i + 1}`, x * W, y * D, 1.4, long, hex), lay: { y: -center, z: 0 } })) : [],
      warnings: drawn.length ? cutWarning(drawn, kept) : [EMPTY],
      ground: -center,
      size: { width: W, height: H, depth: D + RAIL.thick + 1 },
      largest: { width: W, height: D + 4 },
      flat: [{ part: "Placa", color: "c", region: plate, z0: 0, z1: 1 }, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.2 }, ...paint("Nome", kept, 1, 2, design)],
    };
  },
};

// ---- Armário de escola em miniatura ----

const lockerText = (text: string, icon: string) => pair(text, icon, 0, 42, 11, 11);

export const miniLocker: StudioModel = {
  ...BASE,
  label: "Mini armário escolar",
  summary: "Armário de corredor em miniatura, com porta que abre, prateleiras e o nome. Até três portas.",
  elevation: 0.16,
  azimuth: 0.5,
  canvas: 70,
  maxNames: 8,
  presets: { size: 46, keep: () => false, own: named(lockerText) },
  defaults: {
    doors: 1, others: "", shelves: 2, open: 62, wide: 56, tall: 120, deep: 45, ...PATTERN_DEFAULTS,
    colorA: "#3E9BE0", colorB: "#FFFFFF", colorC: "#F4F1EA", colorP: "#7FC1F0",
  },
  groups: [
    {
      label: "Armário",
      open: true,
      fields: [
        field("doors", "Portas", [1, 3, 1], "", { unit: "" }),
        { kind: "text", key: "others", label: "Nomes das outras portas", hint: "Separe por vírgula. O da primeira é o do campo Nome.", placeholder: "Bia, Theo", most: 40, when: (params) => num(params, "doors") > 1 },
        field("shelves", "Prateleiras", [0, 4, 1], "", { unit: "" }),
        field("open", "Abrir a porta", [0, 110, 1], "Só na tela: a porta abre de verdade.", { unit: "°" }),
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorP"], { Céu: ["#3E9BE0", "#FFFFFF", "#F4F1EA", "#7FC1F0"], Vermelho: ["#D6453D", "#FFFFFF", "#F4F1EA", "#E5776F"], Uva: ["#7A4FD0", "#FFFFFF", "#E5DCF8", "#9D7AE2"], Chiclete: ["#F0558C", "#FFFFFF", "#FFE3EC", "#F985AE"], Menta: ["#2FB59B", "#FFFFFF", "#E6F6F2", "#74D2BF"], Carbono: ["#2A2D3A", "#FFC93C", "#3B3F50", "#454A5E"] }), color("colorA", "Portas"), color("colorC", "Armário"), color("colorB", "Nome")] },
    { label: "Medidas", fields: [field("wide", "Largura de cada porta", [50, 84, 1]), field("tall", "Altura", [90, 172, 2]), field("deep", "Profundidade", [35, 70, 1])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 46 }, objects: lockerText(text, "star"), border: noBorder }),
  rename: renameBeside(28, 11),
  printNotes: ["A dobradiça é um pedaço de filamento de 1,75 mm: encaixe a porta, passe o filamento de cima a baixo e corte rente.", "O armário imprime deitado de costas e a porta com a frente na mesa: a face sai lisa, com o nome embutido.", "Guarda borracha, clipes, moedas e bilhete. Não é para peso.", NO_SUPPORT],
  build(design0, params): Built {
    const [n, each, H, D] = [num(params, "doors"), num(params, "wide"), num(params, "tall"), num(params, "deep")];
    const t = 1.4;
    const W = n * (each + t) + t;
    const outer = rr(W, H, 2.4);
    const [r, pinR, gap] = [2.3, 1.05, 0.35];
    const cells = Array.from({ length: n }, (_, i) => { const x = -W / 2 + t + i * (each + t); return rect(x, -H / 2 + t, x + each, H / 2 - t); });
    const axes = cells.map((cell) => boundsOf([cell])!.minX + 3.2);
    const frame = subtract(outer, cells);
    const shelves = Array.from({ length: num(params, "shelves") }, (_, i) => { const y = -H / 2 + t + ((H - t * 2) * (i + 1)) / (num(params, "shelves") + 1); return rect(-W / 2 + 0.5, y - t / 2, W / 2 - 0.5, y + t / 2); });
    const axisZ = D - r;
    const stopTop = D - 2.9;
    const lip = (into: number) => cells.map((cell) => { const box = boundsOf([cell])!; return rect(box.maxX - into, box.minY + 8, box.maxX + 0.2, box.maxY - 8); });
    const body: Slab[] = [
      { part: "Armário", color: "c", region: offset(outer, -0.3), z0: 0, z1: 0.4 },
      { part: "Armário", color: "c", region: outer, z0: 0.4, z1: 1.4 },
      { part: "Armário", color: "c", region: unite(frame, shelves), z0: 1.4, z1: D - 9 },
    ];
    const cuts = [D - 9, ...Array.from({ length: 6 }, (_, i) => stopTop - 2 + (i * 2) / 5), axisZ - pinR, axisZ - pinR * 0.6, axisZ, axisZ + pinR * 0.6, axisZ + pinR, D].sort((a, b) => a - b);
    cuts.slice(1).forEach((z1, i) => {
      const middle = (cuts[i] + z1) / 2;
      const half = Math.sqrt(Math.max(0, pinR ** 2 - (middle - axisZ) ** 2));
      const into = middle > stopTop - 2 && middle < stopTop ? middle - (stopTop - 2) + 0.3 : 0;
      if (z1 - cuts[i] > 0.01) body.push({ part: "Armário", color: "c", region: subtract(unite(frame, into ? lip(into) : []), half > 0.05 ? axes.map((x) => rect(x - half, -H, x + half, H)) : []), z0: cuts[i], z1 });
    });
    const h = H / 2 - t - gap;
    const end = each - 3.2 - gap;
    const names = ["", ...split(params, "others", 2)];
    const center = (end - 1) / 2;
    const slit = (y: number) => rr(each * 0.46, 2, 0.95, center, y);
    const vents = [0, 1, 2].flatMap((i) => [...slit(h - 8 - i * 5), ...slit(-h + 8 + i * 5)]);
    const pull = circle(13, end + 1.5, 0);
    const design = seated(design0, each - 16, 15, center, h * 0.42);
    const drawn = designRegion(design);
    const levels = [0, 0.2, 0.4, 0.6, 0.9, 1.25, 1.6, 2, 2.4, 2.8, 3.35, 3.7, 4, 4.3, 4.6];
    const doors = cells.map((_, i): BuiltObject => {
      const ink = i ? write(names[i] ?? "", each - 18, 10, center, h * 0.42) : intersect(drawn, [rect(2, -h + 1, end - 2, h - 1)]);
      const face = [rect(0, -h, end, h)];
      const print = printOn(face, params, ink, [...vents, ...pull]);
      const slabs: Slab[] = [];
      for (let k = 1; k < levels.length; k++) {
        const [z0, z1] = [levels[k - 1], levels[k]];
        const middle = (z0 + z1) / 2;
        const c = Math.sqrt(Math.max(0.01, r ** 2 - (middle - r) ** 2));
        const hole = Math.sqrt(Math.max(0, pinR ** 2 - (middle - r) ** 2));
        const bump = middle > 1 && middle < 2.4 ? [...circle(1.8, end - 0.45, h * 0.6), ...circle(1.8, end - 0.45, -h * 0.6)] : [];
        const region = subtract(subtract(unite([rect(-c, -h, middle < 2.4 ? end - (k === 1 ? 0.2 : 0) : c, h)], bump), middle < 2.4 ? [...vents, ...pull] : []), hole > 0.05 ? [rect(-hole, -H, hole, H)] : []);
        slabs.push({ part: "Porta", color: "a", region: mirror(middle < 0.6 ? subtract(region, [...ink, ...print]) : region), z0, z1 });
      }
      const marks: Slab[] = [{ part: "Estampa", color: "p", region: mirror(print), z0: 0, z1: 0.6 }, ...(i ? [{ part: "Nome", color: "b", region: mirror(ink), z0: 0, z1: 0.6 } as Slab] : paint("Nome", ink, 0, 0.6, design).map((slab) => ({ ...slab, region: mirror(slab.region) })))];
      const open = (((i ? 0 : 1) * num(params, "open")) * Math.PI) / 180;
      return { name: `Porta ${i + 1}`, slabs: clean([...slabs, ...marks]), faceDown: true, turn: (-open * 180) / Math.PI, shiftX: axes[i] - r * Math.sin(open), shiftZ: D - r + r * Math.cos(open), tray: "portas" };
    });
    const shown = intersect(drawn, [rect(2, -h + 1, end - 2, h - 1)]);
    return {
      objects: [{ name: "Armário", slabs: clean(body), tray: "armário" }, ...doors],
      warnings: [...(drawn.length ? cutWarning(drawn, shown) : [EMPTY]), ...(W > 177 ? ["Passa da mesa de 180 mm. Use portas mais estreitas ou a mesa de 256 mm."] : [])],
      ground: -H / 2,
      size: { width: W, height: H, depth: D },
      largest: { width: W, height: H },
      flat: [{ part: "Porta", color: "a", region: moved(subtract([rect(0, -h, end, h)], [...vents, ...pull]), -center, -h * 0.42), z0: 0, z1: 1 }, ...paint("Nome", shown, 1, 2, design).map((slab) => ({ ...slab, region: moved(slab.region, -center, -h * 0.42) }))],
    };
  },
};

// ---- Porta-marcadores de quadro ----

const railText = (text: string, icon: string) => pair(text, icon, 0, 66, 14, 15);

export const markerRail: StudioModel = {
  ...BASE,
  label: "Porta-marcadores de quadro",
  summary: "Gruda no quadro branco com ímã e guarda as canetas, com o nome da turma ou de quem ensina.",
  elevation: 0.3,
  azimuth: -0.4,
  canvas: 110,
  maxNames: 10,
  presets: { size: 72, keep: () => false, own: named(railText) },
  defaults: {
    count: 4, pen: 19, hold: "10x2", tall: 66, low: 44, ghost: true, ...PATTERN_DEFAULTS,
    colorA: "#17375E", colorB: "#17375E", colorC: "#FFFFFF", colorP: "#D6EAFA",
  },
  groups: [
    {
      label: "Porta-marcadores",
      open: true,
      fields: [
        field("count", "Marcadores", [2, 6, 1], "", { unit: "" }),
        choice("hold", "Como prende", { "8x3": "Ímã 8 × 3 mm", "10x2": "Ímã 10 × 2 mm", tape: "Fita dupla face" }, { hint: "Quatro ímãs, colados nos furos de trás." }),
        { kind: "toggle", key: "ghost", label: "Mostrar os marcadores", hint: "Só na tela." },
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorP"], { Marinho: ["#17375E", "#17375E", "#FFFFFF", "#D6EAFA"], Uva: ["#7A4FD0", "#2B2350", "#FFFFFF", "#E5DCF8"], Menta: ["#2FB59B", "#17544A", "#FFFFFF", "#D7F0E9"], Giz: ["#F4F1EA", "#FFFFFF", "#256B4B", "#3B8A66"], Chiclete: ["#F0558C", "#B32763", "#FFFFFF", "#FDE2EC"] }), color("colorA", "Corpo"), color("colorC", "Placa"), color("colorB", "Nome")] },
    { label: "Medidas", fields: [field("pen", "Grossura do marcador", [12, 26, 0.5], "De quadro branco: 17 a 19 mm."), field("tall", "Altura atrás", [50, 100, 1]), field("low", "Altura na frente", [34, 60, 1])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 72 }, objects: railText(text, "star"), border: noBorder }),
  rename: renameBeside(46, 14),
  printNotes: ["Cole o ímã com cola instantânea e confira o lado antes: os quatro têm de puxar o quadro.", "Tampa para baixo: a tinta do marcador rende mais assim.", "A placa do nome desce nos trilhos e troca sem imprimir o resto.", NO_SUPPORT],
  build(design0, params): Built {
    const [n, pen, H, low] = [num(params, "count"), num(params, "pen"), num(params, "tall"), num(params, "low")];
    const t = 1.2;
    const bay = pen + 1.6;
    const W = n * (bay + t) + t;
    const D = bay + t * 2;
    const outline = rr(W, D, 3);
    const bays = Array.from({ length: n }, (_, i) => rr(bay, bay, 2, -W / 2 + t + bay / 2 + i * (bay + t), 0)).flat();
    const shell = subtract(outline, bays);
    const [pw, ph] = [W - 8, low - 5];
    const ledge = 2.6;
    const rails = grooves(pw, -D / 2);
    const foot = unite(outline, [rect(-pw / 2 - RAIL.loose - 2.2, -D / 2 - RAIL.thick - RAIL.loose, pw / 2 + RAIL.loose + 2.2, -D / 2 + 1)]);
    const [magnet, thick] = params.hold === "tape" ? [0, 0] : params.hold === "8x3" ? [8, 3] : [10, 2];
    const spots = [-1, 1].flatMap((side) => [0.2, 0.8].map((up): Point => [side * (W / 2 - magnet / 2 - 3), H * up]));
    const wells = magnet ? spots.flatMap(([x, y]) => circle(magnet + 0.3, x, y)) : [];
    const back = [rect(-W / 2 + 2, 0, W / 2 - 2, H)];
    const rear: Slab[] = magnet ? [{ part: "Corpo", color: "a", region: subtract(back, wells), z0: -0.2, z1: thick + 0.2, upright: { distance: D / 2, turn: 180 } }] : [];
    const slope = Array.from({ length: 13 }, (_, i) => i / 12);
    const wing = [normalize([[D / 2 - 1, low - 0.6], [D / 2 - 1, H], ...slope.map((s): Point => [D / 2 - t - (D - t - 3) * s, low + (H - low) * (1 - s) ** 2]), [-D / 2 + 3, low - 0.6]])];
    const walls: Slab[] = [90, -90].map((turn) => ({ part: "Corpo", color: "a", region: turn > 0 ? wing : mirror(wing), z0: 0, z1: t, upright: { distance: W / 2 - t, turn } }));
    const slabs = clean([
      { part: "Corpo", color: "a", region: offset(foot, -0.3), z0: 0, z1: 0.4 },
      { part: "Corpo", color: "a", region: foot, z0: 0.4, z1: 1.6 },
      { part: "Corpo", color: "a", region: unite(shell, subtract(foot, outline)), z0: 1.6, z1: ledge },
      { part: "Corpo", color: "a", region: unite(shell, rails), z0: ledge, z1: low },
      { part: "Corpo", color: "a", region: intersect(outline, [rect(-W, D / 2 - t, W, D)]), z0: low, z1: H },
      ...walls,
      ...rear,
    ] as Slab[]);
    const plate = rr(pw, ph, 2);
    const design = seated(design0, pw - 9, ph - 8);
    const drawn = designRegion(design);
    const kept = intersect(drawn, [rect(-pw / 2 + 2.6, -ph / 2 + 1, pw / 2 - 2.6, ph / 2 - 1)]);
    const print = printOn(intersect(plate, [rect(-pw / 2 + 1.6, -ph, pw / 2 - 1.6, ph)]), params, kept);
    const center = ledge + ph / 2 + 0.1;
    const inks = ["#1F2233", "#2B6FD6", "#D6453D", "#2FA36B", "#7A4FD0", "#FF8A3D"];
    const pens = Array.from({ length: n }, (_, i): BuiltObject => {
      const x = -W / 2 + t + bay / 2 + i * (bay + t);
      const shape = (d: number) => circle(d, x, 0);
      return { name: `Marcador ${i + 1}`, slabs: [{ part: "Tampa", color: inks[i] as SlabColor, region: shape(pen - 0.6), z0: 1.6, z1: 46 }, { part: "Corpo do marcador", color: "#F4F4F2", region: shape(pen - 2), z0: 46, z1: 112 }, { part: "Ponta", color: inks[i] as SlabColor, region: shape(pen - 3), z0: 112, z1: 118 }], lay: { y: -center, z: 0 } };
    });
    return {
      objects: [
        { name: "Placa do nome", slabs: slidingPlate(pw, ph, design, kept, print, params), shiftZ: D / 2 + RAIL.loose * 0.6, tray: "placa" },
        { name: "Porta-marcadores", slabs, lay: { y: -center, z: 0 }, tray: "corpo" },
      ],
      ghosts: on(params, "ghost") ? pens : [],
      warnings: drawn.length ? cutWarning(drawn, kept) : [EMPTY],
      ground: -center,
      size: { width: W, height: H, depth: D + thick + RAIL.thick + 1 },
      largest: { width: W, height: D + 8 },
      flat: [{ part: "Placa", color: "c", region: plate, z0: 0, z1: 1 }, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.2 }, ...paint("Nome", kept, 1, 2, design)],
    };
  },
};

// ---- Passe da sala ----

/** Duas pessoas lado a lado, como na porta do banheiro. */
function people(side: number, x: number, y: number): Poly[] {
  const one = (dx: number, skirt: boolean) => union([...circle(3.4, dx, 7.6), ...rr(5, 6.6, 1.6, dx, 2.2), ...(skirt ? [normalize([[dx - 1.9, 3], [dx + 1.9, 3], [dx + 4, -3.6], [dx - 4, -3.6]])] : []), ...rr(1.9, 9, 0.9, dx - 1.35, -4.4), ...rr(1.9, 9, 0.9, dx + 1.35, -4.4)]);
  return fitted(unite(unite(one(-5.4, false), one(5.4, true)), rr(0.9, 17, 0.4, 0, 0)), side, side, x, y);
}
const PASSES: [text: string, icon: string][] = [["Banheiro", ""], ["Bebedouro", "drop"], ["Biblioteca", "book"], ["Secretaria", "phone"], ["Enfermaria", "cross"], ["Ajudante do dia", "star"], ["Líder da fila", "crown"], ["Quadra", "ball"], ["Informática", "laptop"], ["Artes", "palette"]];
const passIcon = (key: string, side: number, x: number, y: number) => { const icon = PASSES.find(([text]) => text === key)?.[1]; return icon === "" ? people(side, x, y) : symbol(icon ?? "star", side, x, y); };
const CARDS = { badge: "Crachá", round: "Redondo", pencil: "Lápis", cloud: "Nuvem" } as const;
function passShape(kind: string): { plate: Poly[]; ear: Point; icon: [number, number, number]; text: [number, number, number, number]; name: [number, number, number, number] } {
  if (kind === "round") return { plate: unite(circle(84), rr(18, 16, 6, 0, 43)), ear: [0, 45], icon: [0, 17, 25], text: [0, -8, 64, 10], name: [0, -25, 46, 8] };
  if (kind === "pencil") return { plate: unite(rr(52, 78, 5, 0, 12), [normalize([[-26, -20], [26, -20], [3, -56], [-3, -56]])]), ear: [0, 44], icon: [0, 22, 26], text: [0, -2, 44, 10], name: [0, -18, 42, 7.5] };
  if (kind === "cloud") return { plate: soft(union([...circle(46, -20, 2), ...circle(54, 6, 10), ...circle(40, 30, -2), ...circle(36, -34, -8), ...rr(96, 42, 20, 0, -15), ...rr(18, 18, 6, 6, 36)]), 0.6, 2), ear: [6, 39], icon: [5, 15, 23], text: [0, -9, 74, 10], name: [0, -25, 60, 7.5] };
  return { plate: rr(60, 92, 8), ear: [0, 39.5], icon: [0, 16, 28], text: [0, -12, 50, 11], name: [0, -32, 48, 8] };
}
const teacherText = (text: string, icon: string) => pair(text, icon, 0, 48, 8, 8.4);

export const hallPass: StudioModel = {
  ...BASE,
  label: "Passe da sala",
  summary: "Banheiro, bebedouro, biblioteca, ajudante do dia: um passe para cada saída, com o nome de quem ensina.",
  elevation: 0.14,
  azimuth: -0.2,
  canvas: 70,
  maxNames: 6,
  presets: { size: 52, keep: () => false, own: named(teacherText) },
  defaults: {
    body: "badge", passes: "Banheiro,Bebedouro,Biblioteca,Ajudante do dia", tones: "Quatro cores", thick: 2.6, rim: true, ...PATTERN_DEFAULTS,
    colorA: "#7A4FD0", colorB: "#FFFFFF", colorC: "#FFC94D", colorP: "#9D7AE2",
  },
  groups: [
    {
      label: "Passes",
      open: true,
      fields: [
        { kind: "picks", key: "passes", label: "Quais passes", hint: "Sai um de cada. Também dá para escrever os seus.", options: PASSES.map(([text]) => ({ key: text, label: text, art: () => passIcon(text, 24, 0, 0) })), own: "Outro passe", most: 8 },
        choice("body", "Formato", art(CARDS, (kind) => { const one = passShape(kind); return subtract(one.plate, circle(7, ...one.ear)); })),
        { kind: "toggle", key: "rim", label: "Filete na borda" },
      ],
    },
    { label: "Cores", open: true, fields: [huesField("Cores dos passes"), color("colorA", "Passes", "", (params) => params.tones === "one"), color("colorB", "Desenho e letras")] },
    { label: "Medidas", fields: [field("thick", "Espessura", [2, 4, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 52 }, objects: teacherText(text, ""), border: noBorder }),
  rename: renameBeside(38, 8),
  printNotes: ["O furo aceita fita, argola ou gancho na parede.", "Desenho e letras ficam rentes à face: é só passar um pano com álcool.", "Cada cor de passe vai numa placa.", NO_SUPPORT],
  build(design0, params): Built {
    const one = passShape(String(params.body));
    const T = num(params, "thick");
    const plate = subtract(one.plate, circle(6.4, ...one.ear));
    const design = seated(design0, one.name[2], one.name[3], one.name[0], one.name[1]);
    const drawn = designRegion(design);
    const kept = intersect(drawn, offset(plate, -3));
    const rim = on(params, "rim") ? subtract(subtract(offset(plate, -1.6), offset(plate, -2.5)), circle(13, ...one.ear)) : [];
    const passes = listed(params, "passes").slice(0, 8);
    const side = boundsOf(plate)!;
    const [w, h] = [side.maxX - side.minX, side.maxY - side.minY];
    const columns = passes.length > 4 ? Math.ceil(passes.length / 2) : passes.length;
    const rows = Math.ceil(passes.length / columns);
    const made = passes.map((text, i): { tone: SlabColor; slabs: Slab[]; x: number; y: number } => {
      const sign = passIcon(text, one.icon[2], one.icon[0], one.icon[1]);
      const words = text.split(" ");
      const [first, rest] = halves(text);
      const [tx, ty, tw, th] = one.text;
      const label = text.length > 10 && words.length > 1 ? [...write(first, tw, th * 0.62, tx, ty + th * 0.42), ...write(rest, tw, th * 0.62, tx, ty - th * 0.5)] : write(text, tw, th, tx, ty);
      const ink = [...sign, ...label, ...rim];
      const tone = hueOf(params, i, "a");
      const print = printOn(offset(plate, on(params, "rim") ? -2.4 : -0.6), params, kept, ink);
      const row = Math.floor(i / columns);
      const inRow = Math.min(columns, passes.length - row * columns);
      return { tone, slabs: clean([...token("Passe", tone, plate, [{ part: "Desenho", color: "b", region: union(ink) }, { part: "Estampa", color: "p", region: print }], T).map((slab) => (slab.part === "Passe" && slab.z1 > T - 0.6 ? { ...slab, region: subtract(slab.region, kept) } : slab)), ...paint("Nome", kept, T - 0.6, T, design)]), x: (i % columns - (inRow - 1) / 2) * (w + 7), y: ((rows - 1) / 2 - row) * (h + 7) };
    });
    return {
      objects: byTray(made.map(({ slabs, x, y, tone }, i) => ({ name: passes[i], slabs: slabs.map((slab) => ({ ...slab, region: moved(slab.region, 0, y) })), shiftX: x, tray: String(tone) }))),
      warnings: [...(passes.length ? [] : ["Escolha ao menos um passe."]), ...cutWarning(drawn, kept)],
      ground: side.minY - ((rows - 1) / 2) * (h + 7),
      size: { width: w, height: h, depth: T },
      largest: { width: w, height: h },
      flat: made[0] ? made[0].slabs.map((slab) => ({ ...slab, region: moved(slab.region, -one.name[0], -one.name[1] - made[0].y) })) : [],
    };
  },
};

// ---- Moedas de recompensa ----

const PRAISES: [text: string, icon: string][] = [["Muito bem", "star"], ["Leitura nota 10", "book"], ["Capricho", "sparkle"], ["Bom colega", "heart"], ["Ajudante", "sun"], ["Sem falta", "calendar"], ["Criatividade", "palette"], ["Superação", "rocket"], ["Organização", "ruler"], ["Campeão", "trophy"], ["Campeã", "medal"], ["Coragem", "bolt"]];
const COINS = { round: "Redonda", scallop: "Ondulada", hex: "Hexagonal", gear: "Serrilhada" } as const;
function coinShape(kind: string, d: number): Poly[] {
  const r = d / 2;
  const ring = (count: number, draw: (x: number, y: number) => Poly[]) => Array.from({ length: count }, (_, i) => draw(Math.cos((i / count) * Math.PI * 2) * r, Math.sin((i / count) * Math.PI * 2) * r)).flat();
  if (kind === "scallop") return soft(unite(circle(d - 3), ring(16, (x, y) => circle(d * 0.16, x * 0.92, y * 0.92))), 0.2, 0.6);
  if (kind === "hex") return soft([normalize(Array.from({ length: 6 }, (_, i): Point => [Math.cos((i * Math.PI) / 3) * r * 1.06, Math.sin((i * Math.PI) / 3) * r * 1.06]))], 2);
  if (kind === "gear") return subtract(circle(d), ring(36, (x, y) => circle(1.5, x * 1.01, y * 1.01)));
  return circle(d);
}
const coinText = (text: string, icon: string) => pair(text, icon, 0, 27, 7, 7.5);

export const rewardCoins: StudioModel = {
  ...BASE,
  label: "Moedas de recompensa",
  summary: "Elogio ou valor de um lado, nome de quem ensina do outro. Para juntar e trocar por um combinado.",
  elevation: 0.95,
  azimuth: -0.2,
  canvas: 42,
  maxNames: 6,
  presets: { size: 30, keep: () => false, own: named(coinText) },
  defaults: {
    front: "praise", praises: "Muito bem,Leitura nota 10,Capricho,Bom colega,Ajudante,Criatividade", values: "1,5,10,20,50", body: "scallop", copies: 2, size: 38, thick: 3, tones: "Quatro cores", ...PATTERN_DEFAULTS,
    colorA: "#FFC93C", colorB: "#FFFFFF", colorC: "#FFFFFF", colorP: "#FFE08A",
  },
  groups: [
    {
      label: "Moedas",
      open: true,
      fields: [
        choice("front", "Na frente", { praise: "Elogios", value: "Valores" }),
        { kind: "picks", key: "praises", label: "Elogios", hint: "Uma moeda para cada. Escreva também os seus.", options: PRAISES.map(([text, icon]) => ({ key: text, label: text, art: () => symbol(icon, 24, 0, 0) })), own: "Outro elogio", most: 12, when: (params) => params.front === "praise" },
        { kind: "picks", key: "values", label: "Valores", options: ["1", "2", "5", "10", "20", "50", "100"].map((key) => ({ key, label: key })), own: "Outro valor", most: 10, when: (params) => params.front === "value" },
        field("copies", "Quantas de cada", [1, 10, 1], "", { unit: "" }),
        choice("body", "Borda", art(COINS, (kind) => subtract(coinShape(kind, 34), offset(coinShape(kind, 34), -3.4)))),
      ],
    },
    { label: "Cores", open: true, fields: [huesField("Cores das moedas"), color("colorA", "Moedas", "", (params) => params.tones === "one"), color("colorC", "Desenho e letras"), color("colorB", "Nome no verso")] },
    { label: "Medidas", fields: [field("size", "Diâmetro", [30, 50, 1]), field("thick", "Espessura", [2.4, 4, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 30 }, objects: coinText(text, ""), border: noBorder }),
  rename: renameBeside(18, 7),
  printNotes: ["Cada cor vai numa placa: uma troca de cor no começo, para o nome, e uma no fim, para o desenho.", "O nome sai na face de baixo, embutido. Mesa lisa deixa o verso brilhando.", SMALL, NO_SUPPORT],
  build(design0, params): Built {
    const [d, T, copies] = [num(params, "size"), num(params, "thick"), num(params, "copies")];
    const outline = coinShape(String(params.body), d);
    const face = params.front === "value" ? listed(params, "values").slice(0, 10) : listed(params, "praises").slice(0, 12);
    const room = d - 9;
    const design = seated(design0, room, room * 0.5);
    const drawn = designRegion(design);
    const back = intersect(drawn, offset(outline, -2));
    const print = printOn(offset(outline, -1), params, back);
    const ring = subtract(circle(d - 5.6), circle(d - 7.2));
    const coin = (text: string, i: number) => {
      const icon = PRAISES.find(([key]) => key === text)?.[1] ?? "star";
      const words = text.split(" ");
      const [first, rest] = halves(text);
      const two = text.length > 9 && words.length > 1;
      const wide = (y: number) => 2 * Math.sqrt(Math.max(1, (d / 2 - 4.8) ** 2 - (Math.abs(y) + d * 0.05) ** 2));
      const say = two ? [...write(first, wide(-d * 0.07), d * 0.105, 0, -d * 0.07), ...write(rest, wide(-d * 0.22), d * 0.105, 0, -d * 0.215)] : write(text, wide(-d * 0.12), d * 0.15, 0, -d * 0.13);
      const ink = params.front === "value" ? [...write(text, d * 0.56, d * 0.4, 0, d * 0.02), ...[-1, 0, 1].flatMap((side) => symbol("star", d * 0.07, side * d * 0.11, -d * 0.29))] : [...symbol(icon, d * 0.33, 0, two ? d * 0.17 : d * 0.13), ...say];
      const tone = hueOf(params, i, "a");
      return { tone, slabs: twoFaced("Moeda", tone, outline, back, print, [{ part: "Desenho", color: "c", region: union([...ring, ...ink]) }], T, design) };
    };
    const kinds = face.map((text, i) => ({ text, ...coin(text, i) }));
    const columns = Math.max(1, Math.min(4, Math.ceil(Math.sqrt(kinds.length * 1.4))));
    const rows = Math.ceil(kinds.length / columns);
    const step = d + 7;
    const place = (i: number) => { const row = Math.floor(i / columns); const inRow = Math.min(columns, kinds.length - row * columns); return { x: (i % columns - (inRow - 1) / 2) * step, z: (row - (rows - 1) / 2) * step }; };
    const objects = kinds.flatMap(({ text, slabs, tone }, i) => Array.from({ length: copies }, (_, n): BuiltObject => ({ name: n ? `${text} ${n + 1}` : text, slabs, lay: { y: 0, z: place(i).z }, shiftX: place(i).x, hidden: n > 0, tray: String(tone) })));
    // Uma virada, na frente: mostra o verso.
    const turnedOver: BuiltObject[] = kinds.length ? [{ name: "Verso", slabs: kinds[0].slabs, lay: { y: 0, z: 0 }, swing: { y: T / 2, z: 0, degrees: 180 }, turn: 180, shiftX: -d * 0.28, shiftZ: (rows / 2) * step + d * 0.5 }] : [];
    return {
      objects: byTray(objects),
      ghosts: turnedOver.map((one) => ({ ...one, printed: true })),
      warnings: [...(kinds.length ? [] : ["Escolha ao menos uma moeda."]), ...cutWarning(drawn, back)],
      ground: 0,
      size: { width: d, height: d, depth: T },
      largest: { width: d, height: d },
      flat: [{ part: "Moeda", color: kinds[0]?.tone ?? "a", region: outline, z0: 0, z1: 1 }, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.2 }, ...paint("Nome", back, 1, 2, design)],
      notes: [`${kinds.length * copies} moedas no total.`],
    };
  },
};

// ---- Roleta da sala ----

const SPINS: Record<string, [string, string]> = {
  numbers: ["Números", ""],
  prizes: ["Prêmios", "Adesivo, Sentar com um amigo, Escolher a música, 5 min de recreio, Sem lição, Ajudante, Bala, Gire de novo"],
  tasks: ["Tarefas", "Quadro, Fila, Livros, Lixo, Plantas, Luz, Janelas, Caderno"],
  moves: ["Movimento", "Pular, Girar, Agachar, Bater palmas, Dançar, Alongar, Correr parado, Estátua"],
  own: ["Escrever os meus", ""],
};
const wheelTitle = (text: string, icon: string) => pair(text, icon, 0, 88, 12, 13);

export const classSpinner: StudioModel = {
  ...BASE,
  label: "Roleta da sala",
  summary: "Gire a seta e sorteie: nomes da turma, tarefas, prêmios ou números. Você escreve cada casa.",
  elevation: 0.2,
  azimuth: -0.24,
  canvas: 120,
  maxNames: 6,
  presets: { size: 96, keep: () => false, own: named(wheelTitle) },
  defaults: {
    kind: "tasks", items: "Ana, Bia, Caio, Davi, Eva, Gael, Lia, Theo", count: 10, turn: 24, size: 146, loose: 0.35, hang: "none", ...PATTERN_DEFAULTS,
    colorA: "#2B2350", colorB: "#FFFFFF", colorC: "#F0558C", colorD: "#3E9BE0", colorE: "#FFC93C", colorP: "#4A3F7A",
  },
  groups: [
    {
      label: "Roleta",
      open: true,
      fields: [
        choice("kind", "O que sortear", Object.fromEntries(Object.entries(SPINS).map(([key, [label]]) => [key, label]))),
        { kind: "text", key: "items", label: "Casas da roleta", hint: "Separe por vírgula. De 2 a 16.", placeholder: "Ana, Bia, Caio", most: 220, when: (params) => params.kind === "own" },
        field("count", "Quantos números", [2, 16, 1], "", { unit: "", when: (params) => params.kind === "numbers" }),
        field("turn", "Girar a seta", [0, 360, 1], "Só na tela: a seta gira de verdade.", { unit: "°" }),
        hangField("Na mesa não precisa de furo. Na parede, escondido usa dois parafusos."),
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorD", "colorE", "colorP"], { Festa: ["#2B2350", "#FFFFFF", "#F0558C", "#3E9BE0", "#FFC93C", "#4A3F7A"], Praia: ["#17544A", "#FFFFFF", "#2FB59B", "#FF8A5C", "#FFD34E", "#2F7568"], Doce: ["#7A1F4A", "#FFFFFF", "#F985AE", "#B79CF0", "#FFC9DA", "#9C3A68"], Giz: ["#256B4B", "#FFFFFF", "#3B8A66", "#1E5A3F", "#B9824E", "#2F7E5A"] }), color("colorC", "Casas"), color("colorD", "Casas alternadas"), color("colorE", "Seta", "Com número ímpar de casas, também uma delas."), color("colorA", "Fundo"), color("colorB", "Letras")] },
    { label: "Medidas", fields: [field("size", "Diâmetro", [110, 220, 2], "Até 150 mm cabe na mesa de 180 mm, com a faixa do nome."), field("loose", "Folga da seta", [0.2, 0.7, 0.05], "Seta presa? Aumente.")] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 96 }, objects: wheelTitle(text, "star"), border: noBorder }),
  rename: renameBeside(70, 12),
  printNotes: ["Três peças: roleta, seta e botão. O botão entra com pressão no pino e a seta fica solta no meio.", "Lixe de leve o pino se a seta raspar. Um pingo de óleo de máquina faz girar mais.", "As casas ficam rentes à face: as cores só trocam nas últimas camadas.", NO_SUPPORT],
  build(design0, params): Built {
    const R = num(params, "size") / 2;
    const loose = num(params, "loose");
    const T = params.hang === "hidden" ? 5 : 2.6;
    const kind = String(params.kind);
    const items = (kind === "numbers" ? Array.from({ length: num(params, "count") }, (_, i) => String(i + 1)) : kind === "own" ? split(params, "items", 16) : split({ items: (SPINS[kind] ?? SPINS.tasks)[1] }, "items", 16));
    const n = Math.max(2, items.length);
    const step = 360 / n;
    const at = (r: number, a: number): Point => [Math.sin((a * Math.PI) / 180) * r, Math.cos((a * Math.PI) / 180) * r];
    const outer = R - 3;
    const sector = (i: number) => normalize([[0, 0], ...Array.from({ length: 17 }, (_, s): Point => at(outer, (i - 0.5 + s / 16) * step))]);
    const spokes = Array.from({ length: n }, (_, i) => turned([rect(-0.6, 0, 0.6, R)], -(i + 0.5) * step)).flat();
    const hub = circle(R * 0.28);
    const banner = rr(Math.min(R * 1.5, 150), 21, 7, 0, -R - 6);
    const disc = unite(circle(R * 2), banner);
    const plate = soft(disc, 0, 3);
    const number = kind === "numbers";
    const words = items.flatMap((text, i) => {
      const a = i * step;
      const wide = outer * (number ? 0.3 : 0.6);
      const high = Math.min(number ? R * 0.17 : R * 0.1, outer * 0.5 * Math.sin((step * Math.PI) / 360) * 1.5);
      if (number) return turned(write(text, wide, high, 0, outer * 0.8), -a);
      const left = a > 180;
      return turned(write(text, wide, high, (left ? -1 : 1) * outer * 0.64, 0), 90 - a + (left ? 180 : 0));
    });
    const tone = (i: number): "c" | "d" | "e" => (n % 2 && i === n - 1 ? "e" : i % 2 ? "d" : "c");
    const slices = (["c", "d", "e"] as const).map((key) => ({ key, region: subtract(Array.from({ length: n }, (_, i) => i).filter((i) => tone(i) === key).map(sector), [...spokes, ...words, ...hub, ...banner]) }));
    const design = seated(design0, boundsOf(banner)!.maxX * 2 - 12, 13.5, 0, -R - 6.5);
    const drawn = designRegion(design);
    const kept = intersect(drawn, offset(plate, -1));
    const print = printOn(subtract(banner, circle(R * 2)), params, kept);
    const ink = intersect(words, circle(outer * 2 - 1));
    // Parafuso à vista cai no risco entre duas casas, longe das letras; o escondido só pede altura.
    const near = (wanted: number) => at(R * 0.84, (Math.round(wanted / step - 0.5) + 0.5) * step);
    const spots: Point[] = params.hang === "front" ? [near(-55), near(55)] : [[-R * 0.5, R * 0.4], [R * 0.5, R * 0.4]];
    const cuts = hangCuts(params, spots, T);
    const levels = [...new Set([0, 0.4, T - 0.6, T, ...cuts.flatMap(({ from, to }) => [from, to])])].filter((z) => z >= 0 && z <= T).sort((a, b) => a - b);
    const post = 8;
    const screws = params.hang === "front" ? spots.flatMap(([x, y]) => circle(10.5, x, y)) : [];
    const face = levels.slice(1).map((z1, i): Slab => { const middle = (levels[i] + z1) / 2; return { part: "Roleta", color: "a", region: subtract(offset(plate, middle < 0.4 ? -0.3 : 0), [...(middle > T - 0.6 ? [...slices.flatMap(({ region }) => region), ...ink] : []), ...cuts.filter(({ from, to }) => middle > from && middle < to).flatMap((cut) => cut.region)]), z0: levels[i], z1 }; });
    const wheel = clean([
      ...face,
      ...slices.map(({ key, region }, i): Slab => ({ part: `Casas ${i + 1}`, color: key, region: subtract(region, screws), z0: T - 0.6, z1: T })),
      { part: "Letras", color: "b", region: subtract(ink, screws), z0: T - 0.6, z1: T },
      { part: "Roleta", color: "a", region: circle(post + 7), z0: T, z1: T + 0.6 },
      { part: "Roleta", color: "a", region: circle(post), z0: T + 0.6, z1: T + 6 },
      { part: "Roleta", color: "a", region: circle(post - 0.8), z0: T + 6, z1: T + 6.4 },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      ...paint("Nome", kept, T, T + 0.8, design),
    ] as Slab[]);
    const long = outer * 0.74;
    const arrow = subtract(soft(union([...circle(21), rect(-2.4, -long * 0.42, 2.4, long * 0.72), normalize([[-7.5, long * 0.66], [7.5, long * 0.66], [0, long]]), ...circle(13, 0, -long * 0.42)]), 0.8, 2), circle(post + loose * 2));
    const needle = clean([
      { part: "Seta", color: "e", region: offset(arrow, -0.3), z0: 0, z1: 0.4 },
      { part: "Seta", color: "e", region: arrow, z0: 0.4, z1: 2.2 },
      { part: "Seta", color: "e", region: offset(arrow, -0.4), z0: 2.2, z1: 2.6 },
    ] as Slab[]).map((slab) => ({ ...slab, region: turned(slab.region, -num(params, "turn")) }));
    const cap = circle(16);
    const button = clean([
      { part: "Botão", color: "a", region: subtract(offset(cap, -0.3), circle(post + 0.1)), z0: 0, z1: 0.4 },
      { part: "Botão", color: "a", region: subtract(cap, circle(post + 0.1)), z0: 0.4, z1: 2.8 },
      { part: "Botão", color: "a", region: cap, z0: 2.8, z1: 3.8 },
      { part: "Botão", color: "a", region: offset(cap, -0.7), z0: 3.8, z1: 4.5 },
    ] as Slab[]);
    const box = boundsOf(plate)!;
    return {
      objects: [{ name: "Roleta", slabs: wheel, tray: "roleta" }, { name: "Seta", slabs: needle, shiftZ: T + 0.7, tray: "seta" }, { name: "Botão", slabs: button, shiftZ: T + 3.5, tray: "botão" }],
      warnings: [...(items.length < 2 ? ["Escreva pelo menos duas casas, separadas por vírgula."] : []), ...(drawn.length ? cutWarning(drawn, kept) : []), ...(box.maxY - box.minY > 177 ? ["Passa da mesa de 180 mm. Use a de 256 mm."] : []), ...(n > 12 && !number ? ["Muitas casas: nomes curtos ficam mais fáceis de ler."] : [])],
      ground: box.minY,
      size: { width: box.maxX - box.minX, height: box.maxY - box.minY, depth: T + 8 },
      flat: wheel.map((slab) => ({ ...slab, region: moved(slab.region, 0, R + 6.5) })),
      thumb: [...wheel, ...needle.map((slab) => ({ ...slab, z0: slab.z0 + T + 0.7, z1: slab.z1 + T + 0.7 }))],
    };
  },
};

// ---- Placa do primeiro dia de aula ----

const GRADES = ["Berçário", "Maternal", "Jardim", "Pré", "1º ano", "2º ano", "3º ano", "4º ano", "5º ano", "6º ano", "7º ano", "8º ano", "9º ano", "1ª série", "2ª série", "3ª série"];
const DAYS = { first: "Meu primeiro dia", last: "Meu último dia" } as const;
const dayText = (text: string, icon: string) => pair(text, icon, 0, 128, 23, 23);

export const firstDay: StudioModel = {
  ...BASE,
  label: "Placa do primeiro dia de aula",
  summary: "Para a foto de todo ano: o nome fica, e as plaquinhas de série e ano trocam.",
  elevation: 0.12,
  azimuth: -0.24,
  canvas: 170,
  maxNames: 6,
  presets: { size: 130, keep: () => false, own: named(dayText) },
  defaults: {
    day: "first", dream: "", grades: "1º ano,2º ano,3º ano", year: 2027, years: 3, ...PATTERN_DEFAULTS,
    colorA: "#256B4B", colorB: "#FFFFFF", colorC: "#B9824E", colorD: "#FFC93C", colorP: "#2F7E5A",
  },
  groups: [
    {
      label: "Placa",
      open: true,
      fields: [
        choice("day", "Frase", { first: DAYS.first, last: DAYS.last }),
        { kind: "text", key: "dream", label: "Quando crescer, quero ser", hint: "Deixe vazio para não sair.", placeholder: "astronauta", most: 24 },
        { kind: "picks", key: "grades", label: "Séries", hint: "Sai uma plaquinha para cada. A primeira aparece montada.", options: GRADES.map((key) => ({ key, label: key })), own: "Outra série", most: 16 },
        field("year", "Primeiro ano", [2025, 2040, 1], "", { unit: "" }),
        field("years", "Quantos anos", [1, 10, 1], "Uma plaquinha por ano, a partir do primeiro.", { unit: "" }),
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorD", "colorP"], { "Quadro verde": ["#256B4B", "#FFFFFF", "#B9824E", "#FFC93C", "#2F7E5A"], "Quadro negro": ["#2A2D3A", "#FFFFFF", "#C79A6B", "#FF8A5C", "#3B3F50"], Uva: ["#7A4FD0", "#FFFFFF", "#2B2350", "#FFC94D", "#9D7AE2"], Céu: ["#3E9BE0", "#FFFFFF", "#17375E", "#FFD34E", "#7FC1F0"], Chiclete: ["#F0558C", "#FFFFFF", "#7A1F4A", "#FFD1E0", "#F985AE"] }), color("colorA", "Quadro"), color("colorB", "Letras"), color("colorC", "Moldura, trilhos e pé"), color("colorD", "Plaquinhas")] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 130 }, objects: dayText(text, "star"), border: noBorder }),
  rename: renameBeside(98, 23),
  printNotes: ["As plaquinhas entram pelos lados e correm até o meio.", "Imprima agora só as do ano. As próximas saem do mesmo arquivo quando chegar a hora.", "O quadro encaixa de pé na base.", NO_SUPPORT],
  build(design0, params): Built {
    const [W, H, T] = [156, 116, 2.8];
    const dream = String(params.dream ?? "").trim();
    const plate = rr(W, H, 6);
    const rail = { t: 2, lip: 1.4, loose: 0.25, h: 27, y: -H / 2 + 22 };
    const channel = rail.h / 2 + rail.loose;
    const middle = 2;
    // Dois trilhos de ponta a ponta com a aba virada para dentro, e um batente no meio.
    const rails = (into: number) => intersect(union([...[-1, 1].map((side) => (side > 0 ? rect(-W, rail.y + channel - into, W, rail.y + channel + 2.6) : rect(-W, rail.y - channel - 2.6, W, rail.y - channel + into))), rect(-middle, rail.y - channel - 1, middle, rail.y + channel + 1)]), plate);
    const window = [rect(-W, rail.y - channel - 2.6, W, rail.y + channel + 2.6)];
    const frame = subtract(subtract(plate, offset(plate, -4)), window);
    const top = H / 2 - 17;
    const title = write(DAYS[params.day === "last" ? "last" : "first"], W - 40, 11.5, 0, top);
    const low = rail.y + channel + 2.6;
    const nameY = dream ? (top - 8 + low + 11) / 2 + 2 : (top - 8 + low) / 2 + 0.5;
    const wish = dream ? write(`Quando crescer: ${dream}`, W - 30, 6.6, 0, low + 7.5) : [];
    const design = seated(design0, W - 26, dream ? 23 : 29, 0, nameY);
    const drawn = designRegion(design);
    const kept = intersect(drawn, offset(subtract(plate, window), -5));
    const print = printOn(subtract(offset(plate, -4), window), params, kept, [...title, ...wish]);
    const steps = 6;
    const board = clean([
      { part: "Quadro", color: "a", region: offset(plate, -0.3), z0: 0, z1: 0.4 },
      { part: "Quadro", color: "a", region: plate, z0: 0.4, z1: T },
      { part: "Moldura", color: "c", region: frame, z0: T, z1: T + 1.6 },
      { part: "Moldura", color: "c", region: rails(0), z0: T, z1: T + 0.5 },
      ...Array.from({ length: steps }, (_, i): Slab => ({ part: "Moldura", color: "c", region: rails((rail.lip * (i + 1)) / steps), z0: T + 0.5 + ((rail.t + 0.2) * i) / steps, z1: T + 0.5 + ((rail.t + 0.2) * (i + 1)) / steps })),
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      { part: "Frases", color: "b", region: [...title, ...wish], z0: T, z1: T + 0.8 },
      ...paint("Nome", kept, T, T + 1, design),
    ] as Slab[]);
    const tw = W / 2 - middle - 0.6;
    const tile = (text: string): Slab[] => {
      const at = (into: number) => rr(tw, rail.h - into * 2, Math.max(0.3, 1.6 - into));
      return clean([
        { part: "Plaquinha", color: "d", region: offset(at(0), -0.2), z0: 0, z1: 0.4 },
        ...Array.from({ length: steps }, (_, i): Slab => ({ part: "Plaquinha", color: "d", region: at((rail.lip * (i + 0.5)) / steps), z0: 0.4 + ((rail.t - 0.4) * i) / steps, z1: 0.4 + ((rail.t - 0.4) * (i + 1)) / steps })),
        { part: "Texto", color: "a", region: write(text, tw - 12, 12), z0: rail.t, z1: rail.t + 0.8 },
      ] as Slab[]);
    };
    const grades = listed(params, "grades").slice(0, 16);
    const years = Array.from({ length: num(params, "years") }, (_, i) => String(num(params, "year") + i));
    const tiles = [grades, years].flatMap((list, side) => list.map((text, i): BuiltObject => ({ name: text, slabs: tile(text).map((slab) => ({ ...slab, region: moved(slab.region, 0, rail.y) })), shiftX: (side ? 1 : -1) * (middle + 0.3 + tw / 2), shiftZ: T + 0.15, hidden: i > 0, tray: "plaquinhas" })));
    const base = railBase(W, T, -H / 2, "c", 44);
    return {
      objects: [{ name: "Quadro", slabs: board, tray: "quadro" }, ...tiles, { ...base, slabs: clean(base.slabs), tray: "base" }],
      warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(grades.length ? [] : ["Escolha ao menos uma série."])],
      ground: -H / 2 - 5,
      size: { width: W + 18, height: H + 5, depth: 44 },
      largest: { width: W + 18, height: H },
      flat: board.map((slab) => ({ ...slab, region: moved(slab.region, 0, -nameY) })),
      thumb: board,
    };
  },
};

// ---- Mochilinha porta-doces ----

const bagText = (text: string, icon: string) => pair(text, icon, 0, 44, 12, 12);

export const backpackBox: StudioModel = {
  ...BASE,
  label: "Mochilinha porta-doces",
  summary: "Caixinha em forma de mochila, com o nome no bolso. Lembrancinha de volta às aulas ou estojinho de bilhetes.",
  elevation: 0.16,
  azimuth: -0.42,
  canvas: 70,
  maxNames: CLASSROOM,
  presets: { size: 48, keep: () => false, own: named(bagText) },
  defaults: {
    wide: 66, tall: 76, deep: 30, loose: 0.15, straps: true, open: false, ...PATTERN_DEFAULTS,
    colorA: "#7A4FD0", colorB: "#FFFFFF", colorC: "#FFC94D", colorP: "#9D7AE2",
  },
  groups: [
    {
      label: "Mochila",
      open: true,
      fields: [
        { kind: "toggle", key: "straps", label: "Fivelas", hint: "Duas tiras que descem até o bolso." },
        { kind: "toggle", key: "open", label: "Mostrar aberta", hint: "Só na tela." },
      ],
    },
    { label: "Cores", open: true, fields: [tones, color("colorA", "Mochila"), color("colorC", "Zíper e fivelas"), color("colorB", "Nome")] },
    { label: "Medidas", open: true, fields: [field("wide", "Largura", [54, 110, 1]), field("tall", "Altura", [60, 130, 1]), field("deep", "Profundidade", [20, 60, 1]), field("loose", "Folga da tampa", [0.05, 0.4, 0.05], "Tampa frouxa? Diminua.")] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 48 }, objects: bagText(text, ""), border: noBorder }),
  rename: renameBeside(30, 12),
  printNotes: ["Duas peças: o fundo e a frente, que encaixa por pressão em toda a volta.", "Cabe uns oito bombons pequenos no tamanho de abertura. Use doce embalado: peça impressa não encosta em comida.", CLASS, NO_SUPPORT],
  build(design0, params): Built {
    const [W, H, D, loose] = [num(params, "wide"), num(params, "tall"), num(params, "deep"), num(params, "loose")];
    const outline = unite(rr(W, H, W * 0.36), rr(W, H * 0.62, 7, 0, -H * 0.19));
    const loop = subtract(rr(W * 0.34, 17, 7.5, 0, H / 2 + 1.5), rr(W * 0.34 - 8, 8, 3.6, 0, H / 2 + 3.4));
    const wall = 2.2;
    const [lid, tongue] = [3.2, 2];
    const tall = D - lid;
    const shell = subtract(outline, offset(outline, -wall));
    const key = subtract(offset(outline, -0.9), offset(outline, -wall));
    const body = clean([
      { part: "Fundo", color: "a", region: offset(unite(outline, loop), -0.3), z0: 0, z1: 0.4 },
      { part: "Fundo", color: "a", region: unite(outline, loop), z0: 0.4, z1: 1.4 },
      { part: "Fundo", color: "a", region: unite(shell, subtract(loop, outline)), z0: 1.4, z1: 5 },
      { part: "Fundo", color: "a", region: shell, z0: 5, z1: tall },
      { part: "Fundo", color: "a", region: key, z0: tall, z1: tall + tongue - 0.4 },
      { part: "Fundo", color: "a", region: offset(key, -0.2), z0: tall + tongue - 0.4, z1: tall + tongue },
    ] as Slab[]);
    const slot = subtract(offset(outline, -0.9 + loose), offset(outline, -wall - loose));
    const pocketY = -H * 0.22;
    const pocket = rr(W - 17, H * 0.42, 8, 0, pocketY);
    const edge = pocketY + H * 0.21;
    const rise = 3.4;
    const zip = subtract(subtract(offset(outline, -5.4), offset(outline, -6.9)), [rect(-W, -H, W, edge + 2)]);
    const puller = unite(circle(4.4, W / 2 - 6.15, edge + 2.4), rr(2.6, 7, 1.2, W / 2 - 6.15, edge - 1.4));
    const bands = on(params, "straps") ? [-1, 1].flatMap((side) => rr(5, H * 0.3, 1.2, side * W * 0.2, edge + H * 0.1)) : [];
    const clips = on(params, "straps") ? [-1, 1].flatMap((side) => subtract(rr(8.4, 6.4, 1.6, side * W * 0.2, edge + 5.4), rr(4.6, 2.6, 0.6, side * W * 0.2, edge + 5.4))) : [];
    const design = seated(design0, W - 26, H * 0.3, 0, pocketY - 1);
    const drawn = designRegion(design);
    const kept = intersect(drawn, offset(pocket, -2.4));
    const seam = subtract(subtract(offset(pocket, -1.5), offset(pocket, -2.2)), offset(kept, 0.6));
    const print = printOn(subtract(offset(outline, -7.4), unite(pocket, [...bands, ...clips, ...puller])), params, [], [...bands, ...clips, ...puller, ...pocket]);
    const trims = subtract(union([...zip, ...puller, ...bands]), [...pocket, ...clips]);
    const front = clean([
      { part: "Frente", color: "a", region: subtract(offset(outline, -0.2), slot), z0: 0, z1: 0.4 },
      { part: "Frente", color: "a", region: subtract(outline, slot), z0: 0.4, z1: tongue + 0.2 },
      { part: "Frente", color: "a", region: outline, z0: tongue + 0.2, z1: lid - 0.4 },
      { part: "Frente", color: "a", region: offset(outline, -0.4), z0: lid - 0.4, z1: lid },
      { part: "Frente", color: "a", region: pocket, z0: lid, z1: lid + rise - 1.2 },
      ...[0, 1, 2].map((i): Slab => ({ part: "Frente", color: "a", region: offset(pocket, -0.35 * (i + 1)), z0: lid + rise - 1.2 + i * 0.4, z1: lid + rise - 0.8 + i * 0.4 })),
      { part: "Zíper", color: "c", region: trims, z0: lid, z1: lid + 0.8 },
      { part: "Zíper", color: "c", region: subtract(clips, pocket), z0: lid, z1: lid + 1.6 },
      { part: "Zíper", color: "c", region: seam, z0: lid + rise, z1: lid + rise + 0.4 },
      { part: "Estampa", color: "p", region: print, z0: lid, z1: lid + num(params, "patternHeight") },
      ...paint("Nome", kept, lid + rise, lid + rise + 0.8, design),
    ] as Slab[]);
    const box = boundsOf(unite(outline, loop))!;
    const aside = on(params, "open");
    return {
      objects: [{ name: "Frente", slabs: front, shiftZ: aside ? D * 0.4 : tall, shiftX: aside ? W * 0.62 : 0, turn: aside ? -18 : 0 }, { name: "Fundo", slabs: body, shiftX: aside ? -W * 0.52 : 0 }],
      warnings: drawn.length ? cutWarning(drawn, kept) : [EMPTY],
      ground: -H / 2,
      size: { width: W, height: box.maxY - box.minY, depth: D + rise },
      largest: { width: W, height: box.maxY - box.minY },
      flat: front.map((slab) => ({ ...slab, region: moved(slab.region, 0, -pocketY + 1) })),
      thumb: front,
    };
  },
};
