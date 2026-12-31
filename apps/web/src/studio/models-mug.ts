/**
 * Caneca com alça que veste um copo de inox. O corpo vem do mug.ts como malha pronta; aqui entra
 * o que muda de uma caneca para a outra: a frase da base, o escudo, o nome, as cores e o tamanho
 * do copo.
 *
 * No editor a frente da caneca aparece aberta, em tamanho real: o x corre em volta dela e o y é a
 * altura, com a mesa do editor centrada na caneca de altura original. O que está sobre a base vira a frase que dá a
 * volta; o resto vira aplique colado na parede ou relevo no próprio corpo.
 */
import { crestObjects, teamCrest, type CrestRecipe, type CrestSpot, type CrestStyle } from "./crests";
import { newId, designRegion, objectOutline, type Design, type DesignObject, type TextObject } from "./design";
import { area, boundsOf, intersect, lighten, mapPoints, offset, rect, shape, strokeLines, subtract, transform, union, type Point, type Poly } from "./geometry";
import { circle, clean, field, fillHoles, fitText, iconAt, num, on, paint, plural, textAt, type BuiltObject, type ColorKey, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { BAND, HANDLE, FINISH, HANDLE_SPLIT, MUG, mugBody, mugEnds, padRadius, type Finish, type MugPiece, type Pad, type Shell } from "./mug";
import { seamOf, skinInk, SKINS, TRIMS } from "./skins";

/** Raio em que o desenho da parede é medido: a volta inteira tem 2π disto. */
const WALL = 46;
/** Onde um desenho pode ficar na parede, na altura original: acima da barra do tecido e abaixo do aro. */
const WALL_LOW = 28;
const WALL_HIGH = 135;
/** Até onde o desenho vai para os lados sem chegar no pé da alça. */
const REACH = 108;
/** Quanto da volta o editor mostra para cada lado. */
const SHOWN = 104;
const PRINT = 0.6;
/** Estrela em cima do escudo não pode virar um aplique solto: vão menor que o dobro disto é preenchido. */
const BRIDGE = 1.6;
/** A altura da caneca que fica no meio da mesa do editor. Não muda com o copo, para o desenho não sair do lugar. */
const HALF = MUG.height / 2;
/** O meio de cada lado, contando da frente. */
const SIDE = 82 * (Math.PI / 180) * WALL;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

// ---- O copo ----

interface Cup {
  /** Leva um ponto da caneca de medidas originais para a deste copo. */
  move: (x: number, y: number, z: number) => Point3;
  /** A altura original de um ponto desta caneca. */
  back: (z: number) => number;
  grow: (z: number) => number;
  /** Alturas já do tamanho pedido. */
  bodyTop: number;
  height: number;
  key: string;
}
type Point3 = [number, number, number];

/** O corpo estica entre a base e o aro, que não mudam de altura, e abre ou fecha conforme o copo. */
function cupOf(params: Params): Cup {
  const [mouth, foot, depth] = [num(params, "mouth"), num(params, "foot"), num(params, "depth")];
  const [low, high] = [(foot - 78) / 2, (mouth - 85.1) / 2];
  const extra = depth - 141.6;
  const tall = MUG.bodyTop - MUG.baseTop;
  const grow = (z: number) => mix(low, high, clamp((z - 32) / (MUG.bodyTop - 32)));
  const forth = (z: number) => (z <= MUG.baseTop ? z : z >= MUG.bodyTop ? z + extra : MUG.baseTop + ((z - MUG.baseTop) * (tall + extra)) / tall);
  return {
    grow,
    back: (z) => (z <= MUG.baseTop ? z : z >= MUG.bodyTop + extra ? z - extra : MUG.baseTop + ((z - MUG.baseTop) * tall) / (tall + extra)),
    move: (x, y, z) => {
      const r = Math.hypot(x, y);
      // No fundo da base o miolo fica parado: só o que está perto da parede se afasta do centro.
      const scale = r > 5 ? (r + grow(z) * clamp((r - 5) / 25)) / r : 1;
      return [x * scale, y * scale, forth(z)];
    },
    bodyTop: MUG.bodyTop + extra,
    height: MUG.height + extra,
    key: `${mouth}|${foot}|${depth}`,
  };
}

// ---- Malhas ----

/** Junta as cascas de uma peça, já no tamanho do copo e na posição de imprimir. */
function shellOf(piece: MugPiece, move: (x: number, y: number, z: number) => Point3): Shell {
  const [points, faces]: [number[], number[]] = [[], []];
  for (const shell of piece.shells) {
    const first = points.length / 3;
    for (let i = 0; i < shell.points.length; i += 3) points.push(...move(shell.points[i], shell.points[i + 1], shell.points[i + 2]));
    for (let i = 0; i < shell.faces.length; i++) faces.push(shell.faces[i] + first);
  }
  return { points, faces };
}

/** Marca numa grade de ângulo por altura onde há aplique, com a borda esfumada. */
function padOf(region: Poly[], cup: Cup): Pad {
  const cell = 0.8;
  const [columns, rows] = [Math.ceil((REACH * 2 + 20) / cell), Math.ceil((MUG.bodyTop - MUG.baseTop) / cell)];
  const left = (-columns * cell) / 2;
  let grid = new Float32Array(columns * rows);
  // Preenche linha a linha: entre um cruzamento e o seguinte é dentro.
  const rings = offset(region, 3.2).flatMap((poly) => [poly.outer, ...poly.holes]);
  const crossings: number[][] = Array.from({ length: rows }, () => []);
  for (const ring of rings) {
    ring.forEach(([ax, ay], i) => {
      const [bx, by] = ring[(i + 1) % ring.length];
      const [az, bz] = [cup.back(ay + HALF), cup.back(by + HALF)];
      const [low, high] = [Math.min(az, bz), Math.max(az, bz)];
      for (let row = Math.max(0, Math.ceil((low - MUG.baseTop) / cell)); row < rows; row++) {
        const z = MUG.baseTop + row * cell;
        if (z >= high) break;
        crossings[row].push(ax + ((bx - ax) * (z - az)) / (bz - az));
      }
    });
  }
  crossings.forEach((line, row) => {
    line.sort((a, b) => a - b);
    for (let i = 0; i + 1 < line.length; i += 2) {
      for (let column = Math.max(0, Math.ceil((line[i] - left) / cell)); column < columns && left + column * cell < line[i + 1]; column++) grid[row * columns + column] = 1;
    }
  });
  for (let pass = 0; pass < 2; pass++) {
    for (const [step, other, count, lines] of [[1, columns, columns, rows], [columns, 1, rows, columns]]) {
      const next = new Float32Array(grid.length);
      for (let line = 0; line < lines; line++) {
        for (let i = 0; i < count; i++) {
          let sum = 0;
          for (let k = -2; k <= 2; k++) sum += grid[line * other + Math.min(count - 1, Math.max(0, i + k)) * step];
          next[line * other + i * step] = sum / 5;
        }
      }
      grid = next;
    }
  }
  const at = (column: number, row: number) => (column < 0 || row < 0 || column >= columns || row >= rows ? 0 : grid[row * columns + column]);
  return (theta, z) => {
    const turn = Math.PI - theta;
    const x = ((turn - 2 * Math.PI * Math.round(turn / (2 * Math.PI))) * WALL - left) / cell;
    const y = (z - MUG.baseTop) / cell;
    const [i, j] = [Math.floor(x), Math.floor(y)];
    return mix(mix(at(i, j), at(i + 1, j), x - i), mix(at(i, j + 1), at(i + 1, j + 1), x - i), y - j);
  };
}

type Shells = Record<"upper" | "lower" | "ring" | "base", Shell>;
const drafts = new Map<string, Shells>();

/** O acabamento pedido. Projeto salvo antes de haver escolha fica com o de sempre. */
const finishOf = (params: Params): Finish => ({
  upper: String(params.skinUpper ?? FINISH.upper),
  lower: String(params.skinLower ?? FINISH.lower),
  seam: String(params.skinSeam ?? FINISH.seam),
  trim: String(params.skinTrim ?? FINISH.trim),
});

function makeShells(cup: Cup, region: Poly[], detail: number, finish: Finish): Shells {
  const body = mugBody(detail, region.length ? padOf(region, cup) : undefined, finish);
  const ends = mugEnds(detail, finish);
  const drop = (by: number) => (x: number, y: number, z: number): Point3 => {
    const [mx, my, mz] = cup.move(x, y, z);
    return [mx, my, mz - by];
  };
  return {
    base: shellOf(ends.base, drop(0)),
    lower: shellOf(body.lower, drop(MUG.baseTop)),
    // Impresso de cabeça para baixo, para os pinos saírem para cima.
    ring: shellOf(ends.ring, (x, y, z) => {
      const [mx, my, mz] = cup.move(x, y, z);
      return [-mx, my, cup.height - mz];
    }),
    // Impressa de cabeça para baixo: o topo é reto e a parede só vai fechando.
    upper: shellOf(body.upper, (x, y, z) => {
      const [mx, my, mz] = cup.move(x, y, z);
      return [-mx, my, cup.bodyTop - mz];
    }),
  };
}

/** A da prévia fica guardada: trocar uma cor não pode refazer 200 mil triângulos. */
function shellsFor(cup: Cup, region: Poly[], finish: Finish): (piece: keyof Shells, fine: boolean) => Shell {
  let exact: Shells | null = null;
  const key = `${cup.key}|${Object.values(finish).join("|")}|${region.map((poly) => poly.outer.map(([x, y]) => `${Math.round(x * 5)},${Math.round(y * 5)}`).join(" ")).join("|")}`;
  return (piece, fine) => {
    if (fine) return (exact ??= makeShells(cup, region, 0.55, finish))[piece];
    let draft = drafts.get(key);
    if (!draft) {
      draft = makeShells(cup, region, 0.8, finish);
      if (drafts.size > 3) drafts.delete(drafts.keys().next().value!);
      drafts.set(key, draft);
    }
    return draft[piece];
  };
}

// ---- Conectores ----

/** Pino que entra na parede: espessura, largura e altura. O furo tem folga em volta e no fundo. */
const PEG = { thick: 1.9, wide: 3.2, tall: 3, gap: 0.14, spare: 0.4 };
/** Ângulos a partir da alça. O último foge da simetria: a peça só entra na posição certa. */
const PEG_TURNS = [45, 135, 225, 300];

/** Os quatro lugares numa das emendas, no raio dado. `mirrored` é a peça impressa de cabeça para baixo. */
const pegs = (radius: number, mirrored: boolean): Poly[] =>
  PEG_TURNS.flatMap((degrees) => {
    const turn = mirrored ? -degrees : degrees;
    const angle = (turn * Math.PI) / 180;
    return transform([rect(-PEG.wide / 2, -PEG.thick / 2, PEG.wide / 2, PEG.thick / 2)], 1, -turn, Math.sin(angle) * radius, Math.cos(angle) * radius);
  });

/** Pinos em pé sobre a face `z`, com a ponta mais fina para achar o furo. */
const pegSlabs = (part: string, places: Poly[], z: number): Slab[] => [
  { part, color: "d", region: places, z0: z - 0.6, z1: z + PEG.tall - 0.6 },
  { part, color: "d", region: offset(places, -0.25), z0: z + PEG.tall - 0.6, z1: z + PEG.tall },
];

/** Os furos, na face que imprime encostada na mesa. */
const pegHoles = (color: SlabColor, places: Poly[]): Slab => ({ part: "Furos dos conectores", color, region: offset(places, PEG.gap), z0: 0, z1: PEG.tall + PEG.spare, hole: true });

/** A caneca lisa, só para a tela, na altura e na profundidade dadas. Mostra como ela fica na caixa. */
export function mugGhost(params: Params, { width, height }: { width: number; height: number }, y: number, z: number): BuiltObject[] {
  const wider = width - 99;
  const cup = cupOf({ ...params, mouth: 85.1 + wider, foot: 78 + wider, depth: 141.6 + height - 152 });
  const shells = shellsFor(cup, [], finishOf(params));
  const piece = (color: SlabColor, key: keyof Shells, place: Partial<BuiltObject>): BuiltObject => ({
    name: "Caneca",
    slabs: [{ part: "Caneca", color, region: [], z0: 0, z1: 1, shell: (fine) => shells(key, fine) }],
    ...place,
  });
  return [
    piece("d", "base", { lay: { y, z } }),
    piece("c", "lower", { lay: { y: y + MUG.baseTop, z } }),
    piece("a", "upper", { lid: { y: y + cup.bodyTop }, shiftZ: z }),
    piece("d", "ring", { lid: { y: y + cup.height }, shiftZ: z }),
  ];
}

// ---- Desenho plano ----

export const shade = (hex: string, factor: number): SlabColor => {
  const value = parseInt(hex.slice(1), 16);
  // Cor quase preta não escurece mais: aí o detalhe aparece clareando.
  const dark = ((value >> 16) & 255) + ((value >> 8) & 255) + (value & 255) < 150;
  const channel = (shift: number) => {
    const from = (value >> shift) & 255;
    return Math.round(dark ? from + (255 - from) * (1 - factor) * 0.6 : from * factor).toString(16).padStart(2, "0");
  };
  return `#${channel(16)}${channel(8)}${channel(0)}`;
};

/** A altura da emenda no `x` da mesa do editor. */
const seamLine = (finish: Finish) => {
  const seam = seamOf(finish.seam);
  return (x: number) => seam(Math.PI - x / WALL);
};

const inks = new Map<string, Poly[]>();
/** O traço de uma textura na frente inteira. Fica guardado: arrastar um texto não pode refazê-lo. */
function inkOf(finish: Finish, piece: "upper" | "lower"): Poly[] {
  const key = `${piece}|${finish[piece]}|${finish.seam}`;
  let ink = inks.get(key);
  if (!ink) {
    const seamAt = seamLine(finish);
    const turn = Math.PI * WALL;
    ink = lighten(
      piece === "upper"
        ? skinInk(finish.upper, [-turn, turn], (x) => seamAt(x) + 2.4, () => 135, [40, 137])
        : skinInk(finish.lower, [-turn, turn], () => 30, (x) => seamAt(x) - 3, [28, 92]),
      0.06,
    );
    if (inks.size > 7) inks.delete(inks.keys().next().value!);
    inks.set(key, ink);
  }
  return ink;
}

/** A parede aberta na mesa, com a textura e as dobras só riscadas. `reach` é o meio da largura. */
function wallArt(params: Params, [from, to]: [number, number], put: (x: number, z: number) => Point): Slab[] {
  const xs = Array.from({ length: 181 }, (_, i) => mix(from, to, i / 180));
  const strip = (low: (x: number) => number, high: (x: number) => number): Poly[] =>
    union([{ outer: [...xs.map((x) => put(x, low(x))), ...[...xs].reverse().map((x) => put(x, high(x)))], holes: [] }]);
  const line = (at: (x: number) => number, width: number) => strokeLines([xs.map((x) => put(x, at(x)))], width);
  const [top, height] = [MUG.bodyTop, MUG.height];
  const finish = finishOf(params);
  const seamAt = seamLine(finish);
  const cloth = finish.lower === "cloth";
  const inside = [rect(from + 1, 0, to - 1, height)];
  const ink = (piece: "upper" | "lower") => mapPoints(intersect(inkOf(finish, piece), inside), ([x, z]) => put(x, z));
  const [fabric, jersey, ends] = [String(params.colorC), String(params.colorA), String(params.colorD)];
  const fold = (t: number) => (x: number) => mix(28, seamAt(x), t + 0.04 * Math.sin(x / 11 + t * 9));
  return [
    { part: "Base", color: "d", region: strip(() => 0, () => MUG.baseTop), z0: 0, z1: 1 },
    { part: "Friso", color: shade(ends, 0.8), region: [...line(() => BAND.low - 0.4, 0.5), ...line(() => BAND.high + 0.4, 0.5)], z0: 1, z1: 1.05 },
    { part: "Tecido", color: "c", region: strip(() => MUG.baseTop, seamAt), z0: 0, z1: 1 },
    { part: "Dobras", color: shade(fabric, 0.8), region: [...line(() => 27.2, 0.6), ...(cloth ? [0.3, 0.55, 0.8].flatMap((t) => line(fold(t), 0.7)) : ink("lower")), ...line((x) => seamAt(x) - 1.6, 0.5)], z0: 1, z1: 1.05 },
    { part: "Corpo", color: "a", region: strip(seamAt, () => top), z0: 0, z1: 1 },
    { part: "Textura", color: shade(jersey, 0.72), region: ink("upper"), z0: 1, z1: 1.05 },
    { part: "Aro", color: "d", region: strip(() => top, () => height), z0: 0, z1: 1 },
    { part: "Friso do aro", color: shade(ends, 0.8), region: [...line(() => top + 2.6, 0.5), ...line(() => height - 2.6, 0.5)], z0: 1, z1: 1.05 },
  ];
}

/** A alça vista de lado, para a miniatura. */
function handleArt(cup: Cup): Slab[] {
  const discs = (test: (z: number) => boolean) => {
    const out: Poly[] = [];
    for (let i = 1; i < HANDLE.length; i++) {
      for (let t = 0; t < 1; t += 0.2) {
        const [y, z, thick] = [0, 1, 2].map((k) => mix(HANDLE[i - 1][k], HANDLE[i][k], t));
        if (!test(z)) continue;
        const [, my, mz] = cup.move(0, y, z);
        out.push(...circle(thick * 1.9, my, mz - HALF));
      }
    }
    return offset(union(out), -0.01);
  };
  return [
    { part: "Alça de baixo", color: "c", region: discs((z) => z < HANDLE_SPLIT), z0: 0, z1: 0.2 },
    { part: "Alça de cima", color: "a", region: discs((z) => z >= HANDLE_SPLIT), z0: 0, z1: 0.3 },
  ];
}

// ---- Cores ----

type Colors = Partial<Record<ColorKey, string>>;
/** O escudo genérico sai das mesmas cores: o corpo e o tecido no campo, a base no aro. */
const palette = (label: string, a: string, c: string, d: string, b: string, e: string, style: CrestStyle): { label: string; colors: Colors; crest: CrestRecipe } => ({
  label,
  colors: { colorA: a, colorC: c, colorD: d, colorB: b, colorE: e },
  crest: { style, rim: d, first: a, second: c },
});
const [BLACK, WHITE] = ["#17171B", "#F6F6F4"];

/** Corpo, tecido, base e aro, desenho, contorno e o desenho do escudo genérico. */
export const TEAMS = [
  palette("Flamengo", "#C8102E", BLACK, BLACK, WHITE, "#C8102E", "rows"),
  palette("Corinthians", WHITE, BLACK, BLACK, WHITE, "#C8102E", "halves"),
  palette("Palmeiras", "#0B6B3A", WHITE, "#0B6B3A", WHITE, "#064A28", "chevron"),
  palette("São Paulo", WHITE, "#D3122A", BLACK, WHITE, "#D3122A", "chevron"),
  palette("Santos", WHITE, BLACK, BLACK, WHITE, "#C9A24A", "columns"),
  palette("Vasco", BLACK, WHITE, BLACK, WHITE, "#C8102E", "sash"),
  palette("Fluminense", "#7A1631", "#0A6B47", "#7A1631", WHITE, "#0A6B47", "columns"),
  palette("Botafogo", BLACK, WHITE, BLACK, WHITE, "#8E9096", "halves"),
  palette("Grêmio", "#1E9BD7", BLACK, BLACK, WHITE, "#1E9BD7", "columns"),
  palette("Internacional", "#D3122A", WHITE, "#D3122A", WHITE, "#8D0A1B", "chevron"),
  palette("Cruzeiro", "#1846A3", WHITE, "#1846A3", WHITE, "#0E2C6B", "sash"),
  palette("Atlético Mineiro", BLACK, WHITE, BLACK, WHITE, "#D9A916", "columns"),
  palette("Bahia", "#1560BD", "#D3122A", "#1560BD", WHITE, "#1560BD", "rows"),
  palette("Vitória", "#D3122A", BLACK, BLACK, WHITE, "#D3122A", "halves"),
  palette("Fortaleza", "#1846A3", "#D3122A", "#1846A3", WHITE, "#1846A3", "rows"),
  palette("Ceará", WHITE, BLACK, BLACK, WHITE, "#5A5C63", "columns"),
  palette("Sport", "#C8102E", BLACK, BLACK, "#F4C20D", "#C8102E", "sash"),
  palette("Athletico-PR", "#C8102E", BLACK, BLACK, "#C8102E", WHITE, "columns"),
  palette("Coritiba", WHITE, "#0B6B3A", "#0B6B3A", WHITE, "#064A28", "rows"),
  palette("Goiás", "#0B7A3E", WHITE, "#0B7A3E", WHITE, "#064A28", "sash"),
  palette("Brasil", "#F9D616", "#0B7A3E", "#1846A3", WHITE, "#0B7A3E", "chevron"),
  palette("Neon", "#2B2B33", "#A6D608", BLACK, "#A6D608", BLACK, "sash"),
  palette("Rosa", "#F4B6C8", "#D94F7E", "#D94F7E", WHITE, "#A92C5A", "chevron"),
  palette("Madeira", "#E8D5B5", "#7A4A2B", "#4B2C19", "#F5E6C8", "#4B2C19", "rows"),
];

// ---- Desenho de partida e arrumações ----

export const ANTON = { name: "Anton", url: "/fonts/personalizados/Anton-Regular.ttf" };
export const LOBSTER = { name: "Lobster", url: "/fonts/personalizados/Lobster-Regular.ttf" };
const PHRASE_Y = (BAND.low + BAND.high) / 2 - HALF;
const DEFAULT_PHRASE = "BEBENDO COM ESTILO";

const isText = (object: DesignObject): object is TextObject => object.kind === "text";
/** O objeto está sobre a base? Vale o centro dele. */
const onBase = (object: DesignObject) => object.y < MUG.baseTop - HALF;

interface Parts {
  name: TextObject | undefined;
  logo: DesignObject | undefined;
  phrase: DesignObject[];
}
function partsOf(design: Design): Parts {
  const wall = design.objects.filter((object) => !onBase(object));
  return { name: wall.find(isText), logo: wall.find((object) => !isText(object)), phrase: design.objects.filter((object) => onBase(object)) };
}

/** Rearruma o que já existe: o nome, o escudo e a frase continuam os mesmos. */
const arrange =
  (place: (parts: { name: TextObject; logo: DesignObject; half: number }) => DesignObject[]) =>
  (design: Design, params: Params): Design => {
    // O alto da parede acompanha a altura do copo; o meio do que sobra, metade disso.
    const half = HALF + (num(params, "depth") - 141.6) / 2;
    const { name, logo, phrase } = partsOf(design);
    const text = name ?? (textAt(LOBSTER, "Nome", 0, 0, 16) as TextObject);
    return { ...design, objects: [...place({ name: { ...text, arc: undefined, rotation: 0 }, logo: { ...(logo ?? iconAt("ball", 0, 0, 50)), rotation: 0 }, half }), ...phrase] };
  };
const letters = (object: TextObject) => object.text;

const CREST: CrestSpot = { xs: [-SIDE, SIDE], y: 101 - HALF, width: 60, height: 56, inside: (object) => !onBase(object) };

/** O desenho no maior tamanho que cabe na área, no lugar pedido. */
const fitLogo = (logo: DesignObject, x: number, y: number, width: number, height: number): DesignObject => {
  const bounds = boundsOf(objectOutline(logo));
  const [w, h] = bounds ? [bounds.maxX - bounds.minX, bounds.maxY - bounds.minY] : [1, 1];
  return { ...logo, id: newId(), x, y, size: Math.round(logo.size * Math.min(width / w, height / h) * 2) / 2 } as DesignObject;
};
const bothSides = (logo: DesignObject, y: number) => [-SIDE, SIDE].map((x) => fitLogo(logo, x, y, CREST.width, CREST.height));

const listed = (table: Record<string, { label: string; relief: (x: number, z: number) => number }>) => Object.entries(table).map(([key, { label, relief }]) => ({ key, label, relief }));
/** Amostra do tecido dobrado: três pregas soltas. Só para o botão. */
const draped = (x: number, z: number) => [66, 74, 81].reduce((sum, at, i) => sum + 1.6 * Math.exp(-(((z - at - 3 * Math.sin(x / 9 + i)) / (z > at + 3 * Math.sin(x / 9 + i) ? 1.4 : 3.2)) ** 2)), 0);

export const mug: StudioModel = {
  label: "Caneca com alça",
  summary: "Caneca que veste um copo de inox: nome, frase, escudo ou foto, nas cores do time.",
  formats: null,
  usesBorder: false,
  elevation: 0.2,
  azimuth: 0.8,
  canvas: 256,
  maxNames: 4,
  crest: CREST,
  presets: { size: 84, keep: (object) => onBase(object) },
  defaults: {
    mouth: 85.1,
    foot: 78,
    depth: 141.6,
    direct: false,
    plate: 1.2,
    edge: 1.8,
    repeat: 2,
    phraseHeight: 1,
    stars: true,
    team: TEAMS[0].label,
    skinUpper: FINISH.upper,
    skinLower: FINISH.lower,
    skinSeam: FINISH.seam,
    skinTrim: FINISH.trim,
    ...TEAMS[0].colors,
  } as Params,
  groups: [
    {
      label: "Cores",
      open: true,
      fields: [
        { kind: "palettes", key: "team", label: "Time ou tema", hint: "Troca as cores e o escudo.", options: TEAMS },
        { kind: "color", key: "colorA", label: "Corpo de cima", hint: "A parede de cima e o alto da alça." },
        { kind: "color", key: "colorC", label: "Parte de baixo", hint: "O tecido ou a textura de baixo e o resto da alça." },
        { kind: "color", key: "colorD", label: "Base e aro", hint: "As duas pontas da caneca." },
        { kind: "color", key: "colorB", label: "Letras e desenho", hint: "O nome, a frase da base e o escudo sem cor própria." },
        { kind: "color", key: "colorE", label: "Contorno dos apliques", hint: "A chapinha que aparece em volta do escudo e do nome." },
      ],
    },
    {
      label: "Textura da caneca",
      open: true,
      fields: [
        { kind: "skin", key: "skinUpper", label: "Corpo de cima", hint: "Onde vai o escudo ou o nome, a parede fica lisa.", on: "colorA", scale: 4, options: listed(SKINS) },
        { kind: "skin", key: "skinLower", label: "Parte de baixo", on: "colorC", scale: 4, options: [{ key: "cloth", label: "Tecido dobrado", relief: draped }, ...listed(SKINS)] },
        { kind: "seam", key: "skinSeam", label: "Encontro das duas partes" },
        { kind: "skin", key: "skinTrim", label: "Aro e barra", on: "colorD", scale: 6, options: listed(TRIMS) },
      ],
    },
    {
      label: "Escudo e nome",
      open: true,
      fields: [
        field("edge", "Contorno", [0, 5, 0.2], "Quanto a chapinha passa do desenho. Com 0, letras soltas viram apliques soltos."),
        { kind: "toggle", key: "direct", label: "Relevo direto no corpo", hint: "Sem colar nada, mas a impressora troca de cor em quase toda camada. Desligado, os apliques saem deitados, à parte." },
        field("plate", "Espessura do aplique", [1, 2.4, 0.2], "Fino curva mais fácil na parede.", { when: (params) => !on(params, "direct") }),
      ],
    },
    {
      label: "Frase da base",
      fields: [
        field("repeat", "Vezes que a frase aparece", [1, 6, 1], "Dividida por igual na volta.", { unit: "" }),
        { kind: "toggle", key: "stars", label: "Estrela entre as frases" },
        field("phraseHeight", "Altura do relevo", [0.6, 1.6, 0.2]),
      ],
    },
    {
      label: "Copo de inox",
      fields: [
        field("mouth", "Vão na boca", [70, 100, 0.1], "Meça o copo por fora, logo abaixo da borda, e some 0,5 mm."),
        field("foot", "Vão no fundo", [60, 95, 0.1], "Diâmetro por fora no pé do copo, mais 0,5 mm."),
        field("depth", "Altura do vão", [110, 165, 0.1], "Do pé até onde o aro deve ficar."),
      ],
    },
  ],
  // Antes o escudo ficava na frente e se repetia, menor, dos lados. Projeto salvo assim passa para os dois lados.
  upgrade: (design, params) => {
    if (!("sides" in params)) return { design, params };
    const { sides: _sides, sideSize: _sideSize, ...rest } = params;
    const { name, logo, phrase } = partsOf(design);
    if (!logo || !name) return { design, params: rest as Params };
    const others = design.objects.filter((object) => object !== logo && !phrase.includes(object));
    return { design: { ...design, objects: [...others, ...bothSides({ ...logo, rotation: 0 }, HALF + (num(params, "depth") - 141.6) / 2 + 25 - HALF), ...phrase] }, params: rest as Params };
  },
  defaultDesign: (_font, text) => ({
    format: { kind: "square", size: 150 },
    objects: [
      textAt(LOBSTER, text, 0, 45 - HALF, fitText(text, 74, 17)),
      ...crestObjects(teamCrest(TEAMS[0].label, TEAMS[0].crest), CREST),
      textAt(ANTON, DEFAULT_PHRASE, 0, PHRASE_Y, 8.6),
    ],
    border: { enabled: false, width: 1.6 },
  }),
  layouts: [
    {
      label: "Escudo dos dois lados",
      apply: arrange(({ name, logo, half }) => [{ ...name, x: 0, y: 45 - HALF, size: fitText(letters(name), 74, 17) }, ...bothSides(logo, half + 25 - HALF)]),
    },
    {
      label: "Escudo na frente",
      apply: arrange(({ name, logo, half }) => [
        { ...name, x: 0, y: 45 - HALF, size: fitText(letters(name), 74, 17) },
        fitLogo(logo, 0, half + 25 - HALF, CREST.width, CREST.height),
      ]),
    },
    {
      label: "Na frente e nos lados",
      apply: arrange(({ name, logo, half }) => [
        { ...name, x: 0, y: 45 - HALF, size: fitText(letters(name), 74, 17) },
        fitLogo(logo, 0, half + 25 - HALF, CREST.width, CREST.height),
        ...[-SIDE, SIDE].map((x) => fitLogo(logo, x, half + 25 - HALF, 30, 40)),
      ]),
    },
    {
      label: "Nome em cima",
      apply: arrange(({ name, logo, half }) => [
        { ...name, x: 0, y: half + 44 - HALF, size: fitText(letters(name), 74, 15) },
        { ...logo, x: 0, y: half - 1 - HALF, size: 54 },
      ]),
    },
    {
      label: "Nome e número",
      apply: arrange(({ name, half }) => [
        { ...name, fontUrl: ANTON.url, fontName: ANTON.name, x: 0, y: half + 46 - HALF, size: fitText(letters(name), 74, 11) },
        textAt(ANTON, "10", 0, half + 5 - HALF, 48),
      ]),
    },
    {
      label: "Só o escudo, grande",
      apply: arrange(({ logo, half }) => [{ ...logo, x: 0, y: half + 12 - HALF, size: 72 }]),
    },
    {
      label: "Só o nome, grande",
      apply: arrange(({ name, half }) => [{ ...name, x: 0, y: half + 14 - HALF, size: fitText(letters(name), 100, 34) }]),
    },
  ],
  printNotes: [
    "O copo de inox entra por dentro e é nele que vai a bebida: o plástico não serve para contato com ela.",
    "Corpo de cima impresso de cabeça para baixo, corpo de baixo em pé. Os dois já vão com suporte em árvore ligado, por causa da alça.",
    "Encaixe o corpo de cima no de baixo, com o pino da alça no furo, e cole. A base e o aro têm quatro pinos cada, que entram nos furos do corpo. Um dos pinos é fora do esquadro: gire até os quatro entrarem. Ponha o copo antes de fechar.",
    "Os encaixes ainda não foram testados impressos. Comece pelo corpo de baixo e confira o copo nele.",
    "PLA amolece perto dos 60 °C: nada de máquina de lavar. PETG aguenta mais.",
    "No editor a frente aparece aberta e em tamanho real. O que fica sobre a faixa de baixo vira a frase da base.",
  ],
  build(design, params) {
    const cup = cupOf(params);
    const half = HALF;
    const finish = finishOf(params);
    const seamAt = seamLine(finish);
    const [low, high] = [WALL_LOW, WALL_HIGH].map((z) => cup.move(0, 0, z)[2] - half);
    const wall = [rect(-REACH, low, REACH, high)];
    const warnings: string[] = [];
    const part = (test: (object: DesignObject) => boolean): Design => ({ ...design, objects: design.objects.filter(test) });

    // A frase, que dá a volta na base.
    const phraseDesign = part((object) => onBase(object));
    const bandRadius = BAND.radius + cup.grow(0);
    const around = 2 * Math.PI * bandRadius;
    const band = [rect(-around / 2 + 2, BAND.low + 0.2 - half, around / 2 - 2, BAND.high - 0.2 - half)];
    const allPhrase = designRegion(phraseDesign);
    const phrase = intersect(allPhrase, band);
    if (area(subtract(allPhrase, phrase)) > 0.5) warnings.push("A frase passa da faixa da base e foi cortada. Diminua a letra no editor.");
    const phraseBounds = boundsOf(phrase);
    const width = phraseBounds ? phraseBounds.maxX - phraseBounds.minX : 0;
    const wanted = Math.round(num(params, "repeat"));
    const repeat = Math.max(1, Math.min(wanted, Math.floor(around / (width + 4))));
    if (phrase.length && repeat < wanted) warnings.push(`A frase só cabe ${plural(repeat, "vez", "vezes")} na volta da base.`);
    const step = around / repeat;
    const starSize = 7.5;
    const star = on(params, "stars") && phraseBounds && step - width > starSize + 5 ? transform(shape("star"), starSize, 0, 0, 9.45 - half) : [];
    const height = num(params, "phraseHeight");
    const middleX = phraseBounds ? (phraseBounds.minX + phraseBounds.maxX) / 2 : 0;
    const phraseSlabs: Slab[] = Array.from({ length: repeat }, (_, i) => i).flatMap((i) =>
      clean([
        ...paint("Frase", phrase, -0.3, height, phraseDesign),
        { part: "Frase", color: "b", region: transform(star, 1, 0, middleX + step / 2, 0), z0: -0.3, z1: height },
      ]).map((slab): Slab => ({ ...slab, region: transform(slab.region, 1, 0, i * step, half), wrap: { radius: bandRadius } })),
    );
    if (phrase.length && String(params.colorB).toUpperCase() === String(params.colorD).toUpperCase()) warnings.push("A frase está da cor da base e quase não aparece.");

    // O que vai na parede: um aplique por grupo de objetos que se encostam.
    const wallDesign = part((object) => !onBase(object));
    const edge = num(params, "edge");
    const allWall = designRegion(wallDesign);
    const drawn = intersect(allWall, wall);
    if (area(subtract(allWall, drawn)) > 0.5) warnings.push("Parte do desenho passa da área livre da parede e foi cortada.");
    const direct = on(params, "direct");
    const plate = direct ? PRINT * 2 : num(params, "plate");
    const groups: { objects: DesignObject[]; back: Poly[]; name: string }[] = [];
    for (const object of wallDesign.objects) {
      const own = intersect(objectOutline(object), wall);
      if (!own.length) continue;
      const mine = { objects: [object], back: fillHoles(isText(object) || edge === 0 ? offset(own, Math.max(edge, 0.01)) : offset(offset(own, edge + BRIDGE), -BRIDGE)), name: isText(object) ? "nome" : "escudo" };
      const touching = groups.filter((other) => intersect(other.back, mine.back).length > 0);
      for (const other of touching) groups.splice(groups.indexOf(other), 1);
      groups.push({
        objects: [...touching.flatMap((other) => other.objects), object],
        back: union([...touching.flatMap((other) => other.back), ...mine.back]),
        name: touching.some((other) => other.name === "escudo") ? "escudo" : mine.name,
      });
    }
    interface Applique {
      name: string;
      back: Poly[];
      top: Slab[];
    }
    const appliques: Applique[] = groups.map((group) => {
      const own: Design = { ...design, objects: wallDesign.objects.filter((object) => group.objects.includes(object)) };
      const box = boundsOf(group.back)!;
      const middle = (box.minX + box.maxX) / 2;
      const side = middle < -30 ? " da esquerda" : middle > 30 ? " da direita" : "";
      return { name: `Aplique do ${group.name}${side}`, back: group.back, top: paint("Desenho", intersect(designRegion(own), wall), plate - PRINT, plate, own) };
    });
    const pieces: Applique[] = appliques.map((item) => ({ ...item, top: clean(item.top) }));
    const backs = union(pieces.flatMap((item) => item.back));

    const shells = shellsFor(cup, lighten(backs, 0.1), finish);
    const mesh = (partName: string, color: SlabColor, piece: keyof Shells): Slab => ({ part: partName, color, region: [], z0: 0, z1: 1, shell: (fine) => shells(piece, fine) });
    /** O raio da parede sob o aplique, na altura da mesa do editor mais `lift`. */
    const profile = (lift: number) => (y: number) => {
      const z = cup.back(y + lift);
      return padRadius(z) + cup.grow(z);
    };
    const curved = (item: Applique, sink: number): Slab[] => [
      { part: "Contorno", color: "e", region: item.back, z0: sink, z1: plate - PRINT },
      ...item.top,
    ];

    // Meio da parede em cada emenda.
    const [foot, mouth] = [43.1 + cup.grow(MUG.baseTop), 44.7 + cup.grow(MUG.bodyTop)];
    const objects: BuiltObject[] = [
      { name: "Corpo de cima", slabs: [mesh("Corpo de cima", "a", "upper"), pegHoles("a", pegs(mouth, true))], support: true, print: { core: "light" }, lid: { y: cup.bodyTop } },
      { name: "Corpo de baixo", slabs: [mesh("Corpo de baixo", "c", "lower"), pegHoles("c", pegs(foot, false))], support: true, print: { core: "light" }, lay: { y: MUG.baseTop, z: 0 } },
      { name: "Base", slabs: [mesh("Base", "d", "base"), ...pegSlabs("Base", pegs(foot, false), MUG.baseTop), ...phraseSlabs], print: { core: "light" }, lay: { y: 0, z: 0 } },
      { name: "Aro", slabs: [mesh("Aro", "d", "ring"), ...pegSlabs("Aro", pegs(mouth, true), cup.height - cup.bodyTop)], print: { core: "light" }, lid: { y: cup.height } },
    ];
    const ghosts: BuiltObject[] = [];
    if (direct && pieces.length) {
      // A divisa entre as duas metades corta o relevo: cada uma leva a sua parte.
      const xs = Array.from({ length: 361 }, (_, i) => mix(-REACH - 5, REACH + 5, i / 360));
      const border = xs.map((x): Point => [x, cup.move(0, 0, seamAt(x))[2] - half]);
      const above: Poly[] = [{ outer: [...border.map(([x, y]): Point => [x, y + 0.15]), [REACH + 5, cup.height], [-REACH - 5, cup.height]], holes: [] }];
      const slabs = pieces.flatMap((item) => curved(item, -0.5));
      objects[0].slabs.push(
        ...clean(slabs.map((slab) => ({ ...slab, region: intersect(slab.region, above) }))).map(
          (slab): Slab => ({ ...slab, region: transform(slab.region, 1, 0, 0, half), wrap: { radius: WALL, profile: profile(0) }, flip: cup.bodyTop }),
        ),
      );
      objects[1].slabs.push(
        ...clean(slabs.map((slab) => ({ ...slab, region: subtract(slab.region, offset(above, 0.15)) }))).map(
          (slab): Slab => ({ ...slab, region: transform(slab.region, 1, 0, 0, half - MUG.baseTop), wrap: { radius: WALL, profile: profile(MUG.baseTop) } }),
        ),
      );
    } else {
      for (const item of pieces) {
        objects.push({ name: item.name, slabs: clean(curved(item, 0)), hidden: true });
        ghosts.push({
          name: item.name,
          slabs: clean(curved(item, -0.2)).map((slab): Slab => ({ ...slab, region: transform(slab.region, 1, 0, 0, half), wrap: { radius: WALL, profile: profile(0) } })),
          lay: { y: 0, z: 0 },
        });
      }
    }

    // ---- Tela ----
    const put = (x: number, z: number): Point => [x, cup.move(0, 0, z)[2] - half];
    const drawing: Slab[] = [
      ...pieces.map((item): Slab => ({ part: "Contorno", color: "e", region: item.back, z0: 1, z1: 1.5 })),
      ...pieces.flatMap((item) => item.top.map((slab) => ({ ...slab, z0: 1.5, z1: 2 }))),
      ...paint("Frase", phrase, 1.5, 2, phraseDesign),
    ];
    const window = [rect(-SHOWN, -half, SHOWN, cup.height)];
    // Na miniatura a caneca aparece redonda, como quem olha de frente, com a alça de lado.
    const front = 46;
    // Um pouco virada, para mostrar o nome e um dos lados.
    const turned = SIDE * 0.55;
    const bend = ([x, y]: Point): Point => [Math.sin((x - turned) / WALL) * (47 + cup.grow(cup.back(y + half))), y];
    const face = [rect(turned - front * 1.5, -half, turned + front * 1.5, cup.height)];
    const deviation = Math.max(cup.grow(0), cup.grow(MUG.height));
    return {
      objects,
      ghosts,
      warnings,
      ground: 0,
      size: { width: 2 * (Math.max(MUG.baseRadius, BAND.radius + height) + deviation), height: cup.height, depth: 133.4 + cup.grow(0) + deviation },
      flat: [...wallArt(params, [-SHOWN, SHOWN], put), ...drawing.map((slab) => ({ ...slab, region: intersect(slab.region, window) }))],
      thumb: [
        ...handleArt(cup),
        ...wallArt(params, [turned - front * 1.5, turned + front * 1.5], (x, z) => bend(put(x, z))),
        ...drawing.map((slab) => ({ ...slab, region: mapPoints(intersect(slab.region, face), bend) })),
      ],
      notes: direct ? undefined : pieces.length ? [`Os ${pieces.length} apliques saem deitados. Aqueça com secador, curve na parede da caneca e cole: o lugar de cada um já vem liso.`] : undefined,
    };
  },
};
