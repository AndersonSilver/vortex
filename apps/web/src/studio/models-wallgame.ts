/** Suporte de parede para controle: painel com o nome do jogador e dois apoios que entram por trás. */
import { rr, soft } from "./bits";
import { designRegion, type Design, type DesignObject, type DesignPreset } from "./design";
import { area, boundsOf, intersect, normalize, offset, rect, shape, strokeLines, subtract, transform, union, type Point, type Poly } from "./geometry";
import { choice, circle, clean, field, fitText, iconAt, INLAY, moods, num, on, paint, patternGroup, patternRegion, PATTERN_DEFAULTS, plural, textAt, type Built, type BuiltObject, type Slab, type StudioModel } from "./model-kit";
import { ARM, FORK, forkSide, gamepad, TANG } from "./models-gamer";
import { ANTON } from "./models-mug";
import { hangCuts, hangField } from "./plates";

/** O meio do painel na mesa do editor é (0, 0); os apoios saem abaixo dele. */
const FORK_Y = -34;
const FLOOR = FORK_Y - ARM;
const PANELS = { shield: "Escudo", hexagon: "Hexágono", arrow: "Angular", rounded: "Retangular", circle: "Redondo" } as const;
const DECOR = { rays: "Raios", chevron: "Setas", grid: "Grade", none: "Nenhum" } as const;

function panel(kind: string): Poly[] {
  if (kind === "hexagon") return soft([normalize([[-46, 74], [46, 74], [80, 8], [46, -62], [-46, -62], [-80, 8]])], 5);
  if (kind === "arrow") return soft([normalize([[-76, 56], [-58, 74], [58, 74], [76, 56], [76, 8], [66, -4], [66, -40], [44, -62], [-44, -62], [-66, -40], [-66, -4], [-76, 8]])], 2.4);
  if (kind === "rounded") return rr(150, 136, 14, 0, 6);
  if (kind === "circle") return circle(152, 0, 6);
  return soft([normalize([[0, 78], [30, 70], [70, 74], [76, 30], [70, -8], [50, -42], [0, -72], [-50, -42], [-70, -8], [-76, 30], [-70, 74], [-30, 70]])], 5);
}
function decor(kind: string): Poly[] {
  if (kind === "rays") return Array.from({ length: 18 }, (_, i) => i * 20).flatMap((a) => { const at = (r: number, d: number): Point => [Math.cos(((a + d) * Math.PI) / 180) * r, 12 + Math.sin(((a + d) * Math.PI) / 180) * r]; return [normalize([at(22, -3), at(140, -4.4), at(140, 4.4), at(22, 3)])]; });
  if (kind === "chevron") return Array.from({ length: 9 }, (_, i) => -70 + i * 18).flatMap((y) => strokeLines([[[-100, y - 40], [0, y + 6], [100, y - 40]]], 5));
  if (kind === "grid") return Array.from({ length: 15 }, (_, i) => -84 + i * 12).flatMap((v) => [rect(-100, v - 0.6, 100, v + 0.6), rect(v - 0.6, -100, v + 0.6, 100)]);
  return [];
}
const inTag = (object: DesignObject) => object.y > 34;
const tag = (text: string, icon: string, line: string): DesignObject[] => [
  textAt(ANTON, text.toUpperCase(), 0, 56, fitText(text, 96, 19)),
  iconAt(icon, 0, 10, 38),
  ...(line ? [textAt(ANTON, line, 0, -52, fitText(line, 60, 7))] : []),
];
const player = (label: string, icon: string, line: string): DesignPreset => ({ key: label, label, objects: ({ text }) => tag(text, icon, line) });

