/** Peças esculpidas de presente: a luva de lata, o vaso de rosto e a miniatura de pet. */
import { clamp, disc, egg, flow, join, meet, mix, noise, profile, smooth, spin, TAU, tube, type Box, type Field, type Knot } from "./field";
import { plan, skinned, type Form, type Spec } from "./forms";
import { groove, pelt } from "./vases";

const { abs, atan2, cos, max, min, PI, sin, sqrt } = Math;
const len = (x: number, y: number) => sqrt(x * x + y * y);
const n = (spec: Spec, key: string) => Number(spec[key]);
const FAR: Field = () => 30;
const anyOf = (fields: Field[]): Field => (x, y, z) => fields.reduce((d, field) => min(d, field(x, y, z)), 30);
const both = (field: Field): Field => (x, y, z) => field(abs(x), y, z);

/** O rosto como apoio: acha a frente dele, põe risco e bolha acompanhando a curva. */
function skinOn(host: Field, from = -90) {
  const front = (x: number, z: number) => {
    let y = from;
    for (let i = 0; i < 80; i++) {
      const d = host(x, y, z);
      if (d < 0.01) break;
      y += max(0.02, d * 0.8);
    }
    return y;
  };
  const line = (dots: [number, number, number?][], r: number, out = 0): Field =>
    tube(flow(dots.map(([x, z, thick]): Knot => [x, 0, z, thick ?? r]), 6).map(([x, , z, thick]): Knot => [x, front(x, z) - out, z, thick]));
  const spot = (x0: number, z0: number, rx: number, rz: number, thick: number, roll = 0): Field => {
    const y0 = front(x0, z0);
    const lean = (atan2(front(x0 + 1, z0) - front(x0 - 1, z0), 2) * 180) / PI;
    const rise = (atan2(front(x0, z0 + 1) - front(x0, z0 - 1), 2) * 180) / PI;
    return (x, y, z) => {
      const [a, b] = spin(x - x0, y - y0, lean);
      const [c, e] = spin(z - z0, b, rise);
      const [p, q] = roll ? spin(a, c, roll) : [a, c];
      return egg(p, e, q, rx, thick, rz);
    };
  };
  return { front, line, spot };
}
const arc = (x0: number, z0: number, w: number, h: number): [number, number][] => [-1, -0.6, 0, 0.6, 1].map((t) => [x0 + w * t, z0 + h * (1 - t * t)]);

// ---- Porta-lata ----

/** Parede com textura, lisa atrás do desenho, com alça de caneca se quiser. Os aros ficam por conta do modelo. */
export function canSleeve(spec: Spec): Form {
  const [inner, radius, low, high] = [n(spec, "inner"), n(spec, "radius"), n(spec, "low"), n(spec, "high")];
  const [clear, band] = [n(spec, "clear"), n(spec, "band")];
  const wall = plan(() => radius);
  const skin = skinned(String(spec.skin), wall);
  const middle = (low + high) / 2;
  const tall = high - low;
  const arm = (() => {
    if (!n(spec, "handle")) return FAR;
    const [reach, a, b] = [radius + 23, low + tall * 0.06 + 3, high - tall * 0.05 - 2];
    // As duas pontas sobem a 45 graus: a alça imprime em pé, sem suporte.
    const path = flow([[radius - 2, 0, a, 8], [radius + 13, 0, a + 11, 6.6], [reach - 1, 0, a + 24, 6], [reach + 1, 0, (a + b) / 2, 6], [reach - 2, 0, b - 23, 6.2], [radius + 12, 0, b - 11, 6.8], [radius - 2, 0, b, 8]], 8);
    const round = tube(path.map(([x, y, z, r]): Knot => [x, y, z, r]));
    return ((x, y, z) => meet(round(x, y, z), abs(y) - 6.4, 4)) as Field;
  })();
  const body: Field = (x, y, z) => {
    const r = len(x, y);
    let d = r - radius;
    if (d > -4 && d < 4 && z > low - 2 && z < high + 2) {
      const s = atan2(x, -y) * radius;
      // Janela lisa de cantos macios, com um filete em volta dela.
      const [p, q] = [abs(s) - clear + 7, abs(z - middle) - band + 7];
      const away = clear ? len(max(p, 0), max(q, 0)) + min(max(p, q), 0) - 7 : 20;
      d -= skin(x, y, z) * smooth(0.4, 2.2, away) * smooth(0, 1.6, z - low) * smooth(0, 1.6, high - z);
      if (clear && String(spec.skin) !== "smooth") d -= 1 * smooth(1.1, 0.5, abs(away - 0.6));
    }
    d = join(d, arm(x, y, z), 2.5);
    return max(d, inner - r, low - z, z - high);
  };
  const reach = radius + 3;
  return { body, box: { x: [-reach, n(spec, "handle") ? radius + 36 : reach], y: [-reach, reach], z: [low, high] } };
}

