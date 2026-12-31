import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import type { PersonalizedProductDTO } from "@vortex/shared";
import { CustomQuoteModal } from "../components/CustomQuoteModal";
import { ProductCard } from "../components/ProductCard";
import { usePersonalizedProducts } from "../hooks/usePersonalization";
import { useProductCategories } from "../hooks/useProductCategories";
import { onDisplay, useProducts } from "../hooks/useProducts";
import deskPicture from "../assets/escola.webp";
import { catalogOf, coverOf, cutoutOf } from "../studio/catalog";
import { calm, useSeen } from "../studio/motion";
import { TOOL_GROUPS, TOOLS } from "../studio/workshop/list";
import { KINDS } from "./home/kinds";
import { Plans, PlansCall } from "./home/Plans";
import "./home/home.css";

// O 3D pesa: o texto da abertura aparece antes dele.
const NameStage = lazy(() => import("./home/NameStage"));
const Packs = lazy(() => import("./home/Packs"));

const STEPS = [
  { name: "Escolha", about: "Um modelo do estúdio ou uma coleção já pronta." },
  { name: "Desenhe", about: "Nome, letra, cores e medidas. A peça muda na tela enquanto você mexe." },
  { name: "Imprima", about: "Baixe o .3mf com as cores separadas e abra no Bambu Studio." },
];

