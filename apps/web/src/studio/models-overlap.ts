/** Chaveiro de duas palavras sobrepostas e carimbo redondo de imagem, com pega de ioiô. */
import { designColors, designRegion, formatOutline, letterOutlines, localBounds, type Design, type DesignObject, type TextObject } from "./design";
import { figureFit } from "./figures";
import { area, boundsOf, bridges, intersect, offset, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { circle, clean, colorFields, COLORS, EMPTY, field, figureAt, fitText, lineArt, mirror, NO_SUPPORT, num, NUMBER_FONT, on, paint, ringTab, textAt, topTab, type Slab, type StudioModel } from "./model-kit";
import { FOOD_NOTE } from "./models-tools";

const RING_NOTE = "A argola ou a correntinha não vem no arquivo: é comprada à parte.";
type FontRef = { url: string; name: string };

// ---- Chaveiro com sobreposição ----

const isText = (object: DesignObject): object is TextObject => object.kind === "text";

/** O texto no maior tamanho que cabe na caixa. Sem a fonte carregada, vale a estimativa por letra. */
function fitBox(object: DesignObject, width: number, height: number): DesignObject {
  if (!isText(object)) return object;
  const bounds = localBounds({ ...object, size: 1, arc: undefined });
  const size = bounds ? Math.min(width / (bounds.maxX - bounds.minX), height / (bounds.maxY - bounds.minY)) : fitText(object.text, width, height);
  return { ...object, arc: undefined, size: Math.round(size * 2) / 2 };
}

const initialOf = (text: string) => [...text.trim()][0]?.toUpperCase() ?? "A";
const place = (object: DesignObject, x: number, y: number, rotation = 0): DesignObject => ({ ...object, x, y, rotation });

/** As duas primeiras palavras do desenho: a de trás e a da frente. */
function pair(design: Design): { back: TextObject; front: TextObject; rest: DesignObject[] } | null {
  const [back, front] = design.objects.filter(isText);
  return back && front ? { back, front, rest: design.objects.filter((object) => object !== back && object !== front) } : null;
}

const arrangement = (label: string, build: (back: TextObject, front: TextObject) => [DesignObject, DesignObject]) => ({
  label,
  apply: (design: Design): Design => {
    const found = pair(design);
    return found ? { ...design, objects: [...build(found.back, found.front), ...found.rest] } : design;
  },
});

/**
 * O texto de trás com as letras encostadas uma na outra, para a palavra sair numa peça só. Acento
 * solto ganha uma ligação com a letra dele. `seams` são as divisas, que saem num sulco raso: sem
 * ele, FELIZ vira um bloco só.
 */
function joined(object: DesignObject): { word: Poly[]; seams: Poly[] } {
  if (!isText(object) || object.arc) return { word: designRegion({ format: { kind: "square", size: 60 }, objects: [object], border: { enabled: false, width: 0 } }), seams: [] };
  const letters = letterOutlines({ ...object, x: 0, y: 0, rotation: 0 }).map(({ polys }) => unite(polys, bridges(polys, Math.max(2, object.size * 0.12))));
  let word: Poly[] = [];
  const seams: Poly[] = [];
  let previous: Poly[] = [];
  for (const letter of letters) {
    let moved = letter;
    const [before, own] = [boundsOf(previous), boundsOf(letter)!];
    if (before) {
      const width = own.maxX - own.minX;
      const from = before.maxX - own.minX;
      // Entra aos poucos até as duas se morderem o bastante para segurar, sem engolir a letra.
      for (let step = 0; step <= width * 0.4; step += 0.4) {
        moved = transform(letter, 1, 0, from - step, 0);
        if (area(intersect(previous, moved)) > Math.max(1.5, object.size * 0.08)) break;
      }
    }
    seams.push(...intersect(subtract(offset(moved, 0.8), moved), word));
    word = unite(word, moved);
    previous = moved;
  }
  const bounds = boundsOf(word);
  if (!bounds) return { word: [], seams: [] };
  const settle = (polys: Poly[]) => transform(transform(polys, 1, 0, -(bounds.minX + bounds.maxX) / 2, -(bounds.minY + bounds.maxY) / 2), 1, object.rotation, object.x, object.y);
  return { word: settle(word), seams: settle(seams) };
}

/** O nome quando a frente é uma frase pronta: o que estiver escrito que não seja ela. */
const PHRASES = ["te amo", "natal"];
const nameIn = (back: TextObject, front: TextObject) => (PHRASES.includes(front.text) ? (["MÃE", "PAI", "FELIZ"].includes(back.text) ? "Ana" : back.text) : front.text);

const words = (label: string, behind: string, ahead: string) =>
  arrangement(label, (back, front) => [place(fitBox({ ...back, text: behind }, 60, 27), 0, 5), place(fitBox({ ...front, text: ahead }, 56, 16), 4, -10)]);

const behindInitial = (font: FontRef, text: string): DesignObject[] => [textAt(NUMBER_FONT, initialOf(text), 0, 0, 54), textAt(font, text, 2, -9, fitText(text, 62, 22))];

export const overlapKeychain: StudioModel = {
  label: "Chaveiro com sobreposição",
  summary: "Letra ou palavra grossa atrás e o nome claro passando por cima, sem contorno, em duas cores.",
  formats: null,
  usesBorder: false,
  keepsFirstFont: true,
  elevation: 0.35,
  defaults: { backDepth: 3.2, topDepth: 1.4, embolden: 0.3, holeDiameter: 3.5, holeRight: false, colorA: "#2F6FDB", colorB: "#FFFFFF" },
  groups: [
    {
      label: "Chaveiro",
      open: true,
      fields: [
        field("backDepth", "Espessura da letra de trás", [2, 6, 0.2]),
        field("topDepth", "Quanto a frente sobe", [0.4, 4, 0.2]),
        field("embolden", "Engrossar a frente", [0, 1.5, 0.1], "Letra cursiva fina quebra fácil."),
        field("holeDiameter", "Diâmetro do furo", [2.5, 6, 0.5]),
        { kind: "toggle", key: "holeRight", label: "Furo do lado direito" },
      ],
    },
    { label: "Cores", open: true, fields: colorFields(["Cor de trás", "A letra ou palavra grossa."], ["Cor da frente", "O nome por cima."]) },
  ],
  defaultDesign: (font, text) => ({ format: { kind: "square", size: 60 }, objects: behindInitial(font, text), border: { enabled: false, width: 1.6 } }),
  // A letra de trás é a que está na fonte grossa; só o que passa por cima é trocado.
  presets: { size: 105, keep: (object) => isText(object) && object.fontUrl === NUMBER_FONT.url },
  rename: (design, name) => {
    const found = pair(design);
    if (!found) return { ...design, objects: design.objects.map((object, i) => (i === 0 && isText(object) ? { ...object, text: name } : object)) };
    return {
      ...design,
      objects: design.objects.map((object) =>
        // Palavra inteira atrás (MÃE, PAI) fica; inicial acompanha o nome.
        object === found.back ? ([...found.back.text].length === 1 ? { ...found.back, text: initialOf(name) } : object) : object === found.front ? { ...found.front, text: name } : object,
      ),
    };
  },
  layouts: [
    arrangement("Inicial e nome", (back, front) => {
      const name = nameIn(back, front);
      return [place(fitBox({ ...back, text: initialOf(name) }, 60, 42), 0, 0), place(fitBox({ ...front, text: name }, 52, 17), 2, -9)];
    }),
    arrangement("Nome em pé na letra", (back, front) => {
      const name = nameIn(back, front);
      const letter = place(fitBox({ ...back, text: initialOf(name) }, 60, 48), 0, 0);
      const bounds = localBounds(letter);
      return [letter, place(fitBox({ ...front, text: name }, 44, 11), bounds ? bounds.minX + (bounds.maxX - bounds.minX) * 0.24 : -10, 0, 90)];
    }),
    words("MÃE te amo", "MÃE", "te amo"),
    words("PAI te amo", "PAI", "te amo"),
    words("Feliz natal", "FELIZ", "natal"),
  ],
  printNotes: ["O primeiro texto é o de trás; o resto passa por cima. A frente desce até a mesa onde sai da letra de trás, então nada fica no ar.", RING_NOTE, NO_SUPPORT],
  build(design, params) {
    const [first, ...others] = design.objects;
    if (!first) return { objects: [], warnings: [EMPTY], ground: 0 };
    const { word: back, seams } = joined(first);
    const ahead = { ...design, objects: others };
    const written = offset(designRegion(ahead), num(params, "embolden"));
    // Pingo do i fora da letra de trás: uma pontinha segura.
    const loose = unite(back, written);
    const front = loose.length > 1 && written.length ? unite(written, subtract(bridges(loose, 2), back)) : written;
    if (!back.length) return { objects: [], warnings: [EMPTY], ground: 0 };
    const hole = cornerHole(back, front, num(params, "holeDiameter"), on(params, "holeRight"));
    const body = subtract(unite(back, hole.tab), hole.hole);
    const name = subtract(front, hole.hole);
    const outside = subtract(name, body);
    const middle = num(params, "backDepth");
    const whole = unite(body, name);
    const slabs: Slab[] = [
      { part: "Trás", color: "a", region: body, z0: 0, z1: middle - 0.8 },
      { part: "Trás", color: "a", region: subtract(body, subtract(seams, name)), z0: middle - 0.8, z1: middle },
      ...paint("Frente", outside, 0, middle, ahead),
      ...paint("Frente", name, middle, middle + num(params, "topDepth"), ahead),
    ];
    return {
      objects: [{ name: "Chaveiro", slabs: clean(slabs) }],
      warnings: whole.length > 1 ? [`O chaveiro sai em ${whole.length} pedaços. Aproxime as letras até uma encostar na outra.`] : [],
      ground: boundsOf(whole)!.minY,
    };
  },
};

/**
 * Furo dentro da própria letra, no canto de cima. Quando nenhum canto tem material em volta para
 * segurar, o furo vai numa aba no topo.
 */
function cornerHole(back: Poly[], front: Poly[], diameter: number, right: boolean): { tab: Poly[]; hole: Poly[] } {
  const free = subtract(offset(back, -(diameter / 2 + 1.5)), offset(front, diameter / 2 + 0.6));
  const bounds = boundsOf(back)!;
  let best: { at: Point; score: number } | null = null;
  for (const poly of free) {
    for (const [x, y] of poly.outer) {
      const score = bounds.maxY - y + (right ? bounds.maxX - x : x - bounds.minX) * 0.7;
      if (!best || score < best.score) best = { at: [x, y], score };
    }
  }
  // Longe do canto o chaveiro penderia torto: melhor a aba.
  if (!best || bounds.maxY - best.at[1] > (bounds.maxY - bounds.minY) * 0.45) return topTab(unite(back, front), diameter);
  return { tab: [], hole: circle(diameter, best.at[0], best.at[1]) };
}

// ---- Carimbo redondo de imagem ----

export const roundStamp: StudioModel = {
  label: "Carimbo circular de imagem",
  summary: "Carimbo curto com pega de ioiô, numa peça só. Marca papel, cerâmica e massa com o seu desenho.",
  formats: ["circle", "scallop", "heart", "square", "hexagon"],
  usesBorder: false,
  elevation: 0.55,
  azimuth: 0.6,
  defaults: { plateDepth: 3, reliefHeight: 2, rim: true, rimWidth: 1.4, inverted: false, gripDiameter: 28, waist: 16, withRing: true, holeDiameter: 4, ...COLORS, colorA: "#2F6FDB" },
  groups: [
    {
      label: "Carimbo",
      open: true,
      fields: [
        field("reliefHeight", "Altura do relevo", [0.8, 5, 0.2], "Papel e cerâmica pedem 2 mm; massa, 3 mm."),
        field("plateDepth", "Espessura do disco", [2, 8, 0.5]),
        { kind: "toggle", key: "rim", label: "Aro em volta do desenho" },
        field("rimWidth", "Largura do aro", [0.8, 4, 0.2], undefined, { when: (params) => on(params, "rim") }),
        { kind: "toggle", key: "inverted", label: "Desenho afundado", hint: "O fundo marca e o desenho fica em branco." },
      ],
    },
    {
      label: "Pega",
      open: true,
      fields: [
        field("gripDiameter", "Diâmetro da pega", [18, 45, 1]),
        field("waist", "Cintura", [10, 30, 1], "Onde os dedos entram."),
        { kind: "toggle", key: "withRing", label: "Furo para correntinha" },
        field("holeDiameter", "Diâmetro do furo", [2.5, 6, 0.5], undefined, { when: (params) => on(params, "withRing") }),
      ],
    },
    { label: "Cores", open: true, fields: colorFields(["Cor do corpo", "O disco e a pega."], ["Cor do relevo", "O desenho que marca."]) },
  ],
  defaultDesign: () => ({ format: { kind: "circle", size: 42 }, objects: [figureAt("lion", 0, 0, figureFit("lion", 30, 31))], border: { enabled: false, width: 1.6 } }),
  presets: { size: 40, keep: () => false },
  layouts: [
    { label: "Só o desenho", apply: (design) => ({ ...design, objects: design.objects.filter((object) => !isText(object)).slice(0, 1).map((object) => place(object, 0, 0)) }) },
    {
      label: "Desenho e texto em arco",
      apply: (design) => {
        const art = design.objects.find((object) => !isText(object));
        const text = design.objects.find(isText) ?? (textAt(NUMBER_FONT, "FEITO À MÃO", 0, 0, 4) as TextObject);
        const radius = design.format.size / 2 - 7.5;
        const smaller = art ? [{ ...place(art, 0, design.format.size * 0.08), size: Math.round(design.format.size * 0.42) }] : [];
        return { ...design, objects: [...smaller, { ...text, x: 0, y: -radius, rotation: 0, arc: -radius, size: fitText(text.text, radius * 2.4, 5) }] };
      },
    },
  ],
  printNotes: [
    "Imprima como sai: a pega na mesa e o desenho para cima. O cone da pega abre a 45 graus e não pede suporte.",
    "O relevo sai espelhado de propósito: carimbado, fica do lado certo.",
    "Imagem de várias cores vira linha na divisa entre elas. Logo de traço grosso marca melhor.",
    FOOD_NOTE,
    RING_NOTE,
  ],
  build(design, params) {
    const outline = mirror(formatOutline(design));
    const bounds = boundsOf(outline);
    if (!bounds) return null;
    const drawn = designRegion(design);
    const marks = intersect(mirror(designColors(design).length > 1 ? lineArt(design, drawn, 0.9) : drawn), outline);
    const inner = on(params, "rim") ? offset(outline, -num(params, "rimWidth")) : outline;
    const rim = on(params, "rim") ? subtract(outline, inner) : [];
    const relief = on(params, "inverted") ? subtract(outline, intersect(marks, offset(outline, -1.2))) : unite(marks, rim);

    const size = Math.min(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY);
    const grip = num(params, "gripDiameter");
    const waist = Math.min(num(params, "waist"), grip - 2, size - 2);
    // A cintura já tem a forma do disco, em escala, e cresce em linha reta até ele.
    const ratio = waist / size;
    const neck = transform(outline, ratio, 0, 0, 0);
    const reach = Math.max(...outline.flatMap((poly) => poly.outer.map(([x, y]) => Math.hypot(x, y))));
    const cone = Math.ceil(reach * (1 - ratio));
    const foot = 3.6;
    const slope = Math.max(1.5, (grip - waist) / 5);
    const ring = on(params, "withRing") ? ringTab(circle(grip), num(params, "holeDiameter"), true) : { tab: [], hole: [] };
    const heights = [foot, foot + slope, foot + slope + 3, foot + slope + 3 + cone];
    const plateTop = heights[3] + num(params, "plateDepth");
    const top = plateTop + num(params, "reliefHeight");
    const slabs: Slab[] = [
      { part: "Corpo", color: "a", region: subtract(unite(circle(grip), ring.tab), ring.hole), z0: 0, z1: heights[0] },
      { part: "Corpo", color: "a", region: circle(grip), z0: heights[0], z1: heights[1], taper: waist / grip },
      { part: "Corpo", color: "a", region: neck, z0: heights[1], z1: heights[2] },
      { part: "Corpo", color: "a", region: neck, z0: heights[2], z1: heights[3], taper: 1 / ratio },
      { part: "Corpo", color: "a", region: outline, z0: heights[3], z1: plateTop },
      { part: "Relevo", color: "b", region: relief, z0: plateTop, z1: top },
    ];
    return {
      objects: [{ name: "Carimbo", slabs: clean(slabs) }],
      warnings: marks.length ? [] : ["Não há desenho sobre o carimbo."],
      flat: [
        { part: "Corpo", color: "a", region: mirror(outline), z0: 0, z1: 1 },
        { part: "Relevo", color: "b", region: mirror(relief), z0: 1, z1: 2 },
      ],
      size: { width: bounds.maxX - bounds.minX, height: bounds.maxY - bounds.minY, depth: top },
      ground: boundsOf(union([...outline, ...circle(grip), ...ring.tab]))!.minY,
    };
  },
};
