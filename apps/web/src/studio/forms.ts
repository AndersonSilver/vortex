/**
 * Peças esculpidas de medidas livres: o cofrinho, o comedouro, o suporte de celular. Cada uma é uma
 * função dos ajustes da bancada, em mm de verdade. Quem faz a malha é o sculpt.ts.
 */
import { ball, block, clamp, disc, egg, flow, hoop, join, meet, noise, smooth, spin, TAU, tube, type Box, type Field, type Knot } from "./field";
import { flexi } from "./flexi";
import { barrel } from "./forms-barrel";
import { canSleeve } from "./forms-figures";
import { garment } from "./forms-garment";
import { AROUND, skinOf } from "./skins";
import { hollow, VASES, type Vase, type VaseKey } from "./vases";

/** Os ajustes de que a forma depende. `part` diz qual das partes, quando a peça tem mais de uma cor. */
export type Spec = Record<string, number | string>;

export interface Form {
  body: Field;
  box: Box;
  /** A superfície que o nome em relevo acompanha, quando não é a própria peça. */
  host?: Field;
}

const { abs, atan2, cos, exp, hypot, max, min, PI, round, sin, sqrt } = Math;
const len = (x: number, y: number) => sqrt(x * x + y * y);
const n = (spec: Spec, key: string) => Number(spec[key]);

// ---- Paredes com textura ----

/** Contorno visto de cima, dado pelo raio em cada direção (0 na frente), e a distância andada em volta dele. */
export function plan(radius: (theta: number) => number) {
  const STEPS = 1440;
  const run = new Float64Array(STEPS + 1);
  const at = (i: number): [number, number] => {
    const t = (i / STEPS) * TAU - PI;
    return [sin(t) * radius(t), -cos(t) * radius(t)];
  };
  for (let i = 0; i < STEPS; i++) {
    const [a, b] = [at(i), at(i + 1)];
    run[i + 1] = run[i] + hypot(b[0] - a[0], b[1] - a[1]);
  }
  const total = run[STEPS];
  const angle = (x: number, y: number) => atan2(x, -y);
  return {
    away: (x: number, y: number) => {
      const t = angle(x, y);
      const r = radius(t);
      const turn = (radius(t + 0.01) - radius(t - 0.01)) / 0.02 / max(r, 6);
      return (len(x, y) - r) / sqrt(1 + turn * turn);
    },
    /** Volta inteira = 1, a começar pelas costas. */
    along: (x: number, y: number) => {
      const i = ((angle(x, y) + PI) / TAU) * STEPS;
      const k = min(STEPS - 1, Math.floor(i));
      return (run[k] + (run[k + 1] - run[k]) * (i - k)) / total;
    },
    total,
  };
}
type Plan = ReturnType<typeof plan>;

/** As texturas da caneca em qualquer parede: a volta é ajustada para o desenho emendar nas costas. */
export function skinned(key: string, wall: Plan): (x: number, y: number, z: number) => number {
  if (key === "smooth") return () => 0;
  const { relief } = skinOf(key);
  const turns = max(1, round(wall.total / AROUND));
  return (x, y, z) => 1.25 * relief((wall.along(x, y) - 0.5) * turns * AROUND, z);
}

/** Folha de lados curvos, com ponta: meia largura `half` na base e altura `tall`. */
const petal = (u: number, h: number, half: number, tall: number) => {
  const r = (half * half + tall * tall) / (2 * half);
  return max(len(u + r - half, h) - r, len(u - r + half, h) - r);
};

// ---- Suporte de celular ----

/** Meia profundidade da base do suporte e o ponto em que as costas do celular tocam o apoio. */
export const PHONE = { depth: 46, back: 2, step: 10, lip: 7, slot: 13, panel: 5, name: 5, nameSink: 4 };
export const PHONE_PLANS = {
  rounded: "Arredondada",
  oval: "Oval",
  cloud: "Nuvem",
  facet: "Chanfrada",
  petals: "Gomos",
} as const;
export function phonePlan(kind: string, width: number): (theta: number) => number {
  const [w, d] = [width / 2, PHONE.depth];
  const rounded = (power: number, t: number) => (abs(sin(t) / w) ** power + abs(cos(t) / d) ** power) ** (-1 / power);
  if (kind === "oval") return (t) => rounded(2.5, t);
  if (kind === "cloud") return (t) => rounded(3.2, t) - 4.5 + 4.5 * sqrt(sin(5.5 * (t + PI)) ** 2 + 0.01);
  if (kind === "petals") return (t) => rounded(5, t) - 1.6 + 1.6 * sqrt(sin(11 * t) ** 2 + 0.02);
  if (kind === "facet") {
    const cut = 20;
    return (t) => {
      const [s, c] = [abs(sin(t)), abs(cos(t))];
      return 1 / max(s / w, c / d, (s + c) / (w + d - cut));
    };
  }
  return (t) => rounded(6, t);
}
/** Recuo da parede atrás do nome, em mm na profundidade. */
export const phoneWall = (thick: number, lean: number) => PHONE.back - (thick + 5) * cos(lean) - 1;

