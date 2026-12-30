import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { usePrice } from "../../studio/account";
import { cutoutOf } from "../../studio/catalog";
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

// ---- O vórtice ----

/** Cada volta para dentro encolhe e gira isto. A curva é a mesma para as peças e para os riscos do fundo. */
const SHRINK = 0.66;
const TURN = -74;
/** Onde a peça da frente fica em relação ao olho do vórtice, em larguras dela. */
const REACH = { x: -0.2, y: 0.74 };
const DEEP = 7;

/** Ponto da espiral a `step` passos da frente. */
function whirl(step: number) {
  const scale = SHRINK ** step;
  const turn = (TURN * step * Math.PI) / 180;
  return { x: (REACH.x * Math.cos(turn) - REACH.y * Math.sin(turn)) * scale, y: (REACH.x * Math.sin(turn) + REACH.y * Math.cos(turn)) * scale, scale };
}

const ARMS = Array.from({ length: 5 }, (_, arm) => {
  const line = Array.from({ length: 420 }, (__, i) => {
    const { x, y } = whirl(-2.2 + i * 0.025);
    const turn = (arm * 72 * Math.PI) / 180;
    return `${(x * Math.cos(turn) - y * Math.sin(turn)).toFixed(3)} ${(x * Math.sin(turn) + y * Math.cos(turn)).toFixed(3)}`;
  });
  return `M${line.join("L")}`;
});

/** As coleções que giram no alto, começando pela de abertura. */
const FEATURED = ["lar-doce-lar", "arraial-de-mesa", "torre-de-dados-castelo", "trio-de-vasos", "podio-de-medalhas", "jogo-da-velha", "arvore-de-encaixe", "topos-de-celebracao", "chaveiros-do-alfabeto", "cortadores-de-festa", "marcadores-de-leitura", "damas"].flatMap(
  (slug) => READY.find((pack) => pack.slug === slug) ?? [],
);

/** Quanto a letra do nome pode crescer sem a palavra mais comprida sair da coluna. */
const longest = (name: string) => Math.max(...name.split(" ").map((word) => word.length), name.length / 3.2);

function Vortex() {
  const [at, setAt] = useState(0);
  const [touched, setTouched] = useState(false);
  const [resting, setResting] = useState(false);
  const drag = useRef<number | null>(null);
  const total = FEATURED.length;
  const pack = FEATURED[at];
  const price = usePrice(`pronto/${pack.slug}`);
  const go = (next: number) => {
    setTouched(true);
    setAt((next + total) % total);
  };
  useEffect(() => {
    if (touched || resting || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => document.hidden || setAt((current) => (current + 1) % total), 5000);
    return () => clearInterval(timer);
  }, [touched, resting, total]);

  return (
    <section
      className={`vx tone-${pack.tone}`}
      aria-roledescription="carrossel"
      aria-label="Coleções em destaque"
      onPointerEnter={() => setResting(true)}
      onPointerLeave={() => setResting(false)}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") go(at + 1);
        if (event.key === "ArrowLeft") go(at - 1);
      }}
    >
      <div
        className="vx-field"
        onPointerDown={(event) => (drag.current = event.clientX)}
        onPointerUp={(event) => {
          const moved = drag.current === null ? 0 : event.clientX - drag.current;
          drag.current = null;
          if (Math.abs(moved) > 50) go(at + (moved < 0 ? 1 : -1));
        }}
      >
        <svg className="vx-arms" viewBox="-2 -2 4 4" aria-hidden="true">
          {ARMS.map((path) => (
            <path key={path} d={path} />
          ))}
        </svg>
        {FEATURED.map((item, index) => {
          const ahead = (index - at + total) % total;
          // O que acabou de sair passa por cima de quem olha, em vez de atravessar o vórtice de volta.
          const step = ahead > total - 2 ? ahead - total : ahead;
          if (step > DEEP + 1) return null;
          const { x, y, scale } = whirl(step);
          const style = { "--x": x, "--y": y, "--s": scale, zIndex: 20 - step, opacity: step < 0 || step > DEEP ? 0 : 1 } as CSSProperties;
          return step === 0 ? (
            <Link key={item.slug} to={`/colecoes/${item.slug}`} className="vx-piece front" style={style} aria-label={`Abrir ${item.name}`} draggable={false}>
              <Cutout pack={item} />
            </Link>
          ) : (
            <button key={item.slug} type="button" className="vx-piece" style={style} tabIndex={-1} aria-hidden="true" onClick={() => go(index)}>
              <Cutout pack={item} />
            </button>
          );
        })}
      </div>
      <div className="vx-text">
        <h1>Coleções prontas para imprimir</h1>
        <div key={pack.slug} className="vx-name">
          <h2 style={{ "--longest": longest(pack.name) } as CSSProperties}>{pack.name}</h2>
          <p>{pack.description}</p>
        </div>
        <div className="vx-acts">
          <Link to={`/colecoes/${pack.slug}`} className="key">
            {pieceCount(pack) === 1 ? "Abrir a peça" : `Abrir ${pieces(pack)}`}
            {price}
          </Link>
          <button type="button" className="vx-turn" aria-label="Coleção anterior" onClick={() => go(at - 1)}>
            ←
          </button>
          <button type="button" className="vx-turn" aria-label="Próxima coleção" onClick={() => go(at + 1)}>
            →
          </button>
        </div>
      </div>
    </section>
  );
}

