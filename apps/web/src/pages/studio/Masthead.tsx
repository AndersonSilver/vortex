import type { CSSProperties, ReactNode } from "react";

/** Cabeçalho das telas do estúdio. Cada letra do nome sobe de trás de uma linha, uma depois da outra. */
export function Masthead({ title, lead, children }: { title: string; lead: string; children?: ReactNode }) {
  let step = 0;
  return (
    <header className="mast">
      {/* Só o nome recomeça ao mudar: o que vem em `children` fica, com o foco e o texto digitado. */}
      <h1 key={title} aria-label={title}>
        {title.split(" ").map((word, at) => (
          <i key={at} aria-hidden="true">
            {[...word].map((letter, index) => (
              <span key={index} style={{ "--i": step++ } as CSSProperties}>
                <b>{letter}</b>
              </span>
            ))}
          </i>
        ))}
      </h1>
      <p>{lead}</p>
      {children}
    </header>
  );
}
