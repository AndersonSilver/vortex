import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  PersonalizationColorDTO,
  PersonalizationColorInput,
  PersonalizationFontDTO,
  PersonalizationFontInput,
  PersonalizedProductDetailDTO,
  PersonalizedProductDTO,
  PersonalizedProductInput,
} from "@vortex/shared";
import { api } from "../lib/api-client";

const KEY = "personalization";
const PRODUCTS_KEY = [KEY, "products"];
const FONTS_KEY = [KEY, "fonts"];
const COLORS_KEY = [KEY, "colors"];

const inactiveParam = (includeInactive: boolean) => ({ includeInactive: includeInactive ? "true" : undefined });

// ---- Produtos ----

/** A lista de modelos recebe só os ativos; o cadastro pede todos com includeInactive. */
export function usePersonalizedProducts(includeInactive = false) {
  return useQuery({
    queryKey: [...PRODUCTS_KEY, includeInactive],
    queryFn: async () => {
      const { data } = await api.get<PersonalizedProductDTO[]>("/personalization/products", {
        params: inactiveParam(includeInactive),
      });
      return data;
    },
  });
}

/** Produto do estúdio, já com as fontes e cores ativas que ele pode usar. */
export function usePersonalizedProduct(slug: string | undefined) {
  return useQuery({
    queryKey: [...PRODUCTS_KEY, "detail", slug],
    enabled: !!slug,
    queryFn: async () => {
      const { data } = await api.get<PersonalizedProductDetailDTO>(`/personalization/products/${slug}`);
      return data;
    },
  });
}

export function useSavePersonalizedProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, input }: { id?: string; input: PersonalizedProductInput }) => {
      const { data } = id
        ? await api.put<PersonalizedProductDTO>(`/personalization/products/${id}`, input)
        : await api.post<PersonalizedProductDTO>("/personalization/products", input);
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: PRODUCTS_KEY }),
  });
}

export function useDeletePersonalizedProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/personalization/products/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: PRODUCTS_KEY }),
  });
}

// ---- Fontes ----

export function usePersonalizationFonts(includeInactive = false) {
  return useQuery({
    queryKey: [...FONTS_KEY, includeInactive],
    queryFn: async () => {
      const { data } = await api.get<PersonalizationFontDTO[]>("/personalization/fonts", {
        params: inactiveParam(includeInactive),
      });
      return data;
    },
  });
}

export function useSavePersonalizationFont() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, input }: { id?: string; input: PersonalizationFontInput }) => {
      const { data } = id
        ? await api.put<PersonalizationFontDTO>(`/personalization/fonts/${id}`, input)
        : await api.post<PersonalizationFontDTO>("/personalization/fonts", input);
      return data;
    },
    // O detalhe do produto embute as fontes, então a lista de produtos também fica velha.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [KEY] }),
  });
}

export function useDeletePersonalizationFont() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/personalization/fonts/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [KEY] }),
  });
}

export function useUploadPersonalizationFont() {
  return useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await api.post<{ url: string }>("/media/personalization/font", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data.url;
    },
  });
}

// ---- Cores ----

export function usePersonalizationColors(includeInactive = false) {
  return useQuery({
    queryKey: [...COLORS_KEY, includeInactive],
    queryFn: async () => {
      const { data } = await api.get<PersonalizationColorDTO[]>("/personalization/colors", {
        params: inactiveParam(includeInactive),
      });
      return data;
    },
  });
}

export function useSavePersonalizationColor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, input }: { id?: string; input: PersonalizationColorInput }) => {
      const { data } = id
        ? await api.put<PersonalizationColorDTO>(`/personalization/colors/${id}`, input)
        : await api.post<PersonalizationColorDTO>("/personalization/colors", input);
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [KEY] }),
  });
}

export function useDeletePersonalizationColor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/personalization/colors/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [KEY] }),
  });
}
