import { useEffect, useLayoutEffect } from "react";

const SITE = "Vórtex 3D";

const show = (name: string | undefined) => {
  document.title = name ? `${name} — ${SITE}` : `${SITE} — Venda personalizados sem saber modelar`;
};

/** O nome da página na aba. Enquanto `name` não chega, fica o que `useRouteTitle` pôs. */
export function usePageTitle(name: string | undefined) {
  useEffect(() => {
    if (name) show(name);
  }, [name]);
}

/** Telas que não dizem o próprio nome. As outras usam `usePageTitle`, sozinhas ou pelo cabeçalho delas. */
const ROUTES: [RegExp, string][] = [
  [/^\/entrar/, "Entrar"],
  [/^\/cadastrar/, "Criar conta"],
  [/^\/carrinho/, "Carrinho"],
  [/^\/checkout/, "Finalizar compra"],
  [/^\/pedido\/[^/]+\/pagamento/, "Pagamento"],
  [/^\/pedido\//, "Pedido confirmado"],
  [/^\/conta/, "Minha conta"],
  [/^\/admin/, "Admin"],
  [/^\/painel/, "Meu painel"],
  [/^\/consignado/, "Minha loja"],
];

/** O catálogo de peças prontas abre só por quem tem o link. O servidor repete o aviso no cabeçalho (nginx-spa.conf). */
const UNLISTED = /^\/(catalogo|produtos)(\/|$)/;

/** A cada troca de endereço, antes de a página nova dizer o nome dela. */
export function useRouteTitle(pathname: string) {
  useLayoutEffect(() => {
    show(ROUTES.find(([route]) => route.test(pathname))?.[1]);
    let tag = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (!UNLISTED.test(pathname)) return tag?.remove();
    if (!tag) {
      tag = document.createElement("meta");
      tag.name = "robots";
      document.head.append(tag);
    }
    tag.content = "noindex, nofollow";
  }, [pathname]);
}
