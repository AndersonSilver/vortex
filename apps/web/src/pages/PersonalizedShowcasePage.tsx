import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { PREVIEW_TEMPLATE_LABELS, type PersonalizationFontDTO, type PersonalizedProductDTO } from "@vortex/shared";
import { usePersonalizationFonts, usePersonalizedProducts } from "../hooks/usePersonalization";
import { coverOf, FAMILIES, GROUPS, isGroup, newestFirst, pieceOf, recentDownloads, TEMPLATE_GROUPS, type Group } from "../studio/catalog";
import { KITS, type Kit } from "../studio/kit-list";
import { calm, useSeen } from "../studio/motion";
import type { Turntable } from "../studio/turntable";
import { Masthead } from "./studio/Masthead";
import "./catalog.css";

const DrawnThumb = lazy(() => import("./studio/DrawnThumb"));

type Product = PersonalizedProductDTO;
type Family = (typeof FAMILIES)[number];

const searchable = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/-/g, " ").toLowerCase();
const count = (total: number) => (total === 1 ? "1 modelo" : `${total} modelos`);
const groupsOf = (product: Product) => TEMPLATE_GROUPS[product.previewTemplate];
const inFamily = (family: Family) => (product: Product) => groupsOf(product).some((group) => family.groups.includes(group));

/** Um de cada grupo por vez, para a amostra da seção não sair toda do mesmo. */
function sampleOf(family: Family, products: Product[], total: number) {
  const queues = family.groups.map((group) => products.filter((product) => groupsOf(product).includes(group)));
  const picked = new Set<Product>();
  while (picked.size < total && queues.some((queue) => queue.length > 0)) {
    for (const queue of queues) {
      let next = queue.shift();
      while (next && picked.has(next)) next = queue.shift();
      if (next && picked.size < total) picked.add(next);
    }
  }
  return [...picked];
}

// ---- A peça de verdade no card ----

/** O prato dos cards é um só na página; o 3D só baixa quando alguém aponta para o primeiro. */
let table: Promise<Turntable> | undefined;
const sharedTable = () => (table ??= import("../studio/turntable").then((module) => new module.Turntable()));

/** Apontou para o card: a foto dá lugar à peça em 3D, que acompanha o mouse. */
function useTurntable(product: Product, fonts: PersonalizationFontDTO[]) {
  const art = useRef<HTMLSpanElement>(null);
  const timer = useRef(0);
  const live = useRef<Turntable | null>(null);
  const leave = () => {
    window.clearTimeout(timer.current);
    art.current?.classList.remove("live");
    live.current?.clear();
    live.current = null;
  };
  useEffect(() => leave, []);
  return {
    art,
    onPointerEnter: (event: React.PointerEvent) => {
      if (event.pointerType !== "mouse" || calm()) return;
      timer.current = window.setTimeout(async () => {
        try {
          const turntable = await sharedTable();
          const host = art.current;
          if (!host?.closest("a")?.matches(":hover")) return;
          live.current = turntable;
          if (await turntable.show(host, product, fonts)) host.classList.add("live");
        } catch {
          // Sem WebGL ou sem a letra: o card fica com a foto.
        }
      }, 160);
    },
    onPointerMove: (event: React.PointerEvent) => {
      if (live.current && art.current) live.current.face(event, art.current);
    },
    onPointerLeave: leave,
  };
}

function Art({ product, fonts }: { product: Product; fonts: PersonalizationFontDTO[] }) {
  // A foto enviada no cadastro vem primeiro. Modelo novo, ainda sem imagem, mostra o desenho dele.
  const photo = product.imageUrl ?? (pieceOf(product.slug) ? undefined : coverOf(product.slug));
  if (photo) return <img className="photo" src={photo} alt="" loading="lazy" decoding="async" />;
  const piece = pieceOf(product.slug);
  if (piece) return <img src={piece} alt="" loading="lazy" decoding="async" draggable={false} />;
  return (
    <Suspense fallback={null}>
      <DrawnThumb product={product} fonts={fonts} />
    </Suspense>
  );
}

function ModelCard({ product, fonts, index, view }: { product: Product; fonts: PersonalizationFontDTO[]; index: number; view: string | null }) {
  // Dentro de um grupo, o nome dele em cada card não diria nada.
  const [group] = groupsOf(product);
  const about = [group !== view && GROUPS[group], !product.active && "inativo"].filter(Boolean).join(" · ");
  const { search } = useLocation();
  const { art, ...pointer } = useTurntable(product, fonts);
  return (
    <Link to={`/personalizados/${product.slug}`} state={{ from: search }} className="ct-card" title={product.description} style={{ "--i": index % 12 } as CSSProperties} {...pointer}>
      <span ref={art} className="ct-art">
        <Art product={product} fonts={fonts} />
      </span>
      <strong>{product.name}</strong>
      {about && <span className="ct-sub">{about}</span>}
    </Link>
  );
}

