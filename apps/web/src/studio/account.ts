/** A conta da pessoa no estúdio: créditos, downloads guardados e a entrega de um arquivo. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { downloadCost, FREE_TEMPLATES, STUDIO_FILE_HEADER, STUDIO_TICKET_HEADER, type PreviewTemplate, type StudioFileInfo, type StudioQueueDTO, type CreditPurchaseDTO, type CreditPurchaseInput, type StudioAccountDTO, type StudioDownloadDTO, type StudioDownloadInput, type SubscriptionDTO, type SubscriptionInput } from "@vortex/shared";
import { useToast } from "../components/Toast";
import { useStoreSettings } from "../hooks/useSettings";
import { api, extractErrorMessage } from "../lib/api-client";
import type { MaterialKey } from "../lib/bambu-project";
import { leavePiece, loginPath } from "../lib/return-to";
import { downloadBlob } from "../lib/three-mf";
import { useAuthStore } from "../state/auth-store";
import { canonical } from "./produce";
import { expand, squeeze } from "./recipe";
import { onShelfMiss, shelfMisses } from "./shell-shelf";

const KEY = "studio";
/** Tamanho do retrato que vai para a estante. */
export const THUMB = [400, 300] as const;

export const plainCredits = (amount: number) => (Math.abs(amount) === 1 ? `${amount} crédito` : `${amount} créditos`);

export function useStudioAccount() {
  const userId = useAuthStore((state) => state.user?.id);
  return useQuery({
    queryKey: [KEY, "me", userId],
    enabled: !!userId,
    queryFn: async () => (await api.get<StudioAccountDTO>("/studio/me")).data,
    // Plano assinado e ainda sem a primeira cobrança: confere de tempos em tempos.
    refetchInterval: ({ state }) => (state.data?.subscription?.status === "pending" && !state.data.subscription.problem ? 8000 : false),
  });
}

/** Um pedido sobre o plano da conta. A resposta já é o plano como ficou. */
function usePlanRequest<T>(send: (input: T) => Promise<{ data: SubscriptionDTO | null }>) {
  const client = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id);
  return useMutation({
    mutationFn: async (input: T) => (await send(input)).data,
    onSuccess: (subscription) => client.setQueryData<StudioAccountDTO>([KEY, "me", userId], (account) => account && { ...account, subscription }),
    // Também no erro: a resposta pode ter se perdido com o plano já criado.
    onSettled: () => client.invalidateQueries({ queryKey: [KEY, "me"] }),
  });
}
export const useSubscribe = () => usePlanRequest((input: SubscriptionInput) => api.post("/studio/subscription", input));
export const useChangePlan = () => usePlanRequest((plan: string) => api.patch("/studio/subscription", { plan }));
export const useCancelPlan = () => usePlanRequest((_: void) => api.delete("/studio/subscription"));

/** Compra um pacote. Sem cartão, gera um Pix. */
export function useBuyCredits() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreditPurchaseInput) => (await api.post<CreditPurchaseDTO>("/studio/purchases", input)).data,
    onSuccess: (made) => client.setQueryData([KEY, "purchase", made.id], made),
  });
}

/** Uma compra, conferida a cada poucos segundos enquanto não paga. Aprovada, o saldo da tela se atualiza. */
export function usePurchase(id: string | null) {
  const client = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id);
  const query = useQuery({
    queryKey: [KEY, "purchase", id],
    enabled: !!id && !!userId,
    queryFn: async () => (await api.get<CreditPurchaseDTO>(`/studio/purchases/${id}`)).data,
    refetchInterval: ({ state }) => (state.data?.status === "pending" ? 4000 : false),
  });
  const status = query.data?.status;
  useEffect(() => {
    if (status === "approved") void client.invalidateQueries({ queryKey: [KEY, "me"] });
  }, [status, client]);
  return query;
}

export interface DownloadPage {
  items: StudioDownloadDTO[];
  total: number;
  pageSize: number;
  /** Quantos há de cada origem na conta toda, sem filtro. */
  kinds?: Record<ShelfKind, number>;
}

/** De onde o arquivo saiu. */
export type ShelfKind = "modelos" | "colecoes" | "kits";

