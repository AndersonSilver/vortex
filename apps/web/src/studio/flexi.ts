/**
 * Bichinho articulado que já sai montado da mesa. Cada gomo leva, atrás, uma argola deitada na mesa
 * e, na frente, um vão com um pino que atravessa a argola do vizinho. O pino abre no pé em cone,
 * a 45 graus, e em cima vira o teto do vão: a argola gira, mas não sai.
 *
 * Tudo no lugar do próprio gomo: u vai para trás, v para o lado, z sobe, e o pino fica em (0, 0).
 * Quem põe os gomos na curva é o modelo.
 */
import { ball, clamp, egg, flow, join, meet, noise, smooth, spin, tube, type Box, type Field, type Knot } from "./field";
import type { Form, Spec } from "./forms";
import { skinOf } from "./skins";

const { abs, atan2, cos, exp, max, min, PI, sin, sqrt } = Math;
const len = (x: number, y: number) => sqrt(x * x + y * y);

export const CREATURES = { dragon: "Dragão", axolotl: "Axolote", caterpillar: "Lagarta", dog: "Salsicha", cat: "Gato", shark: "Tubarão" } as const;
export type Creature = keyof typeof CREATURES;
export const LOOKS = { dot: "Bolinha", happy: "Sorrindo", sleepy: "Dormindo" } as const;

/** Medidas no tamanho de desenho, em mm. */
export const JOINT = {
  /** De um pino ao outro. */
  pitch: 19.5,
  /** Altura da argola e do vão. */
  tall: 5,
  ring: 6.7,
  pin: 2.7,
  flare: 1.9,
  /** Raio do topo do gomo, em volta do pino. */
  hub: 9.8,
  neck: 3,
} as const;
/** Até quanto uma junta vira, para cada lado. */
export const BEND = 22;
/** Largura e altura do corpo, e a da plaquinha da letra. */
export const BODY = { half: 13.6, high: 16.6, badge: 8, sink: 1.2 } as const;
const OPEN = ((90 - BEND / 2) * PI) / 180;
const [SO, CO] = [sin(OPEN), cos(OPEN)];

