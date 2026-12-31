/** Brincar: engrenagens com nome, pião com lançador, torre de dados, porta-cartas e labirinto. */
import { dot, fitted, moved, ringOf, rr, sheet, soft, turned } from "./bits";
import { designRegion, iconOutline, objectOutline, type Design, type DesignObject, type DesignPreset } from "./design";
import { area, boundsOf, insidePoly, intersect, normalize, offset, rect, shape, strokeLines, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, field, fitText, iconAt, mirror, moods, num, NUMBER_FONT, on, paint, patternGroup, patternRegion, PATTERN_DEFAULTS, textAt, type Built, type BuiltObject, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { tokens } from "./models-flexi";
import { ANTON, LOBSTER } from "./models-mug";

const CUT = "Parte do desenho passa da peça e foi cortada. Diminua ou mude de lugar no editor.";
const sized = (design: Design, scale: number): Design => ({ ...design, objects: design.objects.map((object) => ({ ...object, x: object.x * scale, y: object.y * scale, size: object.size * scale, ...("arc" in object && object.arc ? { arc: object.arc * scale } : {}) })) });
const RAD = Math.PI / 180;

/** Engrenagem de dentes em evolvente, com um dente apontado para `phase` graus. `slack` afina cada dente. */
function gear(teeth: number, module: number, phase = 0, slack = 0.16): Poly {
  const pitch = (teeth * module) / 2;
  const [base, tip, root] = [pitch * Math.cos(20 * RAD), pitch + module * 0.92, pitch - module * 1.2];
  const inv = (r: number) => { const a = Math.acos(Math.min(1, base / r)); return Math.tan(a) - a; };
  const half = Math.PI / 2 / teeth + inv(pitch) - slack / pitch / 2;
  const flank = Array.from({ length: 7 }, (_, i) => { const r = Math.max(base, root) + ((tip - Math.max(base, root)) * i) / 6; return [r, half - inv(r)] as const; });
  const points: Point[] = [];
  for (let k = 0; k < teeth; k++) {
    const middle = phase * RAD + (k * Math.PI * 2) / teeth;
    const at = (r: number, angle: number) => points.push([Math.cos(middle + angle) * r, Math.sin(middle + angle) * r]);
    at(root, -half - 0.02);
    for (const [r, angle] of flank) at(r, -angle);
    for (const [r, angle] of [...flank].reverse()) at(r, angle);
    at(root, half + 0.02);
  }
  return normalize(points);
}

// ---- Engrenagens com nome ----

const TEETH = 14;
const PLATE_STYLES = { snake: "Zigue-zague", straight: "Em linha" } as const;
const word1 = (label: string, make: (text: string) => string): DesignPreset => ({ key: label, label, objects: ({ font, text }) => [textAt(font, make(text), 0, 0, fitText(make(text), 120, 26))] });

export const gearName: StudioModel = {
  label: "Engrenagens com nome",
  summary: "Uma engrenagem por letra: girou uma, giram todas, e o nome continua parado no lugar.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.95,
  azimuth: -0.2,
  canvas: 170,
  presets: { size: 120, keep: () => false, own: [word1("Só o nome", (text) => text), word1("Maiúsculas", (text) => text.toUpperCase()), { key: "heart", label: "Com coração", objects: ({ font, text }) => [textAt(font, text, -8, 0, fitText(text, 104, 24)), iconAt("heart", 62, 0, 14)] }, { key: "star", label: "Com estrela", objects: ({ font, text }) => [textAt(font, text, -8, 0, fitText(text, 104, 24)), iconAt("star", 62, 0, 14)] }] },
  defaults: {
    size: 33, layout: "snake", perRow: 6, holes: true, ring: true, thick: 6, base: 2.6, slack: 0.25,
    colorA: "#2B2350", colorB: "#FFFFFF", colorC: "#FF6B6B", colorD: "#FFC93C", colorE: "#35C2B0",
  },
  groups: [
    {
      label: "Engrenagens",
      open: true,
      fields: [
        choice("layout", "Arrumação", PLATE_STYLES),
        field("size", "Tamanho de cada uma", [28, 60, 1]),
        field("perRow", "Quantas por linha", [2, 8, 1], "Nome comprido quebra em mais linhas; cada linha gira por conta própria.", { unit: "" }),
        field("thick", "Altura da engrenagem", [4, 10, 0.5]),
        { kind: "toggle", key: "holes", label: "Furos para o dedo", hint: "Quatro furinhos em cada uma: é por eles que se gira." },
        { kind: "toggle", key: "ring", label: "Argola", hint: "Para pendurar na mochila ou na parede." },
        field("slack", "Folga", [0.15, 0.5, 0.05], "Se prender, aumente. 0,25 serve para a maioria das impressoras."),
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE"], {
          Brincar: ["#2B2350", "#FFFFFF", "#FF6B6B", "#FFC93C", "#35C2B0"], Doce: ["#FFFFFF", "#FFFFFF", "#F28AB2", "#B79BEA", "#7CC8EE"], Oficina: ["#2A2C31", "#1C1D21", "#C58B3B", "#9A9EA8", "#D9B36A"], Floresta: ["#F3EAD3", "#FFFFFF", "#4F8A5B", "#C9743A", "#8DAF5F"], Espaço: ["#12152B", "#FFFFFF", "#6C4FE0", "#2F9BE8", "#E84FA6"],
        }),
        { kind: "color", key: "colorA", label: "Base", hint: "A placa e os eixos." },
        { kind: "color", key: "colorB", label: "Letras", hint: "O relevo nas tampinhas." },
        { kind: "color", key: "colorC", label: "Engrenagem 1", hint: "A 1ª, a 4ª, a 7ª…" },
        { kind: "color", key: "colorD", label: "Engrenagem 2", hint: "A 2ª, a 5ª, a 8ª…" },
        { kind: "color", key: "colorE", label: "Engrenagem 3", hint: "A 3ª, a 6ª, a 9ª…" },
      ],
    },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 100 }, objects: [textAt(NUMBER_FONT, text.toUpperCase(), 0, 0, fitText(text, 120, 26))], border: { enabled: false, width: 1.6 } }),
  printNotes: ["Imprime sem suporte. Encaixe cada engrenagem no eixo e aperte a tampinha: ela trava no pino e não encosta na engrenagem.", "Pingue cola só no pino da tampinha. Peça pequena: não é para menores de 3 anos."],
  build(design, params): Built {
    const letters = tokens(design).slice(0, 16);
    if (!letters.length) return { objects: [], warnings: ["Escreva um nome no editor."], ground: 0 };
    const m = num(params, "size") / (TEETH + 1.84);
    const pitch = (TEETH * m) / 2;
    const D = pitch * 2 + 0.25;
    const outer = pitch + m * 0.92;
    // Linhas do mesmo tamanho: nada de uma letra sozinha embaixo.
    const per = Math.ceil(letters.length / Math.ceil(letters.length / num(params, "perRow")));
    const rows = Array.from({ length: Math.ceil(letters.length / per) }, (_, r) => letters.slice(r * per, (r + 1) * per));
    const lean = params.layout === "snake" ? 27 : 0;
    const drop = rows.length > 1 ? D * Math.sin(lean * RAD) + outer * 2 + 3 : 0;
    const spots = rows.flatMap((row, r) => {
      const step = D * Math.cos(lean * RAD);
      const rise = D * Math.sin(lean * RAD);
      let phase = 90;
      return row.map((letter, i) => {
        const [x, y] = [(i - (row.length - 1) / 2) * step, (rows.length - 1) * (drop / 2) - r * drop + (i % 2 ? rise / 2 : -rise / 2) * (row.length > 1 ? 1 : 0)];
        if (i > 0) {
          // O vão desta cai no dente da anterior: os dois giram em sentidos contrários.
          const toward = i % 2 ? lean : -lean;
          const delta = phase - toward;
          phase = toward + 180 - delta - 180 / TEETH;
        }
        return { x, y, phase, letter };
      });
    });
    const [T, B] = [num(params, "thick"), num(params, "base")];
    const slack = num(params, "slack");
    const axle = Math.max(4, pitch * 0.42);
    const cap = pitch - m * 1.2 - 0.6;
    const lines = rows.map((row, r) => { const from = rows.slice(0, r).reduce((sum, one) => sum + one.length, 0); return spots.slice(from, from + row.length).map(({ x, y }): Point => [x, y]); });
    const spine = lines.flatMap((line) => (line.length > 1 ? strokeLines([line], outer * 1.15) : []));
    const joints = rows.length > 1 ? [rect(-outer * 0.5, spots[spots.length - 1].y, outer * 0.5, spots[0].y)] : [];
    let plate = soft(union([...spots.flatMap(({ x, y }) => circle((outer + 2.4) * 2, x, y)), ...spine, ...joints]), 2);
    const loop = on(params, "ring") ? { x: spots[0].x - outer - 4.4, y: spots[0].y + outer * 0.72 } : null;
    if (loop) plate = subtract(unite(plate, unite(circle(12.4, loop.x, loop.y), strokeLines([[[loop.x, loop.y], [spots[0].x, spots[0].y]]], 9))), circle(5.4, loop.x, loop.y));
    const TONES: SlabColor[] = ["c", "d", "e"];
    const PIN = 3;
    const base: Slab[] = clean([
      ...sheet("Base", "a", plate, 0, B),
      { part: "Base", color: "a", region: spots.flatMap(({ x, y }) => circle(axle * 2 + 4, x, y)), z0: B, z1: B + 0.6 },
      { part: "Base", color: "a", region: spots.flatMap(({ x, y }) => circle(axle * 2, x, y)), z0: B, z1: B + 0.6 + T + 0.4 },
      { part: "Base", color: "a", region: spots.flatMap(({ x, y }) => rr(PIN * 2, PIN * 2, 0.8, x, y)), z0: B + T + 1, z1: B + T + 3 },
    ] as Slab[]);
    const gears = spots.map(({ x, y, phase }, i): BuiltObject => {
      const wheel = [gear(TEETH, m, phase, 0.16 + slack * 0.4)];
      const bore = circle((axle + slack) * 2);
      // Os furos ficam na coroa, fora da tampinha.
      const dots = on(params, "holes") ? Array.from({ length: TEETH / 2 }, (_, k) => dot(m * 0.42, Math.cos(phase * RAD + (k * 4 * Math.PI) / TEETH) * (pitch - m * 0.35), Math.sin(phase * RAD + (k * 4 * Math.PI) / TEETH) * (pitch - m * 0.35), 16)) : [];
      const body = subtract(wheel, bore);
      return { name: `Engrenagem ${i + 1}`, lay: { y: B + 0.6, z: 0 }, slabs: clean([
        { part: "Engrenagem", color: TONES[i % 3], region: offset(body, -0.3), z0: 0, z1: 0.4 },
        { part: "Engrenagem", color: TONES[i % 3], region: body, z0: 0.4, z1: T - 1.2 },
        { part: "Engrenagem", color: TONES[i % 3], region: subtract(body, dots), z0: T - 1.2, z1: T - 0.4 },
        { part: "Engrenagem", color: TONES[i % 3], region: subtract(offset(body, -0.35), dots), z0: T - 0.4, z1: T },
      ].map((slab) => ({ ...slab, region: moved(slab.region, x, y) })) as Slab[]) };
    });
    const CAP = 3.4;
    const caps = spots.map(({ x, y, letter }, i): BuiltObject => {
      const top = circle(cap * 2);
      const glyph = intersect(fitted(letter.polys, cap * 1.36, cap * 1.36), offset(top, -0.8));
      return { name: `Tampinha ${i + 1}`, lay: { y: B + T + 1, z: 0 }, slabs: clean([
        { part: "Tampinha", color: "a", region: subtract(offset(top, -0.3), rr(PIN * 2 + 0.2, PIN * 2 + 0.2, 0.8)), z0: 0, z1: 0.4 },
        { part: "Tampinha", color: "a", region: subtract(top, rr(PIN * 2 + 0.2, PIN * 2 + 0.2, 0.8)), z0: 0.4, z1: 2.2 },
        { part: "Tampinha", color: "a", region: top, z0: 2.2, z1: CAP - 0.4 },
        { part: "Tampinha", color: "a", region: offset(top, -0.4), z0: CAP - 0.4, z1: CAP },
        { part: "Letra", color: "b", region: glyph, z0: CAP, z1: CAP + 1.2 },
      ].map((slab) => ({ ...slab, region: moved(slab.region, x, y) })) as Slab[]) };
    });
    const all = boundsOf(plate)!;
    const flat = [
      { part: "Base", color: "a" as SlabColor, region: plate, z0: 0, z1: 1 },
      ...gears.map((one, i): Slab => ({ part: `Engrenagem ${i}`, color: TONES[i % 3], region: one.slabs[1].region, z0: 1, z1: 1.6 })),
      { part: "Tampinhas", color: "a" as SlabColor, region: spots.flatMap(({ x, y }) => circle(cap * 2, x, y)), z0: 1.6, z1: 2 },
      { part: "Letras", color: "b" as SlabColor, region: caps.flatMap((one) => one.slabs.filter((slab) => slab.part === "Letra").flatMap((slab) => slab.region)), z0: 2, z1: 2.4 },
    ];
    return {
      objects: [{ name: "Base", slabs: base, lay: { y: 0, z: 0 } }, ...gears, ...caps],
      warnings: tokens(design).length > 16 ? ["Só as 16 primeiras letras entram."] : [],
      ground: 0,
      size: { width: all.maxX - all.minX, height: B + T + 1 + CAP + 1.2, depth: all.maxY - all.minY },
      thumb: flat,
      notes: [`${spots.length} engrenagens de ${TEETH} dentes.`],
    };
  },
};

