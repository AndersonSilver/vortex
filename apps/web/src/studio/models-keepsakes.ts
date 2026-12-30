/** Presentes com data e nome: mapa das estrelas, calendário eterno, camisa de mesa e quadro de rotina. */
import { dot, fitted, mirrored, moved, picked, ringOf, rr, sheet, soft, turned, word } from "./bits";
import type { CrestSpot } from "./crests";
import { designRegion, iconOutline, type Design, type DesignObject, type DesignPreset } from "./design";
import { area, boundsOf, intersect, normalize, offset, rect, shape, strokeLines, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, field, fitText, iconAt, INLAY, mirror, num, NUMBER_FONT, on, paint, patternGroup, patternRegion, PATTERN_DEFAULTS, railBase, textAt, type BuiltObject, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { ANTON, LOBSTER } from "./models-mug";
import { fieldChoice, fieldMarks, teamField, type FieldKind } from "./models-teams";
import { keyholes, plateField, plateOutline, plateSlabs } from "./plates";
import { constellations, stars, type Sky } from "./stars";

const CUT = "Parte do desenho passa da peça e foi cortada. Diminua ou mude de lugar no editor.";

// ---- Mapa das estrelas ----

const PLATE = { w: 130, h: 170, sky: 54, y: 25 };
/** Nome, latitude, longitude e fuso, sem horário de verão. */
const CITIES: Record<string, [string, number, number, number]> = {
  sp: ["São Paulo", -23.55, -46.63, -3],
  rj: ["Rio de Janeiro", -22.91, -43.2, -3],
  bh: ["Belo Horizonte", -19.92, -43.94, -3],
  bsb: ["Brasília", -15.79, -47.88, -3],
  ssa: ["Salvador", -12.97, -38.5, -3],
  rec: ["Recife", -8.05, -34.9, -3],
  for: ["Fortaleza", -3.73, -38.52, -3],
  natal: ["Natal", -5.79, -35.21, -3],
  bel: ["Belém", -1.46, -48.49, -3],
  mao: ["Manaus", -3.12, -60.02, -4],
  cgb: ["Cuiabá", -15.6, -56.1, -4],
  cgr: ["Campo Grande", -20.44, -54.65, -4],
  gyn: ["Goiânia", -16.68, -49.25, -3],
  vix: ["Vitória", -20.32, -40.34, -3],
  cwb: ["Curitiba", -25.43, -49.27, -3],
  fln: ["Florianópolis", -27.6, -48.55, -3],
  poa: ["Porto Alegre", -30.03, -51.23, -3],
};
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const SKIES = { circle: "Redondo", heart: "Coração", square: "Quadrado", hexagon: "Hexágono" } as const;
const skyShape = (kind: string): Poly[] => {
  const size = PLATE.sky * 2;
  return kind === "circle" ? circle(size) : kind === "heart" ? fitted(shape("heart"), size * 1.04, size) : fitted(shape(kind as "square"), size, size);
};
const daysIn = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/** Onde cada ponto do céu aparece para quem olha para cima: norte no alto, leste à esquerda. Fora do horizonte, nulo. */
function dome(params: Params): (at: Sky) => Point | null {
  const other = params.city === "other";
  const [, lat, long, zone] = other ? ["", num(params, "lat"), num(params, "long"), Math.round(num(params, "long") / 15)] : CITIES[String(params.city)] ?? CITIES.sp;
  const day = Math.min(num(params, "day"), daysIn(num(params, "year"), num(params, "month")));
  const julian = Date.UTC(num(params, "year"), num(params, "month") - 1, day) / 86400000 + 2440587.5 + (num(params, "hour") - zone) / 24;
  // Hora sideral do lugar, em graus: é ela que diz que parte do céu está em cima.
  const sidereal = 280.46061837 + 360.98564736629 * (julian - 2451545) + long;
  const [sin, cos] = [Math.sin((lat * Math.PI) / 180), Math.cos((lat * Math.PI) / 180)];
  return ([ascension, declination]) => {
    const hour = ((sidereal - ascension) * Math.PI) / 180;
    const [sd, cd] = [Math.sin((declination * Math.PI) / 180), Math.cos((declination * Math.PI) / 180)];
    const up = sin * sd + cos * cd * Math.cos(hour);
    if (up < -0.35) return null;
    const north = sd * cos - cd * Math.cos(hour) * sin;
    const east = -cd * Math.sin(hour);
    // Projeção estereográfica: as constelações não deformam perto da borda.
    return [(-east / (1 + up)) * PLATE.sky, (north / (1 + up)) * PLATE.sky];
  };
}

const heavens = new Map<string, { dots: Poly[]; lines: Poly[] }>();
/** As estrelas e as linhas, em volta de (0, 0), no raio de desenho. */
function heaven(params: Params): { dots: Poly[]; lines: Poly[] } {
  const id = ["city", "lat", "long", "day", "month", "year", "hour", "amount", "lines", "glow"].map((key) => params[key]).join("|");
  let made = heavens.get(id);
  if (made) return made;
  const see = dome(params);
  const limit = { few: 3.5, some: 4.2, many: 4.8 }[String(params.amount)] ?? 4.2;
  const near = (point: Point | null): point is Point => Boolean(point) && Math.hypot(point![0], point![1]) < PLATE.sky * 1.5;
  const spark = iconOutline("sparkle");
  const dots: Poly[] = [];
  for (const { at, mag } of stars()) {
    if (mag > limit) break;
    const place = see(at);
    if (!near(place)) continue;
    const r = 0.5 + Math.max(0, 4.8 - mag) * 0.21;
    if (on(params, "glow") && mag < 1.3) dots.push(...fitted(spark, r * 5.4, r * 5.4, ...place));
    else dots.push(dot(r, ...place));
  }
  const strokes = on(params, "lines")
    ? constellations().flatMap((line) => {
        const parts: Point[][] = [[]];
        for (const at of line) {
          const place = see(at);
          if (near(place)) parts[parts.length - 1].push(place);
          else if (parts[parts.length - 1].length) parts.push([]);
        }
        return parts.filter((part) => part.length > 1);
      })
    : [];
  const joined = union(dots);
  made = { dots: joined, lines: strokes.length ? subtract(strokeLines(strokes, 0.55), offset(joined, 0.55)) : [] };
  if (heavens.size > 12) heavens.delete(heavens.keys().next().value!);
  heavens.set(id, made);
  return made;
}

const verse = (line: string): DesignPreset => ({
  key: line,
  label: line.charAt(0) + line.slice(1).toLowerCase(),
  objects: ({ text }) => [textAt(LOBSTER, text, 0, -48, fitText(text, 108, 15)), textAt(ANTON, line, 0, -62.5, fitText(line, 104, 5))],
});

export const starMap: StudioModel = {
  label: "Mapa das estrelas",
  summary: "O céu de verdade na data, na hora e na cidade que você escolher, com nomes e frase.",
  formats: null,
  usesBorder: false,
  styled: false,
  elevation: 0.06,
  azimuth: -0.28,
  canvas: 200,
  presets: {
    size: 110,
    keep: () => false,
    own: ["O CÉU DO NOSSO PRIMEIRO ENCONTRO", "O CÉU DO DIA EM QUE VOCÊ NASCEU", "O CÉU DO NOSSO CASAMENTO", "O CÉU DO DIA DO SIM", "A NOITE EM QUE TUDO COMEÇOU", "O CÉU DO SEU PRIMEIRO DIA"].map(verse),
  },
  defaults: {
    city: "sp", lat: -23.5, long: -46.6, day: 12, month: 6, year: 2021, hour: 20, stamp: true,
    sky: "circle", plate: "rounded", amount: "some", lines: true, glow: true, ticks: true, trim: true, height: 170, depth: 3.2, mount: "base",
    colorA: "#17213F", colorB: "#F4EAD2", colorC: "#0C1226", colorD: "#D4AF37", colorE: "#6C7BA8",
  },
  groups: [
    {
      label: "Quando e onde",
      open: true,
      fields: [
        field("day", "Dia", [1, 31, 1], undefined, { unit: "" }),
        field("month", "Mês", [1, 12, 1], undefined, { unit: "" }),
        field("year", "Ano", [1930, 2040, 1], undefined, { unit: "" }),
        field("hour", "Hora", [0, 23.5, 0.5], "Em horário normal. Se era horário de verão, tire 1.", { unit: "h" }),
        choice("city", "Cidade", { ...Object.fromEntries(Object.entries(CITIES).map(([key, [name]]) => [key, name])), other: "Outro lugar" }),
        field("lat", "Latitude", [-60, 70, 0.1], "Sul é negativo.", { unit: "°", when: (params) => params.city === "other" }),
        field("long", "Longitude", [-180, 180, 0.1], "Oeste é negativo.", { unit: "°", when: (params) => params.city === "other" }),
        { kind: "toggle", key: "stamp", label: "Escrever data e cidade", hint: "Uma linha pequena, embaixo da frase." },
      ],
    },
    {
      label: "Céu",
      open: true,
      fields: [
        choice("sky", "Formato do céu", Object.fromEntries(Object.entries(SKIES).map(([kind, name]) => [kind, [name, () => skyShape(kind)]])) as Record<string, [string, () => Poly[]]>),
        choice("amount", "Estrelas", { few: "Só as fortes", some: "Médio", many: "Muitas" }),
        { kind: "toggle", key: "lines", label: "Linhas das constelações" },
        { kind: "toggle", key: "glow", label: "Brilho nas mais fortes", hint: "As que mais brilham viram estrela de quatro pontas." },
        { kind: "toggle", key: "ticks", label: "Régua em volta", when: (params) => params.sky === "circle" },
      ],
    },
    {
      label: "Placa",
      open: true,
      fields: [
        plateField(["rounded", "arch", "ticket"], [65, 85]),
        { kind: "toggle", key: "trim", label: "Filete na borda" },
        choice("mount", "Como fica", { base: "Na mesa, com base", wall: "Na parede", none: "Só a placa" }),
        field("height", "Altura", [110, 250, 1]),
        field("depth", "Espessura", [2.4, 6, 0.2]),
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        { kind: "color", key: "colorA", label: "Placa", hint: "E a base." },
        { kind: "color", key: "colorC", label: "Céu", hint: "O fundo das estrelas." },
        { kind: "color", key: "colorB", label: "Estrelas e letras", hint: "O que fica em relevo." },
        { kind: "color", key: "colorE", label: "Constelações", hint: "As linhas finas." },
        { kind: "color", key: "colorD", label: "Aro e filete", hint: "Dourado fica bonito." },
      ],
    },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 100 }, objects: verse("O CÉU DO NOSSO PRIMEIRO ENCONTRO").objects({ font: ANTON, text, s: 1 }), border: { enabled: false, width: 1.6 } }),
  printNotes: [
    "Imprime deitado, sem suporte. As estrelas menores têm 1 mm: use a primeira camada bem nivelada e velocidade baixa no topo.",
    "Filamento que brilha no escuro nas estrelas dá um efeito bonito.",
    "As posições vêm de um catálogo real de estrelas; planetas e Lua não entram.",
  ],
  build(design, params) {
    const scale = num(params, "height") / PLATE.h;
    const T = num(params, "depth");
    const sized = (polys: Poly[]) => transform(polys, scale, 0, 0, 0);
    const outline = plateOutline(String(params.plate), PLATE.w, PLATE.h);
    // Placa de topo curvo aperta os cantos: o céu encolhe até sobrar borda.
    const room = offset(outline, -5.2);
    const fit = [1, 0.96, 0.92, 0.88, 0.84, 0.8].find((k) => area(subtract(transform(skyShape(String(params.sky)), k, 0, 0, PLATE.y), room)) < 0.5) ?? 0.76;
    const window = transform(skyShape(String(params.sky)), fit, 0, 0, PLATE.y);
    const ruled = on(params, "ticks") && params.sky === "circle";
    const rim = ringOf(window, 1.3, 0);
    const { dots, lines } = heaven(params);
    const safe = offset(window, -0.7);
    const up = (polys: Poly[]) => intersect(moved(polys, 0, PLATE.y), safe);
    const ticks = ruled
      ? Array.from({ length: 72 }, (_, i) => turned([rect(-0.3, PLATE.sky + 2.1, 0.3, PLATE.sky + (i % 6 ? 3.5 : 5))], i * 5, 0, PLATE.y)).flat()
      : [];
    const [, place] = params.city === "other" ? ["", ""] : ["", CITIES[String(params.city)]?.[0] ?? ""];
    const day = Math.min(num(params, "day"), daysIn(num(params, "year"), num(params, "month")));
    const stamp = on(params, "stamp") ? word(ANTON, `${day} DE ${MONTHS[num(params, "month") - 1].toUpperCase()} DE ${num(params, "year")}${place ? ` · ${place.toUpperCase()}` : ""}`, 96, 4.4, 0, -72.5) : [];
    const free = subtract(offset(outline, on(params, "trim") ? -4.6 : -2), offset(window, ruled ? 5.6 : 2));
    const drawn = designRegion(design);
    const kept = intersect(drawn, free);
    const trim = on(params, "trim") ? subtract(offset(outline, -2.2), offset(outline, -3.2)) : [];
    const cuts = params.mount === "wall" ? keyholes([[-34 * scale, 66 * scale], [34 * scale, 66 * scale]], T) : [];
    const face = T - INLAY;
    const body = plateSlabs("Placa", "a", sized(outline), T, cuts).flatMap((slab): Slab[] => {
      // O céu é embutido: a placa para antes dele.
      if (slab.z1 <= face + 0.001) return [slab];
      const open = { ...slab, region: subtract(slab.region, sized(window)) };
      return slab.z0 >= face - 0.001 ? [open] : [{ ...slab, z1: face }, { ...open, z0: face }];
    });
    const slabs = clean([
      ...body,
      { part: "Céu", color: "c", region: sized(window), z0: face, z1: T },
      { part: "Constelações", color: "e", region: sized(up(lines)), z0: T, z1: T + 0.4 },
      { part: "Estrelas", color: "b", region: sized(up(dots)), z0: T, z1: T + 0.6 },
      { part: "Aro", color: "d", region: sized(rim), z0: T, z1: T + 1.4 },
      { part: "Régua", color: "d", region: sized(ticks), z0: T, z1: T + 0.6 },
      { part: "Filete", color: "d", region: sized(subtract(trim, offset(kept, 0.8))), z0: T, z1: T + 0.6 },
      { part: "Data", color: "d", region: sized(stamp), z0: T, z1: T + 0.6 },
      ...paint("Nome", sized(kept), T, T + 0.8, { ...design, objects: design.objects.map((object) => ({ ...object, x: object.x * scale, y: object.y * scale, size: object.size * scale })) }),
    ]);
    const low = (-PLATE.h / 2) * scale;
    const based = params.mount === "base";
    const box = boundsOf(intersect(sized(outline), [rect(-200, low - 1, 200, low + 6)]))!;
    return {
      objects: [{ name: "Mapa das estrelas", slabs }, ...(based ? [railBase(box.maxX - box.minX, T, low, "a", 46)] : [])],
      warnings: area(drawn) - area(kept) > 1 ? [CUT] : [],
      ground: based ? low - 5 : low,
      size: { width: PLATE.w * scale + (based ? 18 : 0), height: PLATE.h * scale + (based ? 5 : 0), depth: based ? 46 : T + 1.4 },
      flat: slabs.map((slab) => ({ ...slab, region: transform(slab.region, 1 / scale, 0, 0, 0) })),
    };
  },
};

