/**
 * O que todo modelo de peça do estúdio usa: os tipos, os campos da bancada e as partes comuns
 * (pé com base, pintura por cor, cabo). Os modelos em si ficam em models.ts e models-tools.ts.
 *
 * Cada modelo pega o desenho feito no editor e os ajustes da bancada
 * e devolve a peça em fatias: uma região vista de cima e o intervalo de altura que ela ocupa.
 * Quem transforma fatia em malha é o mesh.ts.
 *
 * Toda peça é pensada para imprimir deitada, de frente para cima: z é a altura a partir da mesa
 * de impressão. Na prévia ela aparece em pé, como vai ficar na estante.
 */
import { designRegion, designColors, formatOutline, newId, solidOutline, type Design, type DesignObject, type DesignPreset } from "./design";
import { figureLines } from "./figures";
import {
  boundsOf,
  centerOfMassX,
  intersect,
  mapPoints,
  normalize,
  offset,
  rect,
  shape,
  subtract,
  transform,
  unite,
  type Bounds,
  type Poly,
  type ShapeKind,
} from "./geometry";
import { loose } from "./hand";
import type { CrestRecipe, CrestSpot } from "./crests";
import type { Shell } from "./mug";
import { patternIn, type PatternKind } from "./patterns";

/**
 * De que cor é uma fatia: uma das cores da bancada ("a", "b" e, em alguns modelos, "c", "d", "e" e a da estampa, "p"), ou uma cor fixa em
 * hexadecimal, que vem das imagens importadas com cores próprias.
 */
export type SlabColor = keyof typeof COLOR_KEYS | `#${string}`;
const COLOR_KEYS = { a: "colorA", b: "colorB", c: "colorC", d: "colorD", e: "colorE", p: "colorP" } as const;
export type ColorKey = (typeof COLOR_KEYS)[keyof typeof COLOR_KEYS];

/** A cor de verdade de uma fatia, dados os ajustes da bancada. */
export const hexOf = (color: SlabColor, params: Params): string =>
  color in COLOR_KEYS ? String(params[COLOR_KEYS[color as keyof typeof COLOR_KEYS]]) : color;
export type Params = Record<string, number | boolean | string>;

/** Uma fatia da peça: a região vista de cima e de que altura a que altura ela vai. */
export interface Slab {
  /** Nome da parte no fatiador. Fatias de mesmo nome formam uma parte só. */
  part: string;
  color: SlabColor;
  region: Poly[];
  z0: number;
  z1: number;
  /**
   * Fatia enrolada num cilindro em pé: o x da região corre em volta dele, o y é a altura, e
   * z0 a z1 é a distância até o raio dado (para fora). x = 0 fica de frente.
   */
  wrap?: {
    radius: number;
    /** Parede que não é reta: o raio dela em cada altura. A volta continua medida em `radius`. */
    profile?: (height: number) => number;
  };
  /**
   * Quanto a região cresce ou encolhe até a altura z1, em torno do (0, 0) da mesa. 1,2 abre 20%.
   * É o que faz parede inclinada lisa (cumbuca, pé de suporte) sem degraus.
   */
  taper?: number;
  /** O mesmo, só para os furos da região: parede de fora reta com miolo em cúpula, por exemplo. */
  taperHoles?: number;
  /**
   * Malha pronta, já na posição de imprimir, no lugar da região extrudada. `fine` pede a do
   * arquivo; sem ele, uma mais leve, para a prévia.
   */
  shell?: (fine: boolean) => Shell;
  /** Malha que demora: resolve quando a do arquivo está pronta. Quem baixa espera por ela. */
  ready?: () => Promise<void>;
  /** A malha boa ainda não veio: a tela espera por ela em vez de mostrar um esboço. */
  pending?: () => boolean;
  /** Encomenda a malha para a tela, no lugar do que ela tiver pedido antes. */
  order?: () => void;
  /** Impresso de cabeça para baixo: a fatia, montada em pé, gira meia volta e o topo, nesta altura, vai para a mesa. */
  flip?: number;
  /** Fatia em pé, colada numa parede: o y da região vira altura e o z sai da parede, que fica a `distance` do centro e olha para a frente girada de `turn` graus. */
  upright?: { distance: number; turn: number };
  /** Só na tela: vidro, deixa ver o que está dentro. */
  glass?: boolean;
  /** Não é material: é o que sai do objeto. Vai para o arquivo como parte negativa e o fatiador abre o furo. */
  hole?: boolean;
  /** A fatia é um cilindro com rosca. A região é o anel que ele ocupa, vista de cima. */
  thread?: Thread;
}

/** Rosca de perfil trapezoidal com flancos de 45 graus, que imprime em pé sem suporte. */
export interface Thread {
  /** Rosca por fora (macho) ou por dentro do furo (fêmea). */
  side: "outer" | "inner";
  /** Raio da parede lisa, do lado oposto ao da rosca. 0 = maciço. */
  wall: number;
  /** Raio no fundo e na crista do filete. */
  low: number;
  high: number;
  /** Distância entre dois filetes vizinhos. */
  pitch: number;
  /** Quantos filetes correm juntos. Mais entradas, menos voltas para fechar. */
  starts: number;
}

