/**
 * O que faz o Bambu Studio abrir o .3mf como projeto pronto, sem perguntar cor nem filamento:
 * impressora, perfis, um filamento por cor e a posição de cada peça nas placas.
 *
 * Só vão os nomes dos perfis e o que é nosso (cores, placas, torre). O Bambu Studio completa o
 * resto com os perfis de sistema que estão instalados nele.
 */

/** Versão do formato que este arquivo segue. Mais nova que o programa instalado gera aviso. */
export const BAMBU_VERSION = "02.05.00.66";

interface Printer {
  model: string;
  printerPreset: string;
  processPreset: string;
  height: number;
}

/** A mesa escolhida no editor define a impressora. */
const PRINTERS: Record<number, Printer> = {
  180: { model: "Bambu Lab A1 mini", printerPreset: "Bambu Lab A1 mini 0.4 nozzle", processPreset: "0.20mm Standard @BBL A1M", height: 180 },
  256: { model: "Bambu Lab A1", printerPreset: "Bambu Lab A1 0.4 nozzle", processPreset: "0.20mm Standard @BBL A1", height: 256 },
};

export type MaterialKey = "petg" | "pla" | "pla-matte";

export const MATERIALS: Record<MaterialKey, { label: string; type: string; id: string; presets: Record<number, string> }> = {
  petg: {
    label: "PETG Basic",
    type: "PETG",
    id: "GFG00",
    presets: { 180: "Bambu PETG Basic @BBL A1M 0.4 nozzle", 256: "Bambu PETG Basic @BBL A1" },
  },
  pla: { label: "PLA Basic", type: "PLA", id: "GFA00", presets: { 180: "Bambu PLA Basic @BBL A1M", 256: "Bambu PLA Basic @BBL A1" } },
  "pla-matte": {
    label: "PLA Matte",
    type: "PLA",
    id: "GFA01",
    presets: { 180: "Bambu PLA Matte @BBL A1M", 256: "Bambu PLA Matte @BBL A1" },
  },
};

export interface Placement {
  /** Canto inferior esquerdo da peça, em mm, dentro da placa. */
  x: number;
  y: number;
  item: number;
}

export interface Plate {
  placements: Placement[];
  /** Canto da torre de limpeza, usada quando a placa tem mais de uma cor. */
  tower: [number, number];
}

const GAP = 8;
/** Espaço reservado para a torre de limpeza, com a aba. */
const TOWER = 46;
/** O fatiador faz a torre quadrada e aumenta o lado com as trocas de cor da camada: 45 mm³ por troca, em 0,2 mm. */
const towerSide = (colors: number) => Math.max(TOWER, Math.ceil(Math.sqrt((colors - 1) * 225) + 13));

export interface Size {
  width: number;
  depth: number;
  colors: string[];
  /** Altura de camada própria. A torre de limpeza exige a mesma em toda a placa. */
  layer?: number;
  /** Só divide placa com quem tem a mesma. */
  tray?: string;
  /** Dispensa a torre de limpeza. */
  bare?: boolean;
  /** A peça ocupa algum ponto deste retângulo? Medidas a partir do canto dela. */
  touches: (minX: number, minY: number, maxX: number, maxY: number) => boolean;
}

/** Peças em fileiras a partir de (0, 0). Nulo quando passam da mesa. */
function shelves(sizes: Size[], items: number[], bed: number): { placements: Placement[]; width: number; depth: number } | null {
  const placements: Placement[] = [];
  let [x, y, row, width] = [0, 0, 0, 0];
  for (const item of items) {
    const size = sizes[item];
    if (x > 0 && x + size.width > bed) {
      y += row + GAP;
      [x, row] = [0, 0];
    }
    if (x + size.width > bed || y + size.depth > bed) return null;
    placements.push({ x, y, item });
    width = Math.max(width, x + size.width);
    row = Math.max(row, size.depth);
    x += size.width + GAP;
  }
  return { placements, width, depth: y + row };
}

/** Acha lugar livre para a torre, tentando as peças no centro da mesa e depois encostadas num lado. */
function arrange(sizes: Size[], items: number[], bed: number): Plate | null {
  const packed = shelves(sizes, items, bed);
  if (!packed) return null;
  const [freeX, freeY] = [bed - packed.width, bed - packed.depth];
  const colors = new Set(items.flatMap((item) => sizes[item].colors)).size;
  // Sem torre não há o que reservar para ela.
  const oneColor = colors === 1 || items.every((item) => sizes[item].bare);
  const side = towerSide(colors);
  const edge = (free: number) => Math.min(4, free / 2);
  const corners = [
    [freeX / 2, freeY / 2],
    [freeX / 2, edge(freeY)],
    [freeX - edge(freeX), freeY / 2],
    [freeX - edge(freeX), edge(freeY)],
    [freeX - edge(freeX), freeY - edge(freeY)],
  ];
  // Primeiro, a torre longe do retângulo da peça. Só depois numa reentrância dela, que faz o Bambu avisar.
  for (const [dx, dy, notch] of [...corners.map(([x, y]) => [x, y, 0]), ...corners.map(([x, y]) => [x, y, 1])]) {
    const placements = packed.placements.map((place) => ({ ...place, x: place.x + dx, y: place.y + dy }));
    // Placa de uma cor só não tem torre.
    if (oneColor) return { placements, tower: [4, bed - TOWER] };
    for (let y = bed - side - 4; y >= 4; y -= 4) {
      for (let x = 4; x <= bed - side - 4; x += 4) {
        const clear = placements.every(
          (place) =>
            x + side <= place.x ||
            x >= place.x + sizes[place.item].width + 4 ||
            y + side <= place.y ||
            y >= place.y + sizes[place.item].depth + 4 ||
            (notch === 1 && !sizes[place.item].touches(x - place.x - 4, y - place.y - 4, x + side - place.x, y + side - place.y)),
        );
        if (clear) return { placements, tower: [x + 5, y + 5] };
      }
    }
  }
  return null;
}

