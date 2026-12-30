/**
 * As malhas da litofania: placas cuja espessura muda ponto a ponto com a claridade da foto. Contra a
 * luz, o fino brilha e o grosso escurece.
 *
 * Todas saem na posição de imprimir, em pé: x é a largura, z é a altura e a frente olha para -y.
 */
import { clamp, mix, TAU, type P3 } from "./field";
import { boundsOf, insidePoly, type Point, type Poly } from "./geometry";
import { stitch, type Shell } from "./mug";

export interface Sheet {
  /** Claridade em cada lugar da foto, de 0 a 1. `u` da esquerda para a direita, `v` de baixo para cima. */
  tone: (u: number, v: number) => number;
  thin: number;
  thick: number;
  /** Distância entre dois pontos da grade, em mm. */
  cell: number;
  /** Mostra a peça com a luz passando. */
  lit: boolean;
}

/** Quanto da luz ainda passa no ponto mais grosso: o PLA branco nunca chega ao preto. */
const FLOOR = 0.22;
/** Espessura para um tom. A luz cai em potência com a espessura; por isso o logaritmo. */
const depthOf = ({ tone, thin, thick }: Sheet, u: number, v: number) => mix(thin, thick, Math.log(FLOOR + (1 - FLOOR) * tone(u, v)) / Math.log(FLOOR));

/** Cor da luz que atravessa: do marrom-escuro ao branco quente. */
const glowOf = (tone: number): P3 => {
  const t = tone ** 1.6;
  return [mix(0.075, 1, t ** 0.8), mix(0.03, 0.84, t), mix(0.014, 0.58, t ** 1.25)];
};

/** Junta à malha a luz de cada ponto. O que não tem luz própria (as tampas) fica escuro. */
const glowing = (shell: Shell, lights: P3[]): Shell => {
  const glow = new Float32Array(shell.points.length).fill(0.06);
  lights.forEach((light, i) => glow.set(light, i * 3));
  return { ...shell, glow };
};

/** Distância do centro até o contorno em cada direção, para contorno sem dobra vista do centro. */
function reachOf(outline: Poly[], [cx, cy]: Point): (angle: number) => number {
  const STEPS = 7200;
  const reach = new Float64Array(STEPS + 1);
  const ring = outline[0].outer;
  for (let k = 0; k < STEPS; k++) {
    const angle = (k / STEPS) * TAU;
    const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
    let best = 0;
    for (let i = 0; i < ring.length; i++) {
      const [ax, ay] = [ring[i][0] - cx, ring[i][1] - cy];
      const next = ring[(i + 1) % ring.length];
      const [ex, ey] = [next[0] - cx - ax, next[1] - cy - ay];
      const cross = dx * ey - dy * ex;
      if (Math.abs(cross) < 1e-12) continue;
      const far = (ax * ey - ay * ex) / cross;
      const along = (ax * dy - ay * dx) / cross;
      if (far > best && along >= -1e-9 && along <= 1 + 1e-9) best = far;
    }
    reach[k] = best;
  }
  reach[STEPS] = reach[0];
  return (angle) => {
    const at = (((angle / TAU) % 1) + 1) % 1 * STEPS;
    const i = Math.min(STEPS - 1, Math.floor(at));
    return mix(reach[i], reach[i + 1], at - i);
  };
}

/**
 * Placa plana de contorno qualquer. `outline` é a placa inteira e `window`, a parte com foto; entre as
 * duas fica uma aba de espessura cheia. A grade é quadrada no meio e se deforma até o contorno.
 */
