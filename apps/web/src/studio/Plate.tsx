import { useEffect, useRef } from "react";
import { calm } from "./motion";

/** Distância entre os pontos da mesa e até onde o cursor os acende. */
const STEP = 30;
const REACH = 230;

/**
 * A mesa da impressora no fundo das telas: uma luz acompanha o cursor, e os pontos perto dele
 * acendem e abrem caminho. Parado o mouse, nada é desenhado.
 */
export function Plate() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (calm()) return;
    const canvas = ref.current!;
    const context = canvas.getContext("2d")!;
    const hand = { x: 0, y: 0, here: false };
    const head = { x: 0, y: 0, light: 0 };
    let frame = 0;
    let scroll = window.scrollY;
    let last = 0;

    const draw = (now: number) => {
      const passed = Math.min(50, now - last);
      last = now;
      const chase = 1 - Math.exp(-passed / 55);
      head.x += (hand.x - head.x) * chase;
      head.y += (hand.y - head.y) * chase;
      head.light += ((hand.here ? 1 : 0) - head.light) * (1 - Math.exp(-passed / 160));

      context.clearRect(0, 0, window.innerWidth, window.innerHeight);
      const glow = context.createRadialGradient(head.x, head.y, 0, head.x, head.y, REACH);
      glow.addColorStop(0, `rgba(125, 85, 255, ${0.2 * head.light})`);
      glow.addColorStop(0.5, `rgba(125, 85, 255, ${0.07 * head.light})`);
      glow.addColorStop(1, "rgba(125, 85, 255, 0)");
      context.fillStyle = glow;
      context.fillRect(head.x - REACH, head.y - REACH, REACH * 2, REACH * 2);

      // Os pontos da mesa perto do cursor acendem e se afastam dele.
      const drift = ((scroll % STEP) + STEP) % STEP;
      for (let x = Math.ceil((head.x - REACH) / STEP) * STEP; x < head.x + REACH; x += STEP) {
        for (let y = Math.ceil((head.y - REACH + drift) / STEP) * STEP - drift; y < head.y + REACH; y += STEP) {
          const far = Math.hypot(x - head.x, y - head.y);
          const near = Math.max(0, 1 - far / REACH) ** 2 * head.light;
          if (near < 0.02) continue;
          const push = (near * 13) / Math.max(1, far);
          context.fillStyle = `rgba(196, 176, 255, ${near * 0.95})`;
          context.beginPath();
          context.arc(x + (x - head.x) * push, y + (y - head.y) * push, 0.9 + near * 1.9, 0, Math.PI * 2);
          context.fill();
        }
      }

      const resting = Math.hypot(hand.x - head.x, hand.y - head.y) < 0.3 && Math.abs(head.light - (hand.here ? 1 : 0)) < 0.01;
      frame = resting ? 0 : requestAnimationFrame(draw);
    };
    const wake = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(draw);
    };
    const resize = () => {
      const scale = Math.min(2, window.devicePixelRatio);
      canvas.width = window.innerWidth * scale;
      canvas.height = window.innerHeight * scale;
      context.setTransform(scale, 0, 0, scale, 0, 0);
      wake();
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      if (!hand.here && head.light < 0.05) Object.assign(head, { x: event.clientX, y: event.clientY });
      Object.assign(hand, { x: event.clientX, y: event.clientY, here: true });
      wake();
    };
    const leave = () => {
      hand.here = false;
      wake();
    };
    // Os pontos são da página: rolam junto com ela.
    const roll = () => {
      scroll = window.scrollY;
      if (hand.here) wake();
    };
    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("scroll", roll, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("scroll", roll);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, []);
  return <canvas ref={ref} className="sh-plate" aria-hidden="true" />;
}
