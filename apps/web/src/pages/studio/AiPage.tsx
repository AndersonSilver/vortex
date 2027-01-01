/** Estúdio IA: uma foto ou uma frase vira uma peça em 3D, pronta para imprimir. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { useToast } from "../../components/Toast";
import { usePageTitle } from "../../lib/page-title";
import { loginPath } from "../../lib/return-to";
import { useAuthStore } from "../../state/auth-store";
import { plainCredits, useStudioAccount } from "../../studio/account";
import { AiDock, AiImageDock } from "../../studio/ai/AiDock";
import { AiForm } from "../../studio/ai/AiForm";
import { AiGallery } from "../../studio/ai/AiGallery";
import { PaintTools } from "../../studio/ai/AiPaint";
import { AiStage } from "../../studio/ai/AiStage";
import { isOpen, useAiOffer, useCreation, useCreations, usePatchCreation, useRefreshAi, useSentImage, useSentPhoto } from "../../studio/ai/data";
import { usePainting } from "../../studio/ai/painting";
import { thumbOf, type Photo } from "../../studio/ai/photo";
import { bedOf, keepLook, layOn, moved, paintOf, postureOf, readLook, usePiece, useStance, useWalls, type Look } from "../../studio/ai/piece";
import { calm } from "../../studio/motion";
import { useMeshDesk } from "../../studio/workshop/mesh-desk";
import "../../studio/studio.css";
import "../../studio/ai/ai.css";

/** Até esta largura as colunas viram uma só, e a página rola. */
const STACKED = window.matchMedia("(max-width: 1100px)");