function phoneBase(spec: Spec): Form {
  const [width, floor, thick, tilt] = [n(spec, "width"), n(spec, "floor"), n(spec, "thick"), n(spec, "tilt")];
  const lean = ((90 - tilt) * PI) / 180;
  const [cl, sl] = [cos(lean), sin(lean)];
  const wall = plan(phonePlan(String(spec.outline), width));
  const skin = skinned(String(spec.skin), wall);
  const front = phoneWall(thick, lean);
  const groove = (front - PHONE.depth) / 2 + 1;
  const [name, tab, cable, feet] = [n(spec, "name") / 2 + 0.2, n(spec, "tab") / 2 + 0.3, n(spec, "cable"), n(spec, "feet")];
  const high = floor + PHONE.lip;
  // Os pés de borracha ficam perto da beirada, seja qual for o contorno.
  const pads = [0.85, PI - 0.7, PI + 0.7, TAU - 0.85].map((t) => {
    const r = phonePlan(String(spec.outline), width)(t > PI ? t - TAU : t) - 9.5;
    return [sin(t) * r, -cos(t) * r];
  });
  const body: Field = (x, y, z) => {
    let side = wall.away(x, y);
    const top = high + 1 - (floor * 0.45) * smooth(8, PHONE.depth, y);
    if (abs(side) < 4) side -= skin(x, y, z) * smooth(0.6, 3, z) * smooth(1, 6, (y < front ? PHONE.step : top) - z);
    let d = join(meet(side, z - PHONE.step, 4), meet(meet(side, (z - top) * 0.95, 7), front - y, 4), 5);
    if (d > 8) return d;
    // No sistema do apoio: `s` sobe por ele e `f` sai dele para a frente.
    const s = (y - PHONE.back) * sl + (z - floor) * cl;
    const f = (z - floor) * sl - (y - PHONE.back) * cl;
    d = meet(d, -max(-s, -f - 0.01, f - thick), 1);
    d = max(d, -max(abs(x) - tab, -s - PHONE.slot, f, -f - PHONE.panel - 0.35));
    if (name > 1) d = max(d, -max(abs(x) - name, abs(y - groove) - PHONE.name / 2 - 0.15, PHONE.step - PHONE.nameSink - z));
    if (cable) {
      // O plugue sobe por baixo, o fio sai por trás e a boca da frente deixa o som passar.
      d = max(d, -max(abs(x) - 8, front + 3.6 - y, y - PHONE.back, z - floor - 1));
      d = max(d, -max(abs(x) - 5, (abs(x) + z - 12) * 0.7, PHONE.back - y - 6));
      d = meet(d, -max(abs(x) - 9 - max(0, s - 2) * 0.35, -s, -f), 1.2);
    }
    if (feet) for (const [a, b] of pads) d = max(d, -max(len(x - a, y - b) - 5.2, z - 1.4));
    return max(d, -z);
  };
  return { body, box: { x: [-width / 2 - 3, width / 2 + 3], y: [-PHONE.depth - 3, PHONE.depth + 3], z: [0, high + 3] } };
}

// ---- Comedouro ----

export const PETS = { cat: "Gatinho", dog: "Cachorro", bear: "Ursinho", rabbit: "Coelho", plain: "Sem orelhas" } as const;
/** Largura da borda em cima e quanto o pé abre em relação a ela. */
const RIM = { extra: 4.5, flare: 5 };
/** Raio de fora do comedouro em cima, para a medida do pote e da aba dele. */
export const feederRadius = (bowl: number, lip: number) => bowl / 2 + 0.7 + lip + RIM.extra;

