/** Peças de parede: número de casa, porta-chaves com ganchos de encaixe e relógio. */
import { crestObjects, teamCrest, type CrestSpot } from "./crests";
import { designRegion, objectOutline, type Design, type DesignObject, type DesignPreset } from "./design";
import { area, boundsOf, intersect, normalize, offset, rect, strokeLines, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, field, fitText, iconAt, INLAY, num, NUMBER_FONT, on, paint, patternGroup, patternHeightField, patternRegion, PATTERN_DEFAULTS, stroke, textAt, type BuiltObject, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { ANTON, LOBSTER, TEAMS } from "./models-mug";
import { coasterOutline, FACES, fieldChoice, fieldMarks, OUTLINES, teamField, type FieldKind } from "./models-teams";
import { ornamentField, ornamentRing, type Ornament } from "./ornaments";
import { edgeAt, hangCuts, hangField, plateField, plateOutline, plateSlabs } from "./plates";

const SLAB_FONT = { name: "Alfa Slab One", url: "/fonts/personalizados/AlfaSlabOne-Regular.ttf" };
const noBorder = { enabled: false, width: 1.6 };
const CUT = "Parte do desenho passa da placa e foi cortada. Diminua ou mude de lugar no editor.";
const isCrest = (object: DesignObject) => object.kind === "image";

// ---- Número de casa ----

/** Uma linha é "grande" quando vira o número: ganha contorno e relevo mais alto. */
const BIG = 26;

const FRAMES = { none: "Sem moldura", single: "Uma linha", double: "Duas linhas", ornate: "Com enfeites" } as const;

const signLines = (line: string, above: boolean): DesignPreset => ({
  key: `${line}${above}`,
  label: line.charAt(0) + line.slice(1).toLowerCase(),
  objects: ({ text }) => [textAt(SLAB_FONT, text, 0, above ? -10 : 10, fitText(text, 128, 55)), textAt(ANTON, line, 0, above ? 32 : -31.5, fitText(line, 116, 12))],
});

export const houseNumber: StudioModel = {
  label: "Número de casa",
  summary: "Placa para a fachada com o número grande em relevo, a rua ou o nome da família e furos para parafuso.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.12,
  azimuth: -0.38,
  canvas: 270,
  presets: {
    size: 130,
    keep: () => false,
    own: [
      signLines("RUA DAS FLORES", false),
      signLines("FAMÍLIA SOUZA", true),
      signLines("CASA DOS AVÓS", false),
      signLines("SEJA BEM-VINDO", true),
      { key: "alone", label: "Só o número", objects: ({ text }) => [textAt(SLAB_FONT, text, 0, 0, fitText(text, 136, 72))] },
      { key: "heart", label: "Com coração", objects: ({ text }) => [textAt(SLAB_FONT, text, 0, -9, fitText(text, 128, 54)), iconAt("heart", 0, 34, 13), iconAt("leaf", -14, 33, 8, 62), iconAt("leaf", 14, 33, 8, -62)] },
      { key: "dog", label: "Cuidado com o cão", objects: ({ text }) => [textAt(SLAB_FONT, text, 0, 9, fitText(text, 128, 54)), textAt(ANTON, "CUIDADO COM O CÃO", 0, -34, 10), iconAt("paw", -56, -34, 10, 14), iconAt("paw", 56, -34, 10, -14)] },
    ],
  },
  defaults: {
    plate: "colonial", width: 170, height: 110, depth: 4, frame: "double", ornament: "heart", ornamentSize: 8, relief: 2.4, halo: 2.4, low: 1.2,
    hang: "front", screws: "sides", caps: true, spacers: false,
    ...PATTERN_DEFAULTS,
    colorA: "#20304A", colorB: "#F6F1E4", colorC: "#D4A537", colorE: "#D4A537",
  } as Params,
  groups: [
    {
      label: "Placa",
      open: true,
      fields: [
        plateField(["colonial", "rounded", "ticket", "arch", "oval", "house", "cloud", "arrow"], [170, 110]),
        choice("frame", "Moldura", FRAMES),
        ornamentField("ornament", "Enfeite da moldura", { when: (params) => params.frame === "ornate" }),
        field("ornamentSize", "Tamanho do enfeite", [5, 14, 0.5], undefined, { when: (params) => params.frame === "ornate" }),
        field("width", "Largura", [110, 250, 1], "Mesa de 180 mm imprime até uns 175."),
        field("height", "Altura", [70, 250, 1]),
        field("depth", "Espessura", [3, 8, 0.2]),
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        { kind: "color", key: "colorA", label: "Placa", hint: "O fundo inteiro." },
        { kind: "color", key: "colorB", label: "Número e letras", hint: "Contraste forte com o fundo se lê da rua." },
        { kind: "color", key: "colorE", label: "Contorno do número", hint: "A camada entre o número e a placa.", when: (params) => num(params, "halo") > 0 },
        { kind: "color", key: "colorC", label: "Moldura", hint: "As linhas, os enfeites e as tampinhas dos parafusos." },
      ],
    },
    {
      label: "Relevo",
      open: true,
      fields: [
        field("relief", "Altura do número", [0.8, 8, 0.2], "Mais alto faz sombra e se lê de longe."),
        field("low", "Altura das letras pequenas", [0.6, 3, 0.2]),
        field("halo", "Contorno do número", [0, 5, 0.2], "0 tira o contorno."),
      ],
    },
    {
      label: "Na parede",
      open: true,
      fields: [
        hangField(),
        choice("screws", "Lugar dos furos", { sides: "Dos lados", corners: "Nos cantos" }, { when: (params) => params.hang !== "none" }),
        { kind: "toggle", key: "caps", label: "Tampinhas para os parafusos", hint: "Escondem a cabeça. Prendem com um pingo de cola.", when: (params) => params.hang === "front" },
        { kind: "toggle", key: "spacers", label: "Afastadores", hint: "Tubinhos de 10 mm que deixam a placa flutuando na parede.", when: (params) => params.hang === "front" },
      ],
    },
    patternGroup([patternHeightField]),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "square", size: 170 }, objects: [textAt(SLAB_FONT, text, 0, 10, fitText(text, 128, 55)), textAt(ANTON, "RUA DAS FLORES", 0, -31.5, 12)], border: noBorder }),
  printNotes: [
    "Para ficar ao sol e na chuva, imprima em PETG ou ASA. PLA entorta e desbota.",
    "Quatro paredes e 25% de preenchimento seguram o aperto dos parafusos.",
    "Aperte o parafuso até encostar, sem forçar: a placa trinca antes da parede.",
    "Não precisa de suporte.",
  ],
  build(design, params) {
    const [width, height, depth] = [num(params, "width"), num(params, "height"), num(params, "depth")];
    const outline = plateOutline(String(params.plate), width, height);
    const box = boundsOf(outline)!;
    const frame = String(params.frame);
    // Os furos ficam para dentro da moldura.
    const edge = frame === "none" ? 9 : frame === "ornate" ? 11 + num(params, "ornamentSize") : 14;
    const inset = offset(outline, -edge);
    const middle = params.plate === "house" ? -height * 0.17 : params.plate === "arch" ? -height * 0.1 : 0;
    const corner = (x: -1 | 1, y: -1 | 1): Point => {
      let best: Point = [0, 0];
      let far = -Infinity;
      for (const { outer } of inset) for (const [px, py] of outer) if (px * x + py * y > far) [best, far] = [[px, py], px * x + py * y];
      return best;
    };
    const spots: Point[] =
      params.screws === "corners" ? [corner(-1, 1), corner(1, 1), corner(-1, -1), corner(1, -1)] : [[edgeAt(inset, middle, -1), middle], [edgeAt(inset, middle, 1), middle]];
    const cuts = hangCuts(params, params.hang === "hidden" ? spots.map(([x, y]): Point => [x, y + 4]) : spots, depth);
    const holes = params.hang === "front" ? spots.flatMap(([x, y]) => circle(11.6, x, y)) : [];
    const free = subtract(offset(outline, -1.2), holes);

    const lines =
      frame === "none"
        ? []
        : frame === "ornate"
          ? unite(ornamentRing(String(params.ornament) as Ornament, offset(outline, -4 - num(params, "ornamentSize") / 2), num(params, "ornamentSize"), subtract(offset(outline, -1.6), offset(holes, 1))), [])
          : unite(subtract(offset(outline, -3.2), offset(outline, -5.4)), frame === "double" ? subtract(offset(outline, -7), offset(outline, -8)) : []);

    // O desenho é feito numa placa de 170 × 110 e vai para o meio da área livre da que foi pedida.
    const roof = params.plate === "house" ? height * 0.3 : params.plate === "arch" ? height * 0.12 : 0;
    const grow = Math.min(width / 170, (height - roof) / 104);
    const place = (region: Poly[]) => transform(region, grow, 0, 0, -roof / 2);
    const original = design;
    design = { ...original, objects: original.objects.map((object) => scaled(object, grow, 0, -roof / 2)) };
    const drawn = designRegion(design);
    const kept = intersect(drawn, free);
    const big = intersect(place(designRegion({ ...original, objects: original.objects.filter((object) => object.size >= BIG) })), free);
    const halo = num(params, "halo") > 0 && big.length ? intersect(offset(big, num(params, "halo")), free) : [];
    const small = subtract(kept, big);
    const rim = subtract(intersect(lines, free), offset(unite(kept, halo), 1));
    const inner = frame === "none" ? offset(outline, -2.4) : offset(outline, frame === "ornate" ? -7 - num(params, "ornamentSize") : -10);
    const print = patternRegion(subtract(inner, [...offset(holes, 1), ...offset(halo, 1)]), params, kept);
    const [low, relief] = [num(params, "low"), num(params, "relief")];
    const base = halo.length ? 1 : 0;
    const face: Slab[] = [
      { part: "Moldura", color: "c", region: rim, z0: depth, z1: depth + 1.4 },
      { part: "Estampa", color: "p", region: print, z0: depth, z1: depth + num(params, "patternHeight") },
      { part: "Contorno", color: "e", region: halo, z0: depth, z1: depth + 1 },
      ...paint("Letras", small, depth, depth + low, design),
      ...paint("Número", big, depth + base, depth + base + relief, design),
    ];
    const objects: BuiltObject[] = [{ name: "Placa", slabs: clean([...plateSlabs("Placa", "a", outline, depth, cuts), ...face]) }];
    if (params.hang === "front") {
      if (on(params, "caps")) {
        spots.forEach(([x, y], i) =>
          objects.push({
            name: `Tampinha ${i + 1}`,
            shiftZ: depth,
            slabs: clean([
              { part: "Tampinha", color: "c", region: circle(11, x, y), z0: 0, z1: 1 },
              { part: "Tampinha", color: "c", region: circle(10.2, x, y), z0: 1, z1: 1.4 },
              { part: "Tampinha", color: "c", region: circle(8.6, x, y), z0: 1.4, z1: 1.8 },
            ]),
          }),
        );
      }
      if (on(params, "spacers")) {
        spots.forEach(([x, y], i) => objects.push({ name: `Afastador ${i + 1}`, shiftZ: -10, slabs: clean([{ part: "Afastador", color: "a", region: subtract(circle(12, x, y), circle(4.8, x, y)), z0: 0, z1: 10 }]) }));
      }
    }
    const warnings: string[] = [];
    if (area(drawn) - area(kept) > 2) warnings.push(CUT);
    if (!big.length && drawn.length) warnings.push("Nenhuma linha tem tamanho de número. Aumente a letra do número no editor.");
    const back = (slab: Slab): Slab => ({ ...slab, region: transform(slab.region, 1 / grow, 0, 0, roof / 2 / grow) });
    return { objects, warnings, ground: box.minY, flat: [...objects[0].slabs.map(back), ...objects.filter(({ name }) => name.startsWith("Tampinha")).flatMap((cap) => cap.slabs.map(back)).map((slab) => ({ ...slab, z0: slab.z0 + depth, z1: slab.z1 + depth }))] };
  },
};

