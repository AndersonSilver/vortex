/**
 * Barril que veste a lata: tábuas com veio, aros de metal com rebites, plaquinha na frente, alça de
 * madeira e, se quiser, a espuma escorrendo pela borda.
 *
 * Imprime em pé e sem suporte: tudo o que salta da parede nasce em rampa de 45 graus.
 */
import { egg, flow, join, meet, mix, noise, smooth, TAU, tube, type Field, type Knot } from "./field";
import { patch } from "./cloth";
import type { Form, Spec } from "./forms";

const { abs, atan2, cos, exp, floor, max, min, round, sin, sqrt } = Math;
const len = (x: number, y: number) => sqrt(x * x + y * y);
const FAR = 30;
const bump = (x: number, w: number) => exp(-((x / w) ** 2));
const FLOOR = 3;

/** Quanto a parede tem na ponta e quanto a barriga passa dela. */
export const BARREL = { wall: 4, belly: 4.4 } as const;
export const barrelRadius = (inner: number, tall: number, z: number) => inner + BARREL.wall + BARREL.belly * (1 - ((2 * z) / tall - 1) ** 2);

/** A altura e a meia largura de cada aro. */
export function hoopsOf(hoops: number, tall: number) {
  const [low, high] = [tall * 0.1, tall * 0.88];
  const at = hoops === 2 ? [low, high] : hoops === 3 ? [low, tall * 0.24, high] : [low, tall * 0.25, tall * 0.73, high];
  return at.map((z, i) => ({ z, half: hoops > 2 && i > 0 && i < at.length - 1 ? 2.6 : 3.6 }));
}

export const BOARDS = { plank: "Tábua", shield: "Escudo", oval: "Oval", ribbon: "Faixa", none: "Sem placa" } as const;
/** O contorno da placa, com meia largura `w` e meia altura `h` em volta do zero. */
export function boardDots(kind: string, w: number, h: number): [number, number][] {
  if (kind === "oval") return Array.from({ length: 28 }, (_, i) => [w * cos((i / 28) * TAU), h * sin((i / 28) * TAU)]);
  if (kind === "shield") return [[-w, h * 0.86], [-w * 0.5, h * 0.82], [0, h], [w * 0.5, h * 0.82], [w, h * 0.86], [w * 0.96, h * 0.1], [w * 0.72, -h * 0.46], [0, -h], [-w * 0.72, -h * 0.46], [-w * 0.96, h * 0.1]];
  if (kind === "ribbon") return [[-w, h * 0.8], [w, h * 0.8], [w - 6, 0], [w, -h * 0.8], [-w, -h * 0.8], [-w + 6, 0]];
  // Tábua lascada: cada quina num lugar.
  return [[-w, h - 1.6], [-w * 0.4, h], [w * 0.3, h - 0.9], [w - 0.8, h], [w, h * 0.3], [w - 1.6, h * 0.05], [w - 0.4, -h + 1], [w * 0.35, -h], [-w * 0.3, -h + 0.8], [-w + 1, -h], [-w + 0.2, -h * 0.35], [-w + 1.8, -h * 0.1]];
}