export interface BuiltObject {
  name: string;
  slabs: Slab[];
  /**
   * Só para a prévia: objeto impresso à parte que, montado, fica deitado sob a peça (a base).
   * `y` é a altura do fundo dele e `z` o centro, no sistema da peça em pé.
   */
  lay?: { y: number; z: number };
  /** Só para a prévia: quanto o objeto anda na profundidade quando a peça está montada. */
  shiftZ?: number;
  /** Só para a prévia: impresso com a frente na mesa; montado, a frente vira para quem olha. */
  faceDown?: boolean;
  /** Só para a prévia: giro em torno do eixo vertical, em graus. Para peças que se cruzam. */
  turn?: number;
  /** Só para a prévia: tampa presa por dobradiça, girada em torno de um eixo de lado a lado. `y` é a altura dele e `z`, a profundidade. */
  swing?: { y: number; z: number; degrees: number };
  /** Só para a prévia: quanto o objeto anda para o lado. */
  shiftX?: number;
  /** Só para a prévia: impresso de cabeça para baixo e usado como tampa. `y` é a altura do topo. */
  lid?: { y: number };
  /** Tem parte no ar: vai para o arquivo com suporte ligado. */
  support?: boolean;
  /** Ajustes de impressão só deste objeto, com os nomes que o Bambu Studio usa. */
  print?: { layerHeight?: number; thinWalls?: boolean; solid?: boolean; brim?: boolean; purgeInside?: boolean; core?: "light" | "firm"; bare?: boolean };
  /** Objetos de bandejas diferentes não dividem a mesma placa: cada cor imprime sozinha, sem troca. */
  tray?: string;
  /** Só para a prévia: aceso, na cor da fatia, sem sombra. */
  glow?: boolean;
  /** Só para a prévia: vai para o arquivo, mas não aparece montado. */
  hidden?: boolean;
  /** Entre os que só aparecem na tela: é o lugar de uma peça que imprime em outra posição. A capa a trata como plástico. */
  printed?: boolean;
}

export interface Built {
  /** O primeiro objeto é a peça principal. */
  objects: BuiltObject[];
  /** Avisos para a bancada: pedaço solto, desenho vazio. */
  warnings: string[];
  /** Altura do ponto mais baixo da peça montada, no sistema da peça em pé. */
  ground: number;
  /** Dicas de impressão que dependem dos ajustes, como a altura de uma pausa. */
  notes?: string[];
  /**
   * O que a miniatura e a mesa do editor mostram, quando a peça vista de cima não serve: relevo
   * enrolado num cilindro, desenho impresso virado para baixo ou peça espelhada. Sem isto, vale o 1º objeto.
   */
  flat?: Slab[];
  /** Só para a miniatura da lista, quando a mesa do editor não mostra a peça inteira. */
  thumb?: Slab[];
  /** Largura, altura e profundidade da peça montada, quando não dá para tirar do 1º objeto. */
  size?: { width: number; height: number; depth: number };
  /** A maior parte que vai para a mesa, quando a peça montada passa dela mas imprime em pedaços. */
  largest?: { width: number; height: number };
  /** Ângulo da câmera próprio desta variação. Trocar de `key` abre a peça de novo nele. */
  view?: { key: string; elevation: number; azimuth: number };
  /** Só na tela: o que vai na peça e não é impresso (foto, espelho, botton). */
  ghosts?: BuiltObject[];
}

export type Field =
  | { kind: "mm"; key: string; label: string; hint?: string; range: [number, number, number]; /** Padrão: mm. Vazio para contagem. */ unit?: string; when?: (params: Params) => boolean }
  | { kind: "toggle"; key: string; label: string; hint?: string; when?: (params: Params) => boolean }
  /** Uma opção entre poucas. Com `art`, o botão mostra o desenho dela. */
  | { kind: "choice"; key: string; label: string; hint?: string; options: { key: string; label: string; art?: () => Poly[] }[]; /** Escolha de outro modo que vale por uma destas: o desenho salvo continua marcado. */ same?: Record<string, string>; when?: (params: Params) => boolean }
  /** Foto da pessoa, guardada em tons de cinza. `frame` é o contorno que ela preenche. */
  | { kind: "photo"; key: "photo"; label: string; hint?: string; frame: (params: Params) => Poly[] }
  | { kind: "color"; key: ColorKey; label: string; hint: string; when?: (params: Params) => boolean }
  | { kind: "pattern"; key: "pattern"; label: string }
  /** Textura em relevo da parede. `on` é a cor em que a amostra aparece. */
  | { kind: "skin"; key: string; label: string; hint?: string; on: ColorKey; scale: number; options: { key: string; label: string; relief: (x: number, z: number) => number }[]; when?: (params: Params) => boolean }
  /** Várias opções ligadas ao mesmo tempo. O valor é a lista das chaves, separadas por vírgula. Com `own`, a pessoa também escreve as dela. */
  | { kind: "picks"; key: string; label: string; hint?: string; options: { key: string; label: string; art?: () => Poly[] }[]; own?: string; most: number; when?: (params: Params) => boolean }
  /** Uma linha escrita pela pessoa, fora do desenho: um telefone, um recado. */
  | { kind: "text"; key: string; label: string; hint?: string; placeholder?: string; most: number; when?: (params: Params) => boolean }
  /** Desenho do encontro das duas partes da caneca. */
  | { kind: "seam"; key: string; label: string; hint?: string }
  /** Times e temas. Escolher um troca as cores, que continuam livres, e o escudo do desenho. */
  | { kind: "palettes"; key: string; label: string; hint?: string; options: { label: string; colors: Partial<Record<ColorKey, string>>; crest: CrestRecipe }[] }
  /** Combinações prontas de cores e ajustes. Escolher uma troca tudo de uma vez, e cada coisa continua livre. */
  | { kind: "mood"; key: string; label: string; hint?: string; options: { key: string; label: string; set: Params }[]; when?: (params: Params) => boolean };

