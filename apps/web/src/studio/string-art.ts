/**
 * Modelo "moldura com fios": o formato vira uma moldura, fios verticais atravessam o vão e o
 * desenho fica apoiado sobre eles. Aqui tudo ainda é 2D com altura: cada fatia é uma região da
 * mesa e o intervalo de altura que ela ocupa. Quem transforma em malha é o mesh.ts.
 *
 * A peça é pensada para imprimir deitada, de frente para cima: os fios saem nas primeiras
 * camadas, direto na mesa, e a moldura e o desenho sobem por cima deles. Assim os fios ficam
 * soldados em tudo que cruzam, sem ponte nem suporte.
 */
import { designRegion, formatOutline, type Design } from "./design";
import { area, boundsOf, intersect, offset, rect, subtract, union, unite, type Poly } from "./geometry";

export interface StringArtParams {
  /** Largura da moldura vista de frente. */
  frameWidth: number;
  /** Espessura da moldura (o quanto ela sai da mesa de impressão). */
  frameDepth: number;
  /** Espessura total do desenho, da mesa até o topo das letras. */
  designDepth: number;
  /** Quanto do topo do desenho sai na cor do fio; o resto, por baixo, sai na cor da moldura. */
  topColorDepth: number;
  /** Distância entre um fio e o próximo, de centro a centro. */
  stringSpacing: number;
  /** Largura de cada fio. Dois filetes de bico 0,4 dão 0,8. */
  stringWidth: number;
  /** Altura dos fios, a partir da mesa. */
  stringHeight: number;
  /** Com base, a moldura ganha um pé e o arquivo leva uma base separada com encaixe. */
  withBase: boolean;
  /** Profundidade da base, da frente para trás. */
  baseDepth: number;
  frameColor: string;
  stringColor: string;
}

export const DEFAULT_PARAMS: StringArtParams = {
  frameWidth: 8,
  frameDepth: 8,
  designDepth: 8,
  topColorDepth: 2,
  stringSpacing: 5,
  stringWidth: 0.8,
  stringHeight: 1,
  withBase: true,
  baseDepth: 40,
  frameColor: "#7B3FE4",
  stringColor: "#F4F4F2",
};

/** Limites de cada ajuste, em mm: [mínimo, máximo, passo]. */
export const PARAM_RANGES = {
  frameWidth: [4, 16, 0.5],
  frameDepth: [4, 20, 0.5],
  designDepth: [2, 20, 0.5],
  topColorDepth: [0.2, 5, 0.2],
  stringSpacing: [3, 10, 0.5],
  stringWidth: [0.4, 1.6, 0.1],
  stringHeight: [0.4, 2, 0.2],
  baseDepth: [25, 70, 1],
} satisfies Partial<Record<keyof StringArtParams, [number, number, number]>>;

export type ColorRole = "frame" | "string";

/** Uma fatia da peça: a região vista de cima e de que altura a que altura ela vai. */
export interface Slab {
  /** Nome da parte no fatiador. Fatias de mesmo nome formam uma parte só. */
  part: string;
  color: ColorRole;
  region: Poly[];
  z0: number;
  z1: number;
}

/** Medidas do encaixe do pé na base. */
const TENON_HEIGHT = 5;
const BASE_HEIGHT = 10;
const SLOT_CLEARANCE = 0.3;
/** Quanto os fios e a borda do desenho entram na moldura para ficarem presos nela. */
const ANCHOR = 1.5;

export interface StringArtModel {
  /** A peça principal, no sistema do desenho: x para a direita, y para cima, z saindo da mesa. */
  piece: Slab[];
  /** A base, no sistema dela: x no comprimento, y na profundidade, z na altura. Vazia sem base. */
  base: Slab[];
  /** Onde a base encaixa: y do fundo do pé na peça. */
  footBottomY: number;
  baseSize: { width: number; depth: number; height: number };
  /** Tamanho da peça principal deitada na mesa, em mm. */
  size: { width: number; height: number; depth: number };
  /** Pedaços do desenho que nenhum fio cruza: saem soltos da impressão. */
  looseParts: number;
  /** O desenho, depois de cortado pelo vão da moldura. Vazio quando não há desenho. */
  hasDesign: boolean;
}

