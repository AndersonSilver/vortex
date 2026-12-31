import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AccountAccessDTO, DashboardStatsDTO } from "@vortex/shared";
import { api } from "../lib/api-client";
import { useIsAdmin } from "../state/auth-store";

export interface CustomerRow {
  id: string;
  name: string;
  email: string;
  ordersCount: number;
  totalSpent: number;
  /** Saldo de créditos do estúdio. */
  credits: number;
  createdAt: string;
}

export function useDashboardStats() {
  const isAdmin = useIsAdmin();
  return useQuery({
    queryKey: ["admin", "dashboard"],
    queryFn: async () => {
      const { data } = await api.get<DashboardStatsDTO>("/admin/dashboard");
      return data;
    },
    enabled: isAdmin,
  });
}

export function useAdminCustomers() {
  const isAdmin = useIsAdmin();
  return useQuery({
    queryKey: ["admin", "customers"],
    queryFn: async () => {
      const { data } = await api.get<CustomerRow[]>("/admin/customers");
      return data;
    },
    enabled: isAdmin,
  });
}

/** Dá créditos do estúdio a uma conta. Com número negativo, tira. */
export function useGrantCredits() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, amount, note }: { userId: string; amount: number; note: string }) =>
      (await api.post<{ balance: number }>(`/studio/credits/${userId}`, { amount, note })).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "customers"] }),
  });
}

const ACCESS_KEY = ["admin", "access"];

export function useAccountAccess() {
  const isAdmin = useIsAdmin();
  return useQuery({
    queryKey: ACCESS_KEY,
    queryFn: async () => (await api.get<AccountAccessDTO[]>("/admin/access")).data,
    enabled: isAdmin,
  });
}

export type AccessChange = "grant-panel" | "revoke-panel" | "admin-to-panel";

export function useChangeAccess() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, change }: { id: string; change: AccessChange }) => {
      if (change === "grant-panel") return api.post(`/admin/access/${id}/panel`);
      return api.delete(`/admin/access/${id}/${change === "revoke-panel" ? "panel" : "admin"}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin"] }),
  });
}
