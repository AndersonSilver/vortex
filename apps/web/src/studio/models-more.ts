/**
 * Festa, casa e balcão: bandeirinhas, porta-guardanapo, suporte de bolo, cumbuca, troféu, placas
 * de mesa e de parede, porta-retratos e placa para unhas.
 */
import { designRegion, formatOutline, newId, objectOutline, qrToPolys, type Design, type DesignObject } from "./design";
import { area, boundsOf, intersect, offset, rect, strokeLines, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import {
  circle,
  clean,
  colorFields,
  COLORS,
  EMPTY,
  field,
  fillHoles,
  fitText,
  iconAt,
  inlaidFace,
  INLAY,
  mirror,
  NO_SUPPORT,
  num,
  on,
  paint,
  PATTERN_DEFAULTS,
  patternGroup,
  patternHeightField,
  patternRegion,
  plural,
  railBase,
  samplePhoto,
  stand,
  textAt,
  textDesign,
  type BuiltObject,
  type Slab,
  type StudioModel,
} from "./model-kit";

const threeColors = { ...COLORS, colorC: "#E3C9A0" };
const noBorder = { enabled: false, width: 1.6 };
const only = (design: Design, keep: (object: DesignObject) => boolean): Design => ({ ...design, objects: design.objects.filter(keep) });
const isText = (object: DesignObject) => object.kind === "text";

// ---- Bandeirinhas ----

export const garland: StudioModel = {
  label: "Bandeirinhas com letras",
  summary: "Um varal em que cada letra do texto vira uma bandeirinha com dois furos para o barbante.",
  formats: ["pennant", "heart", "scallop", "circle", "cloud", "square", "star", "bauble"],
  usesBorder: false,
  styled: true,
  defaults: { depth: 1.6, reliefHeight: 0.8, holeDiameter: 4, gap: 6, ...COLORS, ...PATTERN_DEFAULTS },
  groups: [
    {
      label: "Bandeirinhas",
      open: true,
      fields: [field("depth", "Espessura", [1, 4, 0.2]), field("reliefHeight", "Altura da letra", [0.4, 2, 0.2]), field("holeDiameter", "Diâmetro dos furos", [2, 8, 0.5]), field("gap", "Espaço entre elas", [0, 30, 1], "Só na tela: na mesa cada uma imprime separada.")],
    },
    patternGroup([patternHeightField]),
    { label: "Cores", open: true, fields: colorFields(["Cor das bandeirinhas", "O fundo."], ["Cor das letras", "O relevo."]) },
  ],
  defaultDesign: (font, text) => ({ format: { kind: "pennant", size: 42 }, objects: [textAt(font, text.toUpperCase(), 0, 0, 25)], border: noBorder }),
  printNotes: ["O tamanho da bandeirinha é o do formato, no editor. Espaço no texto começa outra fileira.", "Passe o barbante por trás para as letras ficarem retas.", NO_SUPPORT],
  build(design, params) {
    const text = design.objects.find(isText);
    if (text?.kind !== "text" || !text.text.trim()) return { objects: [], warnings: ["Escreva um texto: cada letra vira uma bandeirinha."], ground: 0 };
    const outline = formatOutline(design);
    const bounds = boundsOf(outline)!;
    const pitch = design.format.size + num(params, "gap");
    const tall = bounds.maxY - bounds.minY + num(params, "gap") * 2 + 4;
    const depth = num(params, "depth");
    const diameter = num(params, "holeDiameter");
    const words = text.text.trim().split(/\s+/);
    const objects: BuiltObject[] = [];
    words.forEach((word, row) => {
      const letters = [...word];
      letters.forEach((letter, i) => {
        const x = (i - (letters.length - 1) / 2) * pitch;
        const y = ((words.length - 1) / 2 - row) * tall;
        const move = (polys: Poly[]) => transform(polys, 1, 0, x, y);
        const holes = [-1, 1].flatMap((side) => {
          const at = side * design.format.size * 0.33;
          const edge = boundsOf(intersect(outline, [rect(at - 0.5, bounds.minY, at + 0.5, bounds.maxY)]))!;
          return circle(diameter, at, edge.maxY - diameter / 2 - 2.4);
        });
        const flag = subtract(outline, holes);
        const glyph = objectOutline({ ...text, id: newId(), text: letter, x: 0, y: -bounds.maxY * 0.04, arc: undefined, rotation: 0 });
        const drawn = subtract(intersect(glyph, offset(outline, -1)), offset(holes, 0.8));
        const face = offset(flag, -2.4);
        const trim = subtract(subtract(offset(outline, -1.2), offset(outline, -2.1)), [...offset(drawn, 0.8), ...offset(holes, 0.8)]);
        objects.push({
          name: `Letra ${letter}`,
          slabs: clean([
            { part: "Bandeirinha", color: "a", region: move(flag), z0: 0, z1: depth },
            { part: "Filete", color: "b", region: move(trim), z0: depth, z1: depth + num(params, "reliefHeight") },
            { part: "Estampa", color: "p", region: move(patternRegion(face, params, drawn)), z0: depth, z1: depth + num(params, "patternHeight") },
            { part: "Letra", color: "b", region: move(drawn), z0: depth, z1: depth + num(params, "reliefHeight") },
          ]),
        });
      });
    });
    return { objects, warnings: [], flat: objects.flatMap((object) => object.slabs), ground: Math.min(...objects.map((object) => boundsOf(object.slabs[0].region)!.minY)) };
  },
};

// ---- Porta-guardanapo ----

export const napkinRing: StudioModel = {
  label: "Porta-guardanapo",
  summary: "Anel com o nome ou um enfeite em cima. O guardanapo passa pelo anel.",
  formats: null,
  usesBorder: true,
  styled: true,
  defaults: { inner: 38, ringWidth: 4.5, depth: 4, reliefHeight: 1, ...COLORS },
  groups: [
    { label: "Anel", open: true, fields: [field("inner", "Diâmetro do vão", [25, 60, 1]), field("ringWidth", "Largura do anel", [3, 10, 0.5]), field("depth", "Espessura", [2, 12, 0.5])] },
    { label: "Desenho", fields: [field("reliefHeight", "Altura do relevo", [0.4, 3, 0.2])] },
    { label: "Cores", open: true, fields: colorFields(["Cor do anel", "O anel e o contorno."], ["Cor do desenho", "O relevo."]) },
  ],
  defaultDesign: (font, text) => ({ format: { kind: "square", size: 60 }, objects: [textAt(font, text, 0, 0, fitText(text, 52, 16)), iconAt("leaf", -8.5, 11, 5, 55), iconAt("leaf", 8.5, 11, 5, -55), iconAt("heart", 0, 12.5, 9)], border: { enabled: true, width: 1.6 } }),
  printNotes: ["Para a mesa toda, um nome por convidado: use “Vários nomes de uma vez”.", NO_SUPPORT],
  build(design, params) {
    const drawn = designRegion(design);
    const bounds = boundsOf(drawn);
    if (!bounds) return { objects: [], warnings: [EMPTY], ground: 0 };
    const badge = fillHoles(offset(drawn, design.border.enabled ? design.border.width : 1));
    const inner = num(params, "inner") / 2;
    const outer = inner + num(params, "ringWidth");
    const center = bounds.minY - inner + 1;
    const ring = subtract(circle(outer * 2, 0, center), circle(inner * 2, 0, center));
    const body = unite(badge, ring);
    const depth = num(params, "depth");
    const slabs: Slab[] = [{ part: "Anel", color: "a", region: body, z0: 0, z1: depth }, ...paint("Desenho", drawn, depth, depth + num(params, "reliefHeight"), design)];
    const loose = body.length - 1;
    return { objects: [{ name: "Porta-guardanapo", slabs: clean(slabs) }], warnings: loose > 0 ? [`${plural(loose, "pedaço não encosta", "pedaços não encostam")} no anel. Aproxime ou aumente a borda.`] : [], ground: center - outer };
  },
};

// ---- Suporte de bolo ----

/** Contorno de saia pregueada, com o raio oscilando em volta da média. */
const pleats = (radius: number, waves: number, swing: number): Poly => ({
  outer: Array.from({ length: waves * 12 }, (_, i): Point => {
    const angle = (i / (waves * 12)) * Math.PI * 2;
    const r = radius + Math.cos(angle * waves) * swing;
    return [Math.cos(angle) * r, Math.sin(angle) * r];
  }),
  holes: [],
});

export const cakeStand: StudioModel = {
  label: "Suporte de bolo",
  summary: "Prato com pé pregueado, numa peça só. O desenho fica embutido no tampo, liso.",
  formats: ["scallop", "circle", "heart", "hexagon", "square"],
  usesBorder: false,
  styled: true,
  elevation: 0.5,
  defaults: { height: 80, plate: 4, wall: 2.4, pleats: 24, ...COLORS, ...PATTERN_DEFAULTS },
  groups: [
    {
      label: "Suporte",
      open: true,
      fields: [field("height", "Altura", [40, 160, 1]), field("plate", "Espessura do prato", [3, 8, 0.2]), field("wall", "Espessura do pé", [1.6, 5, 0.2]), field("pleats", "Pregas", [8, 40, 1], undefined, { unit: "" })],
    },
    patternGroup(),
    { label: "Cores", open: true, fields: colorFields(["Cor do suporte", "Prato e pé."], ["Cor do desenho", "Embutido no tampo."]) },
  ],
  defaultDesign: textDesign("scallop", 165, 50, 0, 0),
  printNotes: ["Imprime de cabeça para baixo, com o tampo na mesa: o tampo sai liso e não há suporte.", "Não apoie comida direto na peça: use papel ou um prato por cima.", "Teste com peso antes de confiar um bolo a ele."],
  build(design, params) {
    const outline = formatOutline(design);
    const height = num(params, "height");
    const plate = num(params, "plate");
    const radius = design.format.size * 0.25;
    const waves = Math.round(num(params, "pleats"));
    const drawn = intersect(designRegion(design), offset(outline, -2));
    const rim = subtract(offset(outline, -1.6), offset(outline, -2.8));
    const print = patternRegion(offset(outline, -3.6), params, drawn);
    const wall = num(params, "wall");
    const skirt = [pleats(radius, waves, Math.min(3, radius * 0.07))];
    const tube = subtract(skirt, offset(skirt, -wall));
    // Perfil do pé, do tampo até o chão: afina no meio e abre embaixo.
    const profile = (t: number) => 1 - 0.36 * Math.sin(Math.min(1, t / 0.55) * (Math.PI / 2)) + 0.86 * Math.max(0, t - 0.3) ** 1.6;
    const steps = 14;
    const span = height - plate;
    const foot: Slab[] = Array.from({ length: steps }, (_, i) => ({
      part: "Suporte",
      color: "a",
      region: transform(tube, profile(i / steps), 0, 0, 0),
      taper: profile((i + 1) / steps) / profile(i / steps),
      z0: plate + (span * i) / steps,
      z1: plate + (span * (i + 1)) / steps,
    }));
    const face = mirror(outline);
    const slabs: Slab[] = [
      ...inlaidFace("Suporte", outline, unite(drawn, subtract(rim, offset(drawn, 0.8))), plate, design, print),
      ...foot,
    ];
    return {
      objects: [{ name: "Suporte de bolo", slabs: clean(slabs), lid: { y: height } }],
      warnings: area(face) < area(offset(skirt, 0)) * 1.4 ? ["O prato ficou pequeno para o pé. Aumente o formato no editor."] : [],
      flat: [
        { part: "Prato", color: "a", region: outline, z0: 0, z1: 1 },
        { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.5 },
        { part: "Filete", color: "b", region: subtract(rim, offset(drawn, 0.8)), z0: 1, z1: 1.6 },
        ...paint("Desenho", drawn, 1, 2, design),
      ],
      ground: 0,
    };
  },
};

// ---- Cumbuca ----

export const bowl: StudioModel = {
  label: "Cumbuca",
  summary: "Tigela no formato escolhido, com a parede curva, e o desenho no fundo.",
  formats: ["heart", "scallop", "cloud", "bunny", "bear", "cat", "circle", "star", "oval", "hexagon"],
  usesBorder: false,
  styled: true,
  elevation: 0.85,
  defaults: { height: 42, wall: 2.4, floor: 2.4, opening: 1.45, reliefHeight: 0.8, ...COLORS, ...PATTERN_DEFAULTS },
  groups: [
    {
      label: "Cumbuca",
      open: true,
      fields: [
        field("height", "Altura", [15, 100, 1]),
        field("opening", "Quanto abre até a boca", [1, 1.8, 0.05], "1 deixa a parede reta.", { unit: "×" }),
        field("wall", "Espessura da parede", [1.6, 5, 0.2]),
        field("floor", "Espessura do fundo", [1.6, 5, 0.2]),
        field("reliefHeight", "Altura do relevo", [0.4, 2, 0.2]),
      ],
    },
    patternGroup([patternHeightField]),
    { label: "Cores", open: true, fields: colorFields(["Cor da cumbuca", "Fundo e parede."], ["Cor do relevo", "O desenho."]) },
  ],
  defaultDesign: textDesign("heart", 110, 26, 6, 0),
  printNotes: ["O formato do editor é o do fundo; a boca é maior.", "Não é própria para comida: as linhas de camada guardam resíduo.", NO_SUPPORT],
  build(design, params) {
    const base = formatOutline(design);
    const wall = num(params, "wall");
    const floor = num(params, "floor");
    const height = num(params, "height");
    const opening = num(params, "opening");
    const inner = offset(base, -wall);
    const shell = subtract(base, inner);
    // Abre mais rápido embaixo e termina quase reta, como tigela.
    const grow = (t: number) => 1 + (opening - 1) * Math.sin((t * Math.PI) / 2);
    const steps = 14;
    const drawn = intersect(designRegion(design), offset(inner, -0.8));
    const slabs: Slab[] = [
      { part: "Cumbuca", color: "a", region: base, z0: 0, z1: floor },
      ...Array.from({ length: steps }, (_, i): Slab => ({
        part: "Cumbuca",
        color: "a",
        region: transform(shell, grow(i / steps), 0, 0, 0),
        taper: grow((i + 1) / steps) / grow(i / steps),
        z0: floor + ((height - floor) * i) / steps,
        z1: floor + ((height - floor) * (i + 1)) / steps,
      })),
      { part: "Estampa", color: "p", region: patternRegion(offset(inner, -1), params, drawn), z0: floor, z1: floor + num(params, "patternHeight") },
      ...paint("Relevo", drawn, floor, floor + num(params, "reliefHeight"), design),
    ];
    const mouth = transform(shell, opening, 0, 0, 0);
    return {
      objects: [{ name: "Cumbuca", slabs: clean(slabs), lay: { y: 0, z: 0 } }],
      warnings: [],
      flat: [{ part: "Parede", color: "a", region: fillHoles(mouth), z0: 0, z1: 0.5 }, { part: "Boca", color: "a", region: mouth, z0: 0.5, z1: 0.6 }, ...clean(slabs).filter((slab) => !slab.taper).map((slab) => ({ ...slab, z0: slab.z0 + 1, z1: slab.z1 + 1 }))],
      ground: 0,
    };
  },
};

// ---- Troféu ----

export const trophy: StudioModel = {
  label: "Troféu",
  summary: "Figura em cima, plaquinha com o texto embaixo e base de encaixe.",
  formats: null,
  usesBorder: true,
  styled: true,
  defaults: { depth: 8, reliefHeight: 1.2, baseDepth: 45, ...threeColors, colorC: "#D4AF37" },
  groups: [
    { label: "Troféu", open: true, fields: [field("depth", "Espessura", [4, 20, 0.5]), field("reliefHeight", "Altura do relevo", [0.4, 3, 0.2]), field("baseDepth", "Profundidade da base", [30, 70, 1])] },
    {
      label: "Cores",
      open: true,
      fields: [
        ...colorFields(["Cor do corpo", "Contorno, plaquinha e base."], ["Cor do texto", "As letras."]),
        { kind: "color", key: "colorC", label: "Cor da figura", hint: "O que não é texto." },
      ],
    },
  ],
  defaultDesign: (font, text) => ({
    format: { kind: "square", size: 100 },
    objects: [iconAt("trophy", 0, 25, 68), textAt(font, text, 0, -22, fitText(text, 82, 15)), textAt(font, "Campeã do ano", 0, -38, 6.5)],
    border: { enabled: true, width: 2.4 },
  }),
  rename: (design, name) => {
    const index = design.objects.findIndex(isText);
    return { ...design, objects: design.objects.map((object, i) => (i === index && object.kind === "text" ? { ...object, text: name } : object)) };
  },
  printNotes: ["Os textos formam a plaquinha de baixo; ícone, forma ou imagem vira a figura.", "O pé entra no rasgo da base com 0,3 mm de folga.", NO_SUPPORT],
  build(design, params) {
    const texts = only(design, isText);
    const figure = only(design, (object) => !isText(object));
    const written = designRegion(texts);
    const shapeOf = designRegion(figure);
    const all = boundsOf([...written, ...shapeOf]);
    if (!all) return { objects: [], warnings: [EMPTY], ground: 0 };
    const label = boundsOf(written) ?? { minX: -30, maxX: 30, minY: all.minY - 12, maxY: all.minY - 2 };
    const half = Math.max((label.maxX - label.minX) / 2, ((all.maxX - all.minX) / 2) * 0.86) + 7;
    const mid = (label.minX + label.maxX) / 2;
    const plinth = offset(offset([rect(mid - half, label.minY - 5, mid + half, label.maxY + 5)], -2.5), 2.5);
    const body = unite(plinth, fillHoles(offset(shapeOf, design.border.enabled ? design.border.width : 1.2)));
    const depth = num(params, "depth");
    const relief = depth + num(params, "reliefHeight");
    const support = stand(boundsOf(plinth)!, depth, num(params, "baseDepth"), false);
    const trim = subtract(subtract(offset(plinth, -1.4), offset(plinth, -2.4)), [...offset(shapeOf, 0.8), ...offset(written, 0.8)]);
    const slabs: Slab[] = [
      { part: "Corpo", color: "a", region: unite(body, support.foot), z0: 0, z1: depth },
      ...paint("Figura", subtract(shapeOf, written), depth, relief, figure).map((slab): Slab => (slab.color === "b" ? { ...slab, color: "c" } : slab)),
      { part: "Filete", color: "c", region: trim, z0: depth, z1: depth + 0.8 },
      ...paint("Texto", written, depth, relief, texts),
    ];
    return { objects: [{ name: "Troféu", slabs: clean(slabs) }, support.base], warnings: body.length > 1 ? ["A figura não encosta na plaquinha. Desça a figura no editor."] : [], ground: support.ground };
  },
};

// ---- Placa de mesa com profissão ----

export const deskSign: StudioModel = {
  label: "Placa de mesa com profissão",
  summary: "Ícone e nome recortados, em pé sobre uma barra grossa com o cargo.",
  formats: null,
  usesBorder: false,
  styled: true,
  defaults: { barDepth: 26, letterDepth: 9, topColorDepth: 2, reliefHeight: 1, ...threeColors, colorC: "#5C3A1E" },
  groups: [
    {
      label: "Placa",
      open: true,
      fields: [
        field("barDepth", "Profundidade da barra", [15, 50, 1], "Quanto mais funda, mais firme em pé."),
        field("letterDepth", "Espessura das letras", [4, 25, 0.5]),
        field("topColorDepth", "Profundidade da cor de cima", [0.4, 6, 0.2]),
        field("reliefHeight", "Altura do cargo", [0.4, 3, 0.2]),
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        { kind: "color", key: "colorA", label: "Cor das letras", hint: "A frente do nome e do ícone, e o cargo." },
        { kind: "color", key: "colorC", label: "Cor da barra", hint: "A barra e o corpo das letras." },
      ],
    },
  ],
  defaultDesign: (font, text) => ({
    format: { kind: "square", size: 165 },
    objects: [
      textAt(font, "ADVOCACIA", 0, -30, 7.5),
      textAt(font, text, 24, 1, fitText(text, 100, 36)),
      iconAt("scales", -56, 2, 40),
    ],
    border: noBorder,
  }),
  rename: (design, name) => {
    const biggest = design.objects.reduce<DesignObject | null>((best, object) => (object.kind === "text" && object.size > (best?.size ?? 0) ? object : best), null);
    return { ...design, objects: design.objects.map((object) => (object === biggest && object.kind === "text" ? { ...object, text: name } : object)) };
  },
  printNotes: ["O texto mais baixo é o cargo e vai na barra. O resto fica em pé sobre ela.", "Ícones de profissão: balança, dente, tesoura, câmera, livro, halter, chef, paleta e outros.", "Imprime deitada, com as costas na mesa.", NO_SUPPORT],
  build(design, params) {
    const texts = design.objects.filter(isText);
    const role = texts.length > 1 ? texts.reduce((low, object) => (object.y < low.y ? object : low)) : null;
    const rest = only(design, (object) => object !== role);
    // Nome e ícone descem até a mesma linha: o que ficasse acima dela não tocaria a barra.
    const spans = rest.objects.map((object) => boundsOf(objectOutline(object)));
    const lowest = Math.min(...spans.map((span) => span?.minY ?? Infinity));
    const highest = Math.max(...spans.map((span) => span?.maxY ?? -Infinity));
    const seated = {
      ...rest,
      objects: rest.objects.map((object, i) => {
        const gap = (spans[i]?.minY ?? lowest) - lowest;
        return gap < (highest - lowest) * 0.45 ? { ...object, y: object.y - gap } : object;
      }),
    };
    const upper = designRegion(seated);
    const bounds = boundsOf(upper);
    if (!bounds) return { objects: [], warnings: [EMPTY], ground: 0 };
    const roleDesign = only(design, (object) => object === role);
    const written = designRegion(roleDesign);
    const label = boundsOf(written);
    // A barra sobe um pouco por dentro das letras: é o que segura cada uma.
    const top = bounds.minY + Math.min(3, (bounds.maxY - bounds.minY) * 0.12);
    const low = Math.min(top - 14, label ? label.minY - 5 : top - 14);
    const [minX, maxX] = [Math.min(bounds.minX, label?.minX ?? 0) - 7, Math.max(bounds.maxX, label?.maxX ?? 0) + 7];
    const bar = [rect(minX, low, maxX, top)];
    const barDepth = num(params, "barDepth");
    const depth = Math.min(num(params, "letterDepth"), barDepth);
    const standing = subtract(upper, bar);
    const floor = Math.max(0.6, depth - num(params, "topColorDepth"));
    const drawn = intersect(written, offset(bar, -1));
    const slabs: Slab[] = [
      { part: "Barra", color: "c", region: bar, z0: 0, z1: barDepth },
      { part: "Letras", color: "c", region: standing, z0: 0, z1: floor },
      ...paint("Frente", standing, floor, depth, seated).map((slab): Slab => (slab.color === "b" ? { ...slab, color: "a" } : slab)),
      ...paint("Cargo", drawn, barDepth, barDepth + num(params, "reliefHeight"), roleDesign).map((slab): Slab => (slab.color === "b" ? { ...slab, color: "a" } : slab)),
    ];
    const loose = union([...standing, ...offset(bar, 0.05)]).length - 1;
    return {
      objects: [{ name: "Placa", slabs: clean(slabs) }],
      warnings: loose > 0 ? [`${plural(loose, "pedaço não encosta", "pedaços não encostam")} na barra e ${loose === 1 ? "sairia solto" : "sairiam soltos"}. Use letra que se ligue, maiúsculas, ou desça o ícone.`] : [],
      ground: low,
    };
  },
};

// ---- Quadro com moldura ----

export const railWidth = (region: Poly[], bottom: number) => {
  const touch = boundsOf(intersect(region, [rect(-500, bottom, 500, bottom + 5)]));
  return touch ? touch.maxX - touch.minX : 40;
};

export const framedSign: StudioModel = {
  label: "Quadro com moldura",
  summary: "Fundo com o desenho em relevo, moldura encaixada em outra cor e base de apoio.",
  formats: ["portrait", "rectangle", "arch", "square"],
  usesBorder: false,
  defaults: { plateDepth: 2, reliefHeight: 1, frameWidth: 7, frameDepth: 8, withBase: true, clearance: 0.25, ...threeColors },
  groups: [
    { label: "Quadro", open: true, fields: [field("plateDepth", "Espessura do fundo", [1.2, 5, 0.2]), field("reliefHeight", "Altura do relevo", [0.4, 3, 0.2])] },
    {
      label: "Moldura",
      open: true,
      fields: [field("frameWidth", "Largura", [4, 16, 0.5]), field("frameDepth", "Profundidade", [6, 20, 0.5]), field("clearance", "Folga do fundo", [0.1, 0.8, 0.05]), { kind: "toggle", key: "withBase", label: "Com base de apoio" }],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        ...colorFields(["Cor do fundo", "Atrás do desenho."], ["Cor do relevo", "O desenho."]),
        { kind: "color", key: "colorC", label: "Cor da moldura", hint: "Moldura e base. Tom de madeira fica bonito." },
      ],
    },
  ],
  defaultDesign: (font, text) => ({
    format: { kind: "portrait", size: 104 },
    objects: [iconAt("moon", 0, 36, 30, 12), iconAt("star", 26, 44, 9), iconAt("star", -27, 24, 6), textAt(font, text, 0, -6, fitText(text, 86, 28)), textAt(font, "bons sonhos", 0, -36, 8.5)],
    border: noBorder,
  }),
  opening: { colorC: "#C99B62" },
  printNotes: ["A moldura imprime com a frente na mesa. O fundo entra por trás e apoia na aba.", NO_SUPPORT],
  build(design, params) {
    const outline = formatOutline(design);
    const plateDepth = num(params, "plateDepth");
    const frameDepth = num(params, "frameDepth");
    const outer = offset(outline, num(params, "frameWidth") - 2);
    const lip = 2.4;
    const drawn = intersect(designRegion(design), offset(outline, -3));
    const face: Slab[] = [{ part: "Fundo", color: "a", region: outline, z0: 0, z1: plateDepth }, ...paint("Relevo", drawn, plateDepth, plateDepth + num(params, "reliefHeight"), design)];
    const frame: Slab[] = [
      { part: "Moldura", color: "c", region: subtract(outer, offset(outline, -2)), z0: 0, z1: lip },
      { part: "Moldura", color: "c", region: subtract(outer, offset(outline, num(params, "clearance"))), z0: lip, z1: frameDepth },
    ];
    const bottom = boundsOf(outer)!.minY;
    const objects: BuiltObject[] = [
      { name: "Fundo", slabs: clean(face), shiftZ: frameDepth - lip - plateDepth },
      { name: "Moldura", slabs: clean(frame), faceDown: true, shiftZ: frameDepth },
    ];
    let ground = bottom;
    if (on(params, "withBase")) {
      const base = railBase(railWidth(outer, bottom), frameDepth, bottom, "c", 46);
      objects.push(base);
      ground = base.lay!.y;
    }
    return {
      objects,
      warnings: [],
      flat: [{ part: "Moldura", color: "c", region: outer, z0: -1, z1: 0 }, ...clean(face)],
      ground,
    };
  },
};

