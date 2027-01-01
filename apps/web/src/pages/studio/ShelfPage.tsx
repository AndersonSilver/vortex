import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import type { PersonalizedProductDetailDTO, StudioAccountDTO, StudioDownloadDTO } from "@vortex/shared";
import shelfPicture from "../../assets/estante.webp";
import { Waiting } from "../../components/PageGuard";
import { useToast } from "../../components/Toast";
import { usePersonalizationFonts, usePersonalizedProducts } from "../../hooks/usePersonalization";
import { api, extractErrorMessage } from "../../lib/api-client";
import { loginPath } from "../../lib/return-to";
import { useAuthStore } from "../../state/auth-store";
import { downloadAgain, plainCredits, recipeOf, useDeleteDownload, useDownloads, useStudioAccount, type ShelfKind } from "../../studio/account";
import { recentDownloads } from "../../studio/recent";
import { catalogOf, cutoutOf } from "../../studio/catalog";
import { Grid, Picture, Section, SideIndex, Tile, type IndexLine } from "../../studio/gallery";
import { useMaterial } from "../../studio/MaterialSelect";
import { ModelCard } from "../../studio/ModelCard";
import { hexOf, MODELS, type StudioModel } from "../../studio/models";
import { StudioDialog } from "../../studio/parts";
import type { Project } from "../../studio/produce";
import { projectOf } from "../../studio/recipe";
import { Refusal } from "../../studio/refusal";
import { SearchBox } from "../../studio/SearchBox";
import { AiPicture } from "../../studio/ai/AiGallery";
import { useCreations } from "../../studio/ai/data";
import { Masthead } from "./Masthead";
import "../../studio/studio.css";
import "../../studio/ai/ai.css";