// ---- Pião com lançador ----

const TOPS = { round: "Lisa", flower: "Pétalas", star: "Estrela", saw: "Serra", turbine: "Turbina" } as const;
/** Contorno do disco, com raio 34. */
function blade(kind: string): Poly[] {
  const R = 34;
  if (kind === "round") return circle(R * 2);
  if (kind === "flower") return offset(offset(union([...circle(R * 1.72), ...Array.from({ length: 8 }, (_, i) => circle(R * 0.62, Math.cos(i * 45 * RAD) * R * 0.69, Math.sin(i * 45 * RAD) * R * 0.69)[0])]), 2), -2);
  if (kind === "star") return soft([normalize(Array.from({ length: 12 }, (_, i): Point => { const r = i % 2 ? R * 0.8 : R * 1.06; return [Math.cos(i * 30 * RAD) * r, Math.sin(i * 30 * RAD) * r]; }))], 2);
  if (kind === "saw") return soft([normalize(Array.from({ length: 9 }, (_, i) => i * 40).flatMap((a): Point[] => [[Math.cos(a * RAD) * R * 0.8, Math.sin(a * RAD) * R * 0.8], [Math.cos((a + 8) * RAD) * R * 1.02, Math.sin((a + 8) * RAD) * R * 1.02], [Math.cos((a + 24) * RAD) * R * 0.92, Math.sin((a + 24) * RAD) * R * 0.92]]))], 0.8);
  return soft([normalize(Array.from({ length: 180 }, (_, i): Point => { const t = ((i / 180) * 5) % 1; const r = R * (0.82 + 0.2 * (t < 0.82 ? t / 0.82 : (1 - t) / 0.18)); return [Math.cos(i * 2 * RAD) * r, Math.sin(i * 2 * RAD) * r]; }))], 1);
}
const spin = (label: string, icon: string, count: number): DesignPreset => ({ key: label, label, objects: ({ text }) => spinText(text, icon, count) });
const spinText = (text: string, icon: string, count = 4): DesignObject[] => {
  const name = text.toUpperCase();
  const size = Math.min(8.4, 42 / Math.max(4, name.length));
  return [textAt(ANTON, name, 0, 20.6, size, { arc: 20.6 }), textAt(ANTON, name, 0, -20.6, size, { arc: -20.6 }), ...(count >= 2 ? [iconAt(icon, 21, 0, 8.6, -90), iconAt(icon, -21, 0, 8.6, 90)] : [])];
};

