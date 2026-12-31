import { useState } from "react";
import { MATERIALS, type MaterialKey } from "../lib/bambu-project";

/** "PLA Basic", "PLA Matte" e "PLA" são o mesmo para o ajuste de impressão. */
export const materialOf = (kind: string | undefined): MaterialKey | undefined => (Object.keys(MATERIALS) as MaterialKey[]).find((key) => kind?.toLowerCase().startsWith(key));

const MATERIAL_KEY = "vortex-studio:filamento";

function loadMaterial(): MaterialKey {
  const saved = localStorage.getItem(MATERIAL_KEY);
  return saved && saved in MATERIALS ? (saved as MaterialKey) : "petg";
}

/** O filamento vale para todos os modelos: é o que está na impressora, não algo da peça. */
export function useMaterial(asked?: MaterialKey): [MaterialKey, (next: MaterialKey) => void] {
  // O arquivo que já diz o filamento vale mais que o último escolhido, mas não troca a escolha guardada.
  const [material, setMaterial] = useState(asked ?? loadMaterial);
  return [
    material,
    (next) => {
      setMaterial(next);
      localStorage.setItem(MATERIAL_KEY, next);
    },
  ];
}

export function MaterialSelect({ value, onChange }: { value: MaterialKey; onChange: (next: MaterialKey) => void }) {
  return (
    <label className="st-material">
      Filamento
      <select value={value} onChange={(event) => onChange(event.target.value as MaterialKey)}>
        {Object.entries(MATERIALS).map(([key, item]) => (
          <option key={key} value={key}>
            {item.label}
          </option>
        ))}
      </select>
    </label>
  );
}