/** Um objeto do desenho em outro lugar e tamanho. */
const scaled = (object: DesignObject, grow: number, x: number, y: number): DesignObject => ({
  ...object,
  x: object.x * grow + x,
  y: object.y * grow + y,
  size: object.size * grow,
  ...("arc" in object && object.arc ? { arc: object.arc * grow } : {}),
});

// ---- Porta-chaves ----

/** O desenho é feito para uma placa destas medidas e acompanha as pedidas. */
const HOLDER = { width: 172 };
const HOOKS = { curve: "Gancho", ball: "Pino com bolinha", double: "Gancho duplo", peg: "Pino inclinado" } as const;
/** Espessura do gancho, que imprime deitado: as camadas correm no sentido da força. */
export const HOOK_WIDE = 7;
/** Meia altura do que atravessa a placa e da aba que fica atrás dela. */
export const TANG = { half: 5.5, flange: 9, thick: 2 };

/** Gancho visto de lado: x sai da parede, y sobe. A placa ocupa de 0 a `depth`. */
export function hookSide(kind: string, depth: number): Poly[] {
  const root = depth + 0.2;
  const arm = (dots: Point[], width: number) => strokeLines([dots], width);
  const curve = (reach: number, drop: number, rise: number, from: Point): Point[] =>
    Array.from({ length: 25 }, (_, i) => {
      const t = i / 24;
      // Desce reto, faz a curva embaixo e sobe na ponta.
      const a = Math.PI * (1 + t);
      return [from[0] + reach / 2 + (Math.cos(a) * reach) / 2, from[1] - drop + Math.sin(a) * (reach / 2) + (t > 0.5 ? rise * ((t - 0.5) * 2) ** 2 : 0)] as Point;
    });
  const tang = [rect(TANG.thick - 0.1, -TANG.half, root + 1.6, TANG.half), rect(0, -TANG.flange, TANG.thick, TANG.flange)];
  const shapes: Record<string, () => Poly[]> = {
    curve: () => [...arm([[root + 3, 2.6], ...curve(17, 9, 5, [root + 3, 0])], 6), ...circle(7.6, root + 20, -4)],
    ball: () => [...arm([[root, 0], [root + 19, 4]], 7), ...circle(12, root + 22, 5)],
    double: () => [...arm([[root + 3, 0], ...curve(14, 12, 4, [root + 3, 0])], 5.6), ...circle(7, root + 17, -8), ...arm([[root + 1, 2.4], [root + 13, 8], [root + 17, 14]], 5.6), ...circle(7, root + 17.4, 14.6)],
    peg: () => [...arm([[root, -1], [root + 20, 9]], 7.6)],
  };
  const front = (shapes[kind] ?? shapes.curve)();
  const whole = unite(tang, front);
  // Curva onde o braço encontra a chapa de trás; dentro da placa a medida é a do rasgo.
  const soft = offset(offset(whole, 1.6), -1.6);
  return unite(intersect(whole, [rect(-1, -40, root, 40)]), intersect(soft, [rect(root - 0.01, -60, 80, 60)]));
}

