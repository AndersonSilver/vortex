/** Placas de parede: contornos de largura e altura livres e os jeitos de prender na parede. */
import { boundsOf, intersect, mapPoints, normalize, offset, rect, shape, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, type Field, type Params, type Slab, type SlabColor } from "./model-kit";

const mirrored = (right: Point[]): Poly => normalize([...right, ...[...right].reverse().map(([x, y]): Point => [-x, y])]);
const softened = (polys: Poly[], out: number, into = out) => offset(offset(offset(polys, into), -into - out), out);
/** Estica uma forma pronta até a largura e a altura pedidas. */
const stretched = (polys: Poly[], w: number, h: number): Poly[] => {
  const box = boundsOf(polys)!;
  const [cx, cy] = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
  return mapPoints(polys, ([x, y]) => [((x - cx) * w) / (box.maxX - box.minX), ((y - cy) * h) / (box.maxY - box.minY)]);
};

const PLATES = {
  rounded: { label: "Retangular", make: (w: number, h: number) => offset([rect(-w / 2 + 8, -h / 2 + 8, w / 2 - 8, h / 2 - 8)], 8) },
  ticket: {
    label: "Cantos cavados",
    make: (w: number, h: number) => {
      const r = Math.min(w, h) * 0.3;
      const bites = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => circle(r, (x * w) / 2, (y * h) / 2)));
      return softened(subtract([rect(-w / 2, -h / 2, w / 2, h / 2)], bites), 1.2, 0.01);
    },
  },
  colonial: {
    label: "Colonial",
    // Uma onda que sobe até o meio, em cima e embaixo, e ombros arredondados.
    make: (w: number, h: number) => {
      const rise = Math.min(h * 0.17, w * 0.1);
      const half = h / 2 - rise;
      const side = Array.from({ length: 61 }, (_, i): Point => {
        const x = (w / 2) * (i / 60);
        const t = x / (w * 0.36);
        return [x, half + (t < 1 ? rise * (0.5 + 0.5 * Math.cos(t * Math.PI)) : 0)];
      });
      return softened([mirrored([...side, ...[...side].reverse().map(([x, y]): Point => [x, -y])])], 7, 5);
    },
  },
  arch: {
    label: "Arco",
    make: (w: number, h: number) => {
      const rise = h * 0.3;
      const top = Array.from({ length: 49 }, (_, i): Point => {
        const a = ((i / 48) * Math.PI) / 2;
        return [(Math.sin(a) * w) / 2, h / 2 - rise + Math.cos(a) * rise];
      });
      return softened([mirrored([...top, [w / 2, -h / 2]])], 4, 0.01);
    },
  },
  oval: {
    label: "Oval",
    make: (w: number, h: number) =>
      [normalize(Array.from({ length: 160 }, (_, i): Point => {
        const a = (i / 80) * Math.PI;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        return [(Math.sign(c) * Math.abs(c) ** 0.84 * w) / 2, (Math.sign(s) * Math.abs(s) ** 0.84 * h) / 2];
      }))],
  },
  house: {
    label: "Casinha",
    make: (w: number, h: number) => {
      const eave = h * 0.5 - h * 0.34;
      const wall = w / 2 - Math.min(7, w * 0.05);
      const roof = mirrored([[0, h / 2], [w / 2, eave], [w / 2 - 1, eave - 5], [wall, eave - 5], [wall, -h / 2]]);
      return softened([...union([roof, rect(w * 0.22, eave, w * 0.22 + Math.max(9, w * 0.07), h / 2 - 2)])], 2.2, 1);
    },
  },
  cloud: { label: "Nuvem", make: (w: number, h: number) => stretched(shape("cloud"), w, h) },
  arrow: {
    label: "Seta",
    make: (w: number, h: number) => {
      const tip = Math.min(h * 0.5, w * 0.24);
      return softened([normalize([[-w / 2, -h / 2], [w / 2 - tip, -h / 2], [w / 2, 0], [w / 2 - tip, h / 2], [-w / 2, h / 2], [-w / 2 + tip * 0.45, 0]])], 4, 3);
    },
  },
  key: {
    label: "Chave",
    make: (w: number, h: number) => {
      const bow = h;
      const cx = -w / 2 + bow / 2;
      const bar = h * 0.3;
      const teeth = [0.05, 0.13].map((at) => rect(w / 2 - w * at - w * 0.045, -h * 0.46, w / 2 - w * at, 0));
      const body = union([...circle(bow, cx, 0), rect(cx, -bar, w / 2, bar), ...teeth]);
      return subtract(softened(body, 3.5, 6), circle(bow * 0.24, cx - bow * 0.3, 0));
    },
  },
} as const satisfies Record<string, { label: string; make: (w: number, h: number) => Poly[] }>;
export type PlateKind = keyof typeof PLATES;

