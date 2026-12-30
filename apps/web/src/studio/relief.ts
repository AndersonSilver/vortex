/** O nome em relevo sobre uma peça esculpida, acompanhando a superfície da frente. */
import type { Box, Field as Volume } from "./field";
import { boundsOf, insideRing, type Poly } from "./geometry";
import type { Vase } from "./vases";

/** Quanto o nome entra na parede. */
const SINK = 0.8;

/** Distância até a borda do desenho, negativa por dentro, lida de uma grade fina. */
function flatField(region: Poly[], cell: number): (x: number, y: number) => number {
  const box = boundsOf(region)!;
  const PAD = 3;
  const [left, low] = [box.minX - PAD, box.minY - PAD];
  const [columns, rows] = [Math.ceil((box.maxX + PAD - left) / cell) + 1, Math.ceil((box.maxY + PAD - low) / cell) + 1];
  const rings = region.flatMap((poly) => [poly.outer, ...poly.holes]);
  // Só o que está perto da borda importa; mais longe vale o limite.
  const best = new Float32Array(columns * rows).fill(PAD * PAD);
  for (const ring of rings) {
    ring.forEach(([ax, ay], i) => {
      const [bx, by] = ring[(i + 1) % ring.length];
      const [dx, dy] = [bx - ax, by - ay];
      const square = dx * dx + dy * dy || 1e-9;
      const span = (a: number, b: number, from: number, count: number) => [Math.max(0, Math.floor((Math.min(a, b) - PAD - from) / cell)), Math.min(count - 1, Math.ceil((Math.max(a, b) + PAD - from) / cell))];
      const [i0, i1] = span(ax, bx, left, columns);
      const [j0, j1] = span(ay, by, low, rows);
      for (let j = j0; j <= j1; j++) {
        for (let k = i0; k <= i1; k++) {
          const [px, py] = [left + k * cell - ax, low + j * cell - ay];
          const t = Math.min(1, Math.max(0, (px * dx + py * dy) / square));
          const d = (px - dx * t) ** 2 + (py - dy * t) ** 2;
          if (d < best[j * columns + k]) best[j * columns + k] = d;
        }
      }
    });
  }
  for (let j = 0; j < rows; j++) {
    for (let k = 0; k < columns; k++) {
      const spot: [number, number] = [left + k * cell, low + j * cell];
      const inside = rings.reduce((odd, ring) => (insideRing(spot, ring) ? !odd : odd), false);
      best[j * columns + k] = Math.sqrt(best[j * columns + k]) * (inside ? -1 : 1);
    }
  }
  return (x, y) => {
    const [u, v] = [(x - left) / cell, (y - low) / cell];
    if (u < 0 || v < 0 || u >= columns - 1 || v >= rows - 1) return PAD;
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const [s, t] = [u - i, v - j];
    const at = j * columns + i;
    return (best[at] * (1 - s) + best[at + 1] * s) * (1 - t) + (best[at + columns] * (1 - s) + best[at + columns + 1] * s) * t;
  };
}

/** A que distância do vaso liso chega o relevo na frente, sob o desenho. */
function crestOf(vase: Vase, scale: number, region: Poly[]): number {
  const box = boundsOf(region)!;
  const found: number[] = [];
  for (let i = 0; i <= 24; i++) {
    for (let j = 0; j <= 8; j++) {
      const [x, z] = [(box.minX + ((box.maxX - box.minX) * i) / 24) / scale, (box.minY + ((box.maxY - box.minY) * j) / 8) / scale];
      let y = vase.box.y[0];
      let d = vase.body(x, y, z);
      while (d > 0.1 && y < 0) {
        y += Math.max(0.2, d);
        d = vase.body(x, y, z);
      }
      if (d <= 0.1) found.push(vase.core(x, y, z) * scale);
    }
  }
  found.sort((a, b) => a - b);
  return found[Math.floor(found.length * 0.95)] ?? 0;
}

/** O relevo: a parede da frente engrossada só onde há desenho. `region` já está na altura certa. */
export function relief(vase: Vase, scale: number, region: Poly[], height: number, cell: number): { volume: Volume; box: Box } {
  const flat = flatField(region, cell * 0.5);
  const box = boundsOf(region)!;
  const body: Volume = (x, y, z) => vase.body(x / scale, y / scale, z / scale) * scale;
  const core: Volume = (x, y, z) => vase.core(x / scale, y / scale, z / scale) * scale;
  // Relevo forte: a letra segue o vaso liso, por fora do ponto mais alto do relevo sob ela.
  const crest = vase.name.even ? crestOf(vase, scale, region) : null;
  const volume: Volume = (x, y, z) => {
    const edge = flat(x, z);
    const raw = body(x, y, z);
    if (crest !== null) return Math.max(edge, core(x, y, z) - crest - height, -raw - SINK, y) * 0.8;
    if (edge > 2 || Math.abs(raw) > 4 + height) return Math.max(edge, Math.abs(raw) - 2 - height);
    // Perto de um relevo do vaso a função não mede milímetros: a inclinação dela acerta a conta.
    const e = 0.2;
    const steep = Math.hypot(body(x + e, y, z) - raw, body(x, y + e, z) - raw, body(x, y, z + e) - raw) / e;
    const d = raw / Math.min(1.6, Math.max(0.45, steep));
    return Math.max(edge, d - height, -d - SINK, y) * 0.7;
  };
  return { volume, box: { x: [box.minX - 1, box.maxX + 1], y: [vase.box.y[0] * scale - height - 8, 1], z: [Math.max(0, box.minY - 1), box.maxY + 1] } };
}
