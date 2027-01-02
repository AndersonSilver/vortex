import { useMemo, useState } from "react";
import { renameFirstText, type Design } from "./design";
import type { StudioModel } from "./models";

const PROBE = "§";

/** O nome da peça, à mão na bancada: trocar o nome não precisa abrir o editor. */
export function NameField({ model, design, label, onChange }: { model: StudioModel; design: Design; label: string; onChange: (next: Design) => void }) {
  const rename = model.rename ?? renameFirstText;
  /** O texto que o modelo troca. Na letra grande mudam a inicial e o nome: vale o nome, que é o mais comprido. */
  const current = useMemo(() => {
    if (model.phrase) return model.phrase(design);
    const texts = rename(design, PROBE).objects.flatMap((object, index) => {
      const before = design.objects[index];
      return object.kind === "text" && object.text === PROBE && before?.kind === "text" ? [before.text] : [];
    });
    return texts.sort((a, b) => b.length - a.length)[0] ?? null;
  }, [design, model, rename]);
  /** Enquanto digita, o campo mostra o que foi digitado: há modelo que põe tudo em maiúsculas. */
  const [typed, setTyped] = useState<string | null>(null);
  if (current === null) return null;
  return (
    <label className="st-name">
      {label}
      <input
        value={typed ?? current}
        maxLength={40}
        autoComplete="off"
        spellCheck={false}
        onFocus={(event) => event.target.select()}
        onBlur={() => setTyped(null)}
        onChange={(event) => {
          setTyped(event.target.value);
          onChange(rename(design, event.target.value));
        }}
      />
    </label>
  );
}
