import type { ReactNode } from "react";

/** Cabeçalho das telas do estúdio. O nome aparece como sai da impressora: camada por camada, de baixo para cima. */
export function Masthead({ title, lead, children }: { title: string; lead: string; children?: ReactNode }) {
  return (
    <header className="mast">
      <h1 className="printed">
        <span>{title}</span>
      </h1>
      <p>{lead}</p>
      {children}
    </header>
  );
}
