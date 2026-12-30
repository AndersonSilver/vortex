/**
 * Luminária de cena em camadas: quatro silhuetas, cada uma de uma cor, afastadas pela própria moldura,
 * com uma folha de luz e a caixa do LED atrás. Cada camada é impressa deitada e encaixa na de trás.
 */
import { dot, fitted, moved } from "./bits";
import { designRegion } from "./design";
import { chance } from "./field";
import { figureCarved, figureSilhouette } from "./figures";
import { area, boundsOf, intersect, normalize, offset, rect, strokeLines, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, field, fitText, INLAY, moods, num, on, paint, textAt, type BuiltObject, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { LOBSTER } from "./models-mug";
import { along } from "./ornaments";
import { plateOutline } from "./plates";

const [W, H] = [170, 150];
const RIM = 6;
const SHEET = 1.8;
const SCENES = { forest: "Floresta", city: "Cidade", sea: "Fundo do mar", space: "Espaço", safari: "Safári", dino: "Dinossauros", castle: "Castelo", farm: "Fazenda" } as const;
type Scene = keyof typeof SCENES;
const FRAMES = { arch: "Arco", rounded: "Retangular", circle: "Redonda", house: "Casinha" } as const;

/** O contorno da moldura, com o pé reto para ficar em pé na mesa. */
function frameOf(kind: string): Poly[] {
  if (kind === "circle") return intersect(circle(W, 0, 8), [rect(-W, -H / 2, W, H)]);
  if (kind === "house") return offset(offset([normalize([[-W / 2, -H / 2], [W / 2, -H / 2], [W / 2, 18], [0, H / 2 + 14], [-W / 2, 18]])], -5), 5);
  return plateOutline(kind, W, H);
}

// ---- Desenho das camadas ----

const LOW = -H / 2;
/** Terreno ondulado até o chão. `base` é a altura média, contada do chão da peça. */
const land = (base: number, wave: number, seed: number, rough = 0): Poly[] => {
  const top: Point[] = Array.from({ length: 91 }, (_, i) => {
    const x = -90 + i * 2;
    const y = base + wave * (0.6 * Math.sin(x / 27 + seed) + 0.4 * Math.sin(x / 13 + seed * 2.3)) + rough * (chance(i, seed) - 0.5);
    return [x, LOW + y];
  });
  return [normalize([[-90, LOW - 5], ...top, [90, LOW - 5]])];
};
const heightAt = (polys: Poly[], x: number) => boundsOf(intersect(polys, [rect(x - 0.6, LOW - 5, x + 0.6, 200)]))?.maxY ?? LOW;

/** Pinheiro de galhos em serra: fino em cima, cheio embaixo. */
function pine(x: number, y: number, h: number, seed: number): Poly[] {
  const tiers = Math.max(5, Math.round(h / 6.5));
  const right: Point[] = [[0, h]];
  for (let i = 1; i <= tiers; i++) {
    const t = i / tiers;
    const half = h * 0.25 * t * (0.86 + 0.28 * chance(i, seed));
    const level = h * (1 - t * 0.86);
    right.push([half, level - h * 0.02], [half * 0.52, level + h * 0.012]);
  }
  right.push([h * 0.03, h * 0.15], [h * 0.03, -4]);
  return [normalize([...right, ...right.slice(1).reverse().map(([a, b]): Point => [-a, b])].map(([a, b]): Point => [x + a, y + b]))];
}
/** Tronco alto que passa da moldura, com galhos secos. */
function trunk(x: number, wide: number, seed: number, side: 1 | -1): Poly[] {
  const limbs: Point[][] = [];
  for (let i = 0; i < 5; i++) {
    const y = -10 + i * 18 + chance(i, seed) * 8;
    const long = 13 + chance(i, seed + 3) * 15;
    limbs.push([[x, y], [x + side * long * 0.5, y + long * 0.34], [x + side * long, y + long * 0.86]], [[x + side * long * 0.5, y + long * 0.34], [x + side * long * 0.94, y + long * 0.36]]);
  }
  return union([normalize([[x - wide * 0.8, LOW - 4], [x - wide * 0.42, -30], [x - wide * 0.3, 100], [x + wide * 0.3, 100], [x + wide * 0.42, -30], [x + wide * 0.8, LOW - 4]]), ...strokeLines(limbs, 1.9)]);
}
const grass = (polys: Poly[], from: number, to: number, seed: number, tall = 7): Poly[] =>
  Array.from({ length: Math.round((to - from) / 2.6) }, (_, i) => {
    const x = from + i * 2.6 + chance(i, seed);
    const [y, h, lean] = [heightAt(polys, x), tall * (0.5 + chance(i, seed + 1) * 0.7), (chance(i, seed + 2) - 0.5) * 5];
    return normalize([[x - 0.8, y - 2], [x + lean, y + h], [x + 0.8, y - 2]]);
  });
/** Os traços das figuras da cena que está sendo montada. */
let traced: { body: Poly[]; lines: Poly[] }[] = [];
/** Figura em pé no terreno, com `size` de altura. */
const figure = (key: string, x: number, ground: Poly[], size: number, flip = false, sink = 1.4): Poly[] => {
  const art = fitted(figureSilhouette(key), size * 1.9, size);
  const placed = flip ? art.map((poly) => normalize(poly.outer.map(([a, b]): Point => [-a, b]), poly.holes.map((hole) => hole.map(([a, b]): Point => [-a, b])))) : art;
  const box = boundsOf(placed)!;
  const y = heightAt(ground, x) - box.minY - sink;
  // De perto o bicho ganha os traços, em baixo-relevo: vazados, os olhos cairiam.
  if (size > 20) {
    const wide = boundsOf(art)!;
    const at = (polys: Poly[]) => transform(polys, wide.maxX - wide.minX, 0, x + (wide.minX + wide.maxX) / 2, y + (wide.minY + wide.maxY) / 2);
    traced.push({ body: moved(art, x, y), lines: at(subtract(figureSilhouette(key), figureCarved(key))) });
  }
  return moved(placed, x, y);
};
/** Prédios lado a lado, com janelas acesas. */
function skyline(base: number, spread: number, seed: number, wide: [number, number], lit: boolean): Poly[] {
  const [walls, holes]: [Poly[], Poly[]] = [[], []];
  let x = -88;
  for (let i = 0; x < 88; i++) {
    const w = wide[0] + chance(i, seed) * (wide[1] - wide[0]);
    const h = base + (chance(i, seed + 1) - 0.4) * spread + spread * 0.35 * Math.cos(x / 34);
    const top = LOW + h;
    walls.push(rect(x, LOW - 5, x + w + 0.6, top));
    const kind = Math.floor(chance(i, seed + 2) * 5);
    if (kind === 0) walls.push(rect(x + w * 0.22, top - 1, x + w * 0.78, top + 5), rect(x + w / 2 - 0.7, top, x + w / 2 + 0.7, top + 14));
    if (kind === 1) walls.push(normalize([[x, top - 0.5], [x + w / 2, top + w * 0.62], [x + w, top - 0.5]]));
    if (kind === 2) walls.push(...circle(w * 0.8, x + w / 2, top - 0.5));
    if (kind === 3) walls.push(normalize([[x, top - 0.5], [x, top + w * 0.45], [x + w, top - 0.5]]));
    if (lit) {
      const across = Math.max(1, Math.floor((w - 2) / 4.4));
      const step = (w - 1.6) / across;
      for (let r = 0; r < Math.floor((h - 8) / 6); r++) for (let c = 0; c < across; c++) if (chance(i * 7 + c, r + seed * 5) > 0.42) holes.push(rect(x + 0.8 + step * c + step / 2 - 1.1, top - 5.6 - r * 6, x + 0.8 + step * c + step / 2 + 1.1, top - 2.4 - r * 6));
    }
    x += w;
  }
  return subtract(union(walls), holes);
}
/** Alga ou coral: hastes que sobem ondulando. */
const weed = (x: number, y: number, h: number, seed: number): Poly[] => {
  const spine: Point[] = Array.from({ length: 15 }, (_, i) => [x + Math.sin(i / 2 + seed) * 2.4 * (i / 14), y - 2 + (h * i) / 14]);
  const leaves = spine.slice(2, -1).flatMap(([a, b], i) => transform(fitted(circle(1), 6.4 - i * 0.2, 6.4 - i * 0.2).map((poly) => ({ ...poly, outer: poly.outer.map(([p, q]): Point => [p, q * 0.36]) })), 1, i % 2 ? 34 : 146, a + (i % 2 ? 3 : -3), b + 1.6));
  return union([...strokeLines([spine], 1.7), ...leaves]);
};
const coral = (x: number, y: number, h: number, seed: number): Poly[] => {
  const lines: Point[][] = [];
  const grow = (a: Point, angle: number, long: number, level: number) => {
    const b: Point = [a[0] + Math.sin(angle) * long, a[1] + Math.cos(angle) * long];
    lines.push([a, b]);
    if (level < 4) for (const turn of [-0.42, 0.36]) grow(b, angle + turn * (0.8 + chance(level + turn, seed) * 0.6), long * 0.74, level + 1);
  };
  grow([x, y - 2], 0, h * 0.34, 0);
  return strokeLines(lines, 2);
};
const rock = (x: number, w: number, h: number): Poly[] => [normalize([[x - w / 2, LOW - 4], [x - w * 0.42, LOW + h * 0.55], [x - w * 0.16, LOW + h * 0.92], [x + w * 0.08, LOW + h], [x + w * 0.34, LOW + h * 0.66], [x + w / 2, LOW - 4]])];
/** Coqueiro ou acácia para o safári. */
const acacia = (x: number, y: number, h: number): Poly[] => {
  const crown = [[0, h, h * 0.92], [-h * 0.3, h * 0.86, h * 0.5], [h * 0.32, h * 0.88, h * 0.54]].flatMap(([a, b, w]) => fitted(circle(1), 1, 1).map((poly) => normalize(poly.outer.map(([p, q]): Point => [x + a + p * w, y + b + q * w * 0.24]))));
  return union([...crown, ...strokeLines([[[x, y - 4], [x + 1, y + h * 0.5], [x - h * 0.22, y + h * 0.84]], [[x + 1, y + h * 0.5], [x + h * 0.26, y + h * 0.86]], [[x + 1, y + h * 0.5], [x, y + h * 0.95]]], h * 0.055)]);
};
const fern = (x: number, y: number, h: number, seed: number): Poly[] =>
  strokeLines([-1.1, -0.65, -0.25, 0.2, 0.6, 1.05].flatMap((lean, i) => {
    const spine: Point[] = Array.from({ length: 8 }, (_, k) => [x + Math.sin(lean) * h * (k / 7) * (0.6 + 0.5 * (k / 7)), y - 2 + h * (0.9 + 0.2 * chance(i, seed)) * Math.sin((k / 7) * 1.75) * Math.cos(lean * 0.7)]);
    return [spine];
  }), 2.1);

interface Layers {
  /** De trás para a frente. */
  sheets: Poly[][];
  /** O que fica aceso, no fundo de luz, e o que faz sombra nele. */
  lit: Poly[];
  dark?: Poly[];
  /** Sulcos de cada camada. */
  lines?: Poly[][];
}
const starry = (seed: number, count: number, low = -10): Poly[] => Array.from({ length: count }, (_, i) => dot(0.6 + chance(i, seed) * 0.7, (chance(i, seed + 1) - 0.5) * 150, low + chance(i, seed + 2) * (76 - low), 10));

const SCENERY: Record<Scene, () => Layers> = {
  forest: () => {
    const [far, mid, near, front] = [land(66, 9, 1, 3), land(48, 7, 2.6), land(33, 5, 4.4), land(22, 3, 0.7)];
    const row = (ground: Poly[], count: number, tall: number, seed: number) => Array.from({ length: count }, (_, i) => {
      const x = -80 + (160 * (i + 0.5)) / count + (chance(i, seed) - 0.5) * 7;
      return pine(x, heightAt(ground, x) - 2, tall * (0.72 + chance(i, seed + 1) * 0.5), seed + i);
    }).flat();
    return {
      sheets: [
        union([...far, ...row(far, 15, 19, 3)]),
        union([...mid, ...row(mid, 9, 34, 8)]),
        union([...near, ...row(near, 6, 50, 15).filter((_, i) => i < 2 || i > 3)]),
        union([...front, ...grass(front, -78, 78, 4), ...trunk(-66, 9, 2, 1), ...trunk(69, 7, 6, -1)]),
      ],
      lit: circle(38, 20, 36),
    };
  },
  city: () => ({
    sheets: [skyline(82, 30, 4, [9, 15], false), skyline(60, 30, 9, [12, 19], true), skyline(38, 22, 14, [14, 22], true), union([...land(17, 0, 1), ...[-72, -46, -20, 22, 48, 74].flatMap((x, i) => figure("tree", x, land(17, 0, 1), 19 + (i % 3) * 4))])],
    lit: circle(34, -34, 42),
  }),
  sea: () => {
    const [far, mid, near, front] = [land(38, 8, 2, 2), land(30, 7, 4), land(22, 6, 1), land(21, 3, 5)];
    return {
      sheets: [
        union([...far, ...rock(-50, 46, 74), ...rock(-24, 30, 52), ...rock(58, 40, 62)]),
        union([...mid, ...[-70, -8, 12, 40].flatMap((x, i) => weed(x, heightAt(mid, x), 46 + (i % 2) * 18, i * 2)), ...coral(66, heightAt(mid, 66), 44, 4)]),
        union([...near, ...coral(-44, heightAt(near, -44), 44, 1), ...figure("turtle", 28, rock(28, 44, 36), 22), ...rock(28, 44, 36)]),
        union([...front, ...grass(front, -30, 40, 3, 9), ...[-74, -62].flatMap((x, i) => weed(x, heightAt(front, x), 78 - i * 26, i + 3)), ...[62, 74].flatMap((x, i) => weed(x, heightAt(front, x), 46 + i * 30, i + 6)), ...figure("crab", 44, front, 13)]),
      ],
      lit: [...Array.from({ length: 22 }, (_, i) => circle(2 + chance(i, 3) * 4, (chance(i, 1) - 0.5) * 140, chance(i, 2) * 70 - 4)).flat()],
      dark: [...fitted(figureSilhouette("whale"), 62, 40, 18, 34), ...fitted(figureSilhouette("fish"), 15, 12, -44, 28), ...fitted(figureSilhouette("fish"), 11, 9, -26, 42), ...fitted(figureSilhouette("fish"), 10, 8, -58, 44)],
    };
  },
  space: () => {
    const [far, mid, near, front] = [land(44, 10, 2, 5), land(34, 8, 4, 4), land(26, 6, 1, 3), land(21, 3, 5, 2)];
    const craters = (ground: Poly[], seed: number) => Array.from({ length: 6 }, (_, i) => {
      const x = -70 + i * 27 + chance(i, seed) * 8;
      const y = heightAt(ground, x) - 6 - chance(i, seed + 1) * 5;
      return circle(1, 0, 0).map((poly) => normalize(poly.outer.map(([a, b]): Point => [x + a * 9, y + b * 3.4])));
    }).flat();
    return {
      sheets: [far, union([...subtract(mid, craters(mid, 4)), ...figure("rocket", -42, mid, 62)]), union([...subtract(near, craters(near, 2)), ...figure("astronaut", 40, near, 38)]), subtract(front, craters(front, 7))],
      lit: [...starry(5, 60), ...fitted(figureSilhouette("comet"), 30, 20, -34, 58)],
      dark: [...fitted(figureSilhouette("planet"), 50, 34, 28, 42)],
    };
  },
  safari: () => {
    const [far, mid, near, front] = [land(46, 6, 2, 1), land(36, 5, 4), land(27, 4, 1), land(20.5, 3, 5)];
    return {
      sheets: [
        union([...far, ...acacia(-52, heightAt(far, -52), 34), ...acacia(8, heightAt(far, 8), 24), ...acacia(62, heightAt(far, 62), 30)]),
        union([...mid, ...figure("giraffe", 34, mid, 66)]),
        union([...near, ...figure("elephant", -36, near, 42)]),
        union([...front, ...figure("lion", 38, front, 30), ...grass(front, -80, 18, 4, 11), ...grass(front, 58, 80, 6, 11), ...acacia(-76, heightAt(front, -76), 84)]),
      ],
      lit: circle(54, 2, 22),
    };
  },
  dino: () => {
    const [far, mid, near, front] = [land(44, 6, 2, 2), land(36, 6, 4), land(26, 5, 1), land(20.5, 3, 5)];
    const volcano = [normalize([[-20, LOW], [12, LOW + 104], [17, LOW + 100], [23, LOW + 103], [28, LOW + 101], [33, LOW + 105], [70, LOW]])];
    return {
      sheets: [
        unite(far, volcano),
        union([...mid, ...figure("longneck", -34, mid, 62)]),
        union([...near, ...figure("trex", 40, near, 46), ...fern(-66, heightAt(near, -66), 26, 2)]),
        union([...front, ...figure("stegosaurus", -30, front, 25), ...fern(68, heightAt(front, 68), 44, 1), ...fern(-74, heightAt(front, -74), 38, 5), ...grass(front, 2, 60, 4, 8)]),
      ],
      lit: [...circle(26, -48, 46), ...fitted(shapeCloud(), 34, 20, 26, 62)],
      dark: fitted(figureSilhouette("pterodactyl"), 30, 20, -14, 58),
    };
  },
  castle: () => {
    const [far, mid, near, front] = [land(58, 9, 1, 2), land(42, 7, 2.6), land(29, 5, 4.4), land(20, 3, 0.7)];
    return {
      sheets: [
        union([...far, ...[-70, -58, 60, 72].flatMap((x, i) => pine(x, heightAt(far, x) - 2, 22 + i * 3, i))]),
        union([...mid, ...figure("castle", 6, mid, 74)]),
        union([...near, ...figure("dragon", -40, near, 40), ...[40, 54, 68].flatMap((x, i) => pine(x, heightAt(near, x) - 2, 34 + i * 7, i + 5))]),
        union([...front, ...figure("knight", 36, front, 30), ...grass(front, -78, 78, 4, 6), ...pine(-70, heightAt(front, -70) - 2, 70, 9), ...pine(76, heightAt(front, 76) - 2, 60, 3)]),
      ],
      lit: [...circle(32, -44, 44), ...starry(8, 30, 20)],
    };
  },
  farm: () => {
    const [far, mid, near, front] = [land(56, 9, 1), land(42, 6, 2.6), land(29, 4, 4.4), land(16, 2, 0.7)];
    const fence = [...strokeLines([[[-90, LOW + 24], [90, LOW + 24]], [[-90, LOW + 32], [90, LOW + 32]]], 2), ...Array.from({ length: 13 }, (_, i) => normalize([[-79 + i * 13, LOW], [-79 + i * 13, LOW + 37], [-77 + i * 13, LOW + 40], [-75 + i * 13, LOW + 37], [-75 + i * 13, LOW]]))];
    return {
      sheets: [
        union([...far, ...[-66, -48, 30, 50, 68].flatMap((x, i) => figure("tree", x, far, 20 + (i % 3) * 5))]),
        union([...mid, ...figure("barn", 26, mid, 56)]),
        union([...near, ...figure("cow", -40, near, 32), ...figure("sheep", 48, near, 22)]),
        union([...front, ...fence, ...figure("hen", 8, land(37, 0, 1), 17), ...grass(front, -78, 78, 4, 8)]),
      ],
      lit: [...circle(36, -36, 42), ...fitted(shapeCloud(), 32, 18, 34, 60)],
    };
  },
};
const shapeCloud = (): Poly[] => union([...circle(10, -7, 0), ...circle(14, 1, 3), ...circle(9, 9, 0), rect(-8, -5, 9, 1)]);

const scenes = new Map<string, Layers>();
/** As camadas de uma cena, já cortadas na moldura. */
function sceneOf(kind: Scene, frame: string): Layers {
  const id = kind + frame;
  let made = scenes.get(id);
  if (!made) {
    traced = [];
    const { sheets, lit, dark } = SCENERY[kind]();
    const own = sheets.map((sheet) => traced.filter(({ body }) => area(subtract(body, sheet)) < area(body) * 0.02).flatMap(({ lines }) => moved(lines, 0, 7)));
    const outline = frameOf(frame);
    const window = offset(outline, -RIM + 0.5);
    // Afina o que ficou menor que o bico e fecha frestas.
    const tidy = (polys: Poly[]) => intersect(offset(offset(offset(polys, 0.3), -0.65), 0.35), window);
    made = { sheets: sheets.map((sheet) => tidy(moved(sheet, 0, 7))), lines: own, lit: intersect(lit, window), dark: dark && intersect(dark, window) };
    scenes.set(id, made);
  }
  return made;
}

/** Folha de brilho, só na tela: clara no meio e quente na beirada. */
function glowSheet(outline: Poly[], z: number) {
  const ring = outline[0].outer;
  const box = boundsOf(outline)!;
  const [cx, cy] = [0, (box.minY + box.maxY) / 2 + 6];
  const RINGS = 14;
  const [points, faces, light]: [number[], number[], number[]] = [[cx, cy, z], [], [1, 0.93, 0.74]];
  for (let k = 1; k <= RINGS; k++) {
    const t = k / RINGS;
    const warm = 1 - 0.5 * t * t;
    for (const [x, y] of ring) {
      points.push(cx + (x - cx) * t, cy + (y - cy) * t, z);
      light.push(warm, warm * (0.9 - 0.16 * t), warm * (0.66 - 0.3 * t));
    }
  }
  const n = ring.length;
  for (let i = 0; i < n; i++) faces.push(0, 1 + i, 1 + ((i + 1) % n));
  for (let k = 0; k < RINGS - 1; k++) for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [1 + k * n + i, 1 + k * n + ((i + 1) % n), 1 + (k + 1) * n + i, 1 + (k + 1) * n + ((i + 1) % n)];
    faces.push(a, c, b, b, c, d);
  }
  return { points: Float32Array.from(points), faces: Uint32Array.from(faces), glow: Float32Array.from(light) };
}

