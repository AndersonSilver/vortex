/** Festa e lembrança: número grande com porta-doces, chocalho de maternidade e livro que abre. */
import { fitted, HINGE, moved, ringOf, rr, sheet, soft } from "./bits";
import { designRegion, iconOutline, type Design, type DesignObject, type DesignPreset } from "./design";
import { figureCarved, figureSilhouette } from "./figures";
import { area, boundsOf, intersect, normalize, offset, rect, shape, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, field, fillHoles, fitText, iconAt, INLAY, mirror, moods, num, NUMBER_FONT, on, paint, patternGroup, patternRegion, PATTERN_DEFAULTS, samplePhoto, stroke, textAt, type Built, type BuiltObject, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { ANTON, LOBSTER } from "./models-mug";
import { ornamentField, ornamentRing, type Ornament } from "./ornaments";

const CUT = "Parte do desenho passa da peça e foi cortada. Diminua ou mude de lugar no editor.";
const scaled = (design: Design, scale: number): Design => ({ ...design, objects: design.objects.map((object) => ({ ...object, x: object.x * scale, y: object.y * scale, size: object.size * scale })) });
const sidewall = (slabs: Slab[], distance: number): Slab[] => slabs.map((slab) => ({ ...slab, upright: { distance, turn: 0 } }));

// ---- Número grande com porta-doces ----

const isNumber = (object: DesignObject) => object.kind === "text" && object.y > 24;
const TRAYS = { round: "Reta", scallop: "Ondulada", cloud: "Nuvem" } as const;
const sweet = (label: string, digits: string, icons: string[]): DesignPreset => ({ key: label, label, objects: ({ text }) => candy(text, digits, icons) });
const candy = (text: string, digits: string, icons: string[] = ["star", "heart"]): DesignObject[] => [
  textAt(LOBSTER, text, 0, 12, fitText(text, 96, 27)),
  textAt(NUMBER_FONT, digits, 0, 36, digits.length > 1 ? 112 : 128),
  ...(icons.length ? [iconAt(icons[0], -44, 78, 17, 14), iconAt(icons[1] ?? icons[0], 45, 66, 14, -14)] : []),
];
/** O docinho de mostra na forminha. Só na tela. */
const bonbon = (x: number, y: number, r: number, low: number, tone: SlabColor): Slab[] => {
  const cup = r - 1;
  const pleats = union(Array.from({ length: 26 }, (_, i) => circle(cup * 0.32, Math.cos((i / 26) * Math.PI * 2) * cup * 0.86, Math.sin((i / 26) * Math.PI * 2) * cup * 0.86)[0]));
  const ball = cup * 0.8;
  return [
    { part: "Forminha", color: "#FFFFFF", region: moved(unite(circle(cup * 1.72), pleats), x, y), z0: low, z1: low + 9 },
    ...Array.from({ length: 14 }, (_, i): Slab => {
      const [a, b] = [i / 14, (i + 1) / 14].map((t) => Math.sin((t * Math.PI) / 2));
      return { part: "Docinho", color: tone, region: circle(ball * 2 * Math.sqrt(Math.max(0.02, 1 - ((a + b) / 2) ** 2)), x, y), z0: low + 7 + a * ball, z1: low + 7 + b * ball };
    }),
  ];
};

export const candyNumber: StudioModel = {
  label: "Número com porta-doces",
  summary: "Número grande de aniversário com nome, em pé numa bandeja com lugar para os docinhos.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.32,
  azimuth: -0.36,
  canvas: 200,
  presets: {
    size: 120,
    keep: () => false,
    own: [sweet("1 ano", "1", ["star", "heart"]), sweet("5 anos", "5", ["crown", "star"]), sweet("15 anos", "15", ["butterfly", "heart"]), sweet("18 anos", "18", ["star", "sparkle"]), sweet("30 anos", "30", ["heart", "star"]), sweet("50 anos", "50", ["crown", "star"]), sweet("60 anos", "60", ["flower", "heart"]), sweet("Mesversário", "6", ["moon", "star"])],
  },
  defaults: {
    height: 150, depth: 12, halo: 3.4, tray: "scallop", cols: 4, rows: 2, cup: 33, front: true, line: true, sweets: true, ...PATTERN_DEFAULTS, pattern: "confetti", colorP: "#FFFFFF",
    colorA: "#F2749B", colorB: "#6C3FD1", colorC: "#FFFFFF", colorD: "#FFFFFF", colorE: "#F2B632",
  },
  groups: [
    {
      label: "Número",
      open: true,
      fields: [
        field("height", "Altura do número", [90, 230, 1]),
        field("depth", "Espessura", [6, 25, 1], "Grosso fica em pé mais firme."),
        field("halo", "Contorno branco", [0, 7, 0.2], "Junta os algarismos e dá destaque ao nome."),
        { kind: "toggle", key: "line", label: "Filete por dentro do número" },
      ],
    },
    {
      label: "Bandeja",
      open: true,
      fields: [
        choice("tray", "Borda da bandeja", TRAYS),
        field("cols", "Docinhos por fileira", [2, 7, 1], undefined, { unit: "" }),
        field("rows", "Fileiras", [1, 3, 1], undefined, { unit: "" }),
        field("cup", "Diâmetro da forminha", [24, 48, 1], "Brigadeiro comum usa forminha de 30 a 33 mm no fundo."),
        { kind: "toggle", key: "front", label: "Nome na frente da bandeja" },
        { kind: "toggle", key: "sweets", label: "Mostrar os docinhos", hint: "Só na tela." },
      ],
    },
    patternGroup(),
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE", "colorP"], {
          Festa: ["#F2749B", "#6C3FD1", "#FFFFFF", "#FFFFFF", "#F2B632", "#FFFFFF"],
          Azul: ["#3F8FE0", "#173B7A", "#FFFFFF", "#FFFFFF", "#F2B632", "#CFE6FF"],
          Dourado: ["#1E1E24", "#1E1E24", "#D4AF37", "#1E1E24", "#D4AF37", "#D4AF37"],
          Jardim: ["#7DB58C", "#A83E63", "#FFF8EC", "#FFF8EC", "#F0A8BC", "#FFF8EC"],
          Neon: ["#23233A", "#FF4FA3", "#35D6E8", "#23233A", "#FFE04A", "#35D6E8"],
          Lilás: ["#BFA2E8", "#5A3391", "#FFFFFF", "#FFFFFF", "#F6C6DB", "#FFFFFF"],
        }),
        { kind: "color", key: "colorA", label: "Número", hint: "A cor da frente." },
        { kind: "color", key: "colorB", label: "Nome", hint: "No número e na bandeja." },
        { kind: "color", key: "colorC", label: "Contorno", hint: "O corpo do número também sai nela." },
        { kind: "color", key: "colorD", label: "Bandeja", hint: "A base com os lugares." },
        { kind: "color", key: "colorE", label: "Figuras e filetes", hint: "Estrelas, corações e a borda." },
      ],
    },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 120 }, objects: candy(text, "5"), border: { enabled: false, width: 1.6 } }),
  printNotes: ["Número deitado e bandeja em pé, os dois sem suporte. O número entra no rasgo da bandeja.", "15% de enchimento no número já basta. Docinho vai sempre na forminha, sem encostar no plástico."],
  build(design, params): Built {
    const pick = (test: (object: DesignObject) => boolean): Design => ({ ...design, objects: design.objects.filter(test) });
    const digits = designRegion(pick(isNumber));
    const box0 = boundsOf(digits);
    if (!box0) return { objects: [], warnings: ["Escreva o número no editor, acima do nome."], ground: 0 };
    const scale = num(params, "height") / (box0.maxY - box0.minY);
    const sized = (region: Poly[]) => transform(region, scale, 0, 0, 0);
    const name = pick((object) => object.kind === "text" && !isNumber(object));
    const extras = pick((object) => object.kind !== "text");
    const halo = num(params, "halo");
    const digit = sized(digits);
    const box = boundsOf(digit)!;
    const label = sized(designRegion(name));
    const bits = sized(designRegion(extras));
    const labelBack = label.length ? fillHoles(offset(offset(label, halo + 3), -1.6)) : [];
    const bitsBack = bits.length ? fillHoles(offset(bits, Math.max(halo * 0.7, 1.8))) : [];
    const outer = fillHoles(soft(unite(offset(digit, halo), unite(labelBack, bitsBack)), 1));
    const holes = digit.flatMap((poly) => poly.holes.map((hole) => normalize(hole)));
    const keepHoles = subtract(offset(holes, -halo), offset(unite(labelBack, bitsBack), 0.4)).filter((poly) => area([poly]) > 30);
    const T = num(params, "depth");
    // O pé: uma faixa reta que entra na bandeja.
    const low = box.minY;
    const TEN = 8;
    const contact = boundsOf(intersect(outer, [rect(-400, low - halo - 0.2, 400, low + 5)]))!;
    const foot = [rect(contact.minX + 2, low - TEN, contact.maxX - 2, low + 4)];
    const whole = unite(subtract(outer, [rect(-400, low - 60, 400, low)]), foot);
    const plate = subtract(whole, keepHoles);
    const hollow = subtract(digit, unite(labelBack, bitsBack));
    const line = on(params, "line") ? subtract(ringOf(offset(digit, -2.2), 0, 0.9), offset(unite(labelBack, bitsBack), 0.8)) : [];
    const print = patternRegion(subtract(offset(digit, on(params, "line") ? -4 : -1.4), offset(unite(labelBack, bitsBack), 1)), params, []);
    const art = scaled(design, scale);
    const piece = clean([
      ...sheet("Número", "c", plate, 0, T, { edge: 0.4 }),
      { part: "Frente", color: "a", region: subtract(hollow, unite(line, print)), z0: T, z1: T + 1 },
      { part: "Filete", color: "e", region: line, z0: T, z1: T + 1.4 },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + 1.2 },
      { part: "Fundo do nome", color: "c", region: subtract(labelBack, bitsBack), z0: T, z1: T + 1.8 },
      ...paint("Nome", subtract(label, offset(bitsBack, 0.2)), T + 1.8, T + 3, art),
      { part: "Fundo das figuras", color: "c", region: bitsBack, z0: T, z1: T + 1.2 },
      ...paint("Figuras", bits, T + 1.2, T + 2.4, { ...art, objects: art.objects.filter((object) => object.kind !== "text") }).map((slab) => (slab.color === "b" ? { ...slab, color: "e" as SlabColor } : slab)),
    ]);

    // ---- Bandeja ----
    const [cols, rows, cup] = [num(params, "cols"), num(params, "rows"), num(params, "cup")];
    const pitch = cup + 4;
    const slotW = contact.maxX - contact.minX - 4;
    const wide = Math.max(cols * pitch + 12, slotW + 16);
    const deep = rows * pitch + T + 18;
    const H = 20;
    const back = deep / 2;
    const slotY = back - 6 - T / 2;
    const cx = (contact.minX + contact.maxX) / 2;
    const spots: Point[] = Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c): Point => [(c - (cols - 1) / 2) * pitch, -back + 7 + pitch / 2 + r * pitch])).flat();
    const kind = String(params.tray);
    const base = rr(wide, deep, 9);
    const bumps = (r: number, step: number) => {
      const [nx, ny] = [Math.round((wide - 8) / step), Math.round((deep - 8) / step)];
      const [sx, sy] = [(wide - 8) / nx, (deep - 8) / ny];
      return [
        ...Array.from({ length: nx + 1 }, (_, i) => [[-(wide - 8) / 2 + i * sx, -deep / 2 + 4], [-(wide - 8) / 2 + i * sx, deep / 2 - 4]] as Point[]).flat(),
        ...Array.from({ length: ny - 1 }, (_, i) => [[-wide / 2 + 4, -(deep - 8) / 2 + (i + 1) * sy], [wide / 2 - 4, -(deep - 8) / 2 + (i + 1) * sy]] as Point[]).flat(),
      ].map(([x, y]) => circle(r * 2, x, y)[0]);
    };
    const frontFlat = [rect(-wide / 2 + 9, -deep / 2 - 2.2, wide / 2 - 9, 0)];
    const withName = on(params, "front") && label.length > 0;
    const edged = kind === "scallop" ? union([...base, ...bumps(6.6, 11)]) : kind === "cloud" ? union([...base, ...bumps(11, 18)]) : base;
    const outline = withName && kind !== "round" ? unite(subtract(edged, [rect(-wide, -deep, wide, -deep / 2 - 2.2)]), frontFlat) : edged;
    const front = -boundsOf(outline)!.minY;
    const slot = rr(slotW + 0.6, T + 0.5, 0.4, 0, slotY);
    const wells = spots.flatMap(([x, y]) => circle(cup + 1, x, y));
    const lip = ringOf(offset(outline, -1.2), 0, 1.4);
    const plaque = withName ? fitted(sized(designRegion({ ...name, objects: name.objects.slice(0, 1) })), wide * 0.62, H - 7, 0, H / 2 + 0.4) : [];
    const beads = Array.from({ length: 5 }, (_, i) => i).flatMap((i) => [-1, 1].flatMap((side) => circle(2.6, side * (wide * 0.36 + i * 5), H / 2))).filter((poly) => boundsOf([poly])!.maxX < wide / 2 - 10 && boundsOf([poly])!.minX > -wide / 2 + 10);
    const tray = clean([
      ...sheet("Bandeja", "d", outline, 0, 6, { edge: 0 }),
      { part: "Bandeja", color: "d", region: subtract(outline, wells), z0: 6, z1: H - TEN },
      { part: "Bandeja", color: "d", region: subtract(outline, unite(wells, slot)), z0: H - TEN, z1: H - 0.6 },
      { part: "Bandeja", color: "d", region: subtract(offset(outline, -0.5), unite(unite(offset(wells, 0.6), offset(slot, 0.3)), lip)), z0: H - 0.6, z1: H },
      { part: "Borda", color: "e", region: subtract(lip, unite(wells, slot)), z0: H - 0.6, z1: H + 0.6 },
      ...sidewall([{ part: "Nome da bandeja", color: "b", region: plaque, z0: -0.4, z1: 0.9 }, { part: "Contas", color: "e", region: withName ? beads : [], z0: -0.4, z1: 0.9 }], front),
    ] as Slab[]);
    const TONES: SlabColor[] = ["#5A3320", "#F6E3C2", "#E98FAE", "#5A3320", "#7A4A2C"];
    const sweets = on(params, "sweets") ? [{ name: "Docinhos", lay: { y: 0, z: 0 }, slabs: spots.flatMap(([x, y], i) => bonbon(x, y, cup / 2, 6, TONES[(i * 3 + Math.floor(i / cols)) % TONES.length])) }] : [];
    const top = boundsOf(plate)!;
    const drawnOut = area(subtract(sized(designRegion(pick((object) => !isNumber(object)))), plate)) > 2;
    return {
      objects: [
        { name: "Número", slabs: piece, shiftX: -cx, shiftZ: -slotY - T / 2 },
        { name: "Bandeja", slabs: tray, lay: { y: low - H, z: 0 }, print: { layerHeight: 0.24 } },
      ],
      ghosts: sweets.map((ghost) => ({ ...ghost, lay: { y: low - H, z: 0 } })),
      warnings: drawnOut ? [CUT] : [],
      ground: low - H,
      size: { width: Math.max(boundsOf(outline)!.maxX * 2, top.maxX - top.minX), height: top.maxY - low + H, depth: deep + 6 },
      flat: piece.map((slab) => ({ ...slab, region: transform(slab.region, 1 / scale, 0, 0, 0) })),
    };
  },
};

