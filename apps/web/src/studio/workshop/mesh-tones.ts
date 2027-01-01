/**
 * Separa as cores da textura em filamentos. Acha as tintas que a peça tem de verdade, sem contar a sombra e o brilho que o
 * gerador pinta junto, e recorta a divisa entre duas delas onde a textura muda, e não na aresta do triângulo. Ficam todas,
 * ou só as que a pessoa escolher: cada uma das outras vai inteira para a mais parecida.
 */
import type { Solid } from "./mesh-file";
import type { Skin } from "./mesh-glb";
import { level } from "./mesh-flats";
import { MOST_INKS } from "./mesh-ink";
import { depthOf, facesIn, lengthOf, merge, regionsOf, rimOf, skyIn, type Faces, type Regions } from "./mesh-regions";
import { repaint } from "./cut-colors";
import type { Cell, Point } from "./paint-tree";
import { apart, gap, toned, wakeOf, type Tone } from "./tone-space";

/** Uma cor da peça: a que aparece onde a luz bate, e quanto da superfície ela cobre. */
export interface Kind {
  hex: string;
  share: number;
}
export interface Tones {
  /** As cores que ficaram, da que cobre mais para a que cobre menos. */
  hexes: string[];
  cells: Cell[];
  /** Todas as cores da peça, e quais delas ficaram. */
  kinds: Kind[];
  keep: number[];
}
/** A peça com todas as cores dela: o que não muda com as cores pedidas. */
export interface Swatch {
  kinds: Kind[];
  tones: Tone[];
  /** Quanto cada uma aparece: o fundo da boca cobre muito e quase ninguém vê. */
  seen: number[];
  cells: Cell[];
}

/** Malha com menos triângulos que isto é lida em pedaços menores: um triângulo grande pode ter um desenho inteiro dentro dele. */
const FINE_FACES = 300_000;
/** Duas regiões mais próximas que isto são a mesma tinta. */
const SAME_INK = 0.028;
/** Quanto pesa a distância entre duas regiões sem cor: o branco do olho combina com o do outro olho antes de combinar com o da base. */
const AWAY = 0.02;
/** Quanto a área conta para uma cor ficar: detalhe pequeno de cor bem diferente ainda ganha de área grande quase igual. */
const WEIGHT = 0.4;
/** Quanto vale a linha da divisa ser curta, e o pulo de cor abaixo do qual ela vale mais. */
const LINE = 1.3;
const SOFT_LINE = 0.1;
/** O pedaço mais fino do contorno, em relação ao lado maior, e quanto a textura decide dentro do triângulo. */
const FINEST = 1 / 800;
const TRUST = 0.6;

/** Parte cada triângulo em quatro, sem abrir a malha. A textura acompanha. */
function finer({ points, faces, kept }: Solid, skin: Skin): [Solid, Skin] {
  const corners = Array.from(points);
  const middles = new Map<number, number>();
  const many = points.length / 3;
  const middle = (a: number, b: number) => {
    const key = a < b ? a * many + b : b * many + a;
    let at = middles.get(key);
    if (at === undefined) {
      middles.set(key, (at = corners.length / 3));
      for (let k = 0; k < 3; k++) corners.push((points[a * 3 + k] + points[b * 3 + k]) / 2);
    }
    return at;
  };
  const small = new Uint32Array(faces.length * 4);
  for (let face = 0; face < faces.length / 3; face++) {
    const [a, b, c] = [faces[face * 3], faces[face * 3 + 1], faces[face * 3 + 2]];
    const [m, n, o] = [middle(a, b), middle(b, c), middle(c, a)];
    // Na ordem em que `parts` guarda os quatro.
    small.set([m, n, o, n, c, o, m, b, n, a, m, o], face * 12);
  }
  const inner: Skin = (row, u, v, w, into) => {
    const face = row >> 2;
    const whole = kept ? kept[face] : face;
    if ((row & 3) === 0) skin(whole, (u + w) / 2, (u + v) / 2, (v + w) / 2, into);
    else if ((row & 3) === 1) skin(whole, w / 2, u / 2, v + (u + w) / 2, into);
    else if ((row & 3) === 2) skin(whole, u / 2, v + (u + w) / 2, w / 2, into);
    else skin(whole, u + (v + w) / 2, v / 2, w / 2, into);
  };
  return [{ points: Float32Array.from(corners), faces: small }, inner];
}
/** O contrário: os quatro pedaços voltam a ser um triângulo cortado. */
const coarser = (cells: Cell[]): Cell[] =>
  Array.from({ length: cells.length / 4 }, (_, face) => fold(3, cells.slice(face * 4, face * 4 + 4)));
