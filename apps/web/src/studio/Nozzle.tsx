import { useEffect, useRef } from "react";
import { calm } from "./motion";

/** Quanto tempo o fio leva para esfriar e sumir, em milésimos. */
const COOLING = 1500;
/** Distância entre os pontos da mesa e até onde o bico os acende. */
const STEP = 30;
const REACH = 230;

type Spot = { x: number; y: number; at: number };
const mix = (a: number[], b: number[], t: number) => `rgb(${a.map((value, i) => Math.round(value + (b[i] - value) * t)).join()})`;
const [HOT, WARM, COLD] = [[255, 246, 255], [132, 88, 255], [40, 29, 82]];

/**
 * O cursor vira o bico da impressora: por onde passa, deixa um fio que sai branco de quente, fica
 * violeta e se apaga na mesa. Parado o mouse, nada se move e nada é desenhado.
 */
export function Nozzle() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (calm()) return;
    const canvas = ref.current!;
    const context = canvas.getContext("2d")!;
    const hand = { x: 0, y: 0, here: false };
    const head = { x: 0, y: 0, light: 0 };
    let trail: Spot[] = [];
    let frame = 0;
    let scroll = window.scrollY;
    let last = 0;

    const thread = (from: Spot, to: Spot, width: number, color: string, shift: number) => {
      context.strokeStyle = color;
      context.lineWidth = width;
      context.beginPath();
      context.moveTo(from.x, from.y + shift);
      context.lineTo(to.x, to.y + shift);
      context.stroke();
    };
    const draw = (now: number) => {
      const passed = Math.min(50, now - last);
      last = now;
      const chase = 1 - Math.exp(-passed / 55);
      head.x += (hand.x - head.x) * chase;
      head.y += (hand.y - head.y) * chase;
      head.light += ((hand.here ? 1 : 0) - head.light) * (1 - Math.exp(-passed / 160));
      const end = trail[trail.length - 1];
      if (hand.here && (!end || Math.hypot(head.x - end.x, head.y - end.y) > 2.5)) trail.push({ x: head.x, y: head.y, at: now });
      trail = trail.filter((spot) => now - spot.at < COOLING);

      context.clearRect(0, 0, window.innerWidth, window.innerHeight);
      const glow = context.createRadialGradient(head.x, head.y, 0, head.x, head.y, REACH);
      glow.addColorStop(0, `rgba(125, 85, 255, ${0.2 * head.light})`);
      glow.addColorStop(0.5, `rgba(125, 85, 255, ${0.07 * head.light})`);
      glow.addColorStop(1, "rgba(125, 85, 255, 0)");
      context.fillStyle = glow;
      context.fillRect(head.x - REACH, head.y - REACH, REACH * 2, REACH * 2);

      // Os pontos da mesa perto do bico acendem e se afastam dele.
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

      context.lineCap = "round";
      const age = (spot: Spot) => (now - spot.at) / COOLING;
      const colorOf = (t: number) => (t < 0.16 ? mix(HOT, WARM, t / 0.16) : mix(WARM, COLD, ((t - 0.16) / 0.84) ** 0.8));
      for (let i = 1; i < trail.length; i++) thread(trail[i - 1], trail[i], 9 * (1 - age(trail[i]) ** 2.2), colorOf(age(trail[i])), 0);
      // O brilho em cima dá volume ao fio.
      for (let i = 1; i < trail.length; i++) if (age(trail[i]) < 0.7) thread(trail[i - 1], trail[i], 1.8, colorOf(age(trail[i]) * 0.55), -1.8);

      // A ponta quente, enquanto o bico anda.
      const speed = Math.min(1, Math.hypot(hand.x - head.x, hand.y - head.y) / 26) * head.light;
      if (speed > 0.02) {
        const tip = context.createRadialGradient(head.x, head.y, 0, head.x, head.y, 34);
        tip.addColorStop(0, `rgba(255, 250, 255, ${speed})`);
        tip.addColorStop(0.2, `rgba(205, 180, 255, ${speed * 0.75})`);
        tip.addColorStop(1, "rgba(130, 85, 255, 0)");
        context.fillStyle = tip;
        context.fillRect(head.x - 34, head.y - 34, 68, 68);
      }

      const resting = Math.hypot(hand.x - head.x, hand.y - head.y) < 0.3 && trail.length === 0 && Math.abs(head.light - (hand.here ? 1 : 0)) < 0.01;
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
    // O fio está na mesa: rola junto com a página.
    const roll = () => {
      const moved = window.scrollY - scroll;
      scroll = window.scrollY;
      for (const spot of trail) spot.y -= moved;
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
  return <canvas ref={ref} className="sh-nozzle" aria-hidden="true" />;
}