export function flexi(spec: Spec): Form {
  const kind = String(spec.kind) as Creature;
  const part = String(spec.part);
  const [where, color] = part.split("-");
  const s = Number(spec.scale);
  const gap = Number(spec.gap) / s;

  // ---- Junta ----
  const pinAt = (z: number) => JOINT.pin + max(0, JOINT.flare - z);
  /** Metade da frente do gomo: um disco em volta do pino e o que vem atrás dele. */
  const front = (u: number, v: number) => min(len(u, v) - JOINT.hub, abs(v) * CO - u * SO);
  /** Metade de trás: pára antes do disco do vizinho, com folga para virar. */
  const rear = (u: number, v: number) => max(JOINT.hub + gap + 0.1 - len(u, v), abs(v) * CO + u * SO);
  const hollow = (u: number, v: number, z: number) => {
    const room = min(len(u, v) - JOINT.ring - gap, max(abs(v) - JOINT.neck - gap - 0.4 - max(0, -u) * 0.44, u));
    // Acima da argola o teto fecha em ponte curta, da parede até o pino.
    return max(max(room, z - JOINT.tall - gap), pinAt(z) - len(u, v));
  };
  const link = (u: number, v: number, z: number) => {
    // A primeira camada espalha: a argola nasce um pouco mais folgada.
    const foot = z < 0.4 ? 0.12 : 0;
    const ring = max(len(u, v) - JOINT.ring + foot, pinAt(z) + gap + foot - len(u, v));
    const neck = max(abs(v) - JOINT.neck + foot, u + JOINT.pin + 2.4, -u - JOINT.pitch + JOINT.ring + gap + 0.3);
    return max(min(ring, max(neck, pinAt(z) + gap + foot - len(u, v))), z - JOINT.tall);
  };

  // ---- Corpo ----
  const slope = kind === "shark" ? 0.94 : 1;
  const [wide, high] = [BODY.half * slope, BODY.high];
  const relief = ["scales", "knit", "honeycomb", "quilted"].includes(String(spec.coat)) ? skinOf(String(spec.coat)).relief : null;
  /** O corpo inteiro, como se fosse um tubo só: quem separa os gomos é a junta. */
  const trunk = (u: number, v: number, z: number) => {
    const swell = kind === "caterpillar" ? 1.03 - 0.0011 * u * u : 1.01 - 0.0004 * u * u;
    let d = egg(0, v, z - 6.2, 60, wide * swell, (high - 6.2) * swell);
    // Escama, tricô e colmeia são as texturas da caneca, deitadas em volta do corpo.
    if (relief && abs(d) < 3) d -= 0.8 * relief(atan2(v, z - 1) * 13, 40 - u) * smooth(1, 3, z);
    if (spec.coat === "ribs" && abs(d) < 3) d -= 0.5 * sin(u * 1.9) * smooth(1, 3, z);
    if (spec.coat === "fluffy" && abs(d) < 3) d -= 0.75 * noise(u * 0.5 + 9, v * 0.5, z * 0.5);
    return d;
  };
  /** Assento chato da letra, em cone para não ficar parado no ar. */
  const seat = (u: number, v: number, z: number) => max((len(u, v) - BODY.badge - (high - BODY.sink - z)) * 0.707, z - high + BODY.sink);
  const flatTop = (d: number, u: number, v: number, z: number) => max(d, -max(len(u, v) - BODY.badge - 0.05, high - BODY.sink - z));

  const both =
    (field: Field): Field =>
    (u, v, z) =>
      field(u, abs(v), z);
  const none: Field = () => 30;
  const many = (...fields: Field[]): Field => (u, v, z) => fields.reduce((d, field) => min(d, field(u, v, z)), 30);

  // ---- Cabeça, com o pino de trás em (0, 0): a frente é u negativo ----
  const skull: Record<Creature, Field> = {
    dragon: (u, v, z) => {
      let d = join(egg(u + 21, v, z - 7, 14, 15.6, 11.5), egg(u + 35, v, z - 5.6, 12, 11 - 0.12 * (u + 35), 7.8), 7);
      d = join(d, egg(u + 26, abs(v) - 9.4, z - 15.4, 6.5, 4.6, 4), 3);
      return join(d, egg(u + 42.5, abs(v) - 5, z - 10.6, 3.6, 3, 2.9), 2);
    },
    axolotl: (u, v, z) => join(egg(u + 23, v, z - 6.6, 15.5, 21, 11.6), egg(u + 31, v, z - 5.5, 11, 16, 8.6), 6),
    caterpillar: (u, v, z) => egg(u + 24, v, z - 11, 16.5, 17.5, 15.4),
    dog: (u, v, z) => join(egg(u + 21, v, z - 9, 13.5, 14.5, 13), egg(u + 36, v, z - 5.8, 13, 8.8, 7.6), 6),
    cat: (u, v, z) => join(egg(u + 22.5, v, z - 8.6, 14.5, 18, 13), egg(u + 33, abs(v) - 3.6, z - 6.4, 5.4, 5.2, 4.6), 2.5),
    shark: (u, v, z) => egg(u + 22, v, z - 6.6, 28 - 6 * smooth(-22, -4, u), 14.6, 11 - 0.09 * max(0, -u - 22)),
  };
  const nape: Field = (u, v, z) => max(trunk(u, v, z), -u - 24);
  const headShape: Field = (u, v, z) => join(skull[kind](u, v, z), nape(u, v, z), 5);
  /** Altura da pele da cabeça num ponto visto de cima. */
  const crownAt = (u: number, v: number) => {
    let z = 40;
    for (let i = 0; i < 70; i++) {
      const d = headShape(u, v, z);
      if (d < 0.01) break;
      z -= max(0.02, d * 0.8);
    }
    return z;
  };
  /** Bolha deitada na pele da cabeça. */
  const spot = (u0: number, v0: number, ru: number, rv: number, thick: number): Field => {
    const z0 = crownAt(u0, v0);
    const lean = (atan2(crownAt(u0 + 0.7, v0) - crownAt(u0 - 0.7, v0), 1.4) * 180) / PI;
    const roll = (atan2(crownAt(u0, v0 + 0.7) - crownAt(u0, v0 - 0.7), 1.4) * 180) / PI;
    return (u, v, z) => {
      const [a, b] = spin(u - u0, z - z0, lean);
      const [c, e] = spin(v - v0, b, roll);
      return egg(a, c, e, ru, rv, thick);
    };
  };
  const line = (dots: [number, number][], r: number): Field => tube(flow(dots.map(([u, v]): Knot => [u, v, crownAt(u, v), r]), 6).map(([u, v]): Knot => [u, v, crownAt(u, v) + 0.1, r]));

  /** Orelha do gato: triângulo de lados curvos, grosso na base. A de dentro é rasa e fica na frente. */
  const catEar = (inner: boolean): Field =>
    both((u, v, z) => {
      const [b, c] = spin(v - 10.8, z - 14, -24);
      const [half, tall] = inner ? [5.4, 13.2] : [8.6, 17.5];
      const side = abs(b) - half * sqrt(max(0, 1 - max(0, c - (inner ? 1 : 0)) / tall)) * (1 - 0.18 * clamp(c / tall));
      const depth = 4.4 * (1 - 0.72 * clamp(c / 17.5)) - 0.03 * b * b;
      const lean = u + 20.5 + c * 0.06;
      return inner ? max(side * 0.7, abs(lean + depth) - 0.9, 1.5 - c, c - tall) : max(meet(side * 0.7, abs(lean) - depth, 1.4), -6 - c, c - tall);
    });

  // ---- Enfeites, por parte do corpo ----
  /** Patinha com os dedos virados para fora, dentro da fatia do próprio gomo. */
  const paw = (u0: number): Field =>
    both((u, v, z) => {
      const d = join(egg(u - u0, v - wide - 0.4, z - 2.8, 4.9, 6, 5), egg(u - u0, v - wide - 3.8, z - 2, 4.5, 4, 3.6), 2);
      const toes = [-2.9, 0, 2.9].reduce((all, t) => min(all, ball(u - u0 - t, v - wide - 7 + abs(t) * 0.25, z - 1.5, 1.8)), 30);
      return join(d, toes, 0.8);
    });
  /** Meio do flanco do gomo: os enfeites saem daqui para não alcançar o vizinho. */
  const FLANK = JOINT.pitch / 2;
  const spike = both(tube([[FLANK - 1.6, wide - 3, 2.6, 4.4], [FLANK + 3, wide + 5, 1.6, 1]]));
  const wing = both((u, v, z) => {
    // Asa deitada na mesa: um braço curto, quatro dedos e a pele recortada entre eles.
    const [a, b] = [u - FLANK + 3, v - wide + 3];
    const angle = atan2(a, b) + 0.12;
    const r = len(a, b);
    const reach = 34 - 6 * clamp(angle / 0.96);
    const scallop = reach - 6 * abs(sin(clamp(angle / 0.96) * PI * 3));
    const skin = max((r - scallop) * 0.4, -angle * min(r, 20), (angle - 0.96) * min(r, 20), z - 2);
    const bones = [0, 0.32, 0.64, 0.96].reduce((all, t, i) => {
      const far = 34.5 - 2 * i;
      return min(all, tube([[FLANK - 3, wide - 3, 1.8, 2.6], [FLANK - 3 + sin(t - 0.12) * far, wide - 3 + cos(t - 0.12) * far, 1.2, 1.3]])(u, v, z));
    }, 30);
    return min(skin, max(bones, -z));
  });
  const fin = both((u, v, z) => {
    const [a, b] = [u - 3, v - wide + 4];
    return max(-b, meet(meet(-a + b * 0.42 - 1, a - 11 - b * 0.12, 1.6) * 0.92, b - 25, 3), z - 2.6 + 0.02 * b);
  });
  const stub = both((u, v, z) => egg(u - FLANK, v - wide + 0.2, z - 2.2, 4.4, 4.8, 4.4));

  // ---- Rabo ----
  const LONG = { dragon: 50, axolotl: 46, caterpillar: 13, dog: 34, cat: 52, shark: 40 }[kind];
  const tailShape: Field = {
    dragon: tube(flow([[-4, 0, 6, 11.4], [10, 0, 6, 10], [24, 2, 5, 7.4], [38, 5, 4, 5], [50, 7, 3, 3]], 6)),
    axolotl: tube(flow([[-4, 0, 6, 11.4], [10, 0, 5.6, 9.6], [24, 0, 4.4, 6.6], [38, 0, 3.4, 4], [46, 0, 2.6, 2.4]], 6)),
    caterpillar: ((u, v, z) => egg(u, v, z - 6.2, 13.4, wide, high - 6.2)) as Field,
    dog: tube(flow([[-4, 0, 6, 11.4], [6, 0, 6, 10.4], [14, 0, 7, 7], [22, 1, 11, 3.8], [29, 3, 17, 3], [33, 5, 22, 2.4]], 6)),
    cat: tube(flow([[-4, 0, 6, 11.4], [9, 0, 6, 9.4], [20, 1, 4.6, 5.6], [32, 6, 4, 4.4], [43, 14, 4, 4.4], [49, 25, 4, 4.4], [46, 34, 4, 3.8]], 6)),
    shark: tube(flow([[-4, 0, 6, 11.2], [10, 0, 6, 9], [22, 0, 5.4, 6], [34, 0, 5, 3.6]], 6)),
  }[kind];
  const rump: Field = (u, v, z) => join(meet(trunk(u, v, z), (u + abs(v) + 0.7 * z - 17) * 0.63, 5), tailShape(u, v, z), 4);
  const ringAt: [number, number] = { dragon: [66.5, 9.8], axolotl: [57, 0], caterpillar: [16.5, 0], dog: [0, 0], cat: [42, 40], shark: [0, 0] }[kind] as [number, number];
  const tailEnd: Record<Creature, Field> = {
    // Ponta de flecha.
    dragon: (u, v, z) => {
      const [a, b] = spin(u - 49, v - 6.8, 11);
      const edge = abs(b);
      return max(meet((edge - 8.4 * sqrt(clamp((15.5 - a) / 15.5))) * 0.6, (2.5 - a - edge * 0.55) * 0.86, 0.8), (z - 5.4 + 0.42 * edge) * 0.9, -z);
    },
    // Barbatana em pé, em volta do rabo.
    axolotl: (u, v, z) => {
      const rise = 5 + 11 * sqrt(clamp(sin(clamp((u - 3) / 50) * PI)));
      const spread = 3 + 5.5 * sqrt(clamp(sin(clamp((u - 8) / 45) * PI)));
      const upright = max(abs(v) - 1.3, (z - rise) * 0.8, 3 - u, u - 52);
      const lying = max((abs(v) - spread - 3) * 0.8, z - 1.8, 9 - u, u - 52.6);
      return min(upright, lying);
    },
    caterpillar: tube([[8, 0, 14, 3], [15, 0, 22, 1.4]]),
    dog: none,
    cat: (u, v, z) => max(egg(u - 46.5, v - 32, z - 4, 6.4, 7, 5), 28 - v),
    shark: (u, v, z) => {
      // Meia-lua em pé: a de cima é maior.
      const a = u - 30 - max(0, z - 5) * 0.62;
      const blade = max(-a, a - 11 + 0.3 * max(0, z - 5) - 3.2 * exp(-(((z - 7) / 5) ** 2)) * -1, z - 27, abs(v) - 1.5);
      return max(blade * 0.8, 1 - z);
    },
  };

  const [accents, dark, pale]: [Field[], Field[], Field[]] = [[], [], []];
  if (where === "head") {
    const eye = { dragon: [-28, 9.6], axolotl: [-29.5, 13.4], caterpillar: [-33, 7], dog: [-27.5, 7], cat: [-28.5, 8.6], shark: [-31, 9.4] }[kind];
    const size = { dragon: 3.1, axolotl: 2.9, caterpillar: 3.6, dog: 3, cat: 3.3, shark: 2.7 }[kind];
    const look = String(spec.eyes);
    for (const side of [-1, 1]) {
      const v0 = side * eye[1];
      if (look === "dot") {
        dark.push(spot(eye[0], v0, size, size, 1.7));
        pale.push(spot(eye[0] - size * 0.2, v0 + size * 0.34, size * 0.36, size * 0.36, 2.3));
      } else {
        const way = look === "happy" ? 1 : -1;
        dark.push(line([-1, -0.5, 0, 0.5, 1].map((t): [number, number] => [eye[0] + way * (size * 0.55 - size * 1.1 * t * t) * -1, v0 + t * size * 1.15]), 0.8));
      }
    }
    const smile = (u0: number, half: number, deep: number) => dark.push(line([-1, -0.6, 0, 0.6, 1].map((t): [number, number] => [u0 + deep * t * t, half * t]), 0.75));
    if (kind === "dragon") {
      accents.push(both(tube(flow([[-17, 8, 14, 3.6], [-14.5, 11.5, 20, 2.7], [-15.5, 14, 26, 1.2]], 6))));
      accents.push(both(tube([[-19, 13, 3, 4], [-14.6, 21, 2, 1]])));
      accents.push(tube([[-21, 0, 16.4, 2.6], [-17.6, 0, 21, 1]]), tube([[-30, 0, 13, 2.2], [-27, 0, 17, 0.9]]));
      dark.push(spot(-43.5, 5, 0.9, 1.1, 0.9), spot(-43.5, -5, 0.9, 1.1, 0.9));
    }
    if (kind === "axolotl") {
      for (const [t, long] of [[0.72, 15], [0.18, 17], [-0.36, 15]]) {
        const [a, b] = [-sin(t), cos(t)];
        const root = [-22 + a * 9, 17];
        accents.push(both((u, v, z) => {
          const [p, q] = [(u - root[0]) * a + (v - root[1]) * b, (u - root[0]) * b - (v - root[1]) * a];
          // Penugem: a borda da guelra é franjada.
          return max(egg(p - long * 0.42, q, z - 3.4, long * 0.62, 3.1 + 0.8 * sin(p * 1.7), 3.6) * 0.85, -z);
        }));
      }
      smile(-37.6, 7.5, 3);
      for (const side of [-1, 1]) accents.push(spot(-32.6, side * 11.6, 1.7, 2.2, 0.7));
    }
    if (kind === "caterpillar") {
      accents.push(both(tube(flow([[-22, 6, 24, 1.9], [-23, 8.6, 31, 1.7], [-27, 11, 36, 1.7]], 5))), both((u, v, z) => ball(u + 28, v - 11.4, z - 37.4, 3.3)));
      smile(-38.4, 5, 1.6);
      for (const side of [-1, 1]) accents.push(spot(-36.6, side * 11, 2, 2.4, 0.8));
    }
    if (kind === "dog") {
      accents.push(both((u, v, z) => max(egg(u + 17.5 + 0.12 * (v - 14), v - 15.6, z - 8, 8.2 + 0.24 * (9 - z), 4.6, 10.4), -z)));
      dark.push((u, v, z) => egg(u + 47.2, v, z - 9.2, 3.2, 4, 3.2));
      dark.push(line([[-45, 0], [-40, 0]], 0.7));
    }
    if (kind === "cat") {
      accents.push(catEar(true));
      accents.push(spot(-36.4, 0, 1.9, 2.5, 1.7));
      for (const side of [-1, 1]) for (const t of [-1, 1]) dark.push(line([[-34.6 + t * 1.3, side * 8.6], [-33.2 + t * 2.2, side * 12.6]], 0.55));
      pale.push(none);
    }
    if (kind === "shark") {
      accents.push((u, v, z) => {
        const h = z - 12;
        return max((abs(v) - 2.6 + 0.09 * h) * 0.98, meet((-u - 27 + h * 0.75) * 0.8, u + 13.4 + 2.6 * sin(clamp(h / 18) * PI), 1), h - 16, -h - 3);
      });
      for (const side of [-1, 1]) for (const t of [0, 1, 2]) dark.push(line([[-17 - t * 2.6, side * 9], [-17.6 - t * 2.6, side * 11.8]], 0.5));
      for (const side of [-1, 1]) dark.push(spot(-44, side * 3.4, 0.8, 0.9, 0.8));
    }
  } else if (where === "tail") {
    accents.push(tailEnd[kind]);
  } else {
    const legs = where === "leg" || where === "wing";
    if (kind === "dragon") accents.push(where === "wing" ? wing : legs ? paw(FLANK) : spike);
    if (kind === "axolotl" && legs) accents.push(paw(FLANK));
    if (kind === "caterpillar") accents.push(stub);
    if ((kind === "dog" || kind === "cat") && legs) accents.push(paw(FLANK));
    if (kind === "shark" && legs) accents.push(fin);
  }

  // ---- Montagem ----
  const shape: Field = where === "head" ? headShape : where === "tail" ? rump : (u, v, z) => {
    // O assento só engrossa o lombo: longe do corpo o cone não aparece.
    const back = trunk(u, v, z);
    return join(back, meet(seat(u, v, z), back - 1.9, 1), 1.5);
  };
  const ears: Field = where === "head" && kind === "cat" ? catEar(false) : none;
  const hook = Number(spec.loop) > 0 && where === "tail";
  const loop: Field = (u, v, z) => max(max(len(u - ringAt[0], v - ringAt[1]) - 5, 2.6 - len(u - ringAt[0], v - ringAt[1])), z - 3.4);

  /** O gomo inteiro, já com a junta. */
  const solid: Field = (u, v, z) => {
    let d = shape(u, v, z);
    if (ears !== none) d = join(d, ears(u, v, z), 1.6);
    if (where !== "head") d = meet(d, front(u, v), 2.2);
    if (where === "head") d = meet(d, rear(u, v), 2.2);
    else if (where !== "tail") d = meet(d, rear(u - JOINT.pitch, v), 2.2);
    if (where !== "head") {
      if (where !== "tail") d = flatTop(d, u, v, z);
      d = max(d, -hollow(u, v, z));
      d = min(d, max(len(u, v) - pinAt(z), z - JOINT.tall - 2));
    }
    if (where !== "tail") d = min(d, link(where === "head" ? u : u - JOINT.pitch, v, z));
    if (hook) d = min(d, loop(u, v, z), kind === "axolotl" ? max(abs(v) - 2.2, 42 - u, u - ringAt[0] + 4, z - 3.4) : 99);
    return d;
  };
  const marks = many(...(color === "accent" ? accents : color === "dark" ? dark : color === "pale" ? pale : []));
  /** O que é de outra cor entra só um pouco no corpo e não encosta no vizinho. */
  const onto: Field = (u, v, z) => {
    const d = marks(u, v, z);
    if (d > 3) return d;
    let cut = max(d, -solid(u, v, z) - 1.2);
    if (hook) cut = max(cut, 2.6 - len(u - ringAt[0], v - ringAt[1]));
    if (where !== "head") cut = max(cut, -hollow(u, v, z));
    if (where !== "head" && where !== "tail") {
      // Até onde o vizinho alcança quando vira, o enfeite fica na fatia do próprio gomo.
      const mine = max(abs(v) * CO - u * SO, abs(v) * CO + (u - JOINT.pitch) * SO) + gap / 2;
      cut = max(cut, min(mine, wide + (where === "wing" || kind === "shark" ? 8.5 : 14) - abs(v)), JOINT.hub + gap + 1 - len(u - JOINT.pitch, v));
    }
    return cut;
  };
  const inside = color ? onto : solid;
  const body: Field = (x, y, z) => max(inside(x / s, y / s, z / s), -z / s) * s;
  const reach = (u0: number, u1: number, v: number, z: number): Box => ({ x: [u0 * s, u1 * s], y: [-v * s, v * s], z: [0, z * s] });
  const box =
    where === "head"
      ? reach(-52, JOINT.ring + 2, kind === "axolotl" ? 36 : 26, 44)
      : where === "tail"
        ? { ...reach(-12, LONG + (kind === "dragon" ? 23 : 16), 20, 32), ...(kind === "cat" ? { y: [-20 * s, 48 * s] as [number, number] } : {}) }
        : reach(-12, JOINT.pitch + JOINT.ring + 2, where === "wing" || kind === "shark" ? 44 : 24, 20);
  return { body, box };
}
