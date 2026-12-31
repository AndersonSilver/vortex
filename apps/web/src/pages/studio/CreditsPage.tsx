import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { CardPayment } from "@mercadopago/sdk-react";
import { CREDIT_PACKS, CREDITS_PER_BATCH, CREDITS_PER_FILE, type CreditPack, type CreditPurchaseDTO } from "@vortex/shared";
import { useToast } from "../../components/Toast";
import { useStoreSettings } from "../../hooks/useSettings";
import { extractErrorMessage } from "../../lib/api-client";
import { brl } from "../../lib/format";
import { ensureMercadoPagoInitialized, takesCard } from "../../lib/mercadopago";
import { loginPath } from "../../lib/return-to";
import { useAuthStore } from "../../state/auth-store";
import { plainCredits, useBuyCredits, usePurchase, useStudioAccount } from "../../studio/account";
import { cutoutOf } from "../../studio/catalog";
import { Picture } from "../../studio/gallery";
import { qrImage } from "../../studio/qr-image";
import { Masthead } from "./Masthead";
import "../../studio/studio.css";
import "./credits.css";

type Method = "pix" | "card";

/** O formulário de cartão é do Mercado Pago; aqui entram só as cores da casa. */
const CARD_LOOK = {
  paymentMethods: { maxInstallments: 1 },
  visual: {
    hideFormTitle: true,
    style: {
      theme: "dark",
      customVariables: { baseColor: "#7548f5", baseColorFirstVariant: "#8b63ff", baseColorSecondVariant: "#5f35d8", buttonTextColor: "#ffffff", formBackgroundColor: "#16131e", inputBackgroundColor: "#1b1823", formPadding: "0px", borderRadiusMedium: "8px", borderRadiusLarge: "8px" },
    },
  },
};

const PRICES = [
  { what: "Baixar um arquivo", cost: CREDITS_PER_FILE },
  { what: "Kit, ou vários nomes no mesmo arquivo", cost: CREDITS_PER_BATCH },
  { what: "Baixar de novo um arquivo da Estante", cost: 0 },
  { what: "Ferramentas da Oficina e peças de teste", cost: 0 },
];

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
  const { pathname, state } = useLocation();
  const back = (state as { from?: string } | null)?.from;
  const user = useAuthStore((store) => store.user);
  const { data: account } = useStudioAccount();
  const [query, setQuery] = useSearchParams();
  const [method, setMethod] = useState<Method>("pix");
  /** Muda a cada recusa: o cartão já usado não vale para outra tentativa, então o formulário recomeça. */
  const [attempt, setAttempt] = useState(0);
  const buy = useBuyCredits();
  const { data: purchase } = usePurchase(query.get("compra"));

  useEffect(ensureMercadoPagoInitialized, []);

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

  // O Mercado Pago recria o formulário quando estes mudam; por isso ficam guardados.
  const email = user?.email;
  const initialization = useMemo(() => ({ amount: pack.price, ...(email && { payer: { email } }) }), [pack.price, email]);
  const latest = useRef({ buy, follow, pack, showToast });
  latest.current = { buy, follow, pack, showToast };
  const payCard = useCallback(async (form: { token: string; payment_method_id: string; issuer_id?: string; payer: { identification?: { type?: string; number?: string } } }) => {
    const { buy, follow, pack, showToast } = latest.current;
    const { type, number } = form.payer.identification ?? {};
    try {
      const made = await buy.mutateAsync({
        pack: pack.key as never,
        card: {
          token: form.token,
          paymentMethodId: form.payment_method_id,
          ...(form.issuer_id && { issuerId: String(form.issuer_id) }),
          document: { type: type === "CNPJ" ? "CNPJ" : "CPF", number: (number ?? "").replace(/\D/g, "") },
        },
      });
      follow(made.id);
    } catch (error) {
      showToast(extractErrorMessage(error, "Não consegui concluir o pagamento."), "error");
      setAttempt((current) => current + 1);
    }
  }, []);
  const cardFailed = useCallback((error: unknown) => console.error("Formulário de cartão do Mercado Pago:", error), []);

  if (!user) {
    return (
      <div className="cr-state">
        <h2>Entre para comprar</h2>
        <p>Os créditos ficam na sua conta e valem em qualquer aparelho.</p>
        <Link to={loginPath(pathname)} className="key">
          Entrar ou criar conta
        </Link>
      </div>
    );
  }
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
          onClick={() => {
            setAttempt((current) => current + 1);
            follow(null);
          }}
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
              <CardPayment key={`${pack.key}-${attempt}`} initialization={initialization} customization={CARD_LOOK} onSubmit={payCard as never} onError={cardFailed} />
              <p>À vista. Os dados do cartão vão direto para o Mercado Pago e não passam pela Vórtex.</p>
            </div>
          )}
        </>
      )}
    </>
  );
}

/** Venda de créditos: os pacotes de um lado, o caixa do outro. */
export default function CreditsPage() {
  const { state } = useLocation();
  const [query, setQuery] = useSearchParams();
  const { data: settings } = useStoreSettings();
  const user = useAuthStore((store) => store.user);
  const { data: account } = useStudioAccount();
  const { data: purchase } = usePurchase(query.get("compra"));
  const till = useRef<HTMLElement>(null);
  const wanted = purchase?.pack ?? query.get("pacote");
  const pack = CREDIT_PACKS.find(({ key }) => key === wanted) ?? CREDIT_PACKS[1];
  const free = settings?.creditsEnabled === false && user?.role !== "admin";
  return (
    <div className="ct ct-alone cr">
      <div className="ct-main">
        <Masthead title="Créditos" lead={`${plainCredits(CREDITS_PER_FILE)} baixa um arquivo pronto para imprimir. Você só paga pelo que levar.`}>
          {account && !account.exempt && (
            <p className="cr-balance">
              <strong>{account.balance}</strong> {Math.abs(account.balance) === 1 ? "crédito" : "créditos"} na conta
            </p>
          )}
        </Masthead>
        {free ? (
          <div className="cr-state cr-free">
            <h2>Baixar está liberado</h2>
            <p>Por enquanto nenhum arquivo gasta crédito, então não há nada para comprar.</p>
            <Link to="/personalizados" className="key">
              Escolher um modelo
            </Link>
          </div>
        ) : (
          <div className="cr-shop">
            <div className="cr-packs" role="group" aria-label="Pacotes">
              {CREDIT_PACKS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className="cr-pack"
                  aria-pressed={item.key === pack.key}
                  onClick={() => {
                    setQuery({ pacote: item.key }, { replace: true, state });
                    // Em tela estreita o caixa fica embaixo dos pacotes.
                    if (window.matchMedia("(max-width: 1100px)").matches) till.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                >
                  <span className="ct-art">
                    <Picture src={cutoutOf(`creditos-${item.key}`)!} />
                  </span>
                  <strong>
                    {item.credits} <small>créditos</small>
                  </strong>
                  <b>{brl(item.price)}</b>
                  <span>{brl(item.price / item.credits)} por arquivo</span>
                </button>
              ))}
            </div>
            <section ref={till} className="cr-till" aria-label="Pagamento">
              <Till pack={pack} />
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
              </dl>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
