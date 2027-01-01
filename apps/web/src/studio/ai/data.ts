/** O Estúdio IA visto da tela: preços, criações da conta, pedido e arquivo. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AI_SIDES, type AiChoice, type AiControlDTO, type AiCreationDTO, type AiCreationPage, type AiOfferDTO, type AiPatch, type AiReleaseDTO, type AiSettings, type AiSeparationDTO, type AiSide, type StudioAccountDTO } from "@vortex/shared";
import { api } from "../../lib/api-client";
import { useAuthStore } from "../../state/auth-store";
import type { Photo } from "./photo";

const KEY = "studio-ia";
const BASE = "/studio/ia";
export const isOpen = ({ status }: AiCreationDTO) => status === "waiting" || status === "working";

export const useAiOffer = () =>
  useQuery({
    queryKey: [KEY, "offer"],
    queryFn: async () => (await api.get<AiOfferDTO>(`${BASE}/offer`)).data,
    refetchInterval: 60_000,
  });

/** As criações da conta. Com alguma em andamento, pergunta a cada dois segundos. */
export function useCreations(page = 0) {
  const userId = useAuthStore((state) => state.user?.id);
  return useQuery({
    queryKey: [KEY, "creations", userId, page],
    enabled: !!userId,
    placeholderData: (previous) => previous,
    queryFn: async () => (await api.get<AiCreationPage>(`${BASE}/creations`, { params: { page } })).data,
    refetchInterval: ({ state }) => (state.data?.items.some(isOpen) ? 2000 : false),
  });
}

/** Uma criação só: a que está no palco, que pode ser de outra página da lista. */
export function useCreation(id: string | null) {
  const userId = useAuthStore((state) => state.user?.id);
  return useQuery({
    queryKey: [KEY, "creation", userId, id],
    enabled: !!userId && !!id,
    retry: false,
    queryFn: async () => (await api.get<AiCreationDTO>(`${BASE}/creations/${id}`)).data,
    refetchInterval: ({ state }) => (state.data && isOpen(state.data) ? 1500 : false),
  });
}

/** Depois de mexer: listas, saldo e extrato. */
export function useRefreshAi() {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries({ queryKey: [KEY] });
    void client.invalidateQueries({ queryKey: ["studio"] });
  };
}

export interface AiOrder extends AiChoice {
  prompt: string;
  photos: Partial<Record<AiSide, Photo>>;
  credits: number;
}
export function useAskPiece() {
  const client = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id);
  const refresh = useRefreshAi();
  return useMutation({
    mutationFn: async ({ mode, model, texture, parts, prompt, photos, credits }: AiOrder) => {
      const form = new FormData();
      for (const [key, value] of Object.entries({ mode, model, texture, parts, prompt, credits })) form.append(key, String(value));
      for (const side of mode === "photos" ? AI_SIDES : mode === "photo" ? AI_SIDES.slice(0, 1) : []) if (photos[side]) form.append(side, photos[side]!.blob, side);
      return (await api.post<{ creation: AiCreationDTO; balance: number }>(`${BASE}/creations`, form)).data;
    },
    onSuccess: ({ creation, balance }) => {
      client.setQueryData([KEY, "creation", userId, creation.id], creation);
      client.setQueryData<StudioAccountDTO>(["studio", "me", userId], (account) => account && { ...account, balance, reserved: account.reserved + creation.credits });
    },
    // Também no erro: a resposta pode ter se perdido com a geração já começada.
    onSettled: refresh,
  });
}

export function usePatchCreation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...patch }: AiPatch & { id: string }) => (await api.patch<AiCreationDTO>(`${BASE}/creations/${id}`, patch)).data,
    onSuccess: () => client.invalidateQueries({ queryKey: [KEY] }),
  });
}

export function useDeleteCreation() {
  const refresh = useRefreshAi();
  return useMutation({ mutationFn: (id: string) => api.delete(`${BASE}/creations/${id}`), onSuccess: refresh });
}

export const releasePiece = async (id: string) => (await api.post<AiReleaseDTO>(`${BASE}/creations/${id}/release`)).data;
export const fetchPiece = async (id: string, signal?: AbortSignal) => (await api.get<ArrayBuffer>(`${BASE}/creations/${id}/model`, { responseType: "arraybuffer", signal })).data;

const INK = { headers: { "Content-Type": "application/octet-stream" } };
const inkBody = (bytes: Uint8Array) => new Blob([bytes as BlobPart]);
/** `name` é o nome da pintura, que muda a cada vez que ela é salva. */
export const fetchPainting = async (id: string, name: string, signal?: AbortSignal) => (await api.get<ArrayBuffer>(`${BASE}/creations/${id}/painting`, { params: { name }, responseType: "arraybuffer", signal })).data;
export const keepPainting = async (id: string, bytes: Uint8Array) => (await api.put<AiCreationDTO>(`${BASE}/creations/${id}/painting`, inkBody(bytes), INK)).data;
export const dropPainting = async (id: string) => (await api.delete<AiCreationDTO>(`${BASE}/creations/${id}/painting`)).data;
export const separateColors = async (id: string, bytes: Uint8Array, credits: number) => (await api.post<AiSeparationDTO>(`${BASE}/creations/${id}/colors`, inkBody(bytes), { ...INK, params: { credits } })).data;
/** Guarda na tela o que o servidor respondeu, sem esperar a próxima pergunta. */
export function useHoldCreation() {
  const client = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id);
  return (creation: AiCreationDTO) => {
    client.setQueryData([KEY, "creation", userId, creation.id], creation);
    void client.invalidateQueries({ queryKey: [KEY, "creations"] });
  };
}

/** A foto enviada, ou a imagem gerada. O endereço dela pede a entrada da pessoa, por isso vem pela API. */
export const useSentImage = (id: string | null) =>
  useQuery({
    queryKey: [KEY, "photo", id],
    enabled: !!id,
    staleTime: Infinity,
    gcTime: Infinity,
    queryFn: async () => URL.createObjectURL((await api.get<Blob>(`${BASE}/creations/${id}/photo`, { responseType: "blob" })).data),
  });
export const useSentPhoto = (id: string | null) => useSentImage(id).data;

// ---- Admin ----

export const useAiControl = () =>
  useQuery({
    queryKey: [KEY, "control"],
    queryFn: async () => (await api.get<AiControlDTO>(`${BASE}/control`)).data,
    refetchInterval: 60_000,
  });
export function useSaveAiControl() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (settings: AiSettings) => (await api.put<AiControlDTO>(`${BASE}/control`, settings)).data,
    onSuccess: (control) => {
      client.setQueryData([KEY, "control"], control);
      void client.invalidateQueries({ queryKey: [KEY, "offer"] });
    },
  });
}
