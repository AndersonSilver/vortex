/**
 * Corta uma malha por planos retos e devolve pedaços fechados, com furo para pino nos dois lados de
 * cada corte. O corte trabalha com o número dos pontos, não com a posição deles: o contorno da tampa
 * usa os mesmos pontos da parede, e por isso o pedaço sai fechado sempre que a malha entrou fechada.
 */
import { ShapeUtils, Vector2 } from "three";
import { boundsOf, insidePoly, intersect, offset, rect, signedArea, subtract, union, type Point, type Poly, type Ring } from "../geometry";
import { extent, looseEdges, rest, type Solid } from "./mesh-file";
import { groups, type Axis } from "./mesh-measure";

export interface PinRule {
  /** Medida do pino. O furo sai com `gap` a mais. */
  diameter: number;
  gap: number;
  /** Quanto o pino entra em cada lado. */
  depth: number;
}

/** Onde cortar em cada eixo, em mm, com o meio da peça em x = y = 0 e a mesa em z = 0. */
export type Cuts = [number[], number[], number[]];

export interface CutPart {
  solid: Solid;
  /** Em que casa da divisão o pedaço está: coluna, fileira e andar. */
  place: [number, number, number];
}

export interface CutResult {
  parts: CutPart[];
  pins: number;
  /** Cortes que ficaram sem pino por falta de lugar. */
  bare: number;
  /** Arestas abertas antes e depois. Zero nos dois é o que se quer. */
  openBefore: number;
  openAfter: number;
}

/** Parede que sobra em volta do furo do pino. */
const WALL = 1.8;
const SIDES = 28;

interface Segments {
  /** Pontos novos, em cima do plano: x, y, z. Vêm depois dos da malha. */
  added: number[];
  /** De um ponto novo ao outro, no sentido do contorno visto do lado de fora do pedaço de baixo. */
  next: Map<number, number[]>;
}

/** O plano não pode passar por cima de um ponto: anda uns milésimos até ficar livre. */
function clearPlane(points: ArrayLike<number>, axis: Axis, at: number): number {
  const near: number[] = [];
  for (let i = axis; i < points.length; i += 3) if (Math.abs(points[i] - at) < 0.05) near.push(points[i]);
  for (let step = 0; step < 400; step++) {
    const plane = at + (step % 2 ? 1 : -1) * Math.ceil(step / 2) * 1.7e-4;
    if (near.every((value) => Math.abs(value - plane) > 6e-5)) return plane;
  }
  return at;
}

/** Passa por todos os triângulos: entrega os inteiros e os pedaços dos cortados, e guarda o contorno. */
function cross({ points, faces }: Solid, axis: Axis, plane: number, emit?: (above: boolean, a: number, b: number, c: number, face: number) => void): Segments {
  const total = points.length / 3;
  const added: number[] = [];
  const made = new Map<number, number>();
  const next: Segments["next"] = new Map();
  const over = (at: number) => points[at * 3 + axis] > plane;
  const between = (a: number, b: number) => {
    const [low, high] = a < b ? [a, b] : [b, a];
    const key = low * total + high;
    let index = made.get(key);
    if (index === undefined) {
      const t = (plane - points[low * 3 + axis]) / (points[high * 3 + axis] - points[low * 3 + axis]);
      for (let k = 0; k < 3; k++) added.push(k === axis ? plane : points[low * 3 + k] + (points[high * 3 + k] - points[low * 3 + k]) * t);
      index = total + added.length / 3 - 1;
      made.set(key, index);
    }
    return index;
  };
  for (let i = 0; i < faces.length; i += 3) {
    let [a, b, c] = [faces[i], faces[i + 1], faces[i + 2]];
    const [oa, ob, oc] = [over(a), over(b), over(c)];
    if (oa === ob && ob === oc) {
      emit?.(oa, a, b, c, i / 3);
      continue;
    }
    // `a` fica sozinho de um lado.
    if (oa === oc) [a, b, c] = [b, c, a];
    else if (oa === ob) [a, b, c] = [c, a, b];
    const alone = over(a);
    const [p, q] = [between(a, b), between(a, c)];
    emit?.(alone, a, p, q, i / 3);
    emit?.(!alone, p, b, c, i / 3);
    emit?.(!alone, p, c, q, i / 3);
    const [from, to] = alone ? [p, q] : [q, p];
    const known = next.get(from);
    if (known) known.push(to);
    else next.set(from, [to]);
  }
  return { added, next };
}

