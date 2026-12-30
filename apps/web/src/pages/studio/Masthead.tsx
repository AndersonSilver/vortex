import type { CSSProperties, ReactNode } from "react";

/** Cabeçalho das telas do estúdio. Cada letra do nome sobe de trás de uma linha, uma depois da outra. */
export function Masthead({ title, lead, children }: { title: string; lead: string; children?: ReactNode }) {
  return (
    <header className="mast">
      <h1 aria-label={title}>
        {[...title].map((letter, index) => (
          <span key={index} aria-hidden="true" style={{ "--i": index } as CSSProperties}>
            <b>{letter}</b>
          </span>
        ))}
      </h1>
      <p>{lead}</p>
      {children}
    </header>
  );
}