function feeder(spec: Spec): Form {
  const [bowl, lip, tall, feet] = [n(spec, "bowl"), n(spec, "lip"), n(spec, "height"), n(spec, "feet")];
  const [clear, band] = [n(spec, "clear"), n(spec, "band")];
  const hole = bowl / 2 + 0.7;
  const rim = feederRadius(bowl, lip);
  const wall = plan(() => rim);
  const skin = skinned(String(spec.skin), wall);
  const kind = String(spec.style) as keyof typeof PETS;
  const out = (z: number) => rim + RIM.flare * (1 - smooth(0, tall, z));
  const middle = tall / 2;
  const ring: Field = (x, y, z) => {
    const r = len(x, y);
    let side = (r - out(z)) * 0.99;
    if (abs(side) < 4) {
      // Atrás do nome a parede fica lisa.
      const free = clear && y < 0 ? max(smooth(clear - 3, clear + 3, abs(x)), smooth(band - 2, band + 2, abs(z - middle))) : 1;
      side -= skin(x, y, z) * smooth(1, 4, z) * smooth(4, 9, tall - z) * free;
    }
    return meet(side, z - tall, 7);
  };
  // As orelhas ficam na borda de trás, por fora da aba do pote.
  const ears = {
    cat: { at: 35, half: 23, high: 33, round: 5 },
    bear: { at: 38, half: 15.5, high: 0, round: 0 },
    rabbit: { at: 21, half: 12.5, high: 50, round: 0 },
    dog: { at: 0, half: 0, high: 0, round: 0 },
    plain: { at: 0, half: 0, high: 0, round: 0 },
  }[kind];
  const seat = hole + lip + 5.4;
  const outline = (u: number, h: number) => {
    if (kind === "cat") return meet((sqrt(u * u + 4) - 2 - ears.half * (1 - h / (ears.high + 4)) - 2.4 * sin(clamp(h / ears.high) * PI)) * 0.83, h - ears.high, 5);
    if (kind === "bear") return len(u, h - 8) - ears.half;
    return egg(u, 0, h - 16, ears.half * (1 - 0.1 * smooth(16, -10, h)), 40, 34);
  };
  /** Lugar na orelha: de lado, para fora e para cima. */
  const local = (x: number, y: number): [number, number] => {
    const [a, b] = spin(abs(x), y, -ears.at);
    return [a, b - seat];
  };
  const ear: Field = (x, y, z) => {
    const h = z - tall;
    if (!ears.half || y < 0 || h < -34) return 20;
    const [u, v] = local(x, y);
    // Do lado de fora a orelha nasce da parede, a 45 graus.
    return meet(max(outline(u, max(h, -2)), (v - 4 - min(0, h + 1) * 1) * 0.7), -v - 4 + max(0, h - 4) * 0.02, 4);
  };
  const flap: Field = (x, y, z) => {
    // Orelha caída: uma gota encostada na parede, que some nela antes de chegar à mesa.
    const u = (atan2(abs(x), -y) - 1.36) * rim;
    const h = (z - 6) / (tall - 5);
    const half = 11 + 10 * smooth(1.05, 0.25, h) - 5 * smooth(0.2, -0.05, h);
    const shape = max(meet(abs(u) - half, 8 - z + (u * u) / 30, 8), z - tall + 0.6 + (u * u) / 60) * 0.8;
    return meet(shape, len(x, y) - out(z) - 5.4 * smooth(4, 22, z), 4);
  };
  const whole: Field = (x, y, z) => {
    let d = ring(x, y, z);
    if (ears.half) d = join(d, ear(x, y, z), 4);
    return d;
  };
  const reach = rim + RIM.flare + 8;
  const box: Box = { x: [-reach, reach], y: [-reach, reach], z: [0, tall + (kind === "rabbit" ? 54 : kind === "plain" || kind === "dog" ? 2 : 34)] };
  if (spec.part === "inner") {
    if (kind === "dog") return { body: (x, y, z) => max(flap(x, y, z), out(z) - 1 - len(x, y), -z), box };
    return {
      body: (x, y, z) => {
        const h = z - tall;
        if (y < 0 || h < -4) return 20;
        const [u, v] = local(x, y);
        // Desenho de dentro da orelha, meio milímetro para fora da face da frente.
        return max(outline(u, h) + (kind === "rabbit" ? 4.4 : 5), abs(v + 3.6) - 1.1, 2 - h);
      },
      box: { ...box, y: [0, reach], z: [tall - 2, box.z[1]] },
    };
  }
  return {
    body: (x, y, z) => {
      let d = whole(x, y, z);
      d = meet(d, hole - len(x, y), 1.4);
      if (feet) d = max(d, -max(len(abs(x) - (hole + rim + RIM.flare) * 0.354, abs(y) - (hole + rim + RIM.flare) * 0.354) - 5.2, z - 1.6));
      return max(d, -z);
    },
    host: ring,
    box,
  };
}

// ---- Cofrinho ----

export const BUDDIES = { pig: "Porquinho", cat: "Gatinho", bear: "Ursinho", rabbit: "Coelhinho", dog: "Cachorrinho", frog: "Sapinho" } as const;
export const EYES = { dot: "Bolinha", lashes: "Cílios", happy: "Sorrindo", sleepy: "Dormindo", wink: "Piscando" } as const;
export const EXTRAS = { none: "Nada", bow: "Laço", crown: "Coroa", tophat: "Cartola", party: "Festa", flower: "Flor", tie: "Gravatinha", phones: "Fone" } as const;
export const COATS = { none: "Liso", belly: "Barriguinha", dots: "Bolinhas", patches: "Manchas", stripes: "Listras" } as const;
/** O desenho é feito com o corpo desta altura; as orelhas e o chapéu passam dela. */
export const BANK = { tall: 108, name: 26, hole: 20.65, throat: 16.6, neck: 7.6, slot: [35, 4.4] } as const;

const BLOBS: Record<string, [number, number, number]> = { pig: [51, 48, 58], cat: [48, 45, 58], bear: [49, 46, 58], rabbit: [46, 44, 58], dog: [48, 45, 58], frog: [54, 48, 58] };