export const controllerWall: StudioModel = {
  label: "Suporte de parede para controles",
  summary: "Painel com o nome do jogador e apoio para o controle. De um a quatro no mesmo arquivo, para a coleção inteira.",
  formats: null,
  usesBorder: false,
  styled: true,
  patternOn: "a",
  elevation: 0.12,
  azimuth: -0.5,
  canvas: 200,
  maxNames: 4,
  presets: { size: 130, keep: () => false, own: [player("Controle", "gamepad", "PLAYER 1"), player("Caveira", "skull", "GAME OVER"), player("Coroa", "crown", "NÚMERO 1"), player("Raio", "bolt", "LEVEL UP"), player("Mira", "target", "PRO PLAYER"), player("Fantasminha", "ghost", "PLAYER 2"), player("Foguete", "rocket", "GO GO GO"), player("Diamante", "gem", "RANK S")] },
  defaults: {
    panel: "shield", decor: "rays", count: 1, thick: 7, deep: 42, apart: 64, clearance: 0.15, hang: "front", trim: true, ghost: true, ...PATTERN_DEFAULTS,
    colorA: "#6D35D9", colorB: "#F4F2FA", colorC: "#4B2A94", colorD: "#17131F", colorP: "#8257E0",
  },
  groups: [
    {
      label: "Painel",
      open: true,
      fields: [
        choice("panel", "Formato", Object.fromEntries(Object.entries(PANELS).map(([kind, name]) => [kind, [name, () => panel(kind)]])) as Record<string, [string, () => Poly[]]>),
        choice("decor", "Fundo", Object.fromEntries(Object.entries(DECOR).map(([kind, name]) => [kind, [name, () => (kind === "none" ? shape("circle") : intersect(decor(kind), circle(120, 0, 10)))]])) as Record<string, [string, () => Poly[]]>),
        field("count", "Quantos suportes", [1, 4, 1], "Iguais. Para nomes diferentes, use “Vários nomes de uma vez”.", { unit: "" }),
        { kind: "toggle", key: "trim", label: "Filete em volta" },
        { kind: "toggle", key: "ghost", label: "Mostrar o controle", hint: "Só na tela." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD"], { Roxo: ["#6D35D9", "#F4F2FA", "#4B2A94", "#17131F"], Vermelho: ["#D7263D", "#FFFFFF", "#8E1427", "#17131F"], Verde: ["#1FA35B", "#F2FFF6", "#0E6B39", "#101513"], Azul: ["#1F6FEB", "#FFFFFF", "#134A9E", "#0F1626"], Branco: ["#F2F2F0", "#1B1C22", "#D5D5D2", "#1B1C22"] }),
        { kind: "color", key: "colorA", label: "Painel", hint: "A frente." },
        { kind: "color", key: "colorC", label: "Desenho do fundo", hint: "Os raios, as setas ou a grade." },
        { kind: "color", key: "colorB", label: "Letras e filete", hint: "O nome e o emblema." },
        { kind: "color", key: "colorD", label: "Corpo", hint: "As costas e os apoios." },
      ],
    },
    {
      label: "Medidas e encaixe",
      open: true,
      fields: [
        hangField("Na frente, o parafuso fica atrás do controle. Escondido usa dois parafusos de cabeça até 8,5 mm."),
        field("deep", "Fundo do apoio", [30, 56, 1], "Controle de PS5 e de Xbox pedem uns 42."),
        field("apart", "Distância entre os apoios", [44, 84, 1]),
        field("thick", "Espessura do painel", [6, 10, 0.5]),
        field("clearance", "Folga do encaixe", [0.05, 0.4, 0.05], "Peça que não entra pede mais; solta demais, menos."),
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "square", size: 130 }, objects: tag(text, "gamepad", "PLAYER 1"), border: { enabled: false, width: 1.6 } }),
  printNotes: [
    "Os apoios imprimem deitados: não mude a posição, é ela que dá a força.",
    "Ponha os apoios por trás do painel antes de parafusar na parede. É a parede que os trava.",
    "Quatro paredes. Bucha e parafuso conforme a sua parede.",
    "Não precisa de suporte.",
  ],
  build(design, params): Built {
    const [T, loose, apart] = [num(params, "thick"), num(params, "clearance"), num(params, "apart") / 2];
    const body = panel(String(params.panel));
    const xs = [-apart, apart];
    const slot = xs.map((x) => rect(x - FORK / 2 - loose, FORK_Y - TANG.half - loose, x + FORK / 2 + loose, FORK_Y + TANG.half + loose));
    const pocket = xs.map((x) => rect(x - FORK / 2 - loose, FORK_Y - TANG.flange - 0.3, x + FORK / 2 + loose, FORK_Y + TANG.flange + 0.3));
    const spots: Point[] = params.hang === "front" ? [[-46, 26], [46, 26]] : [[-44, 40], [44, 40]];
    const cuts = hangCuts(params, spots, T);
    const screws = params.hang === "front" ? spots.flatMap((spot) => circle(11, ...spot)) : [];
    const drawn = designRegion(design);
    const inside = offset(body, on(params, "trim") ? -5 : -2);
    const blocked = [...offset(slot, 1.2), ...screws];
    const kept = subtract(intersect(drawn, inside), blocked);
    const names: Design = { ...design, objects: design.objects.filter(inTag) };
    const strip = designRegion(names);
    const halo = offset(kept, 1.8);
    const trim = on(params, "trim") ? subtract(offset(body, -1.6), offset(body, -3.4)) : [];
    // Faixa lisa atrás do nome, para ele não brigar com os raios.
    const box = boundsOf(strip);
    const plate = box ? intersect(rr(box.maxX - box.minX + 16, box.maxY - box.minY + 9, 3, (box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2), inside) : [];
    const back = subtract(intersect(decor(String(params.decor)), inside), union([...plate, ...halo, ...blocked]));
    const print = patternRegion(subtract(inside, union([...plate, ...halo, ...blocked, ...offset(back, 0.6)])), params, kept);
    const gone = (z: number, region: Poly[]) => subtract(region, [...slot, ...(z < TANG.thick ? pocket : []), ...cuts.filter((cut) => z > cut.from && z < cut.to).flatMap((cut) => cut.region)]);
    const levels = [...new Set([0, 0.4, TANG.thick + 0.1, T - INLAY, ...cuts.flatMap(({ from, to }) => [from, to])])].filter((z) => z <= T - INLAY).sort((a, b) => a - b);
    const inks = [...kept, ...trim, ...back];
    const top = (z0: number, z1: number, inset: number): Slab[] => {
      const middle = (z0 + z1) / 2;
      return [
        { part: "Painel", color: "a", region: gone(middle, subtract(offset(body, -inset), inks)), z0, z1 },
        { part: "Fundo", color: "c", region: gone(middle, back), z0, z1 },
        { part: "Filete", color: "b", region: gone(middle, subtract(trim, kept)), z0, z1 },
      ];
    };
    const highs = [...new Set([T - INLAY, T - INLAY / 2, T, ...cuts.flatMap(({ from, to }) => [from, to])])].filter((z) => z >= T - INLAY && z <= T).sort((a, b) => a - b);
    const slabs = clean([
      ...levels.slice(1).map((z1, i): Slab => ({ part: "Costas", color: "d", region: gone((levels[i] + z1) / 2, offset(body, i ? 0 : -0.3)), z0: levels[i], z1 })),
      ...highs.slice(1).flatMap((z1, i) => top(highs[i], z1, highs[i] >= T - INLAY / 2 - 0.01 ? 0.4 : 0)),
      ...paint("Letras", kept, T - INLAY, T + 0.8, design),
      { part: "Estampa", color: "p", region: gone(T, print), z0: T, z1: T + num(params, "patternHeight") },
    ] as Slab[]);
    const fork = forkSide(T, num(params, "deep"));
    const side = transform(fork.region, 1, 0, 0, FLOOR);
    const arms = xs.map((x): BuiltObject => ({
      name: x < 0 ? "Apoio esquerdo" : "Apoio direito",
      turn: -90,
      shiftX: x + FORK / 2,
      slabs: clean([
        { part: "Apoio", color: "d", region: offset(side, -0.4), z0: 0, z1: 0.4 },
        { part: "Apoio", color: "d", region: side, z0: 0.4, z1: FORK - 0.4 },
        { part: "Apoio", color: "d", region: offset(side, -0.4), z0: FORK - 0.4, z1: FORK },
      ]),
    }));
    const count = num(params, "count");
    const whole = boundsOf(body)!;
    const extra = Array.from({ length: count - 1 }, (_, i) => [{ name: `Painel ${i + 2}`, slabs, hidden: true }, ...arms.map((arm) => ({ ...arm, name: `${arm.name} ${i + 2}`, hidden: true }))]).flat();
    return {
      objects: [{ name: "Painel", slabs }, ...arms, ...extra],
      ghosts: on(params, "ghost") ? [gamepad(fork, FLOOR)] : [],
      warnings: area(subtract(drawn, kept)) > 3 ? ["Parte do desenho passa do painel, dos apoios ou dos parafusos e foi cortada. Mude de lugar no editor."] : [],
      ground: whole.minY,
      size: { width: whole.maxX - whole.minX, height: whole.maxY - whole.minY, depth: fork.reach },
      largest: { width: whole.maxX - whole.minX, height: whole.maxY - whole.minY },
      flat: clean([
        { part: "Painel", color: "a", region: body, z0: 0, z1: 1 },
        { part: "Fundo", color: "c", region: back, z0: 1, z1: 1.2 },
        { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.2 },
        { part: "Filete", color: "b", region: trim, z0: 1, z1: 1.3 },
        { part: "Apoios", color: "d", region: slot, z0: 1, z1: 1.4 },
        ...paint("Letras", kept, 1.3, 2, design),
      ] as Slab[]),
      notes: [`${plural(count, "suporte", "suportes")}, com ${plural(count * 2, "apoio", "apoios")}.`],
    };
  },
};