// ---- Calendário eterno ----

const CAL = { w: 160, top: 50, low: -62, day: -3, from: 13.5, reach: 30, disc: 40, month: 32.5, hub: -8, monthReach: 40.5, monthDisc: 47, thick: 2.4, gap: 0.4, pin: 3 };
const SHORT = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
const CAL_CREST: CrestSpot = { xs: [-53], y: 18, width: 30, height: 34, inside: (object) => object.kind !== "text" && object.x < -25 && object.y > -10 };

export const perpetualCalendar: StudioModel = {
  label: "Calendário eterno",
  summary: "Discos que giram atrás da placa mostram o dia e o mês. Vale para todos os anos.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.12,
  azimuth: -0.34,
  canvas: 180,
  crest: CAL_CREST,
  presets: {
    size: 100,
    keep: () => false,
    own: ["star", "heart", "paw", "gradcap", "stethoscope", "rocket", "gamepad", "coffee"].map((icon) => ({ key: icon, label: `Com figura ${["star", "heart", "paw", "gradcap", "stethoscope", "rocket", "gamepad", "coffee"].indexOf(icon) + 1}`, objects: ({ font, text }) => [textAt(font, text, 0, -41, fitText(text, 104, 16)), iconAt(icon, -53, 16, 24), iconAt(icon, 53, 16, 24)] })),
  },
  defaults: {
    day: 25, month: 12, plate: "rounded", frame: true, base: true, gap: 0.3, ...PATTERN_DEFAULTS, team: "",
    colorA: "#6C3FD1", colorB: "#FFFFFF", colorC: "#FFFFFF", colorD: "#F2B84B", colorE: "#2A1B52",
  },
  groups: [
    {
      label: "Data na tela",
      open: true,
      fields: [field("day", "Dia", [1, 31, 1], "Só para ver como fica. Na peça, gire pela beirada.", { unit: "" }), field("month", "Mês", [1, 12, 1], undefined, { unit: "" })],
    },
    {
      label: "Placa",
      open: true,
      fields: [
        plateField(["rounded", "ticket", "colonial", "arch"], [71, 54]),
        { kind: "toggle", key: "frame", label: "Filete e moldura" },
        { kind: "toggle", key: "base", label: "Com base" },
        field("gap", "Folga do pino", [0.15, 0.6, 0.05], "Se o disco ficar duro, aumente."),
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        teamField,
        { kind: "color", key: "colorA", label: "Placa e base", hint: "A frente inteira." },
        { kind: "color", key: "colorB", label: "Nome e figuras", hint: "Embutidos na frente." },
        { kind: "color", key: "colorD", label: "Filete e moldura", hint: "Na borda e em volta das janelas." },
        { kind: "color", key: "colorC", label: "Discos", hint: "O fundo dos números." },
        { kind: "color", key: "colorE", label: "Números", hint: "E os meses." },
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 100 }, objects: [textAt(LOBSTER, text, 0, -41, fitText(text, 112, 19)), iconAt("star", -53, 16, 24), iconAt("star", 53, 16, 24)], border: { enabled: false, width: 1.6 } }),
  printNotes: [
    "A placa imprime com a frente na mesa: sai lisa, com o desenho embutido.",
    "Montagem: ponha os dois discos de dia nos pinos de fora, o disco do mês no pino do meio e prenda com a tampinha. Só ela leva cola.",
    "Os dias giram pela beirada, que sobra dos lados. O mês gira por trás, pelos furos do dedo.",
  ],
  build(design, params) {
    const tall = CAL.top - CAL.low;
    const outline = moved(plateOutline(String(params.plate), CAL.w, tall), 0, (CAL.top + CAL.low) / 2);
    const centers = { tens: [-CAL.from - CAL.reach, CAL.day], units: [CAL.from + CAL.reach, CAL.day], month: [0, CAL.hub] } as Record<string, Point>;
    const windows = [...rr(18, 18.4, 3.4, -CAL.from, CAL.day), ...rr(18, 18.4, 3.4, CAL.from, CAL.day), ...rr(20, 11, 3.2, 0, CAL.month)];
    const frame = on(params, "frame") ? subtract(offset(windows, 1.8), windows) : [];
    // Filete na frente toda, que para onde a placa entra na base.
    const trim = on(params, "frame") ? intersect(subtract(offset(outline, -2.4), offset(outline, -3.6)), [rect(-200, CAL.low + (on(params, "base") ? 6 : 0), 200, 200)]) : [];
    const free = subtract(offset(outline, on(params, "frame") ? -4.4 : -2), offset(windows, on(params, "frame") ? 2.6 : 1));
    const drawn = designRegion(design);
    // O pé da placa entra na base.
    const kept = intersect(drawn, intersect(free, [rect(-200, CAL.low + 7, 200, 200)]));
    const print = patternRegion(subtract(free, offset(kept, 0.8)), params, []);
    const depth = 3;
    const plate = subtract(outline, windows);
    const flip = (slab: Slab): Slab => ({ ...slab, region: mirror(slab.region) });
    const pins: [string, number][] = [["tens", CAL.thick + 0.2], ["units", CAL.thick + 0.2], ["month", (CAL.thick + CAL.gap) * 2 + 2.6]];
    const front: Slab[] = [
      { part: "Placa", color: "a", region: subtract(offset(plate, -0.2), [...kept, ...frame, ...trim, ...print]), z0: 0, z1: INLAY },
      { part: "Moldura", color: "d", region: [...frame, ...trim], z0: 0, z1: INLAY },
      { part: "Estampa", color: "p", region: print, z0: 0, z1: INLAY },
      ...paint("Desenho", kept, 0, INLAY, design),
      { part: "Placa", color: "a", region: plate, z0: INLAY, z1: depth },
      // Um calço em volta do pino afasta o disco da placa.
      ...pins.flatMap(([key, long]): Slab[] => {
        const lift = key === "month" ? CAL.thick + CAL.gap * 2 : CAL.gap;
        return [
          { part: "Placa", color: "a", region: circle(key === "month" ? 7.4 : 11, ...centers[key]), z0: depth, z1: depth + lift },
          { part: "Placa", color: "a", region: circle(CAL.pin * 2, ...centers[key]), z0: depth + lift, z1: depth + (key === "month" ? CAL.gap * 3 + CAL.thick * 2 + 2.6 : lift + long) },
        ];
      }),
    ];
    const hole = circle((CAL.pin + num(params, "gap")) * 2);
    const knurl = (radius: number, count: number) => Array.from({ length: count }, (_, i) => dot(1.5, Math.cos((i / count) * Math.PI * 2) * (radius + 0.7), Math.sin((i / count) * Math.PI * 2) * (radius + 0.7), 12));
    const wheel = (part: string, radius: number, marks: Poly[], holes: Poly[] = []): Slab[] => {
      const body = subtract(subtract(circle(radius * 2), knurl(radius, Math.round(radius * 1.2))), [...hole, ...holes]);
      const ink = intersect(marks, offset(body, -0.4));
      return clean([
        { part, color: "c", region: offset(body, -0.25), z0: 0, z1: 0.4 },
        { part, color: "c", region: body, z0: 0.4, z1: CAL.thick - INLAY },
        { part, color: "c", region: subtract(body, ink), z0: CAL.thick - INLAY, z1: CAL.thick },
        { part: "Números", color: "e", region: ink, z0: CAL.thick - INLAY, z1: CAL.thick },
      ]);
    };
    const day = num(params, "day");
    const dial = (labels: string[], reach: number, side: number, w: number, h: number, shown: number, font = NUMBER_FONT) =>
      labels.flatMap((label, i) => {
        const art = side === 90 ? word(font, label, w, h, 0, reach) : word(font, label, w, h, side === 0 ? reach : -reach, 0);
        return turned(art, (i - shown) * (360 / labels.length) * (side === 180 ? -1 : 1));
      });
    const finger = [0, 1, 2, 3].flatMap((i) => circle(12, Math.cos((i / 2) * Math.PI + 0.78) * 19, Math.sin((i / 2) * Math.PI + 0.78) * 19));
    const behind = -CAL.gap - CAL.thick;
    const objects: BuiltObject[] = [
      { name: "Placa", faceDown: true, shiftZ: depth, slabs: clean(front.map(flip)) },
      { name: "Disco da dezena", shiftZ: behind, shiftX: centers.tens[0], slabs: wheel("Disco", CAL.disc, dial(["0", "1", "2", "3", "0", "1", "2", "3"], CAL.reach, 0, 13, 14.4, Math.floor(day / 10))) },
      { name: "Disco da unidade", shiftZ: behind, shiftX: centers.units[0], slabs: wheel("Disco", CAL.disc, dial([..."0123456789"], CAL.reach, 180, 13, 14.4, day % 10)) },
      { name: "Disco do mês", shiftZ: behind * 2, slabs: wheel("Disco", CAL.monthDisc, dial(SHORT, CAL.monthReach, 90, 15.4, 7, num(params, "month") - 1), finger) },
      {
        name: "Tampinha",
        shiftZ: behind * 2 - 3,
        slabs: clean([
          { part: "Tampinha", color: "d", region: circle(15), z0: 0, z1: 0.8 },
          { part: "Tampinha", color: "d", region: subtract(circle(15), circle(CAL.pin * 2 + 0.2)), z0: 0.8, z1: 3 },
        ]),
      },
    ];
    // Os discos são desenhados em volta do próprio furo: aqui vão para a altura do pino.
    for (const [i, y] of [[1, CAL.day], [2, CAL.day], [3, CAL.hub], [4, CAL.hub]] as const) objects[i].slabs = objects[i].slabs.map((slab) => ({ ...slab, region: moved(slab.region, 0, y) }));
    const based = on(params, "base");
    const foot = boundsOf(intersect(outline, [rect(-200, CAL.low - 1, 200, CAL.low + 6)]))!;
    if (based) objects.push(railBase(foot.maxX - foot.minX, depth, CAL.low, "a", 48));
    const seen = (index: number): Slab[] => objects[index].slabs.filter((slab) => slab.z1 > CAL.thick - 0.1 && slab.z0 > 1).map((slab) => ({ ...slab, region: intersect(moved(slab.region, objects[index].shiftX ?? 0, 0), offset(windows, 0.1)), z0: 0, z1: 0.5 }));
    return {
      objects,
      warnings: area(drawn) - area(kept) > 1 ? [CUT] : [],
      ground: based ? CAL.low - 5 : CAL.low,
      size: { width: based ? CAL.w + 18 : CAL.w + 8, height: tall + (based ? 5 : 0), depth: based ? 48 : 12 },
      flat: clean([...front.filter((slab) => slab.z0 === 0).map((slab) => ({ ...slab, z0: 0.5, z1: 1.5 })), ...seen(1), ...seen(2), ...seen(3)]),
    };
  },
};