export const spinTop: StudioModel = {
  label: "Pião com lançador",
  summary: "Pião com o nome em volta e um lançador de puxar a cremalheira: encaixe, puxe e solte girando.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.85,
  azimuth: -0.25,
  canvas: 100,
  presets: { size: 66, keep: () => false, own: [spin("Raios", "bolt", 2), spin("Estrelas", "star", 2), spin("Corações", "heart", 2), spin("Fogo", "burst", 2), spin("Foguetes", "rocket", 2), spin("Caveiras", "skull", 2), spin("Só o nome", "star", 0)] },
  defaults: {
    blade: "turbine", launcher: true, across: 68, loose: 0.3, ...PATTERN_DEFAULTS,
    colorA: "#E4572E", colorB: "#FFFFFF", colorC: "#22243A", colorD: "#F2C230", colorE: "#3FA7D6",
  },
  groups: [
    {
      label: "Pião",
      open: true,
      fields: [
        choice("blade", "Formato", Object.fromEntries(Object.entries(TOPS).map(([kind, name]) => [kind, [name, () => blade(kind)]])) as Record<string, [string, () => Poly[]]>),
        field("across", "Diâmetro", [50, 90, 1]),
        { kind: "toggle", key: "launcher", label: "Com lançador", hint: "Punho, roda dentada e cremalheira. Sem ele, o pião ganha um pino para girar com os dedos." },
        field("loose", "Folga do lançador", [0.2, 0.5, 0.05], "Se a cremalheira prender, aumente.", { when: (params) => on(params, "launcher") }),
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE"], {
          Fogo: ["#E4572E", "#FFFFFF", "#22243A", "#F2C230", "#3FA7D6"], Gelo: ["#4DB6E8", "#FFFFFF", "#1D2B4F", "#BFE9FF", "#7B61E0"], Tóxico: ["#7ED321", "#16181D", "#16181D", "#F4F4F2", "#7ED321"], Sombra: ["#5B2BC9", "#FFFFFF", "#16131F", "#E84FA6", "#2B2540"], Ouro: ["#D4AF37", "#1B1B20", "#1B1B20", "#FFFFFF", "#8C6A1C"],
        }),
        { kind: "color", key: "colorA", label: "Disco", hint: "A cor principal do pião." },
        { kind: "color", key: "colorB", label: "Nome", hint: "As letras em volta." },
        { kind: "color", key: "colorC", label: "Miolo e punho", hint: "O centro, a ponta e o lançador." },
        { kind: "color", key: "colorD", label: "Aro", hint: "O anel e a cremalheira." },
        { kind: "color", key: "colorE", label: "Tampa do lançador", hint: "E a roda dentada." },
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 68 }, objects: spinText(text, "bolt"), border: { enabled: false, width: 1.6 } }),
  printNotes: ["Tudo imprime sem suporte. Cole a ponta embaixo do disco, bem no centro.", "Monte o lançador: roda dentada no furo, tampa por cima com cola nos quatro pinos, cremalheira pela fenda.", "Um pouco de vaselina nos dentes deixa a puxada leve. Para maiores de 6 anos."],
  build(design, params): Built {
    const k = num(params, "across") / 68;
    const s = (region: Poly[]) => transform(region, k, 0, 0, 0);
    const disk = s(blade(String(params.blade)));
    const art = sized(design, k);
    const core = circle(24 * k);
    const ringArea = subtract(offset(disk, -2.2), offset(core, 1.6));
    const all = designRegion(art);
    const drawn = intersect(all, ringArea);
    const H = 8;
    const rim = subtract(offset(core, 1.6), core);
    const outerRim = subtract(offset(disk, -1.2), offset(disk, -2.1));
    const print = patternRegion(ringArea, params, drawn);
    const launch = on(params, "launcher");
    // Duas rampas em dente de serra: empurram num sentido e deixam o pião escapar no outro.
    const CLAW = { inner: 3.6, outer: 8.4, high: 3.2 };
    const ramp = (z0: number, up: boolean, from: number, part: string, color: SlabColor, clear = 0): Slab[] =>
      Array.from({ length: 8 }, (_, i): Slab => {
        const t = up ? i / 8 : 1 - (i + 1) / 8;
        const wedge = [0, 180].flatMap((start) => {
          const [a, b] = [start + from + t * 88 + clear, start + from + 88];
          if (b - a < 1) return [];
          const steps = Math.max(2, Math.ceil((b - a) / 8));
          const edge = (r: number, back = false) => Array.from({ length: steps + 1 }, (_, n): Point => { const angle = (back ? b - ((b - a) * n) / steps : a + ((b - a) * n) / steps) * RAD; return [Math.cos(angle) * r, Math.sin(angle) * r]; });
          return [normalize([...edge(CLAW.outer), ...edge(CLAW.inner, true)])];
        });
        return { part, color, region: wedge, z0: z0 + (i * CLAW.high) / 8, z1: z0 + ((i + 1) * CLAW.high) / 8 };
      });
    const seat = circle(18.3);
    const top: Slab[] = clean([
      { part: "Disco", color: "a", region: subtract(offset(disk, -0.8), seat), z0: 0, z1: 0.6 },
      { part: "Disco", color: "a", region: subtract(disk, seat), z0: 0.6, z1: 3 },
      { part: "Disco", color: "a", region: disk, z0: 3, z1: H - 1 },
      { part: "Disco", color: "a", region: subtract(offset(disk, -0.6), core), z0: H - 1, z1: H },
      { part: "Miolo", color: "c", region: core, z0: H - 1, z1: H + 0.8 },
      { part: "Aro", color: "d", region: rim, z0: H, z1: H + 1.4 },
      { part: "Aro", color: "d", region: subtract(outerRim, offset(drawn, 0.6)), z0: H, z1: H + 0.6 },
      { part: "Estampa", color: "p", region: print, z0: H, z1: H + 0.4 },
      ...paint("Desenho", drawn, H, H + 1, art),
      ...(launch ? ramp(H + 0.8, true, 0, "Garra", "c") : [{ part: "Pino", color: "c", region: gearKnob(), z0: H + 0.8, z1: H + 22 }, { part: "Pino", color: "c", region: offset(gearKnob(), -0.6), z0: H + 22, z1: H + 22.6 }]),
    ] as Slab[]);
    // A ponta: cone com o bico redondo, impressa de base na mesa.
    const TIP = 15;
    const tip: Slab[] = clean([
      { part: "Ponta", color: "c", region: circle(18), z0: 0, z1: 3 },
      ...Array.from({ length: 40 }, (_, i): Slab => {
        const z = (i + 0.5) * 0.3;
        const cone = 10.4 * k * (1 - z / 12.6);
        const ball = 12 - z < 2.2 ? Math.sqrt(Math.max(0.05, 2.2 ** 2 - (2.2 - (12 - z)) ** 2)) : 99;
        return { part: "Ponta", color: "c", region: circle(Math.min(Math.max(cone, 1.6), ball) * 2), z0: 3 + i * 0.3, z1: 3 + (i + 1) * 0.3 };
      }),
    ] as Slab[]);
    const objects: BuiltObject[] = [
      { name: "Pião", slabs: top, lay: { y: TIP - 3, z: 0 } },
      { name: "Ponta", slabs: tip, lid: { y: TIP } },
    ];
    let reach = boundsOf(disk)!.maxX * 2;
    let tall = TIP - 3 + H + 1.4;
    if (launch) {
      const loose = num(params, "loose");
      const [Z, M] = [12, 2.2];
      const pitch = (Z * M) / 2;
      const outer = pitch + M * 0.92;
      const [W, floor, deep] = [9, 2.4, 8.6];
      // Corpo: roda no centro, cremalheira tangente por cima (y > 0) e punho para baixo.
      const rackY = pitch;
      const back = rackY + W;
      const round = 2 * (outer + 5);
      const grip = rr(24, 74, 10, 0, -outer - 34);
      const head = unite(circle(round), rr(round + 6, back - 2 + 5 + 6, 4, 0, (back + 5 - 2 - 6) / 2 + 2));
      const shell = soft(unite(head, grip), 1.5, 8);
      const well = circle((outer + 0.6) * 2);
      const channel = [rect(-60, rackY - M * 0.92 - loose, 60, back + loose)];
      const cavity = intersect(unite(well, channel), offset(shell, 30));
      const holes = [[-outer - 0.5, -outer + 1], [outer + 0.5, -outer + 1], [0, -outer - 12], [0, -outer - 58]] as Point[];
      const pins = (d: number) => holes.flatMap(([x, y]) => circle(d, x, y));
      const shaft = circle((9.6 + loose) * 2);
      const label = intersect(turned(fitted(objectOutline(textAt(ANTON, "PUXE!", 0, 0, 10)), 44, 13), 90, 0, -outer - 35), offset(grip, -3));
      const [ox, oy] = [60, 38];
      const body: Slab[] = clean([
        { part: "Corpo", color: "c", region: subtract(offset(shell, -0.4), shaft), z0: 0, z1: 0.4 },
        { part: "Corpo", color: "c", region: subtract(shell, shaft), z0: 0.4, z1: floor },
        { part: "Corpo", color: "c", region: subtract(shell, unite(cavity, pins(4.4))), z0: floor, z1: floor + deep },
      ] as Slab[]);
      const lid: Slab[] = clean([
        ...sheet("Tampa", "e", shell, 0, 2.4),
        { part: "Puxe", color: "b", region: label, z0: 2.4, z1: 3.2 },
        { part: "Eixo de mostra", color: "d", region: ringOf(circle(pitch * 1.5), 0, 1.2), z0: 2.4, z1: 3.2 },
        { part: "Eixo de mostra", color: "d", region: moved(fitted(iconOutline("bolt"), 9, 12), 0, 0), z0: 2.4, z1: 3.2 },
      ] as Slab[]);
      const studs = clean([{ part: "Pinos", color: "e", region: pins(4), z0: 0, z1: 5 }] as Slab[]);
      const wheel: Slab[] = clean([
        // Impressa com os dentes na mesa; as garras apontam para cima.
        { part: "Roda", color: "e", region: offset([gear(Z, M, 0, 0.3)], -0.3), z0: 0, z1: 0.4 },
        { part: "Roda", color: "e", region: [gear(Z, M, 0, 0.3)], z0: 0.4, z1: deep - 0.5 },
        { part: "Roda", color: "e", region: circle(19.2), z0: deep - 0.5, z1: deep - 0.5 + floor + 1.4 },
        ...ramp(deep - 0.5 + floor + 1.4, true, 0, "Roda", "e"),
      ] as Slab[]);
      const P = Math.PI * M;
      const teeth = 18;
      const long = teeth * P;
      const tooth = (at: number): Poly => normalize([[at - P * 0.36, 0.01], [at - P * 0.13, -M * 1.9], [at + P * 0.13, -M * 1.9], [at + P * 0.36, 0.01]]);
      const rackBack = W - M * 0.98;
      const rack = subtract(
        unite(union([rect(-long / 2, 0, long / 2 + 10, rackBack - loose), ...Array.from({ length: teeth }, (_, i) => tooth(-long / 2 + (i + 0.5) * P))]), unite(circle(30, long / 2 + 20, rackBack / 2), [rect(long / 2, 0, long / 2 + 12, rackBack - loose)])),
        circle(20, long / 2 + 20, rackBack / 2),
      );
      const rackSlabs: Slab[] = clean([
        { part: "Cremalheira", color: "d", region: offset(rack, -0.3), z0: 0, z1: 0.4 },
        { part: "Cremalheira", color: "d", region: rack, z0: 0.4, z1: deep - 0.7 },
        { part: "Cremalheira", color: "d", region: offset(rack, -0.4), z0: deep - 0.7, z1: deep - 0.3 },
      ] as Slab[]);
      const lift = 0;
      const at = (region: Poly[], x = 0, y = 0) => moved(region, ox + x, oy + y);
      const put = (slabs: Slab[], x = 0, y = 0) => slabs.map((slab) => ({ ...slab, region: at(slab.region, x, y) }));
      objects.push(
        { name: "Corpo do lançador", slabs: put(body), lay: { y: lift, z: 0 } },
        { name: "Tampa do lançador", slabs: put([...lid]), lay: { y: lift + floor + deep, z: 0 } },
        { name: "Pinos do lançador", slabs: put(studs), hidden: true },
        { name: "Roda dentada", slabs: put(wheel), hidden: true },
        { name: "Cremalheira", slabs: put(rackSlabs, -14, rackY + M * 0.98), lay: { y: lift + floor + 0.2, z: 0 } },
      );
      reach = reach + 170;
      tall = Math.max(tall, floor + deep + 3.2);
    }
    return {
      objects,
      warnings: area(all) - area(drawn) > 1 ? [CUT] : [],
      ground: 0,
      size: { width: num(params, "across"), height: TIP - 3 + H + 1.4 + CLAW.high, depth: num(params, "across") },
      flat: top.map((slab) => ({ ...slab, region: transform(slab.region, 1 / k, 0, 0, 0) })),
      notes: launch ? ["Pião, ponta e quatro partes do lançador."] : [],
    };
  },
};
/** Pino recartilhado para girar com os dedos. */
function gearKnob(): Poly[] {
  return subtract(circle(9), Array.from({ length: 12 }, (_, i) => dot(0.7, Math.cos(i * 30 * RAD) * 4.6, Math.sin(i * 30 * RAD) * 4.6)));
}