/** Emenda os trechos em voltas fechadas. */
function loopsOf(next: Segments["next"]): number[][] {
  const loops: number[][] = [];
  for (const start of next.keys()) {
    while (next.get(start)?.length) {
      const loop: number[] = [];
      for (let at: number | undefined = start; at !== undefined; ) {
        const to: number | undefined = next.get(at)?.pop();
        if (to === undefined) break;
        loop.push(at);
        if (to === start) break;
        at = to;
      }
      if (loop.length >= 3) loops.push(loop);
    }
  }
  return loops;
}

/** A peça vista em fatia, na altura dada do eixo. */
export function outlineAt(solid: Solid, axis: Axis, at: number): Poly[] {
  const total = solid.points.length / 3;
  const { added, next } = cross(solid, axis, clearPlane(solid.points, axis, at));
  const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
  const flat = (index: number): Point => [added[(index - total) * 3 + u], added[(index - total) * 3 + v]];
  return union(loopsOf(next).map((loop) => ({ outer: loop.map(flat), holes: [] })));
}

/**
 * Tampa um contorno com furos; o contorno vem no sentido anti-horário e os furos, no horário. A triangulação da biblioteca pula ponto que fica no meio de um trecho
 * reto; aqui o triângulo que pulou é aberto em leque nesses pontos, para a tampa casar com a parede.
 */
export function cap(outer: number[], holes: number[][], flat: (index: number) => Point): number[] {
  const rings = [outer, ...holes].map((ring) => {
    // A biblioteca joga fora o último ponto quando ele repete o primeiro.
    const start = ring.findIndex((at, i) => {
      const [a, b] = [flat(at), flat(ring[(i + ring.length - 1) % ring.length])];
      return Math.abs(a[0] - b[0]) > 1e-9 || Math.abs(a[1] - b[1]) > 1e-9;
    });
    return start > 0 ? [...ring.slice(start), ...ring.slice(0, start)] : ring;
  });
  const all = rings.flat();
  const after = new Int32Array(all.length);
  let from = 0;
  for (const ring of rings) {
    ring.forEach((_, i) => (after[from + i] = from + ((i + 1) % ring.length)));
    from += ring.length;
  }
  for (const angle of [0, 0.37, 0.91, 1.31, 2.2]) {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const turned = rings.map((ring) => ring.map((at) => new Vector2(flat(at)[0] * cos - flat(at)[1] * sin, flat(at)[0] * sin + flat(at)[1] * cos)));
    const triangles = ShapeUtils.triangulateShape(turned[0], turned.slice(1)) as [number, number, number][];
    const spots = turned.flat();
    if (spots.length !== all.length) continue;
    const twice = triangles.reduce((sum, [a, b, c]) => sum + (spots[b].x - spots[a].x) * (spots[c].y - spots[a].y) - (spots[b].y - spots[a].y) * (spots[c].x - spots[a].x), 0);
    if (twice < 0) for (const triangle of triangles) triangle.reverse();
    const closed = mend(triangles, after);
    if (closed) return closed.flatMap((triangle) => triangle.map((at) => all[at]));
  }
  // Contorno que se cruza: um leque por volta fecha a malha mesmo assim.
  return rings.flatMap((ring) => ring.slice(1, -1).flatMap((at, i) => [ring[0], at, ring[i + 2]]));
}

function mend(triangles: [number, number, number][], after: Int32Array): [number, number, number][] | null {
  const count = after.length;
  const out = [...triangles];
  const owner = new Map<number, number>();
  const note = (index: number) => out[index].forEach((a, k) => owner.set(a * count + out[index][(k + 1) % 3], index));
  out.forEach((_, index) => note(index));
  if (owner.size !== out.length * 3) return null;
  for (const key of [...owner.keys()]) {
    const [a, b] = [Math.floor(key / count), key % count];
    if (owner.has(b * count + a) || after[a] === b) continue;
    const index = owner.get(key)!;
    // Aresta de fora que não é do contorno: entre as pontas dela há pontos pulados.
    const path = [a];
    while (path[path.length - 1] !== b) {
      path.push(after[path[path.length - 1]]);
      if (path.length > count) return null;
    }
    const triangle = out[index];
    const apex = triangle.find((at, k) => triangle[(k + 1) % 3] === a);
    if (apex === undefined || path.includes(apex)) return null;
    owner.delete(key);
    path.slice(1).forEach((to, i) => {
      const at = i === 0 ? index : out.length;
      out[at] = [path[i], to, apex];
      note(at);
    });
  }
  if (owner.size !== out.length * 3) return null;
  for (let a = 0; a < count; a++) if (!owner.has(a * count + after[a])) return null;
  for (const key of owner.keys()) {
    const [a, b] = [Math.floor(key / count), key % count];
    if (!owner.has(b * count + a) && after[a] !== b) return null;
  }
  return out;
}