export interface StudioModel {
  label: string;
  summary: string;
  /** O contorno escolhido em "Formato" faz parte da peça? */
  formats: ShapeKind[] | null;
  /** A "Borda do desenho" tem efeito neste modelo? */
  usesBorder: boolean;
  /** Ângulo inicial da câmera acima da peça, em radianos. Maior nas peças em que o fundo importa. */
  elevation?: number;
  /** Quanto a peça abre virada de lado, em radianos, quando a espessura é o que a explica. */
  azimuth?: number;
  defaults: Params;
  groups: { label: string; open?: boolean; fields: Field[] }[];
  defaultDesign: (font: { url: string; name: string }, text: string) => Design;
  build: (design: Design, params: Params) => Built | null;
  /** O que saber antes de fatiar. Só o que decorre da geometria da peça. */
  printNotes: string[];
  /** Troca o nome da peça, para gerar várias de uma vez. Sem isto, troca o primeiro texto. */
  rename?: (design: Design, name: string) => Design;
  /** O que o campo de nome da bancada mostra, quando o texto está repartido em mais de um objeto. */
  phrase?: (design: Design) => string | null;
  /** Cores com que a peça abre, por cima das do estilo: a madeira da moldura, o verde da guirlanda. */
  opening?: Params;
  /** Quais objetos do desenho têm letra própria, que os estilos não trocam. Vale no lugar de `keepsFirstFont`. */
  keepsFonts?: number[];
  /**
   * Ajustes que deixam a conta leve onde a peça inteira não aparece: `desk` na mesa do editor, que
   * desenha só o `flat`, e `tile` nas miniaturas de estilo. Para modelo de muitas peças.
   */
  lighter?: { desk?: Params; tile?: Params };
  /** Ajuste da bancada que também muda o desenho: a figura do tema, por exemplo. */
  redraw?: (design: Design, before: Params, after: Params) => Design;
  /** Estampa e estilos prontos fazem sentido aqui? */
  styled?: boolean;
  /** Sobre qual cor a estampa vai. Serve à amostra do seletor. */
  patternOn?: "a" | "b";
  /** O primeiro texto tem letra própria, que os estilos não trocam. */
  keepsFirstFont?: boolean;
  /**
   * O ponto mais baixo da peça antes do corte da base, em mm na mesa. Modelo que tem isto fica em
   * pé sozinho e ganha a faixa de corte no editor.
   */
  bottom?: (design: Design, params: Params) => number | null;
  /** Nos modelos prontos do editor: a largura do arranjo e o que do desenho atual continua. */
  presets?: { size: number; /** Centro do arranjo. Também é onde um objeto novo aparece. */ x?: number; keep: (object: DesignObject, params: Params) => boolean; /** Arranjos próprios, no lugar dos gerais. */ own?: DesignPreset[] };
  /** Onde vai o escudo do time, nos modelos que têm um. */
  crest?: CrestSpot;
  /** Lado da mesa do editor, quando o desenho aberto passa da mesa de impressão. */
  canvas?: number;
  /** Traz para a versão de hoje um projeto salvo no navegador antes de o modelo mudar. */
  upgrade?: (design: Design, params: Params) => { design: Design; params: Params };
  /** Quantos nomes cabem num arquivo só, quando a peça é pesada demais para os 20 de sempre. */
  maxNames?: number;
  /**
   * Para cada valor da opção `key`, quanto o desenho encolhe e para onde vai: o nome que cabe no redondo
   * não cabe no coração. O arranjo de fábrica é o de quem não está na lista. `only` diz quais objetos seguem.
   */
  place?: { key: string; at: Record<string, [scale: number, x: number, y: number]>; only?: (object: DesignObject) => boolean };
  /** Arrumações prontas do desenho. */
  layouts?: { label: string; apply: (design: Design, params: Params) => Design }[];
  /** O que o QR code deste modelo costuma levar: é com ele que a tela de QR code abre. */
  qr?: "pix" | "wifi";
}

