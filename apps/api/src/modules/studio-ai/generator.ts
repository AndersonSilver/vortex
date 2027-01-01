import type { AiMode, AiModel } from "@vortex/shared";

/** O que se pede a quem gera. */
export interface Brief {
  mode: AiMode;
  model: AiModel;
  texture: boolean;
  parts: boolean;
  prompt: string;
  /** Na ordem de AI_SIDES; `null` no lado que falta. */
  photos: (Buffer | null)[];
}

export type Look = { state: "waiting" | "working"; progress: number } | { state: "done"; url: string } | { state: "failed"; problem: string };

export interface Generator {
  demo: boolean;
  /** Começa a gerar e devolve o número da tarefa. */
  start(brief: Brief): Promise<string>;
  look(taskId: string): Promise<Look>;
  /** Baixa o que ficou pronto: a peça (GLB) ou a imagem. */
  fetch(url: string): Promise<Buffer>;
  /** Saldo pré-pago, em dólares. */
  balance(): Promise<number>;
}

/**
 * Por que o gerador não atendeu.
 * `busy`: tente daqui a pouco. `broke`: sem saldo ou chave recusada, é com o admin. `refused`: o pedido não serve, e
 * `message` diz à pessoa o que mudar. `lost`: a resposta não chegou, e a tarefa pode ter sido criada mesmo assim.
 */
export class GeneratorError extends Error {
  constructor(
    public kind: "busy" | "broke" | "refused" | "lost",
    message: string,
  ) {
    super(message);
  }
}

/** Quanto o Tripo cobra, em centavos de dólar: sem e com textura. Tabela de 01/01/2027. */
const COSTS: Record<"text" | "image", Record<AiModel, [number, number]>> = {
  text: { h31: [10, 20], h35: [30, 40] },
  image: { h31: [20, 30], h35: [30, 40] },
};
/** Dividir em partes, somado à forma. */
const PARTS: Record<AiModel, number> = { h31: 20, h35: 30 };
const PICTURE = 5;
export const costCents = ({ mode, model, texture, parts }: Pick<Brief, "mode" | "model" | "texture" | "parts">): number =>
  mode === "image" ? PICTURE : COSTS[mode === "text" ? "text" : "image"][model][texture ? 1 : 0] + (parts ? PARTS[model] : 0);

const KINDS: [string, string, (bytes: Buffer) => boolean][] = [
  ["image/jpeg", "jpg", (bytes) => bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))],
  ["image/png", "png", (bytes) => bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))],
];
/** O tipo da foto pelo conteúdo, e não pelo nome: [tipo, extensão]. */
export const photoKind = (bytes: Buffer): [string, string] | null => {
  const found = KINDS.find(([, , is]) => is(bytes));
  return found ? [found[0], found[1]] : null;
};