function buddy(spec: Spec): Form {
  const kind = String(spec.kind) as keyof typeof BUDDIES;
  const [eyes, extra, coat, part] = [String(spec.eyes), String(spec.extra), String(spec.coat), String(spec.part)];
  const scale = n(spec, "height") / BANK.tall;
  const [bw, bd, bh] = BLOBS[kind];
  const blob: Field = (x, y, z) => join(egg(x, y, z - 50, bw, bd, bh), disc(x, y, z - 5, 37, 5, 3), 16);
  /** O y da frente do corpo num ponto do rosto. */
  const front = (x: number, z: number) => {
    let y = -80;
    for (let i = 0; i < 60; i++) {
      const d = blob(x, y, z);
      if (d < 0.01) break;
      y += max(0.02, d * 0.8);
    }
    return y;
  };
  /** Risco grosso que acompanha a curva do corpo. */
  const line = (dots: [number, number][], r: number, out = 0): Field => {
    const knots = flow(dots.map(([x, z]): Knot => [x, front(x, z) - out, z, r]), 6).map(([x, , z, thick]): Knot => [x, front(x, z) - out, z, thick]);
    return tube(knots);
  };
  const arc = (x0: number, z0: number, w: number, h: number) => [-1, -0.6, 0, 0.6, 1].map((t): [number, number] => [x0 + w * t, z0 + h * (1 - t * t)]);
  /** Bolha achatada, colada na frente do corpo. */
  const spot = (x0: number, z0: number, rx: number, rz: number, thick: number): Field => {
    const y0 = front(x0, z0);
    const lean = atan2(front(x0 + 1, z0) - front(x0 - 1, z0), 2);
    const rise = atan2(front(x0, z0 + 1) - front(x0, z0 - 1), 2);
    return (x, y, z) => {
      const [a, b] = spin(x - x0, y - y0, (lean * 180) / PI);
      const [c, e] = spin(z - z0, b, (rise * 180) / PI);
      return egg(a, e, c, rx, thick, rz);
    };
  };
  const both =
    (field: Field): Field =>
    (x, y, z) =>
      field(abs(x), y, z);

  // ---- Corpo e orelhas ----
  const feet = both((x, y, z) => egg(x - 21, y + 35, z - 5, 13.5, 14, 8.5));
  const arms = both((x, y, z) => {
    const [a, c] = spin(x - bw * 0.86, z - 41, -24);
    return egg(a, y + bd * 0.5, c, 7.5, 8.5, 14.5);
  });
  /** Orelha de pé, com a base em (x0, z0), virada `turn` graus para fora: de lado, para trás e para cima. */
  const standing = (x0: number, y0: number, z0: number, turn: number) => (x: number, y: number, z: number): [number, number, number] => {
    const [u, h] = spin(abs(x) - x0, z - z0, -turn);
    return [u, y - y0, h];
  };
  const EARS = {
    cat: { spot: standing(26, 0, 88, 20), half: 17, high: 31, thick: 7 },
    pig: { spot: standing(28, -3, 87, 32), half: 15.5, high: 26, thick: 6.5 },
    rabbit: { spot: standing(16, 2, 98, 9), half: 11, high: 50, thick: 7 },
    bear: { spot: standing(33, 0, 91, 38), half: 15, high: 0, thick: 7 },
    dog: null,
    frog: null,
  }[kind];
  const earShape = (u: number, h: number, inset: number) => {
    if (kind === "bear") return len(u, h - 5) - 15 + inset;
    if (kind === "rabbit") return egg(u, 0, h - 16, 11 - inset, 30, 33 - inset);
    return meet(petal(u, h + 4, EARS!.half - inset, EARS!.high + 6 - inset * 1.6), h - EARS!.high + inset * 1.5, 5);
  };
  const ears: Field = (x, y, z) => {
    if (!EARS || z < 70) return 30;
    const [u, v, h] = EARS.spot(x, y, z);
    const shape = earShape(u, h, 0);
    // Cheia no meio e fina na beirada; a frente é funda como uma concha.
    return meet(shape, abs(v) - EARS.thick + 0.02 * u * u, 5);
  };
  const inner: Field = (x, y, z) => {
    if (!EARS || z < 70) return 30;
    const [u, v, h] = EARS.spot(x, y, z);
    return max(earShape(u, h, kind === "rabbit" ? 4.6 : 5), abs(v + EARS.thick - 0.02 * u * u + 0.6) - 1.5);
  };
  // Orelha do cachorro: cai do alto da cabeça, colada no lado.
  const hang = both((x, y, z) => {
    // O lugar dela acompanha o lado da cabeça.
    // A ponta entra na cabeça, para a primeira camada dela não nascer no ar.
    const a = x - bw * sqrt(max(0.06, 1 - ((z - 50) / bh) ** 2)) - 1.5 + max(0, 63 - z) * 0.45;
    return egg(a * 0.8, y + 8, z - 77, 6.5, 14.5 - 0.1 * (z - 77), 27) * 0.85;
  });
  const bulbs = both((x, y, z) => ball(x - 24, y + 13, z - 97, 15));
  // Toda cauda sobe da parede em rampa: o que nasce solto no ar imprime como fio pendurado.
  const curl = tube(flow([[0, 44, 34, 3.2], [3, 50, 32, 3], [7, 53, 37, 2.8], [3, 54, 43, 2.7], [-4, 53, 41, 2.6], [-5, 53, 35, 2.3]], 7));
  const cone = (from: Knot, to: Knot) => tube([from, to]);
  const seat = cone([0, 37, 22, 5], [0, 46.5, 36, 7.5]);
  const tuft = cone([0, 35, 9, 8], [0, 45, 21, 11]);
  const tail: Field = {
    pig: ((x, y, z) => join(curl(x, y, z), seat(x, y, z), 1.2)) as Field,
    cat: tube(flow([[0, 38, 9, 7], [22, 39, 7.5, 7.5], [38, 26, 7, 7.5], [46, 7, 7, 7], [45, -11, 8, 6], [40, -20, 10, 4.4]], 12)),
    dog: tube(flow([[0, 40, 20, 6], [2, 50, 26, 6], [5, 55, 36, 5], [8, 55, 45, 3.4]], 7)),
    rabbit: ((x, y, z) => tuft(x, y, z) - 0.5 * noise(x * 0.45, y * 0.45, z * 0.45)) as Field,
    bear: cone([0, 35, 9, 7], [0, 44, 20, 9]),
    frog: (() => 30) as Field,
  }[kind];
  const shape: Field = (x, y, z) => {
    let d = join(blob(x, y, z), feet(x, y, z), 4);
    d = join(d, arms(x, y, z), 5);
    d = join(d, ears(x, y, z), 4);
    if (kind === "frog") d = join(d, bulbs(x, y, z), 7);
    return join(d, tail(x, y, z), 2.5);
  };

  // ---- Rosto ----
  const eye = kind === "frog" ? { x: 24, z: 99 } : { x: kind === "bear" || kind === "dog" ? 18 : 19.5, z: kind === "pig" ? 73 : 71 };
  const low = kind === "frog" ? 74 : 61;
  // Os olhos do sapo ficam nos calombos, não no corpo.
  const eyeSpot = (x0: number, z0: number, rx: number, rz: number, thick: number): Field => {
    if (kind !== "frog") return spot(x0, z0, rx, rz, thick);
    const side = x0 < 0 ? -1 : 1;
    const y0 = -13 - sqrt(max(1, 225 - (x0 - side * 24) ** 2 - (z0 - 97) ** 2));
    return (x, y, z) => egg(x - x0, y - y0, z - z0, rx, thick, rz);
  };
  const eyeLine = (dots: [number, number][], r: number): Field => {
    if (kind !== "frog") return line(dots, r, 0.3);
    const on = ([x, z]: [number, number]): Knot => [x, -13.3 - sqrt(max(1, 225 - (abs(x) - 24) ** 2 - (z - 97) ** 2)), z, r];
    return tube(flow(dots.map(on), 5));
  };
  const dark: Field[] = [];
  const pale: Field[] = [];
  const rosy: Field[] = [];
  for (const side of [-1, 1]) {
    const x0 = side * eye.x;
    const look = eyes === "wink" ? (side < 0 ? "dot" : "happy") : eyes;
    if (look === "happy") dark.push(eyeLine(arc(x0, eye.z - 2, 6.6, 5.4), 1.5));
    else if (look === "sleepy") {
      dark.push(eyeLine(arc(x0, eye.z + 1, 6.6, -4.6), 1.4));
      dark.push(eyeLine([[x0 + side * 5.4, eye.z - 0.6], [x0 + side * 9, eye.z - 2]], 1));
    } else {
      dark.push(eyeSpot(x0, eye.z, 6, 7.2, 3.2));
      // O brilho fica no mesmo lado dos dois olhos.
      pale.push(eyeSpot(x0 - 2, eye.z + 2.6, 2.1, 2.3, 4.2), eyeSpot(x0 + 2, eye.z - 2.8, 1.1, 1.2, 3.8));
      if (look === "lashes") for (const [a, b] of [[4.6, 5], [6.6, 1.8]]) dark.push(eyeLine([[x0 + side * a, eye.z + b], [x0 + side * (a + 3.6), eye.z + b + 2.6]], 1));
    }
    rosy.push(spot(side * (kind === "frog" ? 36 : 31), low - 1, 6.4, 4.4, 1.8));
  }
  const muzzle: Record<string, () => void> = {
    pig: () => {
      const y0 = front(0, low);
      const snout: Field = (x, y, z) => disc(x / 1.22, z - low, y - y0 + 0.5, 11.2, 5.5, 3) * 0.95;
      rosy.push((x, y, z) => max(snout(x, y, z), -egg(abs(x) - 5, y - y0 + 6.2, z - low, 2.3, 3, 3.7)));
      dark.push(line([[-5.5, low - 14], [0, low - 16.5], [5.5, low - 14]], 1.1, 0.2));
    },
    cat: () => {
      rosy.push(spot(0, low + 1.5, 3.8, 2.7, 2.8));
      for (const side of [-1, 1]) {
        dark.push(line([[0, low - 1.5], [side * 1.6, low - 5], [side * 5, low - 5.6], [side * 7.6, low - 2.6]], 1, 0.2));
        for (const [z0, z1] of [[low + 2, low + 4.4], [low - 3, low - 3.6]]) dark.push(line([[side * 26, z0], [side * 33, (z0 + z1) / 2], [side * 40, z1]], 0.85, 0.2));
      }
    },
    bear: () => {
      const pad = spot(0, low - 1, 14.5, 11, 6.5);
      rosy.push(pad);
      const y0 = front(0, low) - 6.2;
      dark.push((x, y, z) => egg(x, y - y0, z - low - 3.4, 5, 3, 3.6));
      dark.push(tube([[0, y0 - 0.1, low, 1], [0, y0 + 0.3, low - 4.4, 1]]));
      for (const side of [-1, 1]) dark.push(tube(flow([[0, y0 + 0.3, low - 4.4, 1], [side * 3, y0 + 1.2, low - 6.4, 1], [side * 6, y0 + 1.7, low - 5, 1]], 4)));
    },
    rabbit: () => {
      rosy.push(spot(0, low + 2, 3.6, 2.6, 2.8));
      for (const side of [-1, 1]) dark.push(line([[0, low - 1], [side * 1.6, low - 4], [side * 4.8, low - 4.4], [side * 7, low - 2]], 1, 0.2));
      const y0 = front(0, low - 8);
      pale.push((x, y, z) => block(abs(x) - 1.9, y - y0, z - low + 8.4, 1.75, 2, 3, 0.9));
    },
    dog: () => {
      const y0 = front(0, low);
      dark.push(spot(0, low + 3, 6, 4.4, 5));
      dark.push(line([[0, low], [0, low - 4]], 1, 0.2));
      for (const side of [-1, 1]) dark.push(line([[0, low - 4], [side * 3.4, low - 7], [side * 8, low - 6], [side * 10, low - 3]], 1.05, 0.2));
      rosy.push((x, y, z) => max(egg(x, y - y0 - 0.5, z - low + 10, 4.2, 3, 6), z - low + 7));
    },
    frog: () => {
      dark.push(line([[-22, low + 1], [-12, low - 5.5], [0, low - 7.6], [12, low - 5.5], [22, low + 1]], 1.3, 0.3));
      for (const side of [-1, 1]) dark.push(spot(side * 3.4, low + 7, 1.2, 1.2, 1.6));
    },
  };
  muzzle[kind]();

  // ---- Enfeite ----
  const top = 50 + bh;
  const dress: Record<string, () => Field> = {
    bow: () => {
      const [y0, z0] = [-15, top + 1];
      return (x, y, z) => {
        const m = abs(x);
        // As duas voltas afinam até o nó, com um vinco no meio.
        const loop = egg(m - 10, y - y0, z - z0 - 1, 9.6, 5.6, 4 + 0.36 * m) + 1.1 * exp(-(((z - z0 - 1) / 1.2) ** 2)) * smooth(12, 5, m);
        return join(loop * 0.8, egg(x, y - y0 + 1, z - z0, 4.6, 5.6, 5.4), 0.8);
      };
    },
    crown: () => {
      const z0 = top - 7;
      return (x, y, z) => {
        const [r, h] = [len(x, y + 5), z - z0];
        const t = atan2(x, -(y + 5));
        const rise = 11 + 7 * (1 - (2 * abs(((t * 6) / TAU + 100.5) % 1 - 0.5))) ** 1;
        let d = max(abs(r - 14 - h * 0.12) - 1.9, (h - rise) * 0.6, -h);
        for (let i = 0; i < 6; i++) d = join(d, ball(x - 16.2 * sin((i / 6) * TAU), y + 5 + 16.2 * cos((i / 6) * TAU), h - 18.4, 2.3), 0.8);
        d = join(d, hoop(x, y + 5, h - 8.6, 15.4, 1.5), 0.8);
        return max(d, -h);
      };
    },
    tophat: () => (x, y, z) => {
      const [r, h] = [len(x, y + 4), z - top + 3];
      let d = join(disc(x, y + 4, h - 1.6, 18.5, 1.7, 1.4), max(r - 11.6 - 0.05 * h, abs(h - 11) - 11), 1.4);
      d = meet(d, h - 22, 2.4);
      // Por baixo da aba, um cone até a cabeça: imprime sem suporte.
      d = min(d, max((r - 17 - h) * 0.707, h - 1));
      return join(d, max(abs(r - 11.8) - 1.4, abs(h - 5.6) - 2), 0.4);
    },
    party: () => (x, y, z) => {
      const [r, h] = [len(x, y + 4), z - top + 6];
      const t = atan2(x, -(y + 4));
      let d = max((r - 14.5 + h * 0.42) * 0.9, -h, h - 33);
      if (d < 2) d -= 0.7 * smooth(-0.3, 0.5, sin(t * 3 + h * 0.5));
      d = min(d, max((r - 14.2 - (h - 4)) * 0.707, h - 4));
      return join(join(d, ball(x, y + 4, h - 33, 5.4) - 0.7 * noise(x * 0.7, y * 0.7, z * 0.7), 1), hoop(x, y + 4, h - 5, 13.4, 1.6), 0.8);
    },
    flower: () => {
      const [x0, z0] = [kind === "dog" || kind === "frog" ? 0 : 5, 93];
      const y0 = front(x0, z0) - 1;
      return (x, y, z) => {
        const [b, c] = spin(y - y0, z - z0, -38);
        const t = atan2(x - x0, c);
        const k = (round((t / TAU) * 5) / 5) * TAU;
        const petals = egg(...([(x - x0) * cos(k) - c * sin(k), b, (x - x0) * sin(k) + c * cos(k) - 7.4, 5.6, 3, 6.4] as [number, number, number, number, number, number]));
        return petals;
      };
    },
    tie: () => {
      const z0 = kind === "pig" ? 38.5 : low - 20;
      const y0 = front(0, z0) - 1;
      return (x, y, z) => {
        const m = abs(x);
        const loop = egg(m - 8.4, y - y0 - 0.02 * m * m, z - z0, 8, 4.2, 2.6 + 0.3 * m) + 0.9 * exp(-(((z - z0) / 1.1) ** 2)) * smooth(11, 4, m);
        return join(loop * 0.8, block(x, y - y0 + 0.6, z - z0, 3, 4.4, 3.5, 2), 0.6);
      };
    },
    phones: () => {
      const arch = tube(Array.from({ length: 25 }, (_, i): Knot => {
        const t = (i / 24) * PI;
        return [cos(t) * (bw + 1.5), -3, 68 + sin(t) * (top - 66), 3.1];
      }));
      return (x, y, z) => {
        const m = abs(x);
        const cup = join(disc(y + 3, z - 66, m - bw - 0.5, 13.5, 5, 3.4), disc(y + 3, z - 66, m - bw - 5, 9, 2.4, 1.6), 0.8);
        return join(arch(x, y, z), cup, 2);
      };
    },
  };
  const worn = extra === "none" ? null : dress[extra]();
  if (extra === "flower") {
    const [x0, z0] = [kind === "dog" || kind === "frog" ? 0 : 5, 93];
    const y0 = front(x0, z0) - 3;
    pale.push((x, y, z) => ball(x - x0, y - y0, z - z0 - 1.4, 4.4));
  }

  // ---- Partes de cor ----
  const all = (fields: Field[]): Field => (x, y, z) => fields.reduce((d, field) => min(d, field(x, y, z)), 30);
  /** O que é colado por fora entra um pouco no corpo, e só. */
  const onto = (field: Field): Field => (x, y, z) => {
    const d = field(x, y, z);
    return d > 3 ? d : max(d, -shape(x, y, z) - 1.3);
  };
  const sized = (field: Field): Field => (x, y, z) => field(x / scale, y / scale, z / scale) * scale;
  const boxOf = (x: number, y0: number, y1: number, z0: number, z1: number): Box => ({ x: [-x * scale, x * scale], y: [y0 * scale, y1 * scale], z: [z0 * scale, z1 * scale] });
  const over = kind === "rabbit" ? 152 : kind === "frog" ? 114 : 124;

  if (part === "rosy") return { body: sized(onto(all([...rosy, inner, ...(kind === "dog" ? [hang] : [])]))), box: boxOf(64, -64, 14, 44, over) };
  if (part === "dark") return { body: sized(onto(all(dark))), box: boxOf(46, -64, 6, 40, 112) };
  if (part === "pale") return { body: sized(onto(all(pale))), box: boxOf(36, -66, 6, 46, 112) };
  if (part === "extra") return { body: sized(onto(worn ?? (() => 30))), box: boxOf(66, -64, 24, extra === "tie" ? 28 : extra === "phones" ? 48 : 78, top + 40) };
  if (part === "coat") {
    const seeds = Array.from({ length: 46 }, (_, i): [number, number, number] => {
      // Espalhadas por igual em volta do corpo.
      const [h, t] = [1 - (2 * (i + 0.5)) / 46, i * 2.399963];
      const r = sqrt(1 - h * h);
      return [r * sin(t) * bw, -r * cos(t) * bd, 50 + h * bh];
    });
    const mask: Field = (x, y, z) => {
      if (coat === "belly") return (len(x / 29, (z - 25) / 25) - 1) * 24 + (y > 0 ? 40 : 0) + 6 * smooth(3, 0, feet(x, y, z));
      // O rosto e o lugar do nome ficam limpos.
      const face = y < 0 ? (1 - len(x / 36, (z - (kind === "frog" ? 62 : 56)) / 44)) * 34 : -10;
      if (coat === "dots") return max(min(...seeds.map(([a, b, c]) => hypot(x - a, y - b, z - c))) - 5.6, face);
      if (coat === "patches") return max((0.14 - noise(x / 25 + 3, y / 25 + 1, z / 25 + 4)) * 24, face);
      const wave = z + 5 * noise(x / 16, y / 16, z / 22) - abs(x) * 0.25;
      return max((0.25 - sin((wave / 15) * TAU)) * 2.2, face);
    };
    const thin: Field = (x, y, z) => {
      const d = shape(x, y, z);
      return abs(d) > 4 ? abs(d) - 1 : max(abs(d + 0.35) - 0.6, mask(x, y, z) * 0.8, 1.2 - z);
    };
    // Não cobre o vão da moeda.
    const slit = (y: number, x: number) => max(abs(x) - BANK.slot[0] / 2 - 1, abs(y - 17 * scale) - BANK.slot[1] / 2 - 1);
    const grown = sized(thin);
    return { body: (x, y, z) => (z > 60 * scale ? max(grown(x, y, z), -slit(y, x)) : grown(x, y, z)), box: boxOf(66, -58, 62, 0, over) };
  }

  // ---- Corpo com o cofre ----
  const wall = n(spec, "wall");
  const outer = sized(shape);
  const vault = sized(blob);
  const apex = (50 + bh) * scale - 5;
  return {
    body: (x, y, z) => {
      const d = outer(x, y, z);
      if (d > 3) return d;
      const r = len(x, y);
      // O teto do cofre sobe em cone, para imprimir sem suporte lá dentro, e o fundo escorre para a boca.
      const room = meet(max(vault(x, y, z) + wall, BANK.neck + 4 + (r - BANK.throat) * 0.35 - z), (r + z - apex) * 0.707, 4);
      const throat = max(r - (z < BANK.neck ? BANK.hole : max(BANK.throat, BANK.hole - (z - BANK.neck))), z - 30);
      const slit = max(abs(x) - BANK.slot[0] / 2, abs(y - 17 * scale) - BANK.slot[1] / 2, 50 * scale - z);
      return max(meet(max(d, -min(room, throat)), -slit, 1), -z);
    },
    host: outer,
    box: boxOf(66, -58, 62, 0, over),
  };
}

