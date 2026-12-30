import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { PREVIEW_TEMPLATE_LABELS, type PersonalizationFontDTO, type PersonalizedProductDTO } from "@vortex/shared";
import { usePersonalizationFonts, usePersonalizedProducts } from "../hooks/usePersonalization";
import { coverOf, GROUP_KEYS, GROUPS, isGroup, newestFirst, recentDownloads, TEMPLATE_GROUPS } from "../studio/catalog";
import { KITS, type Kit } from "../studio/kits";
import { initialProject } from "../studio/looks";
import { MODELS } from "../studio/models";
import { QueuedThumb } from "../studio/parts";
import { Masthead } from "./studio/Masthead";
import "../studio/studio.css";

const searchable = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/-/g, " ").toLowerCase();

/** Quantos modelos cada fileira mostra antes do "Ver mais". */
const ROW_LIMIT = 16;

/** O mesmo modelo aparece em mais de uma fileira: o desenho de abertura é montado uma vez só. */
const openings = new Map<string, ReturnType<typeof initialProject>>();

function openingOf(product: PersonalizedProductDTO, fonts: PersonalizationFontDTO[]) {
  const font = fonts.find((item) => product.fontIds.includes(item.id));
  if (!font) return null;
  const example = product.textFields[0]?.placeholder || "Maria";
  const key = [product.previewTemplate, font.fileUrl, example].join("|");
  let opening = openings.get(key);
  if (!opening) {
    opening = initialProject(product.previewTemplate, MODELS[product.previewTemplate], { url: font.fileUrl, name: font.name }, example);
    openings.set(key, opening);
  }
  return opening;
}

/** Miniatura da própria peça. Só é calculada quando o card chega perto de aparecer. */
function PieceThumb({ product, fonts }: { product: PersonalizedProductDTO; fonts: PersonalizationFontDTO[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near || !ref.current) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: "300px" });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [near]);
  const opening = useMemo(() => (near ? openingOf(product, fonts) : null), [near, product, fonts]);
  return (
    <div ref={ref} className="pz-tile-piece">
      {opening && <QueuedThumb model={MODELS[product.previewTemplate]} design={opening.design} params={opening.params} />}
    </div>
  );
}

function ModelCard({ product, fonts }: { product: PersonalizedProductDTO; fonts: PersonalizationFontDTO[] }) {
  const { search } = useLocation();
  // A foto enviada no cadastro vem primeiro; sem ela, a capa pronta; modelo novo, sem as duas, mostra a miniatura.
  const image = product.imageUrl ?? coverOf(product.slug);
  return (
    <Link to={`/personalizados/${product.slug}`} state={{ from: search }} className="pz-tile" title={product.description}>
      <div className="pz-tile-img">
        {image ? <img src={image} alt="" loading="lazy" decoding="async" /> : <PieceThumb product={product} fonts={fonts} />}
      </div>
      <div className="pz-tile-name">{product.name}</div>
      <div className="pz-tile-sub">
        {GROUPS[TEMPLATE_GROUPS[product.previewTemplate][0]]}
        {!product.active && " · inativo"}
      </div>
    </Link>
  );
}

/** Card de um kit. Sem capa própria, mostra as capas das peças dele juntas. */
function KitCard({ kit }: { kit: Kit }) {
  const cover = coverOf(`kit-${kit.key}`);
  return (
    <Link to={`/personalizados/kit/${kit.key}`} className="pz-tile" title={kit.description}>
      <div className={`pz-tile-img${cover ? "" : " pz-tile-four"}`}>
        {cover ? <img src={cover} alt="" loading="lazy" decoding="async" /> : kit.pieces.slice(0, 4).map((piece) => <img key={piece.slug} src={coverOf(piece.slug)} alt="" loading="lazy" decoding="async" />)}
      </div>
      <div className="pz-tile-name">{kit.name}</div>
      <div className="pz-tile-sub">{kit.pieces.filter((piece) => !piece.extra).length} peças que combinam</div>
    </Link>
  );
}

/** Fileira que corre de lado: setas no computador, dedo no celular. */
function Row({ title, more, children }: { title: string; more?: string; children: ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    const measure = () => {
      const start = element.scrollLeft < 4;
      const end = element.scrollLeft + element.clientWidth > element.scrollWidth - 4;
      setEdges((current) => (current.start === start && current.end === end ? current : { start, end }));
    };
    measure();
    element.addEventListener("scroll", measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      element.removeEventListener("scroll", measure);
      observer.disconnect();
    };
  }, [children]);

  const slide = (direction: 1 | -1) => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.current?.scrollBy({ left: direction * track.current.clientWidth * 0.85, behavior: calm ? "auto" : "smooth" });
  };

  return (
    <section className="pz-shelf" aria-label={title}>
      <div className="pz-shelf-head">
        <h2>{title}</h2>
        {more && (
          <Link to={{ search: `?ver=${more}` }} className="pz-more" aria-label={`Ver mais: ${title}`}>
            Ver mais →
          </Link>
        )}
        <button type="button" className="pz-arrow" aria-label={`Voltar em ${title}`} disabled={edges.start} onClick={() => slide(-1)}>
          ‹
        </button>
        <button type="button" className="pz-arrow" aria-label={`Avançar em ${title}`} disabled={edges.end} onClick={() => slide(1)}>
          ›
        </button>
      </div>
      <div className="pz-track" ref={track}>
        {children}
      </div>
    </section>
  );
}