const HOLDER_CREST: CrestSpot = { xs: [-60], y: 11, width: 33, height: 34, inside: (object) => object.kind !== "text" && object.x < -30 };
const beside = (icon: string, label: string): DesignPreset => ({ key: icon, label, objects: ({ font, text }) => [iconAt(icon, -61, 11, 27), textAt(font, text, 17, 11, fitText(text, 132, 30))] });
const familyLine = (line: string): DesignPreset => ({
  key: line,
  label: line.charAt(0) + line.slice(1).toLowerCase(),
  objects: ({ font, text }) => [iconAt("house", -61, 11, 27), textAt(ANTON, line, 17, 25, fitText(line, 92, 8)), textAt(font, text, 17, 6, fitText(text, 132, 24))],
});

export const keyHolder: StudioModel = {
  label: "Porta-chaves de parede",
  summary: "Placa com o nome da família e ganchos que entram por trás, com escudo de time, bichinho ou figura do lado.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.14,
  azimuth: -0.5,
  canvas: 270,
  crest: HOLDER_CREST,
  presets: {
    size: 172,
    keep: () => false,
    own: [
      beside("house", "Casinha e nome"),
      beside("heart", "Coração e nome"),
      beside("paw", "Patinha e nome"),
      familyLine("FAMÍLIA"),
      familyLine("LAR DOCE LAR"),
      { key: "alone", label: "Só o nome", objects: ({ font, text }) => [textAt(font, text, 0, 11, fitText(text, 148, 34))] },
    ],
  },
  defaults: {
    plate: "house", width: HOLDER.width, height: 104, depth: 5, count: 5, hook: "curve", rosette: "beads", frame: "single", relief: 1.4, halo: 1.6, clearance: 0.15, hang: "hidden", keys: true,
    ...PATTERN_DEFAULTS,
    team: "",
    colorA: "#F3E7D3", colorB: "#7A3B2E", colorC: "#C4614A", colorD: "#5B3A2A", colorE: "#FFFFFF",
  } as Params,
  groups: [
    {
      label: "Placa",
      open: true,
      fields: [
        plateField(["house", "colonial", "rounded", "ticket", "arch", "cloud", "key", "oval"], [172, 100]),
        field("width", "Largura", [110, 250, 1], "Mesa de 180 mm imprime até uns 175."),
        field("height", "Altura", [64, 160, 1]),
        field("depth", "Espessura", [4, 8, 0.2]),
        choice("frame", "Moldura", { none: "Sem moldura", single: "Uma linha", double: "Duas linhas" }),
      ],
    },
    {
      label: "Ganchos",
      open: true,
      fields: [
        field("count", "Quantos ganchos", [2, 8, 1], undefined, { unit: "" }),
        choice("hook", "Tipo de gancho", Object.fromEntries(Object.entries(HOOKS).map(([kind, name]) => [kind, [name, () => transform(hookSide(kind, 5), 1, 0, -14, 0)]])) as Record<string, [string, () => Poly[]]>),
        ornamentField("rosette", "Enfeite atrás do gancho"),
        field("clearance", "Folga do encaixe", [0.05, 0.4, 0.05], "Gancho que não entra pede mais; solto demais, menos."),
        { kind: "toggle", key: "keys", label: "Mostrar chaves", hint: "Só na tela." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        teamField,
        { kind: "color", key: "colorA", label: "Placa", hint: "O fundo." },
        { kind: "color", key: "colorB", label: "Nome e figura", hint: "O relevo." },
        { kind: "color", key: "colorE", label: "Contorno do nome", hint: "Separa o nome do fundo e da estampa.", when: (params) => num(params, "halo") > 0 },
        { kind: "color", key: "colorC", label: "Moldura e enfeites", hint: "A linha em volta e atrás dos ganchos." },
        { kind: "color", key: "colorD", label: "Ganchos", hint: "Imprimem à parte, numa cor só." },
      ],
    },
    {
      label: "Relevo e parede",
      open: true,
      fields: [field("relief", "Altura do nome", [0.6, 4, 0.2]), field("halo", "Contorno do nome", [0, 4, 0.2]), hangField()],
    },
    patternGroup([patternHeightField]),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "square", size: 172 }, objects: [iconAt("heart", -61, 11, 27), textAt(LOBSTER, text, 17, 11, fitText(text, 132, 30))], border: noBorder }),
  printNotes: [
    "Os ganchos imprimem deitados: a força da chave puxa ao longo das camadas, não entre elas.",
    "Encaixe cada gancho por trás da placa antes de prender na parede. A aba de trás impede que ele saia; uma gota de cola tira a folga.",
    "Quatro paredes nos ganchos. PETG aguenta mais que PLA perto de porta com sol.",
    "Não precisa de suporte.",
  ],
  build(design, params) {
    const [width, height, depth] = [num(params, "width"), num(params, "height"), num(params, "depth")];
    const kind = String(params.plate);
    const outline = plateOutline(kind, width, height);
    const box = boundsOf(outline)!;
    const key = kind === "key";
    // A fileira acompanha a beirada de baixo mais alta: na placa ondulada, os lados sobem.
    const floorAt = (x: number) => boundsOf(intersect(outline, [rect(x - 0.5, -400, x + 0.5, 0)]))?.minY ?? box.minY;
    const row = key ? -height * 0.13 : Math.max(...[-0.4, 0, 0.4].map((t) => floorAt(t * width))) + (params.frame === "none" ? 17 : 20);
    const roof = kind === "house" ? height * 0.24 : kind === "arch" || kind === "colonial" ? height * 0.08 : kind === "cloud" ? height * 0.2 : 0;
    const high = key ? 0 : box.maxY - (kind === "colonial" ? Math.min(height * 0.17, width * 0.1) : roof) - 12;
    const reach = key ? [-width / 2 + height * 0.86, width / 2 - 12] : [edgeAt(offset(outline, -10), high - 4, -1) + 6, edgeAt(offset(outline, -10), high - 4, 1) - 6];
    const holesAt: Point[] = reach.map((x) => [x, high]);
    // O desenho, que ocupa uns 164 × 32 mm, vai para o meio do que sobra em cima dos ganchos.
    const fits = () => {
      if (key) {
        // A figura cai na roda da chave e o nome, na haste.
        const [bow, bar] = [-width / 2 + height * 0.57, height / 2];
        const grow = Math.min((bar - bow) / 78, (height * 0.3 - 3) / 15, ((width - height) / 2 - 7) / 62);
        return { grow, x: bar - 17 * grow, middle: height * 0.14 };
      }
      const middle = (row + 9 + box.maxY - roof - 5) / 2;
      const inside = offset(outline, params.frame === "none" ? -3 : -6);
      for (let grow = Math.min(width / HOLDER.width, (box.maxY - roof - 5 - row - 9) / 33); ; grow *= 0.96) {
        const levels = [-14, 0, 14].map((y) => middle + y * grow);
        const [left, right] = [Math.max(...levels.map((y) => edgeAt(inside, y, -1))), Math.min(...levels.map((y) => edgeAt(inside, y, 1)))].map((x, i) => (params.hang === "front" ? (i ? Math.min(x, holesAt[1][0] - 7) : Math.max(x, holesAt[0][0] + 7)) : x));
        if (grow < 0.4 || right - left > 164 * grow) return { grow, x: (left + right) / 2 - 2 * grow, middle };
      }
    };
    const { grow, x: aside, middle } = fits();

    const count = Math.round(num(params, "count"));
    const [from, to] = key ? [height * 0.92 - width / 2 + 6, width / 2 - 10] : [edgeAt(outline, row, -1) + 16, edgeAt(outline, row, 1) - 16];
    const hooks = Array.from({ length: count }, (_, i): Point => [count === 1 ? (from + to) / 2 : from + ((to - from) * i) / (count - 1), row]);
    const loose = num(params, "clearance");
    const slots = hooks.map(([x, y]) => rect(x - HOOK_WIDE / 2 - loose, y - TANG.half - loose, x + HOOK_WIDE / 2 + loose, y + TANG.half + loose));
    const pockets = hooks.map(([x, y]) => rect(x - HOOK_WIDE / 2 - loose, y - TANG.flange - 0.3, x + HOOK_WIDE / 2 + loose, y + TANG.flange + 0.3));
    const cuts = [...hangCuts(params, holesAt, depth), { region: slots, from: 0, to: depth }, { region: pockets, from: 0, to: TANG.thick + 0.1 }];

    const screws = params.hang === "front" ? holesAt.flatMap(([x, y]) => circle(11, x, y)) : [];
    const free = subtract(offset(outline, -1.2), [...offset(slots, 0.8), ...screws]);
    // Na chave, a figura do lado do nome vai para o meio da roda, maior que no resto das placas.
    const inBow = (object: DesignObject) => key && object.kind !== "text" && object.x < -30;
    const placed: Design = {
      ...design,
      objects: design.objects.map((object) =>
        inBow(object) ? scaled(object, height / 80, -width / 2 + height * 0.6 + (61 * height) / 80, (-11 * height) / 80) : scaled(object, grow, aside, middle - 11 * grow),
      ),
    };
    const drawn = designRegion(placed);
    const kept = intersect(drawn, free);
    const halo = num(params, "halo") > 0 ? intersect(offset(kept, num(params, "halo")), free) : [];
    const framed = params.frame !== "none";
    const lines = framed ? unite(stroke(offset(outline, -4), 1.8), params.frame === "double" ? stroke(offset(outline, -7), 0.9) : []) : [];
    const discs = params.rosette === "none" ? [] : hooks.flatMap(([x, y]) => ornamentRing(String(params.rosette) as Ornament, circle(20, x, y), 5.2, subtract(offset(outline, framed ? -5.4 : -1.6), offset(slots, 0.8))));
    const rim = subtract(intersect(lines, free), offset(unite(halo, kept), 0.8));
    const trims = subtract(unite(rim, subtract(discs, offset(lines, 0.6))), offset(unite(halo, kept), 0.8));
    const print = patternRegion(subtract(offset(outline, framed ? -8.6 : -2.4), [...offset(slots, 3), ...offset(discs, 1), ...offset(screws, 1), ...offset(halo, 0.8)]), params, kept);
    const base = halo.length ? 0.8 : 0;
    const face = clean([
      { part: "Moldura", color: "c", region: trims, z0: depth, z1: depth + 1 },
      { part: "Estampa", color: "p", region: print, z0: depth, z1: depth + num(params, "patternHeight") },
      { part: "Contorno", color: "e", region: halo, z0: depth, z1: depth + 0.8 },
      ...paint("Nome", kept, depth + base, depth + base + num(params, "relief"), placed),
    ]);
    const slabs = [...clean(plateSlabs("Placa", "a", outline, depth, cuts)), ...face];
    const side = hookSide(String(params.hook), depth);
    const objects: BuiltObject[] = [
      { name: "Placa", slabs },
      ...hooks.map(([x, y], i): BuiltObject => ({
        name: `Gancho ${i + 1}`,
        turn: -90,
        shiftX: x + HOOK_WIDE / 2,
        slabs: clean([
          { part: "Gancho", color: "d", region: offset(transform(side, 1, 0, 0, y), -0.3), z0: 0, z1: 0.4 },
          { part: "Gancho", color: "d", region: transform(side, 1, 0, 0, y), z0: 0.4, z1: HOOK_WIDE - 0.4 },
          { part: "Gancho", color: "d", region: offset(transform(side, 1, 0, 0, y), -0.3), z0: HOOK_WIDE - 0.4, z1: HOOK_WIDE },
        ]),
      })),
    ];
    const warnings: string[] = [];
    if (area(drawn) - area(kept) > 3) warnings.push(CUT);
    if (count > 1 && (to - from) / (count - 1) < 17) warnings.push("Os ganchos ficaram muito juntos para um molho de chaves. Diminua a quantidade ou alargue a placa.");
    const back = (region: Poly[]) => transform(region, 1 / grow, 0, -aside / grow, 11 - middle / grow);
    return {
      objects,
      warnings,
      ground: box.minY - 6,
      ghosts: on(params, "keys") ? keyGhosts(hooks, depth, String(params.hook)) : [],
      size: { width: box.maxX - box.minX, height: box.maxY - box.minY, depth: depth + (boundsOf(side)!.maxX - depth) },
      // A mesa do editor mostra a placa em volta do desenho, que continua do tamanho em que foi feito.
      flat: [
        ...slabs.map((slab) => ({ ...slab, region: back(slab.region) })),
        { part: "Gancho", color: "d", region: back(hooks.flatMap(([x, y]) => offset([rect(x - 2.5, y - 12, x + 2.5, y + 4)], 1))), z0: depth + 2, z1: depth + 4 },
      ],
    };
  },
};

