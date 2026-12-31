/** Para apertar e girar: chaveiro clicker com uma tecla por letra e giro de anéis que já sai montado. */
import { fitted, moved, rr, soft } from "./bits";
import { designRegion, type DesignPreset } from "./design";
import { area, boundsOf, intersect, lighten, mapPoints, normalize, offset, rect, shape, strokeLines, subtract, transform, union, unite, type Point, type Poly, type ShapeKind } from "./geometry";
import { choice, circle, clean, field, fitText, iconAt, INLAY, mirror, moods, num, NUMBER_FONT, on, paint, textAt, type Built, type BuiltObject, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { tokens } from "./models-flexi";

const RING_NOTE = "A argola não vem no arquivo: é de metal, comprada à parte.";
const SMALL_NOTE = "Tem peças pequenas. Não é indicado para menores de 3 anos.";

// ---- Chaveiro clicker ----

/** Medidas do switch mecânico comum (padrão MX), em mm. */
const SWITCH = {
  /** De uma tecla à outra. */
  pitch: 19.05,
  /** Espessura da chapa em que a trava do switch prende. */
  plate: 1.5,
  /** Vão embaixo da chapa, com os pinos inteiros. */
  room: 9,
  /** Do topo da chapa ao topo da haste, solta. */
  stem: 10.2,
} as const;
const CAP = { face: 14.6, skirt: 18.2, wall: 1, top: 1.6, height: 7.4 } as const;
const TONES: SlabColor[] = ["c", "d", "e"];
const CASES = { straight: "Reta", wavy: "Ondulada", pill: "Pílula" } as const;
const KEYS = { square: "Quadrada", soft: "Arredondada", bubble: "Fofinha" } as const;
const RADII: Record<string, number> = { square: 1.6, soft: 3.4, bubble: 6 };

/** O furo em cruz em que a haste do switch entra. */
const cross = (slack: number): Poly[] => union([rect(-2 - slack, -0.6 - slack, 2 + slack, 0.6 + slack), rect(-0.6 - slack, -2 - slack, 0.6 + slack, 2 + slack)]);

function caseOutline(kind: string, spots: Point[][]): Poly[] {
  const all = spots.flat();
  if (kind === "wavy") return soft(union([...all.flatMap(([x, y]) => circle(28.4, x, y)), ...spots.map((row) => rect(row[0][0], row[0][1] - 10.6, row[row.length - 1][0], row[0][1] + 10.6)), ...(spots.length > 1 ? [rect(Math.min(...all.map(([x]) => x)), all[all.length - 1][1], Math.max(...spots[spots.length - 1].map(([x]) => x)), all[0][1])] : [])]), 1.4, 3);
  const radius = kind === "pill" ? 10.8 : 4;
  return soft(union(spots.flatMap((row) => rr(row[row.length - 1][0] - row[0][0] + 21.8, 21.8, Math.min(radius, 10.8), (row[0][0] + row[row.length - 1][0]) / 2, row[0][1]))), 1.5, 2);
}

const keys = (label: string, icon?: string): DesignPreset => ({ key: label, label, objects: ({ text }) => [textAt(NUMBER_FONT, text.toUpperCase(), 0, 0, fitText(text, 110, 22)), ...(icon ? [iconAt(icon, 70, 0, 18)] : [])] });

export const clickerKeychain: StudioModel = {
  label: "Chaveiro clicker com nome",
  summary: "Uma tecla de verdade por letra: aperta e faz clique. Leva switch de teclado mecânico comum, comprado à parte.",
  formats: null,
  usesBorder: false,
  elevation: 0.72,
  azimuth: -0.35,
  canvas: 180,
  maxNames: 4,
  presets: { size: 120, keep: () => false, own: [keys("Só o nome"), keys("Com coração", "heart"), keys("Com estrela", "star"), keys("Com coroa", "crown"), keys("Com raio", "bolt"), keys("Com patinha", "paw"), keys("Com controle", "gamepad"), keys("Com bola", "ball")] },
  defaults: {
    outline: "straight", caps: "soft", perRow: 6, hole: 4.5, fit: 0.05, stemFit: 0.08, switches: true,
    colorA: "#221C3D", colorB: "#FFFFFF", colorC: "#7B3FE4", colorD: "#FF5C8A", colorE: "#27B7C4",
  },
  groups: [
    {
      label: "Clicker",
      open: true,
      fields: [
        choice("caps", "Teclas", Object.fromEntries(Object.entries(KEYS).map(([kind, name]) => [kind, [name, () => rr(18, 18, RADII[kind])]])) as Record<string, [string, () => Poly[]]>),
        choice("outline", "Base", Object.fromEntries(Object.entries(CASES).map(([kind, name]) => [kind, [name, () => caseOutline(kind, [[[-SWITCH.pitch, 0], [0, 0], [SWITCH.pitch, 0]]])]])) as Record<string, [string, () => Poly[]]>),
        field("perRow", "Teclas por linha", [1, 8, 1], "Nome comprido quebra em mais linhas.", { unit: "" }),
        { kind: "toggle", key: "switches", label: "Mostrar os switches", hint: "Só na tela: eles não são impressos." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE"], {
          Neon: ["#221C3D", "#FFFFFF", "#7B3FE4", "#FF5C8A", "#27B7C4"], Doce: ["#FFFFFF", "#7A3E5D", "#FFC2D9", "#FFE3A8", "#BDE6DF"], Retrô: ["#4A4C52", "#2B2C30", "#EDE6D6", "#C9C2B2", "#D9643A"], Mar: ["#0F2D44", "#FFFFFF", "#1E7FB8", "#3FC1C9", "#F5A65B"], "Preto e branco": ["#17171A", "#17171A", "#F4F4F2", "#F4F4F2", "#F4F4F2"],
        }),
        { kind: "color", key: "colorA", label: "Base", hint: "A caixinha dos switches." },
        { kind: "color", key: "colorB", label: "Letras", hint: "Embutidas na tecla, lisas ao toque." },
        { kind: "color", key: "colorC", label: "Tecla 1", hint: "A 1ª, a 4ª, a 7ª…" },
        { kind: "color", key: "colorD", label: "Tecla 2", hint: "A 2ª, a 5ª, a 8ª…" },
        { kind: "color", key: "colorE", label: "Tecla 3", hint: "A 3ª, a 6ª, a 9ª…" },
      ],
    },
    {
      label: "Encaixes",
      open: true,
      fields: [
        field("fit", "Folga do switch na base", [-0.05, 0.3, 0.05], "O switch entra apertado e trava. Se não entrar, aumente."),
        field("stemFit", "Folga da tecla na haste", [0, 0.25, 0.01], "Se a tecla cair, diminua; se não entrar, aumente."),
        field("hole", "Furo da argola", [3, 8, 0.5]),
      ],
    },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "square", size: 120 }, objects: [textAt(NUMBER_FONT, text.toUpperCase(), 0, 0, fitText(text, 120, 24))], border: { enabled: false, width: 1.6 } }),
  printNotes: [
    "Compre um switch mecânico padrão MX por tecla. O azul faz clique alto; o marrom é mais discreto; o vermelho não faz clique.",
    "Imprima uma tecla e uma base de uma letra antes do nome inteiro: é o jeito barato de acertar as duas folgas.",
    "As teclas imprimem com a letra na mesa e saem lisas. Não precisa de suporte.",
    "Aperte o switch na base até ouvir a trava, depois encaixe a tecla na haste.",
    RING_NOTE,
    SMALL_NOTE,
  ],
  build(design, params): Built {
    const all = tokens(design);
    const letters = all.slice(0, 16);
    if (!letters.length) return { objects: [], warnings: ["Escreva um nome no editor: cada letra vira uma tecla."], ground: 0 };
    const per = Math.ceil(letters.length / Math.ceil(letters.length / num(params, "perRow")));
    const lines = Math.ceil(letters.length / per);
    const P = SWITCH.pitch;
    const spots = Array.from({ length: lines }, (_, r) => Array.from({ length: Math.min(per, letters.length - r * per) }, (_, i): Point => [(i - (per - 1) / 2) * P, ((lines - 1) / 2 - r) * P]));
    const seats = spots.flat();
    const shell = caseOutline(String(params.outline), spots);
    const box = boundsOf(shell)!;
    const D = num(params, "hole");
    const eye: Point = [box.minX - D / 2 - 0.4, spots[0][0][1]];
    const outline = subtract(unite(shell, unite(circle(D + 6, ...eye), [rect(eye[0], eye[1] - D / 2 - 1.6, eye[0] + D, eye[1] + D / 2 + 1.6)])), circle(D, ...eye));
    const floor = 1.4;
    const H = floor + SWITCH.room;
    const at = (region: Poly[]) => seats.flatMap(([x, y]) => moved(region, x, y));
    const mouth = at(rr(14 + num(params, "fit") * 2, 14 + num(params, "fit") * 2, 0.4));
    const base: Slab[] = clean([
      { part: "Base", color: "a", region: offset(outline, -0.3), z0: 0, z1: 0.4 },
      { part: "Base", color: "a", region: outline, z0: 0.4, z1: floor },
      { part: "Base", color: "a", region: subtract(outline, at(rr(15.2, 15.2, 0.8))), z0: floor, z1: H - SWITCH.plate },
      { part: "Base", color: "a", region: subtract(outline, mouth), z0: H - SWITCH.plate, z1: H - 0.4 },
      { part: "Base", color: "a", region: subtract(offset(outline, -0.4), mouth), z0: H - 0.4, z1: H },
    ]);
    const radius = RADII[String(params.caps)] ?? 3.4;
    const grow = CAP.skirt / CAP.face;
    const face = rr(CAP.face, CAP.face, radius);
    const mid = 1 + (grow - 1) * (CAP.top / CAP.height);
    const inner = rr((CAP.skirt - CAP.wall * 2) / grow * mid, (CAP.skirt - CAP.wall * 2) / grow * mid, Math.max(0.6, radius - 0.8));
    const post = subtract(circle(5.6), cross(num(params, "stemFit")));
    const seatY = H + SWITCH.stem + CAP.top;
    const caps = letters.map(({ polys }, i): BuiltObject => {
      const glyph = intersect(mirror(fitted(polys, 9.6, 9.6)), offset(face, -1));
      const color = TONES[i % 3];
      const part = `Tecla ${i + 1}`;
      return {
        name: part,
        lid: { y: seatY },
        shiftX: seats[i][0],
        shiftZ: -seats[i][1],
        slabs: clean([
          { part, color, region: subtract(offset(face, -0.35), glyph), z0: 0, z1: 0.3 },
          { part, color, region: subtract(face, glyph), z0: 0.3, z1: INLAY },
          { part: "Letra", color: "b", region: glyph, z0: 0, z1: INLAY },
          { part, color, region: transform(face, 1 + (grow - 1) * (INLAY / CAP.height), 0, 0, 0), z0: INLAY, z1: CAP.top, taper: mid / (1 + (grow - 1) * (INLAY / CAP.height)) },
          { part, color, region: subtract(transform(face, mid, 0, 0, 0), inner), z0: CAP.top, z1: CAP.height, taper: grow / mid },
          { part, color, region: post, z0: CAP.top, z1: CAP.height - 0.6 },
        ] as Slab[]),
      };
    });
    const whole = boundsOf(outline)!;
    const flat: Slab[] = [
      { part: "Base", color: "a", region: outline, z0: 0, z1: 1 },
      ...seats.map(([x, y], i): Slab => ({ part: `Tecla ${i + 1}`, color: TONES[i % 3], region: rr(18, 18, radius, x, y), z0: 1, z1: 1.5 })),
      { part: "Letras", color: "b", region: letters.flatMap(({ polys }, i) => moved(fitted(polys, 11, 11), ...seats[i])), z0: 1.5, z1: 2 },
    ];
    const count = letters.length;
    return {
      objects: [{ name: "Base", lay: { y: 0, z: 0 }, slabs: base }, ...caps],
      warnings: [...(all.length > 16 ? ["Só as 16 primeiras letras entram."] : [])],
      ground: 0,
      size: { width: whole.maxX - whole.minX, height: seatY, depth: whole.maxY - whole.minY },
      largest: { width: whole.maxX - whole.minX, height: whole.maxY - whole.minY },
      thumb: flat,
      notes: [count === 1 ? "Leva 1 switch." : `Leva ${count} switches.`],
      ghosts: on(params, "switches")
        ? [
            {
              name: "Switches",
              lay: { y: 0, z: 0 },
              slabs: [
                { part: "Switch", color: "#2C2D33", region: at(rr(15.4, 15.4, 1)), z0: H, z1: H + 1 },
                { part: "Switch", color: "#3A3B43", region: at(rr(13.6, 13.6, 1.4)), z0: H + 1, z1: H + 6.4 },
                { part: "Haste", color: "#3F86E0", region: at(circle(5)), z0: H + 6.4, z1: H + 6.8 },
              ],
            },
          ]
        : [],
    };
  },
};

