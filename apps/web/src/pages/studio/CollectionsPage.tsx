import { useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { usePrice } from "../../studio/account";
import { morph } from "../../studio/motion";
import { Cutout, Piece, pieceCount, pieces, useOpen } from "../../studio/pack-piece";
import { READY, READY_GROUPS, type ReadyGroup, type ReadyPack } from "../../studio/ready";

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** O que a busca olha em cada coleção. */
const INDEX = new Map(READY.map((pack) => [pack, plain([pack.name, pack.description, ...pack.groups.map((key) => READY_GROUPS[key]), ...pack.pieces.map((piece) => piece.title)].join(" "))]));

// ---- A impressão de abertura ----

const FEATURED = ["lar-doce-lar", "torre-de-dados-castelo", "trio-de-vasos", "podio-de-medalhas", "arraial-de-mesa", "arvore-de-encaixe", "jogo-da-velha"].flatMap((slug) => READY.find((pack) => pack.slug === slug) ?? []);

/** A peça sai da impressora camada por camada, por cima da sombra dela. */
function Print({ pack, leaving }: { pack: ReadyPack; leaving?: boolean }) {
  return (
    <div className={`print${leaving ? " leaving" : ""}`}>
      <div className="print-ghost">
        <Cutout pack={pack} />
      </div>
      <div className="print-ink">
        <Cutout pack={pack} />
      </div>
      <i className="print-line" />
    </div>
  );
}

function Opening() {
  const [at, setAt] = useState(0);
  const [before, setBefore] = useState<number | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const open = useOpen();
  const pack = FEATURED[at];
  const price = usePrice(`pronto/${pack.slug}`);
  const go = (next: number) => {
    if (next === at) return;
    setBefore(at);
    setAt(next);
  };
  return (
    <section
      className="op"
      aria-label="Coleções em destaque"
      onPointerMove={(event) => {
        if (event.pointerType !== "mouse" || !stage.current) return;
        const box = stage.current.getBoundingClientRect();
        stage.current.style.setProperty("--px", String((event.clientX - box.left) / box.width - 0.5));
        stage.current.style.setProperty("--py", String((event.clientY - box.top) / box.height - 0.5));
      }}
    >
      <div className="op-text">
        <h1>Coleções prontas para imprimir</h1>
        <ul className="op-names">
          {FEATURED.map((item, index) => {
            const on = index === at;
            return (
              <li key={item.slug} className={on ? "on" : ""}>
                <button type="button" aria-expanded={on} aria-label={on ? undefined : `Mostrar ${item.name}`} onClick={() => go(index)}>
                  {item.name}
                </button>
                {/* O fio enche enquanto a peça imprime; quando termina, vem a próxima. */}
                {on && <i key={item.slug} className="op-time" onAnimationEnd={() => go((at + 1) % FEATURED.length)} />}
                <div className="op-more" aria-hidden={!on}>
                  <div>
                    <p>{item.description}</p>
                    <Link to={`/colecoes/${item.slug}`} className="key" tabIndex={on ? 0 : -1} onClick={(event) => open(event, item, stage.current?.querySelector<HTMLElement>(".print:not(.leaving) .print-ink img"))}>
                      {pieceCount(item) === 1 ? "Abrir a peça" : `Abrir ${pieces(item)}`}
                      {on && price}
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      <div ref={stage} className="op-stage">
        <div className="op-plate" />
        {before !== null && <Print key={`${before}-out`} pack={FEATURED[before]} leaving />}
        <Print key={at} pack={pack} />
      </div>
    </section>
  );
}

/** Coleções fechadas: abrir, baixar e imprimir, sem personalizar nada. */
export default function CollectionsPage() {
  const [query, setQuery] = useSearchParams();
  const search = query.get("busca") ?? "";
  const group = query.get("ver") as ReadyGroup | null;
  const found = useMemo(() => READY.filter((pack) => (!group || pack.groups.includes(group)) && INDEX.get(pack)!.includes(plain(search.trim()))), [group, search]);
  const change = (key: string, value: string, replace: boolean) =>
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
      <Opening />
      <div className="field-bar">
        <input type="search" value={search} placeholder={`Buscar em ${READY.length} coleções`} aria-label="Buscar coleção" onChange={(event) => change("busca", event.target.value, true)} />
        <div className="field-groups">
          {[["", "Todas"], ...Object.entries(READY_GROUPS)].map(([key, label]) => (
            <button key={key} type="button" aria-pressed={(group ?? "") === key} onClick={() => morph(() => change("ver", key, false))}>
              {label}
              {(group ?? "") === key && <i />}
            </button>
          ))}
        </div>
      </div>
      {found.length === 0 ? (
        <p className="pz-empty">Nenhuma coleção com esse filtro.</p>
      ) : (
        <div className="field">
          {found.map((pack) => (
            <Piece key={pack.slug} pack={pack} />
          ))}
        </div>
      )}
    </>
  );
}