// ---- Vaso de rosto ----

export const FACES3D = { dream: "Dormindo", smile: "Sorrindo", beard: "Barbudo", zen: "Zen", skull: "Caveira" } as const;
export const WEARS = { none: "Nada", band: "Faixa com nó", flowers: "Coroa de flores", glasses: "Óculos", laurel: "Folhas" } as const;
/** Medidas no tamanho de desenho: a base cilíndrica leva o nome. */
export const HEAD = { tall: 132, base: 24, plinth: 37, mouth: 120 } as const;

export function headVase(spec: Spec): Form {
  const [kind, wear, part] = [String(spec.kind), String(spec.wear), String(spec.part)];
  const scale = n(spec, "scale");
  const skull = kind === "skull";
  const [B, top] = [HEAD.base, HEAD.mouth];
  const eyeZ = 88;
  const neck = profile(skull ? [[B - 2, 26], [B + 6, 20], [B + 16, 20], [B + 30, 27]] : [[B - 2, 30], [B + 7, 20.5], [B + 16, 20.5], [B + 30, 26]]);
  const cranium: Field = (x, y, z) => join(egg(x, y - 2, z - 92, 41, 45, 43), egg(x, y + 7, z - 66, skull ? 27 : 29, 30, skull ? 24 : 27), 14);
  const base: Field = (x, y, z) => join(cranium(x, y, z), max(neck.field(x, y, z), z - 66), 7);
  const face: Field = (x, y, z) => {
    const m = abs(x);
    let d = base(x, y, z);
    if (d > 22) return d;
    if (skull) {
      // Maçã do rosto, têmpora funda, órbita, nariz e dentes.
      d = join(d, egg(m - 23, y + 27, z - 73, 10, 9.5, 6.5), 8);
      d = join(d, egg(m - 14, y + 36, z - 101, 12, 6, 5), 9);
      d = meet(d, -egg(m - 43, y + 12, z - 84, 9, 16, 15), 6);
      const [a, c] = spin(m - 15.5, z - 86, 12);
      d = meet(d, -egg(a, y + 45, c, 11, 17, 10), 3.5);
      const nose = max(egg(m - 2.6, y + 43, z - 71, 4.4, 12, 7.4), 0.7 - m);
      d = meet(d, -nose, 1.6);
      // Duas fileiras de dentes.
      if (y < -8 && z > 42 && z < 64) {
        const t = atan2(x, -(y + 2)) * 34;
        const tooth = abs((((t / 5.6) % 1) + 1.5) % 1 - 0.5) * 5.6;
        const zone = smooth(23, 19, abs(t));
        d -= 1 * zone * smooth(9.6, 5.4, abs(z - 54));
        d += zone * (groove(tooth - 2.8, 0.75, 1.7) + groove(z - 54 - 0.004 * t * t, 0.8, 1.8)) * smooth(9, 6.6, abs(z - 54));
      }
      return d;
    }
    // Órbita rasa com a pálpebra, nariz, maçãs, queixo.
    d = meet(d, -egg(m - 15.5, y + 50, z - eyeZ - 0.5, 12, 12, 8.4), 7);
    d = join(d, egg(m - 15.5, y + 34.6, z - eyeZ + 1, 9.4, 8, 6.8), 2.2);
    d = join(d, noseOf(x, y, z), 4.5);
    d = join(d, egg(m - 5, y + 43.6, z - 72.6, 3.9, 4.6, 3.6), 2);
    d = join(d, egg(m - 22, y + 27, z - 70, 11, 9, 10), 9);
    d = join(d, egg(x, y + 31, z - 47, 10.5, 8, 7.5), 8);
    // Boca: afunda os cantos.
    d = meet(d, -egg(m - 11.4, y + 42, z - 60, 3, 5, 3), 4);
    // Orelha em concha.
    const [ex, ey] = spin(m - 41.5, y - 3, -22);
    const long = kind === "zen" ? 6 : 0;
    const ear = egg(ex, ey, z - 80 + long / 2, 4.6, 9.6, 14 + long);
    const bowl = egg(ex - 5, ey + 1, z - 82, 4.4, 6.4, 9.4);
    d = join(d, meet(ear, -bowl, 1.6), 2);
    if (long) d = join(d, egg(m - 42, y - 1, z - 60, 3.6, 4, 7), 3);
    return d;
  };
  const noseOf = tube([[0, -39, eyeZ + 4, 3.2], [0, -43, 81, 3.6], [0, -48.6, 74.6, 5]]);
  const { front, line, spot } = skinOn(face);
  const dark: Field[] = [];
  const rosy: Field[] = [];
  const hair: Field[] = [];
  const pale: Field[] = [];
  if (!skull) {
    for (const side of [-1, 1]) {
      const x0 = side * 15.5;
      if (kind === "smile") {
        dark.push(spot(x0, eyeZ, 5, 6.2, 2.6));
        pale.push(spot(x0 - 1.7, eyeZ + 2.2, 1.7, 1.9, 3.5));
      } else {
        dark.push(line(arc(x0, eyeZ + 0.6, 8.6, -4.8), 1.25, 0.1));
        if (kind === "dream") for (const [a, b, c] of [[3.4, 2.4, 3.6], [6.2, 3.4, 2.6], [8.4, 3.6, 1]]) {
          const z0 = eyeZ + 0.6 - 4.8 * (1 - (a / 8.6) ** 2);
          dark.push(line([[x0 + side * a, z0], [x0 + side * (a + b * 0.45), z0 - c * 0.7], [x0 + side * (a + b), z0 - c]], 0.85, 0.3));
        }
      }
      const thick = kind === "beard" ? 2.3 : 1.35;
      (kind === "beard" ? hair : dark).push(line([[x0 - side * 7.4, eyeZ + 13.4, thick], [x0 + side * 1, eyeZ + 16.4, thick * 1.05], [x0 + side * 9.6, eyeZ + 12.8, thick * 0.5]], thick, 0.2));
      if (kind === "smile") for (const [a, b] of [[-3, 0], [1.6, 2], [3, -2.4]]) dark.push(spot(side * 23 + a, 72 + b, 0.95, 0.95, 0.9));
    }
    // Lábios: dois lóbulos em cima, um embaixo, e o risco da boca.
    const wide = kind === "smile" ? 1.35 : 1;
    if (kind === "smile") {
      dark.push(line([[-12.5, 63], [-7, 58.6], [0, 57.2], [7, 58.6], [12.5, 63]], 1.3, 0.2));
      rosy.push(line([[-6, 53.8, 1], [0, 53, 1.9], [6, 53.8, 1]], 1.6, 0));
    } else {
      rosy.push(line([[-9.6 * wide, 60, 0.7], [-5, 61.4, 2], [-1.6, 62.4, 2.2], [0, 61.6, 2], [1.6, 62.4, 2.2], [5, 61.4, 2], [9.6 * wide, 60, 0.7]], 2, 0.1));
      rosy.push(line([[-8, 59.4, 0.8], [-3.4, 57.4, 2.4], [0, 57, 2.6], [3.4, 57.4, 2.4], [8, 59.4, 0.8]], 2.4, 0.1));
      dark.push(line([[-9.4 * wide, 60, 0.5], [-4, 59.6, 0.75], [0, 59.9, 0.8], [4, 59.6, 0.75], [9.4 * wide, 60, 0.5]], 0.7, 2.1));
    }
    if (kind === "zen") rosy.push(spot(0, eyeZ + 9.5, 2.4, 2.4, 2.2));
    if (kind === "beard") {
      const strands = (x: number, y: number, z: number) => 0.9 * sin((atan2(x, -y) * 34 + 3 * noise(x * 0.08, y * 0.08, z * 0.1)) * 1.45 + 0.5 * sin(z * 0.16));
      hair.push((x, y, z) => {
        const m = abs(x);
        const shell = join(egg(x, y + 9, z - 58, 33.5, 32, 25), egg(x, y + 26, z - 42, 18, 17, 14), 9);
        if (shell > 5) return shell;
        // Linha da barba: sobe na costeleta, desce em volta da boca.
        const edge = 64 + max(0, m - 13) * 0.75 + (y > -8 ? (y + 8) * 1.2 : 0);
        let d = meet(shell - strands(x, y, z), (z - edge) * 0.72, 3);
        d = meet(d, -egg(x, y + 41, z - 59.6, 11.6, 18, 5), 2);
        return max(d * 0.85, y - 9);
      });
      for (const side of [-1, 1]) hair.push(line([[side * 0.6, 67.4, 3], [side * 6, 66.6, 3.7], [side * 12, 63, 3], [side * 17.4, 63.4, 1.6], [side * 20, 66, 0.8]], 3, 0.6));
    }
  } else {
    // Fundo escuro das órbitas e do nariz.
    dark.push(both((x, y, z) => { const [a, c] = spin(x - 15.5, z - 86, 12); return max(egg(a, y + 45, c, 11.6, 18, 10.6), -egg(a, y + 45, c, 10.2, 16, 9.2), base(x, y, z) + 1.2); }));
  }

  const rim: Record<string, Field> = {
    none: FAR,
    band: (() => {
      const knot = front(0, 107) - 3;
      return ((x, y, z) => {
        const lift = 107 - 0.02 * y;
        const twist = 1.5 * sin((z - lift) * 1.25 + 0.4 * noise(x * 0.12, y * 0.12, 1));
        const wrap = max(abs(cranium(x, y, z) - 1.6 - 0.25 * twist) - 2.4, abs(z - lift) - 7.6);
        const m = abs(x);
        const bow = egg(...(spin(m - 9.5, z - lift - 2.5, -20).flatMap((v, i) => (i ? [y - knot - 1, v] : [v])) as [number, number, number]), 9.6, 4.6, 5.2) + groove(z - lift - 2 - (m - 9) * 0.35, 0.9, 1.1) * smooth(4, 7, m);
        return join(meet(wrap, -30, 1), join(bow, egg(x, y - knot + 1.4, z - lift, 4.6, 5, 6), 1), 1.4) * 0.85;
      }) as Field;
    })(),
    flowers: (() => {
      const count = 11;
      const spots = Array.from({ length: count }, (_, i) => {
        const t = (i / count) * TAU;
        const [r, z0] = [i % 2 ? 6.6 : 8.6, 109.5 + (i % 3) * 1.4];
        let far = 60;
        while (cranium(sin(t) * far, -cos(t) * far, z0) > 1.2 && far > 10) far -= 0.3;
        return { t, r, z0, x: sin(t) * far, y: -cos(t) * far };
      });
      return ((x, y, z) => {
        if (abs(z - 110) > 18) return abs(z - 110) - 12;
        let d = 30;
        for (const { t, r, z0, x: cx, y: cy } of spots) {
          const [u, v] = [(x - cx) * cos(t) + (y - cy) * sin(t), (x - cx) * sin(t) - (y - cy) * cos(t)];
          const w = z - z0;
          const far = len(u, w);
          if (far > r + 10 || abs(v) > 14) { d = min(d, max(far - r - 3, abs(v) - 8)); continue; }
          const k = (Math.round((atan2(u, w) / TAU) * 5) / 5) * TAU;
          const [p, q] = [u * cos(k) - w * sin(k), u * sin(k) + w * cos(k)];
          const petal = egg(p, v - 1 - 0.03 * q * q, q - r * 0.58, r * 0.44, 2.1, r * 0.5);
          d = min(d, join(petal, egg(u, v - 2, w, r * 0.26, 2.6, r * 0.26), 0.5));
        }
        return d * 0.9;
      }) as Field;
    })(),
    laurel: (() => {
      const leaves = Array.from({ length: 22 }, (_, i) => {
        const side = i % 2 ? 1 : -1;
        const k = Math.floor(i / 2);
        const t = side * (0.16 + k * 0.27);
        const z0 = 104 + k * 0.5;
        let far = 60;
        while (cranium(sin(t) * far, -cos(t) * far, z0) > 1 && far > 10) far -= 0.3;
        return { t, side, z0, up: k % 2 ? 1 : -1, x: sin(t) * far, y: -cos(t) * far };
      });
      return ((x, y, z) => {
        if (abs(z - 107) > 18) return abs(z - 107) - 12;
        let d = 30;
        for (const { t, side, z0, up, x: cx, y: cy } of leaves) {
          const [u, v, w] = [((x - cx) * cos(t) + (y - cy) * sin(t)) * side, (x - cx) * sin(t) - (y - cy) * cos(t), z - z0];
          if (len(u, w) > 22) { d = min(d, len(u, w) - 12); continue; }
          const [a, b] = spin(u - 4, w - up * 4.4, up * 34);
          d = min(d, egg(a, v - 1.4 - 0.06 * abs(b) * abs(b), b, 8, 2, 3.7) + groove(b, 0.5, 0.6));
        }
        const stem = max(abs(cranium(x, y, z) - 0.8) - 1.6, abs(z - 104.5) - 1.5);
        return min(d, stem) * 0.9;
      }) as Field;
    })(),
    glasses: (() => {
      const y0 = front(16, eyeZ) - 4.5;
      const temple = both(tube([[31, y0 + 3, eyeZ + 3, 1.7], [40.5, -16, eyeZ + 2.4, 1.7], [44, 2, eyeZ + 1, 1.7]]));
      const bridge = tube(flow([[-5, y0 + 0.5, eyeZ + 2, 1.7], [0, y0 - 1.4, eyeZ + 4.4, 1.7], [5, y0 + 0.5, eyeZ + 2, 1.7]], 5));
      const lens = both((x, y, z) => { const [a, b] = spin(x - 17.5, y - y0 - 0.5, 14); const r = (abs(a / 12.6) ** 2.6 + abs((z - eyeZ) / 11) ** 2.6) ** (1 / 2.6); return len((r - 1) * 11, b) - 1.9; });
      return ((x, y, z) => min(join(lens(x, y, z), bridge(x, y, z), 1), temple(x, y, z)) * 0.9) as Field;
    })(),
  };

  const solid: Field = (x, y, z) => face(x, y, z);
  const onto = (field: Field, deep = 1.4): Field => (x, y, z) => {
    const d = field(x, y, z);
    return d > 3 ? d : max(d, -solid(x, y, z) - deep, z - top - 8);
  };
  const sized = (field: Field): Field => (x, y, z) => field(x / scale, y / scale, z / scale) * scale;
  const boxOf = (x: number, y0: number, y1: number, z0: number, z1: number): Box => ({ x: [-x * scale, x * scale], y: [y0 * scale, y1 * scale], z: [z0 * scale, z1 * scale] });
  if (part === "dark") return { body: sized(onto(anyOf(dark), skull ? 1.2 : 1.4)), box: boxOf(44, -62, 0, 44, 112) };
  if (part === "pale") return { body: sized(onto(anyOf(pale))), box: boxOf(26, -62, 0, 70, 104) };
  if (part === "rosy") return { body: sized(onto(anyOf(rosy))), box: boxOf(32, -62, 0, 44, 110) };
  if (part === "hair") return { body: sized(onto(anyOf(hair), 1.2)), box: boxOf(44, -64, 12, 24, 112) };
  if (part === "wear") return { body: sized(onto(rim[wear] ?? FAR, 1.6)), box: boxOf(64, -66, 62, 74, 128) };

  const wall = n(spec, "wall") / scale;
  const drain = n(spec, "drain");
  return {
    body: sized((x, y, z) => {
      let d = max(solid(x, y, z), B - 1.5 - z);
      d = meet(d, z - top, 2.6);
      if (d > 3) return d;
      const r = len(x, y);
      // O vão desce em funil até o pescoço, para caber raiz e imprimir liso.
      const room = max(cranium(x, y, z) + wall + 2.4, (54 - z + max(0, r - 12) * 0.7) * 0.8);
      const mouth = max(cranium(x, y, z) + wall + 0.6, 100 - z);
      d = meet(d, -min(room, mouth), 1.6);
      if (drain) d = max(d, -max(r - 4 / scale, z - 60));
      return d;
    }),
    box: boxOf(52, -58, 52, B - 2, top + 1),
  };
}

