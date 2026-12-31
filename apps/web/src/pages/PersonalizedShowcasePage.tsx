import { useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { PREVIEW_TEMPLATE_LABELS, type PersonalizationFontDTO, type PersonalizedProductDTO } from "@vortex/shared";
import { usePersonalizationFonts, usePersonalizedProducts } from "../hooks/usePersonalization";
import { coverOf, FAMILIES, GROUPS, isGroup, newestFirst, pieceOf, recentDownloads, TEMPLATE_GROUPS, type Group } from "../studio/catalog";
import { Grid, Picture, Premiere, searchable, SideIndex, Tile, type IndexLine } from "../studio/gallery";
import { KITS, type Kit } from "../studio/kit-list";
import { ModelArt, ModelCard } from "../studio/ModelCard";
import type { Turntable } from "../studio/turntable";
import { Masthead } from "./studio/Masthead";

type Product = PersonalizedProductDTO;
type Family = (typeof FAMILIES)[number];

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

function KitCard({ kit, index }: { kit: Kit; index: number }) {
  const pieces = kit.pieces.filter((piece) => !piece.extra);
  return (
    <Tile to={`/personalizados/kit/${kit.key}`} title={kit.name} sub={`${pieces.length} peças que combinam`} hint={kit.description} index={index} artClass="ct-trio">
      {pieces.slice(0, 3).map((piece) => (
        <Picture key={piece.slug} src={pieceOf(piece.slug) ?? coverOf(piece.slug)} />
      ))}
    </Tile>
  );
}

/** O lançamento principal. */
function Launch({ product, fonts }: { product: Product; fonts: PersonalizationFontDTO[] }) {
  const show = useMemo(() => (fonts.length ? (table: Turntable, host: HTMLElement) => table.show(host, product, fonts, true) : null), [product, fonts]);
  return <Premiere to={`/personalizados/${product.slug}`} title={product.name} text={product.description} action="Personalizar" show={show} art={<ModelArt product={product} fonts={fonts} />} />;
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

  const line = (key: string | null, label: string, size?: number): IndexLine => ({ to: key ? `?ver=${key}` : "/personalizados", label, count: size, current: view === key });
  const lines = [
    line(null, "Vitrine"),
    line("todos", "Todos", products.length),
    ...FAMILIES.map((item) => ({ ...line(item.key, item.name, products.filter(inFamily(item)).length), inner: item.groups.map((group) => line(group, GROUPS[group], sizes.get(group) ?? 0)) })),
    line("kits", "Kits prontos", KITS.length),
    ...(recent.length > 0 ? [line("baixados", "Baixados", recent.length)] : []),
  ];

  const card = (product: Product, index: number) => <ModelCard key={product.id} product={product} fonts={fonts} index={index} view={view} />;
  const [first, ...news] = products;
  return (
    <div className="ct">
      <SideIndex label="Seções" lines={lines} />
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
              <Launch product={first} fonts={fonts} />
              {news.slice(0, 4).map(card)}
            </section>
            {FAMILIES.map((item) => {
              const inside = products.filter(inFamily(item));
              return inside.length === 0 ? null : (
                <section key={item.key} className="ct-family">
                  <header>
                    <h2>{item.name}</h2>
                    <Link to={item.page ?? `?ver=${item.key}`} className="key-line">
                      {item.page ? "Abrir o catálogo" : `Ver os ${count(inside.length)}`}
                    </Link>
                    <GroupLinks family={item} view={view} sizes={sizes} />
                  </header>
                  <Grid className="sample">{sampleOf(item, products.slice(5), 12).map(card)}</Grid>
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