// ---- Torre de dados ----

const TOWER = { w: 72, d: 72, h: 150, wall: 3 };
const banner = (label: string, icon: string, line: string): DesignPreset => ({ key: label, label, objects: ({ text }) => bannerText(text, icon, line) });
const bannerText = (text: string, icon: string, line: string): DesignObject[] => [iconAt(icon, 0, 17, 21), textAt(ANTON, text.toUpperCase(), 0, -4, fitText(text, 34, 11)), ...(line ? [textAt(ANTON, line, 0, -16, fitText(line, 30, 5.4))] : [])];
const TOPS_WALL = { castle: "Ameias", crown: "Coroa", flat: "Reto" } as const;
/** Dado de vinte lados visto de cima, em camadas. Só na tela. */
const d20 = (x: number, y: number, z: number, tone: SlabColor, number: string): Slab[] => {
  const hex = (r: number) => [normalize(Array.from({ length: 6 }, (_, i): Point => [x + Math.cos((i * 60 + 30) * RAD) * r, y + Math.sin((i * 60 + 30) * RAD) * r]))];
  // Vinte lados: abre até o meio e fecha de novo, com a face do número virada para cima.
  const face = [normalize([90, 210, 330].map((a): Point => [x + Math.cos(a * RAD) * 5.6, y + Math.sin(a * RAD) * 5.6]))];
  return [
    ...Array.from({ length: 26 }, (_, i): Slab => { const t = Math.abs(i + 0.5 - 13) / 13; return { part: "Dado", color: tone, region: hex(8.6 - Math.max(0, t - 0.3) * 4.6), z0: z + i * 0.6, z1: z + (i + 1) * 0.6 }; }),
    { part: "Face do dado", color: "#FFFFFF", region: ringOf(face, 0, 0.35), z0: z + 15.6, z1: z + 15.8 },
    { part: "Número do dado", color: "#FFFFFF", region: fitted(objectOutline(textAt(NUMBER_FONT, number, 0, 0, 10)), 4.6, 3.6, x, y - 0.8), z0: z + 15.6, z1: z + 15.9 },
  ];
};

