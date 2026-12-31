/** Foto que acende: a versão simples e grátis da litofania. Molduras, caixas de luz e luminárias são modelos do estúdio. */
import { rr, sheet } from "../bits";
import { rect, subtract, type Poly } from "../geometry";
import { curvedSheet, flatSheet, RIM, type Sheet } from "../litho";
import type { PrintItem } from "../mesh";
import type { Params, Slab } from "../model-kit";
import type { Shell } from "../mug";
import { toneOf } from "../photo";
import { has, hexOr, record, size } from "./kit";

export const GLOW_RATIOS = { "1:1": 1, "4:3": 4 / 3, "3:4": 3 / 4, "16:9": 16 / 9 } as const;
export type GlowRatio = keyof typeof GLOW_RATIOS;

export interface Glow {
  /** A foto e o ajuste dela, com os nomes que o `photo.ts` lê. */
  photo: Params;
  form: "flat" | "curved";
  ratio: GlowRatio;
  /** Lado maior, em mm. */
  size: number;
  thick: number;
  stand: string;
}
export const GLOW_RANGE = { size: [50, 110], thick: [2.2, 3.6] } as const;
export const GLOW_START: Glow = {
  photo: { photo: "", photoX: 0.5, photoY: 0.5, photoZoom: 1, bright: 0, contrast: 10, sharp: 40, negative: false },
  form: "curved",
  ratio: "1:1",
  size: 90,
  thick: 3,
  stand: "#34363D",
};
const WHITE = "#F7F4EC";
const THIN = 0.8;
/** Quanto a placa plana entra no pé. */
const SUNK = 5;
const BORDER = 3;
/** Arco da folha curva. */
const TURN = (100 * Math.PI) / 180;

/** Largura e altura da foto. */
export function glowSize({ ratio, size: side }: Glow): [number, number] {
  const aspect = GLOW_RATIOS[ratio];
  return aspect >= 1 ? [side, side / aspect] : [side * aspect, side];
}
/** O quadro que a foto preenche, para enquadrar. */
export function glowFrame(glow: Glow): Poly[] {
  const [w, h] = glowSize(glow);
  return [rect(-w / 2, -h / 2, w / 2, h / 2)];
}

export function glowItems(glow: Glow, lit = false): PrintItem[] {
  const [w, h] = glowSize(glow);
  const sheetOf = (fine: boolean): Sheet => ({ tone: toneOf(glow.photo, w / h), thin: THIN, thick: glow.thick, lit: lit && !fine, cell: Math.max(fine ? 0.35 : 0.55, Math.sqrt((w * h) / (fine ? 105_000 : 52_000))) });
  const photo = (make: (fine: boolean) => Shell): Slab[] => [{ part: "Foto", color: WHITE, region: [], z0: 0, z1: 1, shell: make }];
  const print = { layerHeight: 0.12, solid: true, brim: true };
  const params = {};
  if (glow.form === "curved") {
    const [wide, tall] = [w + RIM * 2, h + RIM * 2];
    return [{ title: "Foto que acende", params, built: { objects: [{ name: "Foto", print, lay: { y: 0, z: 0 }, slabs: photo((fine) => curvedSheet(wide, tall, wide / TURN, TURN / 2, sheetOf(fine))) }], warnings: [], ground: 0 } }];
  }
  const [wide, tall] = [w + BORDER * 2, h + BORDER * 2 + SUNK];
  // A foto começa acima do que fica escondido no pé.
  const plate = rr(wide, tall, 2, 0, tall / 2);
  const window = [rect(-w / 2, SUNK + BORDER, w / 2, SUNK + BORDER + h)];
  const [long, deep, high] = [wide * 0.62, 26, 3 + SUNK];
  const foot = rr(long, deep, 4);
  const slot = [rect(-long, -(glow.thick + 0.35) / 2, long, (glow.thick + 0.35) / 2)];
  const color = glow.stand as `#${string}`;
  const block = subtract(foot, slot);
  return [
    { title: "Foto que acende", params, built: { objects: [{ name: "Foto", print, lay: { y: 3, z: glow.thick / 2 }, slabs: photo((fine) => flatSheet(plate, window, sheetOf(fine))) }], warnings: [], ground: 0 } },
    { title: "Pé da foto", params, built: { objects: [{ name: "Pé", lay: { y: 0, z: 0 }, slabs: [...sheet("Pé", color, foot, 0, 3, { edge: 0 }), ...sheet("Pé", color, block, 3, high, { foot: false })] }], warnings: [], ground: 0 } },
  ];
}

export function readGlow(raw: unknown): Glow | null {
  const from = record(raw);
  const photo = record(from.photo);
  const text = typeof photo.photo === "string" ? photo.photo : "";
  // "largura|altura|tons em base64". Vazio é a paisagem de abertura.
  if (text) {
    const match = /^(\d{1,3})\|(\d{1,3})\|([A-Za-z0-9+/]+=*)$/.exec(text);
    if (!match || Math.abs(match[3].length * 0.75 - Number(match[1]) * Number(match[2])) > 4) return null;
  }
  return {
    photo: {
      photo: text,
      photoX: size(photo.photoX, 0, 1, 0.5),
      photoY: size(photo.photoY, 0, 1, 0.5),
      photoZoom: size(photo.photoZoom, 1, 4, 1),
      bright: size(photo.bright, -40, 40, 0),
      contrast: size(photo.contrast, -40, 80, 10),
      sharp: size(photo.sharp, 0, 100, 40),
      negative: photo.negative === true,
    },
    form: from.form === "flat" ? "flat" : "curved",
    ratio: has(GLOW_RATIOS, from.ratio) ? (from.ratio as GlowRatio) : "1:1",
    size: size(from.size, ...GLOW_RANGE.size, 90),
    thick: size(from.thick, ...GLOW_RANGE.thick, 3),
    stand: hexOr(from.stand, GLOW_START.stand),
  };
}