// ---- Camisa de time de mesa ----

const SHIRT_CREST: CrestSpot = { xs: [0], y: -31, width: 15, height: 17, inside: (object) => object.kind !== "text" && object.y < -18 };
const COLLARS = { round: "Redonda", v: "Em V", polo: "Polo" } as const;
const TORSO: Point[] = [[10, 52], [25, 47.4], [31, 42], [29.6, 20], [28.4, 2], [28.8, -24], [30, -50]];
const SLEEVE: Point[] = [[18, 50.4], [24, 48.4], [30, 45.4], [35.4, 41.2], [40, 36], [54.5, 14.5], [42, 6.8], [29.6, 24], [26, 34]];

/** As partes da camisa vista de costas: tronco, mangas, punhos, gola e costuras. */
function shirt(collar: string) {
  const neck = collar === "v" ? mirrored([[9.5, 60], [9.5, 52], [0, 41]]) : mirrored(Array.from({ length: 13 }, (_, i): Point => [Math.cos((i / 12) * (Math.PI / 2)) * 10, 52.6 - Math.sin((i / 12) * (Math.PI / 2)) * (collar === "polo" ? 3 : 5)]).concat([[0, 47]]).reverse().concat([[10, 62]]).reverse());
  const torso = subtract(soft([mirrored(TORSO)], 1.4, 0.4), [neck]);
  const arm = soft([normalize(SLEEVE)], 1.2, 0.2);
  const sleeves = [...arm, ...mirror(arm)];
  const whole = subtract(soft(unite(torso, sleeves), 0.6, 1.4), [neck]);
  const cuff = (() => {
    const band = [normalize([[58, 13], [54, 18.6], [38.6, 7.8], [43, 2]])].flatMap((poly) => transform([poly], 1, 0, 0, 0));
    return intersect([...band, ...mirror(band)], whole);
  })();
  const ring = intersect(offset([neck], collar === "polo" ? 4.4 : 2.8), whole);
  const seams = intersect(subtract(ringOf(sleeves, 0, 0.7), offset(cuff, 0.4)), offset(whole, -1.6));
  const hem = intersect([rect(-40, -46.6, 40, -46)], offset(whole, -1.2));
  return { whole, sleeves: subtract(intersect(sleeves, whole), [normalize([[-26, -60], [26, -60], [26, 60], [-26, 60]])]), cuff, ring, seams, hem };
}