export const diceTower: StudioModel = {
  label: "Torre de dados",
  summary: "Torre de castelo para rolar os dados do RPG, com rampas por dentro, bandeja murada e estandarte com nome.",
  formats: null,
  usesBorder: false,
  styled: false,
  elevation: 0.42,
  azimuth: -0.55,
  canvas: 90,
  presets: { size: 40, keep: () => false, own: [banner("Dragão", "burst", "MESTRE"), banner("Caveira", "skull", "SEM PIEDADE"), banner("Coroa", "crown", "REI DO CRÍTICO"), banner("Estrela", "star", "NATURAL 20"), banner("Fantasma", "ghost", "TESTE DE SORTE"), banner("Raio", "bolt", "ROLE INICIATIVA"), banner("Só o nome", "gem", "")] },
  defaults: {
    top: "castle", bricks: true, windows: true, tray: true, height: 150, trayDeep: 92, dice: true,
    colorA: "#8C8F99", colorB: "#F2D27A", colorC: "#7A1F2B", colorD: "#3A2A20", colorE: "#5F626C",
  },
  groups: [
    {
      label: "Torre",
      open: true,
      fields: [
        choice("top", "Topo", TOPS_WALL),
        field("height", "Altura", [120, 175, 1]),
        { kind: "toggle", key: "bricks", label: "Pedras na parede" },
        { kind: "toggle", key: "windows", label: "Janelas" },
        { kind: "toggle", key: "tray", label: "Bandeja murada", hint: "Onde os dados param. A torre encaixa na ponta dela." },
        field("trayDeep", "Comprimento da área dos dados", [60, 100, 1], undefined, { when: (params) => on(params, "tray") }),
        { kind: "toggle", key: "dice", label: "Mostrar dados", hint: "Só na tela." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE"], {
          Castelo: ["#8C8F99", "#F2D27A", "#7A1F2B", "#3A2A20", "#5F626C"], Masmorra: ["#34363E", "#B8F04A", "#1E2B1A", "#16171B", "#24262C"], Vulcão: ["#2B2326", "#FFD24A", "#C7341E", "#1A1416", "#5A1E18"], Élfica: ["#DDE6D3", "#F6E7B0", "#2F6B4F", "#6B4A2E", "#9DB896"], Arcana: ["#3B2C6E", "#E8D5FF", "#7C3AED", "#1E1640", "#2A1F52"],
        }),
        { kind: "color", key: "colorA", label: "Torre", hint: "As paredes." },
        { kind: "color", key: "colorC", label: "Estandarte", hint: "O pano da frente." },
        { kind: "color", key: "colorB", label: "Nome e brasão", hint: "O que vai no estandarte." },
        { kind: "color", key: "colorD", label: "Portas e janelas", hint: "A moldura da saída." },
        { kind: "color", key: "colorE", label: "Bandeja", hint: "O chão e os muros." },
      ],
    },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 40 }, objects: bannerText(text, "burst", "MESTRE"), border: { enabled: false, width: 1.6 } }),
  printNotes: ["A torre imprime em pé e sem suporte: as rampas de dentro sobem a 45 graus.", "Estandarte, porta e janelas saem deitados e vão colados. A bandeja pode levar feltro no chão para abafar o barulho.", "Dados de até 25 mm passam. Use camada de 0,24 mm na torre."],
  build(design, params): Built {
    const { w, d, wall } = TOWER;
    const h = num(params, "height");
    const outline = rr(w, d, 2.4);
    const room = rr(w - wall * 2, d - wall * 2, 1.4);
    const [ix, iy] = [w / 2 - wall, d / 2 - wall];
    const door = { w: 46, h: 40 };
    const FLOOR = 2.4;
    // Rampas: cada uma sai de uma parede, desce até passar do meio e joga o dado para o outro lado.
    const ledge = (from: "back" | "front", low: number, long: number) => ({ from, low, long });
    const exit = FLOOR + iy * 2 - 8;
    const ramps = [ledge("back", h * 0.44, iy * 1.16), ledge("front", h * 0.64, iy * 1.12)].filter(({ low, long }) => low + long < h + 12);
    const STEP = 0.48;
    const thick = 4.2;
    const sloped: Slab[] = [];
    // A saída: cunha maciça que desce de trás para a porta.
    for (let z = FLOOR; z < exit; z += STEP) sloped.push({ part: "Torre", color: "a", region: [rect(-ix - 0.1, -iy + (z - FLOOR) * 1.0 + 6, ix + 0.1, iy + 0.1)], z0: z, z1: Math.min(z + STEP, exit) });
    for (const { from, low, long } of ramps) {
      const sign = from === "back" ? 1 : -1;
      // De baixo para cima, a face de baixo avança em 45 graus; a de cima cai para o vão.
      for (let z = low; z < low + long + thick; z += STEP) {
        const under = z - low;
        const inner = sign * iy - sign * Math.min(under, long);
        const over = sign * iy - sign * Math.max(0, under - thick * 1.414);
        const [a, b] = [Math.min(inner, over), Math.max(inner, over)];
        if (b - a > 0.2) sloped.push({ part: "Torre", color: "a", region: [rect(-ix - 0.1, Math.max(-iy - 0.1, a), ix + 0.1, Math.min(iy + 0.1, b))], z0: z, z1: z + STEP });
      }
    }
    const arch = unite([rect(-door.w / 2, 0, door.w / 2, door.h - door.w * 0.34)], intersect(circle(door.w * 1.1, 0, door.h - door.w * 0.52), [rect(-door.w / 2, 0, door.w / 2, door.h)]));
    const holeAt = (z: number) => { const row = boundsOf(intersect(arch, [rect(-60, z, 60, z + STEP)])); return row ? [rect(row.minX, -d / 2 - 4, row.maxX, -iy + 0.4)] : []; };
    const teeth = (() => {
      const kind = String(params.top);
      if (kind === "flat") return [];
      const block = kind === "castle" ? 12 : 9;
      const at = [-1, 0, 1].map((i) => i * (w / 2 - block / 2));
      return [...at.flatMap((x) => [[x, d / 2 - block / 2], [x, -d / 2 + block / 2]] as Point[]), [w / 2 - block / 2, 0] as Point, [-w / 2 + block / 2, 0] as Point].map(([x, y]) => rect(x - block / 2, y - block / 2, x + block / 2, y + block / 2));
    })();
    const crest = subtract(offset(outline, 2.6), room);
    const tower: Slab[] = [
      { part: "Torre", color: "a", region: offset(outline, -0.3), z0: 0, z1: 0.4 },
      { part: "Torre", color: "a", region: outline, z0: 0.4, z1: FLOOR },
      ...Array.from({ length: Math.ceil(door.h / STEP) }, (_, i): Slab => { const z = i * STEP; return { part: "Torre", color: "a", region: subtract(subtract(outline, room), holeAt(z)), z0: Math.max(FLOOR, z), z1: Math.max(FLOOR, Math.min(door.h, z + STEP)) }; }),
      { part: "Torre", color: "a", region: subtract(outline, room), z0: door.h, z1: h - 14 },
      // O beiral abre em 45 graus antes das ameias.
      ...Array.from({ length: 6 }, (_, i): Slab => ({ part: "Torre", color: "a", region: subtract(offset(outline, (i + 1) * 0.43), room), z0: h - 14 + i * 0.5, z1: h - 13.5 + i * 0.5 })),
      { part: "Torre", color: "a", region: crest, z0: h - 11, z1: params.top === "flat" ? h : h - 7 },
      ...(teeth.length ? (params.top === "castle" ? [{ part: "Torre", color: "a" as SlabColor, region: intersect(crest, teeth.map((poly) => offset([poly], 2.6)[0])), z0: h - 7, z1: h }] : Array.from({ length: 12 }, (_, i): Slab => ({ part: "Torre", color: "a", region: intersect(crest, offset(teeth.flatMap((poly) => offset([poly], 2.6)), -i * 0.55)), z0: h - 7 + i * 0.6, z1: h - 6.4 + i * 0.6 }))) : []),
      ...sloped,
    ];
    // ---- Pedras ---- blocos salientes nas quatro faces, longe do que vai colado.
    const flag = { w: 44, h: 58, y: h - 20 - 31 };
    const cloth = moved([normalize([[-flag.w / 2, flag.h / 2], [-flag.w / 2, -flag.h / 2 + 4], [0, -flag.h / 2 - 5], [flag.w / 2, -flag.h / 2 + 4], [flag.w / 2, flag.h / 2]])], 0, flag.y);
    const pane = unite([rect(-6, 0, 6, 15)], circle(12, 0, 15));
    const windowsAt = (turn: number) => (!on(params, "windows") || turn === 0 ? [] : turn === 180 ? [[-14, h * 0.62], [14, h * 0.62], [0, h * 0.34]] : [[0, h * 0.66], [0, h * 0.36]]) as Point[];
    if (on(params, "bricks")) {
      for (const turn of [0, 90, 180, 270]) {
        const span = w / 2 - 3.4;
        const busy = [...(turn === 0 ? [...offset(cloth, 1.6), ...offset(arch, 5.6)] : []), ...windowsAt(turn).flatMap(([x, y]) => moved(offset(pane, 4), x, y))];
        const blocks: Poly[] = [];
        const row = 7.4;
        for (let r = 0; r * row + 4 < h - 17; r++) {
          let x = -span - ((r * 5.3) % 9);
          for (let i = 0; x < span; i++) {
            const long = 11 + ((r * 7 + i * 5) % 4) * 1.9;
            const [x0, x1] = [Math.max(x + 0.5, -span), Math.min(x + long - 0.5, span)];
            if (x1 - x0 > 2.4 && (r * 3 + i * 5) % 7 !== 0) blocks.push(rr(x1 - x0, row - 1, 0.9, (x0 + x1) / 2, 3 + r * row + row / 2)[0]);
            x += long;
          }
        }
        const stones = subtract(blocks, busy).filter((poly) => area([poly]) > 6);
        tower.push({ part: "Torre", color: "a", region: stones, z0: -0.2, z1: 0.5, upright: { distance: w / 2, turn } }, { part: "Torre", color: "a", region: offset(stones, -0.4), z0: 0.5, z1: 0.9, upright: { distance: w / 2, turn } });
      }
    }
    // ---- Apliques ----
    const art: Design = { ...design, objects: design.objects.map((object) => ({ ...object, y: object.y + flag.y })) };
    const all = designRegion(art);
    const drawn = intersect(all, offset(cloth, -2));
    const pennant: Slab[] = clean([
      { part: "Estandarte", color: "c", region: cloth, z0: 0, z1: 1.6 },
      { part: "Barra do estandarte", color: "b", region: subtract(ringOf(offset(cloth, -1.2), 0, 0.9), offset(drawn, 0.4)), z0: 1.6, z1: 2.2 },
      { part: "Haste", color: "d", region: rr(flag.w + 7, 4.4, 2.1, 0, flag.y + flag.h / 2), z0: 0, z1: 3 },
      ...paint("Nome", drawn, 1.6, 2.6, art),
    ] as Slab[]);
    const frame = subtract(intersect(offset(arch, 4.4), [rect(-60, 0, 60, 90)]), arch);
    const stonesOf = (region: Poly[]) => { const box = boundsOf(region)!; const mid = box.maxY - (box.maxX - box.minX) / 2; return subtract(region, Array.from({ length: 13 }, (_, i) => { const a = i * 15 * RAD; return strokeLines([[[0, mid], [Math.cos(a) * 60, mid + Math.sin(a) * 60]]], 0.7)[0]; }).concat(Array.from({ length: 3 }, (_, i) => rect(-60, 6 + i * 8, 60, 6.7 + i * 8)))); };
    const portal: Slab[] = clean([{ part: "Porta", color: "d", region: frame, z0: 0, z1: 1.2 }, { part: "Porta", color: "d", region: stonesOf(frame), z0: 1.2, z1: 2.4 }] as Slab[]);
    const bars = subtract(pane, [rect(-0.7, -1, 0.7, 40), rect(-10, 9, 10, 10.4)]);
    const windowSlabs: Slab[] = clean([
      { part: "Janela", color: "d", region: offset(pane, 2.4), z0: 0, z1: 1.2 },
      { part: "Janela", color: "d", region: subtract(offset(pane, 2.4), bars), z0: 1.2, z1: 2.4 },
      { part: "Luz", color: "b", region: bars, z0: 1.2, z1: 1.6 },
    ] as Slab[]);
    const objects: BuiltObject[] = [
      { name: "Torre", slabs: clean(tower), lay: { y: 0, z: 0 }, print: { layerHeight: 0.24 } },
      { name: "Estandarte", slabs: pennant, shiftZ: d / 2 },
      { name: "Porta", slabs: portal, shiftZ: d / 2 },
    ];
    for (const turn of [90, 180, 270]) for (const [x, y] of windowsAt(turn)) objects.push({ name: `Janela ${objects.length - 2}`, slabs: windowSlabs.map((slab) => ({ ...slab, region: moved(slab.region, x, y) })), turn, shiftX: Math.sin(turn * RAD) * (w / 2), shiftZ: Math.cos(turn * RAD) * (d / 2) });
    // ---- Bandeja ----
    const ghosts: BuiltObject[] = [];
    let depth = d;
    if (on(params, "tray")) {
      const long = num(params, "trayDeep");
      const [tw, td] = [w + 26, long + 14];
      const pad = rr(tw, td, 3);
      const walls = subtract(pad, offset(pad, -5));
      const mouth = [rect(-w / 2 - 0.3, td / 2 - 6, w / 2 + 0.3, td / 2 + 2)];
      const gap = Array.from({ length: 40 }, (_, i) => (i - 20) * 9).flatMap((at) => [rect(at - 2.2, -200, at + 2.2, -td / 2 + 5.2), rect(-200, at - 2.2, -tw / 2 + 5.2, at + 2.2), rect(tw / 2 - 5.2, at - 2.2, 200, at + 2.2)]);
      const tray: Slab[] = clean([
        ...sheet("Bandeja", "e", pad, 0, 2, { edge: 0 }),
        { part: "Bandeja", color: "e", region: subtract(walls, mouth), z0: 2, z1: 15 },
        { part: "Bandeja", color: "e", region: subtract(subtract(walls, mouth), gap), z0: 15, z1: 20 },
      ] as Slab[]);
      objects.push({ name: "Bandeja", slabs: tray, lay: { y: 0, z: d / 2 + td / 2 - 1 }, print: { layerHeight: 0.24 } });
      depth += td;
      if (on(params, "dice")) ghosts.push({ name: "Dados", lay: { y: 0, z: d / 2 + td / 2 }, slabs: [...d20(-22, 8, 2, "#7C3AED", "20"), ...d20(8, -20, 2, "#D6453D", "17"), ...d20(26, 14, 2, "#1F8A70", "8")] });
    }
    return {
      objects,
      ghosts,
      warnings: area(all) - area(drawn) > 1 ? [CUT] : [],
      ground: 0,
      size: { width: on(params, "tray") ? w + 26 : w + 5.2, height: h, depth },
      largest: { width: Math.max(w + 26, 60), height: Math.max(d, num(params, "trayDeep") + 14) },
      flat: pennant.map((slab) => ({ ...slab, region: moved(slab.region, 0, -flag.y) })),
    };
  },
};