export function flatSheet(outline: Poly[], window: Poly[], sheet: Sheet): Shell {
  const box = boundsOf(outline)!;
  const photo = boundsOf(window)!;
  const center: Point = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
  const [hw, hh] = [(box.maxX - box.minX) / 2, (box.maxY - box.minY) / 2];
  const [nx, ny] = [Math.ceil((hw * 2) / sheet.cell / 2) * 2, Math.ceil((hh * 2) / sheet.cell / 2) * 2];
  const reach = reachOf(outline, center);
  const columns = nx + 1;
  const total = columns * (ny + 1);
  const border: number[] = [];
  for (let i = 0; i < nx; i++) border.push(i);
  for (let j = 0; j < ny; j++) border.push(j * columns + nx);
  for (let i = nx; i > 0; i--) border.push(ny * columns + i);
  for (let j = ny; j > 0; j--) border.push(j * columns);
  const points = new Float32Array((total + border.length + 1) * 3);
  const glow = sheet.lit ? new Float32Array(points.length).fill(0.08) : undefined;
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const [u, v] = [(i / nx) * 2 - 1, (j / ny) * 2 - 1];
      const ring = Math.max(Math.abs(u), Math.abs(v));
      let [x, y] = [center[0], center[1]];
      if (ring > 0) {
        const [bx, by] = [(u / ring) * hw, (v / ring) * hh];
        // Perto do meio a grade segue reta; a deformação cresce até o contorno, devagar onde ele entra.
        const edge = reach(Math.atan2(by, bx)) / Math.hypot(bx, by);
        const stretch = mix(1, edge, ring ** (edge < 1 ? Math.min(1.5, (0.8 * edge) / (1 - edge)) : 1.5));
        x += bx * ring * stretch;
        y += by * ring * stretch;
      }
      const at = (j * columns + i) * 3;
      const inside = window.some((poly) => insidePoly([x, y], poly));
      const [s, t] = [clamp((x - photo.minX) / (photo.maxX - photo.minX)), clamp((y - photo.minY) / (photo.maxY - photo.minY))];
      points.set([x, sheet.thick - (inside ? depthOf(sheet, s, t) : sheet.thick), y - box.minY], at);
      glow?.set(inside ? glowOf(sheet.tone(s, t)) : [0.09, 0.045, 0.025], at);
    }
  }
  border.forEach((index, k) => points.set([points[index * 3], sheet.thick, points[index * 3 + 2]], (total + k) * 3));
  points.set([center[0], sheet.thick, center[1] - box.minY], (total + border.length) * 3);
  const faces = new Uint32Array((nx * ny * 2 + border.length * 3) * 3);
  let f = 0;
  const face = (a: number, b: number, c: number) => {
    faces[f++] = a;
    faces[f++] = b;
    faces[f++] = c;
  };
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * columns + i;
      const [b, c, d] = [a + 1, a + columns + 1, a + columns];
      // A diagonal acompanha o quadrante, para a grade não dobrar nos cantos.
      if (i < nx / 2 === j < ny / 2) {
        face(a, b, c);
        face(a, c, d);
      } else {
        face(a, b, d);
        face(b, c, d);
      }
    }
  }
  const last = total + border.length;
  border.forEach((index, k) => {
    const next = (k + 1) % border.length;
    face(index, total + k, total + next);
    face(index, total + next, border[next]);
    face(last, total + next, total + k);
  });
  return { points, faces, ...(glow ? { glow } : {}) };
}

/** Beirada lisa em cima e embaixo da folha curva, em mm. */
export const RIM = 3.2;

/** Folha curva que para em pé sozinha. `radius` é o das costas e `half`, metade do arco. */
export function curvedSheet(width: number, height: number, radius: number, half: number, sheet: Sheet): Shell {
  const [nx, ny] = [Math.ceil(width / sheet.cell), Math.ceil(height / sheet.cell)];
  const rings: P3[][] = [];
  const lights: P3[] = [];
  for (let i = 0; i <= nx; i++) {
    const along = (i / nx) * width;
    const angle = (i / nx) * half * 2 - half;
    const at = (depth: number, z: number): P3 => [Math.sin(angle) * (radius + depth), radius - Math.cos(angle) * (radius + depth), z];
    const ring: P3[] = [];
    for (let j = 0; j <= ny; j++) {
      const z = (j / ny) * height;
      const inside = along > RIM && along < width - RIM && z > RIM && z < height - RIM;
      const [u, v] = [(along - RIM) / (width - RIM * 2), (z - RIM) / (height - RIM * 2)];
      ring.push(at(inside ? depthOf(sheet, u, v) : sheet.thick, z));
      lights.push(inside ? glowOf(sheet.tone(u, v)) : [0.09, 0.045, 0.025]);
    }
    ring.push(at(0, height), at(0, 0));
    lights.push([0.5, 0.36, 0.22], [0.5, 0.36, 0.22]);
    rings.push(ring);
  }
  const shell = stitch(rings, false);
  return sheet.lit ? glowing(shell, lights) : shell;
}

/** Cilindro para pôr a luz dentro. A foto se repete `times` vezes na volta, com uma no centro da frente. */
export function roundSheet(radius: number, height: number, times: number, sheet: Sheet): Shell {
  const [nx, ny] = [Math.ceil((TAU * radius) / sheet.cell), Math.ceil(height / sheet.cell)];
  const rings: P3[][] = [];
  const lights: P3[] = [];
  const ringAt = (reach: (i: number) => number, z: number) => Array.from({ length: nx }, (_, i): P3 => [Math.sin((i / nx) * TAU) * reach(i), -Math.cos((i / nx) * TAU) * reach(i), z]);
  for (let j = 0; j <= ny; j++) {
    const z = (j / ny) * height;
    const v = (z - RIM) / (height - RIM * 2);
    const inside = v > 0 && v < 1;
    const place = (i: number) => {
      const turn = (i / nx) * times + 0.5;
      return turn - Math.floor(turn);
    };
    // Duas cópias da foto não se tocam: entre elas corre um friso cheio.
    const seam = (i: number) => Math.min(place(i), 1 - place(i)) * ((TAU * radius) / times) < 1.2;
    rings.push(ringAt((i) => radius + (inside && !seam(i) ? depthOf(sheet, place(i), v) : sheet.thick), z));
    for (let i = 0; i < nx; i++) lights.push(inside && !seam(i) ? glowOf(sheet.tone(place(i), v)) : [0.12, 0.06, 0.033]);
  }
  for (const z of [height, 0]) {
    rings.push(ringAt(() => radius, z));
    for (let i = 0; i < nx; i++) lights.push([0.9, 0.7, 0.45]);
  }
  const shell = stitch(rings, true);
  return sheet.lit ? glowing(shell, lights) : shell;
}
