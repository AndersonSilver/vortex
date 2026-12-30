import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { LoginInput, RegisterInput, UserDTO } from "@vortex/shared";
import { api } from "../lib/api-client";
import { useAuthStore } from "../state/auth-store";

interface AuthResponse {
  user: UserDTO;
  accessToken: string;
  refreshToken: string;
}

export function useLogin() {
  const setSession = useAuthStore((s) => s.setSession);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: LoginInput) => {
      const { data } = await api.post<AuthResponse>("/auth/login", input);
      return data;
    },
    onSuccess: (data) => {
      setSession(data.user, data.accessToken, data.refreshToken);
      queryClient.invalidateQueries();
    },
  });
}

export function useRegister() {
  const setSession = useAuthStore((s) => s.setSession);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: RegisterInput) => {
      const { data } = await api.post<AuthResponse>("/auth/register", input);
      return data;
    },
    onSuccess: (data) => {
      setSession(data.user, data.accessToken, data.refreshToken);
      queryClient.invalidateQueries();
    },
  });
}

/** Atualiza o usuário guardado no navegador, para o menu refletir o que o admin liberou ou tirou. */
export function useMe() {
  const userId = useAuthStore((s) => s.user?.id);
  const accessToken = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: ["me", userId],
    queryFn: async () => {
      const { data } = await api.get<UserDTO>("/auth/me");
      const { user, setUser } = useAuthStore.getState();
      // Pode ter saído ou trocado de conta enquanto a resposta vinha.
      if (user?.id === data.id) setUser(data);
      return data;
    },
    enabled: !!accessToken && !!userId,
    staleTime: 60_000,
    retry: false,
  });
}
