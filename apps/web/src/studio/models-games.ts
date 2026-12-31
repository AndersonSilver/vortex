/**
 * Jogos com o nome de quem ganha: dominó, jogo da velha e dama. Os três guardam as peças numa caixa de
 * tampa deslizante; na velha e na dama, a própria tampa é o tabuleiro.
 *
 * Na mesa do editor, a faixa do nome fica em cima e, no dominó, o verso das peças embaixo.
 */
import { type CrestSpot } from "./crests";
import { designRegion, objectOutline, type Design, type DesignObject, type DesignPreset } from "./design";
import { area, boundsOf, intersect, offset, rect, shape, strokeLines, subtract, transform, union, unite, type Poly, type ShapeKind } from "./geometry";
import { choice, circle, clean, field, fitText, iconAt, INLAY, mirror, num, on, paint, patternGroup, patternRegion, PATTERN_DEFAULTS, textAt, type BuiltObject, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { ANTON, LOBSTER } from "./models-mug";
import { teamField } from "./models-teams";

const GAMES = { domino: "Dominó", tictactoe: "Jogo da velha", checkers: "Dama" } as const;
/** Faixa do nome no desenho, e o lugar do verso do dominó. */
const STRIP = { width: 150, height: 40 };
const TILE_Y = -58;
const onTile = (object: { y: number }) => object.y < -32;

const TOKENS = {
  x: "Xis", o: "Bola vazada", heart: "Coração", star: "Estrela", ball: "Bola", moon: "Lua", burst: "Sol", paw: "Patinha", bone: "Osso", flower: "Flor", butterfly: "Borboleta", crown: "Coroa", bolt: "Raio", cat: "Gato", bunny: "Coelho", bear: "Urso", rocket: "Foguete", planet: "Planeta",
} as const;
const SHAPED = new Set(["cat", "bunny", "bear", "bone"]);

const marks = new Map<string, Poly[]>();
/** A figura da peça, com o lado maior medindo 1 e centrada. */
function token(kind: string): Poly[] {
  const kept = marks.get(kind);
  if (kept) return kept;
  const raw: Poly[] =
    kind === "x" ? strokeLines([[[-0.33, -0.33], [0.33, 0.33]], [[-0.33, 0.33], [0.33, -0.33]]].map((line) => line.map(([x, y]) => [x * 100, y * 100] as [number, number])), 30)
    : kind === "o" ? subtract(circle(100), circle(44))
    : SHAPED.has(kind) ? shape(kind as ShapeKind)
    : objectOutline(iconAt(kind, 0, 0, 100));
  const box = boundsOf(raw);
  if (!box) return circle(1);
  const scale = 1 / Math.max(box.maxX - box.minX, box.maxY - box.minY);
  const made = transform(raw, scale, 0, (-scale * (box.minX + box.maxX)) / 2, (-scale * (box.minY + box.maxY)) / 2);
  marks.set(kind, made);
  return made;
}
const tokenField = (key: string, label: string, when: (params: Params) => boolean) =>
  choice(key, label, Object.fromEntries(Object.entries(TOKENS).map(([kind, name]) => [kind, [name, () => token(kind)]])) as Record<string, [string, () => Poly[]]>, { when });

// ---- Caixa de tampa deslizante ----

const WALL = 3.4;
const FLOOR = 1.6;
const LID = 3;
/** Quanto a tampa entra em cada lado e quanto ela estreita até em cima. */
const BITE = 1.9;
const LEAN = 1.6;

/** Caixa para um vão de `w` × `d` × `h`. A tampa corre para a direita e abre desse lado. */
function slideBox(w: number, d: number, h: number, loose: number) {
  const outer = offset([rect(-w / 2 - WALL + 3, -d / 2 - WALL + 3, w / 2 + WALL - 3, d / 2 + WALL - 3)], 3);
  const inner = offset([rect(-w / 2 + 1.5, -d / 2 + 1.5, w / 2 - 1.5, d / 2 - 1.5)], 1.5);
  /** A tampa numa altura dela, de 0 a 1. `extra` é a folga. */
  const lidAt = (t: number, extra = 0): Poly => {
    const side = BITE - LEAN * t + extra;
    return rect(-w / 2 - side, -d / 2 - side, w / 2 + WALL + (extra ? 5 : 0), d / 2 + side);
  };
  const shoulder = FLOOR + h;
  const steps = 8;
  const levels = Array.from({ length: steps }, (_, i) => ({ t: (i + 0.5) / steps, z0: (LID * i) / steps, z1: (LID * (i + 1)) / steps }));
  const box: Slab[] = [
    { part: "Caixa", color: "d", region: offset(outer, -0.3), z0: 0, z1: 0.4 },
    { part: "Caixa", color: "d", region: outer, z0: 0.4, z1: FLOOR },
    { part: "Caixa", color: "d", region: subtract(outer, inner), z0: FLOOR, z1: shoulder },
    ...levels.map(({ t, z0, z1 }): Slab => ({ part: "Caixa", color: "d", region: subtract(outer, [lidAt(t, loose)]), z0: shoulder + z0, z1: shoulder + z1 })),
  ];
  // A ponta que aparece acompanha o canto arredondado da caixa.
  const trimmed = (region: Poly[]) => intersect(region, unite(outer, [rect(-w, -d / 2 + 3, w / 2, d / 2 - 3)]));
  const lid = (color: SlabColor, notch: Poly[]): Slab[] =>
    levels.flatMap(({ t, z0, z1 }) => {
      const region = trimmed([lidAt(t)]);
      const cuts = [z0, ...[LID - INLAY, LID - 1.4].filter((z) => z > z0 + 0.01 && z < z1 - 0.01), z1].sort((a, b) => a - b);
      return cuts.slice(1).map((top, i): Slab => ({ part: "Tampa", color, region: (cuts[i] + top) / 2 > LID - 1.4 ? subtract(region, notch) : region, z0: cuts[i], z1: top }));
    });
  /** O que se vê da tampa por cima, onde vai o desenho. */
  const face = trimmed([rect(-w / 2 - BITE + LEAN + 0.4, -d / 2 - BITE + LEAN + 0.4, w / 2 + WALL - 0.4, d / 2 + BITE - LEAN - 0.4)]);
  return { box, lid, face, shoulder, size: { width: w + WALL * 2, depth: d + WALL * 2, height: shoulder + LID } };
}

/** Fatias da tampa com a arte embutida na última camada de `INLAY`. */
const inlaid = (lid: Slab[], art: Slab[]): Slab[] => {
  const covered = art.flatMap((slab) => slab.region);
  return [...lid.map((slab) => (slab.z0 >= LID - INLAY - 0.01 ? { ...slab, region: subtract(slab.region, covered) } : slab)), ...art.map((slab) => ({ ...slab, z0: LID - INLAY, z1: LID }))];
};

/** Lugar das bolinhas do dominó numa metade, em partes do lado dela. */
const PIPS: [number, number][][] = [
  [],
  [[0, 0]],
  [[-1, 1], [1, -1]],
  [[-1, 1], [0, 0], [1, -1]],
  [[-1, 1], [1, 1], [-1, -1], [1, -1]],
  [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]],
  [[-1, 1], [-1, 0], [-1, -1], [1, 1], [1, 0], [1, -1]],
];
const PICTURES = ["", "heart", "star", "flower", "ball", "paw", "moon"];

