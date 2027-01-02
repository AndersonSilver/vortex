/** O que as peças de uso diário dividem: chapa com verso escrito, telefone, QR de contato, frente plana em corpo redondo e braço de parede. */
import { designRegion, qrToPolys, type Design } from "./design";
import { boundsOf, intersect, offset, rect, subtract, transform, unite, type Poly } from "./geometry";
import { circle, clean, hexOf, mirror, type BuiltObject, type Params, type Slab, type SlabColor } from "./model-kit";
import { grooves, halves, placed, RAIL, write, type Mark } from "./school-bits";

export const text = (params: Params, key: string) => String(params[key] ?? "").trim();

/** Estica ou encolhe o desenho até encher a caixa, com o centro em (x, y). Nunca passa de `most` vezes o tamanho dele. */
export function filled(design: Design, w: number, h: number, x = 0, y = 0, most = 1.7): Design {
  const box = boundsOf(designRegion(design));
  if (!box) return design;
  const k = Math.min(most, w / (box.maxX - box.minX), h / (box.maxY - box.minY));
  return placed(design, k, x - ((box.minX + box.maxX) / 2) * k, y - ((box.minY + box.maxY) / 2) * k);
}

/** Frase numa linha ou, se ficar maior, em duas. Centrada em (x, y). */
export function phrase(words: string, w: number, h: number, x = 0, y = 0): Poly[] {
  if (!words) return [];
  const one = write(words, w, h * 0.72, x, y);
  const size = boundsOf(one);
  if (!size || size.maxX - size.minX < w * 0.98 || !words.includes(" ")) return one;
  const [top, low] = halves(words);
  const pitch = h * 0.52;
  const two = [...write(top, w, h * 0.4, x, y + pitch / 2), ...write(low, w, h * 0.4, x, y - pitch / 2)];
  const other = boundsOf(two)!;
  return (other.maxY - other.minY) / 2 > size.maxY - size.minY ? two : one;
}

// ---- Chapa ----

/**
 * Chapa com a quina da frente quebrada e o que estiver em `verso` escrito rente nas costas. O verso
 * entra como se lê, de quem olha por trás.
 */
export function slate(part: string, color: SlabColor, region: Poly[], thick: number, verso: Mark[] = [], edge = 0.4): Slab[] {
  const back = verso.map((mark) => ({ ...mark, region: intersect(mirror(mark.region), offset(region, -0.8)) })).filter((mark) => mark.region.length);
  return [
    { part, color, region: subtract(offset(region, -0.3), back.flatMap((mark) => mark.region)), z0: 0, z1: 0.4 },
    ...back.map((mark): Slab => ({ part: mark.part, color: mark.color, region: mark.region, z0: 0, z1: 0.4 })),
    { part, color, region, z0: 0.4, z1: thick - edge },
    ...(edge > 0 ? [{ part, color, region: offset(region, -edge), z0: thick - edge, z1: thick } as Slab] : []),
  ];
}

// ---- Telefone e QR ----

/** O telefone como se escreve aqui. O que não parece telefone fica como veio. */
export function phoneText(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return value;
}
/** Endereço que abre a conversa no WhatsApp. Vazio se o número não tiver DDD. */
export function chatLink(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits.length === 10 || digits.length === 11 ? `https://wa.me/55${digits}` : "";
}

const light = (hex: string) => { const n = parseInt(hex.replace("#", ""), 16); return (((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114) / 255; };
/**
 * QR code numa tinta só: escuro sobre a chapa clara, ou um quadro claro com os quadradinhos vazados
 * quando a chapa é escura. Invertido, muita câmera não lê.
 */
export function qrInk(value: string, side: number, x: number, y: number, params: Params, ink: SlabColor, plate: SlabColor): Poly[] {
  if (!value) return [];
  const code = transform(qrToPolys(value), side, 0, x, y);
  return light(hexOf(plate, params)) >= light(hexOf(ink, params)) ? code : subtract([rect(x - side / 2 - 2, y - side / 2 - 2, x + side / 2 + 2, y + side / 2 + 2)], code);
}
/** O contraste do QR dá para a câmera? */
export const qrContrast = (params: Params, ink: SlabColor, plate: SlabColor) => Math.abs(light(hexOf(plate, params)) - light(hexOf(ink, params))) > 0.38;
export const PALE = "O QR precisa de contraste: deixe uma das duas cores bem clara e a outra bem escura.";

// ---- Frente plana num corpo redondo ----

/**
 * Num cilindro em pé de raio `R`, uma frente plana com trilhos para a placa do nome, de `z0` a `z1`. A
 * barriga nasce da parede em 45 graus. `plate` diz onde o fundo da placa fica e quanto ela pode medir de altura.
 */
export function facade(part: string, color: SlabColor, R: number, wide: number, z0: number, z1: number): { slabs: Slab[]; front: number; floor: number; high: number } {
  const front = -R - 0.4;
  const half = wide / 2 + RAIL.loose + 2.2;
  const hollow = circle((R - 1) * 2);
  const block = subtract([rect(-half, front, half, -R * 0.2)], hollow);
  const shelf = unite(block, [rect(-half, front - RAIL.thick - RAIL.loose, half, front + 0.2)]);
  const far = Math.hypot(half, R + 0.4 + RAIL.thick + RAIL.loose) - R;
  const steps = Math.ceil(far / 0.5);
  const floor = z0 + far + 1.2;
  return {
    front, floor, high: z1 - floor,
    slabs: [
      ...Array.from({ length: steps }, (_, i): Slab => ({ part, color, region: intersect(shelf, circle((R + (far * (i + 1)) / steps) * 2)), z0: z0 + (far * i) / steps, z1: z0 + (far * (i + 1)) / steps })),
      { part, color, region: shelf, z0: z0 + far, z1: floor },
      { part, color, region: unite(block, grooves(wide, front)), z0: floor, z1 },
    ],
  };
}

// ---- Braço de parede ----

/** Peça desenhada de lado (x sai da parede, y sobe), impressa deitada e montada de pé em `x`. */
export const sideways = (name: string, side: Poly[], wide: number, x: number, color: SlabColor, tray?: string): BuiltObject => ({
  name,
  turn: -90,
  shiftX: x + wide / 2,
  tray,
  slabs: clean([
    { part: name, color, region: offset(side, -0.3), z0: 0, z1: 0.4 },
    { part: name, color, region: side, z0: 0.4, z1: wide - 0.4 },
    { part: name, color, region: offset(side, -0.3), z0: wide - 0.4, z1: wide },
  ]),
});

export const HEAT = "Carro fechado passa de 60 °C: imprima em PETG ou ASA. PLA amolece e entorta.";
export const RAINY = "Fica ao sol ou na água: imprima em PETG ou ASA. PLA entorta e racha com o tempo.";

/** Perfil de peça torneada com as quinas vivas: a luz só vira em cima delas. */
export const crisp = (rings: [number, number][]): [number, number][] =>
  rings.flatMap((to, i): [number, number][] => {
    const from = rings[i - 1];
    if (!from) return [to];
    const at = (s: number): [number, number] => [from[0] + (to[0] - from[0]) * s, from[1] + (to[1] - from[1]) * s];
    return [at(0.06), at(0.94), to];
  });
