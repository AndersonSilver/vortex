import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { CREDIT_PACKS, CREDITS_PER_BATCH, CREDITS_PER_FILE, CYCLE_MONTHS, STUDIO_PLANS, type CardInput, type CreditPack, type CreditPurchaseDTO, type PlanCycle } from "@vortex/shared";
import { useToast } from "../../components/Toast";
import { useStoreSettings } from "../../hooks/useSettings";
import { extractErrorMessage } from "../../lib/api-client";
import { brl } from "../../lib/format";
import { takesCard } from "../../lib/mercadopago";
import { loginPath } from "../../lib/return-to";
import { useAuthStore } from "../../state/auth-store";
import { plainCredits, useBuyCredits, usePurchase, useStudioAccount } from "../../studio/account";
import { cutoutOf } from "../../studio/catalog";
import { ClubStrip } from "../../studio/ClubStrip";
import { Picture } from "../../studio/gallery";
import { qrImage } from "../../studio/qr-image";
import { CardForm } from "./CardForm";
import { Masthead } from "./Masthead";
import { PlanTill } from "./PlanTill";
import "../../studio/studio.css";
import "./credits.css";

type Method = "pix" | "card";

const PRICES = [
  { what: "Primeiro arquivo da conta", cost: 0 },
  { what: "Baixar um arquivo", cost: CREDITS_PER_FILE },
  { what: "Kit, ou vários nomes no mesmo arquivo", cost: CREDITS_PER_BATCH },
  { what: "Baixar de novo um arquivo da Estante", cost: 0 },
  { what: "Ferramentas da Oficina e peças de teste", cost: 0 },
];

const RULES = [
  { what: "Coleção do mês", rule: "Só para quem assina, em qualquer plano" },
  { what: "Crédito de plano que sobra", rule: "Passa para o mês seguinte, até um mês de plano" },
  { what: "Crédito avulso", rule: "Não vence" },
];

type Mode = "mensal" | "anual" | "avulso";
const MODES: Record<Mode, ReactNode> = {
  mensal: "Mensal",
  anual: (
    <>
      Anual <small>2 meses grátis</small>
    </>
  ),
  avulso: "Avulso",
};
const CYCLES: Record<"mensal" | "anual", PlanCycle> = { mensal: "month", anual: "year" };

/** Quanto falta, em minutos e segundos. Para em zero. */
function useCountdown(until: string | null): string | null {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!until) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [until]);
  if (!until) return null;
  const left = Math.max(0, Math.round((Date.parse(until) - now) / 1000));
  return left === 0 ? null : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
}

/** O Pix gerado, à espera do pagamento. */
function PixCode({ purchase, onRenew }: { purchase: CreditPurchaseDTO; onRenew: () => void }) {
  const { showToast } = useToast();
  const left = useCountdown(purchase.expiresAt);
  const code = purchase.pixCode;
  const image = useMemo(() => (code ? qrImage(code) : null), [code]);
  if (!left || !code || !image) {
    return (
      <div className="cr-state">
        <h2>Este Pix venceu</h2>
        <p>Nada foi cobrado. Se você acabou de pagar, espere um pouco: os créditos entram sozinhos.</p>
        <button type="button" className="key" onClick={onRenew}>
          Gerar outro Pix
        </button>
      </div>
    );
  }
  return (
    <div className="cr-pix">
      <svg viewBox={`0 0 ${image.side} ${image.side}`} shapeRendering="crispEdges" role="img" aria-label="QR code do Pix">
        <rect width={image.side} height={image.side} fill="#fff" />
        <path d={image.path} fill="#14111c" />
      </svg>
      <p>Aponte a câmera pelo app do banco ou use o copia e cola.</p>
      <button
        type="button"
        className="key"
        onClick={() =>
          navigator.clipboard.writeText(code).then(
            () => showToast("Código copiado. Cole no app do banco.", "success"),
            () => showToast("Não consegui copiar. Selecione o código e copie à mão.", "error"),
          )
        }
      >
        Copiar código Pix
      </button>
      <input readOnly value={code} aria-label="Código Pix copia e cola" onFocus={(event) => event.target.select()} />
      <p className="cr-wait" role="status">
        <i aria-hidden="true" />
        Esperando o pagamento. Vence em {left}.
      </p>
    </div>
  );
}

