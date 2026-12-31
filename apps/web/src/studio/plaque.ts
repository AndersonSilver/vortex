/**
 * Base com rasgo em cima e, na frente, uma plaquinha com o nome. A plaquinha imprime deitada, à parte,
 * e entra num nicho: as duas cores dela não custam troca de filamento no resto da base.
 */
import { type Design } from "./design";
import { intersect, offset, rect, subtract, type Poly } from "./geometry";
import { clean, num, paint, patternRegion, type BuiltObject, type Params, type Slab, type SlabColor } from "./model-kit";

/** Quanto a plaquinha entra na base. */
const NICHE = 1.4;

export interface NameBase {
  /** Altura do meio da plaquinha na mesa do editor. */
  y: number;
  /** Altura da plaquinha; sem ela, só a base. */
  band: number;
  height: number;
  /** Metade da largura e o que vai para a frente e para trás do plano da peça. */
  half: number;
  front: number;
  back: number;
  /** O que sai da base numa altura, vista de cima: x para o lado, y para trás. */
  cut: (z: number) => Poly[];
  /** Alturas em que o corte muda. */
  steps: number[];
  colors: { base: SlabColor; plate: SlabColor };
  design: Design;
  params: Params;
  drawn: Poly[];
  corner?: number;
}

export function nameBase({ y, band, height, half, front, back, cut, steps, colors, design, params, drawn, corner = 5 }: NameBase): { objects: BuiltObject[]; flat: Slab[]; used: Poly[] } {
  const ground = y - height / 2;
  const body = offset([rect(-half + corner, -front + corner, half - corner, back - corner)], corner);
  const wide = half - corner - 2;
  const [low, high] = [(height - band) / 2 - 0.15, (height + band) / 2 + 0.15];
  const niche = rect(-wide - 0.15, -front - 1, wide + 0.15, -front + NICHE);
  const levels = [...new Set([0, 0.4, ...(band ? [low, high] : []), ...steps, height - 0.8, height - 0.4, height])].filter((z) => z >= 0 && z <= height).sort((a, b) => a - b);
  const slabs = levels.slice(1).map((z1, i): Slab => {
    const middle = (levels[i] + z1) / 2;
    // Quina de cima quebrada e, na mesa, um recuo contra o pé de elefante.
    const inset = middle > height - 0.4 ? 0.8 : middle > height - 0.8 ? 0.4 : middle < 0.4 ? 0.3 : 0;
    return { part: "Base", color: colors.base, region: subtract(offset(body, -inset), [...cut(middle), ...(band && middle > low && middle < high ? [niche] : [])]), z0: levels[i], z1 };
  });
  const objects: BuiltObject[] = [{ name: "Base", lay: { y: ground, z: 0 }, slabs: clean(slabs) }];
  const flat: Slab[] = [{ part: "Base", color: colors.base, region: [rect(-half, ground, half, ground + height)], z0: 1.4, z1: 2 }];
  if (!band) return { objects, flat, used: [] };

  const plate = offset([rect(-wide + 1, y - band / 2 + 1, wide - 1, y + band / 2 - 1)], 1);
  const inside = offset(plate, -0.8);
  const name = intersect(drawn, inside);
  const print = "pattern" in params ? patternRegion(inside, { ...params, patternScale: num(params, "patternScale") * 0.6 }, name) : [];
  const label = clean([
    { part: "Plaquinha", color: colors.plate, region: plate, z0: 0, z1: 2 },
    { part: "Estampa", color: "p", region: print, z0: 2, z1: 2.4 },
    ...paint("Nome", name, 2, 2.8, design),
  ]);
  objects.push({ name: "Plaquinha", shiftZ: front - NICHE, slabs: label });
  flat.push(...label.map((item) => ({ ...item, z0: item.z0 + 2, z1: item.z1 + 2 })));
  return { objects, flat, used: name };
}
