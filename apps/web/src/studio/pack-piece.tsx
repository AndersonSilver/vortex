import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { usePrice } from "./account";
import { cutoutOf } from "./catalog";
import { morph, useSeen } from "./motion";
import { buildReady } from "./produce";
import type { ReadyPack } from "./ready";
import { portrait } from "./snapshot";

export const pieceCount = (pack: ReadyPack) => pack.pieces.reduce((sum, piece) => sum + (piece.count ?? 1), 0);
export const pieces = (pack: ReadyPack) => (pieceCount(pack) === 1 ? "1 peça" : `${pieceCount(pack)} peças`);

const portraits = new Map<string, string>();

/** As peças da coleção sem fundo. Coleção nova, sem o recorte pronto, é retratada na hora. */
export function Cutout({ pack }: { pack: ReadyPack }) {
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

/** Abre a coleção levando a peça clicada até o palco da bancada. */
export function useOpen() {
  const navigate = useNavigate();
  return (event: MouseEvent<HTMLAnchorElement>, pack: ReadyPack, image: HTMLElement | null | undefined) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (image) {
      // A foto voa até o palco; se a peça em 3D estava no lugar dela, sai antes.
      const live = image.closest<HTMLElement>(".live");
      live?.classList.remove("live");
      live?.querySelector<HTMLElement>(".ct-live")?.style.setProperty("display", "none");
      image.style.transition = "none";
      image.style.viewTransitionName = "piece";
    }
    morph(() => navigate(`/colecoes/${pack.slug}`), ".cl-landing");
  };
}

/** Uma coleção na lista: se imprime quando aparece e se inclina para o cursor. */
export function Piece({ pack }: { pack: ReadyPack }) {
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