const made = new Map<string, Poly[]>();
/** O contorno da placa, centrado na mesa. */
export function plateOutline(kind: string, width: number, height: number): Poly[] {
  const id = `${kind}|${width}|${height}`;
  let polys = made.get(id);
  if (!polys) {
    polys = (PLATES[kind as PlateKind] ?? PLATES.rounded).make(width, height);
    if (made.size > 60) made.delete(made.keys().next().value!);
    made.set(id, polys);
  }
  return polys;
}
export const plateField = (kinds: PlateKind[], art: [number, number], key = "plate"): Field =>
  choice(key, "Formato da placa", Object.fromEntries(kinds.map((kind) => [kind, [PLATES[kind].label, () => plateOutline(kind, ...art)]])) as Record<string, [string, () => Poly[]]>);

/** Placa com o pé de elefante descontado e a quina da frente quebrada. */
export function plateSlabs(part: string, color: SlabColor, region: Poly[], top: number, cuts: { region: Poly[]; from: number; to: number }[] = []): Slab[] {
  const levels = [...new Set([0, 0.4, top - 0.8, top - 0.4, top, ...cuts.flatMap(({ from, to }) => [from, to])])].filter((z) => z >= 0 && z <= top).sort((a, b) => a - b);
  return levels.slice(1).map((z1, i) => {
    const middle = (levels[i] + z1) / 2;
    const inset = middle > top - 0.4 ? 0.8 : middle > top - 0.8 ? 0.4 : middle < 0.4 ? 0.3 : 0;
    const gone = cuts.filter(({ from, to }) => middle > from && middle < to).flatMap((cut) => cut.region);
    return { part, color, region: subtract(offset(region, -inset), gone), z0: levels[i], z1 };
  });
}

// ---- Parede ----

export const HANGS = { hidden: "Escondido atrás", front: "Parafuso na frente", none: "Sem furo" } as const;
export const hangField = (hint?: string): Field => choice("hang", "Como prende na parede", HANGS, { hint: hint ?? "Escondido usa dois parafusos de cabeça até 8,5 mm. Sem furo, cole com fita dupla face." });

/** Rasgo de fechadura nas costas: a cabeça entra pela roda e desce pelo trilho. `y` é onde o parafuso fica no fim. */
export function keyholes(spots: Point[], depth: number): { region: Poly[]; from: number; to: number }[] {
  const lip = 1.4;
  const wheel = spots.flatMap(([x, y]) => circle(9.4, x, y - 9));
  const slot = spots.flatMap(([x, y]) => unite([rect(x - 2.3, y - 9, x + 2.3, y)], circle(4.6, x, y)));
  const room = spots.flatMap(([x, y]) => unite([rect(x - 4.7, y - 9, x + 4.7, y)], circle(9.4, x, y)));
  return [
    { region: unite(wheel, slot), from: 0, to: lip },
    { region: unite(wheel, room), from: lip, to: Math.min(depth - 1.2, lip + 2.8) },
  ];
}
/** Furo de parafuso de 4 mm com a cabeça escareada na frente. */
export function screwHoles(spots: Point[], top: number): { region: Poly[]; from: number; to: number }[] {
  const steps = 6;
  return [
    { region: spots.flatMap(([x, y]) => circle(4.6, x, y)), from: 0, to: top },
    ...Array.from({ length: steps }, (_, i) => ({ region: spots.flatMap(([x, y]) => circle(4.6 + (4.4 * (i + 1)) / steps, x, y)), from: top - 2.4 + (2.4 * i) / steps, to: top })),
  ];
}
/** Meia largura da placa numa altura, para o lado pedido. */
export function edgeAt(outline: Poly[], y: number, side: -1 | 1): number {
  const box = boundsOf(intersect(outline, [rect(-400, y - 0.2, 400, y + 0.2)]));
  return box ? (side < 0 ? box.minX : box.maxX) : 0;
}
export const hangCuts = (params: Params, spots: Point[], top: number) => (params.hang === "hidden" ? keyholes(spots, top) : params.hang === "front" ? screwHoles(spots, top) : []);

/** Move uma região. */
export const moved = (polys: Poly[], x: number, y: number) => transform(polys, 1, 0, x, y);
