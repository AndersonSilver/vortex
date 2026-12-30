import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { usePrice } from "../../studio/account";
import { cutoutOf } from "../../studio/catalog";
import { morph, useSeen } from "../../studio/motion";
import { buildReady } from "../../studio/produce";
import { READY, READY_GROUPS, type ReadyGroup, type ReadyPack } from "../../studio/ready";
import { portrait } from "../../studio/snapshot";

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** O que a busca olha em cada coleção. */
const INDEX = new Map(READY.map((pack) => [pack, plain([pack.name, pack.description, ...pack.groups.map((key) => READY_GROUPS[key]), ...pack.pieces.map((piece) => piece.title)].join(" "))]));

export const pieceCount = (pack: ReadyPack) => pack.pieces.reduce((sum, piece) => sum + (piece.count ?? 1), 0);
const pieces = (pack: ReadyPack) => (pieceCount(pack) === 1 ? "1 peça" : `${pieceCount(pack)} peças`);

const portraits = new Map<string, string>();

/** As peças da coleção sem fundo. Coleção nova, sem o recorte pronto, é retratada na hora. */
function Cutout({ pack }: { pack: ReadyPack }) {
  const ready = cutoutOf(pack.slug);
  const ref = useRef<HTMLSpanElement>(null);
  const [image, setImage] = useState(portraits.get(pack.slug));
  useEffect(() => {
    if (ready || image || !ref.current) return;
    let alive = true;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        void buildReady(pack)
          .then((items) => portrait(items))
          .then((taken) => {
            if (!taken) return;
            portraits.set(pack.slug, taken);
            if (alive) setImage(taken);
          })
          .catch(() => undefined);
      },
      { rootMargin: "200px" },
    );
    observer.observe(ref.current);
    return () => {
      alive = false;
      observer.disconnect();
    };
  }, [ready, image, pack]);
  const source = ready ?? image;
  return source ? <img src={source} alt="" decoding="async" draggable={false} /> : <span ref={ref} />;
}

// ---- A impressão de abertura ----

const FEATURED = ["lar-doce-lar", "torre-de-dados-castelo", "trio-de-vasos", "podio-de-medalhas", "arraial-de-mesa", "arvore-de-encaixe", "jogo-da-velha"].flatMap((slug) => READY.find((pack) => pack.slug === slug) ?? []);

/** Abre a coleção levando a peça clicada até o palco da bancada. */
function useOpen() {
  const navigate = useNavigate();
  return (event: MouseEvent<HTMLAnchorElement>, pack: ReadyPack, image: HTMLElement | null | undefined) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (image) image.style.viewTransitionName = "piece";
    morph(() => navigate(`/colecoes/${pack.slug}`), ".cl-landing");
  };
}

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

// ---- As coleções ----

function Piece({ pack }: { pack: ReadyPack }) {
  const price = usePrice(`pronto/${pack.slug}`);
  const ref = useSeen<HTMLAnchorElement>();
  const open = useOpen();
  return (
    <Link
      ref={ref}
      to={`/colecoes/${pack.slug}`}
      className="pc"
      style={{ viewTransitionName: `c-${pack.slug}` }}
      title={pack.description}
      onClick={(event) => open(event, pack, event.currentTarget.querySelector("img"))}
      onPointerMove={(event) => {
        if (event.pointerType !== "mouse") return;
        const box = event.currentTarget.getBoundingClientRect();
        event.currentTarget.style.setProperty("--px", String((event.clientX - box.left) / box.width - 0.5));
        event.currentTarget.style.setProperty("--py", String((event.clientY - box.top) / box.height - 0.5));
      }}
      onPointerLeave={(event) => {
        event.currentTarget.style.setProperty("--px", "0");
        event.currentTarget.style.setProperty("--py", "0");
      }}
    >
      <span className="pc-art">
        <Cutout pack={pack} />
        <i />
      </span>
      <h3>{pack.name}</h3>
      <span className="pc-info">
        {pieces(pack)}
        {price}
      </span>
    </Link>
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
