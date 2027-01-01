/** A espera enquanto as cores da textura são achadas: em que passo está, quanto falta e as cores que já apareceram. */
import { useEffect, useRef, type CSSProperties } from "react";
import type { Finding } from "./painting";

/** O que se lê, até onde o passo vai na barra, e quanto ele costuma levar. */
const STEPS: Record<Finding["name"], [text: string, until: number, ms: number]> = {
  open: ["Preparando a peça", 0.08, 700],
  read: ["Lendo a textura", 0.32, 2200],
  shade: ["Separando a tinta da sombra", 0.72, 2800],
  lines: ["Desenhando a divisa das cores", 0.98, 2200],
  show: ["Trocando a textura por filamento", 1, 0],
};

export function FindingNote({ finding: { name, hexes } }: { finding: Finding }) {
  const box = useRef<HTMLDivElement>(null);
  const number = useRef<HTMLElement>(null);
  const done = useRef(0);
  const [text, until, ms] = STEPS[name];
  useEffect(() => {
    const from = done.current;
    const began = performance.now();
    let frame = 0;
    // O passo verdadeiro diz até onde a barra pode ir; dentro dele, ela anda cada vez mais devagar.
    const step = (now: number) => {
      done.current = ms ? from + (until - from) * (1 - Math.exp((-1.6 * Math.max(0, now - began)) / ms)) : until;
      box.current?.style.setProperty("--done", String(done.current));
      if (number.current) number.current.textContent = `${Math.round(done.current * 100)}%`;
      if (ms) frame = requestAnimationFrame(step);
    };
    step(began);
    return () => cancelAnimationFrame(frame);
  }, [until, ms]);
  return (
    <div ref={box} className={`ia-finding${name === "show" ? " over" : ""}`}>
      <p>
        <strong role="status">{text}</strong>
        <b ref={number} aria-hidden="true" />
      </p>
      <i className="ia-bar" aria-hidden="true" />
      {hexes.length > 0 && (
        <ul aria-label="Cores achadas">
          {hexes.map((hex, i) => (
            <li key={i} title={hex} style={{ "--i": i, background: hex } as CSSProperties} />
          ))}
        </ul>
      )}
    </div>
  );
}