const CREST: CrestSpot = { xs: [-58], y: 0, width: 28, height: 30, inside: (object) => object.kind !== "text" && !onTile(object) && object.x < -36 };
const strip = (icon: string, label: string): DesignPreset => ({ key: icon, label, objects: ({ font, text }) => [iconAt(icon, -57, 0, 24), textAt(font, text, 15, 0, fitText(text, 116, 29)), iconAt(icon, 0, TILE_Y, 13)] });
const titled = (line: string): DesignPreset => ({ key: line, label: line.charAt(0) + line.slice(1).toLowerCase(), objects: ({ font, text }) => [textAt(ANTON, line, 0, 12, fitText(line, 120, 7.5)), textAt(font, text, 0, -5, fitText(text, 138, 24)), iconAt("star", 0, TILE_Y, 13)] });

const domino = (params: Params) => params.game === "domino";
const board = (params: Params) => params.game !== "domino";

export const boardGame: StudioModel = {
  label: "Jogo com nome",
  summary: "Dominó, jogo da velha ou dama com caixa de tampa deslizante, o nome na tampa e peças com a figura que quiser.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.62,
  azimuth: -0.42,
  canvas: 220,
  maxNames: 3,
  crest: CREST,
  presets: {
    size: 150,
    keep: () => false,
    own: [strip("star", "Estrela e nome"), strip("heart", "Coração e nome"), strip("crown", "Coroa e nome"), strip("ball", "Bola e nome"), strip("rocket", "Foguete e nome"), titled("O JOGO DO"), titled("O JOGO DA"), titled("FAMÍLIA"), { key: "alone", label: "Só o nome", objects: ({ font, text }) => [textAt(font, text, 0, 0, fitText(text, 142, 31)), iconAt("star", 0, TILE_Y, 13)] }],
  },
  defaults: {
    game: "domino", tile: 42, thick: 6, pips: "dots", rounded: 3, cell: 34, square: 18, first: "heart", second: "star", crown: true, raise: 0.8, loose: 0.3, open: true,
    ...PATTERN_DEFAULTS,
    team: "",
    colorA: "#FBF6EA", colorB: "#FFD166", colorC: "#8E6BE0", colorD: "#4B2E9E", colorE: "#EF6F8E",
  } as Params,
  groups: [
    {
      label: "Jogo",
      open: true,
      fields: [
        choice("game", "Qual jogo", GAMES),
        choice("pips", "Números das peças", { dots: "Bolinhas", pictures: "Figuras" }, { hint: "Figuras servem a quem ainda não sabe contar: cada número vira um desenho.", when: domino }),
        field("tile", "Comprimento da peça", [34, 50, 1], "Peça grande é melhor para mão pequena.", { when: domino }),
        field("thick", "Espessura da peça", [4, 9, 0.5]),
        field("cell", "Lado da casa", [26, 44, 1], undefined, { when: (params) => params.game === "tictactoe" }),
        field("square", "Lado da casa", [15, 26, 0.5], "18 mm cabe na mesa de 180 mm.", { when: (params) => params.game === "checkers" }),
        tokenField("first", "Figura do primeiro jogador", board),
        tokenField("second", "Figura do segundo jogador", board),
        { kind: "toggle", key: "crown", label: "Coroa embaixo da peça", hint: "Vire a peça quando ela virar dama.", when: (params) => params.game === "checkers" },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        teamField,
        { kind: "color", key: "colorD", label: "Caixa", hint: "A caixa, o fundo do nome e, no dominó, as bolinhas." },
        { kind: "color", key: "colorB", label: "Nome e figuras", hint: "As letras da tampa." },
        { kind: "color", key: "colorA", label: "Peças do dominó ou casas claras", hint: "A cor clara do jogo." },
        { kind: "color", key: "colorC", label: "Peças do primeiro ou detalhe", hint: "No dominó, a linha do meio e a moldura do nome." },
        { kind: "color", key: "colorE", label: "Peças do segundo ou verso", hint: "No dominó, a figura do verso." },
      ],
    },
    {
      label: "Caixa",
      open: true,
      fields: [
        field("raise", "Altura do nome", [0, 1.6, 0.2], "0 deixa liso, embutido na tampa."),
        field("loose", "Folga da tampa", [0.15, 0.6, 0.05], "Tampa que emperra pede mais."),
        { kind: "toggle", key: "open", label: "Ver o jogo montado", hint: "Só na tela: caixa entreaberta e peças na mesa." },
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "square", size: 150 }, objects: [iconAt("star", -57, 0, 24), textAt(LOBSTER, text, 15, 0, fitText(text, 116, 29)), iconAt("star", 0, TILE_Y, 13)], border: { enabled: false, width: 1.6 } }),
  printNotes: [
    "A tampa corre para o lado do canto aberto. Se emperrar, passe vela nas bordas ou aumente a folga.",
    "Imprima todas as peças da mesma cor juntas: a troca de filamento acontece só nas últimas camadas.",
    "Peça pequena: não é para criança de menos de 3 anos.",
    "Não precisa de suporte.",
  ],
  build(design, params) {
    const game = String(params.game) as keyof typeof GAMES;
    const thick = num(params, "thick");
    const top: Design = { ...design, objects: design.objects.filter((object) => !onTile(object)) };
    const under: Design = { ...design, objects: design.objects.filter(onTile) };
    const raise = num(params, "raise");
    const open = on(params, "open");
    const warnings: string[] = [];

    // ---- Medidas de cada jogo ----
    const long = num(params, "tile");
    const short = long / 2;
    const cell = num(params, game === "checkers" ? "square" : "cell");
    const cells = game === "checkers" ? 8 : 3;
    const side = cell * cells + (game === "checkers" ? 3 : 5);
    const named = game === "checkers" ? 14 : 24;
    const [w, d, h] =
      game === "domino" ? [short * 7 + 3.5, long + 1, thick * 4 + 1]
      : [side, side + named, thick + 0.6];
    const { box, lid, face, shoulder, size } = slideBox(w, d, h, num(params, "loose"));

    // ---- Nome ----
    const zone = game === "domino" ? { x: -4, y: 0, w: w - 14, h: d - 5 } : { x: 0, y: d / 2 - named / 2 - 0.4, w: w - 14, h: named - 3 };
    const grow = Math.min(zone.w / STRIP.width, zone.h / (STRIP.height - 6));
    const placed: Design = { ...top, objects: top.objects.map((object): DesignObject => ({ ...object, x: object.x * grow + zone.x, y: object.y * grow + zone.y, size: object.size * grow, ...("arc" in object && object.arc ? { arc: object.arc * grow } : {}) })) };
    const plate = game === "domino" ? face : intersect(face, [rect(-300, d / 2 - named + 0.6, 300, 300)]);
    const drawn = transform(designRegion(top), grow, 0, zone.x, zone.y);
    // Meia-lua para o dedo empurrar.
    const notch = intersect(subtract(circle(15, w / 2 - 5, zone.y), [rect(w / 2 - 5, -300, 300, 300)]), face);
    const free = subtract(offset(plate, -0.8), offset(notch, 1));
    const kept = intersect(drawn, free);
    if (area(drawn) - area(kept) > 1.5) warnings.push("Parte do desenho passa da faixa do nome e foi cortada. Diminua ou mude de lugar no editor.");
    const outline = game === "domino" ? subtract(subtract(offset(plate, -1.6), offset(plate, -2.7)), offset(unite(kept, notch), 1)) : [];
    const print = patternRegion(subtract(offset(plate, game === "domino" ? -3.6 : -1.4), offset(notch, 1.4)), { ...params, patternScale: num(params, "patternScale") * 0.8 }, kept);
    const flush = (part: string, color: SlabColor, region: Poly[]): Slab => ({ part, color, region: subtract(region, notch), z0: LID - INLAY, z1: LID });
    const nameSlabs = paint("Nome", kept, LID - INLAY, LID, placed);

    // ---- Tabuleiro ----
    const art: Slab[] = [flush("Moldura", "c", outline), flush("Estampa", "p", print), ...nameSlabs];
    const centers: [number, number][] = [];
    if (board(params)) {
      const foot = -d / 2 + (side - cell * cells) / 2;
      for (let row = 0; row < cells; row++) for (let column = 0; column < cells; column++) centers.push([(column - (cells - 1) / 2) * cell, foot + (row + 0.5) * cell]);
      const field = rect((-cell * cells) / 2, foot, (cell * cells) / 2, foot + cell * cells);
      if (game === "checkers") {
        // As casas escuras não se tocam pela ponta: dois centésimos a menos em cada uma.
        const dark = centers.filter((_, i) => (Math.floor(i / 8) + (i % 8)) % 2 === 0).map(([x, y]) => rect(x - cell / 2 + 0.02, y - cell / 2 + 0.02, x + cell / 2 - 0.02, y + cell / 2 - 0.02));
        art.push(flush("Casas claras", "a", subtract([field], dark)), flush("Casas escuras", "d", dark));
      } else {
        const lines = [-0.5, 0.5].flatMap((at) => [
          ...offset([rect(at * cell - 0.6, foot + 3, at * cell + 0.6, foot + cell * 3 - 3)], 0.8),
          ...offset([rect(-cell * 1.5 + 3, foot + (at + 1.5) * cell - 0.6, cell * 1.5 - 3, foot + (at + 1.5) * cell + 0.6)], 0.8),
        ]);
        art.push(flush("Casas", "a", subtract(offset([field], 0.8), union(lines))), flush("Linhas", "d", union(lines)));
      }
    }
    const lidSlabs = clean([...inlaid(lid("d", notch), clean(art)), ...(raise > 0 ? nameSlabs.map((slab) => ({ ...slab, region: offset(slab.region, -0.02), z0: LID, z1: LID + raise })) : [])]);
    const slide = open && game === "domino" ? w * 0.42 : 0;
    const back = 0;
    const objects: BuiltObject[] = [
      { name: "Caixa", lay: { y: 0, z: 0 }, shiftZ: back, slabs: clean(box) },
      { name: game === "domino" ? "Tampa" : "Tampa tabuleiro", lay: { y: shoulder, z: 0 }, shiftX: slide, shiftZ: back, slabs: lidSlabs },
    ];

    // ---- Peças ----
    const flat: Slab[] = [];
    const place = (slabs: Slab[], x: number, y: number, turn = 0) => slabs.map((slab) => ({ ...slab, region: transform(transform(slab.region, 1, turn, 0, 0), 1, 0, x, y) }));
    const front = -d / 2 - WALL;
    if (game === "domino") {
      const tile = offset([rect(-long / 2 + 3, -short / 2 + 3, long / 2 - 3, short / 2 - 3)], 3);
      const turned = transform(designRegion(under), 1, 0, 0, -TILE_Y);
      const verso = mirror(intersect(transform(turned, long / 50, 0, 0, 0), offset(tile, -1.4)));
      const rim = subtract(offset(tile, -1.1), offset(tile, -1.8));
      const step = short * 0.27;
      const half = (value: number, x: number): Poly[] =>
        params.pips === "pictures" ? (value ? transform(token(PICTURES[value]), short * 0.58, 0, x, 0) : []) : PIPS[value].flatMap(([a, b]) => circle(short * 0.185, x + a * step, b * step));
      const body = (region: Poly[], z0: number, z1: number, part = "Peça", color: SlabColor = "a"): Slab => ({ part, color, region, z0, z1 });
      const pieces = Array.from({ length: 7 }, (_, a) => Array.from({ length: a + 1 }, (_, b): [number, number] => [a, b])).flat();
      const made = pieces.map(([a, b]) => {
        const dots = unite(half(a, -long / 4), half(b, long / 4));
        const bar = offset([rect(-0.35, -short / 2 + 3.4, 0.35, short / 2 - 3.4)], 0.3);
        return clean([
          body(subtract(offset(tile, -0.3), [...verso, ...rim]), 0, 0.4),
          body(subtract(tile, [...verso, ...rim]), 0.4, INLAY),
          body(verso, 0, INLAY, "Figura do verso", "e"),
          body(rim, 0, INLAY, "Moldura do verso", "c"),
          body(tile, INLAY, thick - INLAY),
          body(subtract(tile, [...dots, ...bar]), thick - INLAY, thick - 0.4),
          body(subtract(offset(tile, -0.4), [...dots, ...bar]), thick - 0.4, thick),
          body(dots, thick - INLAY, thick, "Números", "d"),
          body(bar, thick - INLAY, thick, "Linha do meio", "c"),
        ]);
      });
      // Na tela, algumas peças em jogo na frente da caixa e o resto guardado.
      const line = front - short * 1.1;
      const played: [number, number, number, number][] = open
        ? [[27, 0, 0, 90], [25, 1, 0, 0], [18, 2, 0, 0], [13, 3, 0, 0]].map(([index, at, , turn]) => [index, -w / 2 + short / 2 + (at ? short / 2 + long / 2 + (at - 1) * long + at * 0.8 : 0), line, turn])
        : [];
      if (open) played.push([4, w * 0.12, line - long * 0.78, 14], [8, w * 0.36, line - long * 0.62, -24]);
      const table = new Map(played.map(([index, x, y, turn]) => [index, { x, y, turn }]));
      let stored = 0;
      made.forEach((slabs, index) => {
        const name = `Peça ${pieces[index].join("-")}`;
        const spot = table.get(index);
        if (spot) {
          objects.push({ name, lay: { y: 0, z: 0 }, slabs: place(slabs, spot.x, spot.y, spot.turn) });
          return;
        }
        // De cima para baixo, para as que aparecem serem as primeiras.
        const [layer, column] = [Math.floor(stored / 7), stored % 7];
        stored++;
        objects.push({ name, lay: { y: FLOOR + (3 - layer) * thick + 0.1, z: 0 }, slabs: place(slabs, (column - 3) * (short + 0.5), 0, 90) });
      });
      flat.push(...place(made[27].filter((slab) => slab.z0 < 0.01), 0, 0).map((slab) => ({ ...slab, region: transform(mirror(slab.region), 50 / long, 0, 0, TILE_Y), z0: 0, z1: 1 + (slab.part === "Peça" ? 0 : 0.3) })));
    } else {
      const players = [
        { icon: String(params.first), color: "c" as SlabColor, name: "Peça do primeiro" },
        { icon: String(params.second), color: "e" as SlabColor, name: "Peça do segundo" },
      ];
      const wide = game === "checkers" ? cell * 0.82 : cell * 0.78;
      const make = ({ icon, color }: (typeof players)[number]): Slab[] => {
        const own = (icon === "x" || icon === "o") && game === "tictactoe";
        const base = own ? transform(token(icon), wide, 0, 0, 0) : circle(wide);
        const figure = own ? subtract(offset(base, -1.5), offset(base, -2.6)) : intersect(transform(token(icon), wide * (game === "checkers" ? 0.56 : 0.62), 0, 0, 0), offset(base, -1.6));
        const ring = own ? [] : subtract(base, offset(base, -Math.min(1.6, wide * 0.07)));
        const king = game === "checkers" && on(params, "crown") ? mirror(transform(token("crown"), wide * 0.6, 0, 0, 0)) : [];
        const crest = own ? 0 : 0.8;
        return clean([
          { part: "Peça", color, region: subtract(offset(base, -0.3), king), z0: 0, z1: 0.4 },
          { part: "Peça", color, region: subtract(base, king), z0: 0.4, z1: INLAY },
          { part: "Coroa", color: "b", region: king, z0: 0, z1: INLAY },
          { part: "Peça", color, region: base, z0: INLAY, z1: thick - crest - INLAY },
          { part: "Peça", color, region: subtract(own ? offset(base, -0.3) : base, figure), z0: thick - crest - INLAY, z1: thick - crest },
          { part: "Peça", color, region: ring, z0: thick - crest, z1: thick },
          { part: "Figura", color: "b", region: figure, z0: thick - crest - INLAY, z1: thick - crest + (own ? 0 : 0.4) },
        ]);
      };
      const made = players.map(make);
      const each = game === "checkers" ? 12 : 5;
      const taken = game === "checkers" ? centers.map((_, i) => i).filter((i) => (Math.floor(i / 8) + (i % 8)) % 2 === 0) : [];
      // Velha no meio de uma partida; dama na arrumação inicial.
      const spots = game === "checkers" ? [taken.slice(0, 12), taken.slice(-12)] : [[4, 0, 8], [2, 6]];
      const pitch = wide + 1.2;
      const columns = Math.floor((w + 1) / pitch);
      players.forEach(({ name }, player) => {
        for (let i = 0; i < each; i++) {
          const at = open ? spots[player][i] : undefined;
          const loose = player * 2 + (i - spots[player].length);
          const box = player * each + i;
          const [x, y] = at !== undefined ? centers[at] : open ? [w / 2 + WALL + wide * 0.75 + (loose % 2) * wide * 0.3, -d / 2 + wide * 0.6 + loose * (wide + 3)] : [((box % columns) - (columns - 1) / 2) * pitch, -d / 2 + pitch * (Math.floor(box / columns) + 0.5)];
          objects.push({ name: `${name} ${i + 1}`, lay: { y: at !== undefined ? shoulder + LID : open ? 0 : FLOOR, z: 0 }, slabs: place(made[player], x, y) });
        }
      });
      if (game === "tictactoe") {
        const rows = Math.ceil(10 / columns);
        if (rows * pitch > d) warnings.push("As dez peças não cabem deitadas na caixa. Diminua a figura ou aumente a casa.");
      }
    }

    const undo = (region: Poly[]) => transform(region, 1 / grow, 0, -zone.x / grow, -zone.y / grow);
    const strips = lidSlabs.filter((slab) => slab.z1 > LID - 0.01);
    const seen = game === "domino" ? strips : strips.map((slab) => ({ ...slab, region: intersect(slab.region, plate) })).filter((slab) => slab.region.length);
    return {
      objects,
      warnings,
      ground: 0,
      size: { width: size.width, height: size.height, depth: size.depth },
      flat: [...flat, ...seen.map((slab) => ({ ...slab, region: undo(slab.region) }))],
      thumb: lidSlabs,
    };
  },
};
