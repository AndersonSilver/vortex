/**
 * Corta a malha da pessoa pelas divisas que o plano achou. O corte é de sólido com sólido: cada parte sai
 * fechada, e a superfície de fora continua a original, com todos os detalhes.
 */
import type { Manifold, ManifoldToplevel } from "manifold-3d/manifold";
import { NONE, spread, type Grid, type Vec } from "./color-grid";
import type { Plan } from "./color-plan";
import { MeshProblem, type Solid } from "./mesh-file";

export interface Peg {
  /** Meio do pino, em cima da divisa, e para onde ele aponta. */
  spot: Vec;
  along: Vec;
  /** As duas peças que ele junta. */
  joins: [number, number];
}
export interface PegRule {
  diameter: number;
  /** Quanto entra em cada lado. */
  depth: number;
  gap: number;
}

/** Desfoque do quadriculado, em cubinhos: tira o serrilhado sem comer detalhe. */
const BLUR = Math.SQRT2;

/** Curva do erro: diz que nível do campo desfocado fica a tantos milímetros da divisa. */
function erf(x: number): number {
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const value = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return x < 0 ? -value : value;
}

function blur(field: Float32Array, [wide, deep, tall]: Vec) {
  const line = new Float32Array(Math.max(wide, deep, tall));
  const pass = (count: number, stride: number, starts: (see: (start: number) => void) => void) =>
    starts((start) => {
      for (let i = 0; i < count; i++) line[i] = field[start + i * stride];
      for (let i = 0; i < count; i++) field[start + i * stride] = (line[Math.max(0, i - 1)] + line[i] + line[Math.min(count - 1, i + 1)]) / 3;
    });
  for (let round = 0; round < 3; round++) {
    pass(wide, 1, (see) => {
      for (let i = 0; i < deep * tall; i++) see(i * wide);
    });
    pass(deep, wide, (see) => {
      for (let z = 0; z < tall; z++) for (let x = 0; x < wide; x++) see(x + z * wide * deep);
    });
    pass(tall, wide * deep, (see) => {
      for (let i = 0; i < wide * deep; i++) see(i);
    });
  }
}

export function solidOf(kit: ManifoldToplevel, { points, faces }: Solid): Manifold {
  for (const near of [0, 0.002, 0.02]) {
    const mesh = new kit.Mesh({ numProp: 3, vertProperties: points, triVerts: faces });
    if (near) mesh.merge(near);
    try {
      const made = new kit.Manifold(mesh);
      if (made.volume() > 0) return made;
      made.delete();
    } catch {
      // Tenta de novo juntando pontos um pouco mais longe.
    }
  }
  throw new MeshProblem("A malha deste objeto tem furo, e sem fechar ela não dá para separar em sólidos. Abra no Bambu Studio, use Reparar modelo e traga de volta.");
}

const plain = (made: Manifold): Solid => {
  const { numProp, vertProperties, triVerts } = made.getMesh();
  if (numProp === 3) return { points: vertProperties, faces: triVerts };
  const points = new Float32Array((vertProperties.length / numProp) * 3);
  for (let i = 0; i < points.length / 3; i++) for (let k = 0; k < 3; k++) points[i * 3 + k] = vertProperties[i * numProp + k];
  return { points, faces: triVerts };
};

export interface Cut {
  /** Na ordem das peças do plano. Nulo quando não sobrou nada dela. */
  solids: (Solid | null)[];
  pegs: Peg[];
}