/** Fica com os triângulos dados e só os pontos que eles usam. */
function keep(points: ArrayLike<number>, faces: number[]): Solid {
  const place = new Map<number, number>();
  const own: number[] = [];
  const index = new Uint32Array(faces.length);
  faces.forEach((at, i) => {
    let to = place.get(at);
    if (to === undefined) {
      to = own.length / 3;
      place.set(at, to);
      own.push(points[at * 3], points[at * 3 + 1], points[at * 3 + 2]);
    }
    index[i] = to;
  });
  return { points: new Float32Array(own), faces: index };
}

/** Onde os pinos cabem inteiros, dos dois lados do corte. */
function pinSpots(solid: Solid, axis: Axis, plane: number, rule: PinRule, others: Cuts): Point[] {
  const radius = (rule.diameter + rule.gap) / 2;
  const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
  let free: Poly[] | null = null;
  for (const step of [0, -0.5, 0.5, -1, 1]) {
    const here = offset(outlineAt(solid, axis, plane + step * (rule.depth + 1.2)), -(radius + WALL));
    free = free ? intersect(free, here) : here;
    if (!free.length) return [];
  }
  const FAR = 5000;
  const strips = [
    ...others[u].map((at) => rect(at - radius - WALL, -FAR, at + radius + WALL, FAR)),
    ...others[v].map((at) => rect(-FAR, at - radius - WALL, FAR, at + radius + WALL)),
  ];
  const spots: Point[] = [];
  for (const poly of strips.length ? subtract(free!, strips) : free!) {
    const box = boundsOf([poly])!;
    const [wide, tall] = [box.maxX - box.minX, box.maxY - box.minY];
    const step = Math.max(0.6, Math.max(wide, tall) / 48);
    const grid: Point[] = [];
    for (let x = box.minX + step / 2; x < box.maxX; x += step) for (let y = box.minY + step / 2; y < box.maxY; y += step) if (insidePoly([x, y], poly)) grid.push([x, y]);
    if (!grid.length) continue;
    const middle = grid.reduce(([a, b], [x, y]) => [a + x / grid.length, b + y / grid.length] as Point, [0, 0] as Point);
    const apart = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const long = Math.max(wide, tall);
    const want = long < rule.diameter * 4 ? 1 : Math.min(wide, tall) > 45 ? 4 : 2;
    const pick = (score: (point: Point) => number) => grid.reduce((best, point) => (score(point) > score(best) ? point : best));
    const own: Point[] = [want === 1 ? pick((point) => -apart(point, middle)) : pick((point) => apart(point, middle))];
    while (own.length < want) {
      const score = (point: Point) => Math.min(...own.map((other) => apart(point, other)));
      const best = pick(score);
      if (score(best) < rule.diameter * 2.5) break;
      own.push(best);
    }
    spots.push(...own);
  }
  return spots.slice(0, 16);
}