// ---- Placa ripada ----

export const slatSign: StudioModel = {
  label: "Placa ripada",
  summary: "Ripas verticais sobre um fundo de outra cor, com o texto por cima e base de apoio.",
  formats: ["arch", "square", "rectangle", "portrait", "circle", "scallop", "heart"],
  usesBorder: true,
  styled: true,
  defaults: { backDepth: 1.6, slatDepth: 2.4, slatWidth: 8, slatGap: 1.4, reliefHeight: 1.2, withBase: true, ...threeColors },
  groups: [
    {
      label: "Ripas",
      open: true,
      fields: [field("slatWidth", "Largura da ripa", [3, 20, 0.5]), field("slatGap", "Vão entre as ripas", [0.8, 5, 0.2]), field("slatDepth", "Altura da ripa", [0.8, 5, 0.2])],
    },
    { label: "Placa", fields: [field("backDepth", "Espessura do fundo", [0.8, 4, 0.2]), field("reliefHeight", "Altura do relevo", [0.4, 3, 0.2]), { kind: "toggle", key: "withBase", label: "Com base de apoio" }] },
    {
      label: "Cores",
      open: true,
      fields: [
        ...colorFields(["Cor das ripas", "A frente."], ["Cor do relevo", "O texto."]),
        { kind: "color", key: "colorC", label: "Cor do fundo e da base", hint: "Aparece entre as ripas." },
      ],
    },
  ],
  defaultDesign: (font, text) => ({ format: { kind: "arch", size: 140 }, objects: [textAt(font, text, 0, 2, fitText(text, 116, 40)), iconAt("heart", 0, 43, 16)], border: { enabled: true, width: 1.4 } }),
  opening: { colorC: "#C99B62" },
  printNotes: ["O contorno do texto preenche o vão das ripas embaixo dele: nada fica no ar.", NO_SUPPORT],
  build(design, params) {
    const whole = formatOutline(design);
    const full = boundsOf(whole)!;
    const withBase = on(params, "withBase");
    // Formato redondo perde uma fatia embaixo para assentar reto na base.
    const bottom = withBase ? full.minY + (["circle", "scallop", "heart"].includes(design.format.kind) ? (full.maxY - full.minY) * 0.07 : 0) : full.minY;
    const outline = bottom > full.minY ? subtract(whole, [rect(full.minX - 1, full.minY - 1, full.maxX + 1, bottom)]) : whole;
    const drawn = intersect(designRegion(design), offset(outline, -1));
    const contour = design.border.enabled ? intersect(fillHoles(offset(drawn, design.border.width)), outline) : drawn;
    const width = num(params, "slatWidth");
    const pitch = width + num(params, "slatGap");
    const reach = Math.ceil((full.maxX - full.minX) / 2 / pitch);
    const slats = Array.from({ length: reach * 2 + 1 }, (_, i) => rect((i - reach) * pitch - width / 2, full.minY - 1, (i - reach) * pitch + width / 2, full.maxY + 1));
    const back = num(params, "backDepth");
    const top = back + num(params, "slatDepth");
    const slabs: Slab[] = [
      { part: "Fundo", color: "c", region: outline, z0: 0, z1: back },
      { part: "Ripas", color: "a", region: unite(intersect(slats, outline), contour).filter((poly) => area([poly]) > 4), z0: back, z1: top },
      ...paint("Relevo", drawn, top, top + num(params, "reliefHeight"), design),
    ];
    const objects: BuiltObject[] = [{ name: "Placa", slabs: clean(slabs) }];
    if (!withBase) return { objects, warnings: [], ground: bottom };
    // O rasgo tem a espessura da placa; o texto fica acima dele.
    const base = railBase(railWidth(outline, bottom), top, bottom, "c");
    objects.push(base);
    const covered = area(intersect(drawn, [rect(-500, bottom, 500, bottom + 5)])) > 0.5;
    return { objects, warnings: covered ? ["O desenho desce até o rasgo da base e vai travar no encaixe. Suba o desenho."] : [], ground: base.lay!.y };
  },
};