/** O desenho levado do lugar que tinha numa opção para o que tem na outra. Desfaz por inteiro na volta. */
export function follow(model: StudioModel, drawn: Design, before: Params | null, after: Params): Design {
  const design = (before && model.redraw?.(loose(drawn), before, after)) || drawn;
  if (!model.place) return design;
  const { key, at, only } = model.place;
  const [k0, x0, y0] = (before && at[String(before[key])]) || [1, 0, 0];
  const [k1, x1, y1] = at[String(after[key])] || [1, 0, 0];
  if (k0 === k1 && x0 === x1 && y0 === y1) return design;
  const k = k1 / k0;
  const own = loose(design);
  return { ...own, objects: own.objects.map((object) => (only && !only(object) ? object : { ...object, x: (object.x - x0) * k + x1, y: (object.y - y0) * k + y1, size: object.size * k })) };
}

export const num = (params: Params, key: string) => Number(params[key]);
export const on = (params: Params, key: string) => params[key] === true;
/** O que está ligado num campo de várias opções. */
export const listed = (params: Params, key: string): string[] => String(params[key] ?? "").split(",").map((item) => item.trim()).filter(Boolean);
/** Círculo, em mm. */
export const circle = (diameter: number, x = 0, y = 0): Poly[] => transform(shape("circle"), diameter, 0, x, y);
/** Um objeto da peça no desenho inicial de um modelo. */
export const textAt = (font: { url: string; name: string }, text: string, x: number, y: number, size: number, extra: { rotation?: number; arc?: number } = {}): DesignObject => ({
  id: newId(),
  kind: "text",
  text,
  fontUrl: font.url,
  fontName: font.name,
  x,
  y,
  rotation: 0,
  size,
  ...extra,
});
export const iconAt = (icon: string, x: number, y: number, size: number, rotation = 0): DesignObject => ({ id: newId(), kind: "icon", icon, x, y, rotation, size });
export const figureAt = (figure: string, x: number, y: number, size: number, rotation = 0): DesignObject => ({ id: newId(), kind: "figure", figure, x, y, rotation, size });
/** Campo de medida, na forma curta. */
export const field = (key: string, label: string, range: [number, number, number], hint?: string, more: { unit?: string; when?: (params: Params) => boolean } = {}): Field => ({
  kind: "mm",
  key,
  label,
  range,
  hint,
  ...more,
});
/** A área que a fatia ocupa vista de cima, já com a inclinação das paredes. */
export const footprint = (slab: Slab): Poly[] => (slab.taper && slab.taper > 1 ? transform(slab.region, slab.taper, 0, 0, 0) : slab.region);

/** Campo de escolha, na forma curta. */
export const choice = (key: string, label: string, options: Record<string, string | [string, () => Poly[]]>, more: { hint?: string; same?: Record<string, string>; when?: (params: Params) => boolean } = {}): Field => ({
  kind: "choice",
  key,
  label,
  options: Object.entries(options).map(([value, item]) => (typeof item === "string" ? { key: value, label: item } : { key: value, label: item[0], art: item[1] })),
  ...more,
});

/** Uma foto de mentira, para mostrar onde a de verdade entra. */
export function samplePhoto(area: Poly[], shiftZ: number): BuiltObject {
  const bounds = boundsOf(area)!;
  const [w, h] = [bounds.maxX - bounds.minX, bounds.maxY - bounds.minY];
  const cx = (bounds.minX + bounds.maxX) / 2;
  const hills = [...circle(w * 1.1, cx - w * 0.3, bounds.minY - w * 0.2), ...circle(w * 0.9, cx + w * 0.36, bounds.minY - w * 0.2)];
  return {
    name: "Foto",
    shiftZ,
    slabs: [
      { part: "Foto", color: "#BFDDF2", region: area, z0: 0, z1: 0.1 },
      { part: "Foto", color: "#FFD979", region: intersect(circle(Math.min(w, h) * 0.2, cx + w * 0.2, bounds.minY + h * 0.72), area), z0: 0.1, z1: 0.2 },
      { part: "Foto", color: "#7FB58A", region: intersect(hills, area), z0: 0.1, z1: 0.25 },
    ],
  };
}

/** Letra dos números que os próprios modelos escrevem (calendário, contagem). Sempre carregada. */
export const NUMBER_FONT = { name: "Titan One", url: "/fonts/personalizados/TitanOne-Regular.ttf" };

export const EMPTY = "O desenho está vazio. Abra o editor e coloque um texto, uma forma ou uma imagem.";
export const NO_SUPPORT = "Não precisa de suporte.";

/** Combinações de cores prontas: nome e as cores, na ordem das chaves dadas. */
export const moods = (keys: ColorKey[], options: Record<string, string[]>, hint = "Troca todas de uma vez. Depois mude a que quiser."): Field => ({
  kind: "mood",
  key: "mood",
  label: "Combinações prontas",
  hint,
  options: Object.entries(options).map(([label, hexes]) => ({ key: label, label, set: Object.fromEntries(keys.map((key, i) => [key, hexes[i]])) })),
});