/** O caixa: escolhe como pagar, paga e vê os créditos entrarem. */
function Till({ pack }: { pack: CreditPack }) {
  const { showToast } = useToast();
  const { state } = useLocation();
  const back = (state as { from?: string } | null)?.from;
  const { data: account } = useStudioAccount();
  const [query, setQuery] = useSearchParams();
  const [method, setMethod] = useState<Method>("pix");
  const buy = useBuyCredits();
  const { data: purchase } = usePurchase(query.get("compra"));

  const follow = useCallback(
    (id: string | null) =>
      setQuery(
        (current) => {
          const next = new URLSearchParams(current);
          if (id) next.set("compra", id);
          else next.delete("compra");
          return next;
        },
        { replace: true, state },
      ),
    [setQuery, state],
  );
  const payPix = () =>
    buy.mutate({ pack: pack.key as never }, { onSuccess: (made) => follow(made.id), onError: (error) => showToast(extractErrorMessage(error, "Não consegui gerar o Pix. Tente de novo."), "error") });

  const payCard = async (card: CardInput) => follow((await buy.mutateAsync({ pack: pack.key as never, card })).id);

  if (purchase?.status === "approved") {
    return (
      <div className="cr-state done">
        <h2>{plainCredits(purchase.credits)} na sua conta</h2>
        <p>
          Pagamento de {brl(purchase.amount)} aprovado.
          {account && ` Seu saldo agora é ${account.balance}.`}
        </p>
        <Link to={back ?? "/personalizados"} className="key">
          {back ? "Voltar ao meu desenho" : "Escolher um modelo"}
        </Link>
        <button type="button" className="key-line" onClick={() => follow(null)}>
          Comprar mais
        </button>
      </div>
    );
  }
  if (purchase && purchase.status !== "pending") {
    return (
      <div className="cr-state">
        <h2>{purchase.status === "refunded" ? "Compra devolvida" : purchase.status === "rejected" ? "Pagamento não aprovado" : "Compra cancelada"}</h2>
        <p>{purchase.problem ?? (purchase.status === "refunded" ? "O valor voltou para você e os créditos saíram da conta." : "Nada foi cobrado.")}</p>
        <button
          type="button"
          className="key"
          onClick={() => follow(null)}
        >
          Tentar de novo
        </button>
      </div>
    );
  }
  if (purchase?.method === "card") {
    return (
      <div className="cr-state">
        <h2>Pagamento em análise</h2>
        <p className="cr-wait" role="status">
          <i aria-hidden="true" />O banco está conferindo. Pode fechar esta tela: os créditos entram sozinhos.
        </p>
      </div>
    );
  }
  return (
    <>
      <header>
        <h2>{plainCredits(pack.credits)}</h2>
        <strong>{brl(pack.price)}</strong>
      </header>
      {purchase ? (
        <PixCode purchase={purchase} onRenew={() => { follow(null); payPix(); }} />
      ) : (
        <>
          {takesCard && (
            <div className="st-segment" role="group" aria-label="Forma de pagamento">
              {(["pix", "card"] as const).map((key) => (
                <button key={key} type="button" className={method === key ? "active" : ""} aria-pressed={method === key} onClick={() => setMethod(key)}>
                  {key === "pix" ? "Pix" : "Cartão"}
                </button>
              ))}
            </div>
          )}
          {method === "pix" ? (
            <div className="cr-pay">
              <p>O QR code aparece aqui e os créditos entram assim que o banco confirmar.</p>
              <button type="button" className="key" disabled={buy.isPending} onClick={payPix}>
                {buy.isPending ? "Gerando…" : "Gerar Pix"}
              </button>
            </div>
          ) : (
            <div className="cr-card">
              <CardForm amount={pack.price} onPay={payCard} />
              <p>À vista. Os dados do cartão vão direto para o Mercado Pago e não passam pela Vórtex.</p>
            </div>
          )}
        </>
      )}
    </>
  );
}

interface Offer {
  key: string;
  art: string;
  title: ReactNode;
  lines: ReactNode;
  mine?: boolean;
}

