/** Estúdio IA: uma foto ou uma frase vira uma peça em 3D, pronta para imprimir. */
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { useToast } from "../../components/Toast";
import { usePageTitle } from "../../lib/page-title";
import { loginPath } from "../../lib/return-to";
import { useAuthStore } from "../../state/auth-store";
import { plainCredits, useStudioAccount } from "../../studio/account";
import { AiDock } from "../../studio/ai/AiDock";
import { AiForm } from "../../studio/ai/AiForm";
import { AiGallery } from "../../studio/ai/AiGallery";
import { AiStage } from "../../studio/ai/AiStage";
import { isOpen, useAiOffer, useCreation, useCreations, usePatchCreation, useRefreshAi } from "../../studio/ai/data";
import { keepLook, readLook, usePiece, type Look } from "../../studio/ai/piece";
import { calm } from "../../studio/motion";
import { useMeshDesk } from "../../studio/workshop/mesh-desk";
import "../../studio/studio.css";
import "../../studio/ai/ai.css";

const HeroPiece = lazy(() => import("../../studio/ai/HeroPiece"));

export default function AiPage() {
  usePageTitle("Estúdio IA");
  const { showToast } = useToast();
  const user = useAuthStore((state) => state.user);
  const { data: account } = useStudioAccount();
  const { data: offer } = useAiOffer();
  const { data: list } = useCreations();
  const desk = useMeshDesk();
  const patch = usePatchCreation();
  const refresh = useRefreshAi();
  const { hash } = useLocation();
  const [query, setQuery] = useSearchParams();
  const create = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);

  // Sem uma peça no endereço, o palco fica com a que está sendo feita.
  const asked = query.get("peca");
  const id = user ? (asked ?? list?.items.find(isOpen)?.id ?? null) : null;
  const { data: creation = null, isError: lost } = useCreation(id);
  const { piece, problem } = usePiece(desk, creation?.status === "done" ? creation.id : null);
  const choose = useCallback((next: string | null) => setQuery(next ? { peca: next } : {}, { replace: true, preventScrollReset: true }), [setQuery]);

  const [look, setLook] = useState<Look>(() => readLook(""));
  const [textured, setTextured] = useState(true);
  useEffect(() => {
    if (!id) return;
    setLook(readLook(id));
    setTextured(true);
  }, [id]);
  const changeLook = (next: Look) => {
    setLook(next);
    if (id) keepLook(id, next);
  };

  // A peça que estava sendo feita e acabou: o saldo e a lista mudam.
  const before = useRef<{ id: string; open: boolean } | null>(null);
  useEffect(() => {
    if (!creation) return;
    const was = before.current;
    before.current = { id: creation.id, open: isOpen(creation) };
    if (was?.id !== creation.id || !was.open || isOpen(creation)) return;
    refresh();
    // Fica no palco mesmo depois de pronta.
    choose(creation.id);
    if (creation.status === "done") showToast(`Sua peça está pronta: ${creation.title}.`, "success");
  }, [creation, refresh, choose, showToast]);

  const portrait = useRef(creation);
  portrait.current = creation;
  const onPortrait = useCallback(
    (of: string, thumb: string) => {
      if (portrait.current?.id === of && !portrait.current.thumb) patch.mutate({ id: of, thumb });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const show = (element: HTMLElement | null, block: ScrollLogicalPosition = "start") => element?.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block });
  // Quem chega com a peça no endereço vai direto a ela.
  useEffect(() => {
    if (asked) create.current?.scrollIntoView();
    else if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const openPiece = (next: string) => {
    choose(next);
    show(stage.current);
  };

  const done = creation?.status === "done";
  return (
    <div className="ia">
      <section className="ia-hero">
        <Suspense fallback={null}>
          <HeroPiece />
        </Suspense>
        <div>
          <h1>
            <span>
              <b>Mostre ou descreva.</b>
            </span>
            <span>
              <b>A peça nasce aqui.</b>
            </span>
          </h1>
          <p>Uma foto ou uma frase vira uma forma em 3D, no tamanho que você escolher e pronta para a sua impressora.</p>
          <button type="button" className="key" onClick={() => show(create.current)}>
            Criar uma peça
          </button>
        </div>
      </section>

      <section ref={create} className="ia-create" id="criar" aria-label="Criar uma peça">
        <AiForm
          offer={offer}
          account={account}
          onAsked={({ id: made }) => {
            choose(made);
            show(stage.current);
          }}
        />
        <div ref={stage} className="ia-side">
          <AiStage
            creation={creation}
            piece={piece}
            problem={lost ? "Não encontrei esta peça na sua conta." : problem}
            color={look.color}
            textured={textured && !!creation?.texture}
            onPortrait={onPortrait}
          >
            <div className="ia-balance">
              {!user ? (
                <Link to={loginPath("/estudio-ia")}>Entrar para ver os créditos</Link>
              ) : account?.exempt ? (
                <span>Conta da loja</span>
              ) : (
                account && (
                  <Link to="/planos">
                    <strong>{account.balance}</strong> {account.balance === 1 ? "crédito" : "créditos"}
                    {account.reserved > 0 && <em> · {plainCredits(account.reserved)} em uso</em>}
                  </Link>
                )
              )}
            </div>
          </AiStage>
          {done && creation && <AiDock creation={creation} piece={piece} desk={desk} account={account} look={look} onLook={changeLook} textured={textured} onTextured={setTextured} />}
          {offer?.demo && <p className="ia-demo">Modo de teste, sem a chave do Tripo: qualquer pedido devolve o mesmo vaso. Escreva “falhar” no texto para ver uma falha.</p>}
        </div>
      </section>

      <section className="ia-mine" id="criacoes">
        <h2>Minhas criações</h2>
        {user ? (
          <AiGallery current={id} onOpen={openPiece} onGone={(gone) => gone === id && choose(null)} />
        ) : (
          <p className="ia-none">
            Com a sua conta, cada peça gerada fica guardada aqui. <Link to={loginPath("/estudio-ia")}>Entrar ou criar conta</Link>
          </p>
        )}
      </section>
    </div>
  );
}
