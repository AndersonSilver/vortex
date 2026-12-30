import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import type { StudioAccountDTO, StudioDownloadDTO } from "@vortex/shared";
import { useToast } from "../../components/Toast";
import { extractErrorMessage } from "../../lib/api-client";
import { loginPath } from "../../lib/return-to";
import { downloadBlob } from "../../lib/three-mf";
import { useAuthStore } from "../../state/auth-store";
import { plainCredits, recipeOf, useDeleteDownload, useDownloads, useStudioAccount } from "../../studio/account";
import { cutoutOf } from "../../studio/catalog";
import { useMaterial } from "../../studio/MaterialSelect";
import { hexOf } from "../../studio/models";
import { StudioDialog } from "../../studio/parts";
import { produceAgain, savedProject } from "../../studio/produce";
import { Masthead } from "./Masthead";
import "../../studio/studio.css";

const when = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
const size = (bytes: number) => (bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`);

/** Onde o download abre de novo para mexer. */
const pathOf = (slug: string) => (slug.startsWith("pronto/") ? `/colecoes/${slug.slice(7)}` : `/personalizados/${slug}`);
const pictureOf = (item: StudioDownloadDTO) => (item.slug.startsWith("pronto/") ? cutoutOf(item.slug.slice(7)) : undefined) ?? item.thumb;

type Fact = { label: string; value: string; swatch?: string };

/** Os parâmetros do download, com os nomes que a bancada usa. */
async function factsOf(item: StudioDownloadDTO): Promise<Fact[]> {
  const recipe = await recipeOf(item.id);
  if (item.slug.startsWith("pronto/")) return [];
  if (item.slug.startsWith("kit/")) {
    const { name, theme } = recipe as { name?: string; theme?: string };
    return [...(name ? [{ label: "Nome", value: name }] : []), ...(theme ? [{ label: "Tema", value: theme }] : [])];
  }
  const { model, project } = await savedProject(item.slug, recipe);
  const texts = project.design.objects.flatMap((object) => (object.kind === "text" && object.text ? [{ label: "Texto", value: `${object.text} (${object.fontName})` }] : []));
  const fields = model.groups.flatMap((group) => group.fields).flatMap((field): Fact[] => {
    const value = project.params[field.key];
    if ("when" in field && field.when && !field.when(project.params)) return [];
    switch (field.kind) {
      case "mm":
        return [{ label: field.label, value: `${String(value).replace(".", ",")} ${field.unit ?? "mm"}`.trim() }];
      case "toggle":
        return [{ label: field.label, value: value ? "Sim" : "Não" }];
      case "choice":
      case "skin":
        return [{ label: field.label, value: field.options.find((option) => option.key === value)?.label ?? String(value) }];
      case "color":
        return [{ label: field.label, value: String(value), swatch: hexOf(value as `#${string}`, project.params) }];
      case "palettes":
        return value ? [{ label: field.label, value: String(value) }] : [];
      default:
        return [];
    }
  });
  return [...texts, ...(project.names ? [{ label: "Lista de nomes", value: project.names.replace(/\s*\n\s*/g, ", ") }] : []), ...fields];
}

/** Gaveta com tudo de uma peça da estante: o que ela é, como foi feita e o que dá para fazer com ela. */
function Drawer({ item, busy, onClose, onAgain, onReopen, onDelete }: { item: StudioDownloadDTO; busy: string | null; onClose: () => void; onAgain: () => void; onReopen: () => void; onDelete: () => void }) {
  const [facts, setFacts] = useState<Fact[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    panel.current?.focus();
    let alive = true;
    factsOf(item)
      .then((found) => alive && setFacts(found))
      .catch((reason) => alive && setError(reason instanceof Error && !("isAxiosError" in reason) ? reason.message : extractErrorMessage(reason, "Não consegui abrir os detalhes.")));
    return () => {
      alive = false;
    };
  }, [item]);
  const picture = pictureOf(item);
  return (
    <div className="drawer-back" onPointerDown={(event) => event.target === event.currentTarget && onClose()} onKeyDown={(event) => event.key === "Escape" && onClose()}>
      <div ref={panel} tabIndex={-1} className="drawer" role="dialog" aria-modal="true" aria-label={item.title}>
        <button type="button" className="drawer-close" aria-label="Fechar" onClick={onClose}>
          ×
        </button>
        <div className="drawer-piece">{picture && <img src={picture} alt="" />}</div>
        <h2>{item.title}</h2>
        <p>
          {item.modelName}. {item.summary}, {size(item.sizeBytes)}.
          <br />
          Baixado em {when(item.createdAt)}
          {item.credits > 0 && `, por ${plainCredits(item.credits)}`}.
        </p>
        <button type="button" className="key" disabled={busy !== null} onClick={onAgain}>
          {busy ?? "Baixar de novo"}
        </button>
        <button type="button" className="key-line" disabled={busy !== null} onClick={onReopen}>
          {item.slug.startsWith("pronto/") ? "Abrir a coleção" : "Fazer outro a partir deste"}
        </button>
        {facts && facts.length > 0 && (
          <dl className="facts">
            {facts.map((fact, index) => (
              <FactRow key={index} fact={fact} />
            ))}
          </dl>
        )}
        {!facts && !error && <p>Abrindo as medidas…</p>}
        {error && <p role="alert">{error}</p>}
        <button type="button" className="drawer-delete" onClick={onDelete}>
          Tirar da estante
        </button>
      </div>
    </div>
  );
}