// ---- Giro ----

const GYROS: ShapeKind[] = ["circle", "heart", "hexagon", "scallop", "bear", "cat", "square"];
const GYRO_LABELS: Partial<Record<ShapeKind, string>> = { circle: "Redondo", heart: "Coração", hexagon: "Hexágono", scallop: "Ondulado", bear: "Urso", cat: "Gato", square: "Quadrado" };
/** Raio do cone do pino na raiz. */
const CONE = 3;
/** O contorno arredondado o bastante para os anéis de dentro não virarem bico. */
const gyroShape = (kind: string, size: number): Poly[] => {
  const drawn = transform(shape(kind as ShapeKind), size, 0, 0, 0);
  return soft(drawn, size * 0.03);
};

/** Topo e fundo de uma região na linha do eixo. */
function axisEnds(region: Poly[]): [number, number] | null {
  const box = boundsOf(intersect(region, [rect(-0.2, -400, 0.2, 400)]));
  return box ? [box.minY, box.maxY] : null;
}
/** Lados retos em trechos curtos: na altura do corte eles viram curva, e só as pontas não a desenham. */
const dense = (region: Poly[]): Poly[] => {
  const split = (ring: Point[]) => ring.flatMap(([x, y], i): Point[] => {
    const [a, b] = ring[(i + 1) % ring.length];
    const parts = Math.max(1, Math.ceil(Math.hypot(a - x, b - y) / 0.8));
    return Array.from({ length: parts }, (_, k): Point => [x + ((a - x) * k) / parts, y + ((b - y) * k) / parts]);
  });
  return region.map((poly) => ({ ...poly, outer: split(poly.outer), holes: poly.holes.map(split) }));
};
/**
 * O corte de um corpo de revolução na altura `off` acima do eixo vertical do desenho: o que chega a
 * x no plano do eixo chega a √(x² − off²) ali. É o que deixa um anel girar dentro do outro sem raspar.
 */