const when = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
const size = (bytes: number) => (bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`);

/** Onde o download abre de novo para mexer. */
const pathOf = (slug: string) => (slug.startsWith("pronto/") ? `/colecoes/${slug.slice(7)}` : `/personalizados/${slug}`);
const pictureOf = (item: StudioDownloadDTO) => (item.slug.startsWith("pronto/") ? cutoutOf(item.slug.slice(7)) : undefined) ?? item.thumb;

/** O projeto guardado num download, conferido e pronto para montar. */
async function savedProject(slug: string, recipe: unknown): Promise<{ product: PersonalizedProductDetailDTO; model: StudioModel; project: Project }> {
  const { data: product } = await api.get<PersonalizedProductDetailDTO>(`/personalization/products/${slug}`).catch(() => {
    throw new Refusal("Este modelo saiu do estúdio.");
  });
  const model = MODELS[product.previewTemplate];
  const project = projectOf(
    recipe,
    model,
    product.fonts.map((font) => font.fileUrl),
  );
  if (!project) throw new Refusal("Não consegui abrir este desenho.");
  return { product, model, project };
}

type Fact = { label: string; value: string; swatch?: string };

/** Os parâmetros do download, com os nomes que a bancada usa. */
async function factsOf(item: StudioDownloadDTO): Promise<Fact[]> {
  const recipe = await recipeOf(item.id);
  if (item.slug.startsWith("pronto/")) return [];
  if (item.slug.startsWith("kit/")) {
    const { name, names, theme } = recipe as { name?: string; names?: string; theme?: string };
    return [...(name ? [{ label: "Nome", value: name }] : []), ...(names ? [{ label: "Lista de nomes", value: names.replace(/\s*\n\s*/g, ", ") }] : []), ...(theme ? [{ label: "Tema", value: theme }] : [])];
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
          {account.reserved > 0 && ` e ${account.reserved} em uso`}
        </span>
        <button type="button" className="key-line" onClick={() => setOpen(true)}>
          Extrato
        </button>
        {account.charging && (
          <Link to="/planos" className="key">
            Comprar
          </Link>
        )}
      </div>
      {open && (
        <div className="st-dialog-overlay" onPointerDown={(event) => event.target === event.currentTarget && setOpen(false)} onKeyDown={(event) => event.key === "Escape" && setOpen(false)}>
          <div className="st-dialog shelf-statement" role="dialog" aria-modal="true" aria-label="Extrato de créditos">
            <h2>Extrato de créditos</h2>
            {account.entries.length === 0 && <p>Nada por aqui ainda.</p>}
            <dl className="facts">
              {account.entries.map((entry) => (
                <FactRow key={entry.id} fact={{ label: `${when(entry.createdAt)} · ${entry.note}`, value: entry.kind === "first" ? "grátis" : `${entry.amount > 0 ? "+" : ""}${entry.amount}` }} />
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

const dayOf = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
/** "dezembro de 2026" */
const monthOf = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

/** A estante de quem ainda não tem nada: metade cheia, metade esperando. */
function EmptyShelf({ title, text, to, action }: { title: string; text: string; to: string; action: string }) {
  return (
    <section className="sf-hero">
      <img src={shelfPicture} alt="" decoding="async" />
      <div>
        <h2>{title}</h2>
        <p>{text}</p>
        <Link to={to} className="key">
          {action}
        </Link>
      </div>
    </section>
  );
}

/** As últimas peças do Estúdio IA. A lista inteira fica lá. */
function FromAi() {
  const { data } = useCreations();
  if (!data?.total) return null;
  return (
    <Section title="Feitas no Estúdio IA" action={{ to: "/estudio-ia#criacoes", label: data.total > 4 ? `Ver as ${data.total}` : "Abrir o Estúdio IA" }}>
      <Grid className="ia-grid">
        {data.items.slice(0, 4).map((creation, index) => (
          <Tile key={creation.id} to={`/estudio-ia?peca=${creation.id}`} title={creation.title} sub={`${creation.status === "done" ? (creation.mode === "image" ? "Imagem" : "Pronta") : creation.status === "failed" ? "Não saiu" : "Gerando"} · ${dayOf(creation.createdAt)}`} index={index}>
            <AiPicture creation={creation} />
          </Tile>
        ))}
      </Grid>
    </Section>
  );
}

/** O que mostrar quando a estante tem pouca coisa: o que saiu deste navegador e modelos para começar. */
function Suggestions({ recent: withRecent }: { recent: boolean }) {
  const { data: listed = [] } = usePersonalizedProducts();
  const { data: fonts = [] } = usePersonalizationFonts();
  const products = useMemo(() => catalogOf(listed), [listed]);
  const recent = useMemo(() => (withRecent ? recentDownloads().flatMap((slug) => products.find((product) => product.slug === slug) ?? []) : []), [products, withRecent]);
  if (products.length === 0) return null;
  return (
    <>
      {recent.length > 0 && (
        <Section title="Baixados neste aparelho" lead="Estes ficam só neste navegador. Com a conta, o desenho vai junto.">
          <Grid className="sample">
            {recent.slice(0, 12).map((product, index) => (
              <ModelCard key={product.id} product={product} fonts={fonts} index={index} />
            ))}
          </Grid>
        </Section>
      )}
      <Section title={withRecent ? "Comece por um destes" : "Chegaram agora"} action={{ to: "/personalizados", label: "Ver todos os modelos" }}>
        <Grid className="sample one">
          {products
            .filter((product) => !recent.includes(product))
            .slice(0, 6)
            .map((product, index) => (
              <ModelCard key={product.id} product={product} fonts={fonts} index={index} />
            ))}
        </Grid>
      </Section>
    </>
  );
}

const KINDS: Record<ShelfKind, string> = { modelos: "Modelos", colecoes: "Coleções", kits: "Kits" };
const KIND_KEYS = Object.keys(KINDS) as ShelfKind[];
const files = (total: number) => (total === 1 ? "1 arquivo" : `${total} arquivos`);

/** Tudo o que a conta já baixou. O arquivo não fica guardado: é gerado de novo, igual, a partir do desenho. */
export default function ShelfPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const user = useAuthStore((state) => state.user);
  const [query] = useSearchParams();
  const kind = KIND_KEYS.find((key) => key === query.get("tipo"));
  const search = query.get("busca") ?? "";
  const term = useDeferredValue(search.trim());
  const filtered = !!kind || term !== "";
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [kind, term]);
  const { data, isLoading, isError } = useDownloads(page, { ...(kind && { tipo: kind }), ...(term && { busca: term }) });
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

  /** Faz algo com um download, com os botões da gaveta ocupados enquanto isso. */
  async function run(text: string, work: () => Promise<unknown>) {
    if (busy) return;
    setBusy(text);
    try {
      await work();
    } catch (error) {
      showToast(error instanceof Error && !("isAxiosError" in error) ? error.message : extractErrorMessage(error, "Não consegui abrir este download."), "error");
    } finally {
      setBusy(null);
    }
  }
  const again = (item: StudioDownloadDTO) =>
    run("Gerando…", async () => {
      const { summary, caution } = await downloadAgain(item.id, material);
      showToast(`Arquivo gerado de novo: ${summary}.${caution && ` ${caution}`}`, caution ? "info" : "success");
    });
  const reopen = (item: StudioDownloadDTO) =>
    run("Abrindo…", async () => {
      const project = item.slug.startsWith("pronto/") ? null : await recipeOf(item.id);
      navigate(pathOf(item.slug), { state: project && { project } });
    });

  const turn = (next: number) => {
    setPage(next);
    window.scrollTo(0, 0);
  };
  const months = new Map<string, StudioDownloadDTO[]>();
  for (const item of data?.items ?? []) months.set(monthOf(item.createdAt), [...(months.get(monthOf(item.createdAt)) ?? []), item]);

  const all = data?.kinds ? KIND_KEYS.reduce((sum, key) => sum + data.kinds![key], 0) : filtered ? undefined : data?.total;
  const lines: IndexLine[] = [
    { to: "/estante", label: "Tudo", count: all, current: !kind },
    ...KIND_KEYS.map((key) => ({ to: `?tipo=${key}`, label: KINDS[key], count: data?.kinds?.[key], current: kind === key })),
  ];
  const stocked = !!user && !!data && (data.total > 0 || filtered);
  const title = kind && stocked ? KINDS[kind] : "Estante";
  return (
    <div className={`ct${stocked ? "" : " ct-alone"}`}>
      {stocked && <SideIndex label="Origem" lines={lines} />}
      <div className="ct-main">
        <Masthead title={title} lead="Cada arquivo que você baixa vira uma peça aqui. Pegue uma para baixar de novo ou partir dela para outra.">
          {stocked && (
            <div className="sf-tools">
              {account && <Balance account={account} />}
              <SearchBox label="Buscar na estante" placeholder={all ? `Buscar em ${files(all)}` : "Buscar na estante"} />
            </div>
          )}
        </Masthead>
        {!user ? (
          <>
            <EmptyShelf title="Monte a sua estante" text="Com a sua conta, tudo o que você baixar fica guardado aqui, em qualquer aparelho." to={loginPath(pathname)} action="Entrar ou criar conta" />
            <Suggestions recent />
          </>
        ) : isError ? (
          <p className="pz-empty">Não foi possível carregar a sua estante. Tente de novo em instantes.</p>
        ) : isLoading || !data ? (
          <Waiting>Carregando…</Waiting>
        ) : data.total === 0 && !filtered ? (
          <>
            <EmptyShelf title="Falta a primeira peça" text="Escolha um modelo, faça o seu desenho e baixe. Ele aparece aqui." to="/personalizados" action="Escolher um modelo" />
            <FromAi />
            <Suggestions recent />
          </>
        ) : data.total === 0 ? (
          <p className="pz-empty">
            Nada com esse filtro. <Link to="/estante">Ver a estante toda</Link>
          </p>
        ) : (
          <>
            {[...months].map(([month, items]) => (
              <section key={month} className="sf-month">
                <h2>{month}</h2>
                <Grid>
                  {items.map((item, index) => {
                    const picture = pictureOf(item);
                    return (
                      <Tile key={item.id} title={item.title} sub={item.title === item.modelName ? dayOf(item.createdAt) : `${item.modelName} · ${dayOf(item.createdAt)}`} index={index} onClick={() => setShown(item)}>
                        {picture && <Picture src={picture} />}
                      </Tile>
                    );
                  })}
                </Grid>
              </section>
            ))}
            {last > 0 && (
              <nav className="shelf-pages" aria-label="Páginas">
                <button type="button" className="key-line" disabled={page === 0} onClick={() => turn(page - 1)}>
                  ← Mais novos
                </button>
                {page + 1} de {last + 1}
                <button type="button" className="key-line" disabled={page >= last} onClick={() => turn(page + 1)}>
                  Mais antigos →
                </button>
              </nav>
            )}
            {!filtered && page === 0 && <FromAi />}
            {!filtered && data.total < 12 && <Suggestions recent={false} />}
          </>
        )}
      </div>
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
