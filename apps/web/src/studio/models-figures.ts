/** Peças esculpidas de presente: porta-lata, vaso de rosto e miniatura de pet. As formas estão no forms-figures.ts. */
import { rr } from "./bits";
import { carved, frontOf, SKIN_OPTIONS } from "./carved";
import type { CrestSpot } from "./crests";
import { designRegion, type Design } from "./design";
import type { Spec } from "./forms";
import { FACES3D, HEAD, PET, PET_COATS, PET_EARS, PET_FURS, PET_MUZZLES, PET_TAILS, WEARS } from "./forms-figures";
import { area, boundsOf, intersect, offset, rect, subtract, transform, type Poly } from "./geometry";
import { choice, circle, clean, field, fitText, iconAt, moods, num, on, paint, textAt, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { ANTON, LOBSTER } from "./models-mug";
import { teamField } from "./models-teams";
import { bandSamples } from "./samples";

const CUT = "Parte do desenho passa da peça e foi cortada. Diminua ou mude de lugar no editor.";
const lifted = (design: Design, y: number): Design => ({ ...design, objects: design.objects.map((object) => ({ ...object, y: object.y + y })) });
/** Desenho enrolado numa parede redonda. `y` é a altura em que fica o meio dele. */
const wrapped = (part: string, region: Poly[], design: Design, radius: number, y: number, height: number): Slab[] =>
  paint(part, transform(region, 1, 0, 0, y), -0.3, height, lifted(design, y)).map((slab): Slab => ({ ...slab, wrap: { radius } }));

// ---- Porta-lata ----

/** Diâmetro do corpo e altura da lata; `sleeve` é até onde a luva sobe. */
const CANS = {
  can350: { label: "Lata 350 ml", across: 66.2, tall: 122, sleeve: 100 },
  can473: { label: "Latão 473 ml", across: 66.2, tall: 157, sleeve: 126 },
  slim: { label: "Lata fina 269 ml", across: 57.6, tall: 130, sleeve: 106 },
  longneck: { label: "Long neck", across: 61, tall: 226, sleeve: 118 },
} as const;
const canOf = (params: Params) => CANS[params.can as keyof typeof CANS] ?? CANS.can350;
const CAN_CREST: CrestSpot = { xs: [0], y: 13, width: 40, height: 42, inside: (object) => object.kind !== "text" && object.y > -6 };
const ALU = "#C9CED6" as SlabColor;

export const canHolder: StudioModel = {
  label: "Porta-lata",
  summary: "Luva que segura a lata gelada, com escudo, nome, as texturas da caneca e alça se quiser.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.22,
  azimuth: -0.4,
  canvas: 220,
  crest: CAN_CREST,
  presets: {
    size: 80,
    keep: (object) => object.kind !== "text" && object.y > -6,
    own: [
      { key: "name", label: "Só o nome", objects: ({ text }) => [textAt(LOBSTER, text, 0, 0, fitText(text, 74, 25))] },
      ...(["trophy", "crown", "bolt", "skull", "star", "heart", "gamepad", "dumbbell"] as const).map((icon, i) => ({ key: icon, label: `Com figura ${i + 1}`, objects: ({ text }: { text: string }) => [iconAt(icon, 0, 13, 34), textAt(ANTON, text.toUpperCase(), 0, -20, fitText(text, 62, 13))] })),
      { key: "beer", label: "A gelada de", objects: ({ text }) => [textAt(ANTON, "A GELADA DE", 0, 17, 9), textAt(LOBSTER, text, 0, -4, fitText(text, 72, 24))] },
      { key: "off", label: "Não mexa", objects: ({ text }) => [textAt(ANTON, "NÃO MEXA", 0, 16, 13), textAt(ANTON, `É DO ${text.toUpperCase()}`, 0, -6, fitText(`É DO ${text}`, 70, 13))] },
    ],
  },
  defaults: {
    can: "can350", fit: 0.8, wall: 3.2, skin: "honeycomb", handle: false, bands: true, raise: 1.2, tall: 0, ghost: true, team: "",
    colorA: "#6C3FD1", colorB: "#FFFFFF", colorC: "#1B1B22", colorD: "#F2B84B", colorE: "#1B1B22",
  },
  groups: [
    {
      label: "Lata",
      open: true,
      fields: [
        choice("can", "Qual lata", Object.fromEntries(Object.entries(CANS).map(([key, { label }]) => [key, label]))),
        field("fit", "Folga da lata", [0, 3, 0.1], "Muda de marca para marca. Teste com uma vazia."),
        field("tall", "Mais alto ou mais baixo", [-35, 30, 1], "0 é a altura boa para a lata escolhida."),
        { kind: "toggle", key: "handle", label: "Alça de caneca", hint: "Vira um canecão de lata." },
        { kind: "toggle", key: "ghost", label: "Mostrar a lata", hint: "Só na tela." },
      ],
    },
    {
      label: "Parede",
      open: true,
      fields: [
        { kind: "skin", key: "skin", label: "Textura", hint: "Atrás do desenho fica liso.", on: "colorA", scale: 4, options: SKIN_OPTIONS },
        { kind: "toggle", key: "bands", label: "Aros em cima e embaixo" },
        field("wall", "Parede", [2.4, 5, 0.2], "Mais grossa segura mais o gelado."),
        field("raise", "Altura do relevo", [0.6, 2, 0.2]),
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        teamField,
        { kind: "color", key: "colorA", label: "Corpo", hint: "A luva e a alça." },
        { kind: "color", key: "colorC", label: "Aros", hint: "As duas pontas.", when: (params) => on(params, "bands") },
        { kind: "color", key: "colorB", label: "Desenho", hint: "O nome e as figuras." },
      ],
    },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 100 }, objects: [iconAt("trophy", 0, 13, 34), textAt(ANTON, text.toUpperCase(), 0, -20, fitText(text, 62, 13))], border: { enabled: false, width: 1.6 } }),
  printNotes: [
    "Imprime em pé, sem suporte, nem na alça.",
    "O furo do fundo deixa o ar sair e serve para empurrar a lata. Em TPU a luva fica macia e segura melhor; em PLA também funciona.",
    "Meça a sua lata: a medida muda um pouco de marca para marca. A folga corrige.",
  ],
  build(design, params) {
    const can = canOf(params);
    const inner = (can.across + num(params, "fit")) / 2;
    const radius = inner + num(params, "wall");
    const height = can.sleeve + num(params, "tall");
    const [low, high] = on(params, "bands") ? [9, height - 7] : [3, height];
    const middle = (low + high) / 2;
    const all = designRegion(design);
    const around = Math.PI * radius;
    const kept = intersect(all, [rect(-around + 2, low - middle + 3, around - 2, high - middle - 3)]);
    const box = boundsOf(kept);
    const textured = params.skin !== "smooth" && box;
    const spec: Spec = {
      part: "body", inner, radius, low, high, skin: String(params.skin), handle: on(params, "handle") ? 1 : 0,
      clear: textured ? Math.round(Math.max(-box.minX, box.maxX) + 5) : 0,
      band: textured ? Math.round(Math.max(-box.minY, box.maxY) + 5) : 0,
    };
    const hole = circle(26);
    const [open, out] = [circle(inner * 2), circle(radius * 2)];
    const slabs: Slab[] = [carved("Corpo", "a", "can", spec, { storeys: 6, cell: textured || params.skin !== "smooth" ? 0.9 : 1.1 })];
    const tint: SlabColor = on(params, "bands") ? "c" : "a";
    slabs.push({ part: "Fundo", color: tint, region: subtract(offset(out, -0.4), hole), z0: 0, z1: 0.6 }, { part: "Fundo", color: tint, region: subtract(out, hole), z0: 0.6, z1: Math.min(3, low) });
    if (on(params, "bands")) {
      const [thick, slim] = [offset(out, 1.3), offset(out, 0.7)];
      slabs.push(
        { part: "Aro de baixo", color: "c", region: subtract(thick, open), z0: 3, z1: low - 0.7 },
        { part: "Aro de baixo", color: "c", region: subtract(slim, open), z0: low - 0.7, z1: low },
        { part: "Aro de cima", color: "c", region: subtract(slim, open), z0: high, z1: high + 0.7 },
        { part: "Aro de cima", color: "c", region: subtract(thick, open), z0: high + 0.7, z1: height - 0.9 },
        { part: "Aro de cima", color: "c", region: subtract(slim, offset(open, 0.8)), z0: height - 0.9, z1: height },
      );
      slabs[1].region = subtract(offset(thick, -1), hole);
      slabs[2].region = subtract(thick, hole);
    }
    slabs.push(...wrapped("Desenho", kept, design, radius, middle, num(params, "raise")));
    const body = rr(radius * 2, height, 3);
    return {
      objects: [{ name: "Porta-lata", slabs: clean(slabs.filter((slab) => !slab.shell)).concat(slabs.filter((slab) => slab.shell)), lay: { y: 0, z: 0 }, print: { layerHeight: 0.24 } }],
      ghosts: on(params, "ghost") ? [{ name: "Lata", lay: { y: 0, z: 0 }, slabs: tin(params.can === "longneck", can.across / 2, can.tall) }] : [],
      warnings: area(all) - area(kept) > 1 ? [CUT] : [],
      ground: 0,
      size: { width: radius * 2 + 2 + (on(params, "handle") ? 33 : 0), height, depth: radius * 2 + 2 },
      flat: [{ part: "Corpo", color: "a", region: transform(body, 1, 0, 0, height / 2 - middle), z0: 0, z1: 1 }, ...paint("Desenho", kept, 1, 2, design)],
    };
  },
};