const sliceAt = (region: Poly[], off: number): Poly[] =>
  Math.abs(off) < 0.05 ? region : offset(offset(mapPoints(dense(region), ([x, y]) => [Math.sign(x) * Math.sqrt(Math.max(0, x * x - off * off)), y]).map((poly) => normalize(poly.outer, poly.holes)), -0.02), 0.02);
/** Cone de 45 graus apontado para `way`, com a raiz em `y`, cortado na altura `off`. `more` engorda por igual. */
function coneAt(y: number, way: 1 | -1, off: number, more: number): Poly[] {
  const R = CONE + more * Math.SQRT2;
  if (Math.abs(off) >= R) return [];
  const steps = Array.from({ length: 25 }, (_, i) => -3.4 + ((3.4 + R) * i) / 24);
  const right = steps.map((t): Point => { const r = Math.min(R, R - t); return [Math.sqrt(Math.max(0, r * r - off * off)), y + way * t]; }).filter(([x]) => x > 0.02);
  return right.length > 1 ? [normalize([...right, ...[...right].reverse().map(([x, v]): Point => [-x, v])])] : [];
}

const gyroText = (label: string, icon?: string): DesignPreset => ({ key: label, label, objects: ({ text }) => (icon ? [iconAt(icon, 0, 7.5, 9), textAt(NUMBER_FONT, text.toUpperCase(), 0, -4.5, fitText(text, 25, 8))] : [textAt(NUMBER_FONT, text.toUpperCase(), 0, 0, fitText(text, 27, 10))]) });

