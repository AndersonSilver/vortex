/**
 * Quanto a peça gasta de filamento e de tempo, sem abrir o fatiador. A conta mede as malhas que vão
 * para o arquivo: casca, miolo, camadas e trocas de cor. Os pesos de `FIT` foram tirados do próprio
 * Bambu Studio, fatiando a peça de abertura de todos os modelos do estúdio na A1 mini.
 */

import { purge, type MaterialKey, type Packing } from "../lib/bambu-project";
import type { MfObject, MfPart } from "../lib/three-mf";

export const DENSITY: Record<MaterialKey, number> = { petg: 1.25, pla: 1.26, "pla-matte": 1.31 };
const LAYER = 0.2;
/** Paredes, topo e fundo cheios do perfil "0.20mm Standard", em mm. */
export const SHELL = { side: 0.87, up: 1, down: 0.6 };
const INFILL = 0.15;
/** Quanto do miolo cada recheio enche, tirado do Bambu Studio com a mesma caneca. */
const CORES = { light: 0.015, firm: 0.072 };
/** Gramas por grama calculada, e segundos por mm³, camada, visita, troca, mm² e placa. */
const FIT = {
  grams: { shell: 0.98, infill: 1.11, purged: 0.95, support: 1.17, plate: 0.7 },
  seconds: { shell: 0.0994, infill: 0.077, layer: 3.23, visit: 0.914, change: 118, support: 0.36, steep: 0.39, plate: 613 },
};
/** O PETG imprime mais devagar que o PLA, com que a conta foi tirada. */
const PACE: Record<MaterialKey, number> = { petg: 1.12, pla: 1, "pla-matte": 1 };

export interface PlateEstimate {
  /** Volume depositado na casca e no miolo, em mm³. */
  shell: number;
  infill: number;
  /** Área pendurada (mais de 30° além da vertical), em mm²: ali o bico anda devagar. */
  steep: number;
  layers: number;
  /** Trocas de cor e o que elas jogam fora, em mm³. */
  changes: number;
  purged: number;
  /** Ilhas de deslocamento: quantas partes diferentes a placa tem em cada camada, somadas. */
  visits: number;
  support: number;
  /** Tempo a mais da peça maciça em camada fina, em mm³: a mesma linha leva o mesmo tempo com menos plástico. */
  slow: number;
}

export interface Estimate {
  grams: number;
  /** Do total, o que vira purga e torre na troca de cor. */
  wasted: number;
  hours: number;
  /** Do total, o que se gasta só trocando de cor. */
  changing: number;
  changes: number;
  plates: number;
}

/** Medidas de uma parte: volume, área por direção e em que camadas ela aparece. */
function measure({ vertices, triangles }: MfPart, layer: number) {
  let [volume, shell, steep, down] = [0, 0, 0, 0];
  // Faces deitadas, por altura: onde uma fatia assenta na outra não há topo nem fundo de verdade.
  const ups = new Map<number, number>();
  const downs = new Map<number, number>();
  let top = 0;
  for (let i = 2; i < vertices.length; i += 3) top = Math.max(top, vertices[i]);
  const steps = new Int32Array(Math.ceil(top / layer) + 2);
  for (let i = 0; i < triangles.length; i += 3) {
    const [a, b, c] = [triangles[i] * 3, triangles[i + 1] * 3, triangles[i + 2] * 3];
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = [vertices[a], vertices[a + 1], vertices[a + 2], vertices[b], vertices[b + 1], vertices[b + 2], vertices[c], vertices[c + 1], vertices[c + 2]];
    const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay);
    const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    const nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    volume += ax * nx + ay * ny + az * nz;
    // A malha é fechada: a camada tem material se algum triângulo cruza a altura dela.
    const from = Math.max(0, Math.ceil(Math.min(az, bz, cz) / layer - 0.5));
    const to = Math.floor(Math.max(az, bz, cz) / layer - 0.5);
    if (to >= from) {
      steps[from]++;
      steps[to + 1]--;
    }
    const double = Math.hypot(nx, ny, nz);
    const flat = Math.abs(nz) / 2;
    if (flat * 2 > double * 0.999) {
      const level = Math.round(az * 50);
      (nz > 0 ? ups : downs).set(level, ((nz > 0 ? ups : downs).get(level) ?? 0) + flat);
      if (nz < 0) down += flat;
      continue;
    }
    const upright = Math.hypot(nx, ny) / 2;
    // Na rampa, a parede de lado e a tampa de cima ocupam o mesmo lugar: vale a mais grossa.
    shell += Math.max(upright * SHELL.side, flat * (nz > 0 ? SHELL.up : SHELL.down));
    const onBed = Math.max(az, bz, cz) < layer;
    if (nz < -double * 0.5 && !onBed) steep += double / 2;
    if (nz < -double * 0.7) down += double / 2;
  }
  const present: boolean[] = [];
  for (let i = 0, open = 0; i < steps.length; i++) present.push((open += steps[i]) > 0);
  return { volume: Math.abs(volume) / 6, shell, steep, down, ups, downs, present };
}