// ---- Caixinha de joias ----

export const TRINKET_PLANS = { round: "Redonda", oval: "Oval", soft: "Quadrada", petals: "Gomos", flower: "Flor", cloud: "Nuvem", facet: "Lapidada", heart: "Coração" } as const;
/** Contorno da caixinha visto de cima: o raio em cada direção, com a frente em 0. */
export function trinketPlan(kind: string, width: number): (theta: number) => number {
  const w = width / 2;
  const rounded = (d: number, power: number, t: number) => (abs(sin(t) / w) ** power + abs(cos(t) / d) ** power) ** (-1 / power);
  if (kind === "oval") return (t) => rounded(w * 0.74, 2.3, t);
  if (kind === "soft") return (t) => rounded(w, 5, t);
  if (kind === "petals") return (t) => w - 1.8 + 1.8 * sqrt(sin(9 * t) ** 2 + 0.02);
  if (kind === "flower") return (t) => w * (0.86 + 0.14 * sqrt(cos(3 * t) ** 2 + 0.03));
  if (kind === "cloud") return (t) => rounded(w * 0.76, 2.8, t) - w * 0.11 + w * 0.11 * sqrt(sin(4.5 * (t + PI)) ** 2 + 0.015);
  if (kind === "facet") {
    const side = TAU / 10;
    return (t) => (w * cos(side / 2)) / cos(((((t + side / 2) % side) + side) % side) - side / 2);
  }
  // Coração de pontas macias: a ponta de baixo fica na frente.
  if (kind === "heart")
    return (t) => {
      const a = abs(t);
      return w * (0.99 - 0.3 * exp(-(((PI - a) / 0.5) ** 2)) + 0.14 * exp(-((a / 0.4) ** 2)) - 0.1 * (exp(-(((a - 0.85) / 0.45) ** 2)) + exp(-(((a + 0.85) / 0.45) ** 2))));
    };
  return () => w;
}