const FactRow = ({ fact }: { fact: Fact }) => (
  <>
    <dt>{fact.label}</dt>
    <dd>
      {fact.swatch && <i style={{ background: fact.swatch }} />}
      {fact.value}
    </dd>
  </>
);

/** Saldo e extrato. Some enquanto a loja não cobra e a pessoa não tem crédito. */
function Balance({ account }: { account: StudioAccountDTO }) {
  const [open, setOpen] = useState(false);
  if (account.exempt || (!account.charging && account.balance === 0 && account.entries.length === 0)) return null;
  return (
    <>
      <div className="shelf-balance">
        <span>
          <strong>{account.balance}</strong> {account.balance === 1 ? "crédito" : "créditos"}
        </span>
        <button type="button" className="key-line" onClick={() => setOpen(true)}>
          Extrato
        </button>
      </div>
      {open && (
        <div className="st-dialog-overlay" onPointerDown={(event) => event.target === event.currentTarget && setOpen(false)} onKeyDown={(event) => event.key === "Escape" && setOpen(false)}>
          <div className="st-dialog shelf-statement" role="dialog" aria-modal="true" aria-label="Extrato de créditos">
            <h2>Extrato de créditos</h2>
            {account.entries.length === 0 && <p>Nada por aqui ainda.</p>}
            <dl className="facts">
              {account.entries.map((entry) => (
                <FactRow key={entry.id} fact={{ label: `${when(entry.createdAt)} · ${entry.note}`, value: `${entry.amount > 0 ? "+" : ""}${entry.amount}` }} />
              ))}
            </dl>
            <div className="st-dialog-actions">
              <button type="button" className="st-primary" autoFocus onClick={() => setOpen(false)}>
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** "dezembro de 2026" */
const monthOf = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

/** Peças de mostra para a estante de quem ainda não tem nada. */
const SAMPLES = ["trio-de-vasos", "arvore-de-encaixe", "torre-de-dados-castelo", "arraial-de-mesa"];

function EmptyShelf({ title, text, to, action }: { title: string; text: string; to: string; action: string }) {
  return (
    <div className="shelf-empty">
      <div className="shelf-call">
        <h2>{title}</h2>
        <p>{text}</p>
        <Link to={to} className="key">
          {action}
        </Link>
      </div>
      <ul className="shelf ghost" aria-hidden="true">
        {SAMPLES.map((slug) => (
          <li key={slug}>
            <span className="shelf-piece">
              <img src={cutoutOf(slug)} alt="" />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Tudo o que a conta já baixou. O arquivo não fica guardado: é gerado de novo, igual, a partir do desenho. */
export default function ShelfPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const user = useAuthStore((state) => state.user);
  const [page, setPage] = useState(0);
  const { data, isLoading, isError } = useDownloads(page);
  const { data: account } = useStudioAccount();
  const remove = useDeleteDownload();
  const [material] = useMaterial();
  const [busy, setBusy] = useState<string | null>(null);
  const [shown, setShown] = useState<StudioDownloadDTO | null>(null);
  const [removing, setRemoving] = useState<StudioDownloadDTO | null>(null);

  const last = data ? Math.max(0, Math.ceil(data.total / data.pageSize) - 1) : 0;
  // Apagou o único da última página: volta uma.
  useEffect(() => {
    if (data && page > last) setPage(last);
  }, [data, page, last]);

  /** Faz algo com o desenho guardado, com os botões da gaveta ocupados enquanto isso. */
  async function run(item: StudioDownloadDTO, text: string, work: (recipe: unknown) => unknown) {
    if (busy) return;
    setBusy(text);
    try {
      await work(await recipeOf(item.id));
    } catch (error) {
      showToast(error instanceof Error && !("isAxiosError" in error) ? error.message : extractErrorMessage(error, "Não consegui abrir este download."), "error");
    } finally {
      setBusy(null);
    }
  }
  const again = (item: StudioDownloadDTO) =>
    run(item, "Gerando…", async (recipe) => {
      const made = await produceAgain(item.slug, recipe, material, setBusy);
      downloadBlob(made.blob, made.fileName);
      showToast(`Arquivo gerado de novo: ${made.summary}.${made.caution && ` ${made.caution}`}`, made.caution ? "info" : "success");
    });
  const reopen = (item: StudioDownloadDTO) => run(item, "Abrindo…", (recipe) => navigate(pathOf(item.slug), { state: item.slug.startsWith("pronto/") ? null : { project: recipe } }));

  const months = new Map<string, StudioDownloadDTO[]>();
  for (const item of data?.items ?? []) months.set(monthOf(item.createdAt), [...(months.get(monthOf(item.createdAt)) ?? []), item]);

  return (
    <div className="shelves">
      <Masthead title="Estante" lead="Cada arquivo que você baixa vira uma peça aqui. Pegue uma para baixar de novo ou partir dela para outra.">
        {account && <Balance account={account} />}
      </Masthead>
      {!user ? (
        <EmptyShelf title="Monte a sua estante" text="Com a sua conta, tudo o que você baixar fica guardado aqui, em qualquer aparelho." to={loginPath(pathname)} action="Entrar ou criar conta" />
      ) : isError ? (
        <p className="pz-empty">Não foi possível carregar a sua estante. Tente de novo em instantes.</p>
      ) : isLoading || !data ? (
        <p className="pz-empty">Carregando…</p>
      ) : data.total === 0 ? (
        <EmptyShelf title="Falta a primeira peça" text="Escolha um modelo, faça o seu desenho e baixe. Ele aparece aqui." to="/personalizados" action="Escolher um modelo" />
      ) : (
        <>
          {[...months].map(([month, items]) => (
            <section key={month}>
              <h2 className="shelf-month">{month}</h2>
              <ul className="shelf">
                {items.map((item, index) => {
                  const picture = pictureOf(item);
                  return (
                    <li key={item.id} style={{ "--i": index } as CSSProperties}>
                      <button type="button" className="shelf-piece" onClick={() => setShown(item)}>
                        {picture && <img src={picture} alt="" loading="lazy" />}
                        <span>{item.title}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {last > 0 && (
            <nav className="shelf-pages" aria-label="Páginas">
              <button type="button" className="key-line" disabled={page === 0} onClick={() => setPage(page - 1)}>
                ← Mais novos
              </button>
              {page + 1} de {last + 1}
              <button type="button" className="key-line" disabled={page >= last} onClick={() => setPage(page + 1)}>
                Mais antigos →
              </button>
            </nav>
          )}
        </>
      )}
      {shown && (
        <Drawer
          item={shown}
          busy={busy}
          onClose={() => setShown(null)}
          onAgain={() => void again(shown)}
          onReopen={() => void reopen(shown)}
          onDelete={() => {
            setRemoving(shown);
            setShown(null);
          }}
        />
      )}
      {removing && (
        <StudioDialog
          request={{
            title: "Tirar da estante?",
            message: `"${removing.title}" e o desenho dele saem da sua conta.${account?.charging && !account.exempt ? " Se quiser o mesmo arquivo depois, ele volta a custar crédito." : ""}`,
            confirmLabel: "Tirar",
            danger: true,
            onConfirm: () => remove.mutate(removing.id, { onError: (error) => showToast(extractErrorMessage(error, "Não consegui tirar da estante."), "error") }),
          }}
          onClose={() => setRemoving(null)}
        />
      )}
    </div>
  );
}
