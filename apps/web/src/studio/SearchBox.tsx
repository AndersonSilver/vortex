import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

/** Quanto esperar a pessoa parar de digitar: refazer a grade a cada letra trava aparelho simples. */
const PAUSE_MS = 220;

/**
 * Busca das telas do estúdio. O que se digita aparece na hora e vai para o endereço (`?busca=`) numa
 * pausa; o botão de voltar e os links do menu mudam o campo junto.
 */
export function SearchBox({ label, placeholder }: { label: string; placeholder: string }) {
  const [query, setQuery] = useSearchParams();
  const asked = query.get("busca") ?? "";
  const [text, setText] = useState(asked);
  const sent = useRef(asked);

  useEffect(() => {
    if (asked !== sent.current) setText(asked);
    sent.current = asked;
  }, [asked]);

  useEffect(() => {
    if (text === sent.current) return;
    const timer = window.setTimeout(() => {
      sent.current = text;
      setQuery(
        (current) => {
          const next = new URLSearchParams(current);
          if (text) next.set("busca", text);
          else next.delete("busca");
          return next;
        },
        { replace: true },
      );
    }, PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [text, setQuery]);

  return <input className="mast-search" type="search" value={text} placeholder={placeholder} aria-label={label} onChange={(event) => setText(event.target.value)} />;
}