/** Chaves de mentira, para mostrar para que a peça serve. */
function keyGhosts(hooks: Point[], depth: number, kind: string): BuiltObject[] {
  const hang = kind === "ball" ? 12 : 13;
  const drop = kind === "ball" ? 1 : kind === "peg" ? -1 : kind === "double" ? 22 : 18;
  return [0, 2]
    .filter((i) => i < hooks.length)
    .map((i, order) => {
      const [x, y] = hooks[i];
      const top = y - drop;
      const ring = subtract(circle(24, 0, top - 9), circle(20.6, 0, top - 9));
      const blade = (turn: number): Poly[] => {
        const key = subtract(unite(unite(circle(21), [rect(-3.6, -45, 3.6, -8)]), [rect(3, -44, 6.4, -40), rect(3, -36, 5.4, -32.5), rect(3, -29, 6, -26)]), circle(6, 0, 6));
        return transform(transform(key, 1, 0, 0, -6), 1, turn, 0, top - 18.5);
      };
      return {
        name: "Chaves",
        shiftX: x,
        shiftZ: depth + hang,
        slabs: [
          { part: "Inox argola", color: "#B9BEC7", region: ring, z0: -0.9, z1: 0.9 },
          { part: "Inox chave", color: order ? "#C9CDD5" : "#D9B65A", region: blade(9), z0: -2.4, z1: -0.4 },
          { part: "Inox chave", color: order ? "#D9B65A" : "#C9CDD5", region: blade(-13), z0: 0.4, z1: 2.4 },
        ] as Slab[],
      };
    });
}