export const plural = (count: number, one: string, many: string) => (count === 1 ? `1 ${one}` : `${count} ${many}`);

export const COLORS = { colorA: "#7B3FE4", colorB: "#F4F4F2" };

export const colorFields = (a: [string, string], b: [string, string]): Field[] => [
  { kind: "color", key: "colorA", label: a[0], hint: a[1] },
  { kind: "color", key: "colorB", label: b[0], hint: b[1] },
];

/** Altura de letra para o texto encher a largura dada, sem passar de `max`. Estimativa por contagem. */
export const fitText = (text: string, width: number, max: number): number =>
  Math.round(Math.min(max, width / ([...text].length * 0.5 + 0.35)) * 2) / 2;

/** Desenho de um texto só. `textSize` é a altura máxima; texto comprido encolhe para caber. */
export const textDesign =
  (format: ShapeKind, formatSize: number, textSize: number, y = 0, border = 1.6): StudioModel["defaultDesign"] =>
  (font, text) => ({
    format: { kind: format, size: formatSize },
    objects: [
      { id: newId(), kind: "text", text, fontUrl: font.url, fontName: font.name, x: 0, y, rotation: 0, size: fitText(text, formatSize * (format === "heart" ? 0.62 : 0.8), textSize) },
    ],
    // Borda 0 = desligada, mas já com uma largura razoável para quando for ligada.
    border: { enabled: border > 0, width: border || 1.6 },
  });

// ---- Pé e base de encaixe, comuns a vários modelos ----

/** Quanto do pé entra na base. */
const TENON = 5;
const BASE_HEIGHT = 10;
const SLOT_CLEARANCE = 0.3;

interface Stand {
  /** Acrescentar à região da peça: é o pé, no mesmo plano dela. */
  foot: Poly[];
  base: BuiltObject;
  ground: number;
}

/**
 * Pé no plano da peça e base separada com rasgo. O pé termina num trecho reto, o espigão, que
 * entra no rasgo da base. `taper` faz o pé afunilar para cima e abraçar formatos pontudos, como
 * o coração; sem ele o pé é uma barra reta, boa para texto.
 */
export function stand(bounds: Bounds, pieceDepth: number, baseDepth: number, taper: boolean): Stand {
  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const half = width * (taper ? 0.3 : 0.42);
  const bottom = bounds.minY - TENON - 1;
  const top = taper ? bounds.minY + height * 0.2 : bounds.minY + Math.min(3, height * 0.15);
  const topHalf = taper ? half * 0.62 : half;
  const foot: Poly = {
    outer: [
      [centerX - half, bottom],
      [centerX + half, bottom],
      [centerX + half, bottom + TENON],
      [centerX + topHalf, top],
      [centerX - topHalf, top],
      [centerX - half, bottom + TENON],
    ],
    holes: [],
  };

  const baseHalf = half + 15;
  const plate = [rect(centerX - baseHalf, -baseDepth / 2, centerX + baseHalf, baseDepth / 2)];
  const slotHalf = (pieceDepth + SLOT_CLEARANCE) / 2;
  const slot = [rect(centerX - half - SLOT_CLEARANCE, -slotHalf, centerX + half + SLOT_CLEARANCE, slotHalf)];
  return {
    foot: [foot],
    base: {
      name: "Base",
      slabs: [
        { part: "Base", color: "a", region: plate, z0: 0, z1: BASE_HEIGHT - TENON },
        { part: "Base", color: "a", region: subtract(plate, slot), z0: BASE_HEIGHT - TENON, z1: BASE_HEIGHT },
      ],
      lay: { y: bottom + TENON - BASE_HEIGHT, z: pieceDepth / 2 },
    },
    ground: bottom + TENON - BASE_HEIGHT,
  };
}

export const baseFields: Field[] = [
  {
    kind: "toggle",
    key: "withBase",
    label: "Com base de apoio",
    hint: "A peça ganha um pé e o arquivo leva uma base separada, com um rasgo onde o pé encaixa.",
  },
  {
    kind: "mm",
    key: "baseDepth",
    label: "Profundidade da base",
    hint: "Da frente para trás.",
    range: [25, 70, 1],
    when: (params) => on(params, "withBase"),
  },
];

/**
 * Prepara as fatias para virar malha: afina e engorda cada região em um centésimo de milímetro.
 * Na peça não muda nada que se veja, mas desfaz os lugares em que uma região encosta nela mesma
 * por um ponto só (comum depois de recortar uma cor de outra). Esse toque de ponta viraria uma
 * aresta dividida por quatro faces, que o fatiador acusa como malha com defeito.
 */
export const clean = (slabs: Slab[]) =>
  slabs
    .filter((slab) => slab.z1 - slab.z0 > 0.01)
    .map((slab) => ({ ...slab, region: offset(offset(slab.region, -0.01), 0.01) }))
    .filter((slab) => slab.region.length > 0);

/**
 * A fatia de cima do desenho, a que aparece. O que tem cor própria (imagem importada em várias
 * cores) sai numa fatia por cor; o resto sai na cor "b" da bancada. Todas na mesma altura.
 */