// ---- Letra de palhinha ----

/** Trama de palhinha: fios em pares nas duas direções e diagonais cruzando nos vãos. */
export function cane(region: Poly[], cell: number, width: number): Poly[] {
  const bounds = boundsOf(region)!;
  const span = Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) + cell * 2;
  const lines: Point[][] = [];
  const count = Math.ceil(span / cell);
  const pair = cell * 0.13;
  for (let i = -count; i <= count; i++) {
    for (const side of [-pair, pair]) {
      lines.push([[i * cell + side, -span], [i * cell + side, span]], [[-span, i * cell + side], [span, i * cell + side]]);
    }
    const shift = i * cell * 2 + cell;
    lines.push([[shift - span, -span], [shift + span, span]], [[shift + span, -span], [shift - span, span]]);
    lines.push([[i * cell * 2 - span, -span], [i * cell * 2 + span, span]], [[i * cell * 2 + span, -span], [i * cell * 2 - span, span]]);
  }
  return intersect(strokeLines(lines, width), region);
}

const LETTER_FONT = { name: "Alfa Slab One", url: "/fonts/personalizados/AlfaSlabOne-Regular.ttf" };

export const rattanLetter: StudioModel = {
  label: "Letra de palhinha",
  summary: "Inicial vazada com trama de palhinha, o nome por cima e base de apoio.",
  formats: null,
  usesBorder: true,
  styled: true,
  keepsFirstFont: true,
  defaults: { depth: 10, frameWidth: 4, meshDepth: 2, cell: 12, nameDepth: 6, clearance: 0.2, ...threeColors },
  groups: [
    {
      label: "Letra",
      open: true,
      fields: [field("depth", "Espessura da letra", [6, 25, 0.5]), field("frameWidth", "Largura do contorno", [2, 10, 0.5]), field("cell", "Tamanho da trama", [5, 16, 0.5]), field("meshDepth", "Espessura da trama", [1, 5, 0.2])],
    },
    { label: "Nome", fields: [field("nameDepth", "Espessura do nome", [2, 12, 0.5]), field("clearance", "Folga do encaixe", [0.05, 0.6, 0.05])] },
    {
      label: "Cores",
      open: true,
      fields: [
        ...colorFields(["Cor da letra", "O contorno e a base."], ["Cor do nome", "A peça da frente."]),
        { kind: "color", key: "colorC", label: "Cor da palhinha", hint: "A trama. Tom de palha fica natural." },
      ],
    },
  ],
  defaultDesign: (font, text) => ({
    format: { kind: "square", size: 150 },
    objects: [textAt(LETTER_FONT, [...text.trim()][0]?.toUpperCase() ?? "M", 0, 0, 128), textAt(font, text, 0, -24, fitText(text, 138, 48))],
    border: { enabled: true, width: 2.4 },
  }),
  rename: (design, name) => {
    let seen = 0;
    return {
      ...design,
      objects: design.objects.map((object) => {
        if (object.kind !== "text") return object;
        seen += 1;
        return seen === 1 ? { ...object, text: [...name][0]?.toUpperCase() ?? object.text } : seen === 2 ? { ...object, text: name } : object;
      }),
    };
  },
  opening: { colorA: "#2F6D50", colorC: "#DDBB86" },
  printNotes: ["A trama imprime junto com a letra, nas primeiras camadas, sem ponte nem suporte.", "O nome sai separado e encaixa num rebaixo do contorno. Uma gota de cola garante."],
  build(design, params) {
    const [first, ...others] = design.objects;
    if (!first) return { objects: [], warnings: [EMPTY], ground: 0 };
    const letter = designRegion({ ...design, objects: [first] });
    const bounds = boundsOf(letter);
    if (!bounds) return { objects: [], warnings: [EMPTY], ground: 0 };
    const front = { ...design, objects: others };
    const drawn = designRegion(front);
    const name = design.border.enabled ? offset(drawn, design.border.width) : drawn;
    const depth = num(params, "depth");
    const mesh = num(params, "meshDepth");
    const inside = offset(letter, -num(params, "frameWidth"));
    const frame = subtract(letter, inside);
    // Travessa atrás do nome: dá onde ele encostar no vão da letra.
    const pocket = 1.4;
    const rest = intersect(name, letter);
    const weave = cane(inside, num(params, "cell"), Math.max(0.9, num(params, "cell") * 0.09));
    const slabs: Slab[] = [
      { part: "Palhinha", color: "c", region: weave, z0: 0, z1: mesh },
      { part: "Letra", color: "a", region: frame, z0: 0, z1: depth - pocket },
      { part: "Letra", color: "a", region: subtract(frame, offset(name, num(params, "clearance"))), z0: depth - pocket, z1: depth },
    ];
    const base = railBase(railWidth(letter, bounds.minY), depth, bounds.minY, "a", 46);
    const objects: BuiltObject[] = [{ name: "Letra", slabs: clean(slabs) }];
    // Contorno na cor da letra e nome um degrau acima: sem isso as letras viram uma mancha só.
    const nameDepth = num(params, "nameDepth");
    const nameSlabs: Slab[] = [{ part: "Contorno", color: "a", region: name, z0: 0, z1: nameDepth }, ...paint("Nome", drawn, nameDepth, nameDepth + 1, front)];
    if (name.length) objects.push({ name: "Nome", slabs: clean(nameSlabs), shiftZ: depth - pocket });
    objects.push(base);
    const warnings: string[] = [];
    if (area(intersect(rest, frame)) < 20 && name.length) warnings.push("O nome quase não encosta no contorno da letra. Mova o nome no editor.");
    if (name.length > 1) warnings.push(`O nome sai em ${name.length} pedaços. Aumente a borda do desenho ou troque a fonte.`);
    return {
      objects,
      warnings,
      flat: [{ part: "Palhinha", color: "c", region: weave, z0: 0, z1: 1 }, { part: "Letra", color: "a", region: frame, z0: 0, z1: 2 }, { part: "Contorno", color: "a", region: name, z0: 2, z1: 3 }, ...paint("Nome", drawn, 3, 4, front)],
      ground: base.lay!.y,
    };
  },
};

