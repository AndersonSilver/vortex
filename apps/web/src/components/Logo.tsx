import { useId } from "react";
import { SYMBOL_BOX, SYMBOL_MARKUP, WORD_BOX, WORD_MARKUP } from "../lib/brand-mark";

/** Marca da Vórtex 3D: símbolo e nome. O tamanho vem da altura do símbolo (`--logo` no CSS). */
export function Logo() {
  const id = useId().replace(/:/g, "");
  return (
    <span className="logo" role="img" aria-label="Vórtex 3D">
      <svg
        className="logo-symbol"
        viewBox={SYMBOL_BOX}
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: SYMBOL_MARKUP.replace(/@/g, `${id}s`) }}
      />
      <svg
        className="logo-word"
        viewBox={WORD_BOX}
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: WORD_MARKUP.replace(/@/g, `${id}w`) }}
      />
    </span>
  );
}