export interface Packing {
  plates: Plate[];
  /** Todas as peças cabem na mesa? */
  fits: boolean;
  /** Há lugar para a torre de limpeza em toda placa com mais de uma cor? */
  tower: boolean;
  /** A torre vai desligada de propósito: ela subiria com a peça inteira por causa de duas ou três trocas. */
  bare: boolean;
}

/** Distribui as peças em quantas placas precisar, com lugar para a torre de limpeza onde houver troca de cor. */
export function packPlates(sizes: Size[], bed: number): Packing {
  const plates: Plate[] = [];
  let current: number[] = [];
  let [fits, tower] = [true, true];
  sizes.forEach((size, item) => {
    const together = current.length > 0 && sizes[current[0]].layer === size.layer && sizes[current[0]].tray === size.tray ? arrange(sizes, [...current, item], bed) : null;
    if (together) {
      current.push(item);
      plates[plates.length - 1] = together;
      return;
    }
    current = [item];
    const alone = arrange(sizes, current, bed);
    if (!alone) tower = false;
    if (size.width > bed || size.depth > bed) fits = false;
    plates.push(
      alone ?? { placements: [{ x: (bed - size.width) / 2, y: (bed - size.depth) / 2, item }], tower: [4, bed - TOWER] },
    );
  });
  return { plates, fits, tower, bare: sizes.some((size) => size.bare) };
}

/** Onde cada placa começa no espaço do Bambu Studio: em grade, com um quinto da mesa entre elas. */
export function plateOrigin(index: number, count: number, bed: number): [number, number] {
  const columns = Math.ceil(Math.sqrt(count));
  return [(index % columns) * bed * 1.2, -Math.floor(index / columns) * bed * 1.2];
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Purga, em mm³, de uma cor para outra. Do escuro para o claro gasta mais, senão a cor mancha. */
export function purge(from: string, to: string): number {
  return from === to ? 0 : Math.round(160 + 300 * Math.sqrt(Math.max(0, luminance(to) - luminance(from))));
}

/** `process`: ajustes de impressão que fogem do perfil, no nome que o Bambu Studio usa. */
export function projectSettings(colors: string[], { plates, tower: room, bare }: Packing, bed: number, material: MaterialKey, process: Record<string, string> = {}): string {
  const printer = PRINTERS[bed] ?? PRINTERS[256];
  const filament = MATERIALS[material];
  const each = (value: string) => colors.map(() => value);
  const tower = room && !bare;
  return JSON.stringify(
    {
      from: "project",
      name: "project_settings",
      version: BAMBU_VERSION,
      printer_model: printer.model,
      printer_variant: "0.4",
      printer_settings_id: printer.printerPreset,
      print_settings_id: printer.processPreset,
      filament_settings_id: each(filament.presets[bed] ?? filament.presets[256]),
      filament_ids: each(filament.id),
      filament_type: each(filament.type),
      filament_colour: colors,
      filament_diameter: each("1.75"),
      filament_is_support: each("0"),
      nozzle_diameter: ["0.4"],
      printable_area: ["0x0", `${bed}x0`, `${bed}x${bed}`, `0x${bed}`],
      printable_height: String(printer.height),
      curr_bed_type: "Textured PEI Plate",
      layer_height: "0.2",
      // Sem lugar livre, a torre cairia em cima da peça e o fatiador recusaria a placa.
      enable_prime_tower: tower ? "1" : "0",
      ...process,
      // O Bambu Studio volta ao valor do perfil tudo que não estiver declarado aqui como diferente:
      // primeiro o processo, depois cada filamento e, por último, a impressora.
      different_settings_to_system: [[...(tower ? [] : ["enable_prime_tower"]), ...Object.keys(process)].join(";"), ...each(""), ""],
      wipe_tower_x: plates.map((plate) => String(plate.tower[0])),
      wipe_tower_y: plates.map((plate) => String(plate.tower[1])),
      flush_volumes_matrix: colors.flatMap((from) => colors.map((to) => String(purge(from, to)))),
      flush_volumes_vector: colors.flatMap(() => ["140", "140"]),
      flush_multiplier: ["1"],
    },
    null,
    2,
  );
}