// ---- Porta-cartas ----

const heart = () => fitted(shape("heart"), 1, 1);
const spade = (): Poly[] => fitted(unite(turned(fitted(shape("heart"), 1, 0.92), 180, 0, 0.12), [normalize([[-0.06, 0], [0.06, 0], [0.24, -0.62], [-0.24, -0.62]])]), 1, 1.06);
const club = (): Poly[] => fitted(union([...circle(0.5, 0, 0.27), ...circle(0.5, -0.27, -0.12), ...circle(0.5, 0.27, -0.12), rect(-0.12, -0.1, 0.12, 0.1), normalize([[-0.05, 0], [0.05, 0], [0.2, -0.56], [-0.2, -0.56]])]), 1, 1);
const diamond = (): Poly[] => [normalize([[0, 0.56], [0.4, 0], [0, -0.56], [-0.4, 0]])];
const SUITS: (() => Poly[])[] = [spade, heart, club, diamond];
const cards = (label: string, line: string): DesignPreset => ({ key: label, label, objects: ({ text }) => cardText(text, line) });
const cardText = (text: string, line: string): DesignObject[] => [textAt(LOBSTER, text, 0, line ? 2.6 : 0, fitText(text, 92, line ? 12.5 : 16)), ...(line ? [textAt(ANTON, line, 0, -6.1, fitText(line, 84, 4))] : [])];

export const cardHolder: StudioModel = {
  label: "Porta-cartas de baralho",
  summary: "Segura a mão de cartas em leque, em degraus, com o nome de quem joga e os quatro naipes na frente.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.42,
  azimuth: -0.3,
  canvas: 180,
  presets: { size: 120, keep: () => false, own: [cards("Só o nome", ""), cards("Reis do truco", "TRUCO É NO GRITO"), cards("Buraco", "BATI! E COM CANASTRA"), cards("Pôquer", "ALL IN, SEM MEDO"), cards("Família", "NÃO VALE ESPIAR"), cards("Vovó", "A CAMPEÃ DA CASA")] },
  defaults: {
    rows: 2, width: 172, cardW: 63, slot: 1.8, suits: true, tones: true, ghosts: true, ...PATTERN_DEFAULTS,
    colorA: "#14563F", colorB: "#FFFFFF", colorC: "#0C3829", colorD: "#D9B24C", colorE: "#C8322F",
  },
  groups: [
    {
      label: "Porta-cartas",
      open: true,
      fields: [
        field("rows", "Fileiras de cartas", [1, 3, 1], undefined, { unit: "" }),
        field("width", "Largura", [120, 176, 1]),
        field("slot", "Largura do rasgo", [1.2, 3.4, 0.1], "1,8 segura umas 4 cartas juntas sem apertar."),
        { kind: "toggle", key: "suits", label: "Naipes nas pontas" },
        { kind: "toggle", key: "ghosts", label: "Mostrar as cartas", hint: "Só na tela." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE"], {
          Cassino: ["#14563F", "#FFFFFF", "#0C3829", "#D9B24C", "#C8322F"], Vinho: ["#6D1A2D", "#FFF3E0", "#430F1B", "#D9B24C", "#F0C4B8"], Preto: ["#1D1D23", "#F2D27A", "#0F0F13", "#F2D27A", "#D6453D"], Azul: ["#1F3E78", "#FFFFFF", "#13284F", "#C9D6EE", "#E2574C"], Madeira: ["#8A5A34", "#FFF1DC", "#5B3819", "#E8C48E", "#A3352B"],
        }),
        { kind: "color", key: "colorA", label: "Corpo", hint: "Os degraus." },
        { kind: "color", key: "colorB", label: "Nome", hint: "As letras da frente." },
        { kind: "color", key: "colorC", label: "Fundo do nome", hint: "A placa da frente e o contorno." },
        { kind: "color", key: "colorD", label: "Filete e naipes pretos", hint: "Dourado fica bonito." },
        { kind: "color", key: "colorE", label: "Naipes vermelhos", hint: "Copas e ouros." },
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 100 }, objects: cardText(text, "NÃO VALE ESPIAR"), border: { enabled: false, width: 1.6 } }),
  printNotes: ["O corpo imprime em pé e a placa do nome, deitada. Cole a placa no rebaixo da frente.", "Serve para quem tem pouca firmeza nas mãos: as cartas ficam em pé sozinhas."],
  build(design, params): Built {
    const rows = num(params, "rows");
    const W = num(params, "width");
    const slot = num(params, "slot");
    // O leque é um arco de raio R com o centro na frente da peça, do lado de quem joga.
    const R = 210;
    const half = Math.asin((W / 2 - 3) / R) / RAD;
    const PITCH = 15;
    const [low, rise] = [24, 13];
    const back = R + rows * PITCH + 3;
    const sector = (r0: number, r1: number, spread = half + 1.2) => {
      const n = 48;
      const edge = (r: number, flip: boolean) => Array.from({ length: n + 1 }, (_, i): Point => { const a = (flip ? spread - (i * 2 * spread) / n : -spread + (i * 2 * spread) / n) * RAD; return [Math.sin(a) * r, Math.cos(a) * r]; });
      return [normalize([...edge(r0, false), ...edge(r1, true)])];
    };
    const frontY = R * Math.cos(half * RAD) - 6;
    const side = [rect(-W / 2, frontY, W / 2, back + 10)];
    const whole = soft(intersect(unite(sector(R - 6, back), [rect(-W / 2, frontY, W / 2, R * Math.cos(half * RAD) + 6)]), side), 2.4, 0);
    const filled = unite(whole, intersect([rect(-W / 2 + 2.4, frontY, W / 2 - 2.4, R)], sector(0, R)));
    const from = (r: number) => (r === 0 ? filled : intersect(filled, sector(R + r * PITCH, back + 20, 60)));
    const slots = Array.from({ length: rows }, (_, r) => intersect(sector(R + r * PITCH + PITCH * 0.5, R + r * PITCH + PITCH * 0.5 + slot, half + 8), [rect(-W / 2 + 5, 0, W / 2 - 5, 999)]));
    const SINK = 0.8;
    const faceW = W - 14;
    const face = rr(faceW, low - 3.4, 3, 0, low / 2);
    const cut = [rect(-faceW / 2 - 0.2, frontY - 1, faceW / 2 + 0.2, frontY + SINK)];
    const body: Slab[] = [];
    for (let r = 0; r < rows; r++) {
      const [z0, z1] = [r === 0 ? 0 : low + (r - 1) * rise, low + r * rise];
      const own = from(r);
      const mine = slots.slice(r).filter((_, i) => i >= 0);
      const deep = (k: number) => low + k * rise - 13;
      const stops = [...new Set([z0, ...(r === 0 ? [0.4, 1.5, low - 1.5] : []), ...mine.map((_, i) => deep(r + i)).filter((z) => z > z0 && z < z1), z1 - 0.5, z1])].sort((a, b) => a - b);
      stops.slice(0, -1).forEach((a, i) => {
        const b = stops[i + 1];
        const open = mine.flatMap((region, j) => (deep(r + j) <= a + 0.01 ? region : []));
        const recess = r === 0 && a >= 1.49 && b <= low - 1.49 ? cut : [];
        body.push({ part: "Corpo", color: "a", region: subtract(subtract(a === 0 ? offset(own, -0.3) : b === z1 ? offset(own, -0.5) : own, open), recess), z0: a, z1: b });
      });
      if (r < rows - 1) body.push({ part: "Corpo", color: "a", region: subtract(from(r + 1), slots.slice(r + 1).flatMap((region, j) => (low + (r + 1 + j) * rise - 13 < z1 - 0.5 ? region : []))), z0: z1 - 0.5, z1 });
    }
    // Filete na beira de cada degrau.
    const lines = Array.from({ length: rows }, (_, r) => ({ z: low + r * rise, region: intersect(r === 0 ? sector(R - 1.4, R - 0.6, half - 2) : sector(R + r * PITCH + 1.4, R + r * PITCH + 2.2, half - 2), from(r)) }));
    body.push(...lines.map(({ z, region }): Slab => ({ part: "Filete", color: "d", region, z0: z, z1: z + 0.4 })));
    // ---- Placa ----
    const local: Design = { ...design, objects: design.objects.map((object) => ({ ...object, y: object.y + low / 2 })) };
    const all = designRegion(local);
    const suits = on(params, "suits") ? SUITS.map((make, i) => ({ red: i % 2 === 1, region: transform(make(), 8.4, 0, (i < 2 ? -1 : 1) * (faceW / 2 - (i === 0 || i === 3 ? 8.4 : 19)), low / 2) })) : [];
    const drawn = subtract(intersect(all, offset(face, -1.6)), offset(suits.flatMap(({ region }) => region), 0.8));
    const print = patternRegion(offset(face, -2), params, unite(drawn, suits.flatMap(({ region }) => region)));
    const PLATE = 1.6;
    const panel: Slab[] = clean([
      ...sheet("Placa", "c", face, 0, PLATE, { edge: 0 }),
      { part: "Filete da placa", color: "d", region: subtract(ringOf(offset(face, -0.7), 0, 0.7), offset(drawn, 0.5)), z0: PLATE, z1: PLATE + 0.6 },
      { part: "Estampa", color: "p", region: print, z0: PLATE, z1: PLATE + 0.4 },
      { part: "Naipes", color: "d", region: suits.filter(({ red }) => !red).flatMap(({ region }) => region), z0: PLATE, z1: PLATE + 0.8 },
      { part: "Naipes vermelhos", color: "e", region: suits.filter(({ red }) => red).flatMap(({ region }) => region), z0: PLATE, z1: PLATE + 0.8 },
      ...paint("Nome", drawn, PLATE, PLATE + 1, local),
    ] as Slab[]);
    // ---- Cartas ----
    const CH = 88;
    const cw = num(params, "cardW") || 63;
    const ghosts: Slab[] = [];
    if (on(params, "ghosts")) {
      const faces = ["A", "K", "Q", "J", "10", "9", "8", "7", "6", "5", "4", "3"];
      Array.from({ length: rows }, (_, r) => {
        const n = 6;
        const radius = R + r * PITCH + PITCH * 0.5 + slot * 0.5;
        for (let i = 0; i < n; i++) {
          const spread = half - (cw / 2 / R) / RAD - 1.5;
          const a = -spread + (i * 2 * spread) / (n - 1) + (r % 2 ? 0.8 : 0);
          const suit = (i + r) % 4;
          const tone: SlabColor = suit % 2 ? "#C8322F" : "#1C1C22";
          const base = low + r * rise - 13;
          const place = { distance: radius + (i - n / 2) * 0.16, turn: 180 - a };
          const card = rr(cw, CH, 3.4, 0, base + CH / 2);
          const index = [...fitted(objectOutline(textAt(ANTON, faces[(i + r * 6) % 12], 0, 0, 10)), 8, 9, -cw / 2 + 7, base + CH - 9), ...transform(SUITS[suit](), 6.4, 0, -cw / 2 + 7, base + CH - 19.5)];
          const pip = transform(SUITS[suit](), 24, 0, 2, base + CH * 0.6);
          ghosts.push(
            { part: `Carta ${r}-${i}`, color: "#FDFDFB", region: mirror(card), z0: -0.12, z1: 0.02, upright: place },
            { part: `Borda ${r}-${i}`, color: "#C9CBD1", region: mirror(ringOf(card, 0, 0.35)), z0: -0.14, z1: -0.1, upright: place },
            { part: `Naipe ${r}-${i}`, color: tone, region: mirror([...index, ...pip]), z0: -0.16, z1: -0.1, upright: place },
          );
        }
      });
    }
    const middle = (frontY + back) / 2;
    return {
      objects: [{ name: "Porta-cartas", slabs: clean(body.map((slab) => ({ ...slab, region: moved(slab.region, 0, -middle) }))), lay: { y: 0, z: 0 }, print: { layerHeight: 0.24 } }, { name: "Placa do nome", slabs: panel, shiftZ: middle - frontY - SINK }],
      ghosts: ghosts.length ? [{ name: "Cartas", slabs: ghosts, lay: { y: 0, z: middle } }] : [],
      warnings: area(all) - area(intersect(all, offset(face, -1.6))) > 1 ? [CUT] : [],
      ground: 0,
      size: { width: W, height: low + (rows - 1) * rise, depth: back - frontY },
      flat: panel.map((slab) => ({ ...slab, region: moved(slab.region, 0, -low / 2) })),
    };
  },
};