// ---- @ da rede social ----

export const socialSign: StudioModel = {
  label: "Placa de @ da rede social",
  summary: "Seu @ em três camadas, para o balcão ou o fundo dos vídeos.",
  formats: ["bar", "pill", "ticket", "rectangle", "cloud"],
  usesBorder: false,
  defaults: { backDepth: 6, midDepth: 2, reliefHeight: 1.6, step: 4, ...threeColors, colorC: "#1D1D21" },
  groups: [
    {
      label: "Camadas",
      open: true,
      fields: [field("backDepth", "Espessura do fundo", [2, 25, 0.5], "Com 15 mm ou mais fica em pé sozinha."), field("midDepth", "Espessura do meio", [0.6, 6, 0.2]), field("reliefHeight", "Altura das letras", [0.4, 5, 0.2]), field("step", "Borda que aparece do fundo", [1.5, 12, 0.5])],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        ...colorFields(["Cor do meio", "Atrás das letras."], ["Cor das letras", "O desenho."]),
        { kind: "color", key: "colorC", label: "Cor do fundo", hint: "A borda de fora." },
      ],
    },
  ],
  defaultDesign: (font, text) => {
    const handle = `@${text.replace(/^@/, "").replace(/\s+/g, "").toLowerCase()}`;
    return { format: { kind: "bar", size: 168 }, objects: [textAt(font, handle, 15, 0, fitText(handle, 112, 25)), iconAt("camera", -61, 0, 24)], border: noBorder };
  },
  printNotes: ["Duas trocas de cor, cada uma numa altura só.", NO_SUPPORT],
  build(design, params) {
    const outline = formatOutline(design);
    const middle = offset(outline, -num(params, "step"));
    const z1 = num(params, "backDepth");
    const z2 = z1 + num(params, "midDepth");
    const drawn = intersect(designRegion(design), offset(middle, -0.8));
    const slabs: Slab[] = [{ part: "Fundo", color: "c", region: outline, z0: 0, z1 }, { part: "Meio", color: "a", region: middle, z0: z1, z1: z2 }, ...paint("Letras", drawn, z2, z2 + num(params, "reliefHeight"), design)];
    return { objects: [{ name: "Placa", slabs: clean(slabs) }], warnings: drawn.length ? [] : [EMPTY], ground: boundsOf(outline)!.minY };
  },
};

