import { useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { usePrice } from "../../studio/account";
import { Grid, Premiere, searchable, Section, SideIndex, spanOf, Tile, type IndexLine } from "../../studio/gallery";
import { Cutout, pieceCount, pieces, useOpen } from "../../studio/pack-piece";
import { READY, READY_GROUPS, type ReadyGroup, type ReadyPack } from "../../studio/ready";
import type { Turntable } from "../../studio/turntable";
import { Masthead } from "./Masthead";

/** O que a busca olha em cada coleção. */
const TEXTS = new Map(READY.map((pack) => [pack, searchable([pack.name, pack.description, ...pack.groups.map((key) => READY_GROUPS[key]), ...pack.pieces.map((piece) => piece.title)].join(" "))]));
const GROUP_KEYS = Object.keys(READY_GROUPS) as ReadyGroup[];
const count = (total: number) => (total === 1 ? "1 coleção" : `${total} coleções`);
const pick = (...slugs: string[]) => slugs.flatMap((slug) => READY.find((pack) => pack.slug === slug) ?? []);

const [FIRST, ...FEATURED] = pick("podio-de-medalhas", "trio-de-vasos", "torre-de-dados-castelo", "lar-doce-lar", "arvore-de-encaixe");
/** Conjuntos compridos, que ficam melhor num card de dois lugares. */
const LONG = new Set(pick("varal-feliz-aniversario", "varal-boas-festas", "damas", "jogo-da-velha", "safari-e-dinossauros", "caixinhas-de-presente", "chaveiros-de-profissao", "numeros-de-mesa", "avisos-de-macaneta", "marcadores-de-leitura", "cantinho-do-cafe"));
const longFirst = (packs: ReadyPack[]) => [...packs.filter((pack) => LONG.has(pack)), ...packs.filter((pack) => !LONG.has(pack))];

function PackCard({ pack, index, className }: { pack: ReadyPack; index: number; className?: string }) {
  const price = usePrice(`pronto/${pack.slug}`);
  const open = useOpen();
  return (
    <Tile
      to={`/colecoes/${pack.slug}`}
      title={pack.name}
      sub={`${pieces(pack)}${price}`}
      hint={pack.description}
      index={index}
      className={className}
      show={(table, host) => table.showPack(host, pack)}
      onClick={(event) => open(event as React.MouseEvent<HTMLAnchorElement>, pack, event.currentTarget.querySelector("img"))}
    >
      <Cutout pack={pack} />
    </Tile>
  );
}

const Packs = ({ packs }: { packs: ReadyPack[] }) => (
  <Grid className="mosaic">
    {packs.map((pack, index) => (
      <PackCard key={pack.slug} pack={pack} index={index} className={spanOf(index, packs.length)} />
    ))}
  </Grid>
);

const showFirst = (table: Turntable, host: HTMLElement) => table.showPack(host, FIRST, true);

function Showcase() {
  const open = useOpen();
  const price = usePrice(`pronto/${FIRST.slug}`);
  return (
    <>
      <section className="ct-news" aria-label="Coleções em destaque">
        <Premiere
          to={`/colecoes/${FIRST.slug}`}
          title={FIRST.name}
          text={FIRST.description}
          action={`${pieceCount(FIRST) === 1 ? "Abrir a peça" : `Abrir ${pieces(FIRST)}`}${price}`}
          show={showFirst}
          art={<Cutout pack={FIRST} />}
          onClick={(event) => open(event as React.MouseEvent<HTMLAnchorElement>, FIRST, event.currentTarget.querySelector("img"))}
        />
        {FEATURED.map((pack, index) => (
          <PackCard key={pack.slug} pack={pack} index={index} />
        ))}
      </section>
      {GROUP_KEYS.map((key) => {
        // Cada coleção aparece uma vez só, no assunto principal dela.
        const inside = READY.filter((pack) => pack.groups[0] === key && pack !== FIRST && !FEATURED.includes(pack));
        const total = READY.filter((pack) => pack.groups.includes(key)).length;
        return inside.length === 0 ? null : (
          <Section key={key} title={READY_GROUPS[key]} action={total > inside.length ? { to: `?ver=${key}`, label: `Ver as ${count(total)}` } : undefined}>
            <Packs packs={longFirst(inside)} />
          </Section>
        );
      })}
    </>
  );
}

/** Coleções fechadas: abrir, baixar e imprimir, sem personalizar nada. O filtro fica no endereço. */
export default function CollectionsPage() {
  const [query, setQuery] = useSearchParams();
  const asked = query.get("ver");
  const search = query.get("busca") ?? "";
  const group = GROUP_KEYS.find((key) => key === asked);
  const view = group ?? (asked !== null || search ? "todas" : null);
  useEffect(() => window.scrollTo(0, 0), [view]);

  const pool = useMemo(() => (group ? READY.filter((pack) => pack.groups.includes(group)) : READY), [group]);
  const term = searchable(search.trim());
  const found = pool.filter((pack) => TEXTS.get(pack)!.includes(term));
  const title = view === null ? "Coleções" : group ? READY_GROUPS[group] : "Todas";
  const lines: IndexLine[] = [
    { to: "/colecoes", label: "Vitrine", current: view === null },
    { to: "?ver=todas", label: "Todas", count: READY.length, current: view === "todas" },
    ...GROUP_KEYS.map((key) => ({ to: `?ver=${key}`, label: READY_GROUPS[key], count: READY.filter((pack) => pack.groups.includes(key)).length, current: view === key })),
  ];
  return (
    <div className="ct ct-sets">
      <SideIndex label="Assuntos" lines={lines} />
      <div className="ct-main">
        <Masthead key={title} title={title} lead={view === null ? "Conjuntos fechados: abra, baixe o .3mf e imprima. Não precisa personalizar nada." : count(found.length)}>
          <input
            className="mast-search"
            type="search"
            value={search}
            placeholder={`Buscar em ${count(pool.length)}`}
            aria-label="Buscar coleção"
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
        </Masthead>
        {view === null ? (
          <Showcase />
        ) : found.length === 0 ? (
          <p className="pz-empty">
            Nenhuma coleção com esse nome. <Link to="/colecoes">Ver a vitrine</Link>
          </p>
        ) : (
          <Packs key={view} packs={term ? found : longFirst(found)} />
        )}
      </div>
    </div>
  );
}