const fold = (code: number, kids: Cell[]): Cell => (typeof kids[0] === "number" && kids.every((kid) => kid === kids[0]) ? kids[0] : { code, kids });

/** O que está sendo feito: lendo a textura, separando a sombra da tinta, ou desenhando as divisas, já com as cores achadas. */
export interface Step {
  name: "read" | "shade" | "lines";
  hexes: string[];
}

export function swatchOf(solid: Solid, skin: Skin, tell: (step: Step) => void = () => {}): Swatch {
  tell({ name: "read", hexes: [] });
  let [own, read, steps] = [solid, skin, 0];
  for (; own.faces.length * 4 <= FINE_FACES * 3; steps++) [own, read] = finer(own, read);
  const faces = facesIn(own, read);
  tell({ name: "shade", hexes: [] });
  const regions = regionsOf(faces);
  const inks = inksOf(regions, faces);
  const tints = Int32Array.from(regions.of, (region) => inks.of[region]);
  const blushes = blush(tints, regions, inks.of, faces);
  const stale = level(tints, faces);
  const refs = straighten(tints, blushes, stale, faces);
  const kinds = kindsOf(tints, inks.tones.length, faces);
  tell({ name: "lines", hexes: kinds.map(({ hex }) => hex) });
  let cells = outline(tints, blushes, refs, stale, read, faces);
  for (let step = 0; step < steps; step++) cells = coarser(cells);
  return { kinds, tones: inks.tones, seen: inks.shares, cells };
}

/** As tintas: começa com uma por região e junta as mais parecidas, olhando também o pulo na divisa entre elas. */
function inksOf({ own, sizes, tones, rims }: Regions, faces: Faces): { of: number[]; tones: Tone[]; shares: number[] } {
  const { side, middle } = faces;
  const all = sizes.reduce((sum, size) => sum + size, 0) || 1;
  const shares = sizes.map((size) => size / all);
  const open = own.map((region) => Math.min(1, Math.max(0, (skyIn(region, faces) - 0.1) / 0.4)));
  const centers = own.map((region) => [0, 1, 2].map((k) => region.reduce((sum, face) => sum + middle[face * 3 + k], 0) / region.length));
  const members = own.map((_, i) => [i]);
  const [ink, share] = [tones.map((tone) => tone.slice() as Tone), shares.slice()];
  const beside = new Map(rims.map((map, i) => [i, new Map(map)]));
  const alive = new Set(own.keys());

  /** Quanto custa `a` virar `b`. */
  const price = (a: number, b: number): number => {
    const around = beside.get(a)!;
    const rim = around.get(b);
    // Um cisco só combina com quem está em volta dele.
    if (share[a] < 1e-4 && around.size && !rim) return 1;
    let [border, sky] = [0, open[a]];
    if (rim) {
      const whole = rimOf(around);
      const jump = rim[0] / rim[1];
      border = Math.min(1, (rim[1] / whole) * 2) * jump * 0.5 * wakeOf(ink[a], ink[b]);
      // Divisa borrada é de sombra, mesmo em lugar aberto.
      if (rim[1] > whole * 0.4) sky = Math.min(sky, Math.max(0, (jump - 0.045) / 0.05));
    }
    let cost = Math.max(border, apart(ink[a], ink[b], sky));
    // Mancha de verdade e muito mais clara, como a língua na boca, não é reflexo da tinta escura.
    if (share[a] > 4e-4) cost += Math.max(0, ink[a][0] - ink[b][0] - 0.2) * 0.4 * wakeOf(ink[a], ink[b]);
    if (cost < SAME_INK * 1.2) for (const one of members[a]) if (shares[one] > 5e-4) cost = Math.max(cost, apart(tones[one], ink[b], Math.min(open[one], sky)) * 0.7);
    const plain = 1 - Math.max(Math.hypot(ink[a][1], ink[a][2]), Math.hypot(ink[b][1], ink[b][2])) / 0.06;
    if (plain > 0) {
      let least = Infinity;
      for (const p of members[a]) for (const q of members[b]) least = Math.min(least, Math.hypot(centers[p][0] - centers[q][0], centers[p][1] - centers[q][1], centers[p][2] - centers[q][2]));
      cost += (least / side) * AWAY * plain;
    }
    const sure = Math.min(1.3, Math.max(0.5, (share[a] / 0.0025) ** 0.12));
    return cost * sure * (share[a] < 1e-4 ? 0.3 : share[a] < 4e-4 ? 0.6 : 1);
  };
  while (alive.size > 1) {
    let [from, to, least] = [-1, -1, alive.size > MOST_INKS ? Infinity : SAME_INK];
    for (const a of alive) {
      for (const b of alive) {
        if (a === b || share[b] < share[a] || (share[b] === share[a] && b > a)) continue;
        // Entre duas do mesmo tamanho, tanto faz qual vira qual.
        const cost = share[a] > share[b] * 0.5 ? Math.min(price(a, b), price(b, a)) : price(a, b);
        if (cost < least) [from, to, least] = [a, b, cost];
      }
    }
    if (from < 0 || (least > SAME_INK && alive.size <= MOST_INKS)) break;
    alive.delete(from);
    members[to].push(...members[from]);
    // A que entra bem mais escura é sombra: não escurece a tinta.
    if (ink[from][0] > ink[to][0] - 0.06) for (let k = 0; k < 3; k++) ink[to][k] = (ink[to][k] * share[to] + ink[from][k] * share[from]) / (share[to] + share[from] || 1);
    share[to] += share[from];
    merge(beside, to, from);
  }
  const order = [...alive].sort((a, b) => share[b] - share[a]);
  const of = new Array<number>(own.length);
  order.forEach((lead, kind) => members[lead].forEach((region) => (of[region] = kind)));
  return { of, tones: order.map((lead) => ink[lead]), shares: order.map((lead) => share[lead]) };
}

