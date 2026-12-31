/**
 * Peça pintada: até onde cada cor entra na peça. O fatiador dá a cada ponto de dentro a cor do contorno
 * mais perto e faz parede também na divisa entre duas cores. Aqui isso é visto em algumas camadas, num
 * quadriculado, e vale para a peça toda.
 */
export interface Seams {
  /** Parte do volume que fica com cada cor; soma 1. */
  share: Map<number, number>;
  /** Do volume, a parte que só vira parede por causa da divisa. */
  walls: number;
}

const SAMPLES = 48;
const FINEST = 0.22;
const MOST = 320;
const DIAGONAL = Math.SQRT2;

/** `triangles`: nove números cada; `tintOf`: a cor de cada um. */
export function seamsOf(points: Float32Array, tintOf: Uint8Array, wall: number): Seams | null {
  const [low, high] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  for (let i = 0; i < points.length; i++) {
    low[i % 3] = Math.min(low[i % 3], points[i]);
    high[i % 3] = Math.max(high[i % 3], points[i]);
  }
  const height = high[2] - low[2];
  const cell = Math.max(FINEST, Math.max(high[0] - low[0], high[1] - low[1]) / MOST);
  const [wide, deep] = [Math.ceil((high[0] - low[0]) / cell) + 4, Math.ceil((high[1] - low[1]) / cell) + 4];
  // Os cortes caem fora de qualquer passo de camada, para não pegar só face deitada.
  const cuts = Array.from({ length: SAMPLES }, (_, i) => low[2] + ((i + 0.3 + ((i * 0.61803) % 0.4)) / SAMPLES) * height);
  const segments: number[][] = cuts.map(() => []);
  for (let t = 0; t < tintOf.length; t++) {
    const at = t * 9;
    const [za, zb, zc] = [points[at + 2], points[at + 5], points[at + 8]];
    const [zl, zh] = [Math.min(za, zb, zc), Math.max(za, zb, zc)];
    if (zl === zh) continue;
    const from = Math.max(0, Math.floor(((zl - low[2]) / height) * SAMPLES) - 1);
    for (let k = from; k < SAMPLES && cuts[k] < zh; k++) {
      if (cuts[k] <= zl) continue;
      const ends: number[] = [];
      for (const [p, q] of [
        [0, 3],
        [3, 6],
        [6, 0],
      ]) {
        const [z0, z1] = [points[at + p + 2], points[at + q + 2]];
        if (z0 < cuts[k] === z1 < cuts[k]) continue;
        const s = (cuts[k] - z0) / (z1 - z0);
        // `up`: a aresta sobe. É o que diz para que lado fica o material.
        ends.push(points[at + p] + s * (points[at + q] - points[at + p]), points[at + p + 1] + s * (points[at + q + 1] - points[at + p + 1]), z1 > z0 ? 1 : 0);
      }
      if (ends.length !== 6) continue;
      const [a, b] = ends[2] ? [0, 3] : [3, 0];
      segments[k].push((ends[a] - low[0]) / cell + 2, (ends[a + 1] - low[1]) / cell + 2, (ends[b] - low[0]) / cell + 2, (ends[b + 1] - low[1]) / cell + 2, tintOf[t]);
    }
  }

  const far = wide + deep;
  const reach = wall / cell;
  const total = new Map<number, number>();
  let [inside, walls] = [0, 0];
  const cells = wide * deep;
  const [solid, label, near, edge] = [new Uint8Array(cells), new Uint8Array(cells), new Float32Array(cells), new Float32Array(cells)];
  /** Distância até a semente mais perto, em duas passadas; leva a cor junto. */
  const spread = (away: Float32Array, tint: Uint8Array | null) => {
    const look = (at: number, other: number, step: number) => {
      if (away[other] + step >= away[at]) return;
      away[at] = away[other] + step;
      if (tint) tint[at] = tint[other];
    };
    for (let y = 1; y < deep - 1; y++) {
      for (let at = y * wide + 1; at < (y + 1) * wide - 1; at++) {
        look(at, at - 1, 1);
        look(at, at - wide, 1);
        look(at, at - wide - 1, DIAGONAL);
        look(at, at - wide + 1, DIAGONAL);
      }
    }
    for (let y = deep - 2; y > 0; y--) {
      for (let at = (y + 1) * wide - 2; at > y * wide; at--) {
        look(at, at + 1, 1);
        look(at, at + wide, 1);
        look(at, at + wide + 1, DIAGONAL);
        look(at, at + wide - 1, DIAGONAL);
      }
    }
  };
  for (const lines of segments) {
    if (!lines.length) continue;
    solid.fill(0);
    near.fill(far);
    const turns: number[][] = Array.from({ length: deep }, () => []);
    for (let i = 0; i < lines.length; i += 5) {
      const [x0, y0, x1, y1, tint] = [lines[i], lines[i + 1], lines[i + 2], lines[i + 3], lines[i + 4]];
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2));
      for (let s = 0; s <= steps; s++) {
        const [x, y] = [x0 + ((x1 - x0) * s) / steps, y0 + ((y1 - y0) * s) / steps];
        const at = Math.floor(y) * wide + Math.floor(x);
        const away = Math.hypot(x - Math.floor(x) - 0.5, y - Math.floor(y) - 0.5);
        if (away < near[at]) [near[at], label[at]] = [away, tint];
      }
      for (let y = Math.max(0, Math.ceil(Math.min(y0, y1) - 0.5)); y + 0.5 < Math.max(y0, y1); y++) turns[y].push(x0 + ((y + 0.5 - y0) / (y1 - y0)) * (x1 - x0), y1 > y0 ? 1 : -1);
    }
    turns.forEach((row, y) => {
      const marks = Array.from({ length: row.length / 2 }, (_, i) => [row[i * 2], row[i * 2 + 1]]).sort((a, b) => a[0] - b[0]);
      let depth = 0;
      marks.forEach(([x, turn], i) => {
        depth += turn;
        if (!depth || i + 1 >= marks.length) return;
        for (let px = Math.max(0, Math.ceil(x - 0.5)); px + 0.5 < marks[i + 1][0]; px++) solid[y * wide + px] = 1;
      });
    });
    spread(near, label);
    edge.fill(far);
    let mixed = false;
    for (let y = 1; y < deep - 1; y++) {
      for (let at = y * wide + 1; at < (y + 1) * wide - 1; at++) {
        if (!solid[at]) continue;
        for (const other of [at + 1, at + wide]) {
          if (!solid[other] || label[other] === label[at]) continue;
          edge[at] = edge[other] = 0.5;
          mixed = true;
        }
      }
    }
    if (mixed) spread(edge, null);
    for (let at = 0; at < cells; at++) {
      if (!solid[at]) continue;
      inside++;
      total.set(label[at], (total.get(label[at]) ?? 0) + 1);
      if (near[at] > reach && edge[at] <= reach) walls++;
    }
  }
  if (!inside) return null;
  for (const [tint, count] of total) total.set(tint, count / inside);
  return { share: total, walls: walls / inside };
}
