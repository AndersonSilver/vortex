/**
 * Desenhos feitos por conta, em vez de arquivo: rosa, folha, cenoura. Todos na largura 1, para
 * entrarem no desenho como qualquer objeto.
 */
import { animalDetails, boundsOf, intersect, mapPoints, normalize, offset, shape, strokeLines, subtract, transform, union, unite, type AnimalKind, type Point, type Poly } from "./geometry";

const ball = (x: number, y: number, diameter: number): Poly[] => transform(shape("circle"), diameter, 0, x, y);

/** Põe a figura na largura 1, centrada. Todas as partes levam a mesma conta. */
function unit<T extends string>(whole: Poly[], parts: Record<T, Poly[][]>): Record<T, Poly[][]> {
  const bounds = boundsOf(whole)!;
  const scale = 1 / (bounds.maxX - bounds.minX);
  const [cx, cy] = [(bounds.minX + bounds.maxX) / 2, (bounds.minY + bounds.maxY) / 2];
  const fit = (polys: Poly[]) => mapPoints(polys, ([x, y]) => [(x - cx) * scale, (y - cy) * scale]);
  return Object.fromEntries(Object.entries<Poly[][]>(parts).map(([key, list]) => [key, list.map(fit)])) as Record<T, Poly[][]>;
}

/** Folha com a ponta para cima e o cabo em (x, y). */
export function leaf(x: number, y: number, length: number, rotation: number): Poly[] {
  const wide = length * 1.12;
  const lens = intersect(ball(-wide * 0.3, 0, wide), ball(wide * 0.3, 0, wide));
  const tall = boundsOf(lens)!;
  const angle = (rotation * Math.PI) / 180;
  return transform(lens, length / (tall.maxY - tall.minY), rotation, x - Math.sin(angle) * length * 0.5, y + Math.cos(angle) * length * 0.5);
}

/** Cara de bichinho com olhos, focinho e orelhas vazados, para sair numa cor só. */
export function animalFace(kind: AnimalKind): Poly[] {
  const { inner, face } = animalDetails(kind);
  return subtract(shape(kind), [...inner, ...face]);
}

let roseCache: Record<"rings" | "outline", Poly[][]> | null = null;

/**
 * Rosa vista de cima. `rings` tem quatro voltas de pétalas, da de fora para o miolo, cada uma só
 * com o que aparece; `outline` é a silhueta.
 */
export function rose(): Record<"rings" | "outline", Poly[][]> {
  if (roseCache) return roseCache;
  const turns = [
    { count: 6, at: 30, size: 46, start: 8 },
    { count: 5, at: 18.5, size: 36, start: 40 },
    { count: 4, at: 9.5, size: 26, start: 12 },
    { count: 3, at: 4, size: 14, start: 70 },
  ];
  const petals = turns.map(({ count, at, size, start }) =>
    Array.from({ length: count }, (_, i) => {
      const angle = ((start + (i * 360) / count) * Math.PI) / 180;
      return ball(Math.cos(angle) * at, Math.sin(angle) * at, size);
    }),
  );
  const flat = petals.flatMap((turn, ring) => turn.map((petal) => ({ ring, petal })));
  const gap = 1.7;
  const rings: Poly[][] = [[], [], [], []];
  flat.forEach(({ ring, petal }, i) => {
    // Cada pétala cobre as de baixo; na mesma volta, a última passa por baixo da primeira.
    const count = turns[ring].count;
    const above = flat.filter((other, j) => other.ring > ring || (other.ring === ring && (j - i + count) % count === 1)).map((other) => other.petal);
    rings[ring].push(...offset(subtract(petal, above.flat()), -gap / 2).filter((part) => part.outer.length > 6));
  });
  const outline = union(petals.flat(2));
  roseCache = unit(outline, { rings, outline: [outline] });
  return roseCache;
}

/** Rosa de cabo comprido, só em linhas. Um objeto pronto para a placa de linhas. */
export function roseLines(): Poly[] {
  const { rings, outline } = rose();
  const width = 2.6;
  const place = (polys: Poly[]) => transform(polys, 62, 0, 0, 44);
  const flower = subtract(offset(place(outline[0]), width / 2), offset(place(rings.flat()), -0.35));
  const stem: Point[] = Array.from({ length: 25 }, (_, i) => {
    const t = i / 24;
    return [Math.sin(t * Math.PI) * 5, 15 - t * 92];
  });
  const outlineOf = (polys: Poly[]) => subtract(offset(polys, width / 2), offset(polys, -width / 2));
  const leaves = [leaf(4, -22, 38, -58), leaf(5, -34, 36, 56)];
  const veins = strokeLines([[[5, -23], [26, -8]], [[4, -35], [-16, -21]]], width * 0.8);
  const drawn = unite(flower, [...strokeLines([stem], width * 1.2), ...leaves.flatMap(outlineOf), ...veins]);
  const bounds = boundsOf(drawn)!;
  const scale = 1 / (bounds.maxX - bounds.minX);
  return mapPoints(drawn, ([x, y]) => [(x - (bounds.minX + bounds.maxX) / 2) * scale, (y - (bounds.minY + bounds.maxY) / 2) * scale]);
}

let carrotCache: Record<"body" | "leaves" | "marks", Poly[][]> | null = null;

/** Cenoura em pé: corpo, ramas e riscos. */
export function carrot(): Record<"body" | "leaves" | "marks", Poly[][]> {
  if (carrotCache) return carrotCache;
  const half: Point[] = [[0, 62], [16, 61], [27, 55], [31, 44], [30, 26], [25, 0], [18, -28], [10, -54], [4, -66], [0, -69]];
  // Cortar os cantos três vezes seguidas deixa o contorno curvo.
  let ring: Point[] = [...half, ...half.slice(1, -1).map(([x, y]) => [-x, y] as Point).reverse()];
  for (let turn = 0; turn < 3; turn++) {
    ring = ring.flatMap(([x, y], i) => {
      const [nx, ny] = ring[(i + 1) % ring.length];
      return [[x * 0.75 + nx * 0.25, y * 0.75 + ny * 0.25], [x * 0.25 + nx * 0.75, y * 0.25 + ny * 0.75]] as Point[];
    });
  }
  const body = [normalize(ring)];
  const leaves = union([leaf(0, 54, 40, 0), leaf(3, 55, 34, -38), leaf(-3, 55, 34, 38)].flat());
  const marks = intersect(
    strokeLines([[[-34, 40], [-18, 38]], [[34, 26], [20, 24]], [[-30, -14], [-13, -16]], [[28, -30], [10, -32]]], 2.6),
    offset(body, -0.5),
  );
  carrotCache = unit(union([...body, ...leaves]), { body: [body], leaves: [subtract(leaves, body)], marks: [marks] });
  return carrotCache;
}