function KitCard({ kit, index }: { kit: Kit; index: number }) {
  const pieces = kit.pieces.filter((piece) => !piece.extra);
  return (
    <Link to={`/personalizados/kit/${kit.key}`} className="ct-card" title={kit.description} style={{ "--i": index } as CSSProperties}>
      <span className="ct-art ct-trio">
        {pieces.slice(0, 3).map((piece) => (
          <img key={piece.slug} src={pieceOf(piece.slug) ?? coverOf(piece.slug)} alt="" loading="lazy" decoding="async" draggable={false} />
        ))}
      </span>
      <strong>{kit.name}</strong>
      <span className="ct-sub">{pieces.length} peças que combinam</span>
    </Link>
  );
}

function Grid({ children, sample }: { children: ReactNode; sample?: boolean }) {
  const ref = useSeen<HTMLDivElement>();
  return (
    <div ref={ref} className={`ct-grid${sample ? " sample" : ""}`}>
      {children}
    </div>
  );
}

// ---- Vitrine ----

/** O lançamento principal: a peça se imprime quando a página abre e vira para o mouse. */
function Premiere({ product, fonts }: { product: Product; fonts: PersonalizationFontDTO[] }) {
  const art = useRef<HTMLSpanElement>(null);
  const table = useRef<Turntable | null>(null);
  useEffect(() => {
    if (fonts.length === 0) return;
    let alive = true;
    void import("../studio/turntable")
      .then(async ({ Turntable }) => {
        if (!alive || !art.current) return;
        const made = (table.current = new Turntable());
        if (await made.show(art.current, product, fonts, true)) art.current?.classList.add("live");
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      table.current?.dispose();
      table.current = null;
    };
  }, [product, fonts]);
  return (
    <Link
      to={`/personalizados/${product.slug}`}
      className="ct-first"
      onPointerMove={(event) => event.pointerType === "mouse" && table.current?.face(event, event.currentTarget)}
      onPointerLeave={() => table.current?.rest()}
    >
      <span ref={art} className="ct-art">
        <Art product={product} fonts={fonts} />
      </span>
      <span className="ct-first-text">
        <strong>{product.name}</strong>
        <span>{product.description}</span>
        <em className="key">Personalizar</em>
      </span>
    </Link>
  );
}

function GroupLinks({ family, view, sizes }: { family: Family; view: string | null; sizes: Map<Group, number> }) {
  return (
    <nav className="ct-groups" aria-label={family.name}>
      {family.groups.map((group) => (
        <Link key={group} to={`?ver=${group}`} aria-current={view === group ? "page" : undefined}>
          {GROUPS[group]} <span>{sizes.get(group) ?? 0}</span>
        </Link>
      ))}
    </nav>
  );
}

/** Índice ao lado: as cinco seções, com os grupos da que está aberta. */
function Index({ view, products, sizes, recent }: { view: string | null; products: Product[]; sizes: Map<Group, number>; recent: number }) {
  const nav = useRef<HTMLElement>(null);
  // Em tela estreita o índice é uma faixa: a seção aberta vem para o meio.
  useEffect(() => {
    const here = nav.current?.querySelector<HTMLElement>(".open > a, :scope > a[aria-current]");
    if (here) nav.current!.scrollLeft = here.offsetLeft - (nav.current!.clientWidth - here.offsetWidth) / 2;
  }, [view]);
  const line = (key: string | null, label: string, size?: number) => (
    <Link to={key ? `?ver=${key}` : "/personalizados"} aria-current={view === key ? "page" : undefined}>
      {label}
      {size !== undefined && <span>{size}</span>}
    </Link>
  );
  return (
    <nav ref={nav} className="ct-index" aria-label="Seções">
      {line(null, "Vitrine")}
      {line("todos", "Todos", products.length)}
      {FAMILIES.map((family) => {
        const open = view === family.key || family.groups.some((group) => group === view);
        return (
          <div key={family.key} className={open ? "open" : ""}>
            {line(family.key, family.name, products.filter(inFamily(family)).length)}
            <div className="ct-index-in">
              <div>
                {family.groups.map((group) => (
                  <Link key={group} to={`?ver=${group}`} aria-current={view === group ? "page" : undefined} tabIndex={open ? undefined : -1}>
                    {GROUPS[group]}
                    <span>{sizes.get(group) ?? 0}</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        );
      })}
      {line("kits", "Kits prontos", KITS.length)}
      {recent > 0 && line("baixados", "Baixados", recent)}
    </nav>
  );
}

/**
 * Entrada do estúdio. Sem filtro, a vitrine por seção; com `?ver=` ou busca, a grade completa. O
 * filtro fica no endereço: o botão de voltar do navegador funciona e dá para guardar o link.
 */
export default function PersonalizedShowcasePage() {
  const { data: listed, isLoading, isError } = usePersonalizedProducts();
  // Produto de um modelo que esta versão do site ainda não conhece fica de fora, em vez de derrubar a página.
  const products = useMemo(() => newestFirst((listed ?? []).filter((product) => product.previewTemplate in TEMPLATE_GROUPS)), [listed]);
  const { data: fonts = [] } = usePersonalizationFonts();
  const [query, setQuery] = useSearchParams();
  const asked = query.get("ver");
  const search = query.get("busca") ?? "";
  const term = searchable(search.trim());
  const family = FAMILIES.find((item) => item.key === asked);
  const known = family || isGroup(asked) || ["todos", "kits", "baixados"].includes(asked ?? "");
  const view = known ? asked : asked !== null || search ? "todos" : null;

  useEffect(() => window.scrollTo(0, 0), [view]);

  const recent = useMemo(() => recentDownloads().flatMap((slug) => products.find((product) => product.slug === slug) ?? []), [products]);
  const sizes = useMemo(() => {
    const total = new Map<Group, number>();
    for (const product of products) for (const group of groupsOf(product)) total.set(group, (total.get(group) ?? 0) + 1);
    return total;
  }, [products]);

  const pool = view === "baixados" ? recent : family ? products.filter(inFamily(family)) : isGroup(view) ? products.filter((product) => groupsOf(product).includes(view)) : products;
  const found = pool.filter((product) => searchable([product.name, product.description, PREVIEW_TEMPLATE_LABELS[product.previewTemplate], ...groupsOf(product).map((key) => GROUPS[key])].join(" ")).includes(term));
  const around = family ?? FAMILIES.find((item) => item.groups.some((group) => group === view));
  const title = view === null ? "Modelos" : view === "todos" ? "Todos" : view === "kits" ? "Kits prontos" : view === "baixados" ? "Baixados" : (family?.name ?? GROUPS[view as Group]);
  const lead =
    view === null
      ? "Escolha, ponha o nome e baixe o .3mf pronto para imprimir."
      : view === "kits"
        ? "Uma escolha só, e as peças saem combinando."
        : (family?.about ?? count(found.length));

  const card = (product: Product, index: number) => <ModelCard key={product.id} product={product} fonts={fonts} index={index} view={view} />;
  const [first, ...news] = products;
  return (
    <div className="ct">
      <Index view={view} products={products} sizes={sizes} recent={recent.length} />
      <div className="ct-main">
        <Masthead key={title} title={title} lead={lead}>
          {view !== "kits" && (
            <input
              className="mast-search"
              type="search"
              value={search}
              placeholder={pool.length ? `Buscar em ${count(pool.length)}` : "Buscar modelo"}
              aria-label="Buscar modelo"
              onChange={(event) => {
                const { value } = event.target;
                setQuery(
                  (current) => {
                    const next = new URLSearchParams(current);
                    if (value) next.set("busca", value);
                    else next.delete("busca");
                    return next;
                  },
                  { replace: true },
                );
              }}
            />
          )}
        </Masthead>
        {isLoading ? (
          <p className="pz-empty">Carregando modelos...</p>
        ) : isError ? (
          <p className="pz-empty">Não foi possível carregar os modelos. Confira se a API está no ar.</p>
        ) : products.length === 0 ? (
          <p className="pz-empty">Nenhum modelo ativo. Ative ou cadastre um em Modelos do estúdio, no painel.</p>
        ) : view === "kits" ? (
          <Grid key="kits">
            {KITS.map((kit, index) => (
              <KitCard key={kit.key} kit={kit} index={index} />
            ))}
          </Grid>
        ) : view !== null ? (
          <>
            {around && <GroupLinks family={around} view={view} sizes={sizes} />}
            {found.length === 0 ? <p className="pz-empty">Nenhum modelo com esse filtro.</p> : <Grid key={view}>{found.map(card)}</Grid>}
          </>
        ) : (
          <>
            <section className="ct-news" aria-label="Lançamentos">
              <Premiere product={first} fonts={fonts} />
              {news.slice(0, 4).map(card)}
            </section>
            {FAMILIES.map((item) => {
              const inside = products.filter(inFamily(item));
              return inside.length === 0 ? null : (
                <section key={item.key} className="ct-family">
                  <header>
                    <h2>{item.name}</h2>
                    <Link to={`?ver=${item.key}`} className="key-line">
                      Ver os {count(inside.length)}
                    </Link>
                    <GroupLinks family={item} view={view} sizes={sizes} />
                  </header>
                  <Grid sample>{sampleOf(item, products.slice(5), 12).map(card)}</Grid>
                </section>
              );
            })}
            <section className="ct-family">
              <header>
                <h2>Kits prontos</h2>
                <p>Uma escolha só, e as peças saem combinando.</p>
              </header>
              <Grid>
                {KITS.map((kit, index) => (
                  <KitCard key={kit.key} kit={kit} index={index} />
                ))}
              </Grid>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