/** A lata ou a garrafa, só na tela. */
function tin(bottle: boolean, r: number, tall: number): Slab[] {
  const cut = (part: string, color: SlabColor, radius: number, z0: number, z1: number, taper = 1): Slab => ({ part, color, region: circle(radius * 2), z0, z1, taper });
  if (bottle)
    return [
      cut("Garrafa", "#7A4A1E", r - 0.4, 3.2, tall * 0.6),
      cut("Garrafa", "#7A4A1E", r - 0.4, tall * 0.6, tall * 0.74, 0.46),
      cut("Garrafa", "#7A4A1E", (r - 0.4) * 0.46, tall * 0.74, tall - 6),
      cut("Tampinha", "#D4AF37", 14, tall - 6, tall),
    ];
  return [
    cut("Lata", ALU, r - 0.4, 3.2, tall - 11),
    cut("Lata", ALU, r - 0.4, tall - 11, tall - 2, 0.83),
    { part: "Lata", color: "#E6E9EE", region: subtract(circle((r - 0.4) * 1.68), circle((r - 0.4) * 1.52)), z0: tall - 2, z1: tall + 0.6 },
    { part: "Anel da lata", color: "#E6E9EE", region: subtract(rr(12, 21, 5.8, 0, -3), circle(6.4, 0, -8)), z0: tall - 2, z1: tall - 1 },
  ];
}