export interface Skin {
  volume: number;
  shell: number;
  /** Área que fica no ar, a mais de 45 graus. */
  overhang: number;
}
/** Mede a peça olhando por dentro dela. Só as ferramentas da Oficina usam: `FIT` foi tirado da conta face por face. */
export type SkinOf = (vertices: ArrayLike<number>, triangles: ArrayLike<number>, shell: typeof SHELL) => Skin;

export function platesWork(objects: MfObject[], packing: Packing, infill = INFILL, look?: SkinOf): PlateEstimate[] {
  // Peças iguais usam a mesma malha: mede uma vez só.
  const seen = new Map<MfPart["vertices"], Skin>();
  const lookAt = ({ vertices, triangles }: MfPart) => {
    if (!look) return null;
    if (!seen.has(vertices)) seen.set(vertices, look(vertices, triangles, SHELL));
    return seen.get(vertices)!;
  };
  return packing.plates.map((plate) => {
    const work: PlateEstimate = { shell: 0, infill: 0, steep: 0, layers: 0, changes: 0, purged: 0, visits: 0, support: 0, slow: 0 };
    const colorsAt: Set<string>[] = [];
    for (const { item } of plate.placements) {
      const object = objects[item];
      const layer = object.print?.layerHeight ?? LAYER;
      const measured = object.parts.map((part) => measure(part, layer));
      const total = (key: "ups" | "downs", level: number) => measured.reduce((sum, one, index) => sum + (object.parts[index].hole ? 0 : (one[key].get(level) ?? 0)), 0);
      for (const [index, part] of object.parts.entries()) {
        const { down, ups, downs, present } = measured[index];
        let { volume, shell: skin, steep } = measured[index];
        for (const [level, area] of ups) skin += SHELL.up * area * Math.max(0, 1 - total("downs", level) / total("ups", level));
        for (const [level, area] of downs) skin += SHELL.down * area * Math.max(0, 1 - total("ups", level) / total("downs", level));
        const looked = lookAt(part);
        if (looked) [volume, skin, steep] = [looked.volume, looked.shell, looked.overhang];
        const sign = part.hole ? -1 : 1;
        const shell = object.print?.solid ? volume : Math.min(volume, skin);
        work.shell += sign * (part.hole ? volume : shell);
        if (object.print?.solid && layer < LAYER) work.slow += sign * volume * (LAYER / layer - 1);
        if (part.hole) continue;
        work.infill += (volume - shell) * (object.print?.core ? CORES[object.print.core] : infill);
        work.steep += steep;
        if (object.support) work.support += down;
        present.forEach((there, step) => {
          if (!there) return;
          (colorsAt[step] ??= new Set()).add(part.colorHex.toUpperCase());
          work.visits++;
        });
      }
    }
    work.layers = colorsAt.length;
    // Em cada camada o fatiador começa pela cor que já está no bico e deixa por último uma que siga na próxima.
    let nozzle = "";
    colorsAt.forEach((colors, index) => {
      const next = colorsAt[index + 1];
      const queue = [...colors].sort((one, other) => Number(other === nozzle) - Number(one === nozzle) || Number(next?.has(one) ?? false) - Number(next?.has(other) ?? false));
      for (const color of queue) {
        if (nozzle && color !== nozzle) {
          work.changes++;
          work.purged += purge(nozzle, color);
        }
        nozzle = color;
      }
    });
    return work;
  });
}

/** Na conferência com o fatiador, o peso erra uns 5% e o tempo uns 10%; em peça cheia de detalhe, até 30%. */
export function estimate(objects: MfObject[], packing: Packing, material: MaterialKey, infill = INFILL, look?: SkinOf): Estimate {
  const density = DENSITY[material] / 1000;
  const { grams: g, seconds: s } = FIT;
  const total: Estimate = { grams: 0, wasted: 0, hours: 0, changing: 0, changes: 0, plates: packing.plates.length };
  for (const work of platesWork(objects, packing, infill, look)) {
    const wasted = work.purged * density * g.purged;
    const changing = (work.changes * s.change * PACE[material]) / 3600;
    const printing = (work.shell + work.slow) * s.shell + work.infill * s.infill + work.layers * s.layer + work.visits * s.visit + work.support * s.support + work.steep * s.steep + s.plate;
    total.grams += (work.shell * g.shell + work.infill * g.infill + work.support * g.support) * density + g.plate + wasted;
    total.wasted += wasted;
    total.hours += (printing * PACE[material]) / 3600 + changing;
    total.changing += changing;
    total.changes += work.changes;
  }
  return total;
}