/** Abertura: a pessoa escreve um nome e a peça se imprime ali. Parada, passa uma demonstração. */
function Opening() {
  const navigate = useNavigate();
  const [at, setAt] = useState(0);
  const [typed, setTyped] = useState<string | null>(null);
  const [text, setText] = useState(KINDS[0].sample);
  /** A demonstração para no primeiro toque, para a peça não trocar debaixo do dedo. */
  const [touched, setTouched] = useState(false);
  const project = useRef<unknown>(null);
  const section = useRef<HTMLElement>(null);
  const kind = KINDS[at];
  const shown = typed ?? kind.sample;

  useEffect(() => {
    const timer = window.setTimeout(() => setText(shown.trim() || kind.sample), typed === null ? 0 : 420);
    return () => window.clearTimeout(timer);
  }, [shown, typed, kind]);

  useEffect(() => {
    if (touched || calm()) return;
    const timer = window.setInterval(() => {
      if (!document.hidden && section.current!.getBoundingClientRect().bottom > 200) setAt((current) => (current + 1) % KINDS.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [touched]);

  const open = () => {
    const ready = text === (shown.trim() || kind.sample) ? project.current : null;
    navigate(`/personalizados/${kind.slug}`, ready ? { state: { project: ready } } : undefined);
  };
  return (
    <section ref={section} className="hm-open" onPointerDown={() => setTouched(true)}>
      <Suspense fallback={null}>
        <NameStage kind={kind} text={text} project={project} />
      </Suspense>
      <div className="hm-lead">
        <h1>
          <span>
            <b>Escreva um nome.</b>
          </span>
          <span>
            <b>Ele vira peça.</b>
          </span>
        </h1>
        <PlansCall />
      </div>
      <form
        className="hm-desk"
        onPointerEnter={() => setTouched(true)}
        onSubmit={(event) => {
          event.preventDefault();
          open();
        }}
      >
        <input
          value={shown}
          maxLength={14}
          aria-label="Nome da peça"
          autoComplete="off"
          spellCheck={false}
          onFocus={(event) => {
            setTouched(true);
            if (typed === null) event.target.select();
          }}
          onChange={(event) => setTyped(event.target.value)}
        />
        <div className="hm-kinds" role="group" aria-label="Tipo de peça">
          {KINDS.map((item, index) => (
            <button
              key={item.slug}
              type="button"
              aria-pressed={index === at}
              onClick={() => {
                setTouched(true);
                setTyped((current) => current ?? shown);
                setAt(index);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
        <button type="submit" className="key">
          Personalizar esta peça
        </button>
      </form>
    </section>
  );
}

/** Fileira de capas que corre sozinha. A segunda metade repete a primeira, para a volta não aparecer. */
function Drift({ items, back }: { items: PersonalizedProductDTO[]; back?: boolean }) {
  return (
    <div className={`hm-drift${back ? " back" : ""}`}>
      {[false, true].map((copy) => (
        <ul key={String(copy)} aria-hidden={copy || undefined}>
          {items.map((item) => (
            <li key={item.id}>
              <Link to={`/personalizados/${item.slug}`} tabIndex={copy ? -1 : undefined}>
                <img src={item.imageUrl ?? coverOf(item.slug)} alt="" loading="lazy" decoding="async" draggable={false} />
                <span>{item.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}

function Models() {
  const { data } = usePersonalizedProducts();
  const { rows, total } = useMemo(() => {
    const catalog = catalogOf(data);
    const listed = catalog.filter((item) => item.imageUrl ?? coverOf(item.slug));
    // De tantos em tantos, para as fileiras misturarem os grupos.
    const step = Math.max(1, Math.floor(listed.length / 36));
    const picked = listed.filter((_, index) => index % step === 0).slice(0, 36);
    return { rows: [picked.filter((_, index) => index % 2 === 0), picked.filter((_, index) => index % 2 === 1)], total: catalog.length };
  }, [data]);
  if (total === 0) return null;
  return (
    <section className="hm-models">
      <header className="hm-head">
        <h2>{total} modelos para personalizar</h2>
        <Link to="/personalizados" className="key-line">
          Ver todos os modelos
        </Link>
      </header>
      <Drift items={rows[0]} />
      <Drift items={rows[1]} back />
    </section>
  );
}

/** A chamada da época. */
function Season() {
  return (
    <Link to="/volta-as-aulas" className="hm-season">
      <img src={deskPicture} alt="" loading="lazy" decoding="async" />
      <div>
        <h2>Volta às aulas</h2>
        <p>O material de um aluno, ou da turma inteira, com o nome de cada um.</p>
        <span className="key">Abrir o catálogo</span>
      </div>
    </Link>
  );
}

/** Os três passos. A peça se imprime conforme a página rola. */
function How() {
  const ref = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);
  useEffect(() => {
    const element = ref.current!;
    const measure = () => {
      const { top, height } = element.getBoundingClientRect();
      const done = Math.min(1, Math.max(0, -top / (height - window.innerHeight)));
      element.style.setProperty("--done", String(Math.min(1, done * 1.12)));
      setStep(Math.min(STEPS.length - 1, Math.floor(done * STEPS.length)));
    };
    measure();
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, []);
  const image = cutoutOf("torre-de-dados-castelo");
  return (
    <section ref={ref} className="hm-how" id="how" aria-label="Como funciona">
      <div className="hm-how-in">
        <div className="hm-tower" aria-hidden="true">
          <img className="ghost" src={image} alt="" />
          <img className="ink" src={image} alt="" />
          <i />
        </div>
        <ol>
          {STEPS.map(({ name, about }, index) => (
            <li key={name} className={index <= step ? "on" : ""}>
              <h2>{name}</h2>
              <p>{about}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Uma ferramenta por card: o ícone, o que ela entrega e a peça dela. `pathLength` deixa o traço se desenhar. */
function Tools() {
  const ref = useSeen<HTMLUListElement>();
  const [open, setOpen] = useState<number | null>(null);
  const group = TOOL_GROUPS[open ?? 0];
  return (
    <section className="hm-tools">
      <header className="hm-head">
        <h2>Oficina, grátis e sem conta</h2>
        <Link to="/oficina" className="key-line">
          Ver as {TOOLS.length} ferramentas
        </Link>
      </header>
      <div className="hm-tabs">
        <div className="field-groups" role="group" aria-label="Tipo de ferramenta">
          {TOOL_GROUPS.map(({ name }, index) => (
            <button key={name} type="button" aria-pressed={group.name === name} onClick={() => setOpen(index)}>
              {name}
              {group.name === name && <i />}
            </button>
          ))}
        </div>
        <p>{group.lead}</p>
      </div>
      <ul ref={ref} data-swap={open === null ? undefined : ""}>
        {group.tools.map(({ path, name, about, gives, art, icon }, index) => (
          <li key={path} style={{ "--i": index } as CSSProperties}>
            <Link to={`/oficina/${path}`}>
              <svg viewBox="0 0 32 32" aria-hidden="true">
                {icon.map((d) => (
                  <path key={d} d={d} pathLength={1} />
                ))}
              </svg>
              <em aria-label={`Sai em ${gives}`}>{gives}</em>
              <img src={cutoutOf(art)} alt="" loading="lazy" decoding="async" draggable={false} />
              <strong>{name}</strong>
              <span>{about}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Shop() {
  const [category, setCategory] = useState("all");
  const { data: listed, isLoading, isError } = useProducts();
  const all = useMemo(() => (listed ?? []).filter(onDisplay), [listed]);
  const products = category === "all" ? all : all.filter((product) => product.category === category);
  // Pede a lista toda (inativa em uso vem junto, para o card do produto ter o rótulo)
  // e mostra como filtro só a ativa que tem peça.
  const { data: categories = [] } = useProductCategories(true);
  if (!isLoading && !isError && all.length === 0) return null;
  return (
    <section className="hm-shop" id="catalog">
      <header className="hm-head">
        <h2>Prefere receber pronto?</h2>
        <div className="field-groups">
          {[{ slug: "all", name: "Tudo" }, ...categories.filter((item) => item.active && all.some((product) => product.category === item.slug))].map((item) => (
            <button key={item.slug} type="button" aria-pressed={category === item.slug} onClick={() => setCategory(item.slug)}>
              {item.name}
              {category === item.slug && <i />}
            </button>
          ))}
        </div>
      </header>
      {isLoading ? (
        <p className="pz-empty">Carregando peças...</p>
      ) : isError || products.length === 0 ? (
        <p className="pz-empty">{isError ? "Não foi possível carregar as peças agora." : "Nenhuma peça nesta categoria."}</p>
      ) : (
        <div className="product-grid">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </section>
  );
}

/** Leva à parte pedida no endereço (`/#catalog`) e fica nela enquanto o que vem acima ainda cresce. */
function useHash() {
  const { hash } = useLocation();
  useEffect(() => {
    const target = hash && document.getElementById(hash.slice(1));
    if (!target) return;
    const observer = new ResizeObserver(() => target.scrollIntoView());
    observer.observe(document.body);
    const release = () => observer.disconnect();
    const timer = window.setTimeout(release, 8000);
    const touches = ["wheel", "touchstart", "pointerdown", "keydown"];
    for (const name of touches) window.addEventListener(name, release, { passive: true });
    return () => {
      release();
      window.clearTimeout(timer);
      for (const name of touches) window.removeEventListener(name, release);
    };
  }, [hash]);
}

/** Entrada do site. */
export default function HomePage() {
  useHash();
  const [quoting, setQuoting] = useState(false);
  return (
    <>
      <Opening />
      <Models />
      <How />
      <Plans />
      <Season />
      <section className="hm-packs">
        <header className="hm-head">
          <h2>Coleções prontas, é só imprimir</h2>
          <Link to="/colecoes" className="key-line">
            Ver as coleções
          </Link>
        </header>
        <Suspense fallback={<div className="hm-wait" />}>
          <Packs />
        </Suspense>
      </section>
      <Tools />
      <Shop />
      <section className="hm-quote" id="custom">
        <h2>Já tem o arquivo e quer a peça na mão?</h2>
        <p>Mande o STL, OBJ ou 3MF e peça um orçamento de impressão.</p>
        <button type="button" className="key" onClick={() => setQuoting(true)}>
          Pedir orçamento
        </button>
      </section>
      <div className="hm-foot">
        <span>© 2026 Vórtex 3D</span>
        <Link to="/personalizados">Modelos</Link>
        <Link to="/colecoes">Coleções</Link>
        <Link to="/oficina">Oficina</Link>
        <Link to="/estante">Estante</Link>
        <Link to="/planos">Planos</Link>
      </div>
      <CustomQuoteModal open={quoting} onClose={() => setQuoting(false)} />
    </>
  );
}