/** Cor que chega aos poucos, como a bochecha corada: a tinta dela, a de fora, e as duas cores entre as quais a divisa é a metade do caminho. */
interface Blush {
  ink: number;
  around: number;
  full: Tone;
  none: Tone;
}
type Blushes = (Blush | undefined)[];
/** De 0, na cor de fora, a 1, na cor cheia. */
const wayIn = ({ full, none }: Blush, tone: ArrayLike<number>, at: number) => {
  const [dx, dy] = [full[1] - none[1], full[2] - none[2]];
  return ((tone[at + 1] - none[1]) * dx + (tone[at + 2] - none[2]) * dy) / (dx * dx + dy * dy);
};
/** Acerta a forma das manchas coradas. Devolve, para os triângulos dentro e em volta delas, a mancha de cada um. */
function blush(tints: Int32Array, { of, own, sizes, tones, rims, depth }: Regions, inks: number[], { near, tone, many }: Faces): Blushes {
  const out: Blushes = new Array(many);
  const all = sizes.reduce((sum, size) => sum + size, 0);
  own.forEach((region, at) => {
    if (sizes[at] > all * 0.02 || sizes[at] < all * 2e-4 || !rims[at].size) return;
    const [main, [jump, long]] = [...rims[at]].reduce((a, b) => (b[1][1] > a[1][1] ? b : a));
    if (long < rimOf(rims[at]) * 0.6 || jump / long > 0.065 || inks[main] === inks[at]) return;
    const none = [0, 0, 0, 0];
    for (const face of region) {
      if (depth[face]) continue;
      for (let k = 0; k < 3; k++) {
        let other = near[face * 3 + k];
        if (other < 0 || of[other] !== main) continue;
        for (let step = 0; step < 6; step++) {
          const next = [0, 1, 2].map((j) => near[other * 3 + j]).find((to) => to >= 0 && of[to] === main && depth[to] > depth[other]);
          if (next === undefined) break;
          other = next;
        }
        for (let j = 0; j < 3; j++) none[j] += tone[other * 3 + j];
        none[3]++;
      }
    }
    if (!none[3]) return;
    const own: Blush = { ink: inks[at], around: inks[main], full: tones[at], none: [none[0] / none[3], none[1] / none[3], none[2] / none[3]] };
    if (Math.hypot(own.full[1] - own.none[1], own.full[2] - own.none[2]) < 0.02) return;
    const inside = new Set(region.filter((face) => wayIn(own, tone, face * 3) > 0.8));
    for (const face of inside) {
      if (inside.size > region.length * 2.5) return;
      for (let k = 0; k < 3; k++) {
        const other = near[face * 3 + k];
        if (other >= 0 && (of[other] === at || of[other] === main) && wayIn(own, tone, other * 3) > 0.5) inside.add(other);
      }
    }
    if (inside.size < region.length * 0.3) return;
    for (const face of region) [tints[face], out[face]] = [own.around, own];
    for (const face of inside) {
      [tints[face], out[face]] = [own.ink, own];
      for (let k = 0; k < 3; k++) {
        const other = near[face * 3 + k];
        if (other >= 0 && !inside.has(other) && of[other] === main) out[other] = own;
      }
    }
  });
  return out;
}

