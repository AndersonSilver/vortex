import { useMemo, useRef, useState } from "react";
import type { Design } from "./design";
import { renamed } from "./hand";
import type { StudioModel } from "./models";

const PROBE = "§";

/** O nome da peça, à mão na bancada: trocar o nome não precisa abrir o editor. */
export function NameField({ model, design, label, onChange }: { model: StudioModel; design: Design; label: string; onChange: (next: Design) => void }) {
  /** O texto que o modelo troca. Na letra grande mudam a inicial e o nome: vale o nome, que é o mais comprido. */
  const current = useMemo(() => {
    if (model.phrase) return model.phrase(design);
    const texts = renamed(model, design, PROBE).objects.flatMap((object, index) => {
      const before = design.objects[index];
      return object.kind === "text" && object.text === PROBE && before?.kind === "text" ? [before.text] : [];
    });
    return texts.sort((a, b) => b.length - a.length)[0] ?? null;
  }, [design, model]);
  /** Enquanto digita, o campo mostra o que foi digitado: há modelo que põe tudo em maiúsculas. */
  const [typed, setTyped] = useState<string | null>(null);
  /** O desenho de quando o campo foi aberto: nome comprido encolhe a letra, e apagar devolve o tamanho. */
  const base = useRef(design);
  if (current === null) return null;
  return (
    <label className="st-name">
      {label}
      <input
        value={typed ?? current}
        maxLength={40}
        autoComplete="off"
        spellCheck={false}
        onFocus={(event) => {
          base.current = design;
          event.target.select();
        }}
        onBlur={() => setTyped(null)}
        onChange={(event) => {
          setTyped(event.target.value);
          onChange(renamed(model, base.current, event.target.value));
        }}
      />
    </label>
  );
}
