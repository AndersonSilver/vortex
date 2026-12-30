/** Comedouro: um anel pesado que levanta e segura o pote de inox. A comida nunca encosta no plástico. */
import { carved, embossed, frontOf, SKIN_OPTIONS, turned } from "./carved";
import { designRegion } from "./design";
import { feederRadius, PETS, type Spec } from "./forms";
import { area, boundsOf, intersect, offset, rect, shape, subtract, transform, type Poly, type ShapeKind } from "./geometry";
import { choice, circle, field, fitText, iconAt, num, on, paint, stroke, textAt, type BuiltObject, type Params, type Slab, type StudioModel } from "./model-kit";
import { LOBSTER } from "./models-mug";
import { bandSamples } from "./samples";
import { ORNAMENTS, ornamentArt, ornamentField, type Ornament } from "./ornaments";

const STEEL = "#C9CED6";
/** Altura em que o desenho é feito. O comedouro mais alto só ganha parede em volta. */
const HALF = 100;

/** Peixinho de lado, com 1 de largura. */
const fish = (): Poly[] => {
  const body = transform(shape("oval"), 0.8, 0, -0.1, 0);
  const tail = transform(shape("heart"), 0.5, 270, 0.36, 0);
  return offset(offset([...body, ...tail].reduce<Poly[]>((all, poly) => (all.length ? unitePair(all, [poly]) : [poly]), []), 0.02), -0.02);
};
const unitePair = (a: Poly[], b: Poly[]) => offset([...a, ...b], 0.001);

const PLATES = { none: "Sem placa", bone: "Osso", fish: "Peixe", pill: "Pílula", cloud: "Nuvem", ticket: "Etiqueta", heart: "Coração" } as const;
function plateArt(kind: string, width: number, height: number): Poly[] {
  if (kind === "none") return [];
  const base = kind === "fish" ? fish() : shape(kind as ShapeKind);
  const box = boundsOf(base)!;
  const [w, h] = [box.maxX - box.minX, box.maxY - box.minY];
  // Cada forma tem a proporção dela: estica um pouco, sem deformar.
  const tall = Math.min(height, (width * h) / w);
  const [sx, sy] = [Math.min(width / w, (tall / h) * 1.7), tall / h];
  // No peixe o nome mora no corpo: o meio dele fica no centro, e a cauda sobra para um lado.
  const [cx, cy] = [(box.minX + box.maxX) / 2 - (kind === "fish" ? w * 0.11 : 0), (box.minY + box.maxY) / 2];
  const place = ([x, y]: [number, number]): [number, number] => [(x - cx) * sx, (y - cy) * sy];
  return base.map((poly) => ({ outer: poly.outer.map(place), holes: [] }));
}

const specOf = (params: Params): Spec => ({
  style: String(params.style),
  skin: String(params.skin),
  bowl: num(params, "bowl"),
  lip: num(params, "lip"),
  height: num(params, "height"),
  feet: on(params, "feet") ? 1 : 0,
});