/** Passa cada triângulo da divisa para o lado com que ele mais combina, e deixa a linha lisa. Devolve a cor de cada lado ali perto. */
function straighten(tints: Int32Array, blushes: Blushes, stale: Uint8Array, { solid, many, near, tone }: Faces): Float32Array {
  const depth = depthOf(near, tints, 6);
  const refs = tone.slice();
  // Na beira a cor já é mistura: vale a que vem de dentro.
  for (let step = 4; step >= 0; step--) {
    for (let face = 0; face < many; face++) {
      if (depth[face] !== step) continue;
      const sum = [0, 0, 0, 0];
      for (let k = 0; k < 3; k++) {
        const other = near[face * 3 + k];
        if (other < 0 || tints[other] !== tints[face] || (depth[other] >= 0 && depth[other] <= step)) continue;
        for (let j = 0; j < 3; j++) sum[j] += refs[other * 3 + j];
        sum[3]++;
      }
      if (sum[3]) for (let j = 0; j < 3; j++) refs[face * 3 + j] = sum[j] / sum[3];
    }
  }
  let active: Iterable<number> = Array.from(depth.keys()).filter((face) => depth[face] === 0);
  for (let round = 0; round < 30; round++) {
    const next = new Set<number>();
    for (const face of active) {
      if (blushes[face] || stale[face]) continue;
      const sides = [0, 1, 2].map((k) => lengthOf(solid, face * 3 + k));
      const around = sides[0] + sides[1] + sides[2] || 1;
      const mine = tints[face];
      let [from, least] = [-1, -1e-6];
      const tried = new Set([mine]);
      for (let k = 0; k < 3; k++) {
        const other = near[face * 3 + k];
        if (other < 0 || tried.has(tints[other])) continue;
        tried.add(tints[other]);
        const clear = gap(refs, face * 3, refs, other * 3, 0.5) || 1e-6;
        const line = LINE * Math.min(4, Math.max(1, SOFT_LINE / clear));
        let cost = (gap(tone, face * 3, refs, other * 3, 0.5) - gap(tone, face * 3, refs, face * 3, 0.5)) / clear;
        for (let j = 0; j < 3; j++) {
          const beside = near[face * 3 + j];
          if (beside < 0) continue;
          if (tints[beside] === mine) cost += (line * sides[j]) / around;
          else if (tints[beside] === tints[other]) cost -= (line * sides[j]) / around;
        }
        if (cost < least) [from, least] = [other, cost];
      }
      if (from < 0) continue;
      tints[face] = tints[from];
      for (let j = 0; j < 3; j++) refs[face * 3 + j] = refs[from * 3 + j];
      for (const other of [face, near[face * 3], near[face * 3 + 1], near[face * 3 + 2]]) if (other >= 0) next.add(other);
    }
    if (!next.size) break;
    active = next;
  }
  return refs;
}

