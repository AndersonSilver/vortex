/**
 * Robô articulado: peças chatas que imprimem deitadas e se prendem por bola e garra. A garra abre no plano
 * da camada, que é onde o plástico aguenta dobrar, e a bola tem o fundo cortado para nascer na mesa.
 */
import { moved, rr, soft, turned } from "./bits";
import { designRegion, type Design, type DesignObject, type DesignPreset } from "./design";
import { area, boundsOf, intersect, mapPoints, normalize, offset, rect, shape, strokeLines, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, field, fitText, iconAt, moods, num, NUMBER_FONT, on, paint, textAt, type Built, type BuiltObject, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { LOBSTER } from "./models-mug";
import { nameBase } from "./plaque";

/** Raio da bola, altura do centro dela a partir da mesa, espessura da garra e largura da haste. */
const BALL = 3.6;
const AXIS = 3;
const JAW = 2.2;
const STEM = 3.2;
const LAYER = 0.2;

interface Joint { at: Point; /** Para onde a haste sai ou a garra abre, em graus: 0 é a direita, 90 é para cima. */ way: number }
interface Part {
  key: string;
  name: string;
  body: Poly[];
  thick: number;
  color: SlabColor;
  /** Altura do eixo das bolas nesta peça. */
  axis?: number;
  studs?: (Joint & { long: number })[];
  claws?: Joint[];
  /** Relevo da frente, de baixo para cima. */
  face?: { part: string; color: SlabColor; region: Poly[]; from: number; to: number }[];
  round?: number;
}

/** A peça em fatias. Só o trecho das juntas precisa de camada fina. */
function build(part: Part, slack: number, bite: number): Slab[] {
  const axis = part.axis ?? AXIS;
  const cavity = BALL + slack;
  const claws = part.claws ?? [];
  const studs = part.studs ?? [];
  const turnTo = (region: Poly[], { at, way }: Joint) => turned(region, way, ...at);
  const grip = claws.flatMap(({ at }) => circle((cavity + JAW) * 2, ...at));
  // A garra termina um pouco depois do meio da bola, e um rasgo deixa as duas pontas abrirem.
  const mouth = claws.flatMap((claw) => turnTo([rect(bite, -cavity - JAW - 0.2, 30, cavity + JAW + 0.2)], claw));
  // O rasgo passa um pouco do meio: é o que deixa a haste dobrar para a frente.
  const slot = claws.flatMap((claw) => turnTo(unite([rect(-STEM / 2 - 0.3, -(STEM + 0.6) / 2, 12, (STEM + 0.6) / 2)], []), claw).concat(turnTo([rect(-cavity - 1.2, -0.7, 1, 0.7)], claw)));
  const cuts = [...mouth, ...slot];
  const outline = subtract(unite(part.body, grip), cuts);
  // Acima da bola a garra não faz falta, e sem ela a junta dobra mais.
  const plain = subtract(part.body, cuts);
  const crest = axis + cavity + 1.2;
  const round = part.round ?? 1.6;
  const T = part.thick;
  const fine = [...claws.map(() => [axis - cavity, axis + cavity]), ...studs.map(() => [0, axis + BALL])];
  const levels = new Set<number>([0, 0.4, T]);
  for (const [low, high] of fine) for (let i = Math.max(0, Math.floor(low / LAYER)); i <= Math.ceil(high / LAYER); i++) if (i * LAYER < T) levels.add(Math.round(i * LAYER * 100) / 100);
  if (claws.length && crest < T) levels.add(Math.round(crest / LAYER) * LAYER);
  const bevel = 6;
  for (let i = 0; i <= bevel; i++) levels.add(Math.round((T - round + (round * i) / bevel) * 100) / 100);
  const steps = [...levels].filter((z) => z >= 0 && z <= T).sort((a, b) => a - b).filter((z, i, all) => i === 0 || z - all[i - 1] > 0.05);
  steps[steps.length - 1] = T;
  const face = part.face ?? [];
  const slabs = steps.slice(1).map((z1, i): Slab => {
    const z0 = steps[i];
    const middle = (z0 + z1) / 2;
    const up = Math.max(0, middle - (T - round));
    const inset = middle < 0.4 ? 0.3 : up > 0 ? round - Math.sqrt(Math.max(0, round * round - up * up)) : 0;
    const whole = middle > crest ? plain : outline;
    let region = inset ? offset(whole, -inset) : whole;
    const off = middle - axis;
    const hollow = cavity * cavity - off * off;
    if (claws.length && hollow > 0.01) region = subtract(region, claws.flatMap(({ at }) => circle(Math.sqrt(hollow) * 2, ...at)));
    if (studs.length && middle < axis + BALL) {
      const solid = BALL * BALL - off * off;
      const stem = middle < axis + STEM / 2 ? studs.flatMap((stud) => turnTo([rect(-stud.long, -STEM / 2, 0, STEM / 2)], stud)) : [];
      region = unite(region, [...stem, ...(solid > 0.01 ? studs.flatMap(({ at }) => circle(Math.sqrt(solid) * 2, ...at)) : [])]);
    }
    const inlaid = face.filter(({ from, to }) => from < 0 && middle > T + from && middle < T + Math.min(0, to)).flatMap((item) => item.region);
    return { part: part.name, color: part.color, region: inlaid.length ? subtract(region, inlaid) : region, z0, z1 };
  });
  return clean([...slabs, ...face.map((item): Slab => ({ part: item.part, color: item.color, region: subtract(intersect(item.region, offset(plain, -0.5)), slot), z0: T + Math.min(0, item.from), z1: T + item.to }))]);
}

// ---- O corpo: uma figura de frente, com os pés em y = 0 ----

const HEADS = { round: "Arredondada", box: "Quadrada", dome: "Cúpula", hex: "Facetada" } as const;
const TOPS = { antenna: "Antena", twin: "Duas antenas", phones: "Fones", fin: "Crista", ears: "Orelhas", none: "Nada" } as const;
const EYES = { round: "Redondos", bar: "Visor", happy: "Felizes", square: "Quadrados", heart: "Corações", star: "Estrelas" } as const;
const HANDS = { claw: "Garra", mitt: "Luva" } as const;
const POSES = { stand: "Em pé", wave: "Acenando", cheer: "Comemorando", walk: "Andando", dance: "Dançando" } as const;

const S: Point = [27, 100];
const E: Point = [32, 79.4];
const W: Point = [32, 57.6];
const H: Point = [10.5, 55.4];
const K: Point = [10.5, 31.4];
const A: Point = [10.5, 8];
const WAIST: Point = [0, 75.6];
const NECK: Point = [0, 111.4];
const CHEST_Y = 94;

const sym = (right: Point[]): Poly => normalize([...right, ...[...right].reverse().map(([x, y]): Point => [-x, y])]);
const flip = (region: Poly[]): Poly[] => mapPoints(region, ([x, y]) => [-x, y]).map((poly) => normalize(poly.outer, poly.holes));

function headOf(kind: string): Poly[] {
  if (kind === "box") return rr(32, 25, 4, 0, 127.6);
  if (kind === "dome") return soft(unite(intersect(circle(33, 0, 126), [rect(-40, 120, 40, 160)]), rr(33, 11, 3, 0, 120.6)), 1.5);
  if (kind === "hex") return soft([sym([[0, 141], [10, 141], [16.6, 133], [16.6, 124], [11, 115], [0, 115]])], 1.4);
  return rr(33, 26, 10.5, 0, 128);
}
function topOf(kind: string, head: Poly[]): { solid: Poly[]; glow: Poly[]; dark: Poly[] } {
  const top = boundsOf(head)!.maxY;
  const none = { solid: [], glow: [], dark: [] };
  if (kind === "antenna") return { solid: [rect(-1.5, top - 2, 1.5, top + 7), ...circle(8, 0, top + 9.6)], glow: circle(5.4, 0, top + 9.6), dark: [] };
  if (kind === "twin") return { solid: [-1, 1].flatMap((x) => [...strokeLines([[[x * 7, top - 4], [x * 10.4, top + 7]]], 2.8), ...circle(6.4, x * 11, top + 8.6)]), glow: [-1, 1].flatMap((x) => circle(4, x * 11, top + 8.6)), dark: [] };
  if (kind === "phones") {
    const cups = [-1, 1].flatMap((x) => rr(7, 15, 3, x * 18, 126.6));
    const band = subtract(offset(head, 3.4), [...offset(head, 0.4), rect(-60, 60, 60, 127)]);
    return { solid: unite(union(band), cups), glow: [], dark: cups.flatMap((poly) => offset([poly], -1.4)) };
  }
  if (kind === "fin") return { solid: soft([normalize([[-3, top - 3], [3, top - 3], [3, top + 3], [0, top + 9], [-3, top + 3]])], 0.8, 0.1), glow: [], dark: [normalize([[-1.4, top - 7], [1.4, top - 7], [1.4, top + 2.4], [0, top + 6], [-1.4, top + 2.4]])] };
  if (kind === "ears") return { solid: [-1, 1].flatMap((x) => soft([normalize([[x * 5, top - 4], [x * 15, top - 6], [x * 14, top + 7]])], 1.2, 0.1)), glow: [], dark: [-1, 1].flatMap((x) => offset(soft([normalize([[x * 5, top - 4], [x * 15, top - 6], [x * 14, top + 7]])], 1.2, 0.1), -2)) };
  return none;
}
function eyesOf(kind: string): Poly[] {
  const y = 128;
  if (kind === "bar") return rr(17, 4.2, 2, 0, y);
  if (kind === "happy") return [-6, 6].flatMap((x) => strokeLines([Array.from({ length: 13 }, (_, i): Point => { const a = ((20 + i * (140 / 12)) * Math.PI) / 180; return [x + Math.cos(a) * 3, y - 1.6 + Math.sin(a) * 3.2]; })], 1.8));
  if (kind === "square") return [-6, 6].flatMap((x) => rr(4.8, 5.6, 1, x, y));
  if (kind === "heart" || kind === "star") return [-6, 6].flatMap((x) => transform(shape(kind), 7, 0, x, y));
  return [-6, 6].flatMap((x) => circle(5.6, x, y));
}

/** As peças do lado direito valem para o esquerdo, viradas. */
function pieces(params: Record<string, number | boolean | string>, emblem: Slab[], emblemRegion: Poly[]): Part[] {
  const head = headOf(String(params.head));
  const extra = topOf(String(params.top), head);
  const visor = rr(26, 13.4, 5.6, 0, 128);
  const chest = soft([sym([[0, 106.6], [13, 106.6], [20.4, 104], [21, 95], [16.4, 84], [12, 79.6], [0, 79.6]])], 1.6);
  const core = circle(17, 0, CHEST_Y);
  const collar = [-1, 1].flatMap((x) => soft([normalize([[x * 5.4, 105.4], [x * 13, 105.4], [x * 18.6, 103], [x * 19, 98.6], [x * 12.4, 98.6]])], 0.8, 0.1));
  const vents = [-1, 1].flatMap((x) => [86.4, 83.6].flatMap((y) => rr(5, 1.4, 0.7, x * 9.4, y)));
  const pelvis = soft([sym([[0, 71.4], [11, 71.4], [16.4, 68], [16, 62.4], [5.4, 61], [3.4, 57], [0, 57]])], 1.2);
  const bicep = soft(unite(rr(10.4, 14, 3.4, 32.4, 92.2), rr(11.2, 14, 5, 32.6, 101)), 0.8);
  const forearm = soft([normalize([[27, 76], [37, 76], [39.4, 67], [38, 63.2], [26, 63.2], [24.6, 67]])], 1.6);
  const claw = String(params.hand) === "claw" ? subtract(unite(circle(16.4, 32, 46.4), rr(8, 6, 2, 32, 53)), [...circle(8, 32, 45.4), rect(29.2, 30, 34.8, 45)]) : unite(rr(13, 14, 5, 32, 47), rr(5.6, 9, 2.6, 24.6, 48.6));
  const thigh = soft([normalize([[4.4, 52], [16.6, 52], [16.2, 37.2], [4.8, 37.2]])], 2);
  const shin = soft([normalize([[5, 28], [16, 28], [18, 18], [17.2, 13.6], [3.8, 13.6], [3, 18]])], 1.8);
  const foot = rr(17, 6.2, 1.8, 10.5, 3.1);
  const armor = (part: string, color: SlabColor, region: Poly[], to = 0.8) => ({ part, color, region, from: 0, to });
  const right: Part[] = [
    { key: "arm", name: "Braço", body: bicep, thick: 10.4, color: "c", claws: [{ at: S, way: 180 }], studs: [{ at: E, way: -90, long: 6 }], face: [armor("Ombreira", "a", offset(rr(11.2, 14, 5, 32.6, 101), -1.6), 1.6)] },
    { key: "forearm", name: "Antebraço", body: forearm, thick: 11, color: "a", claws: [{ at: E, way: 90 }], studs: [{ at: W, way: -90, long: 5 }], face: [armor("Detalhe do braço", "b", soft([normalize([[28.6, 71.6], [35.4, 71.6], [36.6, 67], [35.6, 65.2], [28.4, 65.2], [27.4, 67]])], 0.8, 0.1))] },
    { key: "hand", name: "Mão", body: claw, thick: 10, color: "c", claws: [{ at: W, way: 90 }] },
    { key: "thigh", name: "Coxa", body: thigh, thick: 11, color: "c", claws: [{ at: H, way: 90 }], studs: [{ at: K, way: -90, long: 6 }], face: [armor("Placa da coxa", "a", rr(8.6, 9.4, 2, 10.5, 43), 1.4)] },
    { key: "shin", name: "Canela", body: shin, thick: 12, color: "a", claws: [{ at: K, way: 90 }], studs: [{ at: A, way: -90, long: 5 }], face: [armor("Detalhe da perna", "b", soft([normalize([[7.4, 24.6], [13.6, 24.6], [14.6, 18], [13.6, 16], [7.4, 16], [6.4, 18]])], 0.8, 0.1))] },
    { key: "foot", name: "Pé", body: foot, thick: 27, axis: 10, color: "c", claws: [{ at: A, way: 90 }], round: 2.6, face: [armor("Biqueira", "b", rr(12, 2.6, 1.2, 10.5, 2.9), 0.6)] },
  ];
  return [
    {
      key: "chest", name: "Peito", body: chest, thick: 14, color: "a", round: 2.4,
      studs: [{ at: S, way: 0, long: 8 }, { at: [-S[0], S[1]], way: 180, long: 8 }, { at: NECK, way: 90, long: 7 }],
      claws: [{ at: WAIST, way: -90 }],
      face: [
        armor("Gola", "b", subtract(collar, offset(core, 1.4))),
        armor("Respiros", "c", subtract(vents, offset(core, 0.8)), 0.6),
        armor("Aro do peito", "b", subtract(offset(core, 0.4), offset(core, -1.4)), 1.4),
        { part: "Fundo do peito", color: "c", region: subtract(offset(core, -1.4), emblemRegion), from: 0, to: 0.6 },
        ...emblem.map((slab) => ({ part: slab.part, color: slab.color, region: slab.region, from: 0, to: 1.4 })),
      ],
    },
    { key: "pelvis", name: "Quadril", body: pelvis, thick: 12.4, color: "c", studs: [{ at: WAIST, way: 90, long: 6 }, { at: H, way: -90, long: 8 }, { at: [-H[0], H[1]], way: -90, long: 8 }], face: [armor("Cinto", "a", soft([sym([[0, 69.4], [10, 69.4], [14, 67], [13.4, 64.4], [0, 64.4]])], 0.8, 0.1)), { part: "Fivela", color: "d", region: rr(5, 3, 1, 0, 66.9), from: 0.8, to: 1.6 }] },
    {
      key: "head", name: "Cabeça", body: unite(head, extra.solid), thick: 19, axis: 8, color: "a", round: 3,
      claws: [{ at: NECK, way: -90 }],
      face: [
        { part: "Visor", color: "c", region: visor, from: -1.6, to: 0.4 },
        { part: "Olhos", color: "d", region: eyesOf(String(params.eyes)), from: 0.4, to: 1.2 },
        ...(extra.glow.length ? [{ part: "Luz da antena", color: "d" as SlabColor, region: extra.glow, from: 0, to: 0.8 }] : []),
        ...(extra.dark.length ? [{ part: "Detalhe da cabeça", color: "b" as SlabColor, region: subtract(extra.dark, offset(visor, 0.8)), from: 0, to: 0.8 }] : []),
      ],
    },
    ...right.map((part) => ({ ...part, name: `${part.name} direit${part.key === "arm" || part.key === "forearm" || part.key === "foot" ? "o" : "a"}` })),
    ...right.map((part) => ({
      ...part,
      key: `${part.key}L`,
      name: `${part.name} esquerd${part.key === "arm" || part.key === "forearm" || part.key === "foot" ? "o" : "a"}`,
      body: flip(part.body),
      claws: part.claws?.map(({ at, way }): Joint => ({ at: [-at[0], at[1]], way: 180 - way })),
      studs: part.studs?.map(({ at, way, long }) => ({ at: [-at[0], at[1]] as Point, way: 180 - way, long })),
      face: part.face?.map((item) => ({ ...item, region: flip(item.region) })),
    })),
  ] as Part[];
}

/** Giro de cada junta em cada pose, em graus. `up` ergue o braço inteiro: ele roda em volta do ombro. */
const MOVES: Record<string, { [link: string]: number | string[] | undefined; up?: ("arm" | "armL")[] }> = {
  stand: { arm: 5, armL: -5, forearm: -7, forearmL: 7, thigh: 3, thighL: -3, shin: -3, shinL: 3 },
  wave: { arm: -24, forearm: -16, hand: 6, armL: -10, forearmL: 12, head: -7, thigh: 3, thighL: -3, shin: -3, shinL: 3, up: ["arm"] },
  cheer: { arm: -12, forearm: 14, armL: 12, forearmL: -14, head: 0, thigh: 9, thighL: -9, shin: -9, shinL: 9, up: ["arm", "armL"] },
  walk: { arm: 14, forearm: -28, armL: -14, forearmL: 28, thigh: 16, thighL: -14, shin: -16, shinL: 14, head: 3 },
  dance: { arm: -10, forearm: 26, armL: -20, forearmL: -22, head: 9, thigh: 14, thighL: -4, shin: -14, shinL: 4, up: ["arm"] },
};
const CHAIN: Record<string, { parent?: string; at: Point }> = {
  chest: { at: [0, 0] }, pelvis: { at: [0, 0] }, head: { at: NECK },
  arm: { at: S }, forearm: { parent: "arm", at: E }, hand: { parent: "forearm", at: W },
  thigh: { at: H }, shin: { parent: "thigh", at: K }, foot: { parent: "shin", at: A },
};
/** Onde um ponto da figura parada vai parar na pose. */
function posed(key: string, pose: string): { move: (point: Point) => Point; up: boolean } {
  const left = key.endsWith("L");
  const base = left ? key.slice(0, -1) : key;
  const moves = MOVES[pose] ?? MOVES.stand;
  const links: string[] = [];
  for (let at: string | undefined = base; at; at = CHAIN[at].parent) links.push(at);
  const up = links.includes("arm") && (moves.up ?? []).includes(left ? "armL" : "arm");
  return {
    up,
    move: (point) =>
      links.reduce(([x, y], link): Point => {
        const [px, py] = CHAIN[link].at;
        const pivot: Point = [left ? -px : px, py];
        const a = (Number(moves[left ? `${link}L` : link] ?? 0) * Math.PI) / 180;
        // Braço erguido: antes de girar, ele dá meia volta em torno do eixo do ombro.
        const sy = up && link === "arm" ? -(y - pivot[1]) : y - pivot[1];
        const sx = x - pivot[0];
        return [pivot[0] + sx * Math.cos(a) - sy * Math.sin(a), pivot[1] + sx * Math.sin(a) + sy * Math.cos(a)];
      }, point),
  };
}

const NAME_HIGH = 15;
const NAME_Y = 1.4 - NAME_HIGH / 2;
const inName = (object: { y: number }) => object.y < 20;
const robotText = (text: string, icon: string, letter = ""): DesignObject[] => [
  textAt(LOBSTER, text, 0, NAME_Y, fitText(text, 66, 10)),
  ...(icon ? [iconAt(icon, 0, CHEST_Y, 9)] : [textAt(NUMBER_FONT, letter || ([...text.trim()][0]?.toUpperCase() ?? "A"), 0, CHEST_Y, 11)]),
];
const bot = (label: string, icon: string, letter = ""): DesignPreset => ({ key: label, label, objects: ({ text }) => robotText(text, icon, letter) });

export const articulatedDoll: StudioModel = {
  label: "Robô articulado com nome",
  summary: "Quinze peças com treze juntas de bola: vira a cabeça, levanta os braços e dobra os joelhos. Monta sem cola e vem com base e nome.",
  formats: null,
  usesBorder: false,
  elevation: 0.12,
  azimuth: -0.42,
  canvas: 200,
  maxNames: 2,
  presets: { size: 70, x: 0, keep: () => false, own: [bot("Raio", "bolt"), bot("Coração", "heart"), bot("Estrela", "star"), bot("Inicial", ""), bot("Foguete", "rocket"), bot("Coroa", "crown"), bot("Caveira", "skull"), bot("Número 10", "", "10")] },
  defaults: {
    head: "round", top: "antenna", eyes: "round", hand: "claw", pose: "wave", base: true, slack: 0.12, bite: 1.9,
    colorA: "#F4F4F2", colorB: "#7B3FE4", colorC: "#2B2C36", colorD: "#35E0D0",
  },
  groups: [
    {
      label: "Robô",
      open: true,
      fields: [
        choice("head", "Cabeça", Object.fromEntries(Object.entries(HEADS).map(([kind, name]) => [kind, [name, () => subtract(headOf(kind), rr(26, 13.4, 5.6, 0, 128))]])) as Record<string, [string, () => Poly[]]>),
        choice("top", "Em cima da cabeça", Object.fromEntries(Object.entries(TOPS).map(([kind, name]) => [kind, [name, () => { const head = headOf("round"); return subtract(unite(head, topOf(kind, head).solid), rr(26, 13.4, 5.6, 0, 128)); }]])) as Record<string, [string, () => Poly[]]>),
        choice("eyes", "Olhos", Object.fromEntries(Object.entries(EYES).map(([kind, name]) => [kind, [name, () => subtract(rr(26, 13.4, 5.6, 0, 128), eyesOf(kind))]])) as Record<string, [string, () => Poly[]]>),
        choice("hand", "Mãos", HANDS, { hint: "A garra segura um cilindro de até 8 mm." }),
        choice("pose", "Pose na tela", POSES, { hint: "Só na tela: as peças imprimem soltas e você faz a pose que quiser." }),
        { kind: "toggle", key: "base", label: "Base com nome", hint: "Com encaixe para os dois pés." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD"], { Vórtex: ["#F4F4F2", "#7B3FE4", "#2B2C36", "#35E0D0"], Patrulha: ["#2F6FED", "#F4F4F2", "#1A2238", "#FFD23F"], Vulcão: ["#E5383B", "#FFB703", "#22181C", "#FFE66D"], Floresta: ["#4C9A5F", "#F1E9D2", "#24332A", "#E9FF70"], Chiclete: ["#FF8FB8", "#FFFFFF", "#6B3FA0", "#7DF9FF"], Ouro: ["#1E1F26", "#E0B044", "#0F1014", "#FF5A5F"] }),
        { kind: "color", key: "colorA", label: "Armadura", hint: "A cabeça, o peito, os antebraços e as canelas." },
        { kind: "color", key: "colorB", label: "Detalhes", hint: "As placas e a base." },
        { kind: "color", key: "colorC", label: "Escuro", hint: "O visor, as mãos, as coxas e os pés." },
        { kind: "color", key: "colorD", label: "Luz", hint: "Os olhos, o emblema e a antena." },
      ],
    },
    {
      label: "Juntas",
      open: true,
      fields: [
        field("slack", "Folga da bola", [0, 0.35, 0.01], "Junta dura, aumente. Junta mole, diminua."),
        field("bite", "Quanto a garra abraça", [1.4, 2.6, 0.1], "Mais, segura melhor e entra com mais força."),
      ],
    },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "square", size: 70 }, objects: robotText(text, "bolt"), border: { enabled: false, width: 1.6 } }),
  printNotes: [
    "PETG é o melhor para as garras: PLA pode trincar na hora de encaixar.",
    "Imprima primeiro o braço e o antebraço, teste a junta e só então acerte a folga e faça o resto.",
    "Três paredes e 30% de preenchimento. Não precisa de suporte.",
    "Para montar, esquente a garra com a mão ou água morna e empurre a bola até ouvir o clique.",
    "Tem peças pequenas. Não é indicado para menores de 3 anos.",
  ],
  build(design, params): Built {
    const chest: Design = { ...design, objects: design.objects.filter((object) => !inName(object)) };
    const names: Design = { ...design, objects: design.objects.filter(inName) };
    const drawn = designRegion(chest);
    const emblem = intersect(drawn, circle(13.2, 0, CHEST_Y));
    const recolored = paint("Emblema", emblem, 0, 1, chest).map((slab) => ({ ...slab, color: slab.color === "b" ? ("d" as SlabColor) : slab.color }));
    const all = pieces(params, recolored, emblem);
    const [slack, bite] = [num(params, "slack"), num(params, "bite")];
    const made = all.map((part) => ({ part, slabs: build(part, slack, bite) }));
    const objects: BuiltObject[] = made.map(({ part, slabs }) => ({ name: part.name, slabs, hidden: true }));
    const pose = String(params.pose);
    // A pose só sobe ou desce o corpo o bastante para os pés tocarem o chão.
    const soles = made.filter(({ part }) => part.key.startsWith("foot")).flatMap(({ part, slabs }) => slabs.flatMap((slab) => slab.region).flatMap((poly) => poly.outer.map((point) => posed(part.key, pose).move(point)[1])));
    const drop = -Math.min(...soles);
    const shown: BuiltObject[] = made.map(({ part, slabs }) => {
      const { move, up } = posed(part.key, pose);
      const axis = part.axis ?? AXIS;
      return {
        name: part.name,
        slabs: slabs.map((slab) => {
          const region = mapPoints(slab.region, (point) => { const [x, y] = move(point); return [x, y + drop]; }).map((poly) => normalize(poly.outer, poly.holes));
          // Erguido, o braço mostra as costas: a frente dele vai para trás.
          return up ? { ...slab, region, z0: axis - slab.z1, z1: axis - slab.z0 } : { ...slab, region, z0: slab.z0 - axis, z1: slab.z1 - axis };
        }),
      };
    });
    const words = designRegion(names);
    let used: Poly[] = words;
    const flat: Slab[] = made.flatMap(({ part, slabs }) => { const box = slabs.filter((slab) => slab.z0 >= part.thick - 3); return box.map((slab) => ({ ...slab, z0: 1 + (slab.z0 - part.thick + 3) / 10, z1: 1 + (slab.z1 - part.thick + 3) / 10 })); });
    if (on(params, "base")) {
      const base = nameBase({
        y: NAME_Y, band: 11, height: NAME_HIGH, half: 42, front: 30, back: 20,
        cut: (z) => (z > NAME_HIGH - 1.6 ? [H[0], -H[0]].flatMap((x) => rr(17.8, 27.8, 2, x, -3.5)) : []),
        steps: [NAME_HIGH - 1.6], colors: { base: "b", plate: "c" }, design: names, params: { ...params, colorB: params.colorD }, drawn: words, corner: 9,
      });
      used = base.used;
      // A placa é escura e as letras vão na cor da luz.
      const relit = (slab: Slab): Slab => (slab.part === "Nome" && slab.color === "b" ? { ...slab, color: "d" } : slab);
      objects.push(...base.objects.map((object) => ({ ...object, slabs: object.slabs.map(relit) })));
      flat.unshift(...base.flat.map(relit).map((slab) => ({ ...slab, z0: slab.z0 / 10, z1: slab.z1 / 10 })));
    }
    const box = boundsOf(shown.flatMap((object) => object.slabs.filter((_, i) => i === 2).flatMap((slab) => slab.region)))!;
    const ground = on(params, "base") ? NAME_Y - NAME_HIGH / 2 : 0;
    return {
      objects,
      ghosts: shown,
      warnings: [
        ...(area(subtract(drawn, emblem)) > 0.6 ? ["O emblema passa do círculo do peito e foi cortado. Diminua no editor."] : []),
        ...(on(params, "base") && area(subtract(words, used)) > 1 ? ["O nome passa da plaquinha da base e foi cortado. Diminua no editor."] : []),
      ],
      ground,
      size: { width: Math.max(box.maxX - box.minX, on(params, "base") ? 84 : 0), height: box.maxY - ground, depth: on(params, "base") ? 50 : 27 },
      largest: { width: 84, height: 50 },
      flat,
      thumb: flat,
      notes: [`${objects.length} peças para montar. As bolas entram nas garras sem cola.`],
    };
  },
};
