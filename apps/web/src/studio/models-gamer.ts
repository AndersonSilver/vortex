/**
 * Suporte de mesa para controle, headset ou os dois. A coluna e os apoios imprimem deitados, e é
 * por isso que aguentam: o peso puxa ao longo das camadas. A base e a coluna encaixam sem parafuso.
 */
import { type CrestSpot } from "./crests";
import { designRegion, type Design, type DesignObject, type DesignPreset } from "./design";
import { area, boundsOf, intersect, normalize, offset, rect, strokeLines, subtract, transform, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, field, fitText, iconAt, INLAY, num, on, paint, patternGroup, patternRegion, PATTERN_DEFAULTS, textAt, type BuiltObject, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { ANTON } from "./models-mug";
import { coasterOutline, fieldChoice, fieldMarks, OUTLINES, teamField, type FieldKind } from "./models-teams";
import { nameBase } from "./plaque";

// ---- Medidas, todas em mm a partir da mesa em que o suporte fica ----

const BASE = 20;
/** Quanto a coluna entra na base. */
const TENON = 14;
/** Meio da plaquinha do nome, na mesa do editor. A mesa de verdade fica logo abaixo. */
const SIGN_Y = -86;
const FLOOR = SIGN_Y - BASE / 2;
/** Altura do braço que segura o controle e do canto onde ele apoia. */
export const ARM = 50;
/** Largura de cada apoio do controle. */
export const FORK = 9;
/** Até onde o controle tampa a coluna. */
const HIDDEN = 120;
/** Sela do headset: espessura do arco, profundidade e quanto a coluna entra nela. */
const SADDLE = { thick: 9, deep: 46, sink: 17, front: 6.5 };
const PLUG = 24;

/** Onde o emblema e a escrita da coluna ficam na mesa do editor. */
const HEAD_Y = 58;
const SIDE_Y = -16;
const SIDE_LONG = 84;
const inHead = (object: DesignObject) => object.y > 26;
const inSign = (object: DesignObject) => object.y < -68;

const MODES = { both: "Headset e controle", headset: "Só o headset", controller: "Só o controle" } as const;
const COLUMNS = { gamer: "Angular", waist: "Cintura", straight: "Reta" } as const;
const GRAPHICS = { chevron: "Setas", slash: "Cortes", bolt: "Raio", none: "Nenhum" } as const;

/** Coluna de `from` a `to`, com meia largura `half` embaixo. */
function columnShape(kind: string, from: number, to: number, half: number): Poly[] {
  const long = to - from;
  if (kind === "straight") return [rect(-half, from, half, to)];
  const side: Point[] =
    kind === "gamer"
      ? [[half, from], [half, from + long * 0.46], [half * 0.72, from + long * 0.56], [half * 0.72, from + long * 0.8], [half * 0.92, to]]
      : Array.from({ length: 41 }, (_, i): Point => {
          const t = i / 40;
          const s = Math.min(1, Math.max(0, (t - 0.36) / 0.4));
          return [half * (1 - 0.32 * s * s * (3 - 2 * s)), from + t * long];
        });
  return [normalize([...side, ...[...side].reverse().map(([x, y]): Point => [-x, y])])];
}

/** Desenho da coluna, repetido de baixo para cima. */
function graphics(kind: string, half: number, from: number, to: number): Poly[] {
  if (kind === "none") return [];
  const middle = (from + to) / 2;
  if (kind === "bolt") {
    const s = Math.min(half * 1.5, (to - from) * 0.4);
    return [normalize(([[0.18, 1], [-0.42, -0.08], [-0.04, -0.08], [-0.22, -1], [0.44, 0.16], [0.05, 0.16], [0.36, 1]] as Point[]).map(([x, y]): Point => [x * s, middle + y * s]))];
  }
  const step = 11;
  const count = Math.max(1, Math.floor((to - from) / step));
  return Array.from({ length: count }, (_, i) => middle + (i - (count - 1) / 2) * step).flatMap((y) =>
    kind === "slash"
      ? [normalize([[-half * 2, y - half * 0.9 - 2], [half * 2, y + half * 0.9 - 2], [half * 2, y + half * 0.9 + 2], [-half * 2, y - half * 0.9 + 2]])]
      : strokeLines([[[-half * 2, y - half * 1.1], [0, y + half * 0.24], [half * 2, y - half * 1.1]]], 3.6),
  );
}

/** Apoio do controle visto de lado: x sai da coluna para a frente, y sobe. */
export function forkSide(thick: number, deep: number): { region: Poly[]; corner: Point; lean: number; reach: number } {
  const lean = 20;
  const [s, c] = [Math.sin((lean * Math.PI) / 180), Math.cos((lean * Math.PI) / 180)];
  const corner: Point = [thick + 21, ARM + 7];
  // O assento sobe para a frente, e o encosto fica em ângulo reto com ele.
  const at = (forward: number, up: number): Point => [corner[0] + forward * c - up * s, corner[1] + forward * s + up * c];
  const wide = 7;
  const [low, end] = [-wide / 2, deep + wide / 2];
  const cradle = strokeLines([[at(low, 33), at(low, low), at(end, low), at(end, 12)]], wide);
  const arm = [normalize([[thick - 1, ARM - 9], [thick - 1, ARM + 9], at(low, 9), at(low, low), at(deep * 0.62, low - 1)])];
  const front = offset(offset(unite(cradle, arm), 3), -3);
  const tang = [rect(TANG.thick - 0.1, ARM - TANG.half, thick + 3, ARM + TANG.half), rect(0, ARM - TANG.flange, TANG.thick, ARM + TANG.flange)];
  const outside = [rect(thick + 0.2, 0, 300, 300)];
  return { region: unite(tang, intersect(front, outside)), corner: at(0, 0), lean, reach: at(end, 0)[0] + wide / 2 };
}
export const TANG = { half: 7, flange: 11, thick: 2.4 };

/** Sela vista de frente: um arco que imita o alto da cabeça, com o bloco onde a coluna entra. */
function saddle(half: number, radius: number, top: number) {
  const arc = (grow: number): Poly[] => {
    const disc = circle((radius + grow) * 2, 0, top - radius);
    return intersect(disc, [rect(-half - grow * 0.5, top - radius, half + grow * 0.5, top + 20)]);
  };
  const under = circle((radius - SADDLE.thick) * 2, 0, top - radius);
  const block = [normalize([[-PLUG / 2 - 4.5, top - SADDLE.thick - SADDLE.sink], [PLUG / 2 + 4.5, top - SADDLE.thick - SADDLE.sink], [PLUG / 2 + 12, top - 4], [-PLUG / 2 - 12, top - 4]])];
  return (grow: number) => {
    const bow = offset(offset(subtract(arc(grow), under), -2.4), 2.4);
    return offset(offset(unite(bow, intersect(block, arc(0))), 3), -3);
  };
}

const CREST: CrestSpot = { xs: [0], y: HEAD_Y, width: 38, height: 40, inside: (object) => object.kind !== "text" && inHead(object) };
const upright = (font: { url: string; name: string }, text: string, long: number, tall: number) => textAt(font, text, 0, SIDE_Y, fitText(text, long, tall), { rotation: 90 });
const emblem = (icon: string, label: string, side: string): DesignPreset => ({
  key: icon,
  label,
  objects: ({ font, text }) => [textAt(font, text, 0, SIGN_Y, fitText(text, 96, 11.5)), iconAt(icon, 0, HEAD_Y, 32), upright(ANTON, side, SIDE_LONG - 8, 15)],
});

export const gamerStand: StudioModel = {
  label: "Suporte de controle e headset",
  summary: "Coluna com emblema, sela para o headset, apoio para o controle e uma plaquinha com o nome do jogador na base.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.2,
  azimuth: -0.62,
  canvas: 230,
  maxNames: 2,
  crest: CREST,
  presets: {
    size: 100,
    keep: () => false,
    own: [
      emblem("gamepad", "Controle", "GAME ON"),
      emblem("skull", "Caveira", "GAME OVER"),
      emblem("ghost", "Fantasminha", "PLAYER 1"),
      emblem("crown", "Coroa", "NÚMERO 1"),
      emblem("bolt", "Raio", "LEVEL UP"),
      emblem("headset", "Headset", "NO AR"),
      emblem("target", "Mira", "PRO PLAYER"),
      emblem("rocket", "Foguete", "GO GO GO"),
    ],
  },
  defaults: {
    mode: "both", height: 272, short: 184, head: "hexagon", headSize: 60, column: "gamer", columnWidth: 52, thickness: 8, graphic: "chevron", field: "plain", trim: true,
    saddleWidth: 92, saddleRadius: 72, forkDepth: 42, clearance: 0.15, split: true, ghost: true,
    ...PATTERN_DEFAULTS,
    team: "",
    colorA: "#6D35D9", colorB: "#F4F2FA", colorC: "#2A2142", colorD: "#17131F", colorE: "#4B2A94",
  } as Params,
  groups: [
    {
      label: "O que segura",
      open: true,
      fields: [
        choice("mode", "Para que é", MODES),
        field("height", "Altura", [200, 300, 1], "Um headset grande tem uns 200 mm do arco até o fundo da concha.", { when: (params) => params.mode !== "controller" }),
        field("short", "Altura", [150, 230, 1], undefined, { when: (params) => params.mode === "controller" }),
        field("forkDepth", "Fundo do apoio do controle", [30, 56, 1], "Controle de PS5 e de Xbox pedem uns 42.", { when: (params) => params.mode !== "headset" }),
        field("saddleWidth", "Largura da sela", [60, 130, 1], undefined, { when: (params) => params.mode !== "controller" }),
        field("saddleRadius", "Curva da sela", [50, 120, 1], "Menor, mais redonda.", { when: (params) => params.mode !== "controller" }),
        { kind: "toggle", key: "ghost", label: "Mostrar controle e headset", hint: "Só na tela." },
      ],
    },
    {
      label: "Visual",
      open: true,
      fields: [
        choice("head", "Emblema", Object.fromEntries(Object.entries(OUTLINES).map(([kind, name]) => [kind, [name, () => coasterOutline(kind)]])) as Record<string, [string, () => Poly[]]>),
        field("headSize", "Tamanho do emblema", [44, 80, 1]),
        fieldChoice("field", "Fundo do emblema"),
        choice("column", "Coluna", Object.fromEntries(Object.entries(COLUMNS).map(([kind, name]) => [kind, [name, () => columnShape(kind, 0, 60, 13)]])) as Record<string, [string, () => Poly[]]>),
        choice("graphic", "Desenho da coluna", Object.fromEntries(Object.entries(GRAPHICS).map(([kind, name]) => [kind, [name, () => (kind === "none" ? circle(1) : intersect(graphics(kind, 13, -25, 25), [rect(-13, -25, 13, 25)]))]])) as Record<string, [string, () => Poly[]]>),
        { kind: "toggle", key: "trim", label: "Filete em volta" },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        teamField,
        { kind: "color", key: "colorA", label: "Emblema e plaquinha", hint: "O fundo do emblema e do nome." },
        { kind: "color", key: "colorE", label: "Desenhos", hint: "O da coluna e o do fundo do emblema." },
        { kind: "color", key: "colorC", label: "Coluna", hint: "A frente da coluna." },
        { kind: "color", key: "colorB", label: "Letras e filetes", hint: "O emblema, os nomes e as linhas." },
        { kind: "color", key: "colorD", label: "Corpo", hint: "A base, a sela, os apoios e as costas." },
      ],
    },
    {
      label: "Medidas e encaixe",
      fields: [
        field("columnWidth", "Largura da coluna", [44, 76, 1]),
        field("thickness", "Espessura da coluna", [6, 12, 0.5]),
        field("clearance", "Folga dos encaixes", [0.05, 0.4, 0.05], "Peça que não entra pede mais; solta demais, menos."),
        { kind: "toggle", key: "split", label: "Coluna em duas partes", hint: "Para mesa de 180 mm. As duas se prendem como quebra-cabeça, com uma tala atrás." },
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (font, text) => ({
    format: { kind: "square", size: 100 },
    objects: [textAt(font, text, 0, SIGN_Y, fitText(text, 96, 11.5)), iconAt("gamepad", 0, HEAD_Y, 34), upright(ANTON, "GAME ON", SIDE_LONG - 8, 15)],
    border: { enabled: false, width: 1.6 },
  }),
  printNotes: [
    "Coluna, apoios e tala imprimem deitados: não mude a posição, é ela que dá a força.",
    "Ordem de montagem: apoios por trás da coluna, coluna na base, sela em cima. Um pouco de cola na base e na sela.",
    "Quatro paredes e 20% de preenchimento na base, para o peso ficar embaixo.",
    "Feltro ou espuma fina na sela protege o arco do headset.",
    "Não precisa de suporte.",
  ],
  build(design, params) {
    const mode = String(params.mode);
    const [headset, controller] = [mode !== "controller", mode !== "headset"];
    const total = num(params, headset ? "height" : "short");
    const [thick, loose, size] = [num(params, "thickness"), num(params, "clearance"), num(params, "headSize")];
    const half = num(params, "columnWidth") / 2;
    const radius = Math.max(num(params, "saddleRadius"), num(params, "saddleWidth") / 2 + 4);
    /** Fim da coluna e meio do emblema. */
    const crown = headset ? total - SADDLE.thick - SADDLE.sink - 1.5 - size / 2 : total - size / 2;
    const from = controller ? HIDDEN : BASE;
    const room = crown - size / 2 - from;

    // A frente é a mesma na peça e na mesa do editor; muda onde o emblema e a escrita caem.
    const face = (headY: number, sideY: number, bottom: number, foot: number, shown: number, plug: number) => {
      const head = transform(coasterOutline(String(params.head)), size / 100, 0, 0, headY);
      const column = columnShape(String(params.column), foot, headY, half);
      const joined = unite(head, column);
      const neck = intersect(offset(offset(joined, 8), -8), [rect(-half - 14, headY - size / 2 - 16, half + 14, headY)]);
      const body = unite(unite(joined, neck), plug > headY ? [rect(-PLUG / 2, headY, PLUG / 2, plug)] : []);
      const disc = offset(head, -2.4);
      const panel = subtract(intersect(offset(unite(column, neck), -2.4), [rect(-100, bottom + 2, 100, headY)]), offset(head, 0.2));
      const zone = unite(disc, panel);
      const grow = Math.min(1, Math.max(0.3, (headY - size / 2 - shown - 6) / SIDE_LONG));
      // Emblema acompanha o tamanho da cabeça; a escrita, o trecho de coluna que aparece.
      const moved = (object: DesignObject): DesignObject =>
        inHead(object)
          ? { ...object, x: (object.x * size) / 60, y: headY + ((object.y - HEAD_Y) * size) / 60, size: (object.size * size) / 60 }
          : { ...object, x: object.x * grow, y: sideY + (object.y - SIDE_Y) * grow, size: object.size * grow };
      // Trecho curto demais não leva escrita: ela sairia miúda e atrás do controle.
      const mine: Design = { ...design, objects: design.objects.filter((object) => !inSign(object) && (inHead(object) || headY - size / 2 - shown > 26)).map(moved) };
      const drawn = designRegion(mine);
      const kept = intersect(drawn, zone);
      const crest = designRegion({ ...mine, objects: mine.objects.filter((object) => object.kind === "image" && object.y > headY - size / 2) });
      const halo = intersect(offset(crest, 1), disc);
      const ring = (region: Poly[], inset: number) => subtract(offset(region, -inset), offset(region, -inset - 1.1));
      const lines = on(params, "trim") ? subtract(unite(ring(disc, 0), ring(panel, 1)), offset(kept, 0.7)) : [];
      const over = unite(unite(kept, halo), lines);
      const inside = offset(panel, on(params, "trim") ? -3 : -0.6);
      const words = designRegion({ ...mine, objects: mine.objects.filter((object) => object.y < headY - size / 2) });
      const band = boundsOf(intersect(words, panel));
      // O desenho repetido dá lugar à escrita, em vez de passar por baixo dela.
      const art = subtract(intersect(graphics(String(params.graphic), half, bottom + 4, headY - size / 2), inside), band ? [rect(-100, band.minY - 5, 100, band.maxY + 5)] : []);
      const marks = subtract(intersect(transform(fieldMarks(String(params.field) as FieldKind, size + 2), 1, 0, 0, headY), disc), over);
      const print = patternRegion(subtract(inside, offset(unite(over, art), 0.8)), params, []);
      const flush = (region: Poly[], part: string, color: SlabColor): Slab => ({ part, color, region, z0: 0, z1: INLAY });
      return {
        body,
        lost: area(drawn) - area(kept),
        slabs: clean([
          flush(subtract(body, zone), "Corpo", "d"),
          flush(subtract(disc, [...marks, ...over]), "Emblema", "a"),
          flush(unite(marks, art), "Desenhos", "e"),
          flush(subtract(panel, [...over, ...art, ...print]), "Coluna", "c"),
          flush(print, "Estampa", "p"),
          flush(subtract(unite(halo, lines), kept), "Filetes", "b"),
          ...paint("Desenho", kept, 0, INLAY, mine),
        ]),
      };
    };
    const real = face(FLOOR + crown, FLOOR + (from + crown - size / 2) / 2, FLOOR + BASE, FLOOR + BASE - TENON, FLOOR + from, headset ? FLOOR + total - SADDLE.thick - 0.6 : 0);

    // ---- Coluna ----
    const apart = half - FORK / 2 - 5;
    const grips = controller ? [-apart, apart] : [];
    const slot = grips.map((x) => rect(x - FORK / 2 - loose, FLOOR + ARM - TANG.half - loose, x + FORK / 2 + loose, FLOOR + ARM + TANG.half + loose));
    const pocket = grips.map((x) => rect(x - FORK / 2 - loose, FLOOR + ARM - TANG.flange - 0.3, x + FORK / 2 + loose, FLOOR + ARM + TANG.flange + 0.3));
    const tall = boundsOf(real.body)!;
    const halves = on(params, "split") && tall.maxY - tall.minY > 178.5;
    const seam = Math.min((tall.maxY + tall.minY) / 2, FLOOR + crown - size / 2 - 32);
    const splint = [rect(-10, seam - 30, 10, seam + 30)];
    const stack = (keep: (region: Poly[]) => Poly[]) => {
      const holed = (region: Poly[], z: number) => keep(subtract(region, [...slot, ...(z < TANG.thick ? pocket : []), ...(halves && z < 2.2 ? offset(splint, 0.15) : [])]));
      const levels = [...new Set([0, 0.4, ...(halves ? [2.2] : []), ...(grips.length ? [TANG.thick + 0.1] : []), thick - INLAY])].sort((a, b) => a - b);
      return clean([
        ...levels.slice(1).map((z1, i): Slab => ({ part: "Corpo", color: "d", region: holed(offset(real.body, i ? 0 : -0.3), levels[i]), z0: levels[i], z1 })),
        ...real.slabs.map((slab) => ({ ...slab, region: holed(slab.region, thick), z0: thick - INLAY, z1: thick })),
      ]);
    };
    const objects: BuiltObject[] = [];
    if (halves) {
      const wide = (boundsOf(intersect(real.body, [rect(-100, seam - 1, 100, seam + 1)]))?.maxX ?? half) * 0.5;
      const knob = (x: number) => [...circle(9.4, x, seam + 6.6), rect(x - 2.7, seam - 1, x + 2.7, seam + 5)];
      const lower = unite([rect(-200, -400, 200, seam)], [...knob(-wide), ...knob(wide)]);
      objects.push({ name: "Coluna de baixo", slabs: stack((region) => intersect(region, lower)) });
      objects.push({ name: "Coluna de cima", slabs: stack((region) => subtract(region, offset(lower, loose * 0.8))) });
      objects.push({ name: "Tala", shiftZ: 0.2, slabs: clean([{ part: "Tala", color: "d", region: splint, z0: 0, z1: 2 }]) });
    } else objects.push({ name: "Coluna", slabs: stack((region) => region) });

    // ---- Apoios do controle ----
    const fork = forkSide(thick, num(params, "forkDepth"));
    const side = transform(fork.region, 1, 0, 0, FLOOR);
    for (const x of grips)
      objects.push({
        name: x < 0 ? "Apoio esquerdo" : "Apoio direito",
        turn: -90,
        shiftX: x + FORK / 2,
        slabs: clean([
          { part: "Apoio", color: "d", region: offset(side, -0.4), z0: 0, z1: 0.4 },
          { part: "Apoio", color: "d", region: side, z0: 0.4, z1: FORK - 0.4 },
          { part: "Apoio", color: "d", region: offset(side, -0.4), z0: FORK - 0.4, z1: FORK },
        ]),
      });

    // ---- Sela ----
    if (headset) {
      const bow = saddle(num(params, "saddleWidth") / 2, radius, FLOOR + total);
      const [deep, front] = [SADDLE.deep, SADDLE.front];
      const lip = 3.5;
      const steps = Array.from({ length: 8 }, (_, i) => i / 8);
      const hole = [rect(-PLUG / 2 - loose, FLOOR, PLUG / 2 + loose, FLOOR + total - SADDLE.thick - 0.4)];
      const [near, far] = [deep - front - thick - loose, deep - front + loose];
      const profile: [number, number, number][] = [
        [0, 0.4, lip - 0.5],
        [0.4, 3, lip],
        ...steps.map((t): [number, number, number] => [3 + t * lip, 3 + (t + 1 / 8) * lip, lip * (1 - t) - 0.2]),
        [3 + lip, near, 0],
        [near, far, 0],
        ...(far < deep - 3 - lip ? [[far, deep - 3 - lip, 0] as [number, number, number]] : []),
        ...steps.map((t): [number, number, number] => [deep - 3 - lip + t * lip, deep - 3 - lip + (t + 1 / 8) * lip, lip * t]),
        [deep - 3, deep - 0.8, lip],
        [deep - 0.8, deep, lip - 0.6],
      ];
      const cuts = [...new Set(profile.flatMap(([a, b]) => [a, b]).concat(near, far))].sort((a, b) => a - b);
      const shapes = new Map<number, Poly[]>();
      const bowAt = (grow: number) => shapes.get(grow) ?? shapes.set(grow, bow(grow)).get(grow)!;
      const slabs = cuts.slice(1).flatMap((z1, i): Slab[] => {
        const z0 = cuts[i];
        const middle = (z0 + z1) / 2;
        const row = profile.find(([a, b]) => middle > a && middle < b);
        if (!row || z1 - z0 < 0.02) return [];
        const shape = bowAt(row[2]);
        return [{ part: "Sela", color: "d", region: middle > near && middle < far ? subtract(shape, hole) : shape, z0, z1 }];
      });
      // Filete na frente, da cor das letras.
      const top = bowAt(lip - 0.6);
      const line = on(params, "trim") ? subtract(offset(top, -1.6), offset(top, -2.8)) : [];
      const last = slabs.pop()!;
      slabs.push({ ...last, region: subtract(last.region, line) }, { ...last, part: "Filete da sela", color: "b", region: line });
      objects.push({ name: "Sela", shiftZ: thick + front - deep, slabs: clean(slabs) });
    }

    // ---- Base ----
    const signs: Design = { ...design, objects: design.objects.filter(inSign) };
    const named = designRegion(signs);
    const wideAt = offset(intersect(real.body, [rect(-100, FLOOR, 100, FLOOR + BASE)]), loose + 0.05);
    const reach = boundsOf(wideAt)?.maxX ?? half;
    const base = nameBase({
      y: SIGN_Y,
      band: 14,
      height: BASE,
      half: 60,
      front: controller ? Math.max(58, fork.reach - 6) : 42,
      back: headset ? 48 : 34,
      cut: (z) => (z > BASE - TENON - 0.4 ? [rect(-reach, -thick - loose, reach, loose)] : []),
      steps: [BASE - TENON - 0.4],
      colors: { base: "d", plate: "a" },
      design: signs,
      params,
      drawn: named,
      corner: 9,
    });
    objects.push(...base.objects);

    // ---- Mesa do editor: a mesma frente, com a coluna do tamanho em que se desenha ----
    const table = face(HEAD_Y, SIDE_Y, SIGN_Y + 12, SIGN_Y + 6, HEAD_Y - size / 2 - 6 - SIDE_LONG, 0);
    const warnings: string[] = [];
    if (table.lost > 3 || area(named) - area(base.used) > 3) warnings.push("Parte do desenho passa do emblema, da coluna ou da plaquinha e foi cortada. Diminua ou mude de lugar no editor.");
    if (controller && headset && room < 27) warnings.push("O controle tampa quase toda a coluna. Aumente a altura para a escrita aparecer.");
    if (!halves && tall.maxY - tall.minY > 180) warnings.push("A coluna passa de 180 mm. Ligue a coluna em duas partes se a sua mesa for desse tamanho.");
    const ghosts = on(params, "ghost") ? [...(controller ? [gamepad(fork, FLOOR)] : []), ...(headset ? headphones(FLOOR + total, radius, thick + SADDLE.front - SADDLE.deep / 2) : [])] : [];
    return {
      objects,
      warnings,
      ground: FLOOR,
      ghosts,
      largest: { width: 120, height: halves ? 150 : tall.maxY - tall.minY },
      flat: [...base.flat, ...table.slabs.map((slab) => ({ ...slab, z0: 3, z1: 3 + INLAY }))],
      size: { width: Math.max(120, headset ? num(params, "saddleWidth") + 4 : 0), height: total + (headset ? 3 : 0), depth: (controller ? Math.max(58, fork.reach - 6) : 42) + (headset ? 48 : 34) },
    };
  },
};

// ---- Controle e headset de mentira, para mostrar para que a peça serve ----

/** Empilha a mesma silhueta com a beirada arredondada. */
const pebble = (region: Poly[], part: string, color: SlabColor, z0: number, z1: number, round: number): Slab[] => {
  const steps = Math.max(5, Math.round(round * 1.2));
  const edge = Array.from({ length: steps }, (_, i): [number, number, number] => {
    const [a, b] = [i / steps, (i + 1) / steps];
    return [a * round, b * round, round * (1 - Math.sqrt(1 - (1 - (a + b) / 2) ** 2))];
  });
  return clean([
    ...edge.map(([a, b, inset]): Slab => ({ part, color, region: offset(region, -inset), z0: z0 + a, z1: z0 + b })),
    { part, color, region, z0: z0 + round, z1: z1 - round },
    ...edge.map(([a, b, inset]): Slab => ({ part, color, region: offset(region, -inset), z0: z1 - b, z1: z1 - a })),
  ]);
};

export function gamepad(fork: { corner: Point; lean: number }, floor: number): BuiltObject {
  const grip = (side: number) => transform(circle(1), 1, 0, 0, 0).map((poly) => normalize(poly.outer.map(([x, y]): Point => {
    const [px, py] = [x * 37, y * 92];
    const turn = (side * 20 * Math.PI) / 180;
    return [side * 57 + px * Math.cos(turn) - py * Math.sin(turn), 14 + px * Math.sin(turn) + py * Math.cos(turn)];
  })));
  const body = offset(offset(unite(offset([rect(-54, 10, 54, 48)], 10), [...grip(1), ...grip(-1)]), 9), -9);
  const [px, py] = [fork.corner[0] + 1, floor + fork.corner[1]];
  const raise = (region: Poly[]) => transform(region, 1, 0, 0, py);
  const top = 38;
  const stick = (x: number) => [
    ...pebble(raise(circle(19, x, 18)), "Fundo do direcional", "#15161B", top - 1, top + 2.4, 1),
    ...pebble(raise(circle(15, x, 18)), "Direcional", "#3A3D47", top + 2, top + 9, 1.6),
  ];
  const cross = raise(unite([rect(-46, 34, -26, 40)], [rect(-39, 27, -33, 47)]));
  const buttons: [number, number, string][] = [[36, 45, "#58C27D"], [36, 29, "#5B8DEF"], [28, 37, "#E36BA8"], [44, 37, "#E2574C"]];
  return {
    name: "Controle",
    swing: { y: py, z: 0, degrees: fork.lean },
    shiftZ: px,
    slabs: [
      ...pebble(raise(body), "Controle", "#E9EAEE", 0, top, 15),
      ...pebble(raise(offset([rect(-19, 34, 19, 48)], 4)), "Painel", "#22242B", top - 1, top + 1, 0.8),
      ...stick(-20),
      ...stick(20),
      ...clean([{ part: "Botões", color: "#22242B", region: cross, z0: top - 1, z1: top + 2 }]),
      ...buttons.flatMap(([x, y, color]) => pebble(raise(circle(6.6, x, y)), "Botões", color as SlabColor, top - 1, top + 2, 0.8)),
    ],
  };
}

function headphones(top: number, radius: number, z: number): BuiltObject[] {
  const inner = Math.max(74, Math.min(radius, 84));
  const drop = 104;
  const arc = Array.from({ length: 49 }, (_, i): Point => {
    const a = Math.PI * (i / 48);
    return [Math.cos(a) * (inner + 4), top - inner + Math.sin(a) * (inner + 4) + 0.4];
  });
  const line: Point[] = [[inner + 3, top - inner - drop + 40], ...arc, [-inner - 3, top - inner - drop + 40]];
  const y = top - inner - drop + 58;
  const cup = (side: number): BuiltObject => {
    const oval = (w: number, h: number) => transform(circle(1), 1, 0, 0, 0).map((poly) => normalize(poly.outer.map(([a, b]): Point => [a * w - z, b * h + y])));
    const flip = (slabs: Slab[]) => (side > 0 ? slabs : slabs.map((slab) => ({ ...slab, z0: -slab.z1, z1: -slab.z0 })));
    return {
      name: "Headset",
      turn: 90,
      shiftX: side * (inner - 16),
      slabs: flip([...pebble(oval(74, 88), "Almofada", "#2B2D36", 0, 17, 7), ...pebble(oval(70, 84), "Concha", "#17181D", 16, 40, 9), ...pebble(oval(38, 46), "Concha brilho", "a", 39, 41.5, 1.2)]),
    };
  };
  return [
    { name: "Headset", shiftZ: z - 17, slabs: [...pebble(strokeLines([line], 8), "Arco", "#1D1F26", 0, 34, 3.5)] },
    cup(1),
    cup(-1),
  ];
}
