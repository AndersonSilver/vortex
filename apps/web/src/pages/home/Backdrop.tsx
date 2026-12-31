import { useEffect, useRef } from "react";
import picture from "../../assets/atelie.webp";
import { calm } from "../../studio/motion";
import { Plate } from "../../studio/Plate";

/** Quanto o ateliê anda contra o cursor, em pixels. Só isso já dá distância entre ele e a peça. */
const SWAY = { x: 22, y: 10 };

/** Fundo da abertura: o ateliê de impressão à noite, desfocado, com a bancada onde a peça pisa. */
export function Backdrop() {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (calm()) return;
    const image = ref.current!;
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const x = (0.5 - event.clientX / window.innerWidth) * 2 * SWAY.x;
      const y = (0.5 - event.clientY / window.innerHeight) * 2 * SWAY.y;
      image.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);
  return (
    <div className="hm-set" aria-hidden="true">
      <img ref={ref} src={picture} alt="" width={2560} height={1300} />
      <Plate />
    </div>
  );
}
