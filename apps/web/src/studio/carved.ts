/** O que os modelos de peça esculpida (cofrinho, comedouro, suporte de celular) têm em comum. */
import type { Spec, FormKey } from "./forms";
import { volumeOf } from "./forms";
import { TAU, type P3 } from "./field";
import type { Poly } from "./geometry";
import type { Slab, SlabColor } from "./model-kit";
import { stitch } from "./mug";
import { sculpture, type Order, type Sculpture } from "./sculptor";
import type { Bend } from "./relief";
import { contours, SKINS } from "./skins";

/** As texturas de parede, na forma em que o seletor de textura pede. */
export const SKIN_OPTIONS = Object.entries(SKINS as Record<string, { label: string; relief: (x: number, z: number) => number }>).map(([key, { label, relief }]) => ({ key, label, relief }));

const sliced = (part: string, color: SlabColor, piece: Sculpture): Slab => ({
  part,
  color,
  region: [],
  z0: 0,
  z1: 1,
  shell: (fine) => (fine ? piece.exact() : piece.shown()),
  ready: piece.ready,
  pending: piece.pending,
  order: piece.order,
});

/** Uma parte da peça, já na posição de imprimir. `pieces` guarda pedaços soltos, como os dois olhos. */
export const carved = (part: string, color: SlabColor, key: FormKey, spec: Spec, more: { cell?: number; storeys?: number; pieces?: boolean; fine?: number } = {}): Slab => sliced(part, color, sculpture({ kind: "form", key, spec, ...more }));

/** Marca curta de um desenho: é o que diz se o relevo guardado ainda serve. */
const mark = (region: Poly[]) => {
  let hash = 7;
  for (const { outer, holes } of region) for (const ring of [outer, ...holes]) for (const [x, y] of ring) hash = (Math.imul(hash, 31) + Math.round(x * 50) * 7 + Math.round(y * 50)) | 0;
  return `#${region.length}:${hash}`;
};
/** Desenho em relevo na frente da peça, acompanhando a curva dela. `region` tem a altura contada da mesa. Com `bend`, ele corre em volta da peça. */
export const embossed = (part: string, color: SlabColor, key: FormKey, spec: Spec, region: Poly[], height: number, bend?: Bend): Slab => {
  const order: Order = { kind: "relief", key, spec, scale: 1, region, height, slot: part, ...(bend && { bend }) };
  return sliced(part, color, sculpture(order, mark(region)));
};

const fronts = new Map<string, Poly[]>();
/** O contorno de uma parte vista de frente, para a miniatura e a mesa do editor. */
export function frontOf(key: FormKey, spec: Spec, cell = 1.6): Poly[] {
  const id = key + JSON.stringify(spec);
  const ready = fronts.get(id);
  if (ready) return ready;
  const { field, box } = volumeOf({ kind: "form", key, spec });
  const value = (x: number, z: number) => {
    let near = Infinity;
    for (let y = box.y[0]; y < box.y[1]; ) {
      const d = field(x, y, z);
      near = Math.min(near, d);
      if (near < -1) break;
      y += Math.max(0.7, Math.abs(d) * 0.9);
    }
    return -near;
  };
  const made = contours(value, [box.x[0] - 2, box.x[1] + 2], [box.z[0] - 2 * cell, box.z[1] + 2], cell);
  if (fronts.size > 60) fronts.delete(fronts.keys().next().value!);
  fronts.set(id, made);
  return made;
}

/** Peça de torno só para a tela, como o pote de inox. `section` é a volta fechada da parede: [raio, altura]. */
export function turned(section: [number, number][], steps = 96) {
  return stitch(
    Array.from({ length: steps }, (_, i) => section.map(([r, z]): P3 => [Math.sin((i / steps) * TAU) * r, Math.cos((i / steps) * TAU) * r, z])),
    true,
  );
}
