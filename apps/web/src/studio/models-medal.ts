/** Medalha com fita: frente em camadas, verso gravado e, se quiser, o pódio inteiro de uma vez. */
import { type CrestSpot } from "./crests";
import { designRegion, objectOutline, type Design, type DesignPreset } from "./design";
import { area, boundsOf, intersect, normalize, offset, rect, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, field, fitText, iconAt, INLAY, mirror, num, NUMBER_FONT, on, paint, patternGroup, patternRegion, PATTERN_DEFAULTS, textAt, type BuiltObject, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { ANTON } from "./models-mug";
import { coasterOutline, fieldChoice, fieldMarks, OUTLINES, teamField, type FieldKind } from "./models-teams";
import { ornamentRing } from "./ornaments";

/** O desenho é feito numa medalha deste diâmetro; o tamanho pedido estica tudo junto. */
const DRAWN = 70;
/** Onde o verso aparece na mesa do editor. */
const BACK_Y = -86;
const onBack = (object: { y: number }) => object.y < -46;
const RIM = 2.6;

const METALS = {
  gold: { label: "Ouro", hex: "#DDAA33" },
  silver: { label: "Prata", hex: "#C3C9D2" },
  bronze: { label: "Bronze", hex: "#B4713D" },
} as const;
const WREATHS = { laurel: "Louros", star: "Estrelas", beads: "Contas", none: "Nada" } as const;
const LOOPS = { bar: "Fita larga", ring: "Argolinha", none: "Sem passador" } as const;

const CREST: CrestSpot = { xs: [0], y: 0, width: 25, height: 26, inside: (object) => object.kind !== "text" && Math.hypot(object.x, object.y) < 16 };

/** Dois ramos que sobem dos lados e se encontram embaixo. */
function laurel(radius: number): Poly[] {
  const leaf = (long: number): Poly => {
    const side = Array.from({ length: 13 }, (_, i): Point => [long * 0.19 * Math.sin((i / 12) * Math.PI) ** 0.8, (i / 12) * long]);
    return normalize([...side, ...[...side].reverse().map(([x, y]): Point => [-x, y])]);
  };
  const stem = (side: 1 | -1): Poly => {
    const at = (r: number, i: number): Point => [side * Math.sin(Math.PI - (i / 30) * 2.35) * r, Math.cos(Math.PI - (i / 30) * 2.35) * r];
    const steps = Array.from({ length: 31 }, (_, i) => i);
    return normalize([...steps.map((i) => at(radius + 0.4, i)), ...steps.reverse().map((i) => at(radius - 0.4, i))]);
  };
  return union(
    ([1, -1] as const).flatMap((side) => [
      stem(side),
      ...Array.from({ length: 9 }, (_, i) => i).flatMap((i) => {
        const a = Math.PI - 0.22 - i * 0.262;
        const [x, y] = [side * Math.sin(a) * radius, Math.cos(a) * radius];
        // A folha aponta no sentido em que o ramo sobe.
        const along = side * (90 - (a * 180) / Math.PI);
        const long = 5.6 - i * 0.14;
        return [
          ...transform([leaf(long)], 1, along - 34, x, y),
          ...transform([leaf(long)], 1, along + 34, x, y),
        ];
      }),
    ]),
  );
}

const arcs = (top: string, bottom: string) => [
  textAt(ANTON, top, 0, 28.2, Math.min(5.8, 92 / [...top].length), { arc: 28.2 }),
  textAt(ANTON, bottom, 0, -28.2, Math.min(5.2, 92 / [...bottom].length), { arc: -28.2 }),
];
const stars = () => [-28.2, 28.2].map((x) => iconAt("star", x, 0, 4.6));
const back = (name: string, line: string) => [textAt(ANTON, name, 0, BACK_Y + 5, fitText(name, 50, 11)), textAt(ANTON, line, 0, BACK_Y - 9, fitText(line, 46, 6))];
const theme = (key: string, label: string, icon: string, bottom: string, line: string): DesignPreset => ({
  key,
  label,
  objects: ({ text }) => [...arcs(text.toUpperCase(), bottom), iconAt(icon, 0, 0, 20), ...stars(), ...back("NOME AQUI", line)],
});

export const medal: StudioModel = {
  label: "Medalha personalizada",
  summary: "Medalha com texto em volta, figura ou escudo no meio, louros, verso gravado e passador para a fita.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.12,
  azimuth: -0.35,
  canvas: 200,
  crest: CREST,
  presets: {
    size: DRAWN,
    keep: () => false,
    own: [
      theme("cup", "Campeonato", "trophy", "1º LUGAR", "TORNEIO DE VERÃO"),
      theme("ball", "Futebol", "ball", "ARTILHARIA", "COPA DA RUA"),
      theme("run", "Corrida", "bolt", "5 KM", "CORRIDA DE RUA"),
      theme("school", "Escola", "gradcap", "ALUNO NOTA 10", "FORMATURA"),
      theme("dad", "Melhor pai", "crown", "MELHOR PAI", "COM AMOR"),
      theme("pet", "Bom garoto", "paw", "MELHOR AMIGO", "BOM GAROTO"),
      theme("gym", "Academia", "dumbbell", "DESAFIO 30 DIAS", "MISSÃO CUMPRIDA"),
      theme("music", "Música", "note", "RECITAL", "FESTIVAL DE MÚSICA"),
    ],
  },
  defaults: {
    size: 72, outline: "round", depth: 3, rim: 1.2, relief: 1, wreath: "laurel", band: true, field: "rays", metal: "gold", podium: false, place: true, loop: "bar", ribbon: 25, showRibbon: true, verso: true,
    ...PATTERN_DEFAULTS,
    team: "",
    colorA: "#1D2B53", colorB: "#F2CF63", colorC: "#14203F", colorD: "#DDAA33", colorE: "#2C4080",
  } as Params,
  groups: [
    {
      label: "Medalha",
      open: true,
      fields: [
        choice("metal", "Metal", { gold: "Ouro", silver: "Prata", bronze: "Bronze", free: "Cor livre" }, { hint: "Pinta o aro, os louros e as letras. Filamento metálico ou silk dá o brilho." }),
        choice("outline", "Contorno", Object.fromEntries(Object.entries(OUTLINES).map(([kind, name]) => [kind, [name, () => coasterOutline(kind)]])) as Record<string, [string, () => Poly[]]>),
        choice("wreath", "Em volta do meio", WREATHS),
        fieldChoice("field", "Fundo do meio"),
        { kind: "toggle", key: "band", label: "Faixa de outra cor atrás do texto" },
        { kind: "toggle", key: "verso", label: "Gravar o verso", hint: "O texto de baixo na mesa do editor: nome, data, prova." },
      ],
    },
    {
      label: "Pódio",
      open: true,
      fields: [
        { kind: "toggle", key: "podium", label: "Ouro, prata e bronze de uma vez" },
        { kind: "toggle", key: "place", label: "Número do lugar no meio", hint: "Troca a figura por 1, 2 e 3.", when: (params) => on(params, "podium") },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        teamField,
        { kind: "color", key: "colorA", label: "Meio", hint: "Atrás da figura ou do escudo." },
        { kind: "color", key: "colorE", label: "Desenho do fundo", hint: "Os raios ou as listras.", when: (params) => params.field !== "plain" },
        { kind: "color", key: "colorC", label: "Faixa do texto", hint: "O anel de fora.", when: (params) => on(params, "band") },
        { kind: "color", key: "colorB", label: "Letras e figura", hint: "O relevo.", when: (params) => params.metal === "free" && !on(params, "podium") },
        { kind: "color", key: "colorD", label: "Aro e corpo", hint: "A borda, os lados e o verso.", when: (params) => params.metal === "free" && !on(params, "podium") },
      ],
    },
    {
      label: "Fita",
      open: true,
      fields: [
        choice("loop", "Passador", LOOPS),
        field("ribbon", "Largura da fita", [10, 40, 1], undefined, { when: (params) => params.loop === "bar" }),
        { kind: "toggle", key: "showRibbon", label: "Mostrar a fita", hint: "Só na tela: a fita se compra à parte.", when: (params) => params.loop !== "none" },
      ],
    },
    {
      label: "Medidas",
      open: true,
      fields: [field("size", "Diâmetro", [45, 120, 1]), field("depth", "Espessura", [2, 6, 0.2]), field("rim", "Altura do aro", [0, 3, 0.2]), field("relief", "Altura do relevo", [0.4, 3, 0.2])],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: DRAWN }, objects: [...arcs(text.toUpperCase(), "1º LUGAR"), iconAt("trophy", 0, 0, 20), ...stars(), ...back("NOME AQUI", "TORNEIO DE VERÃO")], border: { enabled: false, width: 1.6 } }),
  // Numa lista de nomes, quem muda é o verso; sem verso, o texto de cima.
  rename: (design, name) => {
    const target = design.objects.find((object) => object.kind === "text" && onBack(object)) ?? design.objects.find((object) => object.kind === "text");
    return { ...design, objects: design.objects.map((object) => (object === target && object.kind === "text" ? { ...object, text: name.toUpperCase(), size: object.arc ? Math.min(object.size, 92 / [...name].length) : fitText(name, 50, 11) } : object)) };
  },
  printNotes: [
    "Filamento silk dourado, prata ou cobre no aro e nas letras faz parecer metal.",
    "Uma medalha por pessoa: em “Vários nomes de uma vez”, o nome vai para o verso.",
    "Para pesar na mão, use 100% de preenchimento.",
    "Imprime deitada, sem suporte.",
  ],
  build(design, params) {
    const scale = num(params, "size") / DRAWN;
    const outline = transform(coasterOutline(String(params.outline)), DRAWN / 100, 0, 0, 0);
    const box = boundsOf(outline)!;
    const [depth, rim, relief] = [num(params, "depth"), num(params, "rim"), num(params, "relief")];
    const inner = offset(outline, -RIM);
    const banded = on(params, "band");
    const middle = intersect(inner, circle((DRAWN / 2 - RIM - 8.6) * 2));
    const front: Design = { ...design, objects: design.objects.filter((object) => !onBack(object)) };
    const rear: Design = { ...design, objects: design.objects.filter(onBack) };

    // ---- Passador ----
    const loop = String(params.loop);
    const wide = (num(params, "ribbon") + 1.4) / scale;
    const top = boundsOf(intersect(outline, [rect(-2, 0, 2, 100)]))!.maxY;
    const bar = 9.4 / scale;
    const seat = top + bar / 2 - 0.6;
    const slot = loop === "bar" ? offset([rect(-wide / 2 + 1, seat - 1.7 / scale + 0.8, wide / 2 - 1, seat + 1.7 / scale - 0.8)], 0.8) : loop === "ring" ? circle(4.6 / scale, 0, top + 2.6 / scale) : [];
    const lug = loop === "bar" ? offset([rect(-wide / 2 - 0.6 / scale, seat - bar / 2 + 2, wide / 2 + 0.6 / scale, seat + bar / 2 - 2)], 2) : loop === "ring" ? circle(10 / scale, 0, top + 2.4 / scale) : [];
    const neck = loop === "ring" ? 2.5 / scale : Math.min(wide / 2, 15);
    // A barra encosta na medalha em curva, para não partir ali.
    const joined = lug.length ? offset(offset(unite(outline, unite(lug, [rect(-neck, top - 7, neck, top)])), 2.4), -2.4) : outline;
    const solid = lug.length ? unite(outline, intersect(joined, [rect(-200, top - 6, 200, 200)])) : outline;
    const body = subtract(solid, slot);

    // ---- Frente ----
    const drawn = designRegion(front);
    const wreath = String(params.wreath);
    const ring = wreath === "none" ? [] : wreath === "laurel" ? laurel(18.4) : ornamentRing(wreath as "star", circle(37.4), wreath === "beads" ? 3 : 4, circle(47.4));
    const line = banded ? subtract(offset(middle, 0.45), offset(middle, -0.45)) : [];
    const marks = intersect(fieldMarks(String(params.field) as FieldKind, DRAWN * 0.75), middle);
    const face = depth - INLAY;
    const free = offset(inner, -0.3);
    const metals = on(params, "podium") ? (["gold", "silver", "bronze"] as const) : [String(params.metal) as keyof typeof METALS | "free"];
    const lines = on(params, "verso") ? intersect(moved(designRegion(rear), -BACK_Y), offset(outline, -2)) : [];

    const digit = (index: number): Poly[] => {
      const polys = objectOutline(textAt(NUMBER_FONT, String(index + 1), 0, 0, 20));
      const bounds = boundsOf(polys);
      return bounds ? transform(polys, 1, 0, -(bounds.minX + bounds.maxX) / 2, -(bounds.minY + bounds.maxY) / 2) : [];
    };
    const made = metals.map((metal, index) => {
      const hex = metal === "free" ? null : METALS[metal].hex;
      const shine = (hex ?? "b") as SlabColor;
      const metalBody = (hex ?? "d") as SlabColor;
      const numbered = on(params, "podium") && on(params, "place");
      const art: Design = numbered ? { ...front, objects: front.objects.filter((object) => !CREST.inside(object) && Math.hypot(object.x, object.y) > 14) } : front;
      const own = intersect(unite(designRegion(art), numbered ? digit(index) : []), free);
      const decor = subtract(intersect(ring, free), offset(own, 0.5));
      const over = unite(unite(own, decor), line);
      const print = patternRegion(subtract(middle, offset(over, 0.6)), params, []);
      const flush = (region: Poly[], part: string, color: SlabColor): Slab => ({ part, color, region, z0: face, z1: depth });
      const tinted = (slabs: Slab[]) => slabs.map((slab) => (slab.color === "b" ? { ...slab, color: shine } : slab));
      return clean([
        { part: "Verso", color: metalBody, region: subtract(offset(body, -0.25), mirror(lines)), z0: 0, z1: 0.4 },
        { part: "Verso", color: metalBody, region: subtract(body, mirror(lines)), z0: 0.4, z1: INLAY },
        { part: "Texto do verso", color: banded ? "c" : "a", region: mirror(lines), z0: 0, z1: INLAY },
        { part: "Corpo", color: metalBody, region: body, z0: INLAY, z1: face },
        { part: "Aro", color: metalBody, region: subtract(body, inner), z0: face, z1: depth + rim - 0.4 },
        { part: "Aro", color: metalBody, region: subtract(offset(body, -0.4), offset(inner, 0.4)), z0: depth + rim - 0.4, z1: depth + rim },
        flush(subtract(inner, middle), "Faixa", banded ? "c" : "a"),
        flush(subtract(middle, [...marks, ...print]), "Meio", "a"),
        flush(subtract(marks, print), "Desenho do fundo", "e"),
        flush(print, "Estampa", "p"),
        { part: "Louros", color: shine, region: unite(decor, line), z0: depth, z1: depth + Math.min(relief, 0.8) },
        ...tinted(paint("Desenho", own, depth, depth + relief, art)),
      ] as Slab[]);
    });

    const sized = (slabs: Slab[]) => slabs.map((slab) => ({ ...slab, region: transform(slab.region, scale, 0, 0, 0) }));
    const step = (box.maxX - box.minX) * scale + 10;
    // No pódio, o ouro fica no meio.
    const spots = metals.length > 1 ? [0, -step, step] : [0];
    const names = metals.map((metal) => (metal === "free" ? "Medalha" : `Medalha de ${METALS[metal].label.toLowerCase()}`));
    const objects: BuiltObject[] = made.map((slabs, i) => ({ name: names[i], slabs: sized(slabs), shiftX: spots[i] }));
    const warnings: string[] = [];
    if (area(drawn) - area(intersect(drawn, free)) > 0.8) warnings.push("Parte do desenho passa da frente da medalha e foi cortada. Diminua ou mude de lugar no editor.");
    if (on(params, "verso") && area(designRegion(rear)) - area(lines) > 0.8) warnings.push("O texto do verso passa da medalha e foi cortado.");
    const show = on(params, "showRibbon") && loop !== "none";
    const height = boundsOf(body)!;
    return {
      objects,
      warnings,
      ground: box.minY * scale,
      ghosts: show ? spots.map((shiftX) => ribbon(seat * scale, loop === "bar" ? num(params, "ribbon") : 10, depth / 2, shiftX, loop === "ring" ? 3 : 0)) : [],
      size: { width: (box.maxX - box.minX) * scale, height: (height.maxY - height.minY) * scale, depth: depth + Math.max(rim, relief) },
      flat: [
        ...made[0].filter((slab) => slab.z1 > INLAY + 0.01),
        ...(on(params, "verso")
          ? ([
              { part: "Verso", color: made[0][0].color, region: moved(outline, BACK_Y), z0: 0, z1: 1 },
              { part: "Texto do verso", color: banded ? "c" : "a", region: moved(lines, BACK_Y), z0: 1, z1: 1.4 },
            ] as Slab[])
          : []),
      ],
    };
  },
};

const moved = (polys: Poly[], y: number) => transform(polys, 1, 0, 0, y);

/** Fita de mentira, em V, subindo do passador. */
function ribbon(y: number, wide: number, z: number, shiftX: number, lift: number): BuiltObject {
  const strip = (side: 1 | -1, from: number, to: number): Poly => {
    const [a, b] = [(from - 0.5) * wide, (to - 0.5) * wide];
    const lean = side * 26;
    return normalize([[a, y + lift], [b, y + lift], [b * 0.96 + lean, y + 64], [a * 0.96 + lean, y + 64]]);
  };
  const side = (which: 1 | -1, back: number): Slab[] => [
    { part: "Fita", color: "c", region: [strip(which, 0, 0.3), strip(which, 0.7, 1)], z0: z + back, z1: z + back + 0.5 },
    { part: "Fita", color: "#F4F1E8", region: [strip(which, 0.3, 0.7)], z0: z + back, z1: z + back + 0.5 },
  ];
  return { name: "Fita", shiftX, slabs: [...side(1, -0.8), ...side(-1, 0.1)] };
}
