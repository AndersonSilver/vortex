/** Como o arquivo pede para ser impresso: filamentos, camada, miolo, suporte, torre e purga. */
import { purge } from "../../lib/bambu-project";

export interface Filament {
  hex: string;
  /** PLA, PETG… Vazio quando o arquivo não diz. */
  kind: string;
  /** g/cm³ */
  density: number;
  /** Quanto o perfil do filamento solta do volume calculado. */
  flow: number;
}

export interface Recipe {
  printer: string;
  /** Altura da camada, em mm. */
  layer: number;
  /** De 0 a 1. */
  infill: number;
  walls: number;
  tops: number;
  bottoms: number;
  /** `null`: o arquivo não diz, e vale o que a peça precisar. */
  support: boolean | null;
  /** Camadas de base embaixo da peça. */
  raft: number;
  tower: boolean;
  /** Uma peça de cada vez: a troca de cor de uma não aproveita a da outra. */
  apart: boolean;
  /** mm³ de purga, da cor da linha para a da coluna. */
  flush: number[][];
  /** mm³ que a torre recebe a cada troca. */
  prime: number;
  /** Segundos para tirar um filamento e pôr o outro. */
  swap: number;
  /** Onde parte da purga pode ser gasta, em vez de ir para o lixo. */
  hide: { infill: boolean; support: boolean };
  /** Lado da mesa, em mm. */
  bed: number;
  /** Quantas camadas a cor de um topo, ou de um fundo, desce para dentro da peça. */
  soakTop: number;
  soakBottom: number;
}

export const DENSITIES: Record<string, number> = { PLA: 1.26, PETG: 1.25, ABS: 1.04, ASA: 1.07, TPU: 1.22, PC: 1.2, PA: 1.12, PVA: 1.19 };
export const flowOf = (kind: string) => (/PETG/i.test(kind) ? 0.95 : 0.98);
export const densityOf = (kind: string) => DENSITIES[kind.toUpperCase().split(/[\s-]/)[0]] ?? 1.24;

/** O perfil "0.20mm Standard" da A1, que vale no que o arquivo não disser. */
export function recipeOf(filaments: Filament[], ...asked: (Partial<Recipe> | null | undefined)[]): Recipe {
  const flush = filaments.map(({ hex: from }) => filaments.map(({ hex: to }) => purge(from, to)));
  const base: Recipe = { printer: "", layer: 0.2, infill: 0.15, walls: 2, tops: 5, bottoms: 3, support: null, raft: 0, tower: true, apart: false, flush, prime: 30, swap: 54, hide: { infill: false, support: true }, bed: 256, soakTop: 5, soakBottom: 3 };
  for (const some of asked) for (const [key, value] of Object.entries(some ?? {})) if (value !== undefined && value !== null) (base as unknown as Record<string, unknown>)[key] = value;
  return base.flush.length === filaments.length ? base : { ...base, flush };
}

type Config = Record<string, unknown>;
const textOf = (value: unknown): string => String((Array.isArray(value) ? value[0] : value) ?? "");
const numberIn = (config: Config, key: string): number | undefined => {
  const value = parseFloat(textOf(config[key]));
  return Number.isFinite(value) ? value : undefined;
};
const switchIn = (config: Config, key: string): boolean | undefined => (config[key] === undefined ? undefined : textOf(config[key]) === "1" || textOf(config[key]) === "true");
const listIn = (config: Config, key: string): string[] => (Array.isArray(config[key]) ? (config[key] as unknown[]).map(String) : []);
const share = (percent: number | undefined) => (percent === undefined ? undefined : Math.min(1, Math.max(0, percent / 100)));

export const hexOf = (text: string): string | null => {
  const found = /^#?([0-9a-f]{6})(?:[0-9a-f]{2})?$/i.exec(text.trim());
  return found ? `#${found[1].toUpperCase()}` : null;
};

/** O que um objeto pode pedir de diferente do resto do arquivo. */
export function ownRecipe(config: Config): Partial<Recipe> {
  const own: Partial<Recipe> = {
    layer: numberIn(config, "layer_height") || undefined,
    infill: share(numberIn(config, "sparse_infill_density")),
    walls: numberIn(config, "wall_loops"),
    tops: numberIn(config, "top_shell_layers"),
    bottoms: numberIn(config, "bottom_shell_layers"),
    support: switchIn(config, "enable_support"),
  };
  for (const key of Object.keys(own) as (keyof Recipe)[]) if (own[key] === undefined) delete own[key];
  return own;
}

/** Lê o `project_settings.config` do Bambu Studio e do Orca. */
export function projectRecipe(text: string): { recipe: Partial<Recipe>; filaments: Filament[]; towers: [number, number][]; /** O suporte só sai onde foi pintado. */ byHand: boolean } | null {
  let config: Config;
  try {
    config = JSON.parse(text) as Config;
  } catch {
    return null;
  }
  const [kinds, densities, flows] = [listIn(config, "filament_type"), listIn(config, "filament_density"), listIn(config, "filament_flow_ratio")];
  const filaments = listIn(config, "filament_colour").map((color, i) => ({ hex: hexOf(color) ?? "#FFFFFF", kind: kinds[i] ?? "", density: Number(densities[i]) || densityOf(kinds[i] ?? ""), flow: Number(flows[i]) || flowOf(kinds[i] ?? "") }));
  const many = filaments.length;
  const matrix = listIn(config, "flush_volumes_matrix").map(Number);
  const times = numberIn(config, "flush_multiplier") ?? 1;
  const bed = Math.max(0, ...listIn(config, "printable_area").map((corner) => Number(corner.split("x")[0]) || 0));
  const layer = numberIn(config, "layer_height") || undefined;
  const swap = (numberIn(config, "machine_load_filament_time") ?? 0) + (numberIn(config, "machine_unload_filament_time") ?? 0);
  // Perfil sem parede cheia de topo usa a espessura mínima, em mm.
  const least = (key: string) => (layer ? Math.ceil((numberIn(config, key) ?? 0) / layer - 1e-6) : 0);
  const [tops, bottoms] = [numberIn(config, "top_shell_layers"), numberIn(config, "bottom_shell_layers")];
  const recipe: Partial<Recipe> = {
    ...ownRecipe(config),
    printer: textOf(config.printer_model),
    tops: tops === undefined ? undefined : tops && Math.max(tops, least("top_shell_thickness")),
    bottoms: bottoms === undefined ? undefined : bottoms && Math.max(bottoms, least("bottom_shell_thickness")),
    raft: numberIn(config, "raft_layers"),
    tower: switchIn(config, "enable_prime_tower"),
    apart: textOf(config.print_sequence) === "by object",
    // Impressora de dois bicos grava uma tabela por bico; a primeira basta.
    flush: many && matrix.length >= many * many && matrix.every(Number.isFinite) ? filaments.map((_, from) => filaments.map((__, to) => matrix[from * many + to] * times)) : undefined,
    prime: numberIn(config, "filament_prime_volume") ?? numberIn(config, "prime_volume"),
    swap: swap || undefined,
    hide: { infill: switchIn(config, "flush_into_infill") ?? false, support: switchIn(config, "flush_into_support") ?? true },
    bed: bed || undefined,
    soakTop: numberIn(config, "top_color_penetration_layers"),
    soakBottom: numberIn(config, "bottom_color_penetration_layers"),
  };
  const [x, y] = [listIn(config, "wipe_tower_x").map(Number), listIn(config, "wipe_tower_y").map(Number)];
  return { recipe, filaments, towers: x.map((value, i) => [value, y[i] ?? 0]), byHand: /manual/.test(textOf(config.support_type)) };
}
