import { useEffect, useRef } from "react";
import { flushSync } from "react-dom";

export const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

type WithTransition = Document & { startViewTransition?: (change: () => Promise<void> | void) => unknown };

/**
 * Troca de tela em que o que existe antes e depois desliza de um lugar para o outro. `until` segura a
 * foto do depois até o elemento existir. Navegador sem o recurso troca direto.
 */
export function morph(change: () => void, until?: string) {
  const page = document as WithTransition;
  if (!page.startViewTransition || calm()) return change();
  page.startViewTransition(async () => {
    flushSync(change);
    for (let tries = 0; until && tries < 30 && !document.querySelector(until); tries++) await new Promise((done) => setTimeout(done, 20));
  });
}

const waiting = new WeakMap<Element, () => void>();
let watcher: IntersectionObserver | undefined;

/** Põe a classe `seen` quando o elemento entra na tela pela primeira vez. */
export function useSeen<T extends Element>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    watcher ??= new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries) if (isIntersecting) waiting.get(target)?.();
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    const eye = watcher;
    waiting.set(element, () => {
      element.classList.add("seen");
      eye.unobserve(element);
    });
    eye.observe(element);
    return () => eye.unobserve(element);
  }, []);
  return ref;
}