export function buildStringArt(design: Design, params: StringArtParams): StringArtModel | null {
  const outline = formatOutline(design);
  const bounds = boundsOf(outline);
  if (!bounds) return null;
  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;

  const frameWidth = Math.min(params.frameWidth, width / 4);
  const inner = offset(outline, -frameWidth);
  let frame = subtract(outline, inner);

  // Pé: um trapézio embaixo do formato, que sobe até abraçar a parte de baixo da moldura e
  // termina num trecho reto, o espigão que entra na base.
  let footBottomY = bounds.minY;
  const footHalf = width * 0.3;
  if (params.withBase) {
    footBottomY = bounds.minY - TENON_HEIGHT - 1;
    const top = bounds.minY + height * 0.2;
    const foot: Poly = {
      outer: [
        [-footHalf, footBottomY],
        [footHalf, footBottomY],
        [footHalf, footBottomY + TENON_HEIGHT],
        [footHalf * 0.62, top],
        [-footHalf * 0.62, top],
        [-footHalf, footBottomY + TENON_HEIGHT],
      ],
      holes: [],
    };
    frame = unite(frame, subtract([foot], inner));
  }

  // Fios: faixas verticais, com uma passando pelo centro, cortadas no vão e entrando um pouco
  // na moldura para ancorar.
  const anchor = Math.min(ANCHOR, frameWidth / 2);
  const stringArea = offset(inner, anchor);
  const innerBounds = boundsOf(inner);
  const stripes: Poly[] = [];
  if (innerBounds) {
    const half = params.stringWidth / 2;
    const reach = Math.floor((innerBounds.maxX - half) / params.stringSpacing);
    for (let k = -reach; k <= reach; k++) {
      const x = k * params.stringSpacing;
      stripes.push(rect(x - half, innerBounds.minY - ANCHOR - 1, x + half, innerBounds.maxY + ANCHOR + 1));
    }
  }
  const strings = intersect(stripes, stringArea);
  const sh = params.stringHeight;

  // Desenho: só o que cabe no vão. A borda engorda o desenho e pode entrar na moldura, onde
  // funde com ela (mesma cor).
  const drawn = intersect(designRegion(design), inner);
  const bordered =
    design.border.enabled && design.border.width > 0
      ? intersect(offset(drawn, design.border.width), stringArea)
      : drawn;

  const designDepth = Math.max(params.designDepth, sh + 0.4);
  const colorFloor = Math.max(sh, designDepth - params.topColorDepth);

  const piece: Slab[] = [
    { part: "Fios", color: "string", region: strings, z0: 0, z1: sh },
    // Na altura dos fios a moldura abre caminho para eles; acima, é inteira.
    { part: "Moldura", color: "frame", region: subtract(frame, strings), z0: 0, z1: sh },
    { part: "Moldura", color: "frame", region: frame, z0: sh, z1: Math.max(params.frameDepth, sh + 0.4) },
  ];
  if (drawn.length) {
    if (colorFloor > sh) piece.push({ part: "Borda do desenho", color: "frame", region: bordered, z0: sh, z1: colorFloor });
    piece.push({ part: "Desenho", color: "string", region: drawn, z0: colorFloor, z1: designDepth });
  }

  // Cada pedaço do desenho (já com a borda) precisa de pelo menos um fio por baixo.
  const looseParts = bordered.filter((part) => area(intersect([part], strings)) < 0.05).length;

  // Base separada: uma chapa com um rasgo no meio, onde entra o espigão do pé.
  const baseWidth = footHalf * 2 + 30;
  const base: Slab[] = [];
  if (params.withBase) {
    const plate = [rect(-baseWidth / 2, -params.baseDepth / 2, baseWidth / 2, params.baseDepth / 2)];
    const slotHalfLength = footHalf + SLOT_CLEARANCE;
    const slotHalfWidth = (Math.max(params.frameDepth, sh + 0.4) + SLOT_CLEARANCE) / 2;
    const slot = [rect(-slotHalfLength, -slotHalfWidth, slotHalfLength, slotHalfWidth)];
    base.push(
      { part: "Base", color: "frame", region: plate, z0: 0, z1: BASE_HEIGHT - TENON_HEIGHT },
      { part: "Base", color: "frame", region: subtract(plate, slot), z0: BASE_HEIGHT - TENON_HEIGHT, z1: BASE_HEIGHT },
    );
  }

  const pieceBounds = boundsOf(union(frame))!;
  return {
    piece: piece.filter((slab) => slab.region.length > 0 && slab.z1 > slab.z0),
    base,
    footBottomY,
    baseSize: { width: baseWidth, depth: params.baseDepth, height: BASE_HEIGHT },
    size: {
      width: pieceBounds.maxX - pieceBounds.minX,
      height: pieceBounds.maxY - pieceBounds.minY,
      depth: Math.max(params.frameDepth, designDepth),
    },
    looseParts,
    hasDesign: drawn.length > 0,
  };
}

export { TENON_HEIGHT };
