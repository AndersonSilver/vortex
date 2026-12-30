/**
 * Bichinho articulado: um gomo por letra do nome, impresso montado e já em curva. Gomos iguais usam a
 * mesma malha, só mudam de lugar. A forma está no flexi.ts.
 */
import { carved } from "./carved";
import { designRegion, letterOutlines, objectOutline, type Design, type DesignPreset } from "./design";
import { BEND, BODY, CREATURES, JOINT, LOOKS, type Creature } from "./flexi";
import type { Spec } from "./forms";
import { boundsOf, offset, rect, transform, type Point, type Poly } from "./geometry";
import { choice, circle, clean, field, fitText, iconAt, num, on, textAt, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import type { Shell } from "./mug";
import { ornamentArt, type Ornament } from "./ornaments";

const COATS = { plain: "Lisa", scales: "Escamas", knit: "Tricô", honeycomb: "Colmeia", quilted: "Matelassê", ribs: "Anéis", fluffy: "Fofinha" } as const;
const BADGES = { circle: "Redonda", flower: "Flor", heart: "Coração", star: "Estrela" } as const;
const CHUNKY = { name: "Titan One", url: "/fonts/personalizados/TitanOne-Regular.ttf" };

interface Spot {
  x: number;
  y: number;
  /** Para onde o gomo aponta, em graus. 0 = rabo para a direita. */
  turn: number;
}

/** Leva a malha do gomo para o lugar dele na curva. */
const placed = new WeakMap<Shell, Map<string, Shell>>();
function move(shell: Shell, { x, y, turn }: Spot): Shell {
  const id = `${x.toFixed(3)}|${y.toFixed(3)}|${turn}`;
  const mine = placed.get(shell) ?? placed.set(shell, new Map()).get(shell)!;
  const ready = mine.get(id);
  if (ready) return ready;
  const [cos, sin] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
  const points = Float32Array.from(shell.points);
  for (let i = 0; i < points.length; i += 3) {
    const [a, b] = [points[i], points[i + 1]];
    points[i] = a * cos - b * sin + x;
    points[i + 1] = a * sin + b * cos + y;
  }
  const normals = shell.normals ? Float32Array.from(shell.normals) : undefined;
  if (normals)
    for (let i = 0; i < normals.length; i += 3) {
      const [a, b] = [normals[i], normals[i + 1]];
      normals[i] = a * cos - b * sin;
      normals[i + 1] = a * sin + b * cos;
    }
  const made = { points, faces: shell.faces, normals };
  if (mine.size > 40) mine.clear();
  mine.set(id, made);
  return made;
}
const at = (slab: Slab, spot: Spot): Slab => ({ ...slab, shell: (fine) => move(slab.shell!(fine), spot) });

const REACH: Record<Creature, { head: number; side: number; tail: number }> = {
  dragon: { head: 47, side: 21, tail: 63 },
  axolotl: { head: 43, side: 34, tail: 53 },
  caterpillar: { head: 41, side: 18, tail: 17 },
  dog: { head: 50, side: 20, tail: 36 },
  cat: { head: 40, side: 19, tail: 52 },
  shark: { head: 50, side: 15, tail: 52 },
};

/** Onde cai cada junta, da cabeça ao rabo, para o bicho caber na mesa. */
function route(joints: number, pitch: number, scale: number, reach: { head: number; side: number; tail: number }, bed: number): { spots: Spot[]; width: number; height: number } {
  const lay = (turnOf: (i: number) => number) => {
    const spots: Spot[] = [];
    let [x, y] = [0, 0];
    for (let i = 0; i <= joints; i++) {
      const turn = turnOf(i);
      spots.push({ x, y, turn });
      x += Math.cos((turn * Math.PI) / 180) * pitch;
      y += Math.sin((turn * Math.PI) / 180) * pitch;
    }
    const corner = ({ x: px, y: py, turn }: Spot, u: number, v: number): Point => {
      const [cos, sin] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
      return [px + (u * cos - v * sin) * scale, py + (u * sin + v * cos) * scale];
    };
    const dots = [
      corner(spots[0], -reach.head, 6), corner(spots[0], -reach.head, -6), corner(spots[0], -20, reach.side), corner(spots[0], -20, -reach.side),
      ...spots.slice(1).flatMap((spot) => [corner(spot, 0, 16), corner(spot, 0, -16)]),
      corner(spots[joints], reach.tail, 5), corner(spots[joints], reach.tail, -5),
    ];
    const [xs, ys] = [dots.map(([a]) => a), dots.map(([, b]) => b)];
    const [left, right, low, high] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    return { spots: spots.map((spot) => ({ ...spot, x: spot.x - (left + right) / 2, y: spot.y - (low + high) / 2 })), width: right - left, height: high - low };
  };
  // Nome curto fica quase reto, em S; o comprido se arqueia só o quanto precisa.
  const wave = lay((i) => 11 * Math.sin(((i + 0.4) / Math.max(4, joints)) * Math.PI * 2));
  if (wave.width <= bed) return wave;
  let best = wave;
  for (let bend = 3; bend <= BEND - 3; bend += 0.5) {
    const arch = lay((i) => (joints / 2 - i) * bend);
    if (arch.width <= bed && arch.height <= bed) return arch;
    if (Math.max(arch.width, arch.height) < Math.max(best.width, best.height)) best = arch;
  }
  return best;
}

/** As letras e figuras do desenho, uma por gomo, da esquerda para a direita. */
export function tokens(design: Design): { polys: Poly[]; color?: string }[] {
  return [...design.objects]
    .sort((a, b) => a.x - b.x)
    .flatMap((object) => (object.kind === "text" ? letterOutlines({ ...object, x: 0, y: 0, rotation: 0 }).map(({ polys }) => polys) : [objectOutline({ ...object, x: 0, y: 0 })]))
    .filter((polys) => polys.length > 0)
    .map((polys) => ({ polys }));
}
/** Todas as letras com a mesma altura de linha; só encolhe a que não couber na plaquinha. */
function seated(polys: Poly[], room: number): Poly[] {
  const box = boundsOf(polys)!;
  const [w, h] = [box.maxX - box.minX, box.maxY - box.minY];
  const scale = Math.min((room * 1.6) / Math.hypot(w, h), (room * 1.24) / h, (room * 1.34) / w);
  return transform(polys, scale, 0, (-(box.minX + box.maxX) / 2) * scale, (-(box.minY + box.maxY) / 2) * scale);
}

const LIMIT = 14;
const withIcon = (icon: string, label: string): DesignPreset => ({ key: icon, label, objects: ({ font, text }) => [textAt(font, text, 0, 0, fitText(text, 110, 26)), iconAt(icon, 72, 0, 18)] });

export const flexiPet: StudioModel = {
  label: "Bichinho articulado",
  summary: "Dragão, axolote, lagarta, salsicha, gato ou tubarão com uma letra do nome em cada gomo. Sai da mesa mexendo.",
  formats: null,
  usesBorder: false,
  elevation: 0.86,
  azimuth: -0.22,
  canvas: 220,
  maxNames: 6,
  presets: {
    size: 120,
    keep: () => false,
    own: [
      { key: "alone", label: "Só o nome", objects: ({ font, text }) => [textAt(font, text, 0, 0, fitText(text, 150, 30))] },
      withIcon("heart", "Nome e coração"),
      withIcon("star", "Nome e estrela"),
      withIcon("paw", "Nome e patinha"),
      withIcon("crown", "Nome e coroa"),
      { key: "between", label: "Entre corações", objects: ({ font, text }) => [iconAt("heart", -72, 0, 16), textAt(font, text, 0, 0, fitText(text, 104, 26)), iconAt("heart", 72, 0, 16)] },
    ],
  },
  defaults: {
    creature: "dragon", eyes: "dot", coat: "scales", badge: "circle", scale: 1, gap: 0.5, raise: 0.8, alternate: true, loop: false,
    colorA: "#4FA27A", colorB: "#FFFFFF", colorC: "#F2A93B", colorD: "#7CC49C", colorE: "#2F6B57",
  } as Params,
  groups: [
    {
      label: "Bichinho",
      open: true,
      fields: [
        choice("creature", "Qual é", CREATURES),
        choice("eyes", "Olhos", LOOKS),
        choice("coat", "Pele", COATS),
        choice("badge", "Plaquinha da letra", Object.fromEntries(Object.entries(BADGES).map(([kind, name]) => [kind, [name, () => badgeShape(kind, 1)]])) as Record<string, [string, () => Poly[]]>),
        { kind: "toggle", key: "loop", label: "Argola no rabo", hint: "Para pendurar na mochila.", when: (params) => ["dragon", "axolotl", "caterpillar", "cat"].includes(String(params.creature)) },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        { kind: "color", key: "colorA", label: "Corpo", hint: "A cabeça, o rabo e os gomos." },
        { kind: "toggle", key: "alternate", label: "Gomos em duas cores" },
        { kind: "color", key: "colorD", label: "Gomos alternados", hint: "Um sim, um não.", when: (params) => on(params, "alternate") },
        { kind: "color", key: "colorC", label: "Detalhes", hint: "Patas, chifres, guelras e barbatanas." },
        { kind: "color", key: "colorE", label: "Plaquinhas", hint: "Atrás de cada letra." },
        { kind: "color", key: "colorB", label: "Letras", hint: "O nome." },
      ],
    },
    {
      label: "Tamanho e junta",
      open: true,
      fields: [
        field("scale", "Tamanho", [0.85, 1.5, 0.05], "1 deixa cada gomo com 27 mm de largura. Abaixo disso a junta fica delicada.", { unit: "×" }),
        field("gap", "Folga da junta", [0.35, 0.7, 0.05], "Se os gomos saírem grudados, aumente."),
        field("raise", "Altura da letra", [0.4, 1.6, 0.2]),
      ],
    },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "square", size: 120 }, objects: [textAt(CHUNKY, text, 0, 0, fitText(text, 150, 30))], border: { enabled: false, width: 1.6 } }),
  printNotes: [
    "Imprime montado, sem suporte. Suporte ligado gruda as juntas: deixe desligado.",
    "Mesa bem limpa e nivelada: a primeira camada das argolas é o que segura tudo. Aba (brim) atrapalha as juntas.",
    "Depois de fria, dobre cada junta com cuidado para os dois lados até soltar.",
    "Tem peças pequenas. Não é indicado para menores de 3 anos.",
  ],
  build(design, params) {
    const kind = String(params.creature) as Creature;
    const scale = num(params, "scale");
    const all = tokens(design);
    const letters = all.slice(0, LIMIT);
    if (!letters.length) return { objects: [], warnings: ["Escreva um nome no editor: cada letra vira um gomo."], ground: 0 };
    const bed = (design.bed ?? 180) - 5;
    const count = letters.length;
    // Pino 0 fica atrás da cabeça e é a frente do primeiro gomo.
    const { spots, width, height } = route(count, JOINT.pitch * scale, scale, REACH[kind], bed);

    const spec = (part: string): Spec => {
      const [where, color] = part.split("-");
      return { kind, part, scale, gap: num(params, "gap"), coat: color ? "plain" : String(params.coat), ...(where === "head" && color ? { eyes: String(params.eyes) } : {}), loop: where === "tail" && !color && on(params, "loop") ? 1 : 0 };
    };
    const fine = { cell: 0.62 * scale, storeys: 2 };
    const piece = (name: string, color: SlabColor, part: string, spot: Spot, small = false) => at(carved(name, color, "flexi", spec(part), small ? { cell: 0.4 * scale, storeys: 1, pieces: true } : { ...fine, pieces: part.includes("-") }), spot);

    const slabs: Slab[] = [
      piece("Corpo", "a", "head", spots[0]),
      piece("Detalhes", "c", "head-accent", spots[0]),
      piece("Olhos", "#25232B", "head-dark", spots[0], true),
      ...(params.eyes === "dot" ? [piece("Brilho dos olhos", "#FFFFFF", "head-pale", spots[0], true)] : []),
    ];
    const top = (BODY.high - BODY.sink) * scale;
    letters.forEach(({ polys }, i) => {
      const spot = spots[i];
      const second = on(params, "alternate") && i % 2 === 0;
      slabs.push(piece(second ? "Gomos alternados" : "Corpo", second ? "d" : "a", "mid", spot));
      const wings = kind === "dragon" && count > 2 && i === 1;
      const legs = kind === "shark" ? i === 0 : i === 0 || (i === count - 1 && count > 1);
      const limb = wings ? "wing" : legs ? "leg" : "mid";
      // Gato e salsicha só têm pata; axolote e tubarão também não levam nada nos gomos do meio.
      if (limb !== "mid" || kind === "dragon" || kind === "caterpillar") slabs.push(piece("Detalhes", "c", `${limb}-accent`, spot));
      const put = (region: Poly[]) => transform(region, 1, spot.turn, spot.x, spot.y);
      const room = BODY.badge * scale;
      const badge = badgeShape(String(params.badge), room);
      const letter = seated(polys, room * (params.badge === "circle" ? 1 : params.badge === "flower" ? 0.92 : 0.8));
      slabs.push(
        ...clean([
          { part: "Plaquinhas", color: "e", region: put(badge), z0: top, z1: top + 1.6 },
          { part: "Letras", color: "b", region: put(letter), z0: top + 1.6, z1: top + 1.6 + num(params, "raise") },
        ]),
      );
    });
    const last = spots[count];
    slabs.push(piece("Corpo", "a", "tail", last));
    if (kind !== "dog") slabs.push(piece("Detalhes", "c", "tail-accent", last));

    const word = designRegion(design);
    const box = boundsOf(word)!;
    const strip = offset([rect(box.minX - 2, box.minY - 2, box.maxX + 2, box.maxY + 2)], 6);
    const tall = { dragon: 27, axolotl: 19, caterpillar: 41, dog: 25, cat: 32, shark: 29 }[kind] * scale;
    return {
      objects: [{ name: CREATURES[kind], lay: { y: 0, z: 0 }, slabs }],
      warnings: all.length > LIMIT ? [`Cabem ${LIMIT} letras. As que passaram ficaram de fora.`] : [],
      ground: 0,
      size: { width, height: tall, depth: height },
      largest: { width, height },
      // Na mesa do editor o nome aparece como se escreve; quem separa as letras pelos gomos é a peça.
      flat: [
        { part: "Plaquinhas", color: "e", region: strip, z0: 0, z1: 1 },
        ...clean([{ part: "Letras", color: "b", region: word, z0: 1, z1: 2 }]),
      ],
    };
  },
};

function badgeShape(kind: string, radius: number): Poly[] {
  if (kind === "circle") return circle(radius * 2);
  const grow = { flower: 2.06, heart: 2.12, star: 2.3 }[kind] ?? 2;
  return offset(offset(transform(ornamentArt(kind as Ornament), radius * grow, 0, 0, kind === "heart" ? -radius * 0.04 : 0), -radius * 0.03), radius * 0.06);
}