export const jersey: StudioModel = {
  label: "Camisa de time de mesa",
  summary: "Camisa em miniatura com nome e número nas costas, escudo, listras do time e base.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.1,
  azimuth: -0.36,
  canvas: 180,
  crest: SHIRT_CREST,
  presets: {
    size: 60,
    keep: (object) => object.kind !== "text" && object.y < -18,
    own: ["10", "9", "7", "1", "11", "5", "23", "99"].map((digits) => ({ key: digits, label: `Camisa ${digits}`, objects: ({ text }) => [textAt(ANTON, text.toUpperCase(), 0, 33.5, fitText(text, 40, 8)), textAt(ANTON, digits, 0, 2, 38)] })),
  },
  defaults: {
    height: 120, depth: 4.4, relief: 0.8, halo: 0.9, field: "columns", collar: "round", base: true, seams: true, ...PATTERN_DEFAULTS, team: "",
    colorA: "#C8102E", colorE: "#15151A", colorB: "#FFFFFF", colorC: "#15151A", colorD: "#15151A",
  },
  groups: [
    {
      label: "Time e cores",
      open: true,
      fields: [
        teamField,
        { kind: "color", key: "colorA", label: "Camisa", hint: "A cor principal." },
        { kind: "color", key: "colorE", label: "Listras", hint: "A segunda cor.", when: (params) => params.field !== "plain" },
        { kind: "color", key: "colorB", label: "Nome e número", hint: "O relevo das costas." },
        { kind: "color", key: "colorC", label: "Contorno do número", hint: "E a gola e os punhos." },
        { kind: "color", key: "colorD", label: "Base", hint: "O pé onde a camisa encaixa.", when: (params) => on(params, "base") },
      ],
    },
    {
      label: "Camisa",
      open: true,
      fields: [
        fieldChoice("field", "Desenho do tecido"),
        choice("collar", "Gola", COLLARS),
        { kind: "toggle", key: "seams", label: "Costuras", hint: "Sulcos finos nas mangas e na barra." },
        { kind: "toggle", key: "base", label: "Com base" },
      ],
    },
    {
      label: "Medidas",
      open: true,
      fields: [
        field("height", "Altura", [70, 175, 1]),
        field("depth", "Espessura", [3, 8, 0.2]),
        field("relief", "Relevo do número", [0.4, 2, 0.2]),
        field("halo", "Contorno do número", [0, 2, 0.1], "0 tira o contorno."),
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 100 }, objects: [textAt(ANTON, text.toUpperCase(), 0, 33.5, fitText(text, 40, 8)), textAt(ANTON, "10", 0, 2, 38)], border: { enabled: false, width: 1.6 } }),
  rename: (design, name) => {
    const first = design.objects.find((object) => object.kind === "text" && object.y > 24) ?? design.objects.find((object) => object.kind === "text");
    return { ...design, objects: design.objects.map((object) => (object === first && object.kind === "text" ? { ...object, text: name.toUpperCase(), size: fitText(name, 40, 8) } : object)) };
  },
  printNotes: ["Imprime deitada, sem suporte. A base sai à parte e a barra da camisa entra no rasgo.", "Para um time inteiro, use “Vários nomes de uma vez” e troque o número no editor."],
  build(design, params) {
    const scale = num(params, "height") / 102;
    const T = num(params, "depth");
    const { whole, cuff, ring, seams, hem } = shirt(String(params.collar));
    const drawn = designRegion(design);
    const kept = intersect(drawn, offset(whole, -1));
    const width = num(params, "halo");
    const crest = designRegion(picked(design, (object) => SHIRT_CREST.inside(object)));
    const letters = subtract(kept, crest);
    const halo = width > 0 ? subtract(intersect(offset(letters, width / scale), offset(whole, -0.6)), letters) : [];
    const trims = unite(cuff, ring);
    const marks = subtract(intersect(moved(fieldMarks(String(params.field) as FieldKind, 104), 0, 0), whole), trims);
    const print = patternRegion(subtract(whole, unite(trims, offset(unite(kept, halo), 0.8))), params, []);
    const lines = on(params, "seams") ? subtract(unite(seams, hem), offset(unite(kept, halo), 0.6)) : [];
    const sized = (region: Poly[]) => transform(region, scale, 0, 0, 0);
    const face = T - INLAY;
    const cut = (region: Poly[]) => subtract(region, lines);
    const top = (part: string, color: SlabColor, region: Poly[]): Slab[] => [
      { part, color, region: sized(region), z0: face, z1: T - 0.3 },
      { part, color, region: sized(cut(region)), z0: T - 0.3, z1: T },
    ];
    const art: Design = { ...design, objects: design.objects.map((object) => ({ ...object, x: object.x * scale, y: object.y * scale, size: object.size * scale })) };
    const slabs = clean([
      { part: "Camisa", color: "a", region: offset(sized(whole), -0.3), z0: 0, z1: 0.4 },
      { part: "Camisa", color: "a", region: sized(whole), z0: 0.4, z1: face },
      ...top("Camisa", "a", subtract(subtract(whole, trims), [...marks, ...print])),
      ...top("Listras", "e", subtract(marks, print)),
      ...top("Estampa", "p", print),
      { part: "Gola e punhos", color: "c", region: sized(trims), z0: face, z1: T + 0.6 },
      { part: "Contorno", color: "c", region: sized(halo), z0: T, z1: T + 0.4 },
      ...paint("Nome e número", sized(kept), T, T + num(params, "relief"), art),
    ]);
    const low = -50 * scale;
    const based = on(params, "base");
    return {
      objects: [{ name: "Camisa", slabs }, ...(based ? [railBase(59 * scale, T, low, "d", 40)] : [])],
      warnings: area(drawn) - area(kept) > 1 ? [CUT] : [],
      ground: based ? low - 5 : low,
      size: { width: 108 * scale, height: 102 * scale + (based ? 5 : 0), depth: based ? 40 : T + 1 },
      flat: slabs.map((slab) => ({ ...slab, region: transform(slab.region, 1 / scale, 0, 0, 0) })),
    };
  },
};

