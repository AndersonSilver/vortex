/**
 * A impressão de espera: uma forma que sobe camada por camada, com o bico correndo na última. Enquanto a peça da
 * pessoa não chega ninguém sabe como ela é, e por isso o que se vê aqui é só traço.
 */
import { useEffect, useRef } from "react";
import { calm } from "../motion";
import { FORMS } from "./forms";

const LAYERS = 74;
const AROUND = 96;
/** Uma volta inteira, em ms. */
const TURN_MS = 26_000;

/** `done`: de 0 a 1. `idle`: nada sendo feito, a forma fica inteira e apagada. */
export function Layers({ done, idle = false, form = 0 }: { done: number; idle?: boolean; form?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const goal = useRef(done);
  goal.current = done;

  useEffect(() => {
    const element = canvas.current!;
    const context = element.getContext("2d")!;
    const { radius } = FORMS[form % FORMS.length];
    const still = calm();
    let frame = 0;
    let shown = idle ? 1 : Math.max(0, goal.current - 0.12);
    let last = performance.now();
    let size = "";
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const { clientWidth: width, clientHeight: height } = element;
      if (!width || !height) return;
      const passed = Math.min(200, Math.max(0, now - last));
      last = now;
      const before = shown;
      // As notícias chegam aos saltos; a impressão anda sem parar.
      if (!idle) shown += (goal.current - shown) * (1 - Math.exp(-passed / 900));
      const ratio = Math.min(2, window.devicePixelRatio);
      const next = `${width}x${height}x${ratio}`;
      if (still && next === size && Math.abs(before - shown) < 1e-4) return;
      if (next !== size) {
        size = next;
        element.width = width * ratio;
        element.height = height * ratio;
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      const tall = Math.min(height * 0.66, width * 0.92);
      const [middle, floor] = [width / 2, height / 2 + tall * 0.47];
      const turn = still ? 0.6 : (now / TURN_MS) * Math.PI * 2;
      const tip = shown * LAYERS;
      const ring = (layer: number) => {
        const t = layer / LAYERS;
        context.beginPath();
        for (let i = 0; i <= AROUND; i++) {
          const angle = (i / AROUND) * Math.PI * 2;
          const r = radius(t, angle + turn) * tall;
          context.lineTo(middle + Math.cos(angle) * r, floor - t * tall + Math.sin(angle) * r * 0.26);
        }
      };
      // O que ainda falta: só um fio a cada tantas camadas.
      if (!idle) {
        context.lineWidth = 1;
        context.strokeStyle = "rgba(167, 139, 255, 0.1)";
        for (let layer = Math.ceil(tip / 5) * 5; layer <= LAYERS; layer += 5) {
          ring(layer);
          context.stroke();
        }
      }
      // De baixo para cima: cada camada tapa o fundo da anterior e deixa ver só a beirada da frente.
      for (let layer = 0; layer <= Math.min(LAYERS, tip); layer++) {
        const age = tip - layer;
        ring(layer);
        context.fillStyle = idle ? "#13101b" : "#171322";
        context.fill();
        context.lineWidth = !idle && age < 1 ? 2 : 1;
        context.strokeStyle = idle ? "rgba(167, 139, 255, 0.2)" : `rgba(${age < 6 ? "226, 214, 255" : "167, 139, 255"}, ${0.34 + 0.6 * Math.exp(-age / 5)})`;
        context.stroke();
      }
      if (idle) return;
      const t = Math.min(1, tip / LAYERS);
      const angle = still ? 0.9 : now / 210;
      const r = radius(t, angle + turn) * tall;
      const [x, y] = [middle + Math.cos(angle) * r, floor - t * tall + Math.sin(angle) * r * 0.26];
      const glow = context.createRadialGradient(x, y, 0, x, y, 46);
      glow.addColorStop(0, "rgba(255, 255, 255, 0.95)");
      glow.addColorStop(0.1, "rgba(226, 214, 255, 0.75)");
      glow.addColorStop(0.35, "rgba(150, 110, 255, 0.3)");
      glow.addColorStop(1, "rgba(120, 75, 255, 0)");
      context.fillStyle = glow;
      context.fillRect(x - 46, y - 46, 92, 92);
      context.fillStyle = "#e9e1ff";
      context.beginPath();
      context.moveTo(x, y - 1);
      context.lineTo(x - 6, y - 15);
      context.lineTo(x + 6, y - 15);
      context.fill();
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [idle, form]);

  return <canvas ref={canvas} className="ia-layers" aria-hidden="true" />;
}