// ---- Cartão de visita ----

const SITE = "https://vortex3d.com.br";
const qrAt = (text: string, x: number, y: number, size: number): DesignObject => ({ id: newId(), kind: "qr", text, polys: qrToPolys(text), x, y, rotation: 0, size });

export const businessCard: StudioModel = {
  label: "Cartão de visita",
  summary: "Cartão fino, do tamanho de carteira, com nome, contato e QR code.",
  formats: ["rectangle", "ticket"],
  usesBorder: false,
  defaults: { plateDepth: 0.8, reliefHeight: 0.4, frame: true, colorA: "#22232B", colorB: "#F4F1E8" },
  groups: [
    { label: "Cartão", open: true, fields: [field("plateDepth", "Espessura", [0.6, 2.4, 0.2]), field("reliefHeight", "Altura do relevo", [0.2, 1, 0.1]), { kind: "toggle", key: "frame", label: "Filete na borda" }] },
    { label: "Cores", open: true, fields: colorFields(["Cor do cartão", "O fundo."], ["Cor do relevo", "Texto e QR code."]) },
  ],
  defaultDesign: (font, text) => ({
    format: { kind: "rectangle", size: 88 },
    objects: [
      textAt(font, text, -16, 9, fitText(text, 46, 11)),
      textAt(font, "Impressão 3D", -16, -5, 5),
      textAt(font, "(11) 99999-9999", -16, -14, 4.2),
      qrAt(SITE, 25, 0, 27),
    ],
    border: noBorder,
  }),
  printNotes: [
    "QR code claro sobre fundo escuro nem todo celular lê: o modelo põe uma plaquinha clara atrás dele quando precisa. Teste antes de fazer a remessa.",
    "Bico 0,4 aguenta letra a partir de 4 mm de altura.",
    NO_SUPPORT,
  ],
  build(design, params) {
    const outline = formatOutline(design);
    const depth = num(params, "plateDepth");
    const top = depth + num(params, "reliefHeight");
    const codes = only(design, (object) => object.kind === "qr");
    const rest = only(design, (object) => object.kind !== "qr");
    const qr = intersect(designRegion(codes), outline);
    const light = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
      return r * 0.3 + g * 0.59 + b * 0.11;
    };
    const inverted = light(String(params.colorA)) < light(String(params.colorB));
    // Fundo escuro: em vez dos quadradinhos, sobe a plaquinha clara em volta deles.
    const plates = codes.objects.flatMap((object) => {
      const b = boundsOf(objectOutline(object))!;
      return offset([rect(b.minX - 1, b.minY - 1, b.maxX + 1, b.maxY + 1)], 1);
    });
    const code = inverted ? subtract(intersect(plates, outline), qr) : qr;
    const drawn = subtract(intersect(designRegion(rest), offset(outline, -1)), offset(plates, 0.6));
    const trim = on(params, "frame") ? subtract(subtract(offset(outline, -1.6), offset(outline, -2.4)), [...offset(drawn, 0.8), ...offset(plates, 0.8)]) : [];
    const slabs: Slab[] = [
      { part: "Cartão", color: "a", region: outline, z0: 0, z1: depth },
      { part: "Filete", color: "b", region: trim, z0: depth, z1: top },
      { part: "QR code", color: "b", region: code, z0: depth, z1: top },
      ...paint("Texto", drawn, depth, top, rest),
    ];
    return { objects: [{ name: "Cartão", slabs: clean(slabs) }], warnings: [], ground: boundsOf(outline)!.minY };
  },
};