/** Um corte: o que fica abaixo e o que fica acima do plano, os dois já tampados. */
function halve(solid: Solid, axis: Axis, at: number, rule: PinRule | null, others: Cuts, trail?: number[]): { below: Solid | null; above: Solid | null; pins: number; met: boolean } {
  const plane = clearPlane(solid.points, axis, at);
  const [under, over]: [number[], number[]] = [[], []];
  const { added, next } = cross(solid, axis, plane, (above, a, b, c, face) => {
    (above ? over : under).push(a, b, c);
    if (above) trail?.push(face);
  });
  // Nada cruza o plano: cada corpo solto fica inteiro no lado dele.
  if (!added.length) return { below: under.length ? keep(solid.points, under) : null, above: over.length ? keep(solid.points, over) : null, pins: 0, met: false };
  const total = solid.points.length / 3;
  const extra = added;
  const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
  const flat = (index: number): Point => [extra[(index - total) * 3 + u], extra[(index - total) * 3 + v]];
  const add = ([x, y]: Point, height: number) => {
    const point = [0, 0, 0];
    [point[axis], point[u], point[v]] = [height, x, y];
    extra.push(...point);
    return total + extra.length / 3 - 1;
  };

  const outers: { loop: number[]; ring: Ring; area: number; holes: number[][] }[] = [];
  const inner: { loop: number[]; ring: Ring }[] = [];
  const adrift: number[][] = [];
  for (const loop of loopsOf(next)) {
    const ring = loop.map(flat);
    const area = signedArea(ring);
    if (Math.abs(area) < 1e-7) adrift.push(loop);
    else if (area > 0) outers.push({ loop, ring, area, holes: [] });
    else inner.push({ loop, ring });
  }
  outers.sort((a, b) => a.area - b.area);
  for (const { loop, ring } of inner) {
    const home = outers.find((outer) => insidePoly(ring[0], { outer: outer.ring, holes: [] }));
    if (home) home.holes.push(loop);
    else adrift.push(loop);
  }

  let pins = 0;
  if (rule) {
    const radius = (rule.diameter + rule.gap) / 2;
    for (const spot of pinSpots(solid, axis, plane, rule, others)) {
      const home = outers.find((outer) => insidePoly(spot, { outer: outer.ring, holes: outer.holes.map((loop) => loop.map(flat)) }));
      if (!home) continue;
      // No sentido de furo: ao contrário do contorno.
      const circle = Array.from({ length: SIDES }, (_, i): Point => [spot[0] + radius * Math.cos((-i / SIDES) * Math.PI * 2), spot[1] + radius * Math.sin((-i / SIDES) * Math.PI * 2)]);
      const mouth = circle.map((point) => add(point, plane));
      home.holes.push(mouth);
      for (const [faces, way] of [[under, -1], [over, 1]] as const) {
        const deep = plane + way * rule.depth;
        const floor = circle.map((point) => add(point, deep));
        const center = add(spot, deep);
        for (let i = 0; i < SIDES; i++) {
          const j = (i + 1) % SIDES;
          if (way < 0) faces.push(mouth[j], mouth[i], floor[i], mouth[j], floor[i], floor[j], floor[j], floor[i], center);
          else faces.push(mouth[i], mouth[j], floor[j], mouth[i], floor[j], floor[i], floor[i], floor[j], center);
        }
      }
      pins++;
    }
  }

  const lid = [...outers.flatMap(({ loop, holes }) => cap(loop, holes, flat)), ...adrift.flatMap((loop) => loop.slice(1, -1).flatMap((point, i) => [loop[0], point, loop[i + 2]]))];
  for (let i = 0; i < lid.length; i += 3) {
    under.push(lid[i], lid[i + 1], lid[i + 2]);
    over.push(lid[i], lid[i + 2], lid[i + 1]);
  }
  const points = new Float64Array(solid.points.length + extra.length);
  points.set(solid.points);
  points.set(extra, solid.points.length);
  return { below: under.length ? keep(points, under) : null, above: over.length ? keep(points, over) : null, pins, met: true };
}

/** Tira o que está abaixo de `at` e fecha o corte. `from` diz de que triângulo veio cada um, ou -1 na tampa nova. */
export function shave(solid: Solid, at: number): { solid: Solid; from: Int32Array } | null {
  const trail: number[] = [];
  const { above } = halve(solid, 2, at, null, [[], [], []], trail);
  return above && { solid: above, from: Int32Array.from({ length: above.faces.length / 3 }, (_, face) => trail[face] ?? -1) };
}

/** Separa o que não se toca. Casca dentro de casca (peça oca) continua junto. */
function pieces(solid: Solid): Solid[] {
  const kin = groups(solid.points.length / 3, solid.faces, 3);
  const bodies = new Map<number, { faces: number[]; min: number[]; max: number[] }>();
  for (let i = 0; i < solid.faces.length; i += 3) {
    const root = kin[solid.faces[i]];
    let body = bodies.get(root);
    if (!body) bodies.set(root, (body = { faces: [], min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }));
    for (let k = 0; k < 3; k++) {
      const at = solid.faces[i + k];
      body.faces.push(at);
      for (let d = 0; d < 3; d++) {
        body.min[d] = Math.min(body.min[d], solid.points[at * 3 + d]);
        body.max[d] = Math.max(body.max[d], solid.points[at * 3 + d]);
      }
    }
  }
  const out: { faces: number[]; min: number[]; max: number[] }[] = [];
  for (let body of [...bodies.values()]) {
    for (let i = 0; i < out.length; ) {
      const other = out[i];
      if ([0, 1, 2].every((d) => body.min[d] < other.max[d] && other.min[d] < body.max[d])) {
        body = { faces: other.faces.concat(body.faces), min: body.min.map((value, d) => Math.min(value, other.min[d])), max: body.max.map((value, d) => Math.max(value, other.max[d])) };
        out.splice(i, 1);
        i = 0;
      } else i++;
    }
    out.push(body);
  }
  return out.map(({ faces }) => keep(solid.points, faces));
}