// ---- Quadro de rotina ----

const BOARD = { w: 172, pitch: 23, track: 62, right: 78, groove: 3.4 };
const isHead = (object: DesignObject) => object.y > 52;
const tasks = (label: string, icon: string, rows: [string, string][]): DesignPreset => ({
  key: label,
  label,
  objects: ({ text }) => routine(text, icon, rows),
});
const routine = (text: string, icon: string, rows: [string, string][]): DesignObject[] => [
  textAt(LOBSTER, text, 0, 66, fitText(text, 104, 17)),
  iconAt(icon, -70, 66, 15),
  iconAt(icon, 70, 66, 15),
  ...rows.flatMap(([task, own], i) => [iconAt(own, -73, 36 - i * BOARD.pitch, 12.5), textAt(NUMBER_FONT, task, -25, 36 - i * BOARD.pitch, fitText(task, 52, 7.6))]),
];
const MORNING: [string, string][] = [["ESCOVAR OS DENTES", "tooth"], ["TOMAR CAFÉ", "coffee"], ["VESTIR A ROUPA", "bow"], ["LIÇÃO DE CASA", "book"], ["DAR COMIDA AO PET", "paw"]];

export const routineBoard: StudioModel = {
  label: "Quadro de rotina",
  summary: "Quadro infantil com o nome e as tarefas: a pecinha desliza e mostra o que já foi feito.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.16,
  azimuth: -0.24,
  canvas: 200,
  presets: {
    size: 110,
    keep: () => false,
    own: [
      tasks("Manhã", "sun", MORNING),
      tasks("Noite", "moon", [["TOMAR BANHO", "drop"], ["JANTAR", "chefhat"], ["ESCOVAR OS DENTES", "tooth"], ["GUARDAR BRINQUEDOS", "car"], ["LER UMA HISTÓRIA", "book"]]),
      tasks("Escola", "gradcap", [["ARRUMAR A MOCHILA", "book"], ["LIÇÃO DE CASA", "ruler"], ["ESTUDAR 30 MINUTOS", "clock"], ["SEPARAR O UNIFORME", "bow"], ["LANCHE NA BOLSA", "candy"]]),
      tasks("Casa", "house", [["ARRUMAR A CAMA", "moon"], ["PÔR A MESA", "chefhat"], ["GUARDAR A ROUPA", "bow"], ["REGAR AS PLANTAS", "leaf"], ["CUIDAR DO PET", "paw"]]),
      tasks("Metas", "trophy", [["BEBER ÁGUA", "drop"], ["TREINAR", "dumbbell"], ["LER 10 PÁGINAS", "book"], ["DORMIR CEDO", "moon"], ["SEM CELULAR", "phone"]]),
    ],
  },
  defaults: {
    knob: "star", depth: 6, gap: 0.3, done: 2, corner: 9, frame: true, hang: true, ...PATTERN_DEFAULTS,
    colorA: "#7A5BE0", colorB: "#FFFFFF", colorC: "#FF8A5C", colorD: "#FFD34E", colorE: "#3FBF7F",
  },
  groups: [
    {
      label: "Pecinha",
      open: true,
      fields: [
        choice("knob", "Figura da pecinha", Object.fromEntries((["star", "heart", "paw", "flower", "rocket", "ball", "crown", "butterfly"] as const).map((icon) => [icon, [{ star: "Estrela", heart: "Coração", paw: "Patinha", flower: "Flor", rocket: "Foguete", ball: "Bola", crown: "Coroa", butterfly: "Borboleta" }[icon], () => iconOutline(icon)]])) as Record<string, [string, () => Poly[]]>),
        field("done", "Tarefas feitas na tela", [0, 7, 1], "Só para ver como fica.", { unit: "" }),
        field("gap", "Folga do trilho", [0.15, 0.6, 0.05], "Se a pecinha travar, aumente."),
      ],
    },
    {
      label: "Placa",
      open: true,
      fields: [
        { kind: "toggle", key: "frame", label: "Filete na borda" },
        { kind: "toggle", key: "hang", label: "Furos escondidos para a parede" },
        field("corner", "Canto", [2, 20, 1]),
        field("depth", "Espessura", [5.4, 9, 0.2]),
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        { kind: "color", key: "colorA", label: "Placa", hint: "O quadro inteiro." },
        { kind: "color", key: "colorB", label: "Nome e tarefas", hint: "Letras e figuras." },
        { kind: "color", key: "colorD", label: "Pecinhas", hint: "O que desliza, e o filete." },
        { kind: "color", key: "colorE", label: "Já fiz", hint: "O lado da rodinha com o visto." },
        { kind: "color", key: "colorC", label: "Falta fazer", hint: "O outro lado do trilho." },
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 100 }, objects: routine(text, "sun", MORNING), border: { enabled: false, width: 1.6 } }),
  printNotes: [
    "Cada texto de tarefa na mesa do editor vira uma linha com trilho. Apague um para tirar a linha, duplique para acrescentar.",
    "As pecinhas entram pela direita, uma em cada trilho, e a bolinha do fim impede que saiam sozinhas.",
    "Imprime deitado, sem suporte.",
  ],
  build(design, params) {
    const T = num(params, "depth");
    const words = designRegion(design);
    const rows = design.objects.filter((object) => object.kind === "text" && !isHead(object)).map((object) => object.y).sort((a, b) => b - a).slice(0, 7);
    const box = boundsOf(words);
    const [top, low] = [Math.max(78, (box?.maxY ?? 70) + 5), Math.min((rows[rows.length - 1] ?? 20) - 14, (box?.minY ?? 0) - 5)];
    const outline = rr(BOARD.w, top - low, num(params, "corner"), 0, (top + low) / 2);
    // Trilho em cauda de andorinha: 45 graus de cada lado, aberto à direita.
    const G = BOARD.groove;
    const wide = 5.2;
    const left = BOARD.right - BOARD.track;
    const track = (y: number, half: number): Poly[] => unite([rect(left, y - half, BOARD.w / 2 + 1, y + half)], circle(half * 2, left, y));
    const levels = Array.from({ length: 9 }, (_, i) => (i / 8) * G);
    const halfAt = (h: number) => (h < 0.8 ? wide : Math.max(wide - (h - 0.8), wide - 2));
    const all = (half: number) => rows.flatMap((y) => track(y, half));
    const clear = subtract(offset(outline, -2.4), all(wide + 1.6));
    const kept = intersect(words, clear);
    const trim = on(params, "frame") ? subtract(subtract(offset(outline, -1.6), offset(outline, -2.8)), all(wide)) : [];
    const print = patternRegion(subtract(offset(outline, -3.4), unite(all(wide + 1.2), offset(kept, 0.8))), params, kept);
    const floor = T - G;
    const cuts = on(params, "hang") ? keyholes([[-60, top - 10], [60, top - 10]], Math.min(T, 5.4)) : [];
    const middle = (left + BOARD.right) / 2;
    const tick = (y: number) => word(NUMBER_FONT, "OK", 9, 5, left + 5.5, y);
    const slabs = clean([
      ...plateSlabs("Placa", "a", outline, floor - INLAY, cuts).map((slab) => (slab.z1 > 1 ? { ...slab, region: subtract(outline, cuts.filter(({ from, to }) => slab.z0 + 0.01 > from && slab.z0 < to).flatMap((cut) => cut.region)) } : slab)),
      { part: "Placa", color: "a", region: subtract(outline, all(wide)), z0: floor - INLAY, z1: floor },
      { part: "Já fiz", color: "e", region: subtract(intersect(all(wide), [rect(left - 20, -300, middle, 300)]), rows.flatMap(tick)), z0: floor - INLAY, z1: floor },
      { part: "Visto", color: "b", region: rows.flatMap(tick), z0: floor - INLAY, z1: floor },
      { part: "Falta fazer", color: "c", region: intersect(intersect(all(wide), outline), [rect(middle, -300, 300, 300)]), z0: floor - INLAY, z1: floor },
      ...levels.slice(1).map((h, i): Slab => ({ part: "Placa", color: "a", region: subtract(outline, all(halfAt((h + levels[i]) / 2))), z0: floor + levels[i], z1: floor + h })),
      // Bolinha que segura a pecinha no fim do trilho.
      { part: "Placa", color: "a", region: rows.flatMap((y) => circle(2.2, BOARD.w / 2 - 2, y)), z0: floor, z1: floor + 0.5 },
      { part: "Filete", color: "d", region: subtract(trim, offset(kept, 0.8)), z0: T, z1: T + 0.6 },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      ...paint("Nome e tarefas", kept, T, T + 0.8, design),
    ]);
    const gap = num(params, "gap");
    const knobs = rows.map((y, i): BuiltObject => {
      const done = i < num(params, "done");
      const x = done ? BOARD.right - 8 : left + 6;
      const body = (half: number) => rr(13, half * 2, 1, 0, 0);
      const figure = fitted(iconOutline(String(params.knob)), 11.4, 11.4);
      const steps = levels.slice(1).map((h, k): Slab => ({ part: "Pecinha", color: "d", region: body(halfAt((h + levels[k]) / 2) - gap), z0: levels[k], z1: h }));
      return {
        name: `Pecinha ${i + 1}`,
        shiftX: x,
        shiftZ: floor + 0.3,
        slabs: clean([
          ...steps,
          { part: "Pecinha", color: "d", region: body(wide - 2 - gap), z0: G, z1: G + 0.5 },
          ...sheet("Pecinha", "d", circle(17), G + 0.5, G + 3.1, { foot: false, edge: 0.4 }),
          { part: "Figura", color: "a", region: figure, z0: G + 3.1, z1: G + 3.9 },
        ] as Slab[]).map((slab) => ({ ...slab, region: moved(slab.region, 0, y) })),
      };
    });
    const warnings: string[] = [];
    if (area(words) - area(kept) > 1) warnings.push(CUT);
    if (!rows.length) warnings.push("Escreva as tarefas embaixo do nome: cada texto ganha um trilho.");
    rows.slice(1).forEach((y, i) => rows[i] - y < 18.5 && !warnings.some((line) => line.startsWith("Há")) && warnings.push("Há tarefas muito juntas: deixe 19 mm ou mais entre uma e outra."));
    return {
      objects: [{ name: "Quadro", slabs }, ...knobs],
      warnings,
      ground: low,
      size: { width: BOARD.w, height: top - low, depth: T + 4 },
      flat: [...slabs, ...knobs.flatMap((knob) => knob.slabs.filter((slab) => slab.z0 >= G).map((slab) => ({ ...slab, region: moved(slab.region, knob.shiftX!, 0), z0: slab.z0 + T, z1: slab.z1 + T })))],
    };
  },
};
