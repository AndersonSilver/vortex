/** Quanto filamento ainda há num rolo, pelo peso ou pela medida. */
import { has, record, words } from "./kit";

/** g/cm³, dos perfis genéricos de cada material. */
export const DENSITIES: Record<string, number> = { PLA: 1.24, PETG: 1.27, ABS: 1.04, ASA: 1.07, TPU: 1.21 };
/** Filamento de 1,75 mm, em cm³ por metro. */
const PER_METRE = Math.PI * 0.0875 ** 2 * 100;

export const metresOf = (grams: number, material: string) => grams / ((DENSITIES[material] ?? 1.24) * PER_METRE);

/** Carretel vazio, em gramas. Varia de lote para lote: serve de partida, e pesar o próprio vale mais. */
export const SPOOLS: { name: string; grams: number }[] = [
  { name: "Bambu Lab, plástico", grams: 230 },
  { name: "Bambu Lab, só o miolo de papelão", grams: 40 },
  { name: "eSUN", grams: 240 },
  { name: "Sunlu", grams: 220 },
];

export interface Roll {
  material: string;
  color: string;
  how: "scale" | "ruler";
  /** Na balança, com o carretel. */
  total: number | null;
  spool: number | null;
  /** Filamento do rolo cheio, em g. */
  full: number | null;
  /** Diâmetros em mm: do miolo, do filamento de agora e do rolo cheio. */
  core: number | null;
  now: number | null;
  brim: number | null;
  /** A próxima peça. */
  piece: number | null;
  count: number | null;
}
export const ROLL_START: Roll = { material: "PLA", color: "", how: "scale", total: 640, spool: 230, full: 1000, core: 80, now: 150, brim: 195, piece: 45, count: 1 };

export type Remaining = { grams: number; share: number } | { problem: string };
export function remainingOf({ how, total, spool, full, core, now, brim }: Roll): Remaining {
  if (!full) return { problem: "Escreva quanto filamento o rolo tinha quando novo." };
  if (how === "scale") {
    if (total === null || spool === null) return { problem: "Escreva o peso na balança e o do carretel vazio." };
    if (total < spool) return { problem: "O rolo pesa menos que o carretel vazio. Confira os dois números." };
    const grams = total - spool;
    if (grams > full * 1.1) return { problem: "Deu mais filamento do que o rolo novo tinha. Confira os números." };
    return { grams, share: Math.min(1, grams / full) };
  }
  if (core === null || now === null || brim === null) return { problem: "Escreva as três medidas." };
  if (!(core < brim)) return { problem: "O miolo precisa ser menor que o rolo cheio." };
  if (now < core || now > brim) return { problem: "A medida de agora fica entre a do miolo e a do rolo cheio." };
  // O filamento enche um anel: o que resta é a área dele sobre a do anel cheio.
  const share = (now ** 2 - core ** 2) / (brim ** 2 - core ** 2);
  return { grams: full * share, share };
}

export function readRoll(raw: unknown): Roll {
  const from = record(raw);
  const take = (key: "total" | "spool" | "full" | "core" | "now" | "brim" | "piece" | "count", most: number) => {
    const value = from[key];
    return value === null ? null : typeof value === "number" && Number.isFinite(value) ? Math.min(most, Math.max(0, value)) : ROLL_START[key];
  };
  return {
    material: has(DENSITIES, from.material) ? String(from.material) : "PLA",
    color: words(from.color, 24),
    how: from.how === "ruler" ? "ruler" : "scale",
    total: take("total", 20_000),
    spool: take("spool", 5_000),
    full: take("full", 15_000),
    core: take("core", 500),
    now: take("now", 500),
    brim: take("brim", 500),
    piece: take("piece", 15_000),
    count: take("count", 1_000),
  };
}

/** O que veio no QR code da etiqueta: material, cor e peso do carretel vazio. */
export function rollFromLink(search: string, roll: Roll): Roll {
  const query = new URLSearchParams(search);
  const material = query.get("m")?.toUpperCase() ?? "";
  const spool = Number(query.get("v"));
  // Rolo novo na tela: o peso do anterior não vale para este.
  return { ...roll, how: "scale", total: null, material: has(DENSITIES, material) ? material : roll.material, color: words(query.get("c"), 24), spool: query.has("v") && spool > 0 && spool <= 5000 ? Math.round(spool) : roll.spool };
}
