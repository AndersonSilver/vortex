/** O dia a dia do pet: limpador de patas e colher dosadora de ração. */
import { rr, soft } from "./bits";
import { facade, filled, text } from "./daily-bits";
import { designRegion } from "./design";
import { boundsOf, intersect, normalize, offset, rect, subtract, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, EMPTY, field, mirror, moods, NO_SUPPORT, num, on, paint, patternGroup, PATTERN_DEFAULTS, type Built, type Slab, type StudioModel } from "./model-kit";
import { named, printOn } from "./models-class";
import { art, color, cutWarning, pair } from "./models-school";
import { BASE, noBorder, RAIL, slidingPlate, UPPER, write } from "./school-bits";
import { renameBeside } from "./snug";

const PET_MOODS = { Uva: ["#7A4FD0", "#FFFFFF", "#FFC94D", "#9D7AE2"], Céu: ["#3E9BE0", "#FFFFFF", "#17375E", "#7FC1F0"], Menta: ["#9ADBCB", "#FFFFFF", "#2F7D6B", "#BDE8DD"], Coral: ["#FF7F66", "#FFFFFF", "#2B2350", "#FFA592"], Areia: ["#EADBC4", "#FFFFFF", "#8A6238", "#F5ECDD"], Carbono: ["#2E313C", "#FFFFFF", "#F2762E", "#434756"] };

// ---- Limpador de patas ----

const PAWS: Record<string, [name: string, inner: number]> = { small: ["Pequeno", 60], medium: ["Médio", 76], large: ["Grande", 92] };
const pawText = (value: string, icon: string) => pair(value, icon, 0, 56, 13, 14);
/** Uma lâmina curva que sai da parede e entra até perto do meio. */
const blade = (r: number, into: number, thick: number, angle: number): Poly => {
  const side = (shift: number) => Array.from({ length: 9 }, (_, i): Point => { const t = i / 8; const d = r + 0.3 - t * (r - into); const a = angle + t * t * 0.55; return [Math.cos(a) * d - Math.sin(a) * shift, Math.sin(a) * d + Math.cos(a) * shift]; });
  return normalize([...side(-thick / 2), ...side(thick / 2).reverse()]);
};