export const nameGyro: StudioModel = {
  label: "Giro antiestresse com nome",
  summary: "Anéis um dentro do outro que giram soltos, com o nome no meio dos dois lados. Sai da mesa já montado.",
  formats: null,
  usesBorder: false,
  elevation: 0.12,
  azimuth: -0.42,
  canvas: 110,
  place: { key: "outline", at: { heart: [0.8, 0, 6] } },
  presets: { size: 40, keep: () => false, own: [gyroText("Só o nome"), gyroText("Coração em cima", "heart"), gyroText("Estrela em cima", "star"), gyroText("Coroa em cima", "crown"), gyroText("Raio em cima", "bolt"), gyroText("Patinha em cima", "paw"), gyroText("Foguete em cima", "rocket"), gyroText("Controle em cima", "gamepad")] },
  defaults: {
    outline: "circle", size: 66, rings: 2, band: 5, thick: 8, gap: 0.4, relief: 0.8, both: true, hole: 4.5, spin: 34,
    colorA: "#FFFFFF", colorB: "#2A1F5C", colorC: "#7B3FE4", colorD: "#27C2C9", colorE: "#FF6FA3",
  },
  groups: [
    {
      label: "Giro",
      open: true,
      fields: [
        choice("outline", "Contorno", Object.fromEntries(GYROS.map((kind) => [kind, [GYRO_LABELS[kind]!, () => shape(kind)]])) as Record<string, [string, () => Poly[]]>),
        field("rings", "Anéis em volta", [1, 3, 1], undefined, { unit: "" }),
        field("size", "Tamanho", [48, 110, 1]),
        field("band", "Largura de cada anel", [4.8, 9, 0.2]),
        { kind: "toggle", key: "both", label: "Nome dos dois lados", hint: "Atrás sai embutido e liso." },
        field("spin", "Mostrar girado", [0, 80, 1], "Só na tela, para ver como abre.", { unit: "°" }),
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE"], {
          Vórtex: ["#FFFFFF", "#2A1F5C", "#7B3FE4", "#27C2C9", "#FF6FA3"], Doce: ["#FFF6F0", "#C2527D", "#F7A8C4", "#FFD9A0", "#B9E0D5"], Noite: ["#15161C", "#F2C14E", "#2C2E38", "#F2C14E", "#2C2E38"], Mar: ["#F4FBFF", "#0E3B5C", "#1E7FB8", "#5CC8D7", "#F5A65B"], Fogo: ["#FFE9C7", "#8A1F1F", "#D7263D", "#F46036", "#FFB400"],
        }),
        { kind: "color", key: "colorA", label: "Miolo", hint: "Atrás do nome." },
        { kind: "color", key: "colorB", label: "Nome", hint: "Nos dois lados." },
        { kind: "color", key: "colorC", label: "Anel de fora", hint: "O da argola." },
        { kind: "color", key: "colorD", label: "2º anel", hint: "O próximo para dentro.", when: (params) => num(params, "rings") > 1 },
        { kind: "color", key: "colorE", label: "3º anel", hint: "O mais perto do nome.", when: (params) => num(params, "rings") > 2 },
      ],
    },
    {
      label: "Medidas",
      open: true,
      fields: [
        field("thick", "Espessura", [7.6, 12, 0.2]),
        field("gap", "Folga entre os anéis", [0.3, 0.6, 0.05], "Se saírem grudados, aumente."),
        field("relief", "Altura do nome", [0.4, 1.4, 0.2]),
        field("hole", "Furo da argola", [3, 8, 0.5]),
      ],
    },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 40 }, objects: [textAt(NUMBER_FONT, text.toUpperCase(), 0, 0, fitText(text, 27, 10))], border: { enabled: false, width: 1.6 } }),
  printNotes: [
    "Imprime montado e deitado, sem suporte. Suporte ligado gruda os anéis: deixe desligado.",
    "Primeira camada certinha: se ela espalhar demais, um anel cola no outro. Ligue a compensação de pé de elefante.",
    "Depois de frio, gire cada anel com cuidado para os dois lados até soltar.",
    RING_NOTE,
    "Não é indicado para menores de 3 anos.",
  ],
  build(design, params): Built {
    const [size, band, T, gap] = [num(params, "size"), num(params, "band"), num(params, "thick"), num(params, "gap")];
    const count = num(params, "rings");
    const outer = gyroShape(String(params.outline), size);
    const step = band + gap;
    // Contorno leve: ele é cortado de novo a cada camada.
    const levels = Array.from({ length: count + 1 }, (_, k) => lighten(offset(outer, -k * step), 0.015));
    const level = (k: number) => levels[k];
    const nests = levels.map((region) => lighten(offset(region, gap), 0.015));
    const ends = levels.map((region) => axisEnds(region)!);
    const core = level(count);
    if (!core.length || core.length > 1) return { objects: [], warnings: ["Não sobrou miolo para o nome. Aumente o tamanho ou tire um anel."], ground: 0 };
    const D = num(params, "hole");
    const top = axisEnds(outer)![1];
    const eye: Point = [0, top + D / 2 + 0.6];
    const box = boundsOf(outer)!;
    // No coração, a argola nasce da reentrância e precisa subir até ficar livre.
    if (box.maxY - top > 3) eye[1] = Math.max(eye[1], box.maxY - D * 0.2);
    const loop = unite(circle(D + 5.6, ...eye), strokeLines([[eye, [0, top - 1]]], D + 2));

    const N = Math.round(T / 0.2);
    const dz = T / N;
    /** O que há em cada camada de cada anel, do mais de fora ao miolo. */
    const layer = (k: number, off: number, edge: number): Poly[] => {
      let own = k === 0 ? offset(outer, -edge) : sliceAt(level(k), off);
      if (k === 0) own = subtract(unite(own, offset(loop, -edge)), circle(D + edge * 2, ...eye));
      if (k < count) own = subtract(own, sliceAt(nests[k + 1], off));
      if (k > 0) {
        const [low, high] = ends[k];
        own = unite(own, [...coneAt(high, 1, off, 0), ...coneAt(low, -1, off, 0)]);
      }
      if (k < count) {
        const [low, high] = ends[k + 1];
        own = subtract(own, [...coneAt(high, 1, off, gap), ...coneAt(low, -1, off, gap)]);
      }
      // Tira as pontas que só se tocam num vértice: elas abririam a malha.
      return lighten(offset(offset(own, -0.02), 0.02), 0.01);
    };
    const rise = num(params, "relief");
    // O relevo também gira: tem de caber na bola do anel vizinho.
    const room = offset(sliceAt(core, T / 2 + rise), -0.8);
    const drawn = designRegion(design);
    const name = intersect(drawn, room);
    const print = on(params, "both") ? mirror(intersect(drawn, offset(sliceAt(core, T / 2), -0.8))) : [];
    const colorOf = (k: number): SlabColor => (k === count ? "a" : (["c", "d", "e"] as const)[k]);
    const nameOf = (k: number) => (k === count ? "Miolo" : `Anel ${k + 1}`);
    const piece = (k: number): Slab[] => {
      // Acima e abaixo do eixo o corte é o mesmo.
      const half = Array.from({ length: Math.ceil(N / 2) }, (_, i) => layer(k, (i + 0.5) * dz - T / 2, Math.max(0, 0.6 - i * dz)));
      return Array.from({ length: N }, (_, i): Slab => {
        const [z0, z1] = [i * dz, (i + 1) * dz];
        const region = half[Math.min(i, N - 1 - i)];
        return { part: nameOf(k), color: colorOf(k), region: k === count && z1 <= INLAY + 0.01 && print.length ? subtract(region, print) : region, z0, z1 };
      });
    };
    const rings = Array.from({ length: count + 1 }, (_, k) => piece(k));
    const lettering: Slab[] = [
      ...paint("Nome", name, T, T + rise, design),
      { part: "Nome", color: "b", region: print, z0: 0, z1: Math.round(INLAY / dz) * dz },
    ];
    const slabs = clean([...rings.flat(), ...lettering]);
    // Na tela os anéis aparecem abertos; no arquivo vão todos deitados, um dentro do outro.
    const turn = num(params, "spin");
    const shown = rings.map((own, k): BuiltObject => ({ name: nameOf(k), shiftZ: 0, turn: (k - count) * turn, slabs: clean([...own, ...(k === count ? lettering : [])]).map((slab) => ({ ...slab, z0: slab.z0 - T / 2, z1: slab.z1 - T / 2 })) }));
    const whole = boundsOf(unite(outer, loop))!;
    return {
      objects: [{ name: "Giro", slabs, hidden: true }],
      ghosts: shown,
      warnings: area(subtract(drawn, name)) > 0.5 ? ["Parte do desenho passa do miolo e foi cortada. Diminua o texto no editor."] : [],
      ground: whole.minY,
      size: { width: whole.maxX - whole.minX, height: whole.maxY - whole.minY, depth: T + rise },
      flat: [
        ...rings.map((own, k): Slab => ({ part: nameOf(k), color: colorOf(k), region: own[Math.floor(N / 2)].region, z0: 0, z1: 1 })),
        ...paint("Nome", name, 1, 2, design),
      ],
    };
  },
};