// ---- Labirinto ----

const MAZES = { heart: "Coração", circle: "Redondo", square: "Quadrado", star: "Estrela", cloud: "Nuvem", flower: "Flor" } as const;
const mazeShape = (kind: string, size: number): Poly[] => {
  const raw = kind === "circle" ? circle(size) : kind === "square" ? rr(size, size, size * 0.09) : kind === "heart" || kind === "star" ? fitted(shape(kind), size, size) : fitted(kind === "cloud" ? union([...circle(46, -30, -6), ...circle(56, -6, 12), ...circle(48, 28, 2), ...circle(34, 44, -12), rect(-34, -29, 46, 0)]) : union([...circle(60), ...Array.from({ length: 6 }, (_, i) => circle(42, Math.cos((i * 60 + 30) * RAD) * 32, Math.sin((i * 60 + 30) * RAD) * 32)[0])]), size, size);
  return offset(offset(raw, -2), 2);
};
/** Sorteio que repete: o mesmo número dá sempre o mesmo labirinto. */
const lottery = (seed: number) => { let state = seed * 2654435761 + 1013904223; return () => { state = (Math.imul(state ^ (state >>> 15), 2246822519) + 3266489917) | 0; return ((state ^ (state >>> 13)) >>> 0) / 4294967296; }; };
const maze0 = (label: string, line: string): DesignPreset => ({ key: label, label, objects: ({ text }) => mazeText(text, line) });
const mazeText = (text: string, line: string): DesignObject[] => [textAt(LOBSTER, text, 0, line ? 3 : 0, fitText(text, 96, line ? 17 : 20)), ...(line ? [textAt(ANTON, line, 0, -10, fitText(line, 90, 5.6))] : [])];