export function paint(part: string, drawn: Poly[], z0: number, z1: number, design: Design): Slab[] {
  const colored = designColors(design)
    .map((entry) => ({ hex: entry.hex, region: intersect(entry.region, drawn) }))
    .filter((entry) => entry.region.length > 0);
  // O que sobra pode trazer lascas de milésimo de milímetro nas emendas; `clean` some com elas.
  const plain = colored.length ? subtract(drawn, colored.flatMap((entry) => entry.region)) : drawn;
  return [
    { part, color: "b", region: plain, z0, z1 },
    ...colored.map((entry) => ({ part: `${part} ${entry.hex}`, color: entry.hex as SlabColor, region: entry.region, z0, z1 })),
  ];
}

/** Espelha na horizontal, em torno do centro da mesa. */
export const mirror = (polys: Poly[]): Poly[] =>
  mapPoints(polys, ([x, y]) => [-x, y]).map((poly) => normalize(poly.outer, poly.holes));

/** Só o contorno de fora: os furos são tapados. */
export const fillHoles = (polys: Poly[]): Poly[] => polys.map((poly) => ({ outer: poly.outer, holes: [] }));

/** O traço em volta de uma região: uma faixa de `width` mm centrada na borda dela. */
export const stroke = (polys: Poly[], width: number): Poly[] =>
  subtract(offset(polys, width / 2), offset(polys, -width / 2));

/** As linhas de uma figura na mesa, com `width` mm de largura seja qual for o tamanho dela. */
const linesOf = (object: DesignObject & { kind: "figure" }, width: number): Poly[] =>
  transform(figureLines(object.figure, width / object.size), object.size, object.rotation, object.x, object.y);

/**
 * O desenho em linhas: o contorno de cada objeto, inclusive onde um passa sobre o outro, mais a
 * divisa entre as cores de uma imagem importada.
 */
export function lineArt(design: Design, drawn: Poly[], width: number): Poly[] {
  const lines = design.objects.flatMap((object) => (object.kind === "figure" ? intersect(linesOf(object, width), offset(drawn, width / 2)) : stroke(intersect(solidOutline(object), drawn), width)));
  for (const { region } of designColors(design)) lines.push(...stroke(intersect(region, drawn), width));
  return offset(lines, 0);
}

/**
 * O desenho em linhas, só com o que se vê: o objeto de cima esconde as linhas do que está atrás.
 * Texto entra cheio, porque o contorno de uma letra pequena vira um borrão.
 */
export function visibleLines(design: Design, within: Poly[], width: number): Poly[] {
  let covered: Poly[] = [];
  const lines: Poly[] = [];
  for (const object of [...design.objects].reverse()) {
    const own = intersect(solidOutline(object), within);
    if (!own.length) continue;
    const inner = object.kind === "image" ? designColors({ ...design, objects: [object] }).flatMap(({ region }) => stroke(intersect(region, within), width)) : [];
    const drawn = object.kind === "text" ? own : object.kind === "figure" ? [...intersect(linesOf(object, width), offset(within, width / 2)), ...stroke(own, width)] : [...stroke(own, width), ...inner];
    lines.push(...subtract(offset(drawn, 0), covered));
    covered = unite(covered, object.kind === "text" ? offset(own, width) : offset(own, -width / 2));
  }
  return offset(lines, 0);
}

// ---- Cabo de encaixe, comum a carimbo e ejetor ----

const PEG_RADIUS = 4;
const PEG_CLEARANCE = 0.15;
/** Profundidade do furo em que o pino do cabo entra. */
export const SOCKET = 4;

const disc = (radius: number): Poly[] => circle(radius * 2);

/** Placa com o furo do cabo por baixo, no centro. */
export const socketPlate = (part: string, region: Poly[], depth: number): Slab[] => [
  { part, color: "a", region: subtract(region, disc(PEG_RADIUS + PEG_CLEARANCE)), z0: 0, z1: SOCKET },
  { part, color: "a", region, z0: SOCKET, z1: depth },
];

// ---- Aba da argola, comum a chaveiros ----

/**
 * Aba e furo da argola. A aba encosta na borda e sai um pouco para fora, para o furo não comer
 * o desenho. A borda é medida no ponto da aba, não no extremo do formato: no meio de um osso ou
 * de um coração ela fica bem abaixo do topo. `out` é quanto o centro do furo passa dela.
 */
export function ringTab(outline: Poly[], diameter: number, left: boolean, out = diameter * 0.15): { tab: Poly[]; hole: Poly[] } {
  const bounds = boundsOf(outline)!;
  const midX = (bounds.minX + bounds.maxX) / 2;
  const midY = (bounds.minY + bounds.maxY) / 2;
  const strip = left ? rect(bounds.minX, midY - 1, midX, midY + 1) : rect(midX - 1, midY, midX + 1, bounds.maxY);
  const edge = boundsOf(intersect(outline, [strip])) ?? bounds;
  const [cx, cy] = left ? [edge.minX - out, midY] : [midX, edge.maxY + out];
  const circle = (radius: number) => transform(shape("circle"), radius * 2, 0, cx, cy);
  return { tab: circle(diameter / 2 + 2.6), hole: circle(diameter / 2) };
}

