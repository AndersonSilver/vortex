/** A conta da pessoa no estúdio: créditos, downloads guardados e a entrega de um arquivo. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { downloadCost, FREE_TEMPLATES, type PreviewTemplate, type CreditPurchaseDTO, type CreditPurchaseInput, type StudioAccountDTO, type StudioDownloadDTO, type StudioDownloadInput, type SubscriptionDTO, type SubscriptionInput } from "@vortex/shared";
import { useToast } from "../components/Toast";
import { useStoreSettings } from "../hooks/useSettings";
import { api, extractErrorMessage } from "../lib/api-client";
import { loginPath } from "../lib/return-to";
import { downloadBlob } from "../lib/three-mf";
import { useAuthStore } from "../state/auth-store";
import { canonical, type Produced } from "./produce";
import { expand, squeeze } from "./share";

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

export interface Order {
  slug: string;
  modelName: string;
  template?: PreviewTemplate;
  recipe: unknown;
  thumb: () => string | null;
  make: () => Promise<Produced>;
}

/**
 * Gera o arquivo, registra na conta e entrega, nesta ordem: quem não consegue gerar não paga, e
 * quem não tem crédito não recebe. Com a cobrança desligada, falha ao registrar não segura o arquivo.
 */
export function useDelivery() {
  const { showToast } = useToast();
  const { data: settings } = useStoreSettings();
  const user = useAuthStore((state) => state.user);
  const client = useQueryClient();
  const navigate = useNavigate();
  const here = useLocation();

  return async function deliver({ slug, modelName, template, recipe, thumb, make }: Order): Promise<void> {
    const paid = settings?.creditsEnabled === true && user?.role !== "admin" && !(template && FREE_TEMPLATES.includes(template));
    const askLogin = () => {
      showToast("Entre na sua conta para baixar. O desenho fica guardado neste navegador.", "info");
      navigate(loginPath(here.pathname));
    };
    if (paid && !user) return askLogin();
    try {
      const made = await make();
      let note = "";
      if (user) {
        try {
          const input: StudioDownloadInput = {
            slug,
            title: made.title.slice(0, 160),
            modelName,
            summary: made.summary.slice(0, 200),
            sizeBytes: made.blob.size,
            data: await squeeze(canonical(recipe)),
            thumb: thumb(),
          };
          const { data } = await api.post<{ charged: number; balance: number }>("/studio/downloads", input);
          if (data.charged > 0) note = ` Usou ${plainCredits(data.charged)}; ${data.balance === 1 ? "resta" : "restam"} ${data.balance}.`;
          void client.invalidateQueries({ queryKey: [KEY] });
        } catch (error) {
          const status = isAxiosError(error) ? error.response?.status : undefined;
          if (paid && status === 401) return askLogin();
          // 402 vale mesmo que esta aba ainda não saiba que a cobrança foi ligada.
          if (status === 402) {
            showToast(`${extractErrorMessage(error, "Faltam créditos.")} O desenho fica guardado neste navegador.`, "info");
            return navigate("/creditos", { state: { from: here.pathname } });
          }
          if (paid) throw new Error(extractErrorMessage(error, "Não consegui registrar o download, então nada foi cobrado. Tente de novo."));
          note = " Não consegui guardar na sua estante.";
        }
      }
      downloadBlob(made.blob, made.fileName);
      showToast(`Arquivo gerado: ${made.summary}.${made.caution && ` ${made.caution}`}${note}`, made.caution ? "info" : "success");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Não foi possível gerar o arquivo.", "error");
    }
  };
}
