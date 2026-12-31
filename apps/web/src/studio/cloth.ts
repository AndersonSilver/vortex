/** Pano esculpido: vincos, mangas e retalhos costurados. Serve às roupas do forms-garment.ts. */
import { smooth, type Knot } from "./field";

const { abs, atan2, cos, exp, hypot, max, min, sqrt } = Math;
/** Até onde a manga sabe dizer a distância. */
export const REACH = 8;

/** Vinco de pano: sobe de repente de um lado e desce devagar do outro. */
export const pleat = (x: number, sharp = 0.5) => exp(-0.5 * (x < 0 ? x / sharp : x) ** 2);

/** Um vinco: de onde a onde (volta, altura), quanto salta, a largura e quanto arqueia. */
export type Crease = [number, number, number, number, number, number, number?];
export function creases(list: Crease[]): (s: number, z: number) => number {
  const ready = list.map(([s0, z0, s1, z1, size, width, bow = 0]) => {
    const [ds, dz] = [s1 - s0, z1 - z0];
    const length = hypot(ds, dz);
    return { s0, z0, us: ds / length, uz: dz / length, length, size, width, bow };
  });
  return (s, z) => {
    let sum = 0;
    for (const { s0, z0, us, uz, length, size, width, bow } of ready) {
      const [a, b] = [s - s0, z - z0];
      const t = (a * us + b * uz) / length;
      if (t < -0.15 || t > 1.15) continue;
      const q = b * us - a * uz - bow * 4 * t * (1 - t);
      if (abs(q) > width * 3.4) continue;
      // Nasce e morre macio, mais forte perto do começo.
      const ends = smooth(-0.15, 0.22, t) * (1 - smooth(0.45, 1.15, t));
      sum += size * ends * pleat(q / width);
    }
    return sum;
  };
}

/** Um braço: além da distância, diz quanto se andou por ele e de que lado do braço o ponto está. */
export function limb(knots: Knot[], inward: [number, number, number]) {
  const count = knots.length - 1;
  const seg = knots.slice(0, -1).map((a, i) => {
    const b = knots[i + 1];
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const length = hypot(d[0], d[1], d[2]);
    const u = d.map((v) => v / length);
    // Para dentro do cotovelo, sem a parte que corre ao longo do braço.
    const dot = u[0] * inward[0] + u[1] * inward[1] + u[2] * inward[2];
    const e = inward.map((v, k) => v - u[k] * dot);
    const size = hypot(e[0], e[1], e[2]);
    const p = e.map((v) => v / size);
    const q = [u[1] * p[2] - u[2] * p[1], u[2] * p[0] - u[0] * p[2], u[0] * p[1] - u[1] * p[0]];
    return { a, u, length, p, q, dr: b[3] - a[3] };
  });
  // Em cada nó, a média dos dois trechos: a posição e o lado correm sem salto de um para o outro.
  const nodes = knots.map((at, i) => {
    const [a, b] = [seg[max(i - 1, 0)], seg[min(i, count - 1)]];
    const mean = (one: number[], two: number[]) => {
      const sum = one.map((v, k) => v + two[k]);
      const size = hypot(sum[0], sum[1], sum[2]);
      return sum.map((v) => v / size);
    };
    return { at, u: mean(a.u, b.u), p: mean(a.p, b.p), q: mean(a.q, b.q) };
  });
  const starts: number[] = [];
  seg.reduce((run, { length }, i) => ((starts[i] = run), run + length), 0);
  const total = starts[count - 1] + seg[count - 1].length;
  const at = { d: REACH, along: 0, phi: 0, total };
  // Trechos em grupos, cada um com a esfera que o contém: grupo longe nem entra na conta.
  const GROUP = 7;
  const groups = Array.from({ length: Math.ceil(count / GROUP) }, (_, g) => {
    const own = knots.slice(g * GROUP, g * GROUP + GROUP + 1);
    const [x, y, z] = [0, 1, 2].map((k) => own.reduce((sum, p) => sum + p[k], 0) / own.length);
    return { x, y, z, reach: Math.max(...own.map((p) => hypot(p[0] - x, p[1] - y, p[2] - z) + p[3])) };
  });
  // Esta conta roda milhões de vezes por peça: números corridos num vetor só, sem criar objeto nenhum.
  const S = 9;
  const rows = Float64Array.from(seg.flatMap(({ a, u, length, dr }) => [a[0], a[1], a[2], u[0], u[1], u[2], length, a[3], dr / length]));
  const N = 12;
  const frames = Float64Array.from(nodes.flatMap(({ at, u, p, q }) => [at[0], at[1], at[2], ...u, ...p, ...q]));
  const past = (i: number, x: number, y: number, z: number) => {
    const k = i * N;
    return (x - frames[k]) * frames[k + 3] + (y - frames[k + 1]) * frames[k + 4] + (z - frames[k + 2]) * frames[k + 5];
  };
  return (x: number, y: number, z: number) => {
    // Mais longe que isto não importa quanto: a manga não chega ali.
    let best = REACH;
    let found = -1;
    for (let g = 0; g < groups.length; g++) {
      const near = groups[g];
      const gx = x - near.x;
      const gy = y - near.y;
      const gz = z - near.z;
      if (sqrt(gx * gx + gy * gy + gz * gz) - near.reach > best) continue;
      const end = min(count, (g + 1) * GROUP);
      for (let i = g * GROUP; i < end; i++) {
        const k = i * S;
        const px = x - rows[k];
        const py = y - rows[k + 1];
        const pz = z - rows[k + 2];
        const run = px * rows[k + 3] + py * rows[k + 4] + pz * rows[k + 5];
        const long = rows[k + 6];
        const t = run < 0 ? 0 : run > long ? long : run;
        const qx = px - rows[k + 3] * t;
        const qy = py - rows[k + 4] * t;
        const qz = pz - rows[k + 5] * t;
        const d = sqrt(qx * qx + qy * qy + qz * qz) - rows[k + 7] - rows[k + 8] * t;
        if (d < best) {
          best = d;
          found = i;
        }
      }
    }
    at.d = best;
    if (found < 0) return at;
    let g0 = past(found, x, y, z);
    let g1 = past(found + 1, x, y, z);
    for (let step = 0; step < 4; step++) {
      if (g0 < 0 && found > 0) {
        found--;
        g1 = g0;
        g0 = past(found, x, y, z);
      } else if (g1 > 0 && found < count - 1) {
        found++;
        g0 = g1;
        g1 = past(found + 1, x, y, z);
      } else break;
    }
    const b = g0 <= 0 ? 0 : g1 >= 0 ? 1 : g0 / (g0 - g1);
    const a = 1 - b;
    const k = found * N;
    const m = k + N;
    const px = x - frames[k] * a - frames[m] * b;
    const py = y - frames[k + 1] * a - frames[m + 1] * b;
    const pz = z - frames[k + 2] * a - frames[m + 2] * b;
    at.along = starts[found] + rows[found * S + 6] * b;
    at.phi = atan2(
      px * (frames[k + 9] * a + frames[m + 9] * b) + py * (frames[k + 10] * a + frames[m + 10] * b) + pz * (frames[k + 11] * a + frames[m + 11] * b),
      px * (frames[k + 6] * a + frames[m + 6] * b) + py * (frames[k + 7] * a + frames[m + 7] * b) + pz * (frames[k + 8] * a + frames[m + 8] * b),
    );
    return at;
  };
}