// ---- Chocalho de maternidade ----

const HEADS = { circle: "Redondo", flower: "Flor", cloud: "Nuvem", heart: "Coração", square: "Quadrado" } as const;
const headShape = (kind: string): Poly[] => {
  if (kind === "circle") return circle(74);
  if (kind === "flower") return offset(offset(union(Array.from({ length: 12 }, (_, i) => circle(19, Math.cos((i / 12) * Math.PI * 2) * 30, Math.sin((i / 12) * Math.PI * 2) * 30)[0]).concat(circle(62))), -1), 1);
  if (kind === "square") return rr(76, 74, 18);
  return offset(offset(fitted(shape(kind as "heart"), kind === "heart" ? 112 : 108, kind === "heart" ? 100 : 82), -3), 3);
};
const FACES: Record<string, string> = { bunny: "Coelho", elephant: "Elefante", lion: "Leão", giraffe: "Girafa", sheep: "Ovelha", whale: "Baleia", unicorn: "Unicórnio", moon: "Lua", rocket: "Foguete", crown: "Coroa", trex: "Dinossauro", chick: "Pintinho", none: "Só o nome" };
const rattled = (label: string, small: string): DesignPreset => ({ key: label, label, objects: ({ text }) => rattleText(text, small) });
const rattleText = (text: string, small: string): DesignObject[] => [textAt(LOBSTER, text, 0, small ? -9 : -12, fitText(text, 54, 19)), ...(small ? [textAt(ANTON, small, 0, -21, fitText(small, 34, 5.2))] : [])];

