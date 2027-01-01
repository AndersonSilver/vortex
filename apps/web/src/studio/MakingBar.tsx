import { useEffect, useRef } from "react";
import { makingShare } from "./account";

/** O andamento do arquivo, preenchendo o botão de baixar. */
export function MakingBar() {
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    let most = 0;
    const draw = () => {
      // Nunca anda para trás: a estimativa muda quando o servidor responde.
      most = Math.max(most, makingShare());
      if (bar.current) bar.current.style.transform = `scaleX(${most.toFixed(3)})`;
    };
    draw();
    const timer = setInterval(draw, 120);
    return () => clearInterval(timer);
  }, []);
  return <i ref={bar} className="st-making" aria-hidden="true" />;
}