/** Distância até um contorno fechado no plano (volta, altura), negativa por dentro. */
export interface Patch {
  (s: number, z: number): number;
  /** Quanto se andou pelo contorno até o ponto mais perto da última pergunta: é por onde corre o pesponto. */
  along: number;
}
export function patch(dots: [number, number][]): Patch {
  const count = dots.length;
  const flat = Float64Array.from(dots.flatMap(([ax, ay], i) => {
    const [bx, by] = dots[(i + 1) % count];
    return [ax, ay, bx - ax, by - ay, 1 / ((bx - ax) ** 2 + (by - ay) ** 2)];
  }));
  const [left, right] = [Math.min(...dots.map(([s]) => s)), Math.max(...dots.map(([s]) => s))];
  const [low, high] = [Math.min(...dots.map(([, z]) => z)), Math.max(...dots.map(([, z]) => z))];
  const starts: number[] = [];
  dots.reduce((run, [ax, ay], i) => {
    starts[i] = run;
    const [bx, by] = dots[(i + 1) % count];
    return run + hypot(bx - ax, by - ay);
  }, 0);
  const measure = ((s: number, z: number) => {
    // Longe do contorno basta a distância até a caixa dele.
    const box = max(left - s, s - right, low - z, z - high);
    if (box > 5) return box;
    let best = Infinity;
    let inside = false;
    for (let k = 0; k < flat.length; k += 5) {
      const dx = flat[k + 2];
      const dy = flat[k + 3];
      const px = s - flat[k];
      const py = z - flat[k + 1];
      const run = (px * dx + py * dy) * flat[k + 4];
      const t = run < 0 ? 0 : run > 1 ? 1 : run;
      const ex = px - dx * t;
      const ey = py - dy * t;
      const d = ex * ex + ey * ey;
      if (d < best) {
        best = d;
        measure.along = starts[k / 5] + t / sqrt(flat[k + 4]);
      }
      if (py < 0 !== py < dy && px < (py / dy) * dx) inside = !inside;
    }
    return inside ? -sqrt(best) : sqrt(best);
  }) as Patch;
  measure.along = 0;
  return measure;
}

/** Emenda de dois panos: um sulco fino com o tecido estufando dos lados. `off` é a distância até ela. */
export const seam = (off: number, deep = 0.6) => (abs(off) > 5 ? 0 : 0.32 * exp(-((off / 1.8) ** 2)) - deep * exp(-((off / 0.3) ** 2)));
/** Um ponto de linha a cada tantos mm. */
const PITCH = 2.3;
/** Pesponto: linha fina em pontos, deitada num sulco raso. `run` anda pela costura e `off` se afasta dela. */
export function thread(run: number, off: number): number {
  if (abs(off) > 1.6) return 0;
  const across = (run / PITCH - Math.round(run / PITCH)) * PITCH;
  return 0.36 * smooth(0.42, 0.13, hypot(max(0, abs(across) - 0.62), off)) - 0.2 * exp(-((off / 0.55) ** 2));
}

/** Malha canelada da barra e dos punhos. `turns` é quantos gomos dão a volta. */
export const ribbed = (angle: number, turns: number) => 0.62 * (sqrt(cos(angle * turns * 0.5) ** 2 + 0.03) - 0.62);