export function cutMesh(solid: Solid, cuts: Cuts, rule: PinRule | null): CutResult {
  let parts: CutPart[] = [{ solid, place: [0, 0, 0] }];
  let [pins, bare] = [0, 0];
  for (const axis of [0, 1, 2] as Axis[]) {
    const planes = [...cuts[axis]].sort((a, b) => a - b);
    // O pino não pode chegar ao corte vizinho.
    const depth = rule && planes.reduce((least, at, i) => (i ? Math.min(least, (at - planes[i - 1]) / 2 - 2) : least), rule.depth);
    const own = rule && depth! >= 3 ? { ...rule, depth: depth! } : null;
    planes.forEach((at, index) => {
      const next: CutPart[] = [];
      for (const part of parts) {
        if (part.place[axis] !== index) {
          next.push(part);
          continue;
        }
        const { below, above, pins: made, met } = halve(part.solid, axis, at, own, cuts);
        pins += made;
        if (met && !made) bare++;
        if (below) next.push({ solid: below, place: part.place });
        if (above) next.push({ solid: above, place: part.place.map((value, k) => (k === axis ? value + 1 : value)) as CutPart["place"] });
      }
      parts = next;
    });
  }
  const split = parts.flatMap((part) => pieces(part.solid).map((own) => ({ solid: own, place: part.place })));
  return { parts: split, pins, bare, openBefore: looseEdges(solid).length / 2, openAfter: split.reduce((sum, part) => sum + looseEdges(part.solid).length / 2, 0) };
}

/** Cortes iguais, em número suficiente para cada pedaço caber na mesa. */
export function evenCuts(solid: Solid, room: [number, number, number], least: [number, number, number] = [1, 1, 1]): Cuts {
  const { min, max } = extent(solid.points);
  return [0, 1, 2].map((k) => {
    const size = max[k] - min[k];
    const count = Math.max(least[k], Math.ceil(size / room[k] - 1e-6));
    return Array.from({ length: count - 1 }, (_, i) => Math.round((min[k] + (size * (i + 1)) / count) * 100) / 100);
  }) as Cuts;
}

/** Os pinos, deitados lado a lado: assim as camadas correm no comprimento e ele não parte. */
export function pinSheet(count: number, { diameter, depth }: PinRule): Solid {
  const radius = diameter / 2;
  const length = depth * 2 - 1;
  const points: number[] = [];
  const faces: number[] = [];
  const columns = Math.max(1, Math.min(count, Math.floor(150 / (length + 4))));
  const flat = -radius * 0.82;
  for (let n = 0; n < count; n++) {
    const [x0, y0] = [(n % columns) * (length + 4), Math.floor(n / columns) * (diameter + 4)];
    const first = points.length / 3;
    for (const [x, scale] of [[0, 0.74], [0.9, 1], [length - 0.9, 1], [length, 0.74]]) {
      for (let i = 0; i < SIDES; i++) {
        const angle = (i / SIDES) * Math.PI * 2;
        // Achatado embaixo, para firmar na mesa. A ponta afina só para cima e para os lados.
        points.push(x0 + x, y0 + Math.cos(angle) * radius * scale, Math.max(flat, Math.sin(angle) * radius * (Math.sin(angle) > 0 ? scale : 1)) - flat);
      }
    }
    for (let ring = 0; ring < 3; ring++) {
      for (let i = 0; i < SIDES; i++) {
        const [a, b] = [first + ring * SIDES + i, first + ring * SIDES + ((i + 1) % SIDES)];
        faces.push(a, b, b + SIDES, a, b + SIDES, a + SIDES);
      }
    }
    for (let i = 1; i < SIDES - 1; i++) {
      faces.push(first, first + i + 1, first + i);
      const last = first + SIDES * 3;
      faces.push(last, last + i, last + i + 1);
    }
  }
  return rest({ points: new Float32Array(points), faces: new Uint32Array(faces) });
}