function trinket(spec: Spec): Form {
  const [width, tall, thick, floor] = [n(spec, "width"), n(spec, "height"), n(spec, "wall"), n(spec, "floor")];
  const wall = plan(trinketPlan(String(spec.plan), width));
  const skin = skinned(String(spec.skin), wall);
  const inside = String(spec.inside);
  const body: Field = (x, y, z) => {
    const away = wall.away(x, y);
    let side = away;
    if (abs(side) < 4) side -= skin(x, y, z) * smooth(0.8, 3.4, z) * smooth(0.6, 3.4, tall - z);
    let d = meet(meet(side, z - tall, 0.8), -z, 1.6);
    if (d > 3) return d;
    const room = max(away + thick, floor - z);
    d = meet(d, -room, 1);
    // As divisórias param antes da borda, para a tampa entrar.
    const low = max(away + thick - 0.6, z - tall + 7, 0.2 - z);
    if (inside === "cross") d = min(d, max(min(abs(x), abs(y)) - 0.9, low));
    if (inside === "half") d = min(d, max(abs(x) - 0.9, low));
    // Rolinhos: o anel entra em pé no vão entre dois deles.
    if (inside === "rings") d = min(d, max(disc(((y / 8.4 + 100.5) % 1 - 0.5) * 8.4, z - floor - 8, 0, 3, 1, 0.5), away + thick - 0.6), max(abs(((y / 8.4 + 100.5) % 1 - 0.5) * 8.4) - 3, z - floor - 8, away + thick - 0.6, 0.2 - z));
    return max(d, -z);
  };
  // A ponta do coração passa do raio.
  const reach = (width / 2) * (spec.plan === "heart" ? 1.15 : 1) + 5;
  return { body, box: { x: [-reach, reach], y: [-reach, reach], z: [0, tall + 2] } };
}