export function barrel(spec: Spec): Form {
  const n = (key: string) => Number(spec[key]);
  const [inner, tall, planks, hoops] = [n("inner"), n("tall"), n("planks"), n("hoops")];
  const [part, board, grip] = [String(spec.part), String(spec.board), String(spec.handle)];
  const foam = n("foam") === 1;
  const outer = (z: number) => barrelRadius(inner, tall, z);
  const turn = TAU / planks;

  /** Uma tábua do lado da outra, com o veio correndo para cima. */
  const wood = (theta: number, z: number, long: number) => {
    const at = theta / turn + 0.5;
    const plank = floor(at);
    const own = ((plank % planks) + planks) % planks;
    const across = (at - plank - 0.5) * long;
    const seam = long / 2 - abs(across);
    const chance = sin(own * 12.9898) * 43758.5453;
    const luck = chance - floor(chance);
    // Nó da madeira: o veio desvia em volta dele.
    const [kx, kz] = [across - (luck - 0.5) * long * 0.4, z - tall * (0.2 + 0.6 * ((luck * 7.3) % 1))];
    const knot = own % 3 === 1 ? exp(-(kx * kx) / 9 - (kz * kz) / 40) : 0;
    const swirl = noise((across + knot * 3.4) * 0.34 + own * 9, own * 5.1, z * 0.014);
    // O veio é um risco fino que acompanha as curvas de nível da madeira, como na tábua aplainada.
    const level = swirl * 4 + across * 0.16 + luck;
    const line = abs(level - round(level));
    const grain = swirl * 0.35 - 0.36 * bump(line, 0.12);
    // Olho do nó: dois anéis em volta dele.
    const eye = knot ? sqrt(kx * kx + kz * kz * 0.3) : 9;
    const rings = knot * 0.32 * (bump(eye - 0.5, 0.25) + bump(eye - 1.5, 0.25));
    // A junta é um corte estreito entre duas quinas quebradas.
    return (grain + 0.45 * (luck - 0.5) - rings) * smooth(0.3, 1, seam) - 0.35 * bump(seam, 1) - 0.85 * bump(seam, 0.36);
  };

  const bands = hoopsOf(hoops, tall);
  /** Cores por altura e peças coladas: o barril sai inteiro e quem corta é a faixa. */
  const apart = n("apart") === 1;
  const [lower, upper] = [n("low") || 0, n("high") || 0];
  const hoop = (r: number, theta: number, z: number) => {
    let d = FAR;
    for (const { z: at, half } of bands) {
      const off = z - at;
      if (abs(off) > half + 6) continue;
      const base = r - outer(at) - (outer(z) - outer(at)) * 0.8;
      // Dois frisos finos correm perto das beiradas.
      let band = meet(base - 1.7 + 0.3 * bump(half - abs(off) - 0.95, 0.24), abs(off) - half, 0.4);
      // Rebites de dois em dois.
      const step = TAU / 8;
      const near = (theta / step - round(theta / step)) * step * r;
      band = join(band, egg(abs(near) - 2.6, base - 1.6, off, 1.25, 1.05, 1.25), 0.15);
      // A rampa por baixo.
      d = min(d, max(band * 0.9, (base - 0.2 - max(0, off + half + 0.2) * 1.15) * 0.65));
    }
    return d;
  };

  const [bw, bh] = [n("boardW"), n("boardH")];
  const plate = board === "none" ? null : patch(boardDots(board, bw, bh));
  const middle = tall * 0.49;
  const nails: [number, number][] = board === "plank" || board === "ribbon" ? [[-bw + 5 + (board === "ribbon" ? 4 : 0), 0], [bw - 5 - (board === "ribbon" ? 4 : 0), 0]] : [];
  const boardAt = (r: number, s: number, z: number, lift: number) => {
    if (!plate || abs(s) > bw + 8 || abs(z - middle) > bh + 8) return FAR;
    const edge = plate(s, z - middle);
    const base = r - outer(middle) - (outer(z) - outer(middle));
    const face = base - 2.7 - lift - (board === "plank" && !apart ? 0.3 * noise(s * 0.07, 4, (z - middle) * 1.1) : 0) + (board === "plank" ? 0 : 0.6 * bump(edge + 2, 0.45));
    // Por baixo a placa nasce em rampa.
    return max(meet(edge * 0.95, face, 0.7), (base - max(0, -edge) * 1.05 - (z > middle ? 3 : 0.4)) * 0.68);
  };
  const nailAt = (r: number, s: number, z: number) => {
    let d = FAR;
    for (const [x, y] of nails) d = min(d, egg(s - x, r - outer(middle) - 2.8, z - middle - y, 1.7, 1.2, 1.7));
    return d;
  };

  const arm: { wood: Field; straps: Field } = (() => {
    if (grip === "none") return { wood: () => FAR, straps: () => FAR };
    const wall = inner + BARREL.wall;
    // A alça passa por baixo do aro de cima, para não sair com um pedaço da cor dele.
    const [low, high] = [tall * 0.17, tall * (apart ? 0.755 : 0.84)];
    // Quatro dedos cabem entre a alça e a barriga do barril.
    const out = wall + 35;
    const up = (part: number) => low + (high - low) * part;
    const path: Knot[] =
      grip === "straight"
        ? [[wall - 1, 0, low, 7.4], [wall + 15, 0, up(0.22), 7], [out - 6, 0, up(0.41), 6.8], [out - 2, 0, up(0.63), 7.4], [out - 5, 0, up(0.86), 6.8], [wall + 14, 0, high - 1, 6.8], [wall - 1, 0, high + 1, 7]]
        : [[wall, 0, low, 7.6], [wall + 14, 0, up(0.19), 7], [out - 8, 0, up(0.39), 6.5], [out, 0, up(0.63), 6.4], [out - 6, 0, up(0.87), 6.7], [wall + 15, 0, up(0.99), 7], [wall - 1, 0, high + 1, 7.4]];
    const body = tube(flow(path, 10));
    const wide = 7.4;
    return {
      wood: (x, y, z) => {
        const d = body(x, y, z);
        if (d > 5) return d;
        return meet(d, abs(y) - wide + 0.35 * noise(x * 0.5, y > 0 ? 3 : 8, z * 0.09), 2.4) - 0.3 * noise(y * 1.5, 2, z * 0.05 + x * 0.05);
      },
      straps: (x, y, z) => {
        const d = body(x, y, z);
        if (d > 5) return d;
        const near = min(abs(x - wall - 13), FAR);
        return max(meet(d - 1.1, abs(y) - wide - 1.1, 2.6), near - 2.4);
      },
    };
  })();

  /** Espuma: uma rosca de bolhas na borda e pingos de tamanhos diferentes. */
  const drips = Array.from({ length: 11 }, (_, i) => ({ at: (i / 11) * TAU + 0.35 * sin(i * 5.3), long: 7 + 13 * abs(sin(i * 2.39 + 0.6)), wide: 3.6 + 1.6 * abs(sin(i * 3.7)) }));
  const bubbles = Array.from({ length: 26 }, (_, i) => ({ at: (i / 26) * TAU, r: 3.6 + 1.5 * abs(sin(i * 4.1)), out: 0.9 * sin(i * 2.7), up: 0.9 * sin(i * 7.7) }));
  const fizz = Array.from({ length: 58 }, (_, i) => ({ at: (i / 58) * TAU + 0.05 * sin(i * 9.1), high: 0.15 + 1.35 * abs(sin(i * 1.93 + 0.4)), size: 1.5 + 1.1 * abs(sin(i * 3.31)) }));
  // Onde fica cada bolha, já calculado: só as vizinhas do ponto entram na conta.
  const lip = inner + 3.4;
  const big = bubbles.map(({ at, r, out, up }) => ({ x: sin(at) * (lip + out), y: -cos(at) * (lip + out), z: tall + 0.5 + up, r }));
  const small = fizz.map(({ at, high, size }) => ({ x: sin(at) * (lip + 0.6 + 4 * cos(high)), y: -cos(at) * (lip + 0.6 + 4 * cos(high)), z: tall + 0.4 + 4.2 * sin(high), r: size }));
  const around = (list: typeof big, theta: number, reach: number, blend: number, x: number, y: number, z: number, start: number) => {
    const { length } = list;
    const middle = round((theta / TAU) * length) + length;
    let d = start;
    for (let i = middle - reach; i <= middle + reach; i++) {
      const own = list[i % length];
      d = join(d, len(len(x - own.x, y - own.y), z - own.z) - own.r, blend);
    }
    return d;
  };
  const froth = (x: number, y: number, r: number, theta: number, z: number) => {
    if (!foam || z < tall - 32 || z > tall + 10) return FAR;
    let d = around(big, theta, 2, 1.6, x, y, z, FAR);
    if (apart) {
      // Sem os pingos, a espuma vira um colar gordo com bolhas miúdas por cima.
      const ring = len(r - lip - 0.4, (z - tall - 0.2) * 0.9) - 4.1 - 0.5 * noise(theta * 5, 2, z * 0.2);
      d = join(d, ring, 1.4);
      d = around(small, theta, 3, 0.6, x, y, z, d);
      return max(d, inner + 0.2 + 0.5 * max(0, z - tall - 2) - r, z - tall - 7.6);
    }
    for (const { at, long, wide } of drips) {
      let off = theta - at;
      off -= TAU * round(off / TAU);
      const s = off * r;
      if (abs(s) > wide + 9) continue;
      const base = r - outer(min(z, tall));
      const end = tall - long;
      // O pingo engorda na ponta.
      const run = meet(meet(abs(s) - wide * (0.62 + 0.3 * smooth(end + 5, tall, z)), base - 2.2, 1.6), max(end + 2.5 - z, z - tall - 1), 0.5);
      d = join(d, join(run, egg(s, base - 0.7, z - end - 3, wide * 0.8, 2.6, 3.4), 1.6), 1.6);
    }
    // Só por fora do vão, com a boca chanfrada para a lata entrar.
    return max(d, mix(outer(min(z, tall)) - 1.2, inner + 0.2 + 0.5 * max(0, z - tall - 2), smooth(tall - 3.5, tall - 0.4, z)) - r);
  };

  const body: Field = (x, y, z) => {
    const r = len(x, y);
    if (r < inner - 6 && z > FLOOR + 6) return inner - r;
    // A parede de dentro é um cilindro liso: ali a madeira de fora não muda nada.
    if (apart && r < inner + 0.8 && z > FLOOR + 6 && z < tall - 12) return max(inner - r, lower - z, upper ? z - upper : -FAR);
    const theta = atan2(x, -y);
    const base = r - outer(z);
    if (base > 12 && (x < 20 || grip === "none")) return base - 8;
    let staves = FAR;
    // As pontas das tábuas são chanfradas.
    staves = meet(meet(base - (abs(base) < 4 ? wood(theta, z, turn * r) : 0), z - tall, 1.4), -z, 0.6) * 0.8;
    const iron = min(hoop(r, theta, z), x > 0 ? arm.straps(x, y, z) : FAR);
    const s = theta * (inner + BARREL.wall + BARREL.belly);
    const sign = y < 0 ? boardAt(r, s, z, 0) : FAR;
    const pins = y < 0 ? nailAt(r, s, z) : FAR;
    const white = froth(x, y, r, theta, z);
    if (x > 0 && grip !== "none") staves = join(staves, arm.wood(x, y, z), 1.6);
    const bore = max(13 - r, min(inner - r, z - FLOOR));
    let d: number;
    if (apart) d = min(staves, iron, sign, white);
    else if (part === "metal") d = max(min(max(iron, -sign), pins), -white);
    else if (part === "board") d = max(sign, -pins, -white);
    else if (part === "foam") d = white;
    else if (part === "host") d = min(staves, iron, sign);
    else d = max(staves, -iron, -sign, -white);
    // O metal e a placa entram na madeira só o bastante para grudar.
    if (part === "metal" || part === "board") d = max(d, -base - 1.4);
    return max(d, bore, lower - z, upper ? z - upper : -FAR);
  };
  const reach = inner + BARREL.wall + BARREL.belly + 6;
  const all: Form["box"] = { x: [-reach, grip === "none" ? reach : inner + 56], y: [-reach, reach], z: [lower, upper ? upper + 1 : tall + (foam ? 8 : 1.5)] };
  return { body, box: part === "board" ? { x: [-bw - 3, bw + 3], y: [-reach, -8], z: [middle - bh - 4, middle + bh + 4] } : part === "foam" ? { ...all, x: [-reach, reach], z: [tall - 26, tall + 8] } : all };
}

/** Altura do meio da placa: é onde o desenho fica. */
export const boardMiddle = (tall: number) => tall * 0.49;