/** `gap`: folga em volta de cada parte, em mm. A tinta que sai junto com a peça não leva folga. `crumb`: lasca com menos mm³ que isto some. */
export function cutColors(kit: ManifoldToplevel, solid: Solid, grid: Grid, { owner, pieces }: Plan, gap: number, rule: PegRule | null, crumb = 0.4): Cut {
  const { size, step, from } = grid;
  const [wide, deep] = size;
  // Do lado de fora vale quem está mais perto, para o corte atravessar a superfície reto.
  const label = owner.slice();
  const away = new Float32Array(label.length);
  for (let i = 0; i < label.length; i++) if (label[i] === NONE) away[i] = 1e6;
  spread(size, label, away);

  const boxes = pieces.map(() => ({ low: [Infinity, Infinity, Infinity], high: [-Infinity, -Infinity, -Infinity] }));
  for (let i = 0; i < owner.length; i++) {
    if (owner[i] === NONE) continue;
    const z = Math.floor(i / (wide * deep));
    const y = Math.floor((i - z * wide * deep) / wide);
    const spot = [i - wide * (y + deep * z), y, z];
    const { low, high } = boxes[owner[i]];
    for (let k = 0; k < 3; k++) {
      low[k] = Math.min(low[k], spot[k]);
      high[k] = Math.max(high[k], spot[k]);
    }
  }
  // Primeiro a tinta das que vão juntas; por último a base, depois de quem ficou preso nela.
  const when = (turn: number) => (turn === -1 ? pieces.length : turn);
  const line = pieces.map((_, id) => id).sort((a, b) => (pieces[a].way === "base" ? 1 : 0) - (pieces[b].way === "base" ? 1 : 0) || when(pieces[a].turn) - when(pieces[b].turn));
  const pegs = rule ? pegsOf(grid, { owner, pieces }, rule) : [];
  const made: (Manifold | null)[] = pieces.map(() => null);
  const past = new Uint8Array(pieces.length);
  let rest = solidOf(kit, solid);
  for (const [index, id] of line.entries()) {
    if (index === line.length - 1) {
      made[id] = rest;
      break;
    }
    const low = boxes[id].low.map((value) => Math.max(0, value - 5));
    const span = boxes[id].high.map((value, k) => Math.min(size[k] - 1, value + 5) - low[k] + 1) as Vec;
    const mine = new Float32Array(span[0] * span[1] * span[2]);
    const others = new Float32Array(mine.length);
    for (let z = 0, at = 0; z < span[2]; z++) {
      for (let y = 0; y < span[1]; y++) {
        let cell = low[0] + wide * (y + low[1] + deep * (z + low[2]));
        for (let x = 0; x < span[0]; x++, at++, cell++) {
          if (label[cell] === id) mine[at] = 1;
          else if (label[cell] !== NONE && !past[label[cell]]) others[at] = 1;
        }
      }
    }
    blur(mine, span);
    blur(others, span);
    for (let i = 0; i < mine.length; i++) mine[i] = mine[i] + others[i] < 1e-3 ? -0.5 : (mine[i] - others[i]) / (mine[i] + others[i]);
    const [sx, sy, sz] = span;
    const [ox, oy, oz] = [0, 1, 2].map((k) => from[k] + low[k] * step);
    const field = ([px, py, pz]: Readonly<Vec>) => {
      const [x, y, z] = [(px - ox) / step, (py - oy) / step, (pz - oz) / step];
      const [x0, y0, z0] = [Math.floor(x), Math.floor(y), Math.floor(z)];
      if (x0 < 0 || y0 < 0 || z0 < 0 || x0 >= sx - 1 || y0 >= sy - 1 || z0 >= sz - 1) return -1;
      const [u, v, w] = [x - x0, y - y0, z - z0];
      const at = x0 + sx * (y0 + sy * z0);
      const layer = sx * sy;
      const mix = (i: number) => (mine[i] * (1 - u) + mine[i + 1] * u) * (1 - v) + (mine[i + sx] * (1 - u) + mine[i + sx + 1] * u) * v;
      return mix(at) * (1 - w) + mix(at + layer) * w;
    };
    const bounds = { min: [ox, oy, oz] as Vec, max: [ox + (sx - 1) * step, oy + (sy - 1) * step, oz + (sz - 1) * step] as Vec };
    // Parte grande aguenta malha de corte mais aberta: o desfoque já alisou a divisa.
    const edge = step * (mine.length > 3e5 ? 2.2 : 1.5);
    const cutter = kit.Manifold.levelSet(field, bounds, edge, 0);
    const [taken, left] = rest.split(cutter);
    cutter.delete();
    let own = taken;
    if (gap > 0 && pieces[id].with < 0) {
      const tight = kit.Manifold.levelSet(field, bounds, edge, erf(gap / (Math.SQRT2 * BLUR * step)));
      own = taken.intersect(tight);
      tight.delete();
      taken.delete();
    }
    // Lasca que o corte solta não é peça: a da parte some, a do resto fica onde está.
    const bits = own.decompose();
    if (bits.length > 1) {
      const good = bits.filter((bit) => bit.volume() > crumb);
      own.delete();
      own = kit.Manifold.union(good);
    }
    bits.forEach((bit) => bit.delete());
    past[id] = 1;
    rest.delete();
    rest = left;
    if (own.isEmpty()) own.delete();
    else made[id] = own;
  }
  if (rule) {
    for (const { spot, along, joins } of pegs) {
      const long = rule.depth * 2 + 0.6;
      const tilt = Math.acos(Math.max(-1, Math.min(1, along[2]))) * (180 / Math.PI);
      const spin = Math.atan2(along[1], along[0]) * (180 / Math.PI);
      const straight = kit.Manifold.cylinder(long, (rule.diameter + rule.gap) / 2, (rule.diameter + rule.gap) / 2, 24, true);
      const drill = straight.rotate([0, tilt, spin]).translate(spot);
      straight.delete();
      for (const id of joins) {
        const before = made[id];
        if (!before) continue;
        made[id] = before.subtract(drill);
        before.delete();
      }
      drill.delete();
    }
  }
  const solids = made.map((one) => {
    if (!one) return null;
    const bits = one.decompose();
    const kept = bits.filter((bit) => bit.volume() > crumb);
    const whole = kept.length === bits.length ? one : kit.Manifold.union(kept);
    const out = whole.isEmpty() ? null : plain(whole);
    bits.forEach((bit) => bit.delete());
    if (whole !== one) whole.delete();
    one.delete();
    return out;
  });
  return { solids, pegs };
}

