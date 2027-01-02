/** Festa, família e memória: topo de fé, marcador de lugar, coração infinito e caixinha do primeiro dentinho. */
import { fitted, moved, ringOf, rr, soft, turned } from "./bits";
import { filled, slate, text } from "./daily-bits";
import { designRegion, iconOutline, type Design } from "./design";
import { area, boundsOf, intersect, normalize, offset, rect, shape, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, EMPTY, field, fillHoles, moods, NO_SUPPORT, num, on, paint, patternGroup, PATTERN_DEFAULTS, railBase, textAt, fitText, iconAt, type Built, type BuiltObject, type Slab, type StudioModel } from "./model-kit";
import { named, printOn } from "./models-class";
import { emblem, FAITH } from "./models-market";
import { art, color, cutWarning, FREDOKA, pair } from "./models-school";
import { hangCuts, hangField, plateField, plateOutline, plateSlabs } from "./plates";
import { BASE, deepest, noBorder, write } from "./school-bits";
import { renameBeside } from "./snug";

// ---- Topo de bolo de fé ----

const HALOS = { rays: "Raios", halo: "Auréola", arch: "Arco", plain: "Contorno" } as const;
/** O que fica atrás da figura, num quadro de uns 45 mm com o centro em y = 6. */
function halo(kind: string): { back: Poly[]; gold: Poly[] } {
  if (kind === "rays") {
    const beams = Array.from({ length: 28 }, (_, i) => turned([normalize([[-1.7, 15], [1.7, 15], [0.5, i % 2 ? 26 : 30.5], [-0.5, i % 2 ? 26 : 30.5]])], (i * 360) / 28, 0, 7)).flat();
    return { back: circle(47, 0, 7), gold: union([...beams, ...subtract(circle(47, 0, 7), circle(43.4, 0, 7))]) };
  }
  if (kind === "halo") return { back: circle(56, 0, 7), gold: [...subtract(circle(53.4, 0, 7), circle(50.6, 0, 7)), ...Array.from({ length: 12 }, (_, i) => transform(shape("star"), 3.6, 0, Math.cos((i * Math.PI) / 6) * 23, 7 + Math.sin((i * Math.PI) / 6) * 23)).flat()] };
  if (kind === "arch") {
    const arch = (w: number, h: number) => unite(circle(w, 0, 10), [rect(-w / 2, -22, w / 2, 10 + h)]);
    return { back: arch(54, 0), gold: intersect(subtract(arch(51, 0), arch(48, 0)), [rect(-50, -20.4, 50, 60)]) };
  }
  return { back: [], gold: [] };
}
const saintText = (value: string, icon: string) => pair(value, icon, 0, 96, 19, 16);