/** Quanto de cada tinta há em volta de cada canto da divisa. */
function mixesOf(tints: Int32Array, { solid: { points, faces }, many, near }: Faces): Map<number, Map<number, number>> {
  const mixes = new Map<number, Map<number, number>>();
  for (let face = 0; face < many; face++) {
    for (let k = 0; k < 3; k++) {
      const other = near[face * 3 + k];
      if (other < 0 || tints[other] === tints[face]) continue;
      for (let j = 0; j < 3; j++) if (!mixes.has(faces[face * 3 + j])) mixes.set(faces[face * 3 + j], new Map());
      break;
    }
  }
  const links = new Map<number, Set<number>>();
  for (let face = 0; face < many; face++) {
    for (let k = 0; k < 3; k++) {
      const [a, b, c] = [faces[face * 3 + k], faces[face * 3 + ((k + 1) % 3)], faces[face * 3 + ((k + 2) % 3)]];
      const mix = mixes.get(a);
      if (!mix) continue;
      const [u, v] = [[0, 1, 2].map((j) => points[b * 3 + j] - points[a * 3 + j]), [0, 1, 2].map((j) => points[c * 3 + j] - points[a * 3 + j])];
      const angle = Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (Math.hypot(...u) * Math.hypot(...v) || 1))));
      mix.set(tints[face], (mix.get(tints[face]) ?? 0) + angle / (2 * Math.PI));
      if (!mixes.has(b)) continue;
      for (const [from, to] of [[a, b], [b, a]]) {
        let own = links.get(from);
        if (!own) links.set(from, (own = new Set()));
        own.add(to);
      }
    }
  }
  // Cada canto ouve os vizinhos: a divisa deixa de seguir o zigue-zague da malha.
  for (let pass = 0; pass < 2; pass++) {
    const was = new Map([...mixes].map(([corner, mix]) => [corner, new Map(mix)]));
    for (const [corner, others] of links) {
      const mix = mixes.get(corner)!;
      for (const [tint, part] of mix) mix.set(tint, part / 2);
      for (const other of others) for (const [tint, part] of was.get(other)!) mix.set(tint, (mix.get(tint) ?? 0) + part / 2 / others.size);
    }
  }
  return mixes;
}

/** Recorta a divisa dentro dos triângulos: a linha lisa dos cantos, puxada para onde a textura muda. */
function outline(tints: Int32Array, blushes: Blushes, refs: Float32Array, stale: Uint8Array, skin: Skin, faces: Faces): Cell[] {
  const { solid, many, side, near } = faces;
  const { points } = solid;
  const mixes = mixesOf(tints, faces);
  const cells: Cell[] = Array.from(tints);
  const [color, sum, spot] = [new Float32Array(3), new Float32Array(3), new Float32Array(3)];
  const cornerAt = (at: number) => [points[at * 3], points[at * 3 + 1], points[at * 3 + 2]] as Point;
  const less = (p: Point, q: Point): Point => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
  const dot = (p: Point, q: Point) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  for (let face = 0; face < many; face++) {
    const corners = [0, 1, 2].map((k) => solid.faces[face * 3 + k]);
    if (!corners.some((corner) => mixes.has(corner))) continue;
    const mine = tints[face];
    const shares = corners.map((corner) => mixes.get(corner) ?? new Map([[mine, 1]]));
    const inks = [...new Set(shares.flatMap((mix) => [...mix.keys()]))];
    if (inks.length < 2) continue;
    const beside = [0, 1, 2].map((k) => near[face * 3 + k]).filter((other) => other >= 0);
    const around = [face, ...beside, ...beside.flatMap((other) => [0, 1, 2].map((k) => near[other * 3 + k]).filter((next) => next >= 0))];
    /** De quem vem a cor de cada tinta aqui perto. */
    const models = inks.map((ink) => around.find((other) => tints[other] === ink) ?? -1);
    let clear = Infinity;
    for (const a of models) for (const b of models) if (a >= 0 && b >= 0 && a !== b) clear = Math.min(clear, gap(refs, a * 3, refs, b * 3, 0.5));
    const trust = clear === Infinity || around.some((other) => stale[other]) ? 0 : TRUST * Math.min(1, Math.max(0, (clear - 0.05) / 0.08));
    const soft = inks.length === 2 ? blushes[face] : undefined;
    const row = solid.kept ? solid.kept[face] : face;
    const [a, b, c] = corners.map(cornerAt);
    const [e, f] = [less(b, a), less(c, a)];
    const [ee, ef, ff] = [dot(e, e), dot(e, f), dot(f, f)];
    const whole = ee * ff - ef * ef;
    if (whole <= 0) continue;
    const [du, dv] = [Math.min(0.3, side / 900 / Math.sqrt(ee)), Math.min(0.3, side / 900 / Math.sqrt(ff))];
    /** A cor da textura em volta do ponto: um pixel só tem ruído. */
    const look = (v: number, w: number) => {
      sum.fill(0);
      for (const [x, y] of [[0, 0], [du, 0], [-du, 0], [0, dv], [0, -dv]]) {
        const [p, q] = [Math.max(0, v + x), Math.max(0, w + y)];
        const over = Math.max(1, p + q);
        skin(row, 1 - (p + q) / over, p / over, q / over, color);
        for (let k = 0; k < 3; k++) sum[k] += color[k] / 5;
      }
      toned(sum, spot, 0);
    };
    cells[face] = repaint(a, b, c, (point) => {
      const g = less(point, a);
      const [ge, gf] = [dot(g, e), dot(g, f)];
      const [v, w] = [(ge * ff - gf * ef) / whole, (gf * ee - ge * ef) / whole];
      if (trust > 0 || soft) look(v, w);
      if (soft) return wayIn(soft, spot, 0) > 0.5 ? soft.ink : soft.around;
      let [best, most] = [mine, -Infinity];
      inks.forEach((ink, i) => {
        const off = trust > 0 ? trust * (models[i] < 0 ? 2 : Math.min(2, gap(spot, 0, refs, models[i] * 3, 0.5) / clear)) : 0;
        const score = (shares[0].get(ink) ?? 0) * (1 - v - w) + (shares[1].get(ink) ?? 0) * v + (shares[2].get(ink) ?? 0) * w - off + (ink === mine ? 0.08 : 0);
        if (score > most) [best, most] = [ink, score];
      });
      return best;
    }, side * FINEST);
  }
  return cells;
}