// ---- Vaso de rosto ----

const HEAD_PARTS: [string, string, SlabColor, number][] = [
  ["hair", "Barba e sobrancelha", "e", 0.6],
  ["rosy", "Boca", "c", 0.45],
  ["dark", "Olhos", "d", 0.45],
  ["pale", "Brilho dos olhos", "#FFFFFF", 0.4],
  ["wear", "Enfeite", "p", 0.65],
];

export const headVaseModel: StudioModel = {
  label: "Vaso de rosto",
  summary: "Cabeça esculpida em que a planta vira o cabelo: dormindo, sorrindo, barbudo, zen ou caveira, com nome na base.",
  formats: null,
  usesBorder: false,
  styled: false,
  elevation: 0.14,
  azimuth: -0.42,
  canvas: 240,
  maxNames: 4,
  presets: {
    size: 60,
    keep: () => false,
    own: bandSamples({ y: 0, width: 56, tall: 13, icons: [["heart", "Entre corações"], ["leaf", "Entre folhas"], ["star", "Entre estrelas"]], lines: ["ME REGA", "CABELO NOVO", "PLANTA DA", "PLANTA DO"] }),
  },
  defaults: {
    face: "dream", wear: "band", plant: "rosette", height: 132, wall: 2.4, drain: false, raise: 1,
    colorA: "#E9C3A4", colorB: "#FFFFFF", colorC: "#C75B63", colorD: "#3A2A2A", colorE: "#4A2F22", colorP: "#6C3FD1",
  },
  groups: [
    {
      label: "Rosto",
      open: true,
      fields: [choice("face", "Qual rosto", FACES3D), choice("wear", "Na cabeça", WEARS), choice("plant", "Planta", { rosette: "Suculenta", grass: "Cabeluda", none: "Nada" }, { hint: "Só na tela, para ver o penteado." })],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorC", "colorD", "colorE", "colorP", "colorB"], {
          "Pele clara": ["#F0CDB0", "#C75B63", "#3A2A2A", "#5A3825", "#6C3FD1", "#FFFFFF"],
          "Pele morena": ["#B97A52", "#8E3B3F", "#241812", "#241812", "#F2B84B", "#FFFFFF"],
          "Pele negra": ["#6B4128", "#8E3B3F", "#140D0A", "#140D0A", "#F28C28", "#FFFFFF"],
          "Terracota": ["#C4714B", "#C4714B", "#7E3F26", "#7E3F26", "#F1E4D3", "#F1E4D3"],
          "Gesso": ["#F2EFEA", "#F2EFEA", "#B9B3A8", "#F2EFEA", "#D4AF37", "#D4AF37"],
          "Concreto": ["#9A9DA1", "#9A9DA1", "#4B4E53", "#6F7378", "#3C3F46", "#FFFFFF"],
          "Mexicana": ["#F7F3EA", "#E0457B", "#1B1B22", "#1B1B22", "#E0457B", "#1B1B22"],
        }),
        { kind: "color", key: "colorA", label: "Rosto e base", hint: "A peça quase toda." },
        { kind: "color", key: "colorB", label: "Nome", hint: "As letras da base." },
        { kind: "color", key: "colorC", label: "Boca", hint: "Os lábios.", when: (params) => params.face !== "skull" },
        { kind: "color", key: "colorD", label: "Olhos", hint: "Na caveira, o fundo dos olhos e do nariz." },
        { kind: "color", key: "colorE", label: "Barba e sobrancelha", hint: "Os pelos do rosto.", when: (params) => params.face === "beard" },
        { kind: "color", key: "colorP", label: "Enfeite", hint: "A faixa, as flores, os óculos.", when: (params) => params.wear !== "none" },
      ],
    },
    {
      label: "Medidas",
      open: true,
      fields: [
        field("height", "Altura", [80, 178, 1], "A largura acompanha."),
        field("wall", "Parede", [1.8, 4, 0.2]),
        field("raise", "Altura do nome", [0.6, 2, 0.2]),
        { kind: "toggle", key: "drain", label: "Furo no fundo", hint: "Para plantar direto na terra. A água sai pelo pescoço e pela base." },
      ],
    },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 100 }, objects: [textAt(LOBSTER, text, 0, 0, fitText(text, 56, 13))], border: { enabled: false, width: 1.6 } }),
  printNotes: [
    "Imprime em pé. Só o queixo e o nariz pedem suporte: ele já vai ligado no arquivo, no tipo árvore.",
    "Cada cor do rosto aparece em poucas camadas: olhos, boca e enfeite. Numa cor só fica com cara de escultura.",
    "Suculenta, cacto e samambaia pequena combinam. Para regar bastante, use um copinho plástico por dentro.",
  ],
  build(design, params) {
    const scale = num(params, "height") / HEAD.tall;
    const spec = (part: string): Spec => ({ kind: String(params.face), wear: part === "wear" ? String(params.wear) : "none", part, scale: Number(scale.toFixed(3)), wall: part === "body" ? num(params, "wall") : 2, drain: part === "body" && on(params, "drain") ? 1 : 0 });
    const parts = HEAD_PARTS.filter(([part]) => (part === "hair" ? params.face === "beard" : part === "pale" ? params.face === "smile" : part === "rosy" ? params.face !== "skull" : part === "wear" ? params.wear !== "none" : true));
    const slabs: Slab[] = [carved("Rosto", "a", "head", spec("body"), { storeys: 8, cell: Math.max(0.8, 0.85 * scale) })];
    for (const [part, name, color, cell] of parts) slabs.push(carved(name, color, "head", spec(part), { cell, storeys: 2, pieces: true }));
    const radius = HEAD.plinth * scale;
    const high = HEAD.base * scale;
    const drain = on(params, "drain") ? circle(8) : [];
    const disk = (r: number) => subtract(circle(r * 2), drain);
    const plinth: Slab[] = [
      { part: "Rosto", color: "a", region: disk(radius + 1.2), z0: 0, z1: 0.4 },
      { part: "Rosto", color: "a", region: disk(radius + 1.6), z0: 0.4, z1: 2.4 },
      { part: "Rosto", color: "a", region: disk(radius), z0: 2.4, z1: high - 3 },
      { part: "Rosto", color: "a", region: disk(radius + 1.6), z0: high - 3, z1: high - 1 },
      { part: "Rosto", color: "a", region: disk(radius + 1), z0: high - 1, z1: high },
    ];
    const middle = high / 2 - 0.3;
    const all = designRegion(design);
    const room = [rect(-radius * 1.5, -high / 2 + 3.4, radius * 1.5, high / 2 - 3)];
    const fitting = scaledTo(design, all, scale);
    const kept = intersect(fitting.region, room);
    slabs.push(...plinth, ...wrapped("Nome", kept, fitting.design, radius, middle, num(params, "raise")));
    const view = (part: string, cell: number) => transform(frontOf("head", { ...spec(part), scale: 1 }, cell), 1, 0, 0, -HEAD.base / 2);
    return {
      objects: [{ name: "Vaso de rosto", slabs, lay: { y: 0, z: 0 }, support: true, print: { layerHeight: 0.2 } }],
      ghosts: params.plant === "none" ? [] : [{ name: "Planta", lay: { y: 0, z: 0 }, slabs: [carved("Planta", params.plant === "rosette" ? "#7FAE7A" : "#4E8B4A", "plant", { kind: String(params.plant), scale: Number(scale.toFixed(3)) }, { storeys: 3, cell: params.plant === "rosette" ? 1 : 0.7, pieces: true })] }],
      warnings: area(fitting.region) - area(kept) > 1 ? [CUT] : [],
      ground: 0,
      size: { width: 92 * scale, height: (params.wear === "flowers" ? 126 : HEAD.mouth) * scale, depth: 98 * scale },
      flat: [
        { part: "Base", color: "a", region: rr((HEAD.plinth + 1.6) * 2, HEAD.base, 1.5), z0: 0, z1: 1 },
        { part: "Rosto", color: "a", region: view("body", 1.2), z0: 0, z1: 1 },
        ...parts.map(([part, name, color], i): Slab => ({ part: name, color, region: view(part, 0.8), z0: 0, z1: 1.1 + i / 10 })),
        ...paint("Nome", intersect(all, [rect(-52, -9, 52, 9)]), 2, 3, design),
      ],
    };
  },
};

