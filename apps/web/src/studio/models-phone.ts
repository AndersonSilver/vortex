/**
 * Suporte de celular em três peças: a base esculpida, o apoio das costas e o nome em pé na frente.
 * O apoio e o nome imprimem deitados e encaixam em rasgos da base, sem cola.
 *
 * Na mesa do editor o apoio fica em cima e o nome embaixo.
 */
import { carved, frontOf, SKIN_OPTIONS } from "./carved";
import { designRegion, type Design } from "./design";
import { PHONE, PHONE_PLANS, phonePlan, phoneWall, type Spec } from "./forms";
import { animalDetails, area, boundsOf, intersect, isAnimal, normalize, offset, rect, shape, subtract, transform, unite, type AnimalKind, type Point, type Poly, type ShapeKind } from "./geometry";
import { choice, circle, clean, field, fitText, num, on, paint, patternGroup, patternRegion, PATTERN_DEFAULTS, textAt, type BuiltObject, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { LOBSTER } from "./models-mug";
import { bandSamples } from "./samples";

/** Onde o apoio começa e onde fica o meio do nome, na mesa do editor. */
const SEAT = -36;
const NAME_Y = -68;
const isName = (object: { y: number }) => object.y < SEAT - 8;

const BACKS = { cat: "Gatinho", bear: "Ursinho", bunny: "Coelho", heart: "Coração", cloud: "Nuvem", arch: "Arco", circle: "Redondo", scallop: "Ondulado", star: "Estrela", house: "Casinha" } as const;

/** O apoio visto de frente, com o pé em y = 0. */
function backOutline(kind: string, width: number, tab: number): { outline: Poly[]; place: (polys: Poly[]) => Poly[]; top: number } {
  const base = shape(kind as ShapeKind);
  const box = boundsOf(base)!;
  const scale = width / (box.maxX - box.minX);
  // O meio da figura fica alto: atrás do celular, o que aparece é o topo dela.
  // Figura de ponta para baixo desce mais, para não ficar num pescoço comprido.
  const lift = Math.max(-box.minY * scale * ({ heart: 0.62, star: 0.75, cloud: 1.3 }[kind] ?? 0.93), 88 - box.maxY * scale);
  const place = (polys: Poly[]) => transform(polys, scale, 0, 0, lift);
  const body = place(base);
  const neck = [rect(-tab / 2, 0, tab / 2, lift)];
  // Onde o pé encontra a figura, uma curva no lugar da quina.
  const joined = offset(offset(unite(body, neck), 6), -6);
  return { outline: intersect(joined, [rect(-200, 0, 200, 400)]), place, top: boundsOf(body)!.maxY };
}

const planArt = (kind: string): Poly[] => {
  const radius = phonePlan(kind, 96);
  return [normalize(Array.from({ length: 180 }, (_, i): Point => [Math.sin((i / 90) * Math.PI) * radius((i / 90) * Math.PI > Math.PI ? (i / 90) * Math.PI - 2 * Math.PI : (i / 90) * Math.PI), -Math.cos((i / 90) * Math.PI) * radius((i / 90) * Math.PI > Math.PI ? (i / 90) * Math.PI - 2 * Math.PI : (i / 90) * Math.PI)]))];
};
/** Meia largura da base numa profundidade. */
const halfAt = (kind: string, width: number, y: number) => {
  const radius = phonePlan(kind, width);
  let x = 0;
  while (x < width && Math.hypot(x, y) < radius(Math.atan2(x, -y))) x += 0.5;
  return x;
};

/** Celular de mentira, só para a tela. */
export function phoneSlabs(thick: number): Slab[] {
  const [w, h] = [74, 156];
  const body = offset([rect(-w / 2 + 11, 11, w / 2 - 11, h - 11)], 11);
  const glass = offset(body, -3);
  const tile = (x: number, y: number, size: number) => offset([rect(x - size / 2 + 3, y - size / 2 + 3, x + size / 2 - 3, y + size / 2 - 3)], 3);
  const colors = ["#F87171", "#FBBF24", "#34D399", "#60A5FA", "#A78BFA", "#F472B6", "#22D3EE", "#FB923C"];
  const tiles = Array.from({ length: 16 }, (_, i) => ({ i, region: tile(-24 + (i % 4) * 16, 100 - Math.floor(i / 4) * 17, 11.5) }));
  const paintOf = (color: string, region: Poly[], z0: number, z1: number, part = "Celular"): Slab => ({ part, color: color as SlabColor, region, z0, z1 });
  return [
    paintOf("#23232C", body, 0.6, thick - 1),
    paintOf("#312E81", glass, thick - 1, thick - 0.9),
    paintOf("#4338CA", intersect(glass, circle(120, 18, 150)), thick - 0.9, thick - 0.85),
    paintOf("#6366F1", intersect(glass, circle(76, 26, 156)), thick - 0.85, thick - 0.8),
    ...tiles.map(({ i, region }) => paintOf(colors[(i * 3 + (i >> 2)) % 8], region, thick - 0.8, thick - 0.7)),
    paintOf("#0B0B12", offset([rect(-7, h - 9.4, 7, h - 9)], 1.8), thick - 0.8, thick - 0.6),
  ];
}

const specOf = (params: Params, name: number): Spec => ({
  part: "base",
  outline: String(params.outline),
  skin: String(params.skin),
  width: num(params, "width"),
  floor: num(params, "floor"),
  thick: num(params, "thick"),
  tilt: num(params, "tilt"),
  tab: num(params, "tab"),
  cable: on(params, "cable") ? 1 : 0,
  feet: on(params, "feet") ? 1 : 0,
  name,
});

export const phoneStand: StudioModel = {
  label: "Suporte de celular com nome",
  summary: "Base com passagem para o carregador, apoio em forma de bichinho e o nome em pé na frente.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.22,
  azimuth: -0.5,
  canvas: 260,
  maxNames: 4,
  presets: {
    size: 92,
    keep: (object) => !isName(object),
    own: bandSamples({ y: NAME_Y, width: 92, tall: 25, icons: [["heart", "Entre corações"], ["star", "Entre estrelas"], ["paw", "Entre patinhas"]] }),
  },
  defaults: {
    back: "cat", backWidth: 118, outline: "rounded", skin: "smooth", width: 100, tilt: 68, thick: 12, floor: 32, tab: 56, cable: true, feet: true, face: true, edge: 2.6, halo: 2.4, phone: true,
    ...PATTERN_DEFAULTS,
    colorA: "#6D4BD8", colorC: "#F4F1EA", colorD: "#F5A8BC", colorE: "#2B2440", colorB: "#FFFFFF", colorP: "#F5A8BC",
  } as Params,
  groups: [
    {
      label: "Formato",
      open: true,
      fields: [
        choice("back", "Apoio das costas", Object.fromEntries(Object.entries(BACKS).map(([kind, name]) => [kind, [name, () => shape(kind as ShapeKind)]])) as Record<string, [string, () => Poly[]]>),
        { kind: "toggle", key: "face", label: "Carinha no apoio", when: (params) => isAnimal(String(params.back) as ShapeKind) },
        choice("outline", "Base vista de cima", Object.fromEntries(Object.entries(PHONE_PLANS).map(([kind, name]) => [kind, [name, () => planArt(kind)]])) as Record<string, [string, () => Poly[]]>),
        { kind: "skin", key: "skin", label: "Textura da base", on: "colorA", scale: 4, options: SKIN_OPTIONS },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        { kind: "color", key: "colorA", label: "Base", hint: "A peça de baixo." },
        { kind: "color", key: "colorC", label: "Apoio", hint: "A placa de trás." },
        { kind: "color", key: "colorD", label: "Moldura do apoio", hint: "A borda e o lado de dentro das orelhas." },
        { kind: "color", key: "colorB", label: "Nome", hint: "As letras da frente." },
        { kind: "color", key: "colorE", label: "Contorno do nome", hint: "A chapa atrás das letras e a carinha." },
      ],
    },
    {
      label: "Celular",
      open: true,
      fields: [
        field("thick", "Espessura com capinha", [8, 20, 0.5], "Meça o celular com a capinha e some 1 mm."),
        choice("tilt", "Inclinação", { 60: "Deitado", 68: "Confortável", 75: "Em pé" }),
        { kind: "toggle", key: "cable", label: "Passagem do carregador", hint: "O plugue sobe por baixo e o fio sai por trás." },
        field("floor", "Altura do celular", [26, 48, 1], "Com 32 mm ou mais, cabe o plugue reto.", { when: (params) => on(params, "cable") }),
        { kind: "toggle", key: "phone", label: "Mostrar o celular", hint: "Só na tela. Desligue para ver o apoio." },
      ],
    },
    {
      label: "Medidas",
      open: true,
      fields: [
        field("width", "Largura da base", [84, 140, 1]),
        field("backWidth", "Largura do apoio", [84, 150, 1], "Maior que o celular, aparece mais em volta dele."),
        field("edge", "Moldura do apoio", [0, 5, 0.2], "0 tira a moldura."),
        field("halo", "Contorno do nome", [1.2, 5, 0.2]),
        { kind: "toggle", key: "feet", label: "Lugar para pés de borracha", hint: "Quatro rebaixos de 10 mm embaixo." },
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 100 }, objects: [textAt(LOBSTER, text, 0, NAME_Y, fitText(text, 92, 25))], border: { enabled: false, width: 1.6 } }),
  printNotes: [
    "Tudo imprime sem suporte: a base em pé, o apoio e o nome deitados.",
    "O apoio e o nome entram nos rasgos da base sem cola. Se ficarem soltos, um pingo de cola resolve.",
    "Preenchimento de 15% na base. Para celular pesado, use 25%, que deixa a base mais firme.",
  ],
  build(design, params) {
    const tilt = num(params, "tilt");
    const thick = num(params, "thick");
    const floor = on(params, "cable") ? num(params, "floor") : 26;
    const [width, tab] = [num(params, "width"), num(params, "tab")];
    const lean = ((90 - tilt) * Math.PI) / 180;
    const warnings: string[] = [];

    // ---- O nome ----
    const signs: Design = { ...design, objects: design.objects.filter(isName) };
    const words = designRegion(signs);
    const box = boundsOf(words);
    const halo = num(params, "halo");
    const groove = (phoneWall(thick, lean) - PHONE.depth) / 2 + 1;
    const objects: BuiltObject[] = [];
    let [bar, sill] = [0, 0];
    const signSlabs: Slab[] = [];
    if (box) {
      const free = halfAt(String(params.outline), width, groove - 6) * 2 - 8;
      bar = Math.min(Math.round(box.maxX - box.minX), Math.floor(free));
      const center = (box.minX + box.maxX) / 2;
      if (box.maxX - box.minX > width + 14) warnings.push("O nome é bem mais largo que a base. Diminua a letra no editor ou alargue a base.");
      if (Math.abs(center) > 3) warnings.push("O nome está fora do centro: ele encaixa no meio da base.");
      sill = box.minY - 1.6;
      // Junta as letras e o acento numa chapa só.
      const contour = offset(offset(words, halo + 2), -2);
      const plate = unite(subtract(contour, [rect(-300, sill - 60, 300, sill)]), [rect(center - bar / 2, sill, center + bar / 2, box.minY + 2.5)]);
      const tenon = [rect(center - bar / 2, sill - PHONE.nameSink + 0.3, center + bar / 2, sill + 0.01)];
      const whole = unite(plate, tenon);
      signSlabs.push(
        ...clean([
          { part: "Contorno", color: "e", region: offset(whole, -0.25), z0: 0, z1: 0.4 },
          { part: "Contorno", color: "e", region: whole, z0: 0.4, z1: PHONE.name - 0.2 },
          ...paint("Nome", words, PHONE.name - 0.2, PHONE.name + 1, signs),
        ]),
      );
      const seated = (region: Poly[]) => transform(region, 1, 0, -center, PHONE.step - sill);
      objects.push({ name: "Nome", shiftZ: -groove - (PHONE.name - 0.2) / 2, slabs: signSlabs.map((slab) => ({ ...slab, region: seated(slab.region) })) });
    }

    // ---- O apoio ----
    const kind = String(params.back);
    const { outline, place, top } = backOutline(kind, num(params, "backWidth"), tab);
    const notch = on(params, "cable") ? [rect(-10, -40, 10, 2)] : [];
    const foot = subtract([rect(-tab / 2, -PHONE.slot + 0.4, tab / 2, 0.01)], notch);
    const board = unite(subtract(outline, notch), foot);
    const edge = num(params, "edge");
    const art: Design = { ...design, objects: design.objects.filter((object) => !isName(object)) };
    const lowered = (region: Poly[]) => transform(region, 1, 0, 0, -SEAT);
    // Perto do pé fica liso: é a parte que entra na base.
    const clear = [rect(-200, PHONE.lip + 3, 200, 400)];
    const face = intersect(offset(outline, -edge), clear);
    const drawn = intersect(lowered(designRegion(art)), offset(face, -0.6));
    if (area(designRegion(art)) - area(drawn) > 1) warnings.push("Parte do desenho passa do apoio e foi cortada. Diminua ou mude de lugar no editor.");
    const details = on(params, "face") && isAnimal(kind as ShapeKind) ? animalDetails(kind as AnimalKind) : null;
    const inner = details ? intersect(place(details.inner), face) : [];
    const traits = details ? subtract(intersect(place(details.face), face), offset(drawn, 0.6)) : [];
    const print = patternRegion(subtract(face, unite(offset(unite(traits, drawn), 1), offset(inner, 0.6))), params, []);
    const T = PHONE.panel;
    const above = unite(unite(drawn, traits), inner);
    const boardSlabs = clean([
      { part: "Apoio", color: "c", region: offset(board, -0.25), z0: 0, z1: 0.4 },
      { part: "Apoio", color: "c", region: board, z0: 0.4, z1: T - 0.6 },
      { part: "Apoio", color: "c", region: subtract(board, unite(above, print)), z0: T - 0.6, z1: T },
      { part: "Moldura", color: "d", region: inner, z0: T - 0.6, z1: T },
      { part: "Carinha", color: "e", region: traits, z0: T - 0.6, z1: T },
      { part: "Estampa", color: "p", region: print, z0: T - 0.6, z1: T },
      ...paint("Desenho", drawn, T - 0.6, T, { ...art, objects: art.objects.map((object) => ({ ...object, y: object.y - SEAT })) }),
      ...(edge > 0 ? [{ part: "Moldura", color: "d" as SlabColor, region: intersect(subtract(outline, offset(outline, -edge)), clear), z0: T, z1: T + 1 }] : []),
    ]);
    const raise = (slab: Slab): Slab => ({ ...slab, region: transform(slab.region, 1, 0, 0, floor) });
    const swing = { y: floor, z: T, degrees: 90 - tilt };
    const seat = { swing, shiftZ: -PHONE.back - T };
    objects.push({ name: "Apoio", ...seat, slabs: boardSlabs.map(raise) });

    // ---- A base ----
    const spec = specOf({ ...params, floor }, bar);
    objects.unshift({ name: "Base", slabs: [carved("Base", "a", "phone_base", spec, { storeys: 6 })], lay: { y: 0, z: 0 } });

    const down = (slab: Slab): Slab => ({ ...slab, region: transform(slab.region, 1, 0, 0, SEAT) });
    const front = transform(frontOf("phone_base", { ...spec, skin: "smooth", name: 0 }, 2), 1, 0, 0, (box ? sill : NAME_Y - 12) - PHONE.step);
    return {
      objects,
      warnings,
      ground: 0,
      ghosts: on(params, "phone") ? [{ name: "Celular", swing: { ...swing, z: 0 }, shiftZ: -PHONE.back, slabs: phoneSlabs(thick - 1.5).map(raise) }] : [],
      size: { width: Math.max(width, num(params, "backWidth")), height: floor + top * Math.cos(lean), depth: Math.max(PHONE.depth * 2, PHONE.depth + PHONE.back + top * Math.sin(lean)) },
      flat: [
        { part: "Base", color: "a", region: front, z0: 0, z1: 0.5 },
        ...boardSlabs.filter((slab) => slab.z1 >= T - 0.61).map(down).map((slab) => ({ ...slab, z0: slab.z0 - 3, z1: slab.z1 - 3 })),
        ...signSlabs.map((slab) => ({ ...slab, z0: slab.z0 + 4, z1: slab.z1 + 4 })),
      ],
    };
  },
};
