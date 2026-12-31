/** Porta-lata: luva com textura, escudo e nome. A forma está no forms-figures.ts. */
import { coreOf, GLUE, glued, isApart, SAVINGS, together } from "./apart";
import { rr } from "./bits";
import { carved, SKIN_OPTIONS } from "./carved";
import type { CrestSpot } from "./crests";
import { designRegion, type Design } from "./design";
import type { Spec } from "./forms";
import { area, boundsOf, intersect, offset, rect, subtract, transform, type Poly } from "./geometry";
import { choice, circle, clean, field, fitText, iconAt, num, on, paint, textAt, type Params, type BuiltObject, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { ANTON, LOBSTER } from "./models-mug";
import { teamField } from "./models-teams";

export const CUT = "Parte do desenho passa da peça e foi cortada. Diminua ou mude de lugar no editor.";
const lifted = (design: Design, y: number): Design => ({ ...design, objects: design.objects.map((object) => ({ ...object, y: object.y + y })) });
/** Desenho enrolado numa parede redonda. `y` é a altura em que fica o meio dele. */
const wrapped = (part: string, region: Poly[], design: Design, radius: number, y: number, height: number): Slab[] =>
  paint(part, transform(region, 1, 0, 0, y), -0.3, height, lifted(design, y)).map((slab): Slab => ({ ...slab, wrap: { radius } }));

// ---- Porta-lata ----

/** Diâmetro do corpo e altura da lata; `sleeve` é até onde a luva sobe. */
export const CANS = {
  can350: { label: "Lata 350 ml", across: 66.2, tall: 122, sleeve: 100 },
  can473: { label: "Latão 473 ml", across: 66.2, tall: 157, sleeve: 126 },
  slim: { label: "Lata fina 269 ml", across: 57.6, tall: 130, sleeve: 106 },
  longneck: { label: "Long neck", across: 61, tall: 226, sleeve: 118 },
} as const;
export const canOf = (params: Params) => CANS[params.can as keyof typeof CANS] ?? CANS.can350;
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
    can: "can350", fit: 0.8, wall: 3.2, skin: "honeycomb", handle: false, bands: true, raise: 1.2, tall: 0, ghost: true, team: "", build: "apart", firm: false,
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
    SAVINGS,
    {
      label: "Parede",
      open: true,
      fields: [
        { kind: "skin", key: "skin", label: "Textura", hint: "Atrás do desenho fica liso.", on: "colorA", scale: 4, options: SKIN_OPTIONS },
        { kind: "toggle", key: "bands", label: "Aros em cima e embaixo" },
        field("wall", "Parede", [2.4, 5, 0.2], "Mais grossa segura mais o gelado."),
        field("raise", "Altura do relevo", [0.6, 2, 0.2], undefined, { when: together }),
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
    "O arquivo já vai com o miolo leve, que gasta pouco. Não precisa mexer no preenchimento.",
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
    // Os aros já tomam a camada inteira. Só o desenho trocaria de cor em toda camada: colado, não troca.
    const apart = isApart(params);
    const at = (region: Poly[]) => transform(region, 1, 0, 0, middle);
    const labels = apart && area(kept) > 0.5
      ? [glued({ name: "Etiqueta", base: "a", drawn: at(kept), inks: paint("Desenho", kept, 0, 1, design).map(({ color, region }) => ({ color, region: at(region) })), wall: () => radius, back: false, quiet: true })]
      : [];
    if (apart) slabs.push(...labels.map(({ socket }) => socket));
    else slabs.push(...wrapped("Desenho", kept, design, radius, middle, num(params, "raise")));
    const body = rr(radius * 2, height, 3);
    const shown: Slab[] = [{ part: "Corpo", color: "a", region: transform(body, 1, 0, 0, height / 2 - middle), z0: 0, z1: 1 }, ...paint("Desenho", kept, 1, 2, design)];
    return {
      objects: [
        { name: "Porta-lata", slabs: clean(slabs.filter((slab) => !slab.shell)).concat(slabs.filter((slab) => slab.shell)), lay: { y: 0, z: 0 }, print: { layerHeight: 0.2, core: coreOf(params), ...(apart ? { bare: on(params, "bands") } : { purgeInside: true }) } },
        ...labels.map(({ flat }): BuiltObject => ({ ...flat, tray: "etiqueta", print: { layerHeight: 0.2 } })),
      ],
      ghosts: [...labels.map(({ worn }) => worn), ...(on(params, "ghost") ? [{ name: "Lata", lay: { y: 0, z: 0 }, slabs: tin(params.can === "longneck", can.across / 2, can.tall) }] : [])],
      ...(labels.length ? { notes: [GLUE] } : {}),
      warnings: area(all) - area(kept) > 1 ? [CUT] : [],
      ground: 0,
      size: { width: radius * 2 + 2 + (on(params, "handle") ? 33 : 0), height, depth: radius * 2 + 2 },
      flat: shown,
      // Sem a lata, que vista de cima cobriria o desenho.
      thumb: shown,
    };
  },
};

/** A lata ou a garrafa, só na tela. */
export function tin(bottle: boolean, r: number, tall: number): Slab[] {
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