export const ballMaze: StudioModel = {
  label: "Labirinto de bolinha",
  summary: "Leve a bolinha até a chegada: cada número gera um labirinto diferente, com o nome embaixo.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.72,
  azimuth: -0.3,
  canvas: 130,
  presets: { size: 100, keep: () => false, own: [maze0("Desafio", "CONSEGUE CHEGAR?"), maze0("Só o nome", ""), maze0("Caminho do amor", "TODO CAMINHO LEVA A VOCÊ"), maze0("Paciência", "RESPIRA E TENTA DE NOVO"), maze0("Festa", "OBRIGADO PELA PRESENÇA")] },
  defaults: {
    shape: "heart", size: 112, cell: 11.5, ball: 6, number: 7, cover: true, goal: "star", ...PATTERN_DEFAULTS,
    colorA: "#6C3FD1", colorB: "#FFFFFF", colorC: "#F4EFFF", colorD: "#F2B632", colorE: "#2B1A5A",
  },
  groups: [
    {
      label: "Labirinto",
      open: true,
      fields: [
        choice("shape", "Formato", Object.fromEntries(Object.entries(MAZES).map(([kind, name]) => [kind, [name, () => mazeShape(kind, 60)]])) as Record<string, [string, () => Poly[]]>),
        field("number", "Número do labirinto", [1, 200, 1], "Mude para sortear outro caminho.", { unit: "" }),
        field("cell", "Largura do caminho", [9, 18, 0.5], "Mais estreito, mais difícil."),
        field("ball", "Diâmetro da bolinha", [4, 9, 0.5], "Esfera de aço de 6 mm é fácil de achar. Miçanga também serve."),
        choice("goal", "Chegada", { star: ["Estrela", () => iconOutline("star")], heart: ["Coração", () => iconOutline("heart")], house: ["Casa", () => iconOutline("house")], trophy: ["Troféu", () => iconOutline("trophy")], crown: ["Coroa", () => iconOutline("crown")] }),
        field("size", "Tamanho", [90, 170, 1]),
        { kind: "toggle", key: "cover", label: "Aro para tampa transparente", hint: "Segura uma folha de acetato cortada no mesmo formato: a bolinha não foge." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE"], {
          Roxo: ["#6C3FD1", "#FFFFFF", "#F4EFFF", "#F2B632", "#2B1A5A"], Rosa: ["#E8648C", "#FFFFFF", "#FFF0F4", "#F2B632", "#8E2447"], Mar: ["#2A84C6", "#FFFFFF", "#E8F6FF", "#FFB03A", "#12395C"], Selva: ["#3C8D5A", "#FFF6E0", "#F3F7E4", "#EE7F35", "#1D4A30"], Neon: ["#1A1B2A", "#3DF5D0", "#26283C", "#FF4FA3", "#3DF5D0"],
        }),
        { kind: "color", key: "colorA", label: "Corpo e aro", hint: "Por fora." },
        { kind: "color", key: "colorC", label: "Chão", hint: "Por onde a bolinha corre." },
        { kind: "color", key: "colorE", label: "Paredes", hint: "O desenho do labirinto." },
        { kind: "color", key: "colorB", label: "Nome", hint: "As letras de baixo." },
        { kind: "color", key: "colorD", label: "Chegada e filete", hint: "O destino da bolinha." },
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 100 }, objects: mazeText(text, "CONSEGUE CHEGAR?"), border: { enabled: false, width: 1.6 } }),
  printNotes: ["Corpo e aro imprimem deitados, sem suporte.", "Ponha a bolinha, corte o acetato pelo contorno do rebaixo e cole o aro por cima.", "Bolinha solta é perigosa para menores de 3 anos: com criança pequena, use sempre a tampa."],
  build(design, params): Built {
    const size = num(params, "size");
    const kind = String(params.shape);
    const field0 = mazeShape(kind, size - 12);
    const box = boundsOf(field0)!;
    const cell = num(params, "cell");
    const ball = num(params, "ball");
    const wall = 1.6;
    // Casas inteiras dentro do formato.
    const [cols, rows] = [Math.floor((box.maxX - box.minX) / cell), Math.floor((box.maxY - box.minY) / cell)];
    const [x0, y0] = [(box.minX + box.maxX) / 2 - (cols * cell) / 2, (box.minY + box.maxY) / 2 - (rows * cell) / 2];
    const inside = (x: number, y: number) => field0.some((poly) => insidePoly([x, y], poly));
    const open = Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => [0.04, 0.5, 0.96].every((u) => [0.04, 0.5, 0.96].every((v) => inside(x0 + (c + u) * cell, y0 + (r + v) * cell)))));
    const key = (r: number, c: number) => r * cols + c;
    const near = (r: number, c: number) => ([[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]] as Point[]).filter(([a, b]) => open[a]?.[b]);
    const random = lottery(num(params, "number") + kind.length * 1000 + cols * 7);
    const start = (() => { for (let r = rows - 1; r >= 0; r--) for (let c = 0; c < cols; c++) if (open[r][c] && near(r, c).length) return [r, c] as Point; return null; })();
    if (!start) return { objects: [], warnings: ["O caminho é largo demais para este tamanho. Diminua a largura do caminho."], ground: 0 };
    const passages = new Set<string>();
    const walk = (from: Point, links: (r: number, c: number) => Point[], visit?: (a: Point, b: Point) => void) => {
      const seen = new Map<number, number>([[key(...from), 0]]);
      const stack: Point[] = [from];
      while (stack.length) {
        const here = stack[stack.length - 1];
        const next = links(...here).filter(([a, b]) => !seen.has(key(a, b)));
        if (!next.length) { stack.pop(); continue; }
        const to = next[Math.floor(random() * next.length)];
        seen.set(key(...to), seen.get(key(...here))! + 1);
        visit?.(here, to);
        stack.push(to);
      }
      return seen;
    };
    const edge = (a: Point, b: Point) => [key(...a), key(...b)].sort((x, y) => x - y).join("-");
    walk(start, near, (a, b) => passages.add(edge(a, b)));
    const linked = (r: number, c: number) => near(r, c).filter((to) => passages.has(edge([r, c], to)));
    // Os dois pontos mais longe um do outro viram a saída e a chegada.
    const far = (from: Point): [Point, number] => { let [best, most]: [Point, number] = [from, 0]; walk(from, linked).forEach((steps, id) => { if (steps > most) [best, most] = [[Math.floor(id / cols), id % cols], steps]; }); return [best, most]; };
    const [first] = far(start);
    const [last, steps] = far(first);
    const reached = [...walk(start, linked).keys()];
    const at = ([r, c]: Point): Point => [x0 + (c + 0.5) * cell, y0 + (r + 0.5) * cell];
    const strokes: Point[][] = [];
    const floorCells: Poly[] = [];
    for (const id of reached) {
      const [r, c] = [Math.floor(id / cols), id % cols];
      const [x, y] = [x0 + c * cell, y0 + r * cell];
      floorCells.push(rect(x - 0.01, y - 0.01, x + cell + 0.01, y + cell + 0.01));
      const closed = (a: number, b: number) => !passages.has(edge([r, c], [a, b])) || !open[a]?.[b];
      if (closed(r - 1, c)) strokes.push([[x, y], [x + cell, y]]);
      if (closed(r + 1, c)) strokes.push([[x, y + cell], [x + cell, y + cell]]);
      if (closed(r, c - 1)) strokes.push([[x, y], [x, y + cell]]);
      if (closed(r, c + 1)) strokes.push([[x + cell, y], [x + cell, y + cell]]);
    }
    const runs = union(floorCells);
    const lines = strokeLines(strokes, wall);
    const paths = subtract(runs, lines);
    // ---- Corpo ----
    const frame = offset(field0, 6);
    const tagH = 30;
    const low = boundsOf(frame)!.minY;
    const all0 = designRegion(design);
    const letters = boundsOf(all0);
    const tagW = Math.max(60, Math.min(size, (letters ? Math.max(-letters.minX, letters.maxX) * 2 : 50) + 14));
    const drop = kind === "heart" ? low + 3.5 : kind === "star" || kind === "flower" ? low + 6 : low + 5;
    const tag = rr(tagW, tagH, 7, 0, drop - tagH / 2);
    const body = soft(unite(frame, tag), 1, 5);
    const local: Design = { ...design, objects: design.objects.map((object) => ({ ...object, y: object.y + drop - tagH / 2 - 0.6 })) };
    const all = designRegion(local);
    const seat = offset(field0, 2.2);
    const nameArea = subtract(offset(tag, -2), offset(seat, 3.4));
    const drawn = intersect(all, nameArea);
    const [F, H] = [2.4, ball + 1.4];
    const top = F + H;
    const [sx, sy] = at(first);
    const [gx, gy] = at(last);
    const goal = fitted(iconOutline(String(params.goal)), cell * 0.62, cell * 0.62, gx, gy);
    const mark = ringOf(circle(cell * 0.6, sx, sy), 0, 1);
    const trim = subtract(ringOf(offset(body, -1.8), 0, 0.9), unite(offset(seat, 0.8), offset(drawn, 0.8)));
    const print = patternRegion(subtract(offset(body, -3.4), offset(seat, 1)), params, drawn);
    const cover = on(params, "cover");
    const LIP = cover ? 0.8 : 0;
    const slabs: Slab[] = clean([
      ...sheet("Corpo", "a", body, 0, F - 0.6, { edge: 0 }),
      { part: "Corpo", color: "a", region: subtract(body, seat), z0: F - 0.6, z1: top + LIP },
      { part: "Chão", color: "c", region: subtract(seat, unite(goal, mark)), z0: F - 0.6, z1: F },
      { part: "Chegada", color: "d", region: unite(goal, mark), z0: F - 0.6, z1: F },
      { part: "Paredes", color: "e", region: subtract(seat, paths), z0: F, z1: top },
      { part: "Filete", color: "d", region: trim, z0: top + LIP, z1: top + LIP + 0.6 },
      { part: "Estampa", color: "p", region: print, z0: top + LIP, z1: top + LIP + 0.4 },
      ...paint("Nome", drawn, top + LIP, top + LIP + 1, local),
    ] as Slab[]);
    const hoop = subtract(offset(field0, 4.2), offset(field0, -0.6));
    const holdDown: BuiltObject[] = cover ? [{ name: "Aro da tampa", lay: { y: top + LIP + 0.05, z: 0 }, slabs: clean(sheet("Aro", "d", subtract(hoop, offset(drawn, 0.6)), 0, 1.8)) }] : [];
    const bead: Slab[] = Array.from({ length: 16 }, (_, i): Slab => { const [a, b] = [i, i + 1].map((k) => -Math.cos((k / 16) * Math.PI)); return { part: "Bolinha", color: "#C9CED8", region: circle(ball * Math.sqrt(Math.max(0.02, 1 - ((a + b) / 2) ** 2)), sx, sy), z0: F + (ball / 2) * (1 + a), z1: F + (ball / 2) * (1 + b) }; });
    const bounds = boundsOf(body)!;
    return {
      objects: [{ name: "Labirinto", slabs, lay: { y: 0, z: 0 } }, ...holdDown],
      ghosts: [{ name: "Bolinha", slabs: bead, lay: { y: 0, z: 0 } }],
      warnings: [...(area(all) - area(drawn) > 1 ? [CUT] : []), ...(ball > cell - wall - 1.4 ? ["A bolinha não passa no caminho. Aumente a largura do caminho ou use uma menor."] : [])],
      ground: 0,
      size: { width: bounds.maxX - bounds.minX, height: top + LIP + 1.8, depth: bounds.maxY - bounds.minY },
      thumb: slabs,
      flat: slabs.map((slab) => ({ ...slab, region: moved(slab.region, 0, -(drop - tagH / 2 - 0.6)) })),
      notes: [`O caminho certo tem ${steps} casas.`],
    };
  },
};