/** A cor de cada filamento: a da parte clara do que ele cobre, que a outra está na sombra. Em detalhe pequeno, a do meio. */
function kindsOf(tints: Int32Array, count: number, { seen, tone, size, area, many }: Faces): Kind[] {
  const own: number[][] = Array.from({ length: count }, () => []);
  for (let face = 0; face < many; face++) own[tints[face]].push(face);
  const shares = own.map((faces) => faces.reduce((sum, face) => sum + area[face], 0));
  const total = shares.reduce((sum, value) => sum + value, 0) || 1;
  return own.map((faces, kind) => {
    const [from, to] = shares[kind] > total * 0.02 ? [0.55, 0.95] : [0.35, 0.85];
    faces.sort((a, b) => tone[a * 3] - tone[b * 3]);
    const all = faces.reduce((sum, face) => sum + size[face], 0);
    const mean = [0, 0, 0, 0];
    let gone = 0;
    for (const face of faces) {
      gone += size[face];
      if (gone < all * from || (gone > all * to && mean[3] > 0)) continue;
      for (let k = 0; k < 3; k++) mean[k] += seen[face * 3 + k] * size[face];
      mean[3] += size[face];
    }
    const hex = mean.slice(0, 3).map((value) => Math.max(0, Math.min(255, Math.round(value / (mean[3] || 1)))).toString(16).padStart(2, "0"));
    return { hex: `#${hex.join("")}`.toUpperCase(), share: shares[kind] / total };
  });
}

/** A cor que recebe cada uma das que não ficaram. */
const heirsOf = ({ tones }: Swatch, keep: number[]) => tones.map((tone, kind) => (keep.includes(kind) ? kind : keep.reduce((best, other) => (gap(tone, 0, tones[other], 0, 0.5) < gap(tone, 0, tones[best], 0, 0.5) ? other : best))));
/** As `most` cores que mais fazem falta: sai primeiro a que menos muda a peça ao virar outra. */
function choose(swatch: Swatch, most: number): number[] {
  const { kinds, tones, seen } = swatch;
  let keep = kinds.map((_, kind) => kind);
  while (keep.length > most) {
    const loss = (kind: number) => {
      const heirs = heirsOf(swatch, keep.filter((other) => other !== kind));
      return seen.reduce((sum, share, own) => sum + share ** WEIGHT * gap(tones[own], 0, tones[heirs[own]], 0, 0.5), 0);
    };
    const [out] = keep.map((kind): [number, number] => [kind, loss(kind)]).reduce((a, b) => (b[1] < a[1] ? b : a));
    keep = keep.filter((kind) => kind !== out);
  }
  return keep;
}

/** `pick`: até quantas cores, ou quais delas. */
export function tonesOf(swatch: Swatch, pick: number | number[]): Tones {
  const { kinds } = swatch;
  const known = typeof pick === "number" ? [] : kinds.flatMap((_, kind) => (pick.includes(kind) ? [kind] : []));
  const keep = known.length ? known : choose(swatch, typeof pick === "number" ? Math.max(1, pick) : kinds.length);
  const seat = heirsOf(swatch, keep).map((kind) => keep.indexOf(kind));
  const dress = (cell: Cell): Cell => (typeof cell === "number" ? seat[cell] : fold(cell.code, cell.kids.map(dress)));
  return { hexes: keep.map((kind) => kinds[kind].hex), cells: swatch.cells.map(dress), kinds, keep };
}