export const saintTopper: StudioModel = {
  ...BASE,
  label: "Topo de bolo de fé com nome",
  summary: "Nossa Senhora Aparecida, cruz, pomba ou coração, com nome, frase e palitos. Para batizado, crisma e comunhão.",
  elevation: 0.12,
  azimuth: -0.3,
  canvas: 180,
  maxNames: 12,
  presets: { size: 104, keep: () => false, own: ([["Só o nome", ""], ["Coração", "heart"], ["Cruz", "cross"], ["Flor", "flower"], ["Estrela", "star"], ["Folha", "leaf"]] as const).map(([label, icon]) => ({ key: label, label, objects: ({ text: value }) => saintText(value, icon) })) },
  defaults: {
    emblem: "aparecida", halo: "rays", line: "Meu batizado", mount: "stakes", height: 112, stakes: 62, depth: 2.4, ...PATTERN_DEFAULTS,
    colorA: "#1F3F8F", colorB: "#1F3F8F", colorC: "#FFFDF6", colorD: "#8FB4E8", colorE: "#D9A93A", colorP: "#F4ECD8",
  },
  groups: [
    {
      label: "Topo",
      open: true,
      fields: [
        choice("emblem", "Figura", art(FAITH, (kind) => union(emblem(kind).layers.filter((l) => l.part !== "Filete").flatMap((l) => l.region)))),
        choice("halo", "Atrás da figura", art(HALOS, (kind) => { const one = halo(kind); return one.back.length ? unite(one.back, one.gold) : union([...offset(emblem("aparecida").layers[0].region, 3)]); })),
        { kind: "text", key: "line", label: "Frase", hint: "Deixe vazio para não sair.", placeholder: "Meu batizado", most: 30 },
        choice("mount", "Como fica no bolo", { stakes: "Palitos junto", base: "Base de mesa", none: "Só a placa" }),
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorD", "colorE"], { Aparecida: ["#1F3F8F", "#1F3F8F", "#FFFDF6", "#8FB4E8", "#D9A93A"], Rosa: ["#C9628A", "#A84370", "#FFF8F6", "#F6C7D7", "#D9A93A"], Céu: ["#5FA3D9", "#2F6EA3", "#FFFFFF", "#D3E8F7", "#C9CED8"], Oliva: ["#6F7B46", "#5A6537", "#FFFDF2", "#D9DDBE", "#C79A4A"], Terracota: ["#B8613C", "#8F4526", "#FFF6EC", "#EBC2A6", "#C79A4A"] }), color("colorA", "Figura", "O manto, na Aparecida."), color("colorD", "Túnica", "", (params) => params.emblem === "aparecida"), color("colorE", "Dourado"), color("colorC", "Placa"), color("colorB", "Nome e frase")] },
    { label: "Medidas", fields: [field("height", "Altura da placa", [80, 170, 1]), field("stakes", "Comprimento dos palitos", [30, 90, 1], undefined, { when: (params) => params.mount === "stakes" }), field("depth", "Espessura", [1.8, 3.6, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, value) => ({ format: { kind: "bar", size: 104 }, objects: saintText(value, ""), border: noBorder }),
  rename: renameBeside(75, 19),
  printNotes: ["Os palitos entram no bolo: embrulhe com filme de PVC ou capa de canudo, ou cole um palito de verdade atrás.", "O dourado fica mais bonito num filamento silk.", NO_SUPPORT],
  build(design0, params): Built {
    const { layers } = emblem(String(params.emblem));
    const { back, gold } = halo(String(params.halo));
    const line = text(params, "line");
    const T = num(params, "depth");
    // Tudo é desenhado num quadro de uns 80 mm e cresce junto até a altura pedida.
    const figure = union(layers.flatMap((layer) => layer.region));
    const head = unite(unite(offset(figure, 2.4), back), gold);
    const under = boundsOf(figure)!.minY + (params.emblem === "heart" ? 3 : 0.6);
    const drop = back.length ? Math.min(under, boundsOf(back)!.minY + 5) : under;
    const ribbon = line ? 27 : 20;
    const mid = drop - ribbon / 2;
    const design1 = filled(design0, 78, 13.4, 0, line ? mid + 4.4 : mid, 1);
    const wide = Math.max(44, (boundsOf(designRegion(design1))?.maxX ?? 20) * 2 + 13);
    const banner = rr(wide, ribbon, 6, 0, mid);
    const whole0 = fillHoles(soft(unite(head, banner), 0.4, 0.8));
    const low = mid - ribbon / 2;
    const k = num(params, "height") / (boundsOf(whole0)!.maxY - low);
    const up = (polys: Poly[]) => transform(polys, k, 0, 0, 0);
    const design: Design = { ...design1, objects: design1.objects.map((object) => ({ ...object, x: object.x * k, y: object.y * k, size: object.size * k })) };
    const drawn = designRegion(design);
    const words = line ? up(write(line, wide - 14, 5.6, 0, mid - 8.4)) : [];
    const plate = up(banner);
    const kept = intersect(drawn, offset(plate, -1.2));
    const whole = up(whole0);
    const end = low * k - num(params, "stakes");
    const reach = Math.min((wide * k) / 2 - 9, 30);
    const stakes = params.mount === "stakes" ? [-1, 1].map((side) => { const x = side * reach; return normalize([[x - 2.1, low * k + 6], [x + 2.1, low * k + 6], [x + 2.1, end + 7], [x, end], [x - 2.1, end + 7]]); }) : [];
    const tab = params.mount === "base" ? [rect(-Math.min(wide * k, 70) / 2, low * k - 5, Math.min(wide * k, 70) / 2, low * k + 8)] : [];
    const body = unite(whole, [...stakes, ...tab]);
    const rim = subtract(subtract(offset(plate, -1.6), offset(plate, -2.6)), [...offset(kept, 0.8), ...up(offset(head, 0.2))]);
    const golden = subtract(up(gold), up(offset(banner, 0.6)));
    const print = printOn(offset(plate, -2.2), params, kept, words);
    const clear = up(offset(banner, 0.4));
    const slabs = clean([
      ...slate("Placa", "c", body, T),
      { part: "Dourado", color: "e", region: subtract(golden, up(offset(figure, 0.3))), z0: T, z1: T + 0.8 },
      // Cada cor sobe da placa, com a altura dela: nenhuma começa no ar.
      ...layers.map(({ part, color: hex, region, step }): Slab => ({ part, color: hex, region: subtract(up(region), clear), z0: T, z1: T + step * 0.6 + 0.2 })),
      { part: "Filete", color: "e", region: rim, z0: T, z1: T + 0.6 },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      { part: "Frase", color: "b", region: words, z0: T, z1: T + 0.8 },
      ...paint("Nome", kept, T, T + 1, design),
    ] as Slab[]);
    // Cada camada de cima assenta na de baixo: nada de duas cores no mesmo lugar.
    const seated0 = stacked(slabs, layers.map((layer) => layer.part));
    const box = boundsOf(body)!;
    const base = params.mount === "base" ? railBase(Math.min(wide * k, 70), T, low * k - 5, "a", 40) : null;
    return {
      objects: [{ name: "Topo", slabs: seated0, tray: "placa" }, ...(base ? [{ ...base, slabs: clean(base.slabs), tray: "pé" }] : [])],
      warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(box.maxY - box.minY > 177 ? ["Com os palitos passa de 180 mm. Encurte os palitos ou use a mesa de 256 mm."] : [])],
      ground: box.minY - (base ? 5 : 0),
      size: { width: box.maxX - box.minX, height: box.maxY - box.minY, depth: T + 2 },
      flat: seated0,
    };
  },
};
/** Tira de cada camada o que a de cima ocupa na mesma altura. */
function stacked(slabs: Slab[], order: string[]): Slab[] {
  return clean(slabs.map((slab) => {
    const at = order.indexOf(slab.part);
    if (at < 0) return slab;
    const above = slabs.filter((other) => order.indexOf(other.part) > at && other.z0 < slab.z1 - 0.01 && other.z1 > slab.z0 + 0.01).flatMap((other) => other.region);
    return above.length ? { ...slab, region: subtract(slab.region, above) } : slab;
  }));
}

// ---- Marcador de lugar ----

const seatText = (value: string, icon: string) => pair(value, icon, 0, 74, 16, 13);

export const placeCard: StudioModel = {
  ...BASE,
  label: "Marcador de lugar com nome",
  summary: "Plaquinha de mesa com pé, um nome por pessoa. Tem linha para a mesa e furo para um ramo de verdade.",
  elevation: 0.2,
  azimuth: -0.34,
  canvas: 110,
  maxNames: 40,
  presets: { size: 80, keep: () => false, own: named(seatText) },
  defaults: {
    plate: "arch", line: "Mesa 1", frame: "thin", sprig: true, width: 82, height: 44, depth: 2, ghost: true, ...PATTERN_DEFAULTS,
    colorA: "#FFFDF6", colorB: "#5A6537", colorC: "#C79A4A", colorP: "#EFE9D6",
  },
  groups: [
    {
      label: "Plaquinha",
      open: true,
      fields: [
        plateField(["rounded", "arch", "ticket", "colonial", "oval", "cloud", "house"], [82, 44]),
        { kind: "text", key: "line", label: "Linha de baixo", hint: "A mesa, a família ou a data. Vazio não sai.", placeholder: "Mesa 1", most: 26 },
        choice("frame", "Filete", { thin: "Um fio", double: "Dois fios", none: "Sem filete" }),
        { kind: "toggle", key: "sprig", label: "Furos para o ramo", hint: "Dois furinhos no canto: passe um ramo seco ou uma flor." },
        { kind: "toggle", key: "ghost", label: "Mostrar o ramo", hint: "Só na tela.", when: (params) => on(params, "sprig") },
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorP"], { Oliva: ["#FFFDF6", "#5A6537", "#C79A4A", "#EFE9D6"], Marsala: ["#FFF8F2", "#7B2038", "#C98D8D", "#F4E3DA"], Terracota: ["#F6E7DA", "#8F4526", "#8F4526", "#EBD3C0"], Noite: ["#22304F", "#FFFFFF", "#D9B36C", "#2F4067"], Rosa: ["#FDE8EF", "#A84370", "#D9A93A", "#F8D3DF"], "Preto e dourado": ["#2A2D37", "#E7C77E", "#E7C77E", "#3C404D"] }), color("colorA", "Placa e pé"), color("colorB", "Nome"), color("colorC", "Filete e linha")] },
    { label: "Medidas", fields: [field("width", "Largura", [60, 120, 1]), field("height", "Altura", [30, 70, 1]), field("depth", "Espessura", [1.6, 3, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, value) => ({ format: { kind: "bar", size: 80 }, objects: seatText(value, ""), border: noBorder }),
  rename: renameBeside(56, 16),
  printNotes: ["Cole a lista de convidados e baixe todos num arquivo só.", "Placas e pés saem em placas separadas: os pés são de uma cor só e não param para trocar.", "Depois da festa vira lembrancinha: troque “Mesa 1” pela data.", NO_SUPPORT],
  build(design0, params): Built {
    const [W, H, T] = [num(params, "width"), num(params, "height"), num(params, "depth")];
    const kind = String(params.plate);
    const roof = kind === "arch" || kind === "colonial" ? 0.12 : kind === "house" ? 0.2 : kind === "cloud" ? 0.14 : 0;
    const plate = plateOutline(kind, W, H);
    const foot = W * (kind === "oval" || kind === "cloud" ? 0.5 : 0.62);
    const bore: Point[] = on(params, "sprig") ? [[-W / 2 + W * (roof ? 0.18 : 0.1), H * (roof ? 0.16 : 0.24)], [-W / 2 + W * (roof ? 0.12 : 0.07), -H * 0.1]] : [];
    const holes = bore.flatMap(([x, y]) => circle(3, x, y));
    const outline = subtract(unite(plate, [rect(-foot / 2, -H / 2 - 5, foot / 2, -H / 2 + H * 0.3)]), holes);
    const line = text(params, "line");
    const shift = bore.length ? W * 0.075 : 0;
    const cy = -H * roof * 0.5;
    const words = line ? write(line, W * 0.56, H * 0.12, shift, cy - H * 0.22) : [];
    const design = filled(design0, W * (kind === "oval" ? 0.58 : 0.68) - shift, H * 0.34, shift, cy + (line ? H * 0.06 : 0), 1.3);
    const drawn = designRegion(design);
    const kept = intersect(drawn, subtract(offset(plate, -1.6), offset(holes, 0.8)));
    const wire = (at: number, wide: number) => subtract(offset(plate, -at), offset(plate, -at - wide));
    const frame = params.frame === "none" ? [] : params.frame === "double" ? [...wire(1.6, 1), ...wire(3.4, 0.8)] : wire(1.8, 1);
    const trim = subtract(frame, [...offset(holes, 1), ...offset([...kept, ...words], 0.8)]);
    const print = printOn(offset(plate, params.frame === "double" ? -3.6 : -2), params, kept, [...words, ...offset(holes, 1)]);
    const slabs = clean([
      ...slate("Placa", "a", outline, T, [], 0.3),
      { part: "Filete", color: "c", region: trim, z0: T, z1: T + 0.4 },
      { part: "Linha", color: "c", region: words, z0: T, z1: T + 0.6 },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      ...paint("Nome", kept, T, T + 0.8, design),
    ] as Slab[]);
    const base = railBase(foot, T, -H / 2 - 5, "a", 28);
    const leaf = (x: number, y: number, a: number) => turned(fitted(iconOutline("leaf"), 6, 9, 0, 5), a, x, y);
    const stem: Point[] = bore.length ? [[bore[1][0] + 1, bore[1][1] - 12], bore[1], [bore[0][0] - 2.6, (bore[0][1] + bore[1][1]) / 2], bore[0], [bore[0][0] + 1, bore[0][1] + 13]] : [];
    const twig: BuiltObject = { name: "Ramo", slabs: clean([{ part: "Ramo", color: "#7E8B52", region: stem.length ? union([...soft(stem.slice(1).map(([x, y], i) => { const [px, py] = stem[i]; const a = Math.atan2(y - py, x - px); return normalize([[px - Math.sin(a) * 0.5, py + Math.cos(a) * 0.5], [px + Math.sin(a) * 0.5, py - Math.cos(a) * 0.5], [x + Math.sin(a) * 0.5, y - Math.cos(a) * 0.5], [x - Math.sin(a) * 0.5, y + Math.cos(a) * 0.5]]); }), 0.1), ...stem.slice(1).flatMap(([x, y]) => [...leaf(x, y, 55), ...leaf(x, y - 1, -45)])]) : [], z0: T + 0.9, z1: T + 1.7 }] as Slab[]) };
    return {
      objects: [{ name: "Placa", slabs, tray: "placa" }, { ...base, slabs: clean(base.slabs), tray: "pé" }],
      ghosts: on(params, "sprig") && on(params, "ghost") ? [twig] : [],
      warnings: drawn.length ? cutWarning(drawn, kept) : [EMPTY],
      ground: -H / 2 - 10,
      size: { width: W, height: H + 10, depth: 28 },
      largest: { width: W, height: H + 5 },
      flat: slabs,
    };
  },
};

// ---- Coração infinito ----

/** O maior lugar para uma caixa de proporção `wide` : 1 na altura de y = 0 de `room`. */
export function slotIn(room: Poly[], wide: number, most: number): { x: number; h: number } {
  const box = boundsOf(room)!;
  for (let h = most; h > 2; h -= 0.5) {
    const holes = subtract([rect(box.minX - 1, -h / 2, box.maxX + 1, h / 2)], room).map((poly) => boundsOf([poly])!).sort((a, b) => a.minX - b.minX);
    let from = -Infinity;
    for (const hole of holes) {
      if (Number.isFinite(from) && hole.minX - from >= h * wide) return { x: (from + hole.minX) / 2, h };
      from = Math.max(from, hole.maxX);
    }
  }
  return { x: (box.minX + box.maxX) / 2, h: 2 };
}

const LOOPS = { heart: "Corações", drop: "Laço" } as const;
/** Uma das alças, com a ponta na origem e o corpo para a direita, de comprimento `w`. */
function loop(kind: string, w: number, h: number): Poly[] {
  if (kind === "heart") {
    const one = turned(shape("heart"), 90);
    const box = boundsOf(one)!;
    const flip = one; // A ponta do coração, que aponta para baixo, vai para a direita; o lado de lá é espelhado.
    const k = w / (box.maxX - box.minX);
    const ky = h / (box.maxY - box.minY);
    return flip.map((poly) => { const put = ([x, y]: Point): Point => [(box.maxX - x) * k, (y - (box.minY + box.maxY) / 2) * ky]; return normalize(poly.outer.map(put), poly.holes.map((ring) => ring.map(put))); });
  }
  const dots = Array.from({ length: 60 }, (_, i): Point => { const t = -Math.PI / 4 + (i / 59) * (Math.PI / 2); const r = Math.sqrt(Math.max(0, Math.cos(2 * t))); return [r * Math.cos(t) * w, r * Math.sin(t) * (h / 0.7072)]; });
  return [normalize(dots)];
}
/** "Marina & Pedro" vira dois nomes; um nome só fica na primeira alça. */
export const couple = (value: string): [string, string] => { const [one, other] = value.split(/\s*(?:&|\+|\/|,|\se\s)\s*/i); return [one ?? "", other ?? ""]; };
export const coupleText = (value: string) => { const [one, other] = couple(value); return [[one, -42], [other || "Pedro", 42]].map(([name, x]) => textAt(FREDOKA, String(name), Number(x), 0, fitText(String(name), 46, 15))); };

export const infinityHeart: StudioModel = {
  ...BASE,
  label: "Coração infinito do casal",
  summary: "Dois corações que viram um infinito, com os dois nomes dentro e a data embaixo. Na mesa ou na parede.",
  elevation: 0.12,
  azimuth: -0.3,
  canvas: 180,
  maxNames: 6,
  presets: { size: 130, keep: () => false, own: [{ key: "names", label: "Dois nomes", objects: ({ text: value }) => coupleText(value) }, { key: "heart", label: "Nomes e coração", objects: ({ text: value }) => [...coupleText(value), iconAt("heart", -42, 15, 8), iconAt("heart", 42, 15, 8)] }] },
  defaults: {
    body: "heart", line: "12 · 06 · 2026", mount: "stand", hang: "hidden", back: true, width: 168, band: 7, depth: 2, rise: 2.4, ...PATTERN_DEFAULTS,
    colorA: "#C3273E", colorB: "#7B1F33", colorC: "#FFF6F2", colorP: "#F6DDD8",
  },
  groups: [
    {
      label: "Peça",
      open: true,
      fields: [
        choice("body", "Forma do infinito", art(LOOPS, (kind) => { const one = loop(kind, 26, 26); const band = subtract(one, offset(one, -3.4)); return union([...band, ...band.map((poly) => normalize(poly.outer.map(([x, y]): Point => [-x, y]), poly.holes.map((ring) => ring.map(([x, y]): Point => [-x, y]))))]); })),
        { kind: "text", key: "line", label: "Data ou frase", hint: "Vazio não sai.", placeholder: "12 · 06 · 2026", most: 30 },
        choice("mount", "Onde fica", { stand: "Na mesa, com pé", wall: "Na parede", none: "Só a peça" }),
        hangField(),
        { kind: "toggle", key: "back", label: "Fundo fechado", hint: "Sem ele só sobra a faixa, e cada nome encosta nos dois lados dela." },
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorP"], { Paixão: ["#C3273E", "#7B1F33", "#FFF6F2", "#F6DDD8"], Rosé: ["#D98C98", "#8C4653", "#FFF6F2", "#F4DEDA"], Dourado: ["#C79A4A", "#5B432C", "#FFFBF0", "#F1E6CC"], Noite: ["#D9B36C", "#FFFFFF", "#22304F", "#2F4067"], Uva: ["#7A4FD0", "#3A1F7A", "#F4EFFF", "#DFD3F8"] }), color("colorA", "Infinito"), color("colorB", "Nomes e data"), color("colorC", "Fundo e pé")] },
    { label: "Medidas", fields: [field("width", "Largura", [130, 240, 1], "Até 176 mm cabe na mesa de 180 mm."), field("band", "Largura da faixa", [4, 12, 0.5]), field("depth", "Espessura do fundo", [1.6, 4, 0.2], "Para o furo escondido, use 4 mm."), field("rise", "Altura da faixa", [1, 5, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, value) => ({ format: { kind: "bar", size: 130 }, objects: coupleText(value), border: noBorder }),
  rename: (design, name) => { const [one, other] = couple(name); const put = [one, other]; let at = 0; return { ...design, objects: design.objects.map((object) => (object.kind === "text" && at < 2 && put[at] ? { ...object, text: put[at], size: fitText(put[at++], 46, 15) } : object)) }; },
  printNotes: ["Escreva os dois nomes com “&” no meio: Marina & Pedro.", "A faixa pode ir num filamento silk: o brilho acompanha a curva.", NO_SUPPORT],
  build(design0, params): Built {
    const kind = String(params.body);
    const [W, band, T, rise] = [num(params, "width"), num(params, "band"), num(params, "depth"), num(params, "rise")];
    const deep = params.mount === "wall" && params.hang === "hidden" ? Math.max(T, 4) : T;
    const overlap = kind === "heart" ? band * 0.9 : 0;
    const one = loop(kind, W / 2 + overlap, kind === "heart" ? W * 0.5 : W * 0.44);
    const right = moved(one, -overlap, 0);
    const left = right.map((poly) => normalize(poly.outer.map(([x, y]): Point => [-x, y]), poly.holes.map((ring) => ring.map(([x, y]): Point => [-x, y]))));
    const inside = [offset(left, -band), offset(right, -band)];
    const ribbon = soft(unite(subtract(left, inside[0]), subtract(right, inside[1])), 0.3, 0.6);
    const closed = on(params, "back");
    const outer = boundsOf(ribbon)!;
    const line = text(params, "line");
    const stand = params.mount === "stand";
    const barW = W * 0.6;
    const barY = outer.minY + (kind === "heart" ? 3 : 1);
    const bar = line || stand ? rr(barW, 15, 5, 0, barY) : [];
    const words = line ? write(line, barW - 14, 7, 0, barY) : [];
    // Cada nome enche a sua alça; encostando nos dois lados quando não há fundo.
    const k = W / 168;
    const sides = inside.map((room, side) => {
      const mine = { ...design0, objects: design0.objects.filter((object) => (object.x < 0 ? 0 : 1) === side) };
      const box = boundsOf(designRegion(mine));
      if (!box) return mine;
      const spot = slotIn(offset(room, closed ? -1.6 : 0.6), (box.maxX - box.minX) / (box.maxY - box.minY), 22 * k);
      return filled(mine, 400, spot.h, spot.x, 0, 3);
    });
    const design: Design = { ...design0, objects: sides.flatMap((side) => side.objects) };
    const drawn = designRegion(design);
    const field0 = subtract(union([...inside[0], ...inside[1]]), offset(bar, 0.6));
    const kept = intersect(drawn, offset(field0, closed ? -0.8 : 0.4));
    const bridges = closed ? [] : intersect([rect(-W / 2, -1.3, W / 2, 1.3)], field0);
    const plate = unite(closed ? fillHoles(union([...left, ...right])) : unite(ribbon, offset([...kept, ...bridges], 0.6)), bar);
    const tab = stand ? [rect(-barW / 2 + 6, barY - 12.5, barW / 2 - 6, barY)] : [];
    const outline = unite(plate, tab);
    const high = outer.maxY * 0.42;
    const cuts = params.mount === "wall" ? hangCuts(params, [[-W * 0.27, high], [W * 0.27, high]], deep) : [];
    const print = closed ? printOn(offset(field0, 0.4), params, kept, bar) : [];
    const slabs = clean([
      ...plateSlabs("Fundo", "c", outline, deep, cuts),
      { part: "Infinito", color: "a", region: subtract(ribbon, offset(bar, 0.5)), z0: deep, z1: deep + rise - 0.6 },
      { part: "Infinito", color: "a", region: subtract(offset(ribbon, -0.4), offset(bar, 0.5)), z0: deep + rise - 0.6, z1: deep + rise - 0.2 },
      { part: "Infinito", color: "a", region: subtract(offset(ribbon, -0.9), offset(bar, 0.5)), z0: deep + rise - 0.2, z1: deep + rise },
      { part: "Filete", color: "a", region: bar.length ? ringOf(offset(bar, -1.6), 0, 0.9) : [], z0: deep, z1: deep + 0.4 },
      { part: "Data", color: "b", region: words, z0: deep, z1: deep + 0.8 },
      { part: "Estampa", color: "p", region: print, z0: deep, z1: deep + num(params, "patternHeight") },
      ...paint("Nomes", kept, deep, deep + 1, design),
    ] as Slab[]);
    const bottom = barY - 12.5;
    const base = stand ? railBase(barW - 12, deep, bottom, "c", 46) : null;
    const box = boundsOf(outline)!;
    return {
      objects: [{ name: "Coração infinito", slabs, tray: "placa" }, ...(base ? [{ ...base, slabs: clean(base.slabs), tray: "pé" }] : [])],
      warnings: [...(drawn.length ? (area(subtract(drawn, kept)) > 1.5 && closed ? cutWarning(drawn, kept) : []) : [EMPTY]), ...(box.maxX - box.minX > 177 ? ["Passa da mesa de 180 mm. Use a de 256 mm."] : [])],
      ground: box.minY - (base ? 5 : 0),
      size: { width: box.maxX - box.minX, height: box.maxY - box.minY + (base ? 5 : 0), depth: base ? 46 : deep + rise },
      largest: { width: box.maxX - box.minX, height: box.maxY - box.minY },
      flat: slabs,
    };
  },
};

// ---- Caixinha do primeiro dentinho ----

/** Onde a peça é mais larga, com o x no meio dela naquela altura. */
const hub = (region: Poly[]) => { const at = deepest(region); const row = boundsOf(intersect(region, [rect(-300, at.y - 1, 300, at.y + 1)]))!; return { ...at, x: (row.minX + row.maxX) / 2 }; };

const BOXES = { tooth: "Dente", heart: "Coração", round: "Redonda", cloud: "Nuvem" } as const;
function boxOutline(kind: string, side: number): Poly[] {
  if (kind === "round") return circle(side * 0.94);
  if (kind === "heart") return soft(fitted(shape("heart"), side * 1.04, side), 3, 1);
  if (kind === "cloud") return plateOutline("cloud", side * 1.12, side * 0.82);
  return soft(fitted(fillHoles(iconOutline("tooth")), side, side), 2, 2);
}
const toothText = (value: string, icon: string) => pair(value, icon, 0, 58, 13, 12);

export const toothBox: StudioModel = {
  ...BASE,
  label: "Caixinha do primeiro dentinho",
  summary: "Guarda o primeiro dentinho e o primeiro cachinho, ou os vinte dentes de leite, com nome e data na tampa.",
  elevation: 0.34,
  azimuth: -0.3,
  canvas: 110,
  maxNames: 10,
  presets: { size: 64, keep: () => false, own: named(toothText) },
  defaults: {
    body: "tooth", inside: "duo", line: "Meu primeiro dentinho", date: "", open: true, side: 88, loose: 0.15, ...PATTERN_DEFAULTS,
    colorA: "#FFFFFF", colorB: "#3D6FB6", colorC: "#8CC4EE", colorP: "#E6F1FA",
  },
  groups: [
    {
      label: "Caixinha",
      open: true,
      fields: [
        choice("body", "Formato", art(BOXES, (kind) => boxOutline(kind, 40))),
        choice("inside", "Por dentro", { duo: "Dentinho e cachinho", all: "Os vinte dentes", empty: "Vazia" }),
        { kind: "text", key: "line", label: "Frase", placeholder: "Meu primeiro dentinho", most: 32 },
        { kind: "text", key: "date", label: "Data", placeholder: "15/03/2027", most: 20 },
        { kind: "toggle", key: "open", label: "Mostrar aberta", hint: "Só na tela." },
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorP"], { Azul: ["#FFFFFF", "#3D6FB6", "#8CC4EE", "#E6F1FA"], Rosa: ["#FFFFFF", "#B7476E", "#F4A9C2", "#FDEBF1"], Menta: ["#FFFFFF", "#2F7D6B", "#9ADBCB", "#E6F6F1"], Lilás: ["#FFFFFF", "#6B3FD1", "#C3ADF0", "#F0EAFC"], Creme: ["#FFF8EC", "#8A6238", "#E3C08F", "#F6EAD6"] }), color("colorA", "Tampa"), color("colorC", "Caixa e filete"), color("colorB", "Nome e frase")] },
    { label: "Medidas", fields: [field("side", "Tamanho", [70, 130, 1], "Para os vinte dentes, 104 mm ou mais."), field("loose", "Folga da tampa", [0.05, 0.4, 0.05], "Tampa frouxa? Diminua.")] },
    patternGroup(),
  ],
  defaultDesign: (_, value) => ({ format: { kind: "bar", size: 64 }, objects: toothText(value, ""), border: noBorder }),
  rename: renameBeside(42, 13),
  printNotes: ["Seque bem o dentinho antes de guardar. Um fio de fita segura o cachinho.", "A tampa encaixa por pressão em toda a volta.", "É lembrança para adulto guardar: o dente é peça pequena, longe de crianças menores de 3 anos.", NO_SUPPORT],
  build(design0, params): Built {
    const kind = String(params.body);
    const all = params.inside === "all";
    const outline = boxOutline(kind, num(params, "side"));
    const loose = num(params, "loose");
    const wall = 2.2;
    const inner = offset(outline, -wall);
    const shell = subtract(outline, inner);
    const key = subtract(offset(outline, -0.9), inner);
    const slot = subtract(offset(outline, -0.9 + loose), offset(inner, -loose));
    const center = hub(inner);
    const [floor, tall, deckZ] = [1.6, all ? 12 : 17, all ? 9 : 12];
    const box = boundsOf(inner)!;
    const wells: Poly[] = [];
    const notes: string[] = [];
    let tags: Poly[] = [];
    if (params.inside === "duo") {
      const k = Math.min(1.25, num(params, "side") / 88);
      const gap = Math.min(center.r * 0.5, 15 * k);
      wells.push(...circle(21 * k, center.x, center.y + gap), ...rr(Math.min(38 * k, center.r * 1.5), 14 * k, 7 * k, center.x, center.y - gap * 0.72));
      tags = [...write("DENTINHO", 24 * k, 3.6, center.x, center.y + gap - 13.4 * k), ...write("CACHINHO", 24 * k, 3.6, center.x, center.y - gap * 0.72 - 10 * k)];
    } else if (all) {
      const rings: [number, number][] = [[center.r - 7.2, 12], [center.r - 19, 8]];
      for (const [r, count] of rings) for (let i = 0; i < count; i++) { const a = ((i + 0.5) / count) * Math.PI * 2; const pitch = (r * Math.PI * 2) / count; wells.push(...circle(Math.min(11, pitch - 1.6), center.x + Math.cos(a) * r, center.y + Math.sin(a) * r)); }
      if (center.r < 36) notes.push("Os buracos ficaram pequenos para os dentes de trás. Aumente a caixinha.");
    }
    const filled0 = wells.length ? subtract(inner, union(wells)) : [];
    const inked = intersect(tags, offset(filled0, -0.8));
    const body = clean([
      { part: "Caixa", color: "c", region: offset(outline, -0.3), z0: 0, z1: 0.4 },
      { part: "Caixa", color: "c", region: outline, z0: 0.4, z1: floor },
      ...(wells.length ? [{ part: "Caixa", color: "c", region: unite(shell, filled0), z0: floor, z1: deckZ } as Slab, { part: "Legenda", color: "b", region: inked, z0: deckZ, z1: deckZ + 0.4 } as Slab] : []),
      { part: "Caixa", color: "c", region: shell, z0: wells.length ? deckZ : floor, z1: tall },
      { part: "Caixa", color: "c", region: key, z0: tall, z1: tall + 1.6 },
      { part: "Caixa", color: "c", region: offset(key, -0.2), z0: tall + 1.6, z1: tall + 2 },
    ] as Slab[]);
    // ---- Tampa ----
    const at = hub(outline);
    const [line, date] = [text(params, "line"), text(params, "date")];
    const span = (y: number) => { const cut = boundsOf(intersect(outline, [rect(-200, y - 1, 200, y + 1)])); return cut ? cut.maxX - cut.minX : 20; };
    const cy = at.y + (kind === "tooth" ? 2 : kind === "heart" ? 4 : 0);
    const r = at.r;
    const words = line ? write(line, Math.min(span(cy - r * 0.3), span(cy - r * 0.42)) - 16, 5, at.x, cy - r * 0.28) : [];
    const day = date ? write(date, span(cy - r * 0.62) - 22, 5, at.x, cy - r * 0.56) : [];
    const design = filled(design0, Math.min(span(cy + r * 0.12), span(cy + r * 0.4)) - 15, r * 0.5, at.x, cy + r * (line || date ? 0.18 : 0), 1.3);
    const drawn = designRegion(design);
    const kept = intersect(drawn, offset(outline, -3));
    const rim = subtract(subtract(offset(outline, -2.2), offset(outline, -3.3)), offset([...kept, ...words, ...day], 0.7));
    const print = printOn(offset(outline, -2.8), params, kept, [...words, ...day]);
    const thick = 3;
    const lid = clean([
      { part: "Tampa", color: "a", region: subtract(offset(outline, -0.2), slot), z0: 0, z1: 0.4 },
      { part: "Tampa", color: "a", region: subtract(outline, slot), z0: 0.4, z1: 2.2 },
      { part: "Tampa", color: "a", region: outline, z0: 2.2, z1: thick },
      { part: "Tampa", color: "a", region: offset(outline, -0.4), z0: thick, z1: thick + 0.4 },
      { part: "Filete", color: "c", region: rim, z0: thick + 0.4, z1: thick + 1 },
      { part: "Estampa", color: "p", region: print, z0: thick + 0.4, z1: thick + 0.4 + num(params, "patternHeight") },
      { part: "Frase", color: "b", region: [...words, ...day], z0: thick + 0.4, z1: thick + 1.2 },
      ...paint("Nome", kept, thick + 0.4, thick + 1.4, design),
    ] as Slab[]);
    const size = boundsOf(outline)!;
    const wide = size.maxX - size.minX;
    const aside = on(params, "open");
    return {
      objects: [
        { name: "Tampa", slabs: lid, shiftX: aside ? -wide * 0.54 : 0, shiftZ: aside ? 0 : tall, tray: "tampa" },
        { name: "Caixa", slabs: body, shiftX: aside ? wide * 0.54 : 0, tray: "caixa" },
      ],
      warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...notes],
      ground: size.minY,
      size: { width: wide, height: size.maxY - size.minY, depth: tall + thick + 1.4 },
      largest: { width: wide, height: box.maxY - box.minY + wall * 2 },
      flat: lid,
    };
  },
};