export const petFeeder: StudioModel = {
  label: "Comedouro com nome",
  summary: "Suporte com orelhinhas que levanta e firma o pote de inox, com o nome do pet na frente.",
  formats: null,
  usesBorder: false,
  elevation: 0.42,
  azimuth: -0.3,
  canvas: 260,
  maxNames: 3,
  presets: {
    size: 72,
    keep: () => false,
    own: bandSamples({ y: 0.5, width: 74, tall: 24, icons: [["paw", "Entre patinhas"], ["heart", "Entre corações"], ["star", "Entre estrelas"], ["crown", "Entre coroas"]] }),
  },
  defaults: {
    style: "cat", skin: "smooth", plate: "bone", ornament: "paw", bowl: 120, lip: 8, depth: 45, height: 62, plateWidth: 104, raise: 1.4, feet: true, steel: true,
    colorA: "#7CC6C3", colorC: "#F7B8C4", colorE: "#FFFFFF", colorB: "#2B2440", colorD: "#2B2440",
  },
  groups: [
    {
      label: "Bichinho",
      open: true,
      fields: [
        choice("style", "Orelhas", PETS),
        { kind: "skin", key: "skin", label: "Textura da parede", hint: "Atrás do nome a parede fica lisa.", on: "colorA", scale: 4, options: SKIN_OPTIONS },
      ],
    },
    {
      label: "Nome",
      open: true,
      fields: [
        choice("plate", "Placa atrás do nome", Object.fromEntries(Object.entries(PLATES).map(([kind, name]) => [kind, kind === "none" ? name : [name, () => plateArt(kind, 1, 0.5)]])) as Record<string, string | [string, () => Poly[]]>),
        field("plateWidth", "Largura da placa", [60, 124, 1], undefined, { when: (params) => params.plate !== "none" }),
        ornamentField("ornament", "Enfeite em volta da parede", { hint: "Um de cada lado da placa e atrás." }),
        field("raise", "Altura do relevo", [0.8, 2.4, 0.2]),
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        { kind: "color", key: "colorA", label: "Corpo", hint: "O anel inteiro." },
        { kind: "color", key: "colorC", label: "Dentro das orelhas", hint: "No cachorro, a orelha toda.", when: (params) => params.style !== "plain" },
        { kind: "color", key: "colorE", label: "Placa", hint: "O fundo do nome.", when: (params) => params.plate !== "none" },
        { kind: "color", key: "colorB", label: "Nome", hint: "As letras." },
        { kind: "color", key: "colorD", label: "Enfeite", hint: "As patinhas dos lados.", when: (params) => params.ornament !== "none" },
      ],
    },
    {
      label: "Medidas do pote",
      open: true,
      fields: [
        field("bowl", "Diâmetro por baixo da aba", [90, 140, 1], "Meça o pote logo abaixo da beirada, onde ele entra no anel."),
        field("lip", "Largura da aba", [3, 12, 0.5], "A beirada do pote, que apoia no anel."),
        field("depth", "Fundura do pote", [25, 80, 1], "O anel precisa ser mais alto que ela."),
        field("height", "Altura do comedouro", [35, 90, 1], "Mais alto alivia o pescoço. Gato e cão pequeno: 50 a 80 mm."),
        { kind: "toggle", key: "feet", label: "Lugar para pés de borracha", hint: "Quatro rebaixos de 10 mm embaixo: não anda pelo chão." },
        { kind: "toggle", key: "steel", label: "Mostrar o pote", hint: "Só na tela." },
      ],
    },
  ],
  defaultDesign: (_, text) => ({
    format: { kind: "circle", size: HALF },
    objects: [textAt(LOBSTER, text, 0, 0.5, fitText(text, 72, 24))],
    border: { enabled: false, width: 1.6 },
  }),
  printNotes: [
    "Imprime em pé, sem suporte. O pote de inox é comprado à parte: meça antes de imprimir.",
    "Preenchimento de 10% e três paredes. Para ficar mais pesado e não virar, use 25%.",
    "PETG aguenta melhor a água de todo dia. Lave o anel à mão, longe da água quente.",
    "Comida e água ficam sempre no inox: impressão em camadas junta sujeira e não serve de pote.",
  ],
  build(design, params) {
    const height = num(params, "height");
    const [bowl, lip] = [num(params, "bowl"), num(params, "lip")];
    const middle = height / 2;
    const rim = feederRadius(bowl, lip);
    // Letra e placa ficam longe da quina de cima e do chão.
    const room = height - 15;
    const zone = [rect(-rim * 0.86, -room / 2, rim * 0.86, room / 2)];
    const plate = intersect(plateArt(String(params.plate), num(params, "plateWidth"), Math.min(room, 44)), zone);
    const all = designRegion(design);
    const kept = intersect(all, plate.length ? offset(plate, -1.2) : zone);
    const warnings: string[] = [];
    if (area(all) - area(kept) > 1) warnings.push(plate.length ? "O nome passa da placa e foi cortado. Diminua a letra no editor ou aumente a placa." : "O nome passa da parede e foi cortado. Diminua a letra no editor.");
    if (num(params, "depth") > height - 3) warnings.push(`O pote tem ${num(params, "depth")} mm de fundura e bate no chão. Suba a altura para ${num(params, "depth") + 4} mm ou mais.`);
    const width = (rim + 5) * 2 + (params.style === "dog" ? 5 : 0);
    if (width > 178) warnings.push("Passa de 178 mm: não cabe na mesa das impressoras de 180 mm. Diminua o pote ou a aba.");

    const shown = plate.length ? plate : kept;
    const bounds = boundsOf(shown);
    const textured = params.skin !== "smooth";
    const spec: Spec = {
      ...specOf(params),
      clear: textured && bounds ? Math.round(Math.max(-bounds.minX, bounds.maxX) + 3) : 0,
      band: textured && bounds ? Math.round(Math.max(-bounds.minY, bounds.maxY) + 2) : 0,
    };
    const raise = num(params, "raise");
    const up = (region: Poly[]) => transform(region, 1, 0, 0, middle);
    const slabs: Slab[] = [carved("Comedouro", "a", "feeder", { ...spec, part: "body" }, { storeys: 6, cell: textured ? 1 : 1.25 })];
    if (params.style !== "plain") slabs.push(carved(params.style === "dog" ? "Orelhas" : "Dentro das orelhas", "c", "feeder", { ...specOf(params), clear: 0, band: 0, skin: "smooth", part: "inner" }, { cell: 0.7, storeys: 2, pieces: true }));
    const names = paint("Nome", kept, 0, 1, design).filter((slab) => area(slab.region) > 0.5);
    const host: Spec = { ...specOf(params), skin: "smooth", clear: 0, band: 0, part: "body" };
    const back = subtract(plate, kept);
    if (plate.length) slabs.push(embossed("Placa", "e", "feeder", host, up(back), raise));
    slabs.push(...names.map((slab) => embossed(slab.part, slab.color, "feeder", host, up(slab.region), plate.length ? raise + 1 : raise)));

    // Enfeites em volta: adesivos de relevo colados na parede, fora do nome e das orelhas do cachorro.
    const kind = String(params.ornament) as Ornament;
    const marks: { turn: number; art: Poly[] }[] = [];
    if (kind !== "none" && kind in ORNAMENTS) {
      const size = Math.min(17, room * 0.42);
      const art = kind === "line" ? stroke(circle(size), 1.6) : transform(ornamentArt(kind), size, 0, 0, 0);
      const start = bounds ? (Math.max(-bounds.minX, bounds.maxX) / rim) * 1.15 + (size * 0.75) / rim : 0.5;
      const free: [number, number][] = params.style === "dog" ? [[start, 1.36 - 24 / rim - size / 2 / rim], [1.36 + 24 / rim + size / 2 / rim, Math.PI]] : [[start, Math.PI]];
      for (const [from, to] of free) {
        if (to < from) continue;
        const count = Math.max(1, Math.round(((to - from) * rim) / (size * 1.75)));
        for (let i = 0; i <= count; i++) {
          const turn = from + ((to - from) * i) / count;
          marks.push({ turn, art });
          if (turn < Math.PI - 0.01) marks.push({ turn: -turn, art });
        }
      }
    }
    if (marks.length) {
      const wall = rim + 2.5;
      slabs.push({
        part: "Enfeite",
        color: "d",
        region: marks.flatMap(({ turn, art }, i) => transform(art, 1, i % 4 < 2 ? 10 : -10, turn * wall, middle)),
        z0: -1,
        z1: raise,
        // A parede abre para baixo: o enfeite acompanha.
        wrap: { radius: wall, profile: (z: number) => rim + 5 * (1 - (z / height) ** 2 * (3 - (2 * z) / height)) },
      });
    }

    const objects: BuiltObject[] = [{ name: "Comedouro", slabs, lay: { y: 0, z: 0 }, print: { layerHeight: 0.28 } }];
    const inside = bowl / 2 - 0.4;
    const deep = num(params, "depth");
    const steel: Slab = {
      part: "Pote de inox",
      color: STEEL as Slab["color"],
      region: [],
      z0: 0,
      z1: 1,
      shell: () => turned([[0.02, height - deep], [inside * 0.72, height - deep], [inside * 0.82, height - deep + 2], [inside * 0.95, height - deep * 0.4], [inside, height], [inside + lip - 1, height + 0.2], [inside + lip, height + 1.2], [inside + lip - 1, height + 2], [inside - 1, height + 1.6], [inside * 0.95 - 1, height - deep * 0.4], [inside * 0.82 - 1, height - deep + 3], [inside * 0.7, height - deep + 1], [0.02, height - deep + 1]]),
    };
    const down = (region: Poly[]) => transform(region, 1, 0, 0, -middle);
    const plain = { ...host };
    return {
      objects,
      warnings,
      ground: 0,
      ghosts: on(params, "steel") ? [{ name: "Pote", slabs: [steel], lay: { y: 0, z: 0 } }] : [],
      size: { width, height: height + { cat: 33, bear: 23.5, rabbit: 50, dog: 0, plain: 0 }[params.style as keyof typeof PETS], depth: (rim + 5) * 2 },
      flat: [
        { part: "Comedouro", color: "a", region: down(frontOf("feeder", { ...plain, part: "body" }, 2)), z0: 0, z1: 1 },
        ...(params.style === "plain" ? [] : [{ part: "Orelhas", color: "c", region: down(frontOf("feeder", { ...plain, part: "inner" }, 1.2)), z0: 0, z1: 1.2 } as Slab]),
        { part: "Placa", color: "e", region: back, z0: 1.2, z1: 1.5 },
        ...marks.filter(({ turn }) => Math.abs(turn) < 1.2).map(({ turn, art }): Slab => ({ part: "Enfeite", color: "d", region: transform(art, 1, 0, Math.sin(turn) * rim, 0), z0: 1.2, z1: 1.5 })),
        ...names.map((slab) => ({ ...slab, z0: 2, z1: 3 })),
      ],
    };
  },
};