/** Chapa de borda redonda: degraus finos que seguem um quarto de círculo. */
const pillowed = (part: string, color: SlabColor, region: Poly[], z0: number, z1: number, r: number): Slab[] => {
  const n = Math.max(6, Math.round(r / 0.2));
  return [
    { part, color, region: offset(region, -0.4), z0, z1: z0 + 0.4 },
    { part, color, region, z0: z0 + 0.4, z1: z1 - r },
    ...Array.from({ length: n }, (_, i): Slab => {
      const [a, b] = [Math.sin((i / n) * (Math.PI / 2)), Math.sin(((i + 1) / n) * (Math.PI / 2))];
      return { part, color, region: offset(region, -r * (1 - Math.sqrt(1 - ((a + b) / 2) ** 2))), z0: z1 - r + a * r, z1: z1 - r + b * r };
    }),
  ];
};

export const babyRattle: StudioModel = {
  label: "Chocalho de maternidade",
  summary: "Enfeite em forma de chocalho com nome, bichinho e laço, para a porta, a mesa ou a lembrancinha.",
  formats: null,
  usesBorder: false,
  styled: false,
  elevation: 0.1,
  azimuth: -0.3,
  canvas: 180,
  presets: { size: 60, keep: () => false, own: [rattled("Só o nome", ""), rattled("Bem-vindo", "BEM-VINDO"), rattled("Bem-vinda", "BEM-VINDA"), rattled("Chá de bebê", "CHÁ DE BEBÊ"), rattled("Com a data", "12.06.2027"), rattled("É menina", "É MENINA!"), rattled("É menino", "É MENINO!")] },
  defaults: {
    head: "flower", animal: "bunny", bow: true, trim: "beads", mount: "base", height: 175, depth: 8,
    colorA: "#F6C9D4", colorB: "#B2506F", colorC: "#FFFFFF", colorD: "#E58BA4", colorE: "#D9B36C",
  },
  groups: [
    {
      label: "Chocalho",
      open: true,
      fields: [
        choice("head", "Formato", Object.fromEntries(Object.entries(HEADS).map(([kind, name]) => [kind, [name, () => headShape(kind)]])) as Record<string, [string, () => Poly[]]>),
        choice("animal", "Figura", Object.fromEntries(Object.entries(FACES).map(([key, name]) => [key, key === "none" ? name : [name, () => figureSilhouette(key)]])) as Record<string, string | [string, () => Poly[]]>),
        ornamentField("trim", "Enfeite em volta"),
        { kind: "toggle", key: "bow", label: "Laço no cabo" },
        choice("mount", "Como fica", { base: "Em pé, com base", ring: "Pendurado pelo aro", magnet: "Com ímã atrás" }, { hint: "O ímã é de 10 × 2 mm, colado no rebaixo de trás." }),
        field("height", "Altura", [70, 230, 1], "Lembrancinha fica boa com 80 mm; enfeite de mesa, com 175."),
        field("depth", "Espessura", [4, 14, 0.5]),
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE"], {
          Rosa: ["#F6C9D4", "#B2506F", "#FFFFFF", "#E58BA4", "#D9B36C"],
          Azul: ["#BFDCF2", "#2F5F94", "#FFFFFF", "#7FB0DD", "#D9B36C"],
          Sálvia: ["#C5D3BD", "#54694C", "#FFFBF2", "#8FA585", "#C9A063"],
          Areia: ["#EAD9C3", "#7A5636", "#FFFBF2", "#C49A72", "#B98746"],
          Lilás: ["#DCCBF2", "#6B46A8", "#FFFFFF", "#B194DE", "#E3BE66"],
          Amarelo: ["#FBE6A6", "#8A6420", "#FFFFFF", "#F1C14F", "#8FB7A0"],
        }),
        { kind: "color", key: "colorA", label: "Cabeça e cabo", hint: "A cor principal." },
        { kind: "color", key: "colorB", label: "Nome", hint: "As letras e os traços do bicho." },
        { kind: "color", key: "colorC", label: "Miolo e bicho", hint: "O fundo do nome." },
        { kind: "color", key: "colorD", label: "Laço e aro", hint: "E a base." },
        { kind: "color", key: "colorE", label: "Enfeites", hint: "Contas e filetes." },
      ],
    },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 74 }, objects: rattleText(text, "BEM-VINDA"), border: { enabled: false, width: 1.6 } }),
  printNotes: ["Imprime deitado, sem suporte.", "É enfeite: não é brinquedo e não vai na boca nem na mão do bebê."],
  build(design, params): Built {
    const scale = num(params, "height") / 158;
    const T = num(params, "depth") / scale;
    const head = headShape(String(params.head));
    const hb = boundsOf(head)!;
    const handleTop = hb.minY + 8;
    const ringY = hb.minY - 62;
    // Cabo torneado: contas que diminuem até o aro.
    const beads: [number, number, number][] = [[hb.minY - 3, 21, 9], [hb.minY - 14, 14, 13], [hb.minY - 25, 18, 10], [hb.minY - 37, 12, 15]];
    const stick = unite(union(beads.map(([y, w, h]) => rr(w, h, Math.min(w, h) / 2 - 0.05, 0, y)[0])), [rect(-4.4, ringY + 12, 4.4, handleTop)]);
    const hoop = subtract(circle(36, 0, ringY), circle(20, 0, ringY));
    const inner = offset(head, -5.6);
    const animal = String(params.animal);
    const all = designRegion(design);
    const kept = intersect(all, offset(inner, -1));
    const figure = animal === "none" ? null : ((): { body: Poly[]; carved: Poly[] } => {
      const raw = figureSilhouette(animal);
      const b = boundsOf(raw)!;
      const k = Math.min(34 / (b.maxX - b.minX), 30 / (b.maxY - b.minY));
      const [dx, dy] = [(-(b.minX + b.maxX) / 2) * k, 13.5 - ((b.minY + b.maxY) / 2) * k];
      return { body: transform(raw, k, 0, dx, dy), carved: transform(figureCarved(animal), k, 0, dx, dy) };
    })();
    const around = figure ? intersect(fillHoles(offset(figure.body, 1.6)), offset(inner, -0.4)) : [];
    const trimKind = String(params.trim) as Ornament;
    const trims = trimKind === "none" ? [] : ornamentRing(trimKind, offset(head, -2.9), trimKind === "line" ? 1 : trimKind === "beads" ? 2.2 : 4.2, offset(head, -0.5));
    const bow = on(params, "bow") ? moved(fitted(iconOutline("bow"), 40, 26), 0, hb.minY - 8) : [];
    const bowBack = bow.length ? fillHoles(offset(offset(bow, 2), -0.6)) : [];
    const s = (region: Poly[]) => transform(region, scale, 0, 0, 0);
    const t = T * scale;
    const magnet = params.mount === "magnet" ? circle(10.4) : [];
    const slabs = clean([
      ...pillowed("Aro", "d", s(hoop), 0, t * 0.86, Math.min(2.6, t * 0.35)),
      ...pillowed("Cabo", "a", s(subtract(stick, offset(hoop, 0))), 0, t * 0.86, Math.min(2.6, t * 0.35)),
      ...pillowed("Cabeça", "a", s(head), 0, t, Math.min(2, t * 0.3)).map((slab) => (magnet.length && slab.z0 < 2.2 ? { ...slab, region: slab.z1 > 2.2 ? slab.region : slab.region } : slab)),
      { part: "Miolo", color: "c", region: s(inner), z0: t - 0.2, z1: t + 0.6 },
      { part: "Enfeites", color: "e", region: s(trims), z0: t - 0.4, z1: t + 0.8 },
      { part: "Filete", color: "e", region: s(ringOf(offset(inner, -1.4), 0, 0.7)), z0: t + 0.6, z1: t + 1 },
      ...(figure
        ? [
            { part: "Fundo da figura", color: "d" as SlabColor, region: s(subtract(around, offset(kept, 0.8))), z0: t + 0.6, z1: t + 1.2 },
            { part: "Figura", color: "c" as SlabColor, region: s(subtract(intersect(figure.carved, figure.body), offset(kept, 0.8))), z0: t + 1.2, z1: t + 2 },
            { part: "Traços", color: "b" as SlabColor, region: s(subtract(subtract(figure.body, figure.carved), offset(kept, 0.8))), z0: t + 1.2, z1: t + 1.8 },
          ]
        : []),
      ...paint("Nome", s(kept), t + 0.6, t + 1.8, scaled(design, scale)),
      ...(bow.length ? [{ part: "Laço", color: "d" as SlabColor, region: s(bowBack), z0: 0, z1: t + 1.2 }, { part: "Detalhe do laço", color: "e" as SlabColor, region: s(intersect(stroke(fillHoles(bow), 0.9), bowBack)), z0: t + 1.2, z1: t + 1.8 }] : []),
    ] as Slab[]);
    // O rebaixo do ímã sai de todas as fatias de baixo.
    const drilled = magnet.length ? slabs.flatMap((slab): Slab[] => (slab.z0 >= 2.2 ? [slab] : slab.z1 <= 2.2 ? [{ ...slab, region: subtract(slab.region, magnet) }] : [{ ...slab, region: subtract(slab.region, magnet), z1: 2.2 }, { ...slab, z0: 2.2 }])) : slabs;
    const based = params.mount === "base";
    const bottom = (ringY - 18) * scale;
    // Base com um berço para o aro.
    const holder = ((): BuiltObject[] => {
      if (!based) return [];
      const [w, d, h] = [58 * scale, 34 * scale, 9 * scale];
      const plate = rr(w, d, d / 2 - 0.1);
      const chord = (z: number) => { const r = 18 * scale; const up = z - 2; return up <= 0 ? 0 : Math.sqrt(Math.max(0, r * r - (r - up) ** 2)) + 0.3; };
      const n = Math.ceil((h - 2) / 0.4);
      return [{
        name: "Base",
        lay: { y: bottom - 2, z: (t * 0.86) / 2 },
        slabs: clean([
          ...sheet("Base", "d", plate, 0, 2, { edge: 0 }),
          ...Array.from({ length: n }, (_, i): Slab => {
            const [z0, z1] = [2 + ((h - 2) * i) / n, 2 + ((h - 2) * (i + 1)) / n];
            const pull = z1 > h - 2 ? 2 - Math.sqrt(Math.max(0, 4 - (z1 - h + 2) ** 2)) : 0;
            return { part: "Base", color: "d", region: subtract(offset(plate, -pull), [rect(-chord(z1), -(t * 0.86 + 0.4) / 2, chord(z1), (t * 0.86 + 0.4) / 2)]), z0, z1 };
          }),
        ]),
      }];
    })();
    return {
      objects: [{ name: "Chocalho", slabs: clean(drilled) }, ...holder],
      warnings: area(all) - area(kept) > 1 ? [CUT] : [],
      ground: based ? bottom - 2 : bottom,
      size: { width: (hb.maxX - hb.minX) * scale, height: (hb.maxY - ringY + 18) * scale + (based ? 2 : 0), depth: based ? 34 * scale : t + 2 },
      flat: slabs.map((slab) => ({ ...slab, region: transform(slab.region, 1 / scale, 0, 0, 0) })),
    };
  },
};