/** Planos e pacotes de um lado, o caixa do outro. Com a cobrança desligada os preços aparecem, mas nada é vendido. */
export default function CreditsPage() {
  const { pathname, search, state } = useLocation();
  /** Depois do login a pessoa volta com o plano ou o pacote que escolheu. */
  const signIn = loginPath(pathname + search);
  const [query, setQuery] = useSearchParams();
  const { data: settings } = useStoreSettings();
  const user = useAuthStore((store) => store.user);
  const { data: account } = useStudioAccount();
  const { data: purchase } = usePurchase(query.get("compra"));
  const till = useRef<HTMLElement>(null);
  const mine = account?.subscription;
  const free = settings?.creditsEnabled === false && user?.role !== "admin";

  const asked = query.get("modo");
  const mode: Mode = query.has("compra") ? "avulso" : asked && asked in MODES ? (asked as Mode) : mine?.cycle === "year" ? "anual" : "mensal";
  const cycle = mode === "avulso" ? null : CYCLES[mode];
  const pack = CREDIT_PACKS.find(({ key }) => key === (purchase?.pack ?? query.get("pacote"))) ?? CREDIT_PACKS[1];
  const plan = STUDIO_PLANS.find(({ key }) => key === (query.get("plano") ?? mine?.plan)) ?? STUDIO_PLANS[1];
  const go = (next: Record<string, string>) => setQuery(next, { replace: true, state });

  const offers: Offer[] = cycle
    ? STUDIO_PLANS.map(({ key, name, about, credits, price }) => ({
        key,
        art: `plano-${key}`,
        title: name,
        mine: mine?.plan === key && mine.cycle === cycle,
        lines: (
          <>
            <span>{about}</span>
            <b>
              {brl(price[cycle])} <small>{cycle === "month" ? "por mês" : "por ano"}</small>
            </b>
            <em>{plainCredits(credits)} por mês</em>
            <span>Usando todos, {brl(price[cycle] / CYCLE_MONTHS[cycle] / credits)} cada</span>
          </>
        ),
      }))
    : CREDIT_PACKS.map(({ key, credits, price }) => ({
        key,
        art: `creditos-${key}`,
        title: (
          <>
            {credits} <small>créditos</small>
          </>
        ),
        lines: (
          <>
            <b>{brl(price)}</b>
            <span>{brl(price / credits)} por arquivo</span>
          </>
        ),
      }));

  return (
    <div className="ct ct-alone cr">
      <div className="ct-main">
        <Masthead title="Planos" lead={`Assine e receba créditos todo mês, ou compre só quando precisar. ${plainCredits(CREDITS_PER_FILE)} baixa um arquivo pronto para imprimir.`}>
          {account && !account.exempt && (
            <p className="cr-balance">
              <strong>{account.balance}</strong> {Math.abs(account.balance) === 1 ? "crédito" : "créditos"} na conta
            </p>
          )}
        </Masthead>
            <div className="st-segment cr-mode" role="group" aria-label="Como comprar">
              {(Object.keys(MODES) as Mode[]).map((key) => (
                <button key={key} type="button" className={key === mode ? "active" : ""} aria-pressed={key === mode} onClick={() => go({ modo: key, ...(key !== "avulso" && query.has("plano") && { plano: plan.key }) })}>
                  {MODES[key]}
                </button>
              ))}
            </div>
            <div className="cr-shop">
              <div key={cycle ? "planos" : "pacotes"} className={`cr-packs${cycle ? " cr-plans" : ""}`} role="group" aria-label={cycle ? "Planos" : "Pacotes"}>
                {offers.map(({ key, art, title, lines, mine: owned }) => (
                  <button
                    key={key}
                    type="button"
                    className="cr-pack"
                    aria-pressed={key === (cycle ? plan.key : pack.key)}
                    onClick={() => {
                      go(cycle ? { modo: mode, plano: key } : { modo: mode, pacote: key });
                      // Em tela estreita o caixa fica embaixo dos cards.
                      if (window.matchMedia("(max-width: 1100px)").matches) till.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                  >
                    <span className="ct-art">
                      <Picture src={cutoutOf(art)!} />
                      {owned && <i>Seu plano</i>}
                    </span>
                    <strong>{title}</strong>
                    {lines}
                  </button>
                ))}
              </div>
              <section ref={till} className="cr-till" aria-label="Pagamento">
                {free ? (
                  <div className="cr-state">
                    <h2>Baixar está liberado</h2>
                    <p>Os planos ainda não abriram: por enquanto nenhum arquivo gasta crédito e não há nada para pagar.{user ? "" : " Crie a sua conta para guardar tudo o que baixar."}</p>
                    <Link to={user ? "/personalizados" : signIn} className="key">
                      {user ? "Escolher um modelo" : "Entrar ou criar conta"}
                    </Link>
                  </div>
                ) : !user ? (
                  <div className="cr-state">
                    <h2>{cycle ? "Entre para assinar" : "Entre para comprar"}</h2>
                    <p>Os créditos ficam na sua conta e valem em qualquer aparelho.</p>
                    <Link to={signIn} className="key">
                      Entrar ou criar conta
                    </Link>
                  </div>
                ) : cycle ? (
                  <PlanTill plan={plan} cycle={cycle} onShowMine={() => mine && go({ modo: mine.cycle === "year" ? "anual" : "mensal", plano: mine.plan })} />
                ) : (
                  <Till pack={pack} />
                )}
              </section>
              <section className="cr-costs">
                <h2>Quanto gasta</h2>
                <dl>
                  {PRICES.map(({ what, cost }) => (
                    <div key={what}>
                      <dt>{what}</dt>
                      <dd>{cost === 0 ? "Grátis" : plainCredits(cost)}</dd>
                    </div>
                  ))}
                  {RULES.map(({ what, rule }) => (
                    <div key={what}>
                      <dt>{what}</dt>
                      <dd className="rule">{rule}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            </div>
        <div className="cr-club">
          <ClubStrip />
        </div>
      </div>
    </div>
  );
}
