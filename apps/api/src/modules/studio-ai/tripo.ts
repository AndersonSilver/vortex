/** Cliente do Tripo (API v3). A chave só existe aqui e nunca vai para o endereço de onde a peça é baixada. */
import type { AiModel } from "@vortex/shared";
import { env } from "../../config/env";
import { GeneratorError, photoKind, type Brief, type Generator, type Look } from "./generator";

const MODELS: Record<AiModel, string> = { h31: "v3.1-20260211", h35: "v3.5-20261108" };
const PICTURES = "seedream_v5";
/** O que uma imagem precisa ter para virar uma boa peça: um objeto só, inteiro, sem cenário. Em inglês, que o gerador entende melhor. */
const POSE = "A single complete object, centered, three-quarter front view, fully inside the frame, plain white background, soft even light, no text, no watermark, no other objects.";
const ASK_MS = 20_000;
const SEND_MS = 60_000;
const FETCH_MS = 180_000;
/** Peça maior que isto não abre num navegador comum. */
const MAX_BYTES = 200_000_000;

const POLICY = "O gerador não aceita este conteúdo. Mude a descrição ou a foto e tente de novo.";
/** Códigos do Tripo que têm explicação melhor que a geral. */
const REFUSALS: Record<number, string> = {
  1003: "O gerador não entendeu este pedido. Mude a descrição ou a foto e tente de novo.",
  1004: "O gerador não entendeu este pedido. Mude a descrição ou a foto e tente de novo.",
  2003: "O gerador não conseguiu abrir a foto. Use JPG ou PNG.",
  2004: "O gerador não conseguiu abrir a foto. Use JPG ou PNG.",
  2008: POLICY,
  20081: "A peça parece com um personagem ou marca protegidos, e o gerador não faz esse tipo de peça.",
};

interface Answer {
  code: number;
  message?: string;
  data?: Record<string, unknown>;
}

/** `creates`: o pedido gasta saldo. Sem resposta, não dá para saber se ele valeu. */
async function call(path: string, init: RequestInit, creates: boolean): Promise<Record<string, unknown>> {
  let response: Response;
  let answer: Answer | null;
  try {
    response = await fetch(`${env.tripo.baseUrl}${path}`, {
      ...init,
      headers: { ...init.headers, Authorization: `Bearer ${env.tripo.apiKey}` },
      signal: AbortSignal.timeout(init.method === "POST" ? SEND_MS : ASK_MS),
    });
    answer = (await response.json().catch(() => null)) as Answer | null;
  } catch (error) {
    throw new GeneratorError(creates ? "lost" : "busy", `Tripo ${path}: ${(error as Error).message}`);
  }
  const code = answer?.code;
  if (response.ok && code === 0 && answer?.data) return answer.data;
  const detail = `Tripo ${path}: HTTP ${response.status}, código ${code ?? "?"}, ${answer?.message ?? "sem mensagem"}`;
  if (code === 2010 || code === 1002 || response.status === 401 || response.status === 402) throw new GeneratorError("broke", detail);
  if (response.status === 429 || code === 1007 || code === 2000 || code === 1008 || response.status === 503) throw new GeneratorError("busy", detail);
  // Pedido errado não melhora repetindo.
  if (response.status >= 400 && response.status < 500) {
    console.error(`[estúdio ia] ${detail}`);
    throw new GeneratorError("refused", REFUSALS[code ?? 0] ?? REFUSALS[1003]);
  }
  throw new GeneratorError(creates && response.status >= 500 ? "lost" : "busy", detail);
}

const post = (path: string, body: unknown, creates: boolean) => call(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }, creates);

async function upload(photo: Buffer): Promise<string> {
  const [type, extension] = photoKind(photo)!;
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(photo)], { type }), `foto.${extension}`);
  const { file_token: token } = await call("/files", { method: "POST", body: form }, false);
  return String(token);
}

function numberOf({ task_id: id }: Record<string, unknown>): string {
  if (typeof id !== "string" || !id) throw new GeneratorError("lost", "Tripo: tarefa sem número.");
  return id;
}

export const tripo: Generator = {
  demo: false,

  async start({ mode, model, texture, parts, prompt, photos }: Brief) {
    if (mode === "image") return numberOf(await post("/generation/text-to-image", { model: PICTURES, prompt: `${prompt}\n\n${POSE}`, output_format: "jpeg" }, true));
    // Sem textura é preciso desligar os dois: `pbr` ligado traz a textura de volta, e o preço dela. Em partes, o Tripo só aceita assim.
    const shape = { model: MODELS[model], texture, pbr: false, ...(parts && { generate_parts: true }) };
    const tokens = await Promise.all(photos.map((photo) => (photo ? upload(photo) : "")));
    return numberOf(
      mode === "text"
        ? await post("/generation/text-to-model", { ...shape, prompt }, true)
        : mode === "photo"
          ? await post("/generation/image-to-model", { ...shape, input: tokens[0] }, true)
          : await post("/generation/multiview-to-model", { ...shape, inputs: tokens }, true),
    );
  },

  async look(taskId): Promise<Look> {
    const data = await call(`/tasks/${encodeURIComponent(taskId)}`, {}, false);
    const output = data.output as { model_url?: string; pbr_model_url?: string; generated_image_url?: string } | undefined;
    switch (data.status) {
      case "success": {
        const url = output?.model_url ?? output?.pbr_model_url ?? output?.generated_image_url;
        return url ? { state: "done", url } : { state: "failed", problem: "O gerador terminou sem entregar nada." };
      }
      case "failed":
      case "cancelled":
      case "banned":
      case "expired":
        console.error(`[estúdio ia] Tarefa ${taskId} do Tripo: ${data.status}, código ${data.error_code}, ${data.error_message}`);
        return { state: "failed", problem: data.status === "banned" ? POLICY : (REFUSALS[Number(data.error_code)] ?? "O gerador não conseguiu desta vez. Mude o pedido e tente de novo.") };
      case "running":
        return { state: "working", progress: Number(data.progress) || 0 };
      default:
        return { state: "waiting", progress: 0 };
    }
  },

  async fetch(url) {
    const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_MS) });
    if (!response.ok) throw new Error(`O arquivo não baixou: HTTP ${response.status}`);
    if (Number(response.headers.get("content-length")) > MAX_BYTES) throw new Error("O arquivo veio grande demais.");
    return Buffer.from(await response.arrayBuffer());
  },

  /** O Tripo conta em créditos de um centavo de dólar. */
  async balance() {
    return Number((await call("/account/balance", {}, false)).balance) / 100;
  },
};