// ---- Livro que abre ----

const COVER = -56;
const PAGE = 56;
const onPage = (object: DesignObject) => object.x > 0;
const PHOTOS = { instax: ["Instax Mini (54 × 86)", 54, 86], square: ["Quadrada (70 × 70)", 70, 70], small: ["3 × 4", 30, 40], pocket: ["5 × 7", 50, 70], custom: ["Outra medida", 0, 0] } as const;
const story = (label: string, title: string, lines: string[], icon = "heart"): DesignPreset => ({ key: label, label, objects: ({ text }) => storyOf(text, title, lines, icon) });
const storyOf = (text: string, title: string, lines: string[], icon = "heart"): DesignObject[] => [
  textAt(LOBSTER, text, COVER, 4, fitText(text, 68, 22)),
  textAt(ANTON, title, COVER, -15, fitText(title, 60, 7.4)),
  iconAt(icon, COVER, 25, 14),
  ...lines.map((line, i) => (i === 0 ? textAt(LOBSTER, line, PAGE, 31, fitText(line, 62, 16)) : textAt(ANTON, line, PAGE, 25 - i * 11, fitText(line, 60, 7.4)))),
  iconAt(icon, PAGE, 19 - lines.length * 11, 13),
];

export const photoBook: StudioModel = {
  label: "Livro com foto e mensagem",
  summary: "Livrinho de capa dura que abre: a foto fica de um lado, presa nas cantoneiras, e a mensagem do outro.",
  formats: null,
  usesBorder: false,
  styled: false,
  elevation: 0.2,
  azimuth: -0.12,
  canvas: 230,
  presets: {
    size: 70,
    keep: () => false,
    own: [
      story("Nossa história", "A NOSSA HISTÓRIA", ["Era uma vez", "DOIS CORAÇÕES QUE", "SE ENCONTRARAM E", "NUNCA MAIS SE", "SOLTARAM"]),
      story("Para a mãe", "PARA A MELHOR MÃE", ["Obrigado, mãe", "PELO COLO, PELO", "CUIDADO E POR", "ACREDITAR EM MIM", "TODOS OS DIAS"], "flower"),
      story("Para o pai", "PARA O MELHOR PAI", ["Meu herói", "TUDO QUE EU SEI", "SOBRE CORAGEM", "EU APRENDI COM", "VOCÊ"], "star"),
      story("Amizade", "AMIGOS PARA SEMPRE", ["Obrigado por", "RIR COMIGO, CHORAR", "COMIGO E FICAR", "SEMPRE POR PERTO"], "sun"),
      story("Bebê", "MEU PRIMEIRO ANO", ["Pequeno milagre", "O MUNDO FICOU MAIS", "BONITO NO DIA EM", "QUE VOCÊ CHEGOU"], "moon"),
      story("Saudade", "SEMPRE COM A GENTE", ["Quem amamos", "NUNCA VAI EMBORA:", "MORA PARA SEMPRE", "DENTRO DA GENTE"], "butterfly"),
    ],
  },
  defaults: {
    show: "open", photo: "instax", photoW: 54, photoH: 86, corners: true, trim: true, magnets: false, angle: 26, scaleTo: 118, ...PATTERN_DEFAULTS,
    colorA: "#7A2038", colorB: "#7A2038", colorC: "#FBF3E4", colorD: "#D4A23F", colorE: "#FBF3E4",
  },
  groups: [
    {
      label: "Livro",
      open: true,
      fields: [
        choice("show", "Ver o livro", { open: "Aberto", closed: "Fechado" }, { hint: "Só muda a tela." }),
        choice("photo", "Foto", Object.fromEntries(Object.entries(PHOTOS).map(([key, [name]]) => [key, name])), { hint: "Foto de papel, encaixada por baixo das cantoneiras." }),
        field("photoW", "Largura da foto", [25, 78, 1], undefined, { when: (params) => params.photo === "custom" }),
        field("photoH", "Altura da foto", [25, 100, 1], undefined, { when: (params) => params.photo === "custom" }),
        { kind: "toggle", key: "corners", label: "Cantoneiras", hint: "Os triângulos que seguram a foto." },
        { kind: "toggle", key: "trim", label: "Moldura da capa" },
        { kind: "toggle", key: "magnets", label: "Lugar para ímãs", hint: "Dois pares de 6 × 2 mm, colados, para fechar com um clique." },
        field("angle", "Abertura na tela", [0, 60, 1], undefined, { unit: "°", when: (params) => params.show === "open" }),
        field("scaleTo", "Altura", [100, 180, 1]),
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE"], {
          Vinho: ["#7A2038", "#7A2038", "#FBF3E4", "#D4A23F", "#FBF3E4"],
          Verde: ["#1F4D3B", "#1F4D3B", "#FBF3E4", "#D4A23F", "#FBF3E4"],
          Azul: ["#22365F", "#22365F", "#F7F3EA", "#C9B27A", "#F7F3EA"],
          Rosa: ["#E79AAE", "#A93F60", "#FFF9F5", "#FFFFFF", "#FFFFFF"],
          Couro: ["#7B4B2A", "#5A331A", "#F6E8CF", "#D9AE62", "#F6E8CF"],
          Preto: ["#1C1C22", "#1C1C22", "#F4F1E8", "#D4AF37", "#F4F1E8"],
        }),
        { kind: "color", key: "colorA", label: "Capa", hint: "Por fora e em volta das páginas." },
        { kind: "color", key: "colorE", label: "Título da capa", hint: "As letras de fora." },
        { kind: "color", key: "colorC", label: "Páginas", hint: "Creme parece papel." },
        { kind: "color", key: "colorB", label: "Mensagem", hint: "As letras da página." },
        { kind: "color", key: "colorD", label: "Dourados", hint: "Cantoneiras, molduras e filetes." },
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 70 }, objects: storyOf(text, "A NOSSA HISTÓRIA", ["Era uma vez", "DOIS CORAÇÕES QUE", "SE ENCONTRARAM E", "NUNCA MAIS SE", "SOLTARAM"]), border: { enabled: false, width: 1.6 } }),
  printNotes: ["As duas capas imprimem abertas, com o lado de fora na mesa e sem suporte. O título sai embutido e liso.", "O pino da dobradiça é um pedaço de filamento de 1,75 mm, de cima a baixo da lombada.", "Se for usar ímãs, confira a polaridade antes de colar."],
  build(design, params): Built {
    const scale = num(params, "scaleTo") / 118;
    const [W, H] = [84 * scale, 118 * scale];
    const [cover, paper] = [2.2, 4.4];
    const T = cover + paper;
    const { barrel, pin, gap } = HINGE;
    const start = HINGE.out;
    // A meia capa da direita: a lombada fica em x = 0, no eixo da dobradiça.
    const half = unite(rr(W, H, 4, start + W / 2, 0), [rect(start, -H / 2, start + 8, H / 2)]);
    const pages = unite(rr(W - 4, H - 7, 2.4, start + (W - 4) / 2, 0), [rect(start, -H / 2 + 3.5, start + 6, H / 2 - 3.5)]);
    const cx = start + (W - 4) / 2;
    const magnets = on(params, "magnets") ? [-1, 1].flatMap((side) => circle(6.3, start + W - 9, side * (H / 2 - 9))) : [];
    /** A capa com o miolo de folhas: a borda das páginas tem o risco de cada folha. */
    const block = (outside: Slab[], cut: Poly[]): Slab[] => [
      ...outside,
      { part: "Capa", color: "a", region: half, z0: INLAY, z1: cover },
      ...Array.from({ length: Math.round((paper - 0.4) / 0.4) }, (_, i): Slab => ({ part: "Páginas", color: "c", region: offset(pages, i % 2 ? -0.45 : 0), z0: cover + i * 0.4, z1: cover + (i + 1) * 0.4 })).map((slab) => (slab.z1 > T - 2.2 ? { ...slab, region: subtract(slab.region, magnets) } : slab)),
      { part: "Páginas", color: "c", region: subtract(pages, unite(magnets, cut)), z0: T - 0.4, z1: T },
    ];
    const span = H - 14;
    const piece = span / 5;
    const knuckle = (index: number): Slab => {
      const r = barrel;
      const s = r * Math.SQRT1_2;
      const foot = normalize([[start + 0.6, Math.max(0, T - start - r * Math.SQRT2 - 0.6)], [-s, T - s], [0, T], [start + 0.6, T]]);
      const region = intersect(subtract(unite([foot], circle(r * 2, 0, T)), circle(pin, 0, T)), [rect(-9, 0, 9, 30)]);
      return { part: "Capa", color: "a", region, z0: 0, z1: piece - gap, upright: { distance: -span / 2 + index * piece + gap / 2, turn: 0 } };
    };
    const own = (test: (object: DesignObject) => boolean, x: number): Design => ({ ...design, objects: design.objects.filter(test).map((object) => ({ ...object, x: object.x - x })) });
    const [titleArt, pageArt] = [scaled(own((object) => !onPage(object), COVER), scale), scaled(own(onPage, PAGE), scale)];

    // ---- Capa da frente, à esquerda quando aberta ----
    // De frente, a lombada da capa fica à esquerda de quem lê: mesmo lado da meia capa da direita.
    const middle = start + W / 2;
    const allTitle = moved(designRegion(titleArt), middle, 0);
    const inner = offset(half, -4);
    const title = intersect(allTitle, inner);
    const frame = on(params, "trim") ? unite(ringOf(offset(half, -2.6), 0, 0.9), ringOf(offset(half, -4.4), 0, 0.5)) : [];
    const print = patternRegion(subtract(inner, offset(frame, 0.8)), params, title);
    const lettering = paint("Título", title, 0, INLAY, { ...titleArt, objects: titleArt.objects.map((object) => ({ ...object, x: object.x + middle })) }).map((slab) => (slab.color === "b" ? { ...slab, color: "e" as SlabColor } : slab));
    const outer = (withTitle: boolean): Slab[] => [
      { part: "Capa", color: "a", region: subtract(offset(half, -0.3), unite(frame, withTitle ? unite(title, print) : [])), z0: 0, z1: INLAY },
      { part: "Moldura", color: "d", region: frame, z0: 0, z1: INLAY },
      ...(withTitle ? [{ part: "Estampa", color: "p" as SlabColor, region: print, z0: 0, z1: INLAY }, ...lettering] : []),
    ];
    // Vista de dentro, a capa da frente fica à esquerda: tudo espelhado, menos o que está na página.
    const flip = (slab: Slab): Slab => ({ ...slab, region: mirror(slab.region) });

    // ---- Foto ----
    const kind = String(params.photo) as keyof typeof PHOTOS;
    const [, pw, ph] = kind === "custom" ? ["", num(params, "photoW"), num(params, "photoH")] : PHOTOS[kind];
    const photo = rr(pw + 0.8, ph + 0.8, 1, -cx, 0);
    const tooBig = pw > W - 12 || ph > H - 14;
    const arm = Math.min(15, pw * 0.3);
    const corners = on(params, "corners")
      ? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => normalize([[-cx + a * (pw / 2 + 2.4), b * (ph / 2 + 2.4)], [-cx + a * (pw / 2 + 2.4 - arm - 2), b * (ph / 2 + 2.4)], [-cx + a * (pw / 2 + 2.4), b * (ph / 2 + 2.4 - arm - 2)]]))
      : [];
    const grip = subtract(corners, photo);
    const DEEP = 0.8;
    const left: Slab[] = clean([
      ...block(outer(true), []).map(flip).map((slab): Slab => (slab.part === "Páginas" && slab.z1 > T - DEEP + 0.01 && slab.z0 >= T - DEEP - 0.01 ? { ...slab, region: subtract(slab.region, photo) } : slab)),
      { part: "Moldura da foto", color: "d", region: subtract(stroke(offset(photo, 1.6), 0.8), offset(corners, 0.3)), z0: T, z1: T + 0.4 },
      { part: "Cantoneiras", color: "d", region: grip, z0: T, z1: T + 0.4 },
      { part: "Cantoneiras", color: "d", region: corners, z0: T, z1: T + 0.6 },
      ...[1, 3].map(knuckle).map((slab): Slab => ({ ...slab, region: mirror(slab.region) })),
    ]);

    // ---- Página da mensagem ----
    const allText = moved(designRegion(pageArt), cx, 0);
    const sheetArea = offset(pages, -2.6);
    const message = intersect(allText, sheetArea);
    const ruled = on(params, "trim") ? subtract(ringOf(offset(pages, -3), 0, 0.6), unite(offset(magnets, 0.8), offset(message, 0.6))) : [];
    const right: Slab[] = clean([
      ...block(outer(false), []),
      { part: "Filete da página", color: "d", region: ruled, z0: T, z1: T + 0.4 },
      ...paint("Mensagem", subtract(message, magnets), T, T + 0.4, { ...pageArt, objects: pageArt.objects.map((object) => ({ ...object, x: object.x + cx })) }),
      ...[0, 2, 4].map(knuckle),
    ]);

    // ---- Tela ----
    const open = params.show === "open";
    const place = (degrees: number) => {
      const a = (degrees * Math.PI) / 180;
      // Gira em torno do pino, que fica na altura T da mesa.
      return { turn: degrees, shiftX: -T * Math.sin(a), shiftZ: -T * Math.cos(a) };
    };
    const tilt = num(params, "angle");
    const [l, r] = open ? [place(tilt), place(-tilt)] : [place(180), place(0)];
    const picture = samplePhoto(rr(pw, ph, 0.6, -cx, 0), 0);
    const ghost: BuiltObject = { name: "Foto", slabs: picture.slabs.map((slab) => ({ ...slab, z0: slab.z0 + T - DEEP + 0.05, z1: slab.z1 + T - DEEP + 0.05 })), ...l };
    const lost = area(allTitle) - area(title) > 1 || area(allText) - area(message) > 1;
    const back = (region: Poly[], x: number, from: number) => transform(moved(region, -from, 0), 1 / scale, 0, x, 0);
    return {
      objects: [{ name: "Capa com a foto", slabs: left, ...l }, { name: "Página da mensagem", slabs: right, ...r }],
      ghosts: open ? [ghost] : [],
      warnings: [...(lost ? [CUT] : []), ...(tooBig ? ["A foto não cabe na página. Aumente a altura do livro ou escolha uma foto menor."] : [])],
      ground: -H / 2,
      size: open ? { width: (W + start) * 2, height: H, depth: T + 1 } : { width: W + start + barrel, height: H, depth: T * 2 + 0.6 },
      view: { key: open ? "open" : "closed", elevation: open ? 0.22 : 0.16, azimuth: open ? -0.12 : -0.5 },
      flat: [
        { part: "Capa", color: "a", region: back(half, COVER, middle), z0: 0, z1: 0.6 },
        { part: "Moldura", color: "d", region: back(frame, COVER, middle), z0: 0.6, z1: 1 },
        { part: "Estampa", color: "p", region: back(print, COVER, middle), z0: 0.6, z1: 1 },
        ...lettering.map((slab): Slab => ({ ...slab, region: back(slab.region, COVER, middle), z0: 0.6, z1: 1.2 })),
        { part: "Capa", color: "a", region: back(half, PAGE, cx), z0: 0, z1: 0.6 },
        { part: "Páginas", color: "c", region: back(pages, PAGE, cx), z0: 0.6, z1: 1 },
        { part: "Filete da página", color: "d", region: back(ruled, PAGE, cx), z0: 1, z1: 1.2 },
        ...right.filter((slab) => slab.part.startsWith("Mensagem")).map((slab): Slab => ({ ...slab, region: back(slab.region, PAGE, cx), z0: 1, z1: 1.4 })),
      ],
    };
  },
};
