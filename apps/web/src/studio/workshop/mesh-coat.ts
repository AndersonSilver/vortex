/**
 * A peça pintada vira um corpo fechado por cor: a tinta desce um pouco para dentro e o resto fica com a cor do miolo.
 * Ao contrário de `color-split`, nada sai do lugar: os corpos se encaixam sem folga e são impressos juntos.
 */
import type { ManifoldToplevel } from "manifold-3d/manifold";
import { cutColors, solidOf } from "./color-cut";
import { gridOf, labelsOf, NONE } from "./color-grid";
import type { Piece } from "./color-plan";
import { paintOf, tintsOf } from "./cut-colors";
import { looseEdges, type Solid } from "./mesh-file";
import { groups } from "./mesh-measure";
import type { Cell } from "./paint-tree";

/** Até onde a tinta desce, em mm: seis camadas em cima e três paredes do lado. */
const COAT = 1.2;
/** Mancha menor que isto, em mm², o bico não desenha: fica com a cor em volta. */
const SPECK = 0.6;
/** mm³ */
const CRUMB = 0.02;

export interface Body {
  tint: number;
  solid: Solid;
}

/** Fecha cada boca da malha com um leque até o meio dela. */
export function closed(solid: Solid): Solid {
  const loose = looseEdges(solid);
  if (!loose.length) return solid;
  const { points, faces } = solid;
  const rims = groups(points.length / 3, loose, 2);
  const mouths = new Map<number, { at: number; sum: [number, number, number]; many: number }>();
  for (const spot of loose) {
    let mouth = mouths.get(rims[spot]);
    if (!mouth) mouths.set(rims[spot], (mouth = { at: points.length / 3 + mouths.size, sum: [0, 0, 0], many: 0 }));
    for (let k = 0; k < 3; k++) mouth.sum[k] += points[spot * 3 + k];
    mouth.many++;
  }
  const spots = new Float32Array(points.length + mouths.size * 3);
  spots.set(points);
  for (const { at, sum, many } of mouths.values()) spots.set(sum.map((value) => value / many), at * 3);
  const rows = new Uint32Array(faces.length + (loose.length / 2) * 3);
  rows.set(faces);
  // A tampa passa pela aresta no sentido contrário ao da face que já está lá.
  for (let i = 0, to = faces.length; i < loose.length; i += 2, to += 3) rows.set([loose[i + 1], loose[i], mouths.get(rims[loose[i]])!.at], to);
  return { points: spots, faces: rows };
}

/** A malha como está, se dela já sai um sólido, ou com as bocas fechadas. Estoura quando nem assim. */
function sound(kit: ManifoldToplevel, solid: Solid): Solid {
  for (const one of [solid, closed(solid)]) {
    try {
      solidOf(kit, one).delete();
      return one;
    } catch (error) {
      if (one !== solid || !looseEdges(solid).length) throw error;
    }
  }
  return solid;
}

/** Um corpo para cada cor, do maior para o menor. `solid` no tamanho de imprimir. */
export function coat(kit: ManifoldToplevel, solid: Solid, cells: Cell[]): Body[] {
  const tints = tintsOf(cells);
  if (tints.length === 1) return [{ tint: tints[0], solid: closed(solid) }];
  const whole = sound(kit, solid);
  const grid = gridOf(whole);
  const { patches, near, away } = labelsOf(paintOf(solid, cells), grid, SPECK);
  const room = new Map<number, number>();
  for (let i = 0; i < near.length; i++) {
    if (!grid.inside[i]) continue;
    const { tint } = patches[near[i]];
    room.set(tint, (room.get(tint) ?? 0) + 1);
  }
  // O miolo é da cor que já ocupa mais dele: menos tinta para trocar.
  const core = [...room].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
  const owner = new Uint16Array(near.length).fill(NONE);
  const seats = new Map<number, number>([[core, 0]]);
  for (let i = 0; i < near.length; i++) {
    if (!grid.inside[i]) continue;
    const { tint } = patches[near[i]];
    if (tint === core || away[i] * grid.step > COAT) owner[i] = 0;
    else {
      if (!seats.has(tint)) seats.set(tint, seats.size);
      owner[i] = seats.get(tint)!;
    }
  }
  if (seats.size === 1) return [{ tint: core, solid: whole }];
  const pieces = [...seats].map(([tint, seat]): Piece => ({ patch: seat, tint, way: seat ? "inlay" : "base", volume: 0, out: null, turn: seat, with: -1 }));
  const { solids } = cutColors(kit, whole, grid, { owner, pieces, stuck: [] }, 0, null, CRUMB);
  return pieces.flatMap(({ tint }, i) => (solids[i] ? [{ tint, solid: solids[i]! }] : []));
}
