/**
 * Porta-joias em três tipos: gaveteiro, bandeja e caixinha. No gaveteiro o móvel imprime de costas,
 * então portas, arcos e telhado saem sem suporte, e a frente de cada gaveta é uma placa à parte, em cores.
 */
import { carved, SKIN_OPTIONS } from "./carved";
import { designRegion, type Design, type DesignObject, type DesignPreset } from "./design";
import { TAU, type P3 } from "./field";
import { trinketPlan, TRINKET_PLANS, type Spec } from "./forms";
import { area, boundsOf, intersect, normalize, offset, rect, shape, subtract, transform, union, unite, type Point, type Poly, type ShapeKind } from "./geometry";
import { choice, circle, clean, field, fitText, iconAt, INLAY, num, on, paint, patternGroup, patternRegion, PATTERN_DEFAULTS, textAt, type Built, type BuiltObject, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { LOBSTER } from "./models-mug";
import { stitch, type Shell } from "./mug";
import { ornamentArt, ornamentField, ornamentRing, type Ornament } from "./ornaments";

const KINDS = { drawers: "Gaveteiro", box: "Caixinha", tray: "Bandeja" } as const;
/** O nome é desenhado numa faixa deste tamanho; cada tipo leva o desenho para o lugar dele, na escala que couber. */
const STRIP: [number, number] = [96, 26];

// ---- Peças de mostrar e cones ----

/** Sólido de torno em pé: raio e altura de cada anel, de baixo para cima. */
const lathe = (rings: [number, number][], x = 0, y = 0, steps = 64): Shell =>
  stitch(
    rings.map(([r, z]) => Array.from({ length: steps }, (_, i): P3 => [x + Math.cos((i / steps) * TAU) * r, y + Math.sin((i / steps) * TAU) * r, z])),
    false,
  );
/** Argola de arame, centrada num ponto e virada para onde pedirem. */
const band = (radius: number, wire: number, [x, y, z]: P3, lean = 0): Shell =>
  stitch(
    Array.from({ length: 56 }, (_, i) =>
      Array.from({ length: 12 }, (_, j): P3 => {
        const [a, b] = [(i / 56) * TAU, (j / 12) * TAU];
        const [r, h] = [radius + Math.cos(b) * wire, Math.sin(b) * wire];
        const [px, py] = [Math.cos(a) * r, Math.sin(a) * r];
        return [x + px * Math.cos(lean) + h * Math.sin(lean), y + py, z - px * Math.sin(lean) + h * Math.cos(lean)];
      }),
    ),
    true,
  );
const pearl = (r: number, [x, y, z]: P3): Shell => lathe(Array.from({ length: 11 }, (_, i): [number, number] => [Math.max(0.05, Math.sin((i / 10) * Math.PI) * r), z - Math.cos((i / 10) * Math.PI) * r]), x, y, 18);
/** Junta várias malhas numa só. */
function gather(shells: Shell[]): Shell {
  const points: number[] = [];
  const faces: number[] = [];
  for (const shell of shells) {
    const from = points.length / 3;
    for (let i = 0; i < shell.points.length; i++) points.push(shell.points[i]);
    for (let i = 0; i < shell.faces.length; i++) faces.push(shell.faces[i] + from);
  }
  return { points, faces };
}
const jewel = (part: string, color: SlabColor, make: () => Shell): Slab => ({ part, color, region: [], z0: 0, z1: 1, shell: make });
const GOLD = "#D9B04C" as const;
const PEARL = "#C9CDD6" as const;

/** Colar de contas largado em volta de um ponto. */
const necklace = (rx: number, ry: number, z: number, x = 0, y = 0) => () =>
  gather(
    Array.from({ length: 34 }, (_, i) => {
      const a = (i / 34) * TAU;
      const wave = 1 + 0.12 * Math.sin(a * 3);
      return pearl(2.5, [x + Math.cos(a) * rx * wave, y + Math.sin(a) * ry * wave, z]);
    }),
  );

// ---- Gaveteiro ----

const WALL = 3;
const LEGS = 8;
/** Espessura da frente colorida da gaveta. */
const FRONT = 2.8;

const TOPS = { house: "Casinha", arch: "Arco", crown: "Coroa", cat: "Gatinho", cloud: "Nuvem", plain: "Reto" } as const;

interface Top {
  outline: Poly[];
  /** Meio, largura e altura do espaço do nome. */
  y: number;
  wide: number;
  tall: number;
  /** Onde cai a figura pequena, se houver lugar. */
  charm?: [number, number, number];
}
/** O que fica em cima das gavetas, a partir da altura `base`. */
function topOf(kind: string, width: number, base: number): Top {
  const half = width / 2;
  if (kind === "house") {
    const rise = width * 0.46;
    const roof = normalize([[-half - 8, base - 2], [half + 8, base - 2], [half + 8, base + 3], [0, base + rise], [-half - 8, base + 3]]);
    const chimney = rect(half * 0.44, base + rise * 0.3, half * 0.44 + 13, base + rise * 0.86);
    return { outline: offset(offset(unite([roof], [chimney]), -1.6), 1.6), y: base + rise * 0.22, wide: width * 0.7, tall: rise * 0.36, charm: [0, base + rise * 0.62, width * 0.115] };
  }
  if (kind === "arch") {
    const rise = width * 0.34;
    const bow = intersect(transform(circle(1), 1, 0, 0, 0).map((poly) => normalize(poly.outer.map(([x, y]): Point => [x * width, base + y * rise * 2]))), [rect(-half, base, half, base + rise)]);
    return { outline: unite(bow, [rect(-half, base - 2, half, base + 0.2)]), y: base + rise * 0.36, wide: width * 0.76, tall: rise * 0.5, charm: [0, base + rise * 0.76, width * 0.07] };
  }
  if (kind === "crown") {
    const [low, high] = [base + 27, base + 50];
    const points: Point[] = [[-half, base - 2], [half, base - 2]];
    const count = 5;
    for (let i = count - 1; i >= 0; i--) {
      const x = -half + (width * i) / (count - 1);
      const tall = high + (i === 2 ? 8 : i % 2 ? 2 : -2);
      points.push([Math.min(half, Math.max(-half, x)), tall]);
      if (i > 0) points.push([x - width / (count - 1) / 2, low]);
    }
    const balls = Array.from({ length: count }, (_, i) => circle(9, -half + 4.5 + ((width - 9) * i) / (count - 1), high + (i === 2 ? 8 : i % 2 ? 2 : -2))).flat();
    return { outline: offset(offset(unite([normalize(points)], balls), 1.6), -1.6), y: base + 12.5, wide: width - 18, tall: 21, charm: [0, base + 34, 10] };
  }
  if (kind === "cat") {
    const ear = (side: number) => normalize([[side * half, base + 8], [side * half, base + 29], [side * half * 0.94, base + 54], [side * half * 0.34, base + 30]]);
    const head = offset(offset(union([rect(-half, base - 2, half, base + 31), ear(1), ear(-1)]), -3), 3);
    return { outline: unite(offset(offset(union(head), 5), -5), [rect(-half, base - 2, half, base + 8)]), y: base + 15, wide: width - 18, tall: 22 };
  }
  if (kind === "cloud") {
    const puffs = [[-0.36, 11, 0.3], [-0.14, 23, 0.36], [0.14, 20, 0.34], [0.37, 10, 0.27]].flatMap(([x, y, r]) => circle(r * width, x * width, base + y));
    const cloud = intersect(union([...puffs, rect(-half, base - 2, half, base + 12)]), [rect(-half - 12, base - 2, half + 12, base + 200)]);
    return { outline: offset(offset(cloud, 3), -3), y: base + 17, wide: width * 0.76, tall: 24 };
  }
  return { outline: unite(offset([rect(-half + 7, base - 6, half - 7, base + 21)], 7), [rect(-half, base - 2, half, base + 8)]), y: base + 13.5, wide: width - 16, tall: 21 };
}

const PULLS = { heart: "Coração", star: "Estrela", moon: "Lua", flower: "Flor", circle: "Redondo", slot: "Meia-lua" } as const;
/** Vão do dedo na frente da gaveta, em volta do (0, 0). */
const pullShape = (kind: string, size: number): Poly[] =>
  kind === "circle" ? circle(size * 0.9) : kind === "slot" ? intersect(circle(size * 1.5, 0, size * 0.42), [rect(-size, -size, size, size * 0.42)]) : transform(ornamentArt(kind as Ornament), size, 0, 0, 0);

const INSIDES = { none: "Livre", half: "Duas partes", cross: "Quatro partes", rings: "Rolinhos para anel" } as const;

/** Leva o desenho da faixa padrão para o lugar dele na peça. */
const landed = (design: Design, grow: number, y: number): Design => ({ ...design, objects: design.objects.map((object): DesignObject => ({ ...object, x: object.x * grow, y: object.y * grow + y, size: object.size * grow })) });

interface Place {
  y: number;
  grow: number;
}
/** O nome, com contorno, sobre uma face que já existe: relevo de `raise` mm a partir de `z`. */
function lettering(design: Design, params: Params, place: Place, zone: Poly[], z: number) {
  const mine = landed(design, place.grow, place.y);
  const drawn = designRegion(mine);
  const kept = intersect(drawn, zone);
  const wide = num(params, "halo");
  const halo = wide > 0 ? intersect(offset(offset(kept, wide + 1), -1), zone) : [];
  const base = halo.length ? 0.8 : 0;
  return {
    over: unite(kept, halo),
    lost: area(drawn) - area(kept),
    slabs: clean([{ part: "Contorno", color: "e", region: halo, z0: z, z1: z + 0.8 }, ...paint("Nome", kept, z + base, z + base + num(params, "raise"), mine)]),
  };
}

function drawers(design: Design, params: Params): Built {
  const [width, deep, count] = [num(params, "width"), num(params, "depth"), Math.round(num(params, "count"))];
  const high = num(params, "drawer");
  const loose = num(params, "clearance");
  const foot = on(params, "feet") ? LEGS : 0;
  const kind = String(params.top);
  const half = width / 2;
  const roof = foot + WALL + count * (high + WALL);
  const top = topOf(kind, width, roof);

  // ---- Móvel ----
  const holes = Array.from({ length: count }, (_, i) => i).flatMap((i): { x: number; y: number; w: number; row: number }[] => {
    const y = foot + WALL + i * (high + WALL);
    const inner = width - WALL * 2;
    if (i === count - 1 && on(params, "split")) return [-1, 1].map((side) => ({ x: side * (inner + WALL) * 0.25, y, w: (inner - WALL) / 2, row: i }));
    return [{ x: 0, y, w: inner, row: i }];
  });
  const legs = foot ? [-1, 1].map((side) => normalize([[side * (half - 1), foot + 1], [side * (half - 1), 3], [side * (half - 2.4), 0], [side * (half - 11), 0], [side * (half - 13), 2], [side * (half - 22), foot + 1]])) : [];
  const chest = unite([rect(-half, foot, half, roof)], top.outline);
  const silhouette = unite(foot ? unite(chest, offset(offset(unite(chest, legs), 2), -2)) : offset(offset(chest, -1.4), 1.4), legs);
  const mouth = holes.map(({ x, y, w }) => rect(x - w / 2, y, x + w / 2, y + high));
  const body = subtract(silhouette, mouth);

  const crown = subtract(top.outline, [rect(-500, -500, 500, roof + 0.5)]);
  const face = offset(crown, -1.6);
  const grow = Math.min(top.wide / STRIP[0], top.tall / STRIP[1]);
  const words = lettering(design, params, { y: top.y, grow }, offset(crown, -1.2), deep);
  const lined = on(params, "trim");
  const line = lined ? subtract(subtract(offset(crown, -2.2), offset(crown, -3.3)), offset(words.over, 0.7)) : [];
  const charmKind = String(params.charm) as Ornament;
  const charm = top.charm && charmKind !== "none" && charmKind !== "line" ? subtract(intersect(transform(ornamentArt(charmKind), top.charm[2], 0, top.charm[0], top.charm[1]), face), offset(words.over, 0.8)) : [];
  // Orelhinha por dentro, na cor dos enfeites.
  const ears = kind === "cat" ? subtract(offset(intersect(offset(crown, -7), [rect(-500, roof + 30, 500, roof + 80)]), 0.01), offset(line, 0.6)) : [];
  const accents = unite(unite(line, charm), ears);
  const print = patternRegion(subtract(offset(crown, lined ? -4.4 : -1.6), offset(unite(accents, words.over), 0.8)), params, []);

  // O alto do móvel é oco: o vão fecha para a frente a 45 graus, sem suporte.
  const room = subtract(offset(crown, -WALL), []);
  const shut: { z0: number; z1: number; region: Poly[] }[] = [];
  let region = room;
  const step = 0.8;
  let layers = 0;
  while (region.length && layers < 60) {
    region = offset(region, -step);
    if (region.length) shut.push({ z0: 0, z1: 0, region });
    layers++;
  }
  const start = deep - INLAY - 2.4 - shut.length * step;
  const vault = room.length && start > 6;
  const levels: Slab[] = [
    { part: "Móvel", color: "a", region: offset(silhouette, -0.3), z0: 0, z1: 0.4 },
    { part: "Móvel", color: "a", region: silhouette, z0: 0.4, z1: 2.4 },
    ...(vault
      ? [
          { part: "Móvel", color: "a", region: subtract(body, room), z0: 2.4, z1: start } as Slab,
          ...shut.map(({ region: gap }, i): Slab => ({ part: "Móvel", color: "a", region: subtract(body, gap), z0: start + i * step, z1: start + (i + 1) * step })),
          { part: "Móvel", color: "a", region: body, z0: start + shut.length * step, z1: deep - INLAY } as Slab,
        ]
      : [{ part: "Móvel", color: "a", region: body, z0: 2.4, z1: deep - INLAY } as Slab]),
    { part: "Móvel", color: "a", region: subtract(body, [...accents, ...print]), z0: deep - INLAY, z1: deep },
    { part: "Enfeites", color: "c", region: accents, z0: deep - INLAY, z1: deep },
    { part: "Estampa", color: "p", region: print, z0: deep - INLAY, z1: deep },
  ];
  const cabinet = clean([...levels, ...words.slabs]);
  const objects: BuiltObject[] = [{ name: "Móvel", slabs: cabinet }];

  // ---- Gavetas ----
  const thin = 1.8;
  const pull = Math.min(17, high * 0.5);
  const finger = pullShape(String(params.pull), pull);
  const ghosts: BuiltObject[] = [];
  const shown: Slab[] = [];
  const opened = on(params, "open");
  holes.forEach(({ x, y, w, row }, i) => {
    const [wide, tall] = [w - loose * 2, high - loose * 2];
    const long = deep - 2.4 - FRONT - 0.8;
    const out = opened && row === count - 1 && (holes.length === count || x < 0) ? Math.min(52, deep * 0.6) : opened && row === count - 2 ? 14 : 0;
    const name = holes.length > 1 ? ` ${i + 1}` : "";
    // A frente, impressa deitada, é o que aparece: filete, estampa e o vão do dedo.
    const panel = subtract(offset([rect(-wide / 2 + 1.6, -tall / 2 + 1.6, wide / 2 - 1.6, tall / 2 - 1.6)], 1.6), finger);
    const rim = lined ? subtract(subtract(offset([rect(-wide / 2 + 4, -tall / 2 + 4, wide / 2 - 4, tall / 2 - 4)], 0.8), [rect(-wide / 2 + 4.3, -tall / 2 + 4.3, wide / 2 - 4.3, tall / 2 - 4.3)]), offset(finger, 1.2)) : [];
    const lip = subtract(offset(finger, 1.5), finger);
    const marks = unite(rim, lip);
    const sprinkle = patternRegion(subtract([rect(-wide / 2 + 5.4, -tall / 2 + 5.4, wide / 2 - 5.4, tall / 2 - 5.4)], offset(finger, 2.6)), params, []);
    const tint: SlabColor = "d";
    const plate = clean([
      { part: "Frente", color: tint, region: offset(panel, -0.3), z0: 0, z1: 0.4 },
      { part: "Frente", color: tint, region: panel, z0: 0.4, z1: FRONT - INLAY },
      { part: "Frente", color: tint, region: subtract(panel, [...marks, ...sprinkle]), z0: FRONT - INLAY, z1: FRONT },
      { part: "Enfeites", color: "c", region: marks, z0: FRONT - INLAY, z1: FRONT },
      { part: "Estampa", color: "p", region: sprinkle, z0: FRONT - INLAY, z1: FRONT },
    ]);
    const middle = y + high / 2;
    objects.push({ name: `Frente da gaveta${name}`, shiftX: x, shiftZ: deep - FRONT + out, slabs: plate.map((slab) => ({ ...slab, region: transform(slab.region, 1, 0, 0, middle) })) });
    shown.push(...plate.filter((slab) => slab.z1 > FRONT - 0.01).map((slab) => ({ ...slab, region: transform(slab.region, 1, 0, x, middle) })));

    // A caixa da gaveta imprime em pé; o vão do dedo é cortado degrau por degrau na parede da frente.
    const outer = offset([rect(-wide / 2 + 1.2, -long / 2 + 1.2, wide / 2 - 1.2, long / 2 - 1.2)], 1.2);
    const hollow = [rect(-wide / 2 + thin, -long / 2 + thin, wide / 2 - thin, long / 2 - thin)];
    const inside = row === count - 1 ? String(params.inside) : "none";
    const split =
      inside === "half" ? [rect(-0.8, -long / 2 + 1, 0.8, long / 2 - 1)] : inside === "cross" ? unite([rect(-0.8, -long / 2 + 1, 0.8, long / 2 - 1)], [rect(-wide / 2 + 1, -0.8, wide / 2 - 1, 0.8)]) : [];
    const rolls = inside === "rings" ? Array.from({ length: Math.floor((long - 6) / 8.4) }, (_, k, all = Math.floor((long - 6) / 8.4)) => rect(-wide / 2 + 1, (k - (all - 1) / 2) * 8.4 - 2.6, wide / 2 - 1, (k - (all - 1) / 2) * 8.4 + 2.6)) : [];
    const floor = 1.6;
    const box = boundsOf(finger)!;
    const grip = tall / 2 + box.minY - 1.2;
    // Um corte só por altura: o bico de cima do coração não pode nascer no ar.
    const cut = (z: number): Poly[] => {
      const span = boundsOf(intersect(offset(finger, 1.2), [rect(-60, z - tall / 2 - 0.04, 60, z - tall / 2 + 0.04)]));
      return span ? [rect(span.minX, -long / 2 - 1, span.maxX, -long / 2 + thin + 0.1)] : [];
    };
    const ringTop = floor + Math.min(11, tall * 0.42);
    const divideTop = tall - 5;
    const edges = [0, 0.4, floor, ...(rolls.length ? [ringTop] : []), ...(split.length ? [divideTop] : []), tall];
    for (let z = grip; z < Math.min(tall, tall / 2 + box.maxY + 1.4); z += 0.5) edges.push(z);
    const heights = [...new Set(edges.filter((z) => z >= 0 && z <= tall).map((z) => Math.round(z * 100) / 100))].sort((a, b) => a - b);
    const tray = clean(
      heights.slice(1).map((z1, k): Slab => {
        const [z0, m] = [heights[k], (heights[k] + z1) / 2];
        const full = m < 0.4 ? offset(outer, -0.3) : m < floor ? outer : unite(unite(subtract(outer, hollow), m < divideTop ? split : []), m < ringTop ? rolls : []);
        return { part: "Gaveta", color: tint, region: m > floor ? subtract(full, cut(m)) : full, z0, z1 };
      }),
    );
    const lay = { y: y + loose, z: deep - FRONT - long / 2 + out };
    objects.push({ name: `Gaveta${name}`, shiftX: x, lay, slabs: tray });
    if (out > 20) {
      const near = -long / 2 + out / 2 + 2;
      ghosts.push({
        name: "Joias",
        shiftX: x,
        lay,
        slabs: [
          jewel("Inox contas", GOLD, necklace(Math.min(24, wide * 0.27), Math.min(11, out * 0.26), inside === "rings" ? ringTop + 2 : floor + 5, -wide * 0.12, near)),
          jewel("Inox prata", PEARL, () => gather([band(9, 1.1, [wide * 0.3, near + 2, inside === "rings" ? ringTop + 2 : floor + 4], 0.5), band(8, 0.9, [wide * 0.36, near - 5, inside === "rings" ? ringTop + 3 : floor + 5], 0.9)])),
        ],
      });
    }
  });

  const bounds = boundsOf(silhouette)!;
  const back = (slab: Slab): Slab => ({ ...slab, region: transform(slab.region, 1 / grow, 0, 0, -top.y / grow) });
  return {
    objects,
    ghosts,
    warnings: [
      ...(words.lost > 3 ? ["Parte do nome passa do alto do móvel e foi cortada. Diminua ou mude de lugar no editor."] : []),
      ...(on(params, "split") && (width - WALL * 3) / 2 < 40 ? ["As gavetas divididas ficaram estreitas. Alargue o móvel."] : []),
    ],
    ground: 0,
    size: { width: bounds.maxX - bounds.minX, height: bounds.maxY - bounds.minY, depth: deep + num(params, "raise") },
    flat: [...cabinet.filter((slab) => slab.z1 > deep - 0.01), ...shown.map((slab) => ({ ...slab, z0: deep - 1, z1: deep }))].map(back),
  };
}

// ---- Caixinha ----

/** Escala do desenho para encher um espaço. Nome curto cresce mais; o que passa da faixa padrão encolhe. */
function fill(design: Design, wide: number, tall: number): number {
  const box = boundsOf(designRegion(design));
  const reach = box ? Math.max(Math.abs(box.minX), box.maxX) * 2 : 0;
  const high = box ? Math.max(Math.abs(box.minY), box.maxY) * 2 : 0;
  return Math.min(wide / Math.max(58, reach), tall / Math.max(20, high), 1.7);
}

const planOutline = (kind: string, width: number): Poly[] => {
  const radius = trinketPlan(kind, width);
  return [normalize(Array.from({ length: 360 }, (_, i): Point => {
    const t = (i / 360 - 0.5) * TAU;
    return [Math.sin(t) * radius(t), -Math.cos(t) * radius(t)];
  }))];
};

/** Face de cima com nome, filete, enfeites e estampa: a tampa da caixinha e o fundo da bandeja. */
function topFace(design: Design, params: Params, outline: Poly[], z: number, place: Place, avoid: Poly[], colors: { base: SlabColor; part: string }, edge: number): { slabs: Slab[]; lost: number } {
  const free = subtract(outline, avoid);
  const words = lettering(design, params, place, offset(free, -1), z);
  const ringKind = String(params.charm) as Ornament;
  const line = on(params, "trim") ? subtract(offset(outline, -edge), offset(outline, -edge - 1.1)) : [];
  const deco = ringKind === "none" ? [] : ornamentRing(ringKind, offset(outline, -edge - (on(params, "trim") ? 6.4 : 4)), 6, offset(outline, -1));
  const accents = subtract(unite(line, subtract(deco, offset(line, 0.5))), [...offset(words.over, 0.8), ...offset(avoid, 1)]);
  const print = patternRegion(subtract(offset(outline, -edge - (deco.length ? 10.5 : 2.6)), [...offset(accents, 0.8), ...offset(words.over, 0.8), ...offset(avoid, 1)]), params, []);
  return {
    lost: words.lost,
    slabs: clean([
      { part: colors.part, color: colors.base, region: subtract(outline, [...accents, ...print]), z0: z - INLAY, z1: z },
      { part: "Enfeites", color: "c", region: accents, z0: z - INLAY, z1: z },
      { part: "Estampa", color: "p", region: print, z0: z - INLAY, z1: z },
      ...words.slabs,
    ]),
  };
}

const lipDeep = 4.4;
function casket(design: Design, params: Params): Built {
  const [width, tall] = [num(params, "across"), num(params, "tall")];
  const kind = String(params.plan);
  const wall = 2.6;
  const spec: Spec = { plan: kind, width, height: tall, wall, floor: 2, skin: String(params.skin), inside: String(params.inside) };
  const outline = planOutline(kind, width);
  const box = boundsOf(outline)!;
  const lidBase = offset(outline, 1.2);
  const lip = offset(outline, -wall - num(params, "clearance") - 0.1);
  // Da aba para a tampa a beirada abre a 45 graus: imprime de cabeça para cima, sem suporte.
  const slope = 8;
  const run = wall + num(params, "clearance") + 1.3;
  const steps = Array.from({ length: slope }, (_, i): Slab => ({ part: "Tampa", color: "d", region: offset(lip, (run * (i + 1)) / slope), z0: lipDeep + (run * i) / slope, z1: lipDeep + (run * (i + 1)) / slope }));
  const high = lipDeep + run + 2.6;
  const free = box.maxX - box.minX - (params.charm === "none" ? 16 : 30);
  const grow = fill(design, free * (kind === "heart" ? 0.86 : 0.96), (box.maxY - box.minY) * 0.5);
  const y = (box.minY + box.maxY) / 2 + (kind === "heart" ? width * 0.07 : 0);
  const face = topFace(design, params, lidBase, high, { y, grow }, [], { base: "d", part: "Tampa" }, 2.4);
  // Por baixo a tampa é aliviada: a aba é um anel.
  const ring = subtract(lip, offset(lip, -2));
  const lid = clean([
    { part: "Tampa", color: "d", region: offset(ring, -0.2), z0: 0, z1: 0.4 },
    { part: "Tampa", color: "d", region: ring, z0: 0.4, z1: lipDeep },
    ...steps.map((slab) => ({ ...slab, region: subtract(slab.region, offset(lip, -2 - (slab.z0 - lipDeep) * 1.05)) })),
    { part: "Tampa", color: "d", region: lidBase, z0: lipDeep + run, z1: high - INLAY },
    ...face.slabs,
  ]);
  const opened = on(params, "open");
  const seat = tall - lipDeep - run + 1.1;
  const [side, front] = [width * 0.62, box.minY];
  const objects: BuiltObject[] = [
    { name: "Caixinha", lay: { y: 0, z: 0 }, slabs: [carved("Caixinha", "a", "trinket", spec, { cell: 0.8, storeys: 6 })] },
    // Aberta, a tampa aparece encostada na frente da caixinha.
    { name: "Tampa", ...(opened ? { shiftX: side, shiftZ: -front + 9, swing: { y: 0, z: 0, degrees: 24 } } : { lay: { y: seat, z: 0 } }), slabs: opened ? lid.map((slab) => ({ ...slab, region: transform(slab.region, 1, 0, 0, -front + 1.2) })) : lid },
  ];
  const ringed = params.inside === "rings";
  const ghosts: BuiltObject[] = opened
    ? [
        {
          name: "Joias",
          lay: { y: 0, z: 0 },
          slabs: [
            jewel("Inox contas", GOLD, necklace(width * 0.24, width * 0.15, ringed ? 13 : tall * 0.62, -width * 0.08, -width * 0.05)),
            jewel("Inox prata", PEARL, () => gather([band(9, 1.1, [width * 0.2, width * 0.12, tall * 0.7], 1.1), band(8, 0.9, [width * 0.06, width * 0.2, tall * 0.7], 1.2)])),
          ],
        },
      ]
    : [];
  return {
    objects,
    ghosts,
    warnings: face.lost > 3 ? ["Parte do desenho passa da tampa e foi cortada. Diminua ou mude de lugar no editor."] : [],
    ground: 0,
    size: { width: box.maxX - box.minX + 2.4, height: seat + high, depth: box.maxY - box.minY + 2.4 },
    flat: lid.filter((slab) => slab.z1 > high - 0.01).map((slab) => ({ ...slab, region: transform(slab.region, 1 / grow, 0, 0, -y / grow) })),
  };
}

// ---- Bandeja ----

const TRAYS = { heart: "Coração", cloud: "Nuvem", oval: "Oval", scallop: "Flor", cat: "Gatinho", bunny: "Coelho", rounded: "Retangular" } as const;
function trayOutline(kind: string, width: number): Poly[] {
  if (kind === "rounded") return offset([rect(-width / 2 + 14, -width * 0.36 + 14, width / 2 - 14, width * 0.36 - 14)], 14);
  const made = shape(kind as ShapeKind);
  const box = boundsOf(made)!;
  const scale = width / (box.maxX - box.minX);
  return transform(made, scale, 0, (-(box.minX + box.maxX) / 2) * scale, (-(box.minY + box.maxY) / 2) * scale);
}

function tray(design: Design, params: Params): Built {
  const width = num(params, "trayWidth");
  const kind = String(params.shape);
  const outline = offset(offset(trayOutline(kind, width), 2), -2);
  const box = boundsOf(outline)!;
  const [floor, rim, thick] = [3, num(params, "rim"), 3];
  const inner = offset(offset(outline, -thick - 1.5), 1.5);
  const deep = box.maxY - box.minY;
  const span = (y: number) => {
    const row = boundsOf(intersect(inner, [rect(-400, y - 0.5, 400, y + 0.5)]));
    return row ? row.maxX - row.minX : 0;
  };
  // ---- Cones de anel, na fileira mais larga do fundo ----
  const count = Math.round(num(params, "cones"));
  const row = box.minY + deep * (kind === "heart" ? 0.66 : kind === "cat" || kind === "bunny" ? 0.5 : 0.62);
  const gap = Math.min(34, (span(row) - 34) / Math.max(1, count - 1));
  const tallest = num(params, "cone");
  const cones = Array.from({ length: count }, (_, i) => {
    const x = (i - (count - 1) / 2) * gap;
    return { x, y: row, high: tallest * (count > 1 && (i === 0 || i === count - 1) ? 0.8 : 1) };
  });
  const feet = cones.flatMap(({ x, y }) => circle(27, x, y));
  const place = (() => {
    const [low, high] = [box.minY + thick + 3, (count ? row - 15 : box.maxY - thick) - 1];
    // A altura em que a faixa do nome cabe maior.
    let best = { y: (low + high) / 2, grow: 0.2 };
    const edge = params.charm === "none" ? 8 : 24;
    for (let y = low + 5; y < high - 4; y += 1) {
      const room = Math.min(span(y - 7), span(y + 7)) - edge;
      const grow = fill(design, room, 2 * Math.min(y - low, high - y));
      if (grow > best.grow + 0.004) best = { y, grow };
    }
    return best;
  })();
  const face = topFace(design, params, inner, floor, place, feet, { base: "d", part: "Fundo" }, 1.6);
  const slabs = clean([
    { part: "Bandeja", color: "a", region: offset(outline, -0.4), z0: 0, z1: 0.4 },
    { part: "Bandeja", color: "a", region: outline, z0: 0.4, z1: floor - INLAY },
    { part: "Bandeja", color: "a", region: subtract(outline, inner), z0: floor - INLAY, z1: rim - 1.2 },
    ...[0.25, 0.7, 1.3].map((inset, i): Slab => ({ part: "Bandeja", color: "a", region: subtract(offset(outline, -inset), offset(inner, inset * 0.7)), z0: rim - 1.2 + i * 0.4, z1: rim - 0.8 + i * 0.4 })),
    ...face.slabs,
  ]);
  const cone = ({ x, y, high }: { x: number; y: number; high: number }) => {
    const radius = (t: number) => 3.1 + 8.6 * (1 - t) ** 1.15 + 1.8 * Math.max(0, 1 - t * 9) ** 2;
    const sides = Array.from({ length: 25 }, (_, i): [number, number] => [radius(i / 24), floor + (i / 24) * high]);
    const cap = Array.from({ length: 7 }, (_, i): [number, number] => [Math.max(0.3, 3.1 * Math.cos(((i + 1) / 7) * (Math.PI / 2))), floor + high + 3.1 * Math.sin(((i + 1) / 7) * (Math.PI / 2))]);
    return lathe([...sides, ...cap], x, y);
  };
  slabs.push(...cones.map((spot, i): Slab => ({ part: `Cone ${i + 1}`, color: "a", region: circle(26, spot.x, spot.y), z0: floor, z1: floor + spot.high + 3.1, shell: () => cone(spot) })));
  const ghosts: BuiltObject[] = on(params, "open")
    ? [
        {
          name: "Joias",
          lay: { y: 0, z: 0 },
          slabs: [
            jewel("Inox ouro", GOLD, () => gather(cones.flatMap(({ x, y, high }, i) => [band(8.8, 1.1, [x, y, floor + high * 0.38], 0.12 * (i % 2 ? 1 : -1)), ...(i % 2 ? [band(7.4, 0.9, [x, y, floor + high * 0.56], 0.2)] : [])]))),
            jewel("Inox brilho", "#CFE4F2", () => gather(cones.filter((_, i) => i % 2 === 0).map(({ x, y, high }) => pearl(2.6, [x, y - 10.6, floor + high * 0.38 + 0.4])))),
          ],
        },
      ]
    : [];
  const back = (slab: Slab): Slab => ({ ...slab, region: transform(slab.region, 1 / place.grow, 0, 0, -place.y / place.grow) });
  return {
    objects: [{ name: "Bandeja", lay: { y: 0, z: 0 }, slabs }],
    ghosts,
    warnings: [
      ...(face.lost > 3 ? ["Parte do desenho passa do lugar do nome e foi cortada. Diminua ou mude de lugar no editor."] : []),
      ...(count > 1 && gap < 27 ? ["Os cones ficaram juntos demais. Diminua a quantidade ou alargue a bandeja."] : []),
    ],
    ground: 0,
    size: { width: box.maxX - box.minX, height: count ? floor + tallest + 3 : rim, depth: deep },
    flat: [...slabs.filter((slab) => !slab.part.startsWith("Cone") && slab.z1 > floor - 0.01), ...clean([{ part: "Cone", color: "a", region: feet, z0: floor, z1: floor + 1 }])].map(back),
  };
}

// ---- Modelo ----

const is = (...kinds: (keyof typeof KINDS)[]) => (params: Params) => (kinds as string[]).includes(String(params.kind));
const pair = (icon: string, label: string): DesignPreset => ({ key: icon, label, objects: ({ font, text }) => [textAt(font, text, 9, 0, fitText(text, 72, 24)), iconAt(icon, -37, 0, 16)] });
const twin = (icon: string, label: string): DesignPreset => ({ key: `${icon}2`, label, objects: ({ font, text }) => [textAt(font, text, 0, 0, fitText(text, 60, 22)), iconAt(icon, -39, 0, 12, 12), iconAt(icon, 39, 0, 12, -12)] });

export const jewelryBox: StudioModel = {
  label: "Porta-joias",
  summary: "Gaveteiro com telhado, arco, coroa ou orelhas, caixinha de textura com tampa, ou bandeja com cones para anel. Tudo com o nome.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.3,
  azimuth: -0.5,
  canvas: 200,
  maxNames: 2,
  presets: {
    size: 96,
    keep: () => false,
    own: [
      { key: "alone", label: "Só o nome", objects: ({ font, text }) => [textAt(font, text, 0, 0, fitText(text, 90, 26))] },
      pair("heart", "Coração e nome"),
      pair("crown", "Coroa e nome"),
      pair("butterfly", "Borboleta e nome"),
      pair("bow", "Laço e nome"),
      twin("heart", "Entre corações"),
      twin("star", "Entre estrelas"),
      twin("flower", "Entre flores"),
      twin("sparkle", "Entre brilhos"),
    ],
  },
  defaults: {
    kind: "drawers", top: "house", width: 124, depth: 84, count: 3, drawer: 28, split: true, pull: "heart", feet: true,
    plan: "petals", across: 100, tall: 44, skin: "quilted",
    shape: "heart", trayWidth: 150, rim: 12, cones: 3, cone: 46,
    inside: "rings", trim: true, charm: "heart", raise: 1.2, halo: 1.4, clearance: 0.35, open: true,
    ...PATTERN_DEFAULTS,
    colorA: "#F2C9D6", colorB: "#9C3D67", colorC: "#C76A8F", colorD: "#FBF3F1", colorE: "#FFFFFF",
  } as Params,
  groups: [
    {
      label: "Tipo",
      open: true,
      fields: [
        choice("kind", "O que é", KINDS),
        choice("top", "Alto do móvel", Object.fromEntries(Object.entries(TOPS).map(([kind, name]) => [kind, [name, () => unite(topOf(kind, 90, 40).outline, [rect(-45, 0, 45, 40)])]])) as Record<string, [string, () => Poly[]]>, { when: is("drawers") }),
        choice("plan", "Formato", Object.fromEntries(Object.entries(TRINKET_PLANS).map(([kind, name]) => [kind, [name, () => planOutline(kind, 60)]])) as Record<string, [string, () => Poly[]]>, { when: is("box") }),
        choice("shape", "Formato", Object.fromEntries(Object.entries(TRAYS).map(([kind, name]) => [kind, [name, () => trayOutline(kind, 60)]])) as Record<string, [string, () => Poly[]]>, { when: is("tray") }),
        { kind: "skin", key: "skin", label: "Textura da parede", on: "colorA", scale: 4, options: SKIN_OPTIONS, when: is("box") },
        { kind: "toggle", key: "open", label: "Mostrar em uso", hint: "Só na tela: aberto e com joias." },
      ],
    },
    {
      label: "Tamanho",
      open: true,
      fields: [
        field("width", "Largura", [90, 160, 1], undefined, { when: is("drawers") }),
        field("depth", "Fundo", [60, 120, 1], undefined, { when: is("drawers") }),
        field("count", "Fileiras de gaveta", [1, 4, 1], undefined, { unit: "", when: is("drawers") }),
        field("drawer", "Altura da gaveta", [22, 44, 1], undefined, { when: is("drawers") }),
        field("across", "Largura", [70, 150, 1], undefined, { when: is("box") }),
        field("tall", "Altura", [28, 80, 1], undefined, { when: is("box") }),
        field("trayWidth", "Largura", [110, 175, 1], undefined, { when: is("tray") }),
        field("rim", "Altura da borda", [6, 24, 1], undefined, { when: is("tray") }),
        field("cones", "Cones para anel", [0, 4, 1], undefined, { unit: "", when: is("tray") }),
        field("cone", "Altura do cone", [30, 70, 1], undefined, { when: (params) => params.kind === "tray" && num(params, "cones") > 0 }),
      ],
    },
    {
      label: "Detalhes",
      open: true,
      fields: [
        { kind: "toggle", key: "split", label: "Dividir a gaveta de cima em duas", when: is("drawers") },
        choice("pull", "Vão do dedo", Object.fromEntries(Object.entries(PULLS).map(([kind, name]) => [kind, [name, () => pullShape(kind, 1)]])) as Record<string, [string, () => Poly[]]>, { when: is("drawers") }),
        { kind: "toggle", key: "feet", label: "Pezinhos", when: is("drawers") },
        choice("inside", "Por dentro", INSIDES, { hint: "No gaveteiro, vale para a fileira de cima.", when: is("drawers", "box") }),
        ornamentField("charm", "Enfeite"),
        { kind: "toggle", key: "trim", label: "Filetes" },
        field("raise", "Altura do nome", [0.6, 3, 0.2]),
        field("halo", "Contorno do nome", [0, 3, 0.2]),
        field("clearance", "Folga do encaixe", [0.2, 0.7, 0.05], undefined, { when: is("drawers", "box") }),
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        { kind: "color", key: "colorA", label: "Corpo", hint: "O móvel, a caixinha ou a bandeja." },
        { kind: "color", key: "colorD", label: "Gavetas, tampa ou fundo", hint: "A segunda cor da peça." },
        { kind: "color", key: "colorB", label: "Nome e figuras", hint: "O relevo." },
        { kind: "color", key: "colorE", label: "Contorno do nome", hint: "Separa o nome do fundo.", when: (params) => num(params, "halo") > 0 },
        { kind: "color", key: "colorC", label: "Filetes e enfeites", hint: "As linhas e as figuras pequenas." },
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "square", size: 96 }, objects: [textAt(LOBSTER, text, 0, 0, fitText(text, 90, 26))], border: { enabled: false, width: 1.6 } }),
  printNotes: [
    "Imprime sem suporte: o móvel sai de costas, as gavetas em pé e as frentes deitadas.",
    "Cole cada frente na gaveta dela com cola instantânea; o vão do dedo serve de guia.",
    "Camada de 0,16 mm deixa o nome e os filetes mais nítidos.",
    "Um retalho de feltro ou veludo no fundo evita risco nas joias.",
  ],
  build(design, params) {
    // Bandeja se olha de cima; o gaveteiro, de frente.
    if (params.kind === "box") return { ...casket(design, params), view: { key: ":box", elevation: 0.5, azimuth: -0.36 } };
    if (params.kind === "tray") return { ...tray(design, params), view: { key: ":tray", elevation: 0.82, azimuth: -0.3 } };
    return drawers(design, params);
  },
};