/**
 * Entrada do estúdio. Sem filtro, uma fileira por grupo; com `?ver=` ou busca, a grade completa.
 * O filtro fica no endereço: o botão de voltar do navegador funciona e dá para guardar o link.
 */
export default function PersonalizedShowcasePage() {
  const { data: listed, isLoading, isError } = usePersonalizedProducts();
  // Produto de um modelo que esta versão do site ainda não conhece fica de fora, em vez de derrubar a página.
  const products = useMemo(() => (listed ?? []).filter((product) => product.previewTemplate in MODELS), [listed]);
  const { data: fonts = [] } = usePersonalizationFonts();
  const [query, setQuery] = useSearchParams();
  const view = query.get("ver");
  const search = query.get("busca") ?? "";
  const term = searchable(search.trim());
  const browsing = view !== null || search !== "";

  useEffect(() => window.scrollTo(0, 0), [view]);

  const newest = useMemo(() => newestFirst(products), [products]);
  const recent = useMemo(
    () => recentDownloads().flatMap((slug) => products.find((product) => product.slug === slug) ?? []),
    [products],
  );
  const inGroup = (key: string | null) =>
    key === "baixados" ? recent : isGroup(key) ? products.filter((product) => TEMPLATE_GROUPS[product.previewTemplate].includes(key)) : newest;

  const card = (product: PersonalizedProductDTO) => <ModelCard key={product.id} product={product} fonts={fonts} />;
  const chips: [string, string][] = [
    ["todos", "Todos"],
    ...(recent.length > 0 ? [["baixados", "Baixados recentemente"] as [string, string]] : []),
    ...GROUP_KEYS.map((key): [string, string] => [key, GROUPS[key]]),
  ];
  const active = chips.some(([key]) => key === view) ? view : "todos";
  const found = browsing
    ? inGroup(active).filter((product) =>
        searchable(
          [product.name, product.description, PREVIEW_TEMPLATE_LABELS[product.previewTemplate], ...TEMPLATE_GROUPS[product.previewTemplate].map((key) => GROUPS[key])].join(" "),
        ).includes(term),
      )
    : [];

  const change = (key: "ver" | "busca", value: string, replace: boolean) =>
    setQuery(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace },
    );

  return (
    <>
      <Masthead title="Modelos" lead="Abra um modelo, crie o seu desenho e baixe o .3mf para imprimir.">
        <input
          className="mast-search"
          type="search"
          value={search}
          placeholder={products.length ? `Buscar em ${products.length} modelos` : "Buscar modelo"}
          aria-label="Buscar modelo"
          onChange={(event) => change("busca", event.target.value, true)}
        />
      </Masthead>
      <div className="section pz-showcase">
        <div className="pz-wide">
          {isLoading ? (
            <p className="pz-empty">Carregando modelos...</p>
          ) : isError ? (
            <p className="pz-empty">Não foi possível carregar os modelos. Confira se a API está no ar.</p>
          ) : products.length === 0 ? (
            <p className="pz-empty">Nenhum modelo ativo. Ative ou cadastre um em Modelos do estúdio, no painel.</p>
          ) : (
            <>
              {browsing ? (
                <>
                  <div className="pz-chips pz-groups">
                    {chips.map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        className={`pz-chip${active === key ? " active" : ""}`}
                        aria-pressed={active === key}
                        onClick={() => change("ver", key, false)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="pz-count">
                    <Link to="/personalizados">← Início do estúdio</Link>
                    <span aria-live="polite">{found.length === 1 ? "1 modelo" : `${found.length} modelos`}</span>
                  </div>
                  {found.length === 0 ? <p className="pz-empty">Nenhum modelo com esse filtro.</p> : <div className="pz-grid">{found.map(card)}</div>}
                </>
              ) : (
                <>
                  <Row title="Lançamentos" more="todos">
                    {newest.slice(0, ROW_LIMIT).map(card)}
                  </Row>
                  <Row title="Kits prontos">
                    {KITS.map((kit) => (
                      <KitCard key={kit.key} kit={kit} />
                    ))}
                  </Row>
                  {recent.length > 0 && (
                    <Row title="Baixados recentemente" more="baixados">
                      {recent.slice(0, ROW_LIMIT).map(card)}
                    </Row>
                  )}
                  {GROUP_KEYS.map((key) => {
                    const items = inGroup(key);
                    return items.length === 0 ? null : (
                      <Row key={key} title={GROUPS[key]} more={key}>
                        {items.slice(0, ROW_LIMIT).map(card)}
                      </Row>
                    );
                  })}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