// ---- A parede de cartazes ----

/** Larguras de cada fileira, em doze avos. As sobras do fim se esticam para fechar a parede. */
const ROWS = [[5, 4, 3], [3, 6, 3], [4, 3, 5], [3, 3, 3, 3], [6, 3, 3]];
const REST: Record<number, number[]> = { 1: [12], 2: [7, 5], 3: [4, 5, 3] };
function widths(count: number): number[] {
  const all: number[] = [];
  for (let row = 0; all.length < count; row++) {
    const left = count - all.length;
    const next = ROWS[row % ROWS.length];
    all.push(...(left < next.length ? REST[left] : next));
  }
  return all;
}

function Poster({ pack, wide }: { pack: ReadyPack; wide: number }) {
  const price = usePrice(`pronto/${pack.slug}`);
  return (
    <Link to={`/colecoes/${pack.slug}`} className={`poster tone-${pack.tone}`} style={{ "--wide": wide } as CSSProperties} title={pack.description}>
      <h3>{pack.name}</h3>
      <span>
        {pieces(pack)}
        {price}
      </span>
      <Cutout pack={pack} />
    </Link>
  );
}

/** Coleções fechadas: abrir, baixar e imprimir, sem personalizar nada. */
export default function CollectionsPage() {
  const [query, setQuery] = useSearchParams();
  const search = query.get("busca") ?? "";
  const group = query.get("ver") as ReadyGroup | null;
  const found = useMemo(() => READY.filter((pack) => (!group || pack.groups.includes(group)) && INDEX.get(pack)!.includes(plain(search.trim()))), [group, search]);
  const spans = widths(found.length);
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
      <Vortex />
      <div className="wall-bar">
        <input type="search" value={search} placeholder={`Buscar em ${READY.length} coleções`} aria-label="Buscar coleção" onChange={(event) => change("busca", event.target.value, true)} />
        <div className="wall-groups">
          {[["", "Todas"], ...Object.entries(READY_GROUPS)].map(([key, label]) => (
            <button key={key} type="button" aria-pressed={(group ?? "") === key} onClick={() => change("ver", key, false)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {found.length === 0 ? (
        <p className="pz-empty">Nenhuma coleção com esse filtro.</p>
      ) : (
        <div className="wall">
          {found.map((pack, index) => (
            <Poster key={pack.slug} pack={pack} wide={spans[index]} />
          ))}
        </div>
      )}
    </>
  );
}