// ---- Placa para unhas ----

export const nailDisplay: StudioModel = {
  label: "Placa para foto de unhas",
  summary: "Placa com o nome do salão e recortes na borda para apoiar os dedos na foto.",
  formats: ["circle", "scallop", "heart", "cloud"],
  usesBorder: false,
  defaults: { plateDepth: 3, reliefHeight: 1, finger: 17, fingers: 4, ...COLORS },
  groups: [
    { label: "Placa", open: true, fields: [field("plateDepth", "Espessura", [2, 6, 0.2]), field("reliefHeight", "Altura do relevo", [0.4, 2, 0.2])] },
    { label: "Dedos", open: true, fields: [field("finger", "Largura do recorte", [12, 26, 0.5]), field("fingers", "Quantos recortes", [2, 5, 1], undefined, { unit: "" })] },
    { label: "Cores", open: true, fields: colorFields(["Cor da placa", "O fundo."], ["Cor do relevo", "O nome."]) },
  ],
  defaultDesign: (font, text) => ({ format: { kind: "circle", size: 126 }, objects: [textAt(font, text, -4, -6, fitText(text, 116, 32)), textAt(font, "nail designer", -4, -30, 11), iconAt("polish", -30, 28, 20, -12)], border: noBorder }),
  printNotes: ["Os dedos vêm por trás e encaixam nos recortes. Lixe a borda deles para não marcar a pele.", NO_SUPPORT],
  build(design, params) {
    const outline = formatOutline(design);
    const finger = num(params, "finger");
    const count = Math.round(num(params, "fingers"));
    const bites = Array.from({ length: count }, (_, i) => {
      const size = design.format.size / 2;
      const spread = ((finger + 5) / size) * (180 / Math.PI);
      const angle = 32 + (i - (count - 1) / 2) * spread;
      // Onde a borda está nesta direção: gira a peça até a direção virar o eixo x.
      const edge = boundsOf(intersect(transform(outline, 1, -angle, 0, 0), [rect(0, -1, 500, 1)]))?.maxX ?? size;
      return transform([rect(0, -finger / 2, finger * 1.5, finger / 2)].concat(circle(finger)), 1, angle, Math.cos((angle * Math.PI) / 180) * (edge - finger * 0.45), Math.sin((angle * Math.PI) / 180) * (edge - finger * 0.45));
    }).flat();
    const plate = offset(offset(subtract(outline, union(bites)), -2), 2).filter((poly) => area([poly]) > 50);
    const depth = num(params, "plateDepth");
    const drawn = intersect(designRegion(design), offset(plate, -1));
    const slabs: Slab[] = [{ part: "Placa", color: "a", region: plate, z0: 0, z1: depth }, ...paint("Relevo", drawn, depth, depth + num(params, "reliefHeight"), design)];
    return { objects: [{ name: "Placa", slabs: clean(slabs) }], warnings: area(subtract(designRegion(design), drawn)) > 2 ? ["Um recorte de dedo ou a borda corta o desenho. Mova o desenho no editor."] : [], ground: boundsOf(plate)!.minY };
  },
};