/**
 * Aba da argola no ponto mais alto da peça, seja qual for o contorno. Entre pontos de altura
 * parecida, prefere o do meio.
 */
export function topTab(outline: Poly[], diameter: number): { tab: Poly[]; hole: Poly[] } {
  const bounds = boundsOf(outline)!;
  const mid = (bounds.minX + bounds.maxX) / 2;
  let best = { x: mid, y: -Infinity, score: -Infinity };
  for (let i = 0; i <= 24; i++) {
    const x = bounds.minX + ((bounds.maxX - bounds.minX) * i) / 24;
    const y = boundsOf(intersect(outline, [rect(x - 1, bounds.minY - 1, x + 1, bounds.maxY + 1)]))?.maxY;
    if (y === undefined) continue;
    const score = y - Math.abs(x - mid) * 0.2;
    if (score > best.score) best = { x, y, score };
  }
  const y = best.y + diameter * 0.35;
  return { tab: circle(diameter + 5.2, best.x, y), hole: circle(diameter, best.x, y) };
}

/** Base comprida com um rasgo raso em que a peça entra de pé. `bottom` é o y do fundo da peça. */
export function railBase(width: number, thickness: number, bottom: number, color: SlabColor, depth = 42): BuiltObject {
  const half = width / 2 + 9;
  const plate = offset([rect(-half + 4, -depth / 2 + 4, half - 4, depth / 2 - 4)], 4);
  const slot = [rect(-width / 2 - 0.3, -(thickness + SLOT_CLEARANCE) / 2, width / 2 + 0.3, (thickness + SLOT_CLEARANCE) / 2)];
  return {
    name: "Base",
    slabs: [
      { part: "Base", color, region: plate, z0: 0, z1: BASE_HEIGHT - TENON },
      { part: "Base", color, region: subtract(plate, slot), z0: BASE_HEIGHT - TENON, z1: BASE_HEIGHT },
    ],
    lay: { y: bottom - (BASE_HEIGHT - TENON), z: thickness / 2 },
  };
}

/** Altura do desenho embutido numa face impressa contra a mesa. */
export const INLAY = 0.6;

/**
 * Placa impressa com a frente contra a mesa, com o desenho embutido na própria face: sai lisa,
 * em duas cores, sem relevo. As regiões entram do lado legível e saem espelhadas.
 */
export const inlaidFace = (part: string, outline: Poly[], drawn: Poly[], depth: number, design: Design, print: Poly[] = []): Slab[] => {
  const face = mirror(outline);
  return [
    { part, color: "a", region: subtract(face, mirror([...drawn, ...print])), z0: 0, z1: INLAY },
    { part: "Estampa", color: "p", region: mirror(print), z0: 0, z1: INLAY },
    ...paint("Desenho", drawn, 0, INLAY, design).map((slab) => ({ ...slab, region: mirror(slab.region) })),
    { part, color: "a", region: face, z0: INLAY, z1: depth },
  ];
};

/** Cabo cilíndrico impresso em pé, com o pino para cima. `at` é a altura da placa na prévia. */
export const handle = (radius: number, length: number, at = 0): BuiltObject => ({
  name: "Cabo",
  slabs: [
    { part: "Cabo", color: "a", region: disc(radius), z0: 0, z1: length },
    { part: "Cabo", color: "a", region: disc(PEG_RADIUS), z0: length, z1: length + SOCKET - 0.4 },
  ],
  shiftZ: at - length,
});

// ---- Corte da base ----

export const baseCutField: Field = {
  kind: "mm",
  key: "baseCut",
  label: "Corte da base",
  hint: "Quanto se apara embaixo para a peça assentar reta. Letra redonda ou de ponta pede mais. No editor, arraste a faixa.",
  range: [0, 30, 0.5],
};

/** O que sobra da região acima da linha de corte. */
export function cutBelow(region: Poly[], line: number): Poly[] {
  const bounds = boundsOf(region);
  if (!bounds || bounds.minY >= line) return region;
  return subtract(region, [rect(bounds.minX - 1, bounds.minY - 1, bounds.maxX + 1, line)]);
}

/** A peça para em pé? Confere quanto dela encosta na mesa e se o peso cai dentro do apoio. */
export function balanceWarnings(region: Poly[], line: number): string[] {
  const bounds = boundsOf(region);
  const contact = bounds && intersect(region, [rect(bounds.minX, line - 1, bounds.maxX, line + 0.4)]);
  const support = contact && boundsOf(contact);
  if (!bounds || !contact || !support) return [];
  const touching = contact.reduce((sum, poly) => sum + (boundsOf([poly])!.maxX - boundsOf([poly])!.minX), 0);
  if (touching < (bounds.maxY - bounds.minY) * 0.12) {
    return [`Só ${Math.round(touching)} mm da peça encostam na mesa, pouco para ficar em pé. Aumente o corte da base.`];
  }
  const center = centerOfMassX(region);
  const margin = (support.maxX - support.minX) * 0.06;
  if (center < support.minX + margin || center > support.maxX - margin) {
    return ["O peso cai para fora do apoio e a peça tende a tombar de lado. Aumente o corte da base ou troque a letra."];
  }
  return [];
}