// ---- Relógio ----

/** O desenho é feito num mostrador deste diâmetro; o tamanho pedido estica tudo junto. */
const DIAL = 200;
const NUMERALS = { all: "Todos os números", four: "12, 3, 6 e 9", roman: "Romanos", ticks: "Traços", dots: "Bolinhas", icons: "Figuras", none: "Nenhum" } as const;
const ROMAN = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
const CLOCK_CREST: CrestSpot = { xs: [0], y: 0, width: 78, height: 80, inside: (object) => object.kind !== "text" && Math.hypot(object.x, object.y) < 45 };

/** Os números, traços ou figuras em volta do mostrador. */
function numerals(kind: string, radius: number, size: number, icon: string): Poly[] {
  if (kind === "none") return [];
  const at = (i: number): Point => [Math.sin((i / 6) * Math.PI) * radius, Math.cos((i / 6) * Math.PI) * radius];
  const text = (label: string, i: number, tall: number) => {
    const [x, y] = at(i);
    const polys = objectOutline(textAt(NUMBER_FONT, label, 0, 0, tall));
    const box = boundsOf(polys);
    return box ? transform(polys, 1, 0, x - (box.minX + box.maxX) / 2, y - (box.minY + box.maxY) / 2) : [];
  };
  const bar = (i: number, long: number, wide: number) => transform(offset([rect(-wide / 2 + 0.8, -long / 2 + 0.8, wide / 2 - 0.8, long / 2 - 0.8)], 0.8), 1, -i * 30, ...at(i));
  return union(
    Array.from({ length: 12 }, (_, i) => i).flatMap((i) => {
      const main = i % 3 === 0;
      if (kind === "all") return text(String(i || 12), i, size);
      if (kind === "four") return main ? text(String(i || 12), i, size * 1.25) : circle(size * 0.3, ...at(i));
      if (kind === "roman") return transform(centered(objectOutline(textAt(NUMBER_FONT, ROMAN[i], 0, 0, size * 0.86))), 1, i > 3 && i < 9 ? 180 - i * 30 : -i * 30, ...at(i));
      if (kind === "ticks") return bar(i, main ? size * 1.15 : size * 0.8, main ? size * 0.36 : size * 0.2);
      if (kind === "dots") return circle(main ? size * 0.7 : size * 0.4, ...at(i));
      return transform(ornamentRing(icon as Ornament, circle(2), 1, circle(100)).length ? iconShape(icon) : circle(1), main ? size * 1.1 : size * 0.75, 0, ...at(i));
    }),
  );
}
const centered = (polys: Poly[]) => {
  const box = boundsOf(polys);
  return box ? transform(polys, 1, 0, -(box.minX + box.maxX) / 2, -(box.minY + box.maxY) / 2) : [];
};
const iconShape = (icon: string): Poly[] => {
  const polys = objectOutline(iconAt(icon, 0, 0, 1));
  const box = boundsOf(polys);
  return box ? transform(centered(polys), 1 / Math.max(box.maxX - box.minX, box.maxY - box.minY), 0, 0, 0) : circle(1);
};
const DIAL_ICONS = { heart: "Corações", star: "Estrelas", ball: "Bolas", paw: "Patinhas", flower: "Flores", butterfly: "Borboletas", note: "Notas", coffee: "Café", leaf: "Folhas", moon: "Luas", crown: "Coroas", snowflake: "Neve" } as const;