/** Pino na direção da saída, onde há material de sobra dos dois lados. */
function pegsOf({ size: [wide, deep, tall], step, from }: Grid, { owner, pieces }: Pick<Plan, "owner" | "pieces">, { diameter, depth }: PegRule): Peg[] {
  const pegs: Peg[] = [];
  const at = (x: number, y: number, z: number) => (x < 0 || y < 0 || z < 0 || x >= wide || y >= deep || z >= tall ? NONE : owner[Math.round(x) + wide * (Math.round(y) + deep * Math.round(z))]);
  pieces.forEach(({ way, out, volume }, id) => {
    if (way !== "chunk" || !out || volume < 60 || pieces[id].with >= 0) return;
    const side: Vec = Math.abs(out[2]) < 0.9 ? [-out[1], out[0], 0] : [0, -out[2], out[1]];
    const long = Math.hypot(...side);
    const u = side.map((value) => value / long) as Vec;
    const v: Vec = [out[1] * u[2] - out[2] * u[1], out[2] * u[0] - out[0] * u[2], out[0] * u[1] - out[1] * u[0]];
    const reach = depth / step;
    const wall = (diameter / 2 + 0.8) / step;
    const ring = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4) * wall, Math.sin((i * Math.PI) / 4) * wall]);
    const spots: { spot: Vec; other: number; room: number }[] = [];
    for (let cell = 0; cell < owner.length; cell++) {
      if (owner[cell] !== id) continue;
      const z = Math.floor(cell / (wide * deep));
      const y = Math.floor((cell - z * wide * deep) / wide);
      const x = cell - wide * (y + deep * z);
      const other = at(x - out[0] * 1.2, y - out[1] * 1.2, z - out[2] * 1.2);
      if (other === NONE || other === id || pieces[other].turn < pieces[id].turn) continue;
      let fits = true;
      for (let s = 0.25; s <= 1 && fits; s += 0.25) {
        for (const [a, b] of [[0, 0], ...ring]) {
          const [dx, dy, dz] = [0, 1, 2].map((k) => a * u[k] + b * v[k]);
          const far = reach * s + 1;
          if (at(x + dx + out[0] * far, y + dy + out[1] * far, z + dz + out[2] * far) !== id || at(x + dx - out[0] * far, y + dy - out[1] * far, z + dz - out[2] * far) !== other) {
            fits = false;
            break;
          }
        }
      }
      if (fits) spots.push({ spot: [x, y, z], other, room: 0 });
    }
    if (!spots.length) return;
    // O primeiro fica no meio do lugar que serve; o segundo, o mais longe dele, trava o giro.
    const middle = [0, 1, 2].map((k) => spots.reduce((sum, { spot }) => sum + spot[k], 0) / spots.length);
    const far = (a: ArrayLike<number>, b: ArrayLike<number>) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const first = spots.reduce((a, b) => (far(b.spot, middle) < far(a.spot, middle) ? b : a));
    const second = spots.reduce((a, b) => (far(b.spot, first.spot) > far(a.spot, first.spot) ? b : a));
    const apart = far(second.spot, first.spot) * step;
    const third = apart > diameter * 3 ? spots.reduce((a, b) => (far(b.spot, second.spot) > far(a.spot, second.spot) ? b : a)) : null;
    for (const { spot, other } of third ? [second, third] : [first]) pegs.push({ spot: spot.map((value, k) => from[k] + (value - out[k] * 0.5) * step) as Vec, along: out, joins: [id, other] });
  });
  return pegs;
}