// ---- Estampa ----

export const PATTERN_DEFAULTS: Params = { pattern: "none", patternScale: 1, patternHeight: 0.4, patternTile: "", colorP: "#D4AF37" };

export const patterned = (params: Params) => params.pattern !== "none";

export const patternGroup = (extra: Field[] = []): StudioModel["groups"][number] => ({
  label: "Estampa",
  open: true,
  fields: [
    { kind: "pattern", key: "pattern", label: "Estampa da frente" },
    { kind: "mm", key: "patternScale", label: "Tamanho dos motivos", range: [0.5, 2.5, 0.1], unit: "×", when: patterned },
    { kind: "color", key: "colorP", label: "Cor da estampa", hint: "Só a estampa.", when: patterned },
    ...extra,
  ],
});

export const patternHeightField: Field = {
  kind: "mm",
  key: "patternHeight",
  label: "Altura da estampa",
  hint: "Duas camadas de 0,2 mm já dão cor cheia.",
  range: [0.2, 2, 0.1],
  when: patterned,
};

/**
 * A estampa escolhida, dentro da região e longe do que há por cima dela. O respiro em volta do
 * desenho cresce com a peça: é ele que mantém o nome legível.
 */
export function patternRegion(region: Poly[], params: Params, avoid: Poly[] = []): Poly[] {
  const bounds = boundsOf(region);
  if (!bounds || !patterned(params)) return [];
  const gap = Math.min(2.4, Math.max(1, (bounds.maxX - bounds.minX) * 0.016));
  return patternIn(region, bounds, String(params.pattern) as PatternKind, num(params, "patternScale"), String(params.patternTile ?? ""), avoid.length ? offset(avoid, gap) : []);
}

/**
 * Acrescenta a um modelo a estampa e o filete de borda. Os dois vão sobre a face de cima da cor
 * `face`, no que não estiver coberto por outra fatia, então servem a qualquer modelo de relevo.
 */
export function decorate(
  model: StudioModel,
  options: {
    face: "a" | "b";
    /** Altura da face, quando não é a mais alta dessa cor (o fundo de uma bandeja). */
    at?: (params: Params) => number;
    /** Fica dentro do formato: não desce para o pé, que precisa entrar na base. */
    insideFormat?: boolean;
    /** Oferece o filete em volta. Só para modelos com formato. */
    frame?: boolean;
  },
): StudioModel {
  const colorGroup = model.groups.findIndex((group) => group.label === "Cores");
  const group = patternGroup([
    patternHeightField,
    ...(options.frame ? [{ kind: "toggle", key: "frame", label: "Filete na borda", hint: "Um contorno fino na cor do desenho." } as Field] : []),
  ]);
  return {
    ...model,
    styled: true,
    patternOn: options.face,
    defaults: { ...model.defaults, ...PATTERN_DEFAULTS, ...(options.frame ? { frame: true } : {}) },
    groups: [...model.groups.slice(0, colorGroup), group, ...model.groups.slice(colorGroup)],
    build(design, params) {
      const built = model.build(design, params);
      const main = built?.objects[0];
      if (!built || !main) return built;
      const hosts = main.slabs.filter((slab) => slab.color === options.face);
      const top = options.at ? options.at(params) : Math.max(...hosts.map((slab) => slab.z1));
      let face = hosts.filter((slab) => Math.abs(slab.z1 - top) < 0.001).flatMap((slab) => slab.region);
      if (options.insideFormat) face = intersect(face, formatOutline(design));
      const above = main.slabs.filter((slab) => slab.z1 > top + 0.001);
      let covered = above.flatMap((slab) => slab.region);
      const extra: Slab[] = [];
      if (options.frame && on(params, "frame")) {
        const ring = subtract(offset(face, -1.2), offset(face, -2.2));
        const height = Math.max(0.6, ...above.filter((slab) => slab.color === "b").map((slab) => slab.z1 - top));
        const line = subtract(ring, offset(covered, 0.8));
        extra.push({ part: "Filete", color: "b", region: line, z0: top, z1: top + height });
        covered = unite(covered, line);
      }
      // Motivo que encosta no nome sai inteiro; no filete e no aro ele é cortado, como na beira.
      const drawn = offset(designRegion(design), design.border.enabled ? design.border.width : 0);
      const inside = offset(face, options.frame && on(params, "frame") ? -2.2 : -0.6);
      extra.push({
        part: "Estampa",
        color: "p",
        region: patternRegion(subtract(inside, offset(covered, 0.8)), params, intersect(covered, drawn)),
        z0: top,
        z1: top + num(params, "patternHeight"),
      });
      return { ...built, objects: [{ ...main, slabs: [...main.slabs, ...clean(extra)] }, ...built.objects.slice(1)] };
    },
  };
}
