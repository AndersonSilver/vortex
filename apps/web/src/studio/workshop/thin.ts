/**
 * Volume e casca de uma malha como o fatiador os vê: o que está dentro de outro sólido não conta, e
 * parede fina não gasta duas cascas. A conta comum soma face por face, e erra nesses dois casos.
 */
import type { Skin } from "../estimate";

const LEVELS = 64;
const LINES = 90;
/** Espalha os cortes sem ritmo: em passo fixo, uma parede podia cair sempre no vão ou sempre em cima. */
const places = (count: number, from: number, to: number) => Array.from({ length: count }, (_, i) => from + ((i + ((i * 0.61803 + 0.37) % 1)) / count) * (to - from));

interface Hit {
  at: number;
  /** 1 ao entrar no material, -1 ao sair. */
  turn: number;
  /** Quanto a face encara a reta: 1 é de frente. */
  front: number;
  /** A face é mais lado que tampa. */
  upright: boolean;
}

/** Junta os sólidos que se cruzam e entrega cada trecho cheio da reta. */
function spans(line: Hit[], each: (from: Hit, to: Hit) => void) {
  line.sort((a, b) => a.at - b.at || b.turn - a.turn);
  let depth = 0;
  let since = line[0];
  for (const hit of line) {
    if (!depth) since = hit;
    depth += hit.turn;
    if (!depth && hit.at > since.at) each(since, hit);
  }
}

/** O primeiro de `sorted` que não é menor que `value`. */
function firstFrom(sorted: number[], value: number): number {
  let [low, high] = [0, sorted.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    if (sorted[middle] < value) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** O que mais uma ferramenta pode querer saber da mesma passada. */
export interface Deep {
  /** Os vãos embaixo do que está no ar: chão, teto e área, de três em três. */
  gaps: number[];
  /** Área das paredes e sombra da peça na mesa, em mm². */
  sides: number;
  shadow: number;
}

export function skinOf(vertices: ArrayLike<number>, triangles: ArrayLike<number>, shell: { side: number; up: number; down: number }, deep?: Deep): Skin & { contact: number } {
  const [min, max] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  for (let i = 0; i < vertices.length; i++) {
    min[i % 3] = Math.min(min[i % 3], vertices[i]);
    max[i % 3] = Math.max(max[i % 3], vertices[i]);
  }
  const size = max.map((value, k) => value - min[k]);
  if (!(Math.min(...size) > 0)) return { volume: 0, shell: 0, overhang: 0, contact: 0 };
  let [volume, skin, overhang, contact] = [0, 0, 0, 0];

  // Cada eixo tem as suas retas; as deitadas medem o lado, a em pé mede tampa e fundo.
  for (const axis of [0, 1, 2] as const) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    const [us, vs] = [places(u === 2 ? LEVELS : LINES, min[u], max[u]), places(v === 2 ? LEVELS : LINES, min[v], max[v])];
    const cell = (size[u] * size[v]) / (us.length * vs.length);
    const lines: Hit[][] = [];
    for (let i = 0; i < triangles.length; i += 3) {
      const [a, b, c] = [triangles[i] * 3, triangles[i + 1] * 3, triangles[i + 2] * 3];
      const [au, av, bu, bv, cu, cv] = [vertices[a + u], vertices[a + v], vertices[b + u], vertices[b + v], vertices[c + u], vertices[c + v]];
      // Área com sinal, vista ao longo da reta: positiva é face que olha para a frente.
      const seen = (bu - au) * (cv - av) - (bv - av) * (cu - au);
      if (!seen) continue;
      const u0 = firstFrom(us, Math.min(au, bu, cu));
      const v0 = firstFrom(vs, Math.min(av, bv, cv));
      const [u1, v1] = [Math.max(au, bu, cu), Math.max(av, bv, cv)];
      if (!(us[u0] < u1) || !(vs[v0] < v1)) continue;
      const e1 = [0, 1, 2].map((k) => vertices[b + k] - vertices[a + k]);
      const e2 = [0, 1, 2].map((k) => vertices[c + k] - vertices[a + k]);
      const normal = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const front = Math.abs(normal[axis]) / Math.hypot(...normal);
      const upright = Math.hypot(normal[0], normal[1]) * shell.side >= Math.abs(normal[2]) * (normal[2] > 0 ? shell.up : shell.down);
      const inside = (pu: number, pv: number, qu: number, qv: number, x: number, y: number) => {
        // Metade aberta por lado: reta em cima da aresta conta em um triângulo só.
        const side = (qu - pu) * (y - pv) - (qv - pv) * (x - pu);
        return side * seen > 0 || (side === 0 && (seen > 0 ? qv > pv || (qv === pv && qu < pu) : qv < pv || (qv === pv && qu > pu)));
      };
      for (let j = v0; j < vs.length && vs[j] < v1; j++) {
        for (let k = u0; k < us.length && us[k] < u1; k++) {
          const [x, y] = [us[k], vs[j]];
          if (!inside(au, av, bu, bv, x, y) || !inside(bu, bv, cu, cv, x, y) || !inside(cu, cv, au, av, x, y)) continue;
          const s = ((x - au) * (cv - av) - (y - av) * (cu - au)) / seen;
          const t = ((bu - au) * (y - av) - (bv - av) * (x - au)) / seen;
          (lines[j * us.length + k] ??= []).push({ at: vertices[a + axis] + s * e1[axis] + t * e2[axis], turn: seen > 0 ? -1 : 1, front, upright });
        }
      }
    }
    lines.forEach((line) => {
      let below = min[2];
      spans(line, (from, to) => {
        const length = to.at - from.at;
        volume += (length * cell) / 3;
        if (axis === 2) {
          const tops = (to.upright ? 0 : shell.up) + (from.upright ? 0 : shell.down);
          skin += cell * Math.min(length, tops);
          // Só o que olha para baixo de verdade: 45 graus exatos ainda sai sem suporte.
          if (from.front > 0.712) {
            if (from.at < min[2] + 0.25) contact += cell / from.front;
            else {
              overhang += cell / from.front;
              deep?.gaps.push(below, from.at, cell);
            }
          }
          if (deep && below === min[2]) deep.shadow += cell;
          below = to.at;
          return;
        }
        // A outra direção deitada vê melhor a parede que está de lado para esta.
        for (const { front, upright } of [from, to]) {
          if (!upright || !(front > 0)) continue;
          const area = share(front) * (cell / front);
          skin += area * Math.min(shell.side, (length * front) / 2);
          if (deep) deep.sides += area;
        }
      });
    });
  }
  return { volume, shell: Math.min(volume, skin), overhang, contact };
}

/** Peso de cada direção na mesma parede: as duas somam 1. */
const share = (front: number) => front * front;