/** O desenho da base cresce junto com a peça. */
function scaledTo(design: Design, region: Poly[], scale: number): { design: Design; region: Poly[] } {
  return { region: transform(region, scale, 0, 0, 0), design: { ...design, objects: design.objects.map((object) => ({ ...object, x: object.x * scale, y: object.y * scale, size: object.size * scale })) } };
}

// ---- Miniatura de pet ----

const breed = (kind: "dog" | "cat", ears: keyof typeof PET_EARS, muzzle: keyof typeof PET_MUZZLES, tail: keyof typeof PET_TAILS, coat: keyof typeof PET_COATS, fur: keyof typeof PET_FURS, chubby: number, colors: [string, string, string, string]) => ({
  kind, ears, muzzle, tail, coat, fur, chubby, colorA: colors[0], colorP: colors[1], colorE: colors[2], colorC: colors[3], iris: kind === "cat",
});
const BREEDS: Record<string, Params> = {
  "Caramelo": breed("dog", "fold", "medium", "up", "none", "short", 1, ["#C98A4B", "#F3E3C8", "#6B3F1F", "#E9A6A0"]),
  "Golden": breed("dog", "drop", "medium", "bushy", "chest", "long", 1.05, ["#D9A55B", "#F0D9A8", "#6B3F1F", "#E9A6A0"]),
  "Beagle": breed("dog", "long", "medium", "up", "saddle", "short", 1, ["#F4EFE6", "#4A2C1A", "#6B3F1F", "#E9A6A0"]),
  "Border collie": breed("dog", "fold", "medium", "bushy", "chest", "long", 1, ["#1E1E22", "#F6F4EF", "#6B3F1F", "#E9A6A0"]),
  "Pug": breed("dog", "fold", "flat", "curl", "mask", "short", 1.14, ["#DDBE93", "#2B211C", "#3A2415", "#E9A6A0"]),
  "Husky": breed("dog", "point", "medium", "curl", "chest", "long", 1, ["#5E6672", "#F6F4EF", "#7FB9E6", "#E9A6A0"]),
  "Shih-tzu": breed("dog", "long", "flat", "curl", "patches", "long", 1.04, ["#F6F1E7", "#A9784F", "#3A2415", "#E9A6A0"]),
  "Dálmata": breed("dog", "drop", "medium", "up", "dots", "short", 0.96, ["#F7F6F2", "#1B1B1F", "#4A2C1A", "#E9A6A0"]),
  "Rajado": breed("cat", "point", "short", "thin", "stripes", "short", 1, ["#A79A88", "#4E453B", "#A9C95A", "#E9A6A0"]),
  "Laranja": breed("cat", "point", "short", "thin", "stripes", "short", 1.08, ["#E8953F", "#B9631C", "#D9B23A", "#F0B5A8"]),
  "Siamês": breed("cat", "point", "short", "thin", "mask", "short", 0.94, ["#EFE2CC", "#4A3428", "#6FB4E8", "#C98F86"]),
  "Frajola": breed("cat", "point", "short", "thin", "chest", "short", 1, ["#1C1C20", "#F6F4EF", "#C9D95A", "#E9A6A0"]),
  "Tricolor": breed("cat", "point", "short", "thin", "patches", "short", 1, ["#F6F1E7", "#D9853B", "#A9C95A", "#E9A6A0"]),
  "Persa": breed("cat", "round", "flat", "bushy", "none", "long", 1.12, ["#E9E4DC", "#C9C0B4", "#E0A43A", "#E9A6A0"]),
  "Maine coon": breed("cat", "tufted", "short", "bushy", "stripes", "long", 1.06, ["#8E7A64", "#4A3B2E", "#C9D95A", "#E9A6A0"]),
  "Preto": breed("cat", "point", "short", "thin", "none", "short", 1, ["#1A1A1E", "#3A3A40", "#E3C83B", "#8A5A5A"]),
};
const PET_PARTS: [string, string, SlabColor, number][] = [
  ["pink", "Dentro das orelhas", "c", 0.45],
  ["iris", "Cor dos olhos", "e", 0.4],
  ["dark", "Olhos, nariz e boca", "#1B1517", 0.4],
  ["pale", "Brilho dos olhos", "#FFFFFF", 0.35],
  ["collar", "Coleira", "d", 0.5],
];