// ---- Suporte de foto ----

export const photoHolder: StudioModel = {
  label: "Suporte de foto com nome",
  summary: "O nome em pé na frente e, atrás dele, a fenda que segura a foto impressa.",
  formats: null,
  usesBorder: true,
  styled: true,
  defaults: { depth: 6, topColorDepth: 1.6, slot: 1.2, baseDepth: 48, ...COLORS },
  groups: [
    { label: "Nome", open: true, fields: [field("depth", "Espessura do nome", [4, 15, 0.5]), field("topColorDepth", "Profundidade da cor de cima", [0.4, 5, 0.2])] },
    { label: "Base", open: true, fields: [field("slot", "Largura da fenda da foto", [0.6, 4, 0.1], "Foto comum: 1 mm. Foto em papel grosso ou com acrílico, meça."), field("baseDepth", "Profundidade da base", [38, 80, 1])] },
    { label: "Cores", open: true, fields: colorFields(["Cor da base", "Base e contorno do nome."], ["Cor do nome", "As letras."]) },
  ],
  defaultDesign: (font, text) => ({ format: { kind: "square", size: 120 }, objects: [textAt(font, text, 0, 0, fitText(text, 112, 36))], border: { enabled: true, width: 2 } }),
  printNotes: ["A foto fica em pé atrás do nome: 10 × 15 deitada cabe bem.", "O nome entra no rasgo da frente com 0,3 mm de folga.", NO_SUPPORT],
  build(design, params) {
    const drawn = designRegion(design);
    const bounds = boundsOf(drawn);
    if (!bounds) return { objects: [], warnings: [EMPTY], ground: 0 };
    const depth = num(params, "depth");
    const support = stand(bounds, depth, num(params, "baseDepth"), false);
    const body = unite(offset(drawn, design.border.enabled ? design.border.width : 0.8), support.foot);
    const floor = Math.max(0.6, depth - num(params, "topColorDepth"));
    const slabs: Slab[] = [
      { part: "Contorno", color: "a", region: body, z0: 0, z1: floor },
      { part: "Contorno", color: "a", region: subtract(support.foot, drawn), z0: floor, z1: depth },
      ...paint("Nome", drawn, floor, depth, design),
    ];
    // Na base, y positivo é para trás.
    const plate = boundsOf(support.base.slabs[0].region)!;
    const back = depth / 2 + 7;
    const slit = [rect(plate.minX - 1, back, plate.maxX + 1, back + num(params, "slot"))];
    const base: BuiltObject = { ...support.base, slabs: clean(support.base.slabs.map((slab, i) => (i === 1 ? { ...slab, region: subtract(slab.region, slit) } : slab))) };
    // A foto fica atrás do nome, 15 × 10 deitada, com o pé na fenda.
    const floorY = support.ground + 5;
    const middle = (plate.minX + plate.maxX) / 2;
    const photo = samplePhoto([rect(middle - 75, floorY, middle + 75, floorY + 100)], depth / 2 - back - num(params, "slot"));
    return { objects: [{ name: "Nome", slabs: clean(slabs) }, base], ghosts: [photo], thumb: [...photo.slabs, ...clean(slabs)], warnings: body.length > 1 ? ["Um pedaço do nome não toca o pé e sairia solto. Aumente a borda do desenho."] : [], ground: support.ground };
  },
};