const TONES: Record<string, string[]> = { "Floresta": ["#10261F", "#1F4A3A", "#3C7A5C", "#8FBF9A", "#FFD877", "#FFE9B0"],
  "Noite azul": ["#0D1730", "#1C3157", "#3B5C8F", "#8FA9CF", "#FFF3C4", "#FFFFFF"],
  "Fundo do mar": ["#07262F", "#0F4C5C", "#1E7F8C", "#7CC4C4", "#D8F5F0", "#FFFFFF"],
  "Pôr do sol": ["#2A1023", "#6B2140", "#B8443F", "#EE9A5A", "#FFE08A", "#FFE9B0"],
  "Galáxia": ["#160F2E", "#33226B", "#6A45B0", "#B79BE0", "#FFE58A", "#FFFFFF"],
  "Deserto": ["#33190C", "#7A3F1C", "#BD7434", "#E8B878", "#FFD25E", "#FFF1D6"],
  "Algodão-doce": ["#7A3B69", "#C25E93", "#EE9DBB", "#FBD3DD", "#FFFFFF", "#FFFFFF"],
  "Preto e branco": ["#111113", "#3A3A40", "#77777F", "#BDBDC4", "#FFFFFF", "#FFFFFF"],
};



export const sceneLamp: StudioModel = {
  label: "Luminária de cena",
  summary: "Paisagem em quatro camadas com luz atrás e o nome na frente: floresta, cidade, mar, espaço e mais.",
  formats: null,
  usesBorder: false,
  styled: false,
  elevation: 0.08,
  azimuth: -0.3,
  canvas: 200,
  presets: {
    size: 90,
    keep: () => false,
    own: [
      { key: "name", label: "Só o nome", objects: ({ text }) => [textAt(LOBSTER, text, 0, -61, fitText(text, 104, 15))] },
      { key: "room", label: "Quarto de", objects: ({ text }) => [textAt(LOBSTER, `Quarto de ${text}`, 0, -61, fitText(`Quarto de ${text}`, 120, 13))] },
      { key: "night", label: "Boa noite", objects: ({ text }) => [textAt(LOBSTER, `Boa noite, ${text}`, 0, -61, fitText(`Boa noite, ${text}`, 124, 13))] },
      { key: "none", label: "Sem nome", objects: () => [] },
    ],
  },
  defaults: { scene: "forest", frame: "arch", gap: 8, box: 22, rim: true, moon: true, lit: true, cable: 7, height: 150, colorA: "#10261F", colorC: "#1F4A3A", colorD: "#3C7A5C", colorE: "#8FBF9A", colorP: "#FFD877", colorB: "#FFE9B0" },
  groups: [
    {
      label: "Cena",
      open: true,
      fields: [
        choice("scene", "Paisagem", Object.fromEntries(Object.entries(SCENES).map(([kind, name]) => [kind, [name, () => union(sceneOf(kind as Scene, "rounded").sheets.slice(1).flat())]])) as Record<string, [string, () => Poly[]]>),
        choice("frame", "Moldura", Object.fromEntries(Object.entries(FRAMES).map(([kind, name]) => [kind, [name, () => frameOf(kind)]])) as Record<string, [string, () => Poly[]]>),
        { kind: "toggle", key: "moon", label: "Lua, sol e estrelas", hint: "Desenhados na folha de luz." },
        { kind: "toggle", key: "lit", label: "Mostrar acesa", hint: "Só na tela." },
      ],
    },
    {
      label: "Cores das camadas",
      open: true,
      fields: [
        moods(["colorA", "colorC", "colorD", "colorE", "colorP", "colorB"], TONES),
        { kind: "color", key: "colorA", label: "Camada da frente", hint: "E a caixa do LED. A mais escura." },
        { kind: "color", key: "colorC", label: "Segunda camada", hint: "Um tom acima da frente." },
        { kind: "color", key: "colorD", label: "Terceira camada", hint: "Mais clara ainda." },
        { kind: "color", key: "colorE", label: "Camada do fundo", hint: "A mais clara dá profundidade." },
        { kind: "color", key: "colorP", label: "Lua e estrelas", hint: "Translúcido ou claro.", when: (params) => on(params, "moon") },
        { kind: "color", key: "colorB", label: "Nome", hint: "O relevo da frente." },
      ],
    },
    {
      label: "Medidas",
      open: true,
      fields: [
        field("height", "Altura", [100, 178, 1]),
        field("gap", "Distância entre camadas", [5, 14, 0.5], "Mais longe, mais sombra e profundidade."),
        field("box", "Fundura da caixa do LED", [14, 40, 1]),
        field("cable", "Passagem do cabo", [3, 14, 0.5]),
      ],
    },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 100 }, objects: [textAt(LOBSTER, text, 0, -61, fitText(text, 104, 15))], border: { enabled: false, width: 1.6 } }),
  printNotes: [
    "Use só fita de LED de 5 V ou 12 V, colada por dentro da caixa. Lâmpada comum esquenta e deforma a peça.",
    "Cada camada é de uma cor só e imprime deitada, sem suporte. A folha de luz pede branco comum ou translúcido.",
    "Os pinos encaixam uma camada na outra: caixa, folha de luz e as quatro cenas, da mais clara para a mais escura. Um pingo de cola em cada pino firma.",
  ],
  build(design, params) {
    const scale = num(params, "height") / H;
    const kind = (String(params.scene) in SCENES ? String(params.scene) : "forest") as Scene;
    const frame = String(params.frame);
    const outline = frameOf(frame);
    const { sheets, lit, dark, lines } = sceneOf(kind, frame);
    const sized = (polys: Poly[]) => transform(polys, scale, 0, 0, 0);
    const [gap, deep, cable] = [num(params, "gap"), num(params, "box"), num(params, "cable")];
    const full = sized(outline);
    const ring = subtract(full, offset(full, -RIM * scale));
    // Os pinos correm no meio da moldura.
    const spots = along(offset(full, (-RIM * scale) / 2)[0].outer, 5).map(({ x, y }): Point => [x, y]);
    const pins = (d: number) => spots.flatMap(([x, y]) => circle(d, x, y));
    const colors: SlabColor[] = ["e", "d", "c", "a"];
    const names = ["Camada do fundo", "Terceira camada", "Segunda camada", "Camada da frente"];
    const drawn = designRegion(design);
    const kept = intersect(drawn, offset(sheets[3], -0.6));
    const face = 1.2;
    const start = deep + face;
    const layers = sheets.map((sheet, i): BuiltObject => {
      const art = unite(sized(sheet), ring);
      const front = i === 3;
      return {
        name: names[i],
        shiftZ: start + i * gap,
        slabs: clean([
          { part: names[i], color: colors[i], region: subtract(offset(art, -0.15), pins(3.7)), z0: 0, z1: 0.4 },
          { part: names[i], color: colors[i], region: subtract(art, pins(3.5)), z0: 0.4, z1: SHEET - 0.6 },
          { part: names[i], color: colors[i], region: subtract(art, [...pins(3.5), ...sized(lines?.[i] ?? [])]), z0: SHEET - 0.6, z1: SHEET },
          { part: names[i], color: colors[i], region: ring, z0: SHEET, z1: gap - 0.6 },
          { part: names[i], color: colors[i], region: offset(ring, front ? -0.4 : 0), z0: gap - 0.6, z1: gap },
          ...(front ? paint("Nome", sized(kept), SHEET, SHEET + 1, { ...design, objects: design.objects.map((object) => ({ ...object, x: object.x * scale, y: object.y * scale, size: object.size * scale })) }) : [{ part: names[i], color: colors[i], region: pins(3.1), z0: gap, z1: gap + 1.5 } as Slab]),
        ]),
      };
    });
    const moon = on(params, "moon") ? sized(subtract(lit, dark ?? [])) : [];
    const shade = sized(dark ?? []);
    const light: Slab[] = [
      { part: "Folha de luz", color: "#FFF4D6", region: subtract(full, pins(3.5)), z0: 0, z1: face - INLAY },
      { part: "Folha de luz", color: "#FFF4D6", region: subtract(subtract(full, pins(3.5)), [...moon, ...shade]), z0: face - INLAY, z1: face },
      { part: "Lua e estrelas", color: "p", region: moon, z0: face - INLAY, z1: face },
      { part: "Sombra", color: "d", region: shade, z0: face - INLAY, z1: face },
    ];
    const low = boundsOf(full)!.minY;
    const wall = subtract(full, offset(full, -2.4));
    const posts = intersect(spots.flatMap(([x, y]) => circle(7.4, x, y)), full);
    const gate = [rect(-cable / 2, low - 1, cable / 2, low + 5)];
    const box: Slab[] = [
      { part: "Caixa do LED", color: "a", region: offset(full, -0.3), z0: 0, z1: 0.4 },
      { part: "Caixa do LED", color: "a", region: full, z0: 0.4, z1: 2 },
      { part: "Caixa do LED", color: "a", region: unite(wall, posts), z0: 2, z1: deep - cable },
      { part: "Caixa do LED", color: "a", region: subtract(unite(wall, posts), gate), z0: deep - cable, z1: deep },
      { part: "Caixa do LED", color: "a", region: pins(3.1), z0: deep, z1: deep + face + 1.5 },
    ];
    const warnings: string[] = [];
    if (area(drawn) - area(kept) > 1) warnings.push("O nome passa do chão da frente e foi cortado. Diminua a letra ou desça no editor.");
    const bounds = boundsOf(full)!;
    const width = bounds.maxX - bounds.minX;
    if (Math.max(width, bounds.maxY - bounds.minY) > 178) warnings.push("Passa de 178 mm: não cabe na mesa das impressoras de 180 mm. Diminua a altura.");
    // De trás para a frente; a primeira peça é a da frente, que leva o nome.
    const ghosts: BuiltObject[] = on(params, "lit") ? [{ name: "Luz", slabs: [{ part: "Luz", color: "#FFFFFF", region: [], z0: 0, z1: 1, shell: () => glowSheet(offset(full, -RIM * scale), 0) }], shiftZ: start + 0.15 }] : [];
    if (ghosts.length) ghosts[0].slabs.push(...clean([{ part: "Lua acesa", color: "p", region: moon, z0: 0.1, z1: 0.3 }, { part: "Sombra", color: "d", region: shade, z0: 0.1, z1: 0.3 }]));
    return {
      objects: [layers[3], layers[2], layers[1], layers[0], { name: "Folha de luz", slabs: clean(light), shiftZ: deep }, { name: "Caixa do LED", slabs: clean(box) }],
      ghosts,
      warnings,
      ground: low,
      size: { width, height: bounds.maxY - bounds.minY, depth: start + gap * 4 },
      flat: [
        { part: "Folha de luz", color: "#FFF4D6", region: outline, z0: 0, z1: 0.5 },
        ...(on(params, "moon") ? [{ part: "Lua", color: "p", region: lit, z0: 0.5, z1: 0.6 } as Slab] : []),
        { part: "Sombra", color: "d", region: dark ?? [], z0: 0.6, z1: 0.7 },
        ...sheets.map((sheet, i): Slab => ({ part: names[i], color: colors[i], region: sheet, z0: 0.7, z1: 0.8 + i / 5 })),
        { part: "Moldura", color: "a", region: subtract(outline, offset(outline, -RIM)), z0: 0.7, z1: 2 },
        ...paint("Nome", kept, 2, 3, design),
      ],
    };
  },
};