export const petFigureModel: StudioModel = {
  label: "Miniatura de pet",
  summary: "Monte o seu cachorro ou gato: raça, orelha, focinho, rabo, pelo e manchas, com coleira e nome na base.",
  formats: null,
  usesBorder: false,
  styled: false,
  elevation: 0.16,
  azimuth: -0.42,
  canvas: 220,
  maxNames: 4,
  presets: {
    size: 60,
    keep: () => false,
    own: bandSamples({ y: 0, width: 58, tall: 9.5, icons: [["paw", "Entre patinhas"], ["heart", "Entre corações"], ["star", "Entre estrelas"]], lines: ["PARA SEMPRE", "MELHOR AMIGO", "REI DA CASA", "RAINHA DA CASA"] }),
  },
  defaults: { ...BREEDS.Caramelo, iris: false, collar: true, height: 97, raise: 0.8, colorB: "#FFFFFF", colorD: "#D8343C" },
  groups: [
    {
      label: "Pet",
      open: true,
      fields: [
        { kind: "mood", key: "breed", label: "Comece por um parecido", hint: "Monta tudo de uma vez. Depois acerte orelha, manchas e cores para ficar igual ao seu.", options: Object.entries(BREEDS).map(([label, set]) => ({ key: label, label, set })) },
        choice("kind", "Bicho", { dog: "Cachorro", cat: "Gato" }),
        choice("ears", "Orelhas", PET_EARS),
        choice("muzzle", "Focinho", PET_MUZZLES),
        choice("tail", "Rabo", PET_TAILS),
        field("chubby", "Magro ou gordinho", [0.86, 1.2, 0.02], undefined, { unit: "×" }),
      ],
    },
    {
      label: "Pelo",
      open: true,
      fields: [
        choice("fur", "Pelo", PET_FURS),
        choice("coat", "Manchas", PET_COATS, { hint: "Trocam de cor em quase toda camada: gastam mais tempo e filamento." }),
        { kind: "toggle", key: "iris", label: "Olhos coloridos", hint: "Sem isto, olhos escuros e redondos." },
        { kind: "toggle", key: "collar", label: "Coleira com medalha" },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        { kind: "color", key: "colorA", label: "Pelo", hint: "O corpo inteiro." },
        { kind: "color", key: "colorP", label: "Manchas", hint: "A segunda cor do pelo.", when: (params) => params.coat !== "none" },
        { kind: "color", key: "colorC", label: "Dentro das orelhas", hint: "No gato, o nariz também." },
        { kind: "color", key: "colorE", label: "Olhos", hint: "A cor da íris.", when: (params) => on(params, "iris") },
        { kind: "color", key: "colorD", label: "Coleira e base", hint: "Combinam entre si." },
        { kind: "color", key: "colorB", label: "Nome", hint: "As letras da base." },
      ],
    },
    { label: "Medidas", open: true, fields: [field("height", "Altura", [70, 170, 1]), field("raise", "Altura do nome", [0.4, 1.6, 0.2])] },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 100 }, objects: [textAt(LOBSTER, text, 0, 0, fitText(text, 58, 10))], border: { enabled: false, width: 1.6 } }),
  printNotes: [
    "Imprime em pé. O queixo e a ponta das orelhas pedem suporte: ele já vai ligado no arquivo, no tipo árvore.",
    "Camada de 0,16 mm deixa o focinho e os olhos bem lisos.",
    "Muitas cores? Pinte os olhos com canetinha permanente e use só três filamentos: pelo, manchas e base.",
  ],
  build(design, params) {
    const scale = num(params, "height") / (PET.tall + PET.base);
    const spec = (part: string): Spec => ({
      part, kind: String(params.kind), ears: String(params.ears), muzzle: String(params.muzzle), tail: String(params.tail), fur: String(params.fur),
      coat: part === "coat" ? String(params.coat) : "none", iris: (part === "dark" || part === "iris") && on(params, "iris") ? 1 : 0, chubby: num(params, "chubby"), scale: Number(scale.toFixed(3)),
    });
    const drops = params.ears === "drop" || params.ears === "long";
    const parts: [string, string, SlabColor, number][] = [
      ...(params.coat === "none" ? [] : [["coat", "Manchas", "p", 0.65] as [string, string, SlabColor, number]]),
      ...(drops ? [["drops", "Orelhas", (["saddle", "mask", "dots", "patches"].includes(String(params.coat)) ? "p" : "a") as SlabColor, 0.55] as [string, string, SlabColor, number]] : []),
      ...PET_PARTS.filter(([part]) => (part === "iris" ? on(params, "iris") : part === "collar" ? on(params, "collar") : part === "pink" ? params.kind === "cat" || (!drops && params.ears !== "fold") : true)),
    ];
    const slabs: Slab[] = [carved("Pelo", "a", "pet", spec("body"), { storeys: 8, cell: params.fur === "long" ? 0.65 : 0.75 })];
    for (const [part, name, color, cell] of parts) slabs.push(carved(name, color, "pet", spec(part), { cell: cell * Math.max(1, Math.sqrt(scale)), storeys: part === "coat" ? 6 : 2, pieces: true }));
    const radius = PET.radius * scale;
    const high = PET.base * scale;
    slabs.push(
      { part: "Base", color: "d", region: circle(radius * 2 + 0.8), z0: 0, z1: 0.4 },
      { part: "Base", color: "d", region: circle(radius * 2 + 1.6), z0: 0.4, z1: 1.6 },
      { part: "Base", color: "d", region: circle(radius * 2), z0: 1.6, z1: high - 1.4 },
      { part: "Base", color: "d", region: circle(radius * 2 + 1.2), z0: high - 1.4, z1: high - 0.5 },
      { part: "Base", color: "d", region: circle(radius * 2), z0: high - 0.5, z1: high },
    );
    const all = designRegion(design);
    const fitting = scaledTo(design, all, scale);
    const kept = intersect(fitting.region, [rect(-radius * 1.5, -high / 2 + 1.8, radius * 1.5, high / 2 - 1.8)]);
    slabs.push(...wrapped("Nome", kept, fitting.design, radius, high / 2, num(params, "raise")));
    const view = (part: string, cell: number) => transform(frontOf("pet", { ...spec(part), scale: 1 }, cell), 1, 0, 0, -PET.base / 2);
    return {
      objects: [{ name: "Miniatura de pet", slabs, lay: { y: 0, z: 0 }, support: true, print: { layerHeight: 0.16 } }],
      warnings: area(fitting.region) - area(kept) > 1 ? [CUT] : [],
      ground: 0,
      size: { width: radius * 2 + 1.6, height: num(params, "height"), depth: radius * 2 + 1.6 },
      flat: [
        { part: "Base", color: "d", region: rr(PET.radius * 2, PET.base, 1), z0: 0, z1: 1 },
        { part: "Pelo", color: "a", region: view("body", 1.1), z0: 0, z1: 1 },
        ...parts.map(([part, name, color], i): Slab => ({ part: name, color, region: view(part, 0.7), z0: 0, z1: 1.1 + i / 10 })),
        ...paint("Nome", intersect(all, [rect(-52, -5, 52, 5)]), 2, 3, design),
      ],
    };
  },
};