export default function AiPage() {
  usePageTitle("Estúdio IA");
  const { showToast } = useToast();
  const user = useAuthStore((state) => state.user);
  const { data: account } = useStudioAccount();
  const { data: offer } = useAiOffer();
  const { data: list } = useCreations();
  const desk = useMeshDesk(true);
  const patch = usePatchCreation();
  const refresh = useRefreshAi();
  const { hash } = useLocation();
  const [query, setQuery] = useSearchParams();
  const stage = useRef<HTMLDivElement>(null);

  // Sem uma peça no endereço, o palco fica com a que está sendo feita.
  const asked = query.get("peca");
  const id = user ? (asked ?? list?.items.find(isOpen)?.id ?? null) : null;
  const { data: creation = null, isError: lost } = useCreation(id);
  const image = creation?.mode === "image";
  const { piece, problem } = usePiece(desk, creation?.status === "done" && !image ? creation.id : null, !!creation?.parts);
  const choose = useCallback((next: string | null) => setQuery(next ? { peca: next } : {}, { replace: true, preventScrollReset: true }), [setQuery]);

  const [look, setLook] = useState<Look>(() => readLook(""));
  const [textured, setTextured] = useState(true);
  const [part, setPart] = useState<number | null>(null);
  useEffect(() => {
    setPart(null);
    if (!id) return;
    setLook(readLook(id));
    setTextured(true);
  }, [id]);
  const changeLook = (next: Look) => {
    setLook(next);
    if (id) keepLook(id, next);
  };

  const painting = usePainting({ desk, creation, piece, look, onLook: changeLook, textured: textured && !!creation?.texture, onTextured: setTextured });

  // Tamanho, posição e base plana.
  const ready = piece?.ready ?? null;
  const stance = useStance(desk, ready, look);
  const walls = useWalls(desk, ready);
  const posture = useMemo(() => (ready && stance ? postureOf(ready.opened, stance, look) : null), [ready, stance, look]);
  const [adjusting, setAdjusting] = useState(false);
  const [laying, setLaying] = useState(false);
  const [thin, setThin] = useState(0);
  useEffect(() => setAdjusting(false), [id]);
  useEffect(() => setLaying(false), [id, adjusting]);
  const busy = painting.mode !== null || adjusting;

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
    // Com o palco à vista, a própria peça dá a notícia.
    if (creation.status === "done" && STACKED.matches) showToast(`Sua ${creation.mode === "image" ? "imagem" : "peça"} está pronta: ${creation.title}.`, "success");
  }, [creation, refresh, choose, showToast]);

  const portrait = useRef(creation);
  portrait.current = creation;
  const onPortrait = useCallback(
    (of: string, thumb: string, fresh = false) => {
      if (portrait.current?.id === of && (fresh || !portrait.current.thumb)) patch.mutate({ id: of, thumb });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const [scrolls, setScrolls] = useState(STACKED.matches);
  useEffect(() => {
    const change = () => setScrolls(STACKED.matches);
    STACKED.addEventListener("change", change);
    return () => STACKED.removeEventListener("change", change);
  }, []);

  // A foto do palco: a que acabou de ser escolhida, e a do servidor para quem volta à página com a peça sendo feita.
  const [picked, setPicked] = useState<string | null>(null);
  const [asking, setAsking] = useState<{ id: string; photo: string | null } | null>(null);
  const own = asking?.id === id ? asking : null;
  const kept = useSentPhoto(creation && isOpen(creation) && !own && creation.photos > 0 ? creation.id : null);
  // A imagem gerada: fica no palco e já entra como a foto do próximo pedido.
  const { data: drawn, isError: undrawn } = useSentImage(image && creation?.status === "done" ? creation.id : null);
  const [made, setMade] = useState<Photo | null>(null);
  const prompt = creation?.prompt ?? "";
  const unseen = image && !creation?.thumb ? id : null;
  useEffect(() => {
    if (!drawn || !id) return setMade(null);
    let alive = true;
    void fetch(drawn)
      .then((answer) => answer.blob())
      .then((blob) => alive && setMade({ blob, url: drawn, prompt }));
    if (unseen) void thumbOf(drawn).then((thumb) => alive && thumb && patch.mutate({ id: unseen, thumb }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawn, id, prompt]);
  const [again, setAgain] = useState<{ prompt: string } | null>(null);
  const [echo, setEcho] = useState<HTMLElement | null>(null);

  const photo = drawn ? drawn : !creation ? (id ? null : picked) : isOpen(creation) || creation.status === "done" ? (own ? own.photo : (kept ?? null)) : picked !== own?.photo ? picked : null;

  // No celular o palco fica acima do pedido: quem gera ou abre uma peça é levado até ele.
  const showStage = () => scrolls && stage.current?.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" });
  useEffect(() => {
    if (!busy) return;
    setPart(null);
    // Ajustando, o palco gruda no alto: quem tem de subir é a página.
    if (adjusting && scrolls) window.scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" });
    else showStage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy]);
  // Endereço com a parte da página, como o que vem da Estante.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const openPiece = (next: string) => {
    choose(next);
    showStage();
  };

  const done = creation?.status === "done";
  const paint = useMemo(() => paintOf(look, piece?.ready?.parts?.length ?? 1), [look, piece]);
  return (
    <div className={`ia${busy ? " solo" : ""}${adjusting ? " adjusting" : painting.mode ? " painting" : ""}`}>
      {(creation || photo) && <h1 className="ia-hidden">Estúdio IA</h1>}
      <AiForm
        offer={offer}
        account={account}
        onPhoto={setPicked}
        made={made}
        again={again}
        echo={echo}
        onSwap={() => drawn && choose(null)}
        onAsked={({ id: made, photos }) => {
          setAsking({ id: made, photo: photos > 0 ? picked : null });
          choose(made);
          showStage();
        }}
      />

      <div ref={stage} className="ia-center">
        <AiStage
          creation={creation}
          piece={piece}
          problem={lost ? "Não encontrei esta peça na sua conta." : undrawn ? "Não consegui trazer a imagem. Veja a sua conexão e abra de novo." : problem}
          paint={paint}
          textured={textured && !!creation?.texture}
          apart={look.loose && !adjusting}
          part={part}
          onPart={setPart}
          photo={photo}
          scrolls={scrolls}
          onPortrait={onPortrait}
          painting={painting}
          posture={posture}
          moved={moved(look)}
          adjusting={adjusting}
          bed={(ready && stance && bedOf(ready.opened, stance, look)) || 256}
          onLay={
            laying
              ? (out) => {
                  setLaying(false);
                  changeLook({ ...look, way: layOn(look, out), spin: 0 });
                }
              : null
          }
          thin={walls && thin ? { walls, count: thin } : null}
          tools={<PaintTools painting={painting} />}
          onEcho={setEcho}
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
        {offer?.demo && <p className="ia-demo">Modo de teste, sem a chave do Tripo: qualquer pedido devolve o mesmo vaso (em partes: corpo, tampa e puxador). Escreva “falhar” no texto para ver uma falha.</p>}
      </div>

      <div className="ia-right">
        <section className="ia-mine" id="criacoes" aria-labelledby="ia-mine-title">
          <header>
            <h2 id="ia-mine-title">Minhas criações</h2>
            {creation && !isOpen(creation) && (
              <button type="button" onClick={() => choose(null)}>
                Nova criação
              </button>
            )}
          </header>
          {user ? (
            <AiGallery current={id} onOpen={openPiece} onGone={(gone) => gone === id && choose(null)} />
          ) : (
            <p className="ia-none">
              Com a sua conta, cada peça gerada fica guardada aqui. <Link to={loginPath("/estudio-ia")}>Entrar ou criar conta</Link>
            </p>
          )}
        </section>
        {done && creation && image && (
          <AiImageDock
            creation={creation}
            url={drawn}
            onAgain={() => {
              setAgain({ prompt: creation.prompt });
              choose(null);
            }}
          />
        )}
        {done && creation && !image && <AiDock creation={creation} piece={piece} desk={desk} account={account} look={look} onLook={changeLook} textured={textured} onTextured={setTextured} part={part} onPart={setPart} painting={painting} stance={stance} walls={walls} adjusting={adjusting} onAdjusting={setAdjusting} laying={laying} onLaying={setLaying} onThin={setThin} />}
      </div>
    </div>
  );
}