/** A planta do vaso, só na tela: roseta de suculenta ou folhas compridas que caem como cabelo. */
export function plantForm(spec: Spec): Form {
  const [scale, rosette] = [n(spec, "scale"), spec.kind === "rosette"];
  const Z = HEAD.mouth - 4;
  const leaves: Field[] = [];
  if (rosette) {
    for (const [count, tilt, long, wide, turn] of [[9, 74, 25, 9, 0], [9, 56, 23, 8.4, 0.35], [8, 38, 20, 7.4, 0.1], [6, 22, 15, 6, 0.5], [4, 8, 11, 4.4, 0]] as const)
      for (let i = 0; i < count; i++) {
        const t = (i / count) * TAU + turn;
        leaves.push((x, y, z) => {
          const [u, v] = [x * cos(t) + y * sin(t), y * cos(t) - x * sin(t)];
          const [s, h] = spin(z - Z, u, tilt);
          return egg(h + 0.012 * s * s - 1, v, s - long * 0.62, 3.4, wide * (0.72 + 0.26 * clamp(s / long)), long * 0.66) * 0.8;
        });
      }
  } else {
    for (let i = 0; i < 54; i++) {
      const [t, k] = [i * 2.39996, 0.25 + 0.75 * sqrt((i % 18) / 18)];
      const [c, s, r, h] = [cos(t), sin(t), 26 * k, 30 - 16 * k + 8 * noise(i, 1, 2)];
      const reach = 22 + 26 * k;
      leaves.push(tube(flow([[c * r * 0.5, s * r * 0.5, Z - 4, 1.5], [c * (r * 0.5 + reach * 0.32), s * (r * 0.5 + reach * 0.32), Z + h * 0.8, 1.9], [c * (r * 0.5 + reach * 0.72), s * (r * 0.5 + reach * 0.72), Z + h * 0.72, 1.6], [c * (r * 0.5 + reach), s * (r * 0.5 + reach), Z + h * 0.1 - 6 * k, 0.6]], 5)));
    }
  }
  const soil: Field = (x, y, z) => max(len(x, y) - 32, abs(z - Z + 4) - 3);
  const all = anyOf([...leaves, soil]);
  return { body: (x, y, z) => all(x / scale, y / scale, z / scale) * scale, box: { x: [-62 * scale, 62 * scale], y: [-62 * scale, 62 * scale], z: [(Z - 12) * scale, (Z + 46) * scale] } };
}