export const FORMS = {
  phone_base: phoneBase,
  trinket,
  flexi,
  feeder,
  buddy,
  can: canSleeve,
  garment,
  barrel,
} satisfies Record<string, (spec: Spec) => Form>;
export type FormKey = keyof typeof FORMS;

const vases = new Map<VaseKey, Vase>();
const vaseOf = (key: VaseKey): Vase => {
  if (!vases.has(key)) vases.set(key, VASES[key]());
  return vases.get(key)!;
};
const forms = new Map<string, Form>();
const formOf = (key: FormKey, spec: Spec): Form => {
  const id = key + JSON.stringify(spec);
  let form = forms.get(id);
  if (!form) {
    form = FORMS[key](spec);
    if (forms.size > 32) forms.delete(forms.keys().next().value!);
    forms.set(id, form);
  }
  return form;
};

/** O volume de uma encomenda e a caixa em que ele cabe. */
export function volumeOf(order: { kind: "body"; key: VaseKey; wall: number; floor: number; drain: number } | { kind: "form"; key: FormKey; spec: Spec }): { field: Field; box: Box } {
  if (order.kind === "body") {
    const vase = vaseOf(order.key);
    return { field: hollow(vase, order.wall, order.floor, order.drain), box: vase.box };
  }
  const { body, box } = formOf(order.key, order.spec);
  return { field: body, box };
}

/** A superfície em que um nome em relevo se apoia. */
export function hostOf({ key, spec }: { key: VaseKey | FormKey; spec?: Spec }): Vase {
  if (key in VASES) return vaseOf(key as VaseKey);
  const { body, host, box } = formOf(key as FormKey, spec ?? {});
  return { body: host ?? body, core: host ?? body, box, name: { z: 0 } };
}
