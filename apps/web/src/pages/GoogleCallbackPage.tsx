import { useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import type { UserDTO } from "@vortex/shared";
import { Waiting } from "../components/PageGuard";
import { api } from "../lib/api-client";
import { takeReturn } from "../lib/return-to";
import { useAuthStore } from "../state/auth-store";

export function GoogleCallbackPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setTokens = useAuthStore((s) => s.setTokens);
  const setUser = useAuthStore((s) => s.setUser);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    const accessToken = searchParams.get("accessToken");
    const refreshToken = searchParams.get("refreshToken");

    if (!accessToken || !refreshToken) {
      navigate("/entrar?googleError=1", { replace: true });
      return;
    }

    setTokens(accessToken, refreshToken);
    api
      .get<UserDTO>("/auth/me", { headers: { Authorization: `Bearer ${accessToken}` } })
      .then(({ data }) => {
        setUser(data);
        navigate(takeReturn(data), { replace: true });
      })
      .catch(() => navigate("/entrar?googleError=1", { replace: true }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <Waiting>Entrando com o Google...</Waiting>;
}