// ---- Porta-retrato de pendurar ----

export const photoFrame: StudioModel = {
  label: "Porta-retrato de pendurar",
  summary: "Moldura para foto com o nome aplicado na frente, tampa atrás e furos para o fio.",
  formats: null,
  usesBorder: true,
  styled: true,
  defaults: { photoWidth: 90, photoHeight: 130, frameWidth: 13, nameDepth: 2.4, clearance: 0.3, holes: true, ...COLORS, ...PATTERN_DEFAULTS },
  groups: [
    {
      label: "Foto",
      open: true,
      fields: [field("photoWidth", "Largura da foto", [40, 200, 1]), field("photoHeight", "Altura da foto", [40, 200, 1]), field("clearance", "Folga da tampa", [0.1, 1, 0.05])],
    },
    { label: "Moldura", open: true, fields: [field("frameWidth", "Largura da moldura", [8, 25, 0.5]), field("nameDepth", "Espessura do nome", [1.2, 6, 0.2]), { kind: "toggle", key: "holes", label: "Furos para pendurar" }] },
    patternGroup(),
    { label: "Cores", open: true, fields: colorFields(["Cor da moldura", "Moldura e tampa."], ["Cor do nome", "A peça da frente."]) },
  ],
  defaultDesign: (font, text) => ({
    format: { kind: "square", size: 120 },
    objects: [textAt(font, text, 0, -67, fitText(text, 92, 30)), iconAt("flower", -44, 66, 24), iconAt("flower", -26, 72, 14, 20), iconAt("leaf", -51, 47, 9, 25)],
    border: { enabled: true, width: 1.8 },
  }),
  printNotes: ["A moldura imprime com a frente na mesa. O nome e os enfeites saem à parte e são colados por cima.", "Coloque a foto por trás e feche com a tampa. Foto 9 × 13 ou 7 × 10 cabe na mesa de 180 mm.", NO_SUPPORT],
  build(design, params) {
    const [w, h] = [num(params, "photoWidth") / 2, num(params, "photoHeight") / 2];
    const width = num(params, "frameWidth");
    const outer = offset([rect(-w - width + 6, -h - width + 6, w + width - 6, h + width - 6)], 6);
    const window = [rect(-w + 3, -h + 3, w - 3, h - 3)];
    const seat = [rect(-w - 0.4, -h - 0.4, w + 0.4, h + 0.4)];
    const eyes = on(params, "holes") ? [-1, 1].flatMap((side) => circle(4, side * w * 0.3, h + width / 2 + 0.8)) : [];
    const ring = subtract(outer, [...window, ...eyes]);
    const print = patternRegion(offset(ring, -1), params);
    const [lip, depth] = [1.8, 5];
    const frame: Slab[] = [
      { part: "Moldura", color: "a", region: mirror(subtract(ring, print)), z0: 0, z1: INLAY },
      { part: "Estampa", color: "p", region: mirror(print), z0: 0, z1: INLAY },
      { part: "Moldura", color: "a", region: mirror(ring), z0: INLAY, z1: lip },
      { part: "Moldura", color: "a", region: mirror(subtract(outer, [...seat, ...eyes])), z0: lip, z1: depth },
    ];
    const gap = num(params, "clearance");
    const cover = [rect(-w - 0.4 + gap, -h - 0.4 + gap, w + 0.4 - gap, h + 0.4 - gap)];
    const drawn = designRegion(design);
    const badge = design.border.enabled ? fillHoles(offset(drawn, design.border.width)) : drawn;
    const nameDepth = num(params, "nameDepth");
    const objects: BuiltObject[] = [{ name: "Moldura", slabs: clean(frame), faceDown: true }];
    // Cada enfeite que não se toca sai como peça própria: é mais fácil de posicionar.
    badge.forEach((piece, i) => {
      objects.push({
        name: `Enfeite ${i + 1}`,
        slabs: clean([{ part: "Contorno", color: "a", region: [piece], z0: 0, z1: nameDepth - 1 }, ...paint("Enfeite", intersect(drawn, [piece]), nameDepth - 1, nameDepth, design)]),
      });
    });
    objects.push({ name: "Tampa", slabs: clean([{ part: "Tampa", color: "a", region: cover, z0: 0, z1: 1.6 }]), shiftZ: -depth + 0.6 });
    const stray = badge.filter((piece) => area(intersect([piece], ring)) < 10).length;
    return {
      objects,
      warnings: stray ? [`${plural(stray, "enfeite quase não encosta", "enfeites quase não encostam")} na moldura e não teria onde colar.`] : [],
      ghosts: [samplePhoto(window, -lip - 0.5)],
      flat: [
        { part: "Moldura", color: "a", region: ring, z0: 0, z1: 1 },
        { part: "Estampa", color: "p", region: subtract(print, badge), z0: 1, z1: 1.1 },
        { part: "Contorno", color: "a", region: badge, z0: 1, z1: 1.5 },
        ...paint("Enfeite", drawn, 1, 2, design),
      ],
      ground: boundsOf(outer)!.minY,
    };
  },
};
