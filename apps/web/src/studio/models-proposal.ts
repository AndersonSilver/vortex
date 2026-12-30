/** Caixa de aliança: a pergunta aparece quando a tampa abre. A dobradiça usa um pedaço de filamento como pino. */
import { fitted, hinge, HINGE, moved, ringOf, rr } from "./bits";
import { designRegion, type Design, type DesignObject, type DesignPreset } from "./design";
import { area, boundsOf, intersect, mapPoints, normalize, offset, rect, shape, subtract, transform, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, field, fitText, iconAt, INLAY, moods, num, on, paint, patternGroup, patternRegion, PATTERN_DEFAULTS, textAt, type Built, type BuiltObject, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { ANTON, LOBSTER } from "./models-mug";

const CUT = "Parte do desenho passa da peça e foi cortada. Diminua ou mude de lugar no editor.";
/** No editor, a tampa por fora fica à esquerda e por dentro, à direita. */
const LEFT = -44;
const RIGHT = 44;
const inside = (object: DesignObject) => object.x > 0;
const FLOOR = 1.6;
const WALL = 2.4;
const TOP = 2.6;
const SHAPES = { round: "Redonda", heart: "Coração", square: "Quadrada", hexagon: "Sextavada" } as const;
const SIDES = { smooth: "Lisa", flutes: "Canelada", facets: "Facetada", band: "Com faixa" } as const;

/** O contorno, com um trecho reto atrás para a dobradiça, e a largura dela. */
function boxOutline(kind: string, width: number): { outline: Poly[]; back: number; span: number } {
  const base =
    kind === "heart" ? offset(offset(fitted(shape("heart"), width * 1.06, width), -2.5), 2.5) : kind === "square" ? rr(width * 0.94, width * 0.94, width * 0.16) : kind === "hexagon" ? offset(offset(fitted(shape("hexagon"), width * 1.08, width), -2), 2) : circle(width);
  const back = boundsOf(base)!.maxY;
  const span = kind === "square" ? width * 0.6 : kind === "heart" ? width * 0.62 : width * 0.44;
  // A emenda do trecho reto com a curva fica macia.
  return { outline: intersect(offset(offset(unite(base, [rect(-span / 2 - 1.5, 0, span / 2 + 1.5, back)]), 6), -6), [rect(-200, -200, 200, back)]), back, span };
}
const upsideDown = (polys: Poly[]) => mapPoints(polys, ([x, y]): Point => [x, -y]).map((poly) => normalize(poly.outer, poly.holes));

/** O anel de mostra: aro de ouro com a pedra em cima. Só na tela. */
function sampleRing(x: number, across: number, gem: number, low: number, solo: boolean): BuiltObject[] {
  const r = across / 2;
  const cy = low + r;
  const band = subtract(circle(across, x, cy), circle(across - 3, x, cy));
  const w = gem * 1.25;
  const top = cy + r - 0.6;
  const cut: Poly = normalize([[x - w * 0.34, top + gem], [x + w * 0.34, top + gem], [x + w * 0.5, top + gem * 0.7], [x, top], [x - w * 0.5, top + gem * 0.7]]);
  const table: Poly = normalize([[x - w * 0.5, top + gem * 0.7], [x + w * 0.5, top + gem * 0.7], [x + w * 0.42, top + gem * 0.6], [x - w * 0.42, top + gem * 0.6]]);
  const slab = (part: string, color: SlabColor, region: Poly[], deep: number): Slab => ({ part, color, region, z0: -deep / 2, z1: deep / 2, upright: { distance: 0, turn: 0 } });
  return [{ name: "Aliança", lay: { y: 0, z: 0 }, slabs: [slab("Aro", solo ? "#E3B84F" : "#E9C871", band, solo ? 2 : 3.4), ...(solo && gem > 0 ? [slab("Pedra", "#D9F3FF", [cut], w * 0.8), slab("Mesa da pedra", "#A9DDF5", [table], w * 0.84)] : [])] }];
}

const ask = (label: string, big: string, small: string): DesignPreset => ({ key: label, label, objects: ({ text }) => proposal(text, big, small) });
const proposal = (text: string, big: string, small: string): DesignObject[] => [
  textAt(LOBSTER, text, LEFT, -3, fitText(text, 50, 15)),
  iconAt("heart", LEFT, 14, 9),
  textAt(LOBSTER, big, RIGHT, small ? 3 : 0, fitText(big, 48, 17)),
  ...(small ? [textAt(ANTON, small, RIGHT, -11, fitText(small, 40, 6))] : []),
];

export const proposalBox: StudioModel = {
  label: "Caixa de aliança",
  summary: "Abre e a pergunta aparece dentro da tampa. Almofada para anel ou par de alianças, com nomes por fora.",
  formats: null,
  usesBorder: false,
  styled: false,
  elevation: 0.42,
  azimuth: -0.42,
  canvas: 180,
  presets: {
    size: 60,
    keep: () => false,
    own: [
      ask("Aceita?", "Aceita?", "CASAR COMIGO"),
      ask("Casa comigo?", "Casa comigo?", ""),
      ask("Quer namorar comigo?", "Quer namorar", "COMIGO?"),
      ask("Para sempre", "Para sempre", "EU E VOCÊ"),
      ask("As alianças", "O nosso sim", "PARA A VIDA TODA"),
      ask("Quer ser madrinha?", "Aceita ser", "MINHA MADRINHA?"),
      ask("Quer ser padrinho?", "Aceita ser", "MEU PADRINHO?"),
    ],
  },
  defaults: {
    shape: "round", sides: "flutes", rings: "one", size: 66, ring: 21, gem: 6, trim: true, tufts: true, show: "open", ...PATTERN_DEFAULTS,
    colorA: "#5B1F33", colorB: "#F6E7D8", colorC: "#F6EDE4", colorD: "#D9A441", colorE: "#5B1F33",
  },
  groups: [
    {
      label: "Caixa",
      open: true,
      fields: [
        choice("show", "Ver a caixa", { open: "Aberta", closed: "Fechada" }, { hint: "Só muda a tela." }),
        choice("shape", "Formato", Object.fromEntries(Object.entries(SHAPES).map(([kind, name]) => [kind, [name, () => boxOutline(kind, 60).outline]])) as Record<string, [string, () => Poly[]]>),
        choice("sides", "Lateral", SIDES),
        choice("rings", "O que guarda", { one: "Um anel", two: "Par de alianças" }),
        { kind: "toggle", key: "trim", label: "Fio na emenda", hint: "Um aro de outra cor na boca e na tampa." },
        { kind: "toggle", key: "tufts", label: "Almofada com capitonê", hint: "Os losangos costurados em volta do rasgo." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE"], {
          Vinho: ["#5B1F33", "#F6E7D8", "#F6EDE4", "#D9A441", "#5B1F33"],
          Noite: ["#1E2440", "#F4EAD2", "#E9E4F2", "#D4AF37", "#1E2440"],
          Rosa: ["#E9A5B5", "#FFFFFF", "#FFF6F2", "#C8607D", "#C8607D"],
          Branca: ["#FAF7F2", "#B98A34", "#FFFFFF", "#D4AF37", "#FAF7F2"],
          Esmeralda: ["#124B3C", "#F5EBD3", "#F5EBD3", "#D4AF37", "#124B3C"],
          Preta: ["#1A1A1F", "#E8C766", "#2A2A31", "#D4AF37", "#1A1A1F"],
        }),
        { kind: "color", key: "colorA", label: "Caixa", hint: "Por fora." },
        { kind: "color", key: "colorB", label: "Letras", hint: "Nomes e pergunta." },
        { kind: "color", key: "colorC", label: "Almofada", hint: "Fosca imita veludo." },
        { kind: "color", key: "colorD", label: "Fio e corações", hint: "Dourado fica bonito." },
        { kind: "color", key: "colorE", label: "Dentro da tampa", hint: "O fundo da pergunta." },
      ],
    },
    {
      label: "Medidas",
      open: true,
      fields: [
        field("size", "Largura", [56, 100, 1]),
        field("ring", "Diâmetro do anel por fora", [16, 27, 0.5], "Meça de borda a borda. A tampa cresce sozinha para o anel caber."),
        field("gem", "Altura da pedra", [0, 14, 0.5], "0 para aliança lisa.", { when: (params) => params.rings === "one" }),
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 60 }, objects: proposal(text, "Aceita?", "CASAR COMIGO"), border: { enabled: false, width: 1.6 } }),
  printNotes: [
    "Caixa, tampa e almofada saem separadas e imprimem sem suporte. A tampa sai virada, com os nomes na mesa: placa lisa deixa o acabamento melhor.",
    "O pino da dobradiça é um pedaço de filamento de 1,75 mm: passe pelos gomos e derreta as pontas.",
    "A almofada entra solta. Em TPU ou com filamento fosco fica mais parecida com tecido.",
  ],
  build(design, params): Built {
    const width = num(params, "size");
    const { outline, back, span } = boxOutline(String(params.shape), width);
    const two = params.rings === "two";
    const across = num(params, "ring");
    const gem = two ? 0 : num(params, "gem");
    // O anel entra até o meio na almofada; a tampa tem a altura do que sobra.
    const sunk = across * 0.52;
    const shoulder = Math.ceil(FLOOR + sunk + 5.5);
    const pillow = shoulder - 1.2;
    const inner = Math.max(pillow + across - sunk + gem + 1.6 - shoulder, 9);
    const total = Math.ceil((shoulder + inner + TOP) * 5) / 5;
    const room = offset(outline, -WALL);

    // ---- Lateral ----
    const sides = String(params.sides);
    const box = boundsOf(outline)!;
    const hingeZone = [rect(-span / 2 - 3, back - 6, span / 2 + 3, back + 9)];
    const carve = (() => {
      if (sides !== "flutes" && sides !== "facets") return [];
      const ring = outline[0].outer;
      const edges = ring.map(([x, y], i) => Math.hypot(ring[(i + 1) % ring.length][0] - x, ring[(i + 1) % ring.length][1] - y));
      const length = edges.reduce((sum, value) => sum + value, 0);
      const count = Math.round(length / (sides === "flutes" ? 5 : 9));
      const cuts: Poly[] = [];
      let [i, run] = [0, 0];
      for (let k = 0; k < count; k++) {
        const want = (length * k) / count;
        while (run + edges[i] < want) run += edges[i++];
        const [[ax, ay], [bx, by]] = [ring[i], ring[(i + 1) % ring.length]];
        const t = (want - run) / (edges[i] || 1);
        const [x, y] = [ax + (bx - ax) * t, ay + (by - ay) * t];
        const [nx, ny] = [(by - ay) / (edges[i] || 1), -(bx - ax) / (edges[i] || 1)];
        cuts.push(...(sides === "flutes" ? circle(4.4, x + nx * 1.3, y + ny * 1.3) : transform([rect(-1.15, -1.15, 1.15, 1.15)], 1, 45 + (Math.atan2(ny, nx) * 180) / Math.PI, x + nx * 0.7, y + ny * 0.7)));
      }
      return subtract(cuts, hingeZone);
    })();
    const shell = subtract(outline, carve);
    const trim = on(params, "trim");
    const around = unite(offset(outline, 0.7), []);
    const rim = subtract(around, [rect(-span / 2 - 1.5, back + 0.001, span / 2 + 1.5, back + 9)]);
    const line = trim ? 1.8 : 0;
    const sash = sides === "band";

    // ---- Caixa ----
    const wall = (region: Poly[]) => subtract(region, room);
    const middle = (shoulder - line) / 2;
    const hinges = hinge(span, back, shoulder, total, { body: ["Caixa", "a"], lid: ["Tampa", "a"] });
    const body: Slab[] = clean([
      { part: "Caixa", color: "a", region: offset(shell, -0.8), z0: 0, z1: 0.4 },
      { part: "Caixa", color: "a", region: offset(shell, -0.35), z0: 0.4, z1: 0.8 },
      { part: "Caixa", color: "a", region: shell, z0: 0.8, z1: FLOOR },
      { part: "Caixa", color: "a", region: wall(shell), z0: FLOOR, z1: shoulder - line },
      ...(sash ? [{ part: "Faixa", color: "d" as SlabColor, region: subtract(rim, outline), z0: middle - 3, z1: middle + 3 }] : []),
      ...(trim ? [{ part: "Fio", color: "d" as SlabColor, region: wall(rim), z0: shoulder - line, z1: shoulder }] : []),
      ...hinges.body.map((slab) => ({ ...slab, color: "a" as SlabColor })),
    ]);

    // ---- Almofada ----
    const seat = offset(room, -0.3);
    const slots = two ? [-1, 1].map((side) => side * (width * 0.2)) : [0];
    const slotWide = Math.min(across + 3, two ? width * 0.34 : width * 0.6);
    const slot = slots.flatMap((x) => rr(two ? Math.min(across + 2, width * 0.37) : slotWide, 3, 1.4, x, 0));
    const middleRing = two ? slots : [0];
    const roll = (depth: number, r: number) => r - Math.sqrt(Math.max(0, r * r - (r - depth) ** 2));
    const seams = on(params, "tufts")
      ? intersect(
          Array.from({ length: 15 }, (_, i) => (i - 7) * 9).flatMap((at) => [45, -45].map((turn) => transform([rect(-90, at - 0.45, 90, at + 0.45)], 1, turn, 0, 0)[0])),
          subtract(offset(seat, -3), offset(slot, 3.2)),
        )
      : [];
    const steps = 14;
    const R = 4.2;
    const cushion: Slab[] = clean([
      { part: "Almofada", color: "c", region: offset(seat, -0.3), z0: FLOOR + 0.1, z1: FLOOR + 1.6 },
      { part: "Almofada", color: "c", region: subtract(seat, slot), z0: FLOOR + 1.6, z1: pillow - R },
      ...Array.from({ length: steps }, (_, i): Slab => {
        // Degraus finos no topo, onde a curva deita.
        const at = (k: number) => R * Math.sin((k / steps) * (Math.PI / 2));
        const [low, high] = [at(i), at(i + 1)];
        const pull = roll(R - low, R);
        const deep = R - high < 1.1;
        return { part: "Almofada", color: "c", region: subtract(subtract(offset(seat, -pull), offset(slot, pull * 0.8)), deep ? offset(seams, R - high < 0.5 ? 0.5 : 0) : []), z0: pillow - R + low, z1: pillow - R + high };
      }),
    ]);

    // ---- Tampa ----
    const side = (test: (object: DesignObject) => boolean, x: number): Design => ({ ...design, objects: design.objects.filter(test).map((object) => ({ ...object, x: object.x - x })) });
    const [names, question] = [side((object) => !inside(object), LEFT), side(inside, RIGHT)];
    const face = offset(outline, -0.8);
    const frame = subtract(offset(outline, -2.2), offset(outline, -3));
    const allNames = designRegion(names);
    const drawnNames = intersect(allNames, offset(outline, -3.6));
    const allQuestion = designRegion(question);
    // Aberta, a tampa mostra o avesso de ponta-cabeça: o que está escrito ali já entra virado.
    const board = offset(room, -1);
    const drawnQuestion = intersect(allQuestion, upsideDown(board));
    const print = patternRegion(offset(outline, -3.6), params, drawnNames);
    const inlaid = unite(unite(drawnNames, frame), print);
    const ceiling = total - TOP;
    // Uma língua na frente entra na caixa e segura a tampa fechada.
    const front = boundsOf(room)!.minY;
    const arc = [rect(-width, front - 1, width, front + width * 0.22)];
    const tongue = intersect(subtract(offset(room, -0.18), offset(room, -1.7)), arc);
    const lid: Slab[] = clean([
      { part: "Tampa", color: "a", region: subtract(offset(face, 0), inlaid), z0: total - INLAY, z1: total },
      { part: "Moldura", color: "d", region: frame, z0: total - INLAY, z1: total },
      { part: "Estampa", color: "p", region: print, z0: total - INLAY, z1: total },
      ...paint("Nomes", drawnNames, total - INLAY, total, names),
      { part: "Tampa", color: "a", region: outline, z0: total - TOP + 0.6, z1: total - INLAY },
      { part: "Tampa", color: "a", region: subtract(outline, room), z0: ceiling, z1: ceiling + 0.6 },
      { part: "Fundo da tampa", color: "e", region: room, z0: ceiling, z1: ceiling + 0.6 },
      { part: "Tampa", color: "a", region: wall(shell), z0: shoulder + line, z1: ceiling },
      ...(trim ? [{ part: "Fio", color: "d" as SlabColor, region: wall(rim), z0: shoulder + 0.1, z1: shoulder + line }] : []),
      { part: trim ? "Fio" : "Tampa", color: trim ? "d" : "a", region: tongue, z0: shoulder - 2.2, z1: shoulder + 0.4 },
      // Ela nasce da parede em 45 graus: a tampa imprime virada.
      ...Array.from({ length: 6 }, (_, i): Slab => ({ part: trim ? "Fio" : "Tampa", color: trim ? "d" : "a", region: intersect(subtract(offset(room, 0.3), offset(room, -1.7 * (1 - i / 6))), arc), z0: shoulder + 0.4 + i * 0.4, z1: shoulder + 0.8 + i * 0.4 })),
      ...paint("Pergunta", upsideDown(drawnQuestion), ceiling - 0.8, ceiling, { ...question, objects: [] }),
      ...hinges.lid,
    ]);
    const open = params.show === "open";
    const swing = hinges.swing(108);
    const rings = open ? middleRing.flatMap((x) => sampleRing(x, across, gem, pillow - sunk, !two)) : [];
    const warnings = [
      ...(area(allNames) - area(drawnNames) > 1 || area(allQuestion) - area(drawnQuestion) > 1 ? [CUT] : []),
      ...(two && across > width * 0.37 - 1 ? [`As duas alianças ficam apertadas. Aumente a largura para ${Math.ceil((across + 2) / 0.37)} mm.`] : []),
    ];
    const show = (part: string, color: SlabColor, region: Poly[], x: number, z: number): Slab => ({ part, color, region: moved(region, x, 0), z0: z, z1: z + 0.6 });
    return {
      objects: [
        { name: "Caixa", slabs: body, lay: { y: 0, z: 0 }, print: { thinWalls: true } },
        { name: "Tampa", slabs: lid.map((slab) => ({ ...slab, flip: total })), lid: { y: total }, print: { thinWalls: true }, ...(open ? { swing } : {}) },
        { name: "Almofada", slabs: cushion.map((slab) => ({ ...slab, z0: slab.z0 - FLOOR - 0.1, z1: slab.z1 - FLOOR - 0.1 })), lay: { y: FLOOR + 0.1, z: 0 } },
      ],
      ghosts: rings,
      warnings,
      ground: 0,
      size: { width: box.maxX - box.minX, height: total, depth: box.maxY - box.minY + HINGE.out + HINGE.barrel },
      view: { key: open ? "open" : "closed", elevation: open ? 0.42 : 0.62, azimuth: open ? -0.34 : -0.5 },
      notes: [`Fechada, a caixa tem ${total.toLocaleString("pt-BR")} mm de altura.`],
      flat: [
        show("Tampa", "a", outline, LEFT, 0),
        show("Moldura", "d", frame, LEFT, 0.4),
        show("Estampa", "p", print, LEFT, 0.4),
        ...paint("Nomes", moved(drawnNames, LEFT, 0), 0.6, 1.4, design),
        show("Tampa", "a", upsideDown(outline), RIGHT, 0),
        show("Fundo da tampa", "e", upsideDown(room), RIGHT, 0.2),
        show("Fio", "d", upsideDown(ringOf(room, 0.8, 0)), RIGHT, 0.4),
        ...paint("Pergunta", moved(drawnQuestion, RIGHT, 0), 0.8, 1.4, design),
      ],
    };
  },
};