// ---- Miniatura de pet ----

export const PET_EARS = { point: "Em pé", fold: "Dobrada", drop: "Caída", long: "Comprida", round: "Redonda", tufted: "Com pincel" } as const;
export const PET_MUZZLES = { flat: "Achatado", short: "Curto", medium: "Médio", long: "Comprido" } as const;
export const PET_TAILS = { up: "Para cima", curl: "Enrolado", thin: "Fino", bushy: "Peludo", stub: "Cotoco" } as const;
export const PET_COATS = { none: "Uma cor", chest: "Peito e patas", mask: "Máscara e pontas", patches: "Manchas", stripes: "Rajado", saddle: "Manto nas costas", dots: "Pintas" } as const;
export const PET_FURS = { short: "Curto", long: "Comprido" } as const;
export const PET = { tall: 84, base: 13, radius: 37 } as const;

export function petFigure(spec: Spec): Form {
  const [ears, muzzle, tail, coat, fur, part] = ["ears", "muzzle", "tail", "coat", "fur", "part"].map((key) => String(spec[key]));
  const cat = spec.kind === "cat";
  const scale = n(spec, "scale");
  const fat = n(spec, "chubby");
  const long = fur === "long";
  const reach = { flat: 3, short: 6.5, medium: 11, long: 16 }[muzzle] ?? 8;
  const HZ = 58;
  const torso: Field = (x, y, z) => join(egg(x, y - 5, z - 17, 20.5 * fat, 19 * fat, 21), egg(x, y + 1, z - 30, 14.5 * fat, 13.5, 19), 9);
  const legs = both(tube([[8.6, -9, 26, 6.6], [9.4, -14, 13, 5.7], [9.8, -16, 4.6, 5.6]]));
  const paws = both((x, y, z) => egg(x - 10, y + 19, z - 4, 7, 8.4, 5.2));
  const thighs = both((x, y, z) => egg(x - 17.5 * fat, y - 2, z - 11.5, 9.6, 14.5, 13));
  const feet = both((x, y, z) => egg(x - 21 * fat, y + 11, z - 4, 6.4, 10, 5));
  const skull: Field = (x, y, z) => join(egg(x, y + 4, z - HZ, cat ? 25.5 : 24, 22, 20.5), egg(abs(x) - 11, y + 9, z - HZ + 7, 12.5, 13, 10.5), 8);
  const snout: Field = (x, y, z) => {
    const w = cat ? 6.4 : 5.6;
    const pads = egg(abs(x) - w, y + 22 + reach * 0.55, z - HZ + 9.4, w + 2.6, reach * 0.62 + 6, 6);
    const bridge = egg(x, y + 20 + reach * 0.4, z - HZ + 5.5, cat ? 6 : 8, reach * 0.7 + 6, 7);
    const chin = egg(x, y + 19 + reach * 0.4, z - HZ + 14, 6.4, reach * 0.5 + 6, 4.6);
    return join(join(pads, bridge, 3), chin, 2.4);
  };
  const EAR = {
    point: { x: cat ? 15.5 : 14, z: HZ + 14, turn: cat ? 20 : 12, half: cat ? 10.5 : 9, high: cat ? 19 : 22 },
    tufted: { x: 15, z: HZ + 14, turn: 18, half: 10, high: 24 },
    fold: { x: 15.5, z: HZ + 14, turn: 24, half: 10, high: 12 },
    round: { x: 18, z: HZ + 15, turn: 30, half: 9.5, high: 0 },
  }[ears as "point"];
  const local = (x: number, y: number, z: number): [number, number, number] => {
    const [u, h] = spin(abs(x) - EAR.x, z - EAR.z, -EAR.turn);
    return [u, y + 3, h];
  };
  const outline = (u: number, h: number, inset: number) => {
    if (ears === "round") return len(u, h - 2) - 10.5 + inset;
    const [half, high] = [EAR.half - inset, EAR.high + 5 - inset * 1.7];
    const r = (half * half + high * high) / (2 * half);
    return meet(max(len(u + r - half, h + 4) - r, len(u - r + half, h + 4) - r), h - EAR.high + inset * 1.5, ears === "tufted" ? 1.5 : 3);
  };
  const standing: Field = (x, y, z) => {
    if (!EAR || z < HZ) return 30;
    const [u, v, h] = local(x, y, z);
    let d = meet(outline(u, h, 0), abs(v) - 4.6 + 0.02 * u * u, 3.2);
    if (ears === "tufted") d = min(d, tuft(u, v, h));
    // Ponta dobrada para a frente.
    if (ears === "fold") d = join(d, meet(max(outline(u, (8.4 - h) * 1.05, 0.4), h - 12), abs(v + 6.6 - 0.24 * (h - 11) + 0.02 * u * u) - 1.9, 1.6) * 0.92, 1.6);
    return d;
  };
  const tuft = tube([[0, 0, 19, 2], [0.6, 0.4, 25, 1.3], [1.6, 1, 30, 0.6]]);
  const hanging = both(
    ears === "long"
      ? (x, y, z) => { const a = x - 23.5 - 0.045 * (HZ + 12 - z) * clamp((HZ + 12 - z) / 10); return egg(a, y + 1, z - HZ + 7, 4.2, 9.4 - 0.12 * (z - HZ + 7), 23) * 0.86; }
      : (x, y, z) => { const [a, c] = spin(x - 22.6, z - HZ - 5, 12); return egg(a, y + 3, c, 4.4, 9 - 0.12 * c, 13.4) * 0.86; },
  );
  const drops = ears === "drop" || ears === "long";
  const wag: Field = {
    up: tube(flow([[0, 20, 9, 5], [2, 29, 14, 4.8], [4, 32, 26, 4.2], [7, 29, 38, 3]], 7)),
    curl: tube(flow([[0, 20, 10, 5.4], [1, 28, 17, 5.4], [3, 31, 28, 5.2], [6, 26, 37, 5], [9, 19, 36, 4.4], [9, 18, 30, 3.4]], 7)),
    thin: tube(flow([[0, 22, 4.6, 4.2], [14, 27, 4.4, 4.2], [27, 18, 4.4, 4.1], [31, 3, 4.4, 4], [28, -11, 4.6, 3.7], [20, -21, 5, 2.9]], 9)),
    bushy: ((x, y, z) => egg(...((p) => [x - 6, p[0], p[1]] as [number, number, number])(spin(y - 27, z - 25, -14)), 8.4, 8.6, 19)) as Field,
    stub: ((x, y, z) => egg(x, y - 24, z - 13, 4.6, 5, 6)) as Field,
  }[tail] ?? FAR;
  const tuftBase = tube([[0, 17, 4, 6], [3, 25, 12, 6]]);
  const smoothBody: Field = (x, y, z) => {
    let d = join(torso(x, y, z), legs(x, y, z), 3.4);
    d = join(d, thighs(x, y, z), 3);
    d = join(d, min(paws(x, y, z), feet(x, y, z)), 1.8);
    d = join(d, wag(x, y, z), 1.6);
    if (tail === "bushy") d = join(d, tuftBase(x, y, z), 4);
    d = join(d, skull(x, y, z), 2.6);
    d = join(d, snout(x, y, z), 2.6);
    if (EAR) d = join(d, standing(x, y, z), 2.6);
    if (long) {
      // Juba no peito e bochechas cheias.
      d = join(d, egg(x, y + 11, z - 33, 13, 8, 12), 5);
      d = join(d, egg(abs(x) - 20, y + 3, z - HZ + 9, 8, 11, 10), 6);
    }
    return d;
  };
  const shape: Field = (x, y, z) => {
    let d = smoothBody(x, y, z);
    if (d > 3) return d;
    const m = abs(x);
    if (long) d -= pelt(x * 1.15, y * 1.15, z * 1.15, 1.8) * mix(1.05, 0.3, smooth(-14, -21, y) * smooth(44, 50, z)) * smooth(3, 7, z);
    // Dedos.
    if (z < 9) for (const [cx, near] of [[10, -23], [21 * fat, -16]]) for (const c of [-2.1, 2.1]) d += groove(m - cx - c, 0.5, y < near + 3 && abs(m - cx) < 5 ? 1.1 : 0);
    return d;
  };
  const { front, line, spot } = skinOn(smoothBody, -60);
  const [ex, ez] = [cat ? 11.6 : 10.8, HZ + 1.5];
  const dark: Field[] = [];
  const pale: Field[] = [];
  const iris: Field[] = [];
  for (const side of [-1, 1]) {
    const x0 = side * ex;
    if (n(spec, "iris")) {
      iris.push(spot(x0, ez, 5.6, 5.9, 2));
      dark.push(spot(x0 - side * 0.3, ez, cat ? 2.5 : 3.6, cat ? 4.7 : 4, 2.9));
      dark.push(line(arc(x0, ez + 1.4, 6, 4.6), 0.75, 0.5));
    } else dark.push(spot(x0, ez, 4.8, 5.6, 2.6));
    pale.push(spot(x0 - 1.6, ez + 2.1, 1.5, 1.6, 3.4), spot(x0 + 1.5, ez - 2, 0.8, 0.8, 3.2));
    // Boca em W, sob o focinho.
    dark.push(line([[0, HZ - 9.4], [side * 1.6, HZ - 12.2], [side * 5, HZ - 13], [side * 8, HZ - 11]], 0.75, 0.1));
    if (cat) for (const [z0, z1] of [[HZ - 6.4, HZ - 5], [HZ - 9.4, HZ - 10.4]]) dark.push(line([[side * 14, z0], [side * 19, (z0 + z1) / 2], [side * 24, z1]], 0.6, 0.15));
  }
  const noseZ = HZ - 4.6;
  const y0 = front(0, noseZ);
  const nose: Field = (x, y, z) => egg(x, y - y0 - 0.4, z - noseZ - 0.05 * abs(x), cat ? 3.2 : 4.5, 2.8, cat ? 2.2 : 3.2);
  if (!cat) dark.push(nose);
  dark.push(line([[0, noseZ - 1.6], [0, HZ - 9.4]], 0.75, 0.1));

  const onto = (field: Field, deep = 1.2): Field => (x, y, z) => {
    const d = field(x, y, z);
    return d > 3 ? d : max(d, -shape(x, y, z) - deep);
  };
  const lift = PET.base;
  const sized = (field: Field): Field => (x, y, z) => field(x / scale, y / scale, z / scale - lift) * scale;
  const boxOf = (x: number, y0: number, y1: number, z0: number, z1: number): Box => ({ x: [-x * scale, x * scale], y: [y0 * scale, y1 * scale], z: [(z0 + lift) * scale, (z1 + lift) * scale] });
  const over = ears === "tufted" ? 104 : 100;
  if (part === "dark") return { body: sized(onto(anyOf(dark))), box: boxOf(28, -56, 0, 38, 72) };
  if (part === "pale") return { body: sized(onto(anyOf(pale))), box: boxOf(20, -44, 0, 50, 68) };
  if (part === "iris") return { body: sized(onto(anyOf(iris))), box: boxOf(20, -44, 0, 50, 68) };
  if (part === "pink") {
    const inner: Field = (x, y, z) => {
      if (!EAR || z < HZ + 4 || ears === "fold") return 30;
      const [u, v, h] = local(x, y, z);
      return max(outline(u, h, 3.4), abs(v + 4.6 - 0.02 * u * u + 0.3) - 1.1);
    };
    return { body: sized(onto(anyOf(cat ? [inner, nose] : [inner]))), box: boxOf(36, -56, 6, 46, over) };
  }
  if (part === "collar") {
    // Coleira na linha do pescoço, com a medalha.
    const chest: Field = (x, y, z) => { const d = join(join(torso(x, y, z), legs(x, y, z), 3.4), thighs(x, y, z), 3); return long ? join(d, egg(x, y + 11, z - 33, 13, 8, 12), 5) : d; };
    const ring: Field = (x, y, z) => { const c = z - 39.5 - 0.2 * (y + 2); return max(abs(chest(x, y, z) - 0.8) - 1.5, abs(c) - 2.1) * 0.9; };
    const tagY = front(0, 31.6) - 1;
    const tag: Field = (x, y, z) => disc(x, z - 31.4, y - tagY - 0.2, 4.4, 1.5, 0.6);
    return { body: sized(onto((x, y, z) => min(ring(x, y, z), tag(x, y, z)), 1.5)), box: boxOf(24, -34, 24, 26, 52) };
  }
  if (part === "coat") {
    const mask: Field = (x, y, z) => {
      const m = abs(x);
      const muzzleZone = max(egg(x, y + 26 + reach * 0.5, z - HZ + 9, 13, reach * 0.8 + 11, 9.6), -30);
      if (coat === "chest") return min(muzzleZone, max(egg(x, y + 15, z - 28, 11, 11, 17), z - 45), z - 7.5 + (y > 12 ? 20 : 0), egg(x, y + 24, z - HZ - 9, 3.6, 12, 12));
      if (coat === "mask") return min(egg(x, y + 24, z - HZ + 4, 15.5, 17, 14), z - 8, HZ + 15 - z - (m < 8 ? -12 : 0), drops ? 24.5 - m : 30, y < -14 && z < 20 ? 30 : wag(x, y, z) - 1 + (y < 22 && tail !== "thin" ? 9 : 0) + (tail === "thin" && y > 24 ? 9 : 0));
      if (coat === "patches") return max((0.1 - noise(x / 17 + 5, y / 17 + 2, z / 17 + 7)) * 17, muzzleZone < 2 ? 2 - muzzleZone : -9);
      if (coat === "saddle") return min(max(-y + 3 + (z > 45 ? 6 : 0), 6 - z), max(HZ + 6 - z, -y - 19 - (m < 4 ? 0 : 4)));
      if (coat === "dots") return max((0.3 - noise(x / 6.5 + 2, y / 6.5, z / 6.5)) * 8, muzzleZone < 1 ? 1 - muzzleZone : -9);
      // Rajado: listras no corpo e o M da testa.
      const wave = z + 3.4 * noise(x / 12, y / 12, z / 15) + 0.22 * y;
      const flank = max((0.3 - sin((wave / 8.6) * TAU)) * 1.35, -13 - y + (z > 40 ? 12 : 0));
      const brow = max(abs(((m / 4.6) % 1) - 0.5) * 4.6 - 1.05, m - 11.5, HZ + 9 + m * 0.1 - z, y + 4);
      return min(flank, brow);
    };
    const thin: Field = (x, y, z) => {
      const d = shape(x, y, z);
      return abs(d) > 4 ? abs(d) - 1 : max(abs(d + (long ? 0 : 0.3)) - (long ? 0.8 : 0.6), mask(x, y, z) * 0.75, 0.6 - z);
    };
    return { body: sized(thin), box: boxOf(46, -52, 46, 0, over) };
  }
  if (part === "drops") return { body: sized((x, y, z) => max(hanging(x, y, z) - (long ? 0.7 * pelt(x, y, z, 1.8) : 0), -shape(x, y, z) - 2)), box: boxOf(36, -22, 20, HZ - 36, HZ + 22) };
  return { body: sized((x, y, z) => max(shape(x, y, z), -0.6 - z)), box: boxOf(46, -52, 46, -0.6, over) };
}