export function useDownloads(page: number, filter: { tipo?: ShelfKind; busca?: string } = {}) {
  const userId = useAuthStore((state) => state.user?.id);
  return useQuery({
    queryKey: [KEY, "downloads", userId, page, filter],
    enabled: !!userId,
    placeholderData: (previous) => previous,
    queryFn: async () => (await api.get<DownloadPage>("/studio/downloads", { params: { page, ...filter } })).data,
  });
}

export function useDeleteDownload() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/studio/downloads/${id}`),
    onSuccess: () => client.invalidateQueries({ queryKey: [KEY, "downloads"] }),
  });
}

/** O desenho guardado num download. */
export async function recipeOf(id: string): Promise<unknown> {
  const { data } = await api.get<{ data: string }>(`/studio/downloads/${id}`);
  return expand(data.data);
}

/** O que o botão de baixar acrescenta quando a loja cobra: " · 1 crédito". */
export function usePrice(slug: string, { names, template }: { names?: string; template?: PreviewTemplate } = {}): string {
  const { data: settings } = useStoreSettings();
  const admin = useAuthStore((state) => state.user?.role === "admin");
  if (!settings?.creditsEnabled || admin || (template && FREE_TEMPLATES.includes(template))) return "";
  return ` · ${plainCredits(downloadCost(slug, names))}`;
}

// ---- A fila do servidor ----

let queue: StudioQueueDTO | null = null;
const watchers = new Set<() => void>();
const tell = (next: StudioQueueDTO | null) => {
  queue = next;
  watchers.forEach((watcher) => watcher());
};
const about = (seconds: number) => (seconds < 60 ? `${Math.max(5, Math.ceil(seconds / 5) * 5)} s` : `${Math.ceil(seconds / 60)} min`);

/** O que o botão de baixar diz enquanto o arquivo não vem: o lugar na fila e quanto falta. */
export function useMaking(): string {
  const place = useSyncExternalStore(
    (watcher) => {
      watchers.add(watcher);
      return () => void watchers.delete(watcher);
    },
    () => queue,
  );
  if (!place) return "Gerando o arquivo…";
  const { stage, ahead, seconds } = place;
  if (stage === "waiting" && ahead > 0) return `Na fila: ${ahead} na sua frente, cerca de ${about(seconds)}`;
  return `${stage === "carving" ? "Esculpindo em alta" : "Gerando o arquivo"}, cerca de ${about(seconds)}`;
}

/** Arquivo simples sai antes disto e nem chega a perguntar. */
const ASK_AFTER_MS = 1500;
const ASK_EVERY_MS = 2500;
/** Faz o pedido e, enquanto ele não volta, pergunta em que pé está. */
async function follow<T>(send: (headers: Record<string, string>) => Promise<T>): Promise<T> {
  const ticket = newTicket();
  let over = false;
  let timer: ReturnType<typeof setTimeout>;
  const ask = async () => {
    const { data, status } = await api.get<StudioQueueDTO>(`/studio/queue/${ticket}`).catch(() => ({ data: null, status: 0 }));
    if (over) return;
    if (status === 200) tell(data);
    timer = setTimeout(() => void ask(), ASK_EVERY_MS);
  };
  timer = setTimeout(() => void ask(), ASK_AFTER_MS);
  try {
    return await send({ [STUDIO_TICKET_HEADER]: ticket });
  } finally {
    over = true;
    clearTimeout(timer);
    tell(null);
  }
}
const newTicket = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");

/** O desenho parou nesta forma, e o servidor não tinha a malha dela: ele adianta a conta para quando a pessoa baixar. */
export function usePreparing(slug: string, recipe: unknown) {
  const misses = useSyncExternalStore(onShelfMiss, shelfMisses);
  const answered = useRef(misses);
  useEffect(() => {
    if (misses === answered.current) return;
    const timer = setTimeout(async () => {
      answered.current = misses;
      // É só um adiantamento: se falhar, o arquivo demora mais e pronto.
      await api.post("/studio/prepare", { slug, data: await squeeze(canonical(recipe)) }).catch(() => undefined);
    }, SETTLED_MS);
    return () => clearTimeout(timer);
  }, [misses, slug, recipe]);
}
const SETTLED_MS = 5000;

/** Pede um arquivo ao servidor. */
async function fetchFile(path: string, input: object): Promise<StudioFileInfo & { blob: Blob }> {
  try {
    const answer = await follow((headers) => api.post<Blob>(path, input, { responseType: "blob", headers }));
    return { ...(JSON.parse(decodeURIComponent(answer.headers[STUDIO_FILE_HEADER.toLowerCase()])) as StudioFileInfo), blob: answer.data };
  } catch (error) {
    // Com o corpo pedido como arquivo, o aviso de erro também chega como um.
    if (isAxiosError(error) && error.response?.data instanceof Blob) {
      error.response.data = await error.response.data.text().then(JSON.parse).catch(() => undefined);
    }
    throw error;
  }
}

/** Gera de novo um arquivo da estante. Não custa nada. */
export async function downloadAgain(id: string, material: MaterialKey): Promise<StudioFileInfo> {
  const { blob, ...info } = await fetchFile(`/studio/downloads/${id}/file`, { material });
  downloadBlob(blob, info.fileName);
  return info;
}

/** O que sai da Oficina é grátis e não vai para a estante. */
const isWorkshop = (slug: string) => /^(teste|ferramenta)\//.test(slug);

export interface Order {
  slug: string;
  template?: PreviewTemplate;
  recipe: unknown;
  material: MaterialKey;
  thumb?: () => string | null;
  /** O nome e o retrato da peça, para a tela de entrar. */
  title?: string;
  portrait?: () => string | undefined;
}

/**
 * Pede o arquivo ao servidor, que cobra, gera e guarda na conta, e o entrega ao navegador. Responde se
 * o arquivo saiu. Quem não consegue gerar não paga, e quem não tem crédito não recebe.
 */
export function useDelivery() {
  const { showToast } = useToast();
  const { data: settings } = useStoreSettings();
  const user = useAuthStore((state) => state.user);
  const client = useQueryClient();
  const navigate = useNavigate();
  const here = useLocation();

  return async function deliver({ slug, template, recipe, material, thumb, title = "", portrait }: Order): Promise<boolean> {
    const askLogin = () => {
      const image = portrait?.();
      // A tela de entrar mostra a peça e diz por que a pessoa foi parar lá.
      if (image) leavePiece({ path: here.pathname, title, image });
      else showToast("Entre na sua conta para baixar. O desenho fica guardado neste navegador.", "info");
      navigate(loginPath(here.pathname));
      return false;
    };
    const free = isWorkshop(slug) || (template && FREE_TEMPLATES.includes(template));
    if (settings?.creditsEnabled && !user && !free) return askLogin();
    try {
      const input: StudioDownloadInput = { slug, data: await squeeze(canonical(recipe)), material, thumb: (user && thumb?.()) || null };
      const { blob, fileName, summary, caution, charged, balance } = await fetchFile("/studio/downloads", input);
      downloadBlob(blob, fileName);
      const note = charged > 0 && balance !== null ? ` Usou ${plainCredits(charged)}; ${balance === 1 ? "resta" : "restam"} ${balance}.` : "";
      showToast(`Arquivo gerado: ${summary}.${caution && ` ${caution}`}${note}`, caution ? "info" : "success");
      return true;
    } catch (error) {
      const status = isAxiosError(error) ? error.response?.status : undefined;
      if (status === 401) return askLogin();
      // 402 vale mesmo que esta aba ainda não saiba que a cobrança foi ligada.
      if (status === 402) {
        showToast(`${extractErrorMessage(error, "Faltam créditos.")} O desenho fica guardado neste navegador.`, "info");
        navigate("/planos", { state: { from: here.pathname } });
      } else showToast(extractErrorMessage(error, "Não consegui gerar o arquivo. Veja a sua conexão e tente de novo: o mesmo desenho não é cobrado duas vezes."), "error");
      return false;
    } finally {
      // Também no erro: a resposta pode ter se perdido com o arquivo já cobrado.
      if (user) void client.invalidateQueries({ queryKey: [KEY] });
    }
  };
}