export const pawCleaner: StudioModel = {
  ...BASE,
  label: "Limpador de patas com nome",
  summary: "Copo com água e um miolo flexível de lâminas: a pata entra suja e sai limpa. Três tamanhos e nome na frente.",
  elevation: 0.44,
  azimuth: -0.36,
  canvas: 90,
  maxNames: 4,
  presets: { size: 62, keep: () => false, own: named(pawText) },
  defaults: {
    body: "medium", tall: 96, blades: 12, blade: 0.8, hole: 18, wall: 1.8, apart: false, ...PATTERN_DEFAULTS,
    colorA: "#3E9BE0", colorB: "#FFFFFF", colorC: "#17375E", colorD: "#FFC93C", colorP: "#2C5487",
  },
  groups: [
    {
      label: "Limpador",
      open: true,
      fields: [
        choice("body", "Tamanho", Object.fromEntries(Object.entries(PAWS).map(([key, [name]]) => [key, name])), { hint: "Pequeno até 8 kg, médio até 20 kg, grande acima disso. Na dúvida, meça a pata aberta." }),
        field("blades", "Lâminas", [8, 20, 1], "Mais lâminas esfregam mais."),
        field("hole", "Vão no meio", [10, 40, 1], "", { unit: "mm" }),
        { kind: "toggle", key: "apart", label: "Mostrar o miolo fora", hint: "Só na tela." },
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorD"], { Céu: ["#3E9BE0", "#FFFFFF", "#17375E", "#FFC93C"], Uva: ["#7A4FD0", "#FFFFFF", "#2B2350", "#FFC94D"], Menta: ["#9ADBCB", "#FFFFFF", "#2F7D6B", "#FF8A5C"], Coral: ["#FF7F66", "#FFFFFF", "#2B2350", "#FFE08A"], Carbono: ["#2E313C", "#FFFFFF", "#F2762E", "#F2762E"] }), color("colorA", "Copo"), color("colorC", "Placa"), color("colorB", "Nome"), color("colorD", "Miolo flexível")] },
    { label: "Medidas", fields: [field("tall", "Altura do copo", [70, 140, 1]), field("blade", "Espessura da lâmina", [0.4, 1.2, 0.1], "Mais fina, mais macia."), field("wall", "Parede do copo", [1.2, 3, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, value) => ({ format: { kind: "bar", size: 62 }, objects: pawText(value, "paw"), border: noBorder }),
  rename: renameBeside(37.8, 13),
  printNotes: ["O miolo precisa ser de TPU: em PLA ou PETG ele arranha. Sem TPU, use o copo com uma esponja.", "O copo é de PETG, com quatro paredes, para não vazar. Encha de água e deixe meia hora na pia antes do primeiro uso.", "Água morna, um dedo abaixo da boca. Gire a pata devagar e seque depois.", "Lave o miolo fora do copo: ele só desce e sai puxando.", NO_SUPPORT],
  build(design0, params): Built {
    const [, inner] = PAWS[String(params.body)] ?? PAWS.medium;
    const [H, wall] = [num(params, "tall"), num(params, "wall")];
    const r = inner / 2;
    const R = r + wall;
    const ring = (out: number, into: number) => subtract(circle(out * 2), circle(into * 2));
    const pw = Math.min(66, R * 1.4);
    const spare = facade("Copo", "a", R, pw, H * 0.28, H - 4);
    const ph = Math.min(32, spare.high - 0.4);
    const face = facade("Copo", "a", R, pw, H * 0.28, spare.floor + ph + 1);
    const cup = clean([
      { part: "Copo", color: "a", region: circle(R * 2 - 1.6), z0: 0, z1: 0.6 },
      { part: "Copo", color: "a", region: circle(R * 2 - 0.6), z0: 0.6, z1: 1.2 },
      { part: "Copo", color: "a", region: circle(R * 2), z0: 1.2, z1: 2.4 },
      { part: "Copo", color: "a", region: ring(R, r), z0: 2.4, z1: H - 1 },
      { part: "Copo", color: "a", region: ring(R - 0.4, r + 0.5), z0: H - 1, z1: H },
      ...face.slabs,
    ] as Slab[]);
    // ---- Miolo: anel com lâminas, dois vãos para o dedo puxar ----
    const ro = r - 0.6;
    const high = H * 0.6;
    const count = num(params, "blades");
    const blades = Array.from({ length: count }, (_, i) => blade(ro - 1, num(params, "hole") / 2, num(params, "blade"), (i / count) * Math.PI * 2));
    const core = unite(ring(ro, ro - 1.2), blades);
    const gates = [0, 1, 2].flatMap((i) => { const a = (i * Math.PI * 2) / 3 + 0.5; return circle(13, Math.cos(a) * ro, Math.sin(a) * ro); });
    const lift = 4;
    const insert = clean([
      { part: "Miolo", color: "d", region: subtract(core, gates), z0: 0, z1: lift },
      ...[9, 5].map((d, i): Slab => ({ part: "Miolo", color: "d", region: subtract(core, [0, 1, 2].flatMap((n) => { const a = (n * Math.PI * 2) / 3 + 0.5; return circle(d, Math.cos(a) * ro, Math.sin(a) * ro); })), z0: lift + i * 1.5, z1: lift + (i + 1) * 1.5 })),
      { part: "Miolo", color: "d", region: core, z0: lift + 3, z1: high },
      { part: "Miolo", color: "d", region: ring(ro, ro - 1.2), z0: high, z1: high + 6 },
    ] as Slab[]);
    const plate = rr(pw, ph, 2);
    const design = filled(design0, pw - 9, ph - 8, 0, 0, 1.5);
    const drawn = designRegion(design);
    const kept = intersect(drawn, [rect(-pw / 2 + 2.6, -ph / 2 + 1, pw / 2 - 2.6, ph / 2 - 1)]);
    const print = printOn(intersect(plate, [rect(-pw / 2 + 1.6, -ph, pw / 2 - 1.6, ph)]), params, kept);
    const center = face.floor + ph / 2 + 0.1;
    const out = on(params, "apart");
    return {
      objects: [
        { name: "Placa do nome", slabs: slidingPlate(pw, ph, design, kept, print, params), shiftZ: -face.front + RAIL.loose * 0.6, tray: "placa" },
        { name: "Copo", slabs: cup, lay: { y: -center, z: 0 }, tray: "copo" },
        { name: "Miolo", slabs: insert, lay: { y: out ? -center : -center + 2.4, z: 0 }, shiftX: out ? R * 2 + 16 : 0, tray: "miolo" },
      ],
      warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(count * num(params, "blade") * 1.8 > num(params, "hole") * Math.PI ? ["As lâminas se encostam no meio. Aumente o vão ou diminua a quantidade."] : [])],
      ground: -center,
      size: { width: R * 2, height: H, depth: R * 2 + RAIL.thick + 1 },
      largest: { width: R * 2, height: R * 2 + 4 },
      flat: [{ part: "Placa", color: "c", region: plate, z0: 0, z1: 1 }, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.2 }, ...paint("Nome", kept, 1, 2, design)],
    };
  },
};

// ---- Colher dosadora ----

const GRIPS = { bone: "Osso", bar: "Reta", fish: "Peixe" } as const;
/** O cabo, do copo (x = 0) até a ponta (x = long). */
function grip(kind: string, long: number, wide: number): { plate: Poly[]; hole: [number, number] } {
  const bar = [rect(-6, -wide / 2, long - wide / 2, wide / 2)];
  if (kind === "bone") return { plate: soft(unite([rect(-6, -wide / 2, long - 12, wide / 2)], [...circle(wide * 0.78, long - wide * 0.42, wide * 0.36), ...circle(wide * 0.78, long - wide * 0.42, -wide * 0.36)]), 0.4, 3), hole: [long - wide * 0.52, 0] };
  if (kind === "fish") return { plate: soft(unite([rect(-6, -wide / 2, long - 18, wide / 2)], [normalize([[long - 24, 0], [long, wide * 0.72], [long - 5, 0], [long, -wide * 0.72]])]), 1.6, 3), hole: [long - 13, 0] };
  return { plate: unite(bar, circle(wide, long - wide / 2, 0)), hole: [long - wide / 2, 0] };
}
const scoopText = (value: string, icon: string) => pair(value, icon, 0, 62, 12, 13);

export const foodScoop: StudioModel = {
  ...BASE,
  label: "Colher dosadora de ração com nome",
  summary: "A medida certa de cada refeição, com o nome do pet no cabo. Você escolhe o volume e ela se redimensiona.",
  elevation: 0.5,
  azimuth: -0.42,
  canvas: 100,
  maxNames: 6,
  presets: { size: 66, keep: () => false, own: named(scoopText) },
  defaults: {
    body: "bone", volume: 120, label: "1 medida", half: true, wall: 1.8, long: 92, ...PATTERN_DEFAULTS,
    colorA: "#FF7F66", colorB: "#FFFFFF", colorC: "#2B2350", colorP: "#FFA592",
  },
  groups: [
    {
      label: "Colher",
      open: true,
      fields: [
        choice("body", "Cabo", art(GRIPS, (kind) => { const one = grip(kind, 34, 13); return subtract(unite(circle(24, -14, 0), one.plate), circle(18, -14, 0)); })),
        field("volume", "Volume até a boca", [40, 350, 5], "Um copo medidor comum tem 240 ml.", { unit: "ml" }),
        { kind: "text", key: "label", label: "O que escrever na ponta", hint: "Pese uma colher cheia da sua ração e escreva os gramas aqui.", placeholder: "1 medida = 50 g", most: 18 },
        { kind: "toggle", key: "half", label: "Marca de meia medida", hint: "Um filete por dentro do copo." },
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorP"], PET_MOODS), color("colorA", "Colher"), color("colorB", "Nome"), color("colorC", "Medida e filete")] },
    { label: "Medidas", fields: [field("long", "Comprimento do cabo", [60, 130, 1]), field("wall", "Parede", [1.2, 3, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, value) => ({ format: { kind: "bar", size: 66 }, objects: scoopText(value, "paw"), border: noBorder }),
  rename: renameBeside(45.1, 12),
  printNotes: ["Imprime de boca para baixo, com o nome embutido na primeira camada: sai liso e não junta farelo.", "O volume é calculado até a boca, rasa. O peso muda de ração para ração: confira na balança.", "Só ração seca. Lave à mão, com água fria ou morna.", NO_SUPPORT],
  build(design0, params): Built {
    const wall = num(params, "wall");
    const volume = num(params, "volume") * 1000;
    // Copo com fundo em cone de 45 graus: de boca para baixo, o cone é o teto e sai sem suporte.
    const r = Math.cbrt(volume / (Math.PI * 1.05));
    const tip = r * 0.5;
    const slope = r - tip;
    const coneVolume = ((Math.PI * slope) / 3) * (r * r + r * tip + tip * tip);
    const straight = (volume - coneVolume) / (Math.PI * r * r);
    const R = r + wall;
    const long = Math.min(num(params, "long"), 176 - R * 2);
    const wide = 25;
    const { plate: arm0, hole: [hx] } = grip(String(params.body), long + 4, wide);
    const at = (polys: Poly[], dx: number) => polys.map((poly) => normalize(poly.outer.map(([x, y]): Point => [x + dx, y]), poly.holes.map((ring) => ring.map(([x, y]): Point => [x + dx, y]))));
    // O cabo fica no centro da mesa; o copo, à esquerda dele.
    const cx = -long / 2 - R + 2;
    const arm = subtract(at(arm0, -long / 2 - 2), circle(r * 2 + 0.01, cx, 0));
    const ring = (out: number, into: number) => subtract(circle(out * 2, cx, 0), circle(into * 2, cx, 0));
    const whole = soft(unite(circle(R * 2, cx, 0), arm), 0, 5);
    const eye = circle(6, hx - long / 2 - 2, 0);
    const top = subtract(subtract(whole, circle(r * 2, cx, 0)), eye);
    const label = UPPER(text(params, "label"));
    const end = hx - long / 2 - 2 - 5;
    const from = -long / 2 + 3;
    const words = label ? write(label, end - from - 6, 4.6, (from + end) / 2, -6.6) : [];
    const design = filled(design0, end - from - 4, label ? 10.4 : 14, (from + end) / 2, label ? 3 : 0, 1.2);
    const drawn = designRegion(design);
    const face = subtract(offset(arm, -1.2), circle(R * 2 + 1, cx, 0));
    const kept = intersect(drawn, offset(face, -0.4));
    const edge = subtract(subtract(offset(top, -1), offset(top, -1.9)), offset([...kept, ...words, ...eye], 0.7));
    const print = printOn(offset(face, -0.8), params, kept, words);
    const marks = [...paint("Nome", kept, 0, 0.6, design), { part: "Medida", color: "c", region: [...words, ...edge], z0: 0, z1: 0.6 } as Slab, { part: "Estampa", color: "p", region: print, z0: 0, z1: 0.6 } as Slab];
    const ink = marks.flatMap((mark) => mark.region);
    const steps = Math.ceil(slope / 0.5);
    const tall = straight + slope + wall;
    const rib = (z: number) => intersect([rect(-R + cx, -5, cx + R + Math.max(0, 26 - z * 1.1), 5)], whole);
    const half = on(params, "half") ? straight - (volume / 2 - coneVolume) / (Math.PI * r * r) : 0;
    const slabs = clean([
      ...marks.map((mark): Slab => ({ ...mark, region: mirror(mark.region) })),
      { part: "Colher", color: "a", region: mirror(subtract(top, ink)), z0: 0, z1: 0.6 },
      { part: "Colher", color: "a", region: mirror(top), z0: 0.6, z1: 4 },
      ...Array.from({ length: 24 }, (_, i): Slab => ({ part: "Colher", color: "a", region: mirror(subtract(unite(ring(R, r), rib(i + 0.5)), circle(r * 2, cx, 0))), z0: 4 + i * 0.9, z1: 4.9 + i * 0.9 })).filter((slab) => slab.z1 < straight),
      { part: "Colher", color: "a", region: mirror(ring(R, r)), z0: 4 + Math.min(24, Math.max(0, Math.ceil((straight - 4) / 0.9) - 1)) * 0.9, z1: straight },
      ...(half > 3 && half < straight - 2 ? [0.3, 0.6, 0.3].map((d, i): Slab => ({ part: "Colher", color: "a", region: mirror(ring(r + 0.2, r - d)), z0: half + i * 0.3, z1: half + (i + 1) * 0.3 })) : []),
      ...Array.from({ length: steps }, (_, i): Slab => { const out = R - (slope * i) / steps; return { part: "Colher", color: "a", region: mirror(ring(out, Math.max(0.5, out - wall * 1.6))), z0: straight + (slope * i) / steps, z1: straight + (slope * (i + 1)) / steps }; }),
      { part: "Colher", color: "a", region: mirror(circle((R - slope) * 2, cx, 0)), z0: straight + slope, z1: tall - 0.4 },
      { part: "Colher", color: "a", region: mirror(circle((R - slope) * 2 - 0.8, cx, 0)), z0: tall - 0.4, z1: tall },
    ] as Slab[]);
    const box = boundsOf(whole)!;
    return {
      objects: [{ name: "Colher", slabs, lid: { y: tall } }],
      warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(box.maxX - box.minX > 177 ? ["Passa da mesa de 180 mm. Diminua o volume ou o cabo."] : [])],
      ground: 0,
      size: { width: box.maxX - box.minX, height: tall, depth: R * 2 },
      largest: { width: box.maxX - box.minX, height: R * 2 },
      flat: [{ part: "Colher", color: "a", region: top, z0: 0, z1: 1 }, ...marks.map((mark): Slab => ({ ...mark, z0: 1, z1: 1.6 }))],
    };
  },
};