const dialOutline = (kind: string): Poly[] => transform(coasterOutline(kind), DIAL / 100, 0, 0, 0);

export const wallClock: StudioModel = {
  label: "Relógio de parede",
  summary: "Mostrador com escudo, nome ou foto em camadas, caixa de trás que esconde o mecanismo e gancho para a parede.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.1,
  azimuth: -0.36,
  canvas: 230,
  maxNames: 6,
  crest: CLOCK_CREST,
  presets: {
    size: 110,
    keep: CLOCK_CREST.inside,
    own: ["CAFÉ PRIMEIRO", "HORA DO JOGO", "LAR DOCE LAR", "HORA DE ESTUDAR", "SEM PRESSA"].map(
      (line): DesignPreset => ({ key: line, label: line.charAt(0) + line.slice(1).toLowerCase(), objects: ({ font, text }) => [textAt(font, text, 0, 50, Math.min(9, 150 / [...text].length), { arc: 50 }), textAt(ANTON, line, 0, -50, 8, { arc: -50 })] }),
    ),
  },
  defaults: {
    size: 178, outline: "round", numerals: "all", figure: "ball", numeralSize: 15, raise: 1, ticks: true, ring: true, ringWidth: 27, field: "plain", halo: 2,
    floor: 3, rim: 2, shaft: 8.4, box: true, boxDepth: 20, hands: true,
    ...PATTERN_DEFAULTS,
    team: TEAMS[0].label,
    ...FACES[0].colors,
  } as Params,
  groups: [
    {
      label: "Time e cores",
      open: true,
      fields: [
        teamField,
        { kind: "color", key: "colorA", label: "Meio do mostrador", hint: "Atrás do escudo ou da foto." },
        { kind: "color", key: "colorE", label: "Desenho do fundo", hint: "Os raios ou as listras.", when: (params) => params.field !== "plain" },
        { kind: "color", key: "colorC", label: "Faixa dos números", hint: "O anel de fora.", when: (params) => on(params, "ring") },
        { kind: "color", key: "colorB", label: "Números e letras", hint: "E os risquinhos dos minutos." },
        { kind: "color", key: "colorD", label: "Aro e caixa", hint: "A borda e a parte de trás." },
      ],
    },
    {
      label: "Mostrador",
      open: true,
      fields: [
        choice("outline", "Contorno", Object.fromEntries(Object.entries(OUTLINES).filter(([kind]) => kind !== "shield").map(([kind, name]) => [kind, [name, () => coasterOutline(kind)]])) as Record<string, [string, () => Poly[]]>),
        choice("numerals", "Horas", NUMERALS),
        choice("figure", "Qual figura", Object.fromEntries(Object.entries(DIAL_ICONS).map(([icon, name]) => [icon, [name, () => iconShape(icon)]])) as Record<string, [string, () => Poly[]]>, { when: (params) => params.numerals === "icons" }),
        field("numeralSize", "Tamanho dos números", [8, 22, 0.5]),
        field("raise", "Relevo dos números", [0, 3, 0.2], "0 deixa liso, embutido na face."),
        { kind: "toggle", key: "ticks", label: "Risquinhos dos minutos" },
        { kind: "toggle", key: "ring", label: "Faixa de outra cor atrás dos números" },
        field("ringWidth", "Largura da faixa", [18, 40, 1], undefined, { when: (params) => on(params, "ring") }),
        fieldChoice("field", "Fundo do meio"),
        field("halo", "Contorno do escudo", [0, 4, 0.2]),
      ],
    },
    {
      label: "Medidas",
      open: true,
      fields: [
        field("size", "Diâmetro", [140, 250, 1], "Até 178 mm cabe na mesa da A1 mini; até 250, na da A1."),
        field("floor", "Espessura no meio", [2, 6, 0.2], "O fio de rosca do mecanismo precisa passar dela com sobra. Confira o comprimento antes de comprar."),
        field("rim", "Altura do aro", [0, 5, 0.2]),
        field("shaft", "Furo do eixo", [6, 12, 0.2], "O mecanismo comum de quartzo pede 8 mm; deixe um pouco mais."),
      ],
    },
    {
      label: "Parte de trás",
      open: true,
      fields: [
        { kind: "toggle", key: "box", label: "Caixa de trás", hint: "Esconde o mecanismo e tem o gancho da parede. Sem ela, o relógio pendura pelo próprio mecanismo." },
        field("boxDepth", "Fundura da caixa", [17, 32, 1], "O mecanismo comum tem 16 mm.", { when: (params) => on(params, "box") }),
        { kind: "toggle", key: "hands", label: "Mostrar os ponteiros", hint: "Só na tela: os de verdade vêm com o mecanismo." },
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({
    format: { kind: "circle", size: DIAL },
    objects: [...crestObjects(teamCrest(TEAMS[0].label, TEAMS[0].crest), CLOCK_CREST), textAt(ANTON, text.toUpperCase(), 0, 51, Math.min(10.5, 150 / [...text].length), { arc: 52 }), textAt(ANTON, "HORA DO JOGO", 0, -51, 9.5, { arc: -51 })],
    border: noBorder,
  }),
  printNotes: [
    "O mecanismo de quartzo com ponteiros se compra à parte: escolha um com ponteiro de minuto menor que o raio do mostrador.",
    "Passe o eixo pelo furo, aperte a porca na frente e encaixe os ponteiros, todos no 12, antes de pôr a pilha.",
    "A caixa de trás entra num friso do mostrador, com um fio de cola.",
    "Foto no meio: importe a imagem em cores no editor; cada cor vira uma camada.",
    "Imprime deitado, sem suporte.",
  ],
  build(design, params) {
    const outline = dialOutline(String(params.outline));
    const frame = boundsOf(outline)!;
    // O diâmetro pedido é o da peça inteira, com as pontas do contorno.
    const scale = num(params, "size") / Math.max(frame.maxX - frame.minX, frame.maxY - frame.minY);
    const [floor, rim, raise] = [num(params, "floor"), num(params, "rim"), num(params, "raise")];
    const shaft = circle(num(params, "shaft") / scale);
    const wide = 4 / scale;
    const inner = offset(outline, -wide);
    const free = DIAL / 2 - 2 - wide;
    const band = on(params, "ring") ? num(params, "ringWidth") : 0;
    const middle = band ? intersect(inner, circle((free - band) * 2)) : inner;
    const drawn = designRegion(design);
    const face = subtract(intersect(drawn, offset(inner, -0.5)), offset(shaft, 0.4));
    const ticks = on(params, "ticks")
      ? Array.from({ length: 60 }, (_, i) => i).flatMap((i) => {
          const [long, thick] = i % 5 ? [3, 0.9] : [4.6, 1.8];
          const r = free - 1.2 - long / 2;
          return transform([rect(-thick / 2, -long / 2, thick / 2, long / 2)], 1, -i * 6, Math.sin((i / 30) * Math.PI) * r, Math.cos((i / 30) * Math.PI) * r);
        })
      : [];
    const size = num(params, "numeralSize");
    const place = free - (on(params, "ticks") ? 6.6 : 2) - size * 0.62;
    const marks = subtract(subtract(intersect(numerals(String(params.numerals), place, size, String(params.figure)), offset(inner, -0.4)), offset(face, 0.6)), offset(ticks, 0.5));
    const halo = num(params, "halo") > 0 ? subtract(intersect(offset(designRegion({ ...design, objects: design.objects.filter(isCrest) }), num(params, "halo")), middle), offset(shaft, 0.4)) : [];
    const line = band ? subtract(offset(middle, 0.7), offset(middle, -0.7)) : [];
    const over = unite(unite(unite(face, halo), line), unite(ticks, marks));
    const print = patternRegion(subtract(middle, offset(over, 0.8)), params, []);
    const field = subtract(intersect(fieldMarks(String(params.field) as FieldKind, DIAL * 0.8), middle), []);
    const top = floor - INLAY;
    const bore = (region: Poly[]) => subtract(region, shaft);
    const body = (region: Poly[], z0: number, z1: number, part: string, color: SlabColor): Slab => ({ part, color, region: bore(region), z0, z1 });
    // Friso nas costas, onde a caixa entra.
    const boxed = on(params, "box");
    const wall = 2.4 / scale;
    const shell = subtract(offset(outline, -5 / scale), offset(outline, -5 / scale - wall));
    const groove = boxed ? offset(shell, 0.15 / scale) : [];
    const slabs = clean([
      body(subtract(offset(outline, -0.3), groove), 0, 0.4, "Fundo", "d"),
      body(subtract(outline, groove), 0.4, boxed ? 1 : 0.4, "Fundo", "d"),
      body(outline, boxed ? 1 : 0.4, top, "Fundo", "d"),
      body(subtract(outline, inner), top, floor + rim - 0.4, "Aro", "d"),
      body(subtract(offset(outline, -0.4), offset(inner, 0.4)), floor + rim - 0.4, floor + rim, "Aro", "d"),
      body(subtract(inner, [...middle, ...over]), top, floor, "Faixa dos números", "c"),
      body(subtract(middle, [...field, ...over, ...print]), top, floor, "Meio", "a"),
      body(subtract(field, [...over, ...print]), top, floor, "Desenho do fundo", "e"),
      body(print, top, floor, "Estampa", "p"),
      body(subtract(unite(halo, line), unite(face, unite(ticks, marks))), top, floor, "Filetes", "b"),
      body(ticks, top, floor, "Minutos", "b"),
      body(marks, top, floor + raise, "Números", "b"),
      ...paint("Desenho", face, top, floor, design),
    ]);
    const sized = slabs.map((slab) => ({ ...slab, region: transform(slab.region, scale, 0, 0, 0) }));
    const objects: BuiltObject[] = [{ name: "Mostrador", slabs: sized }];
    const box = frame;
    if (boxed) {
      const deep = num(params, "boxDepth");
      const ring = transform(shell, scale, 0, 0, 0);
      const inside = fill(ring);
      const roof = boundsOf(intersect(ring, [rect(-1, 0, 1, 400)]))!.minY;
      // Travessa junto à parede, com o rasgo do parafuso.
      const tab = intersect(offset(offset([rect(-22, roof - 21, 22, roof + 2)], 3), -3), inside);
      const hook = [...circle(9.4, 0, roof - 15), rect(-2.3, roof - 15, 2.3, roof - 7), ...circle(4.6, 0, roof - 7)];
      objects.push({
        name: "Caixa de trás",
        shiftZ: 0.9 - deep,
        slabs: clean([
          { part: "Caixa", color: "d", region: subtract(unite(ring, tab), hook), z0: 0, z1: 3 },
          { part: "Caixa", color: "d", region: ring, z0: 3, z1: deep },
        ]),
      });
    }
    const warnings: string[] = [];
    if (area(drawn) - area(face) - area(intersect(drawn, offset(shaft, 0.4))) > 4) warnings.push("Parte do desenho passa do mostrador e foi cortada. Diminua ou mude de lugar no editor.");
    if (design.objects.some((object) => !isCrest(object)) && String(params.colorA).toLowerCase() === String(params.colorB).toLowerCase()) warnings.push("A frase está da mesma cor do meio do mostrador e some. Troque uma das duas.");
    if (boxed && num(params, "size") / 2 - 8 < 44) warnings.push("Com esse diâmetro o mecanismo de 56 mm não cabe na caixa de trás.");
    return {
      objects,
      warnings,
      ground: box.minY * scale,
      ghosts: on(params, "hands") ? [hands(free * scale, floor)] : [],
      flat: slabs.filter((slab) => slab.z1 > top + 0.01),
      size: { width: (box.maxX - box.minX) * scale, height: (box.maxY - box.minY) * scale, depth: floor + rim + (boxed ? num(params, "boxDepth") - 0.9 : 0) },
    };
  },
};

const fill = (polys: Poly[]): Poly[] => polys.map((poly) => ({ outer: poly.outer, holes: [] }));

/** Ponteiros de mentira, às dez e dez. */
function hands(radius: number, floor: number): BuiltObject {
  const hand = (long: number, wide: number, degrees: number): Poly[] => transform([normalize([[-wide * 0.45, -9], [wide * 0.45, -9], [wide, 0], [wide * 0.42, long], [-wide * 0.42, long], [-wide, 0]])], 1, degrees, 0, 0);
  const z = floor + 5;
  return {
    name: "Ponteiros",
    slabs: [
      { part: "Inox eixo", color: "#C9A24A", region: circle(7), z0: floor, z1: z + 3 },
      { part: "Ponteiros", color: "#F2F2F0", region: hand(radius * 0.5, 3.1, 55), z0: z, z1: z + 0.6 },
      { part: "Ponteiros", color: "#F2F2F0", region: hand(radius * 0.78, 2.4, -60), z0: z + 1.2, z1: z + 1.8 },
      { part: "Ponteiros", color: "#E0483E", region: hand(radius * 0.82, 0.8, 140), z0: z + 2.4, z1: z + 2.8 },
      { part: "Ponteiros", color: "#E0483E", region: circle(9), z0: z + 2.4, z1: z + 3.2 },
    ] as Slab[],
  };
}
