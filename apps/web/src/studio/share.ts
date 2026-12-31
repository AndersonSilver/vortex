/** Desenho que abre por link: o projeto vai comprimido para a API e volta por um código curto. */
import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../lib/api-client";
import { newId } from "./design";
import { expand, squeeze } from "./recipe";

/** Guarda o desenho e devolve o endereço que o abre. */
export async function shareLink(slug: string, value: unknown): Promise<string> {
  const { data } = await api.post<{ id: string }>("/personalization/shared", { slug, data: await squeeze(value) });
  return `${window.location.origin}/personalizados/${slug}?d=${data.id}`;
}

export type Incoming = { status: "none" } | { status: "loading" } | { status: "failed" } | { status: "ready"; key: string; value: unknown };

/**
 * O que veio junto com o endereço: um desenho por link (`?d=`) ou uma peça mandada por um kit. Depois
 * de lido, sai do endereço: recarregar a página mostra o que a pessoa já mudou, não o link de novo.
 */
export function useIncoming(slug: string): Incoming {
  const [query] = useSearchParams();
  const { state, pathname } = useLocation();
  const navigate = useNavigate();
  const id = query.get("d");
  const sent: unknown = (state as { project?: unknown } | null)?.project;
  const [taken, setTaken] = useState<{ slug: string; result: Incoming } | null>(null);

  useEffect(() => {
    if (!id && !sent) return;
    let alive = true;
    const finish = (result: Incoming) => {
      if (!alive) return;
      setTaken({ slug, result });
      navigate(pathname, { replace: true, state: null });
    };
    if (id) {
      api
        .get<{ slug: string; data: string }>(`/personalization/shared/${encodeURIComponent(id)}`)
        .then(async ({ data }) => {
          if (data.slug !== slug) throw new Error("desenho de outro modelo");
          finish({ status: "ready", key: id, value: await expand(data.data) });
        })
        .catch(() => finish({ status: "failed" }));
    } else finish({ status: "ready", key: newId(), value: sent });
    return () => {
      alive = false;
    };
  }, [id, sent, slug, pathname, navigate]);

  if (id || sent) return { status: "loading" };
  return taken?.slug === slug ? taken.result : { status: "none" };
}
