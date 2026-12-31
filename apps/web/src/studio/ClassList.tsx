import { useRef } from "react";
import { useToast } from "../components/Toast";
import { readSheet, type NameList } from "./names";

/** Abrir a planilha e limpar a lista. */
export function SheetTools({ text, onChange }: { text: string; onChange: (text: string) => void }) {
  const { showToast } = useToast();
  const file = useRef<HTMLInputElement>(null);

  async function read(picked: File) {
    if (/\.(xlsx?|ods|numbers)$/i.test(picked.name)) {
      showToast("Copie as células da planilha e cole aqui, ou salve como CSV.", "info");
      return;
    }
    try {
      onChange(await readSheet(picked));
    } catch {
      showToast("Não consegui ler este arquivo. Copie as células da planilha e cole aqui.", "error");
    }
  }

  return (
    <div className="st-names-tools">
      <button type="button" className="st-mini" onClick={() => file.current?.click()}>
        Abrir CSV
      </button>
      {text !== "" && (
        <button type="button" className="st-mini" onClick={() => onChange("")}>
          Limpar
        </button>
      )}
      <input
        ref={file}
        type="file"
        accept=".csv,.tsv,.txt,text/csv,text/plain"
        hidden
        onChange={(event) => {
          const picked = event.target.files?.[0];
          event.target.value = "";
          if (picked) void read(picked);
        }}
      />
    </div>
  );
}

/** A lista de chamada de um kit. Tocar num nome mostra as peças dele no palco. */
export function ClassList({ text, list, limit, at, onPick, onChange }: { text: string; list: NameList; limit: number; at: number; onPick: (index: number) => void; onChange: (text: string) => void }) {
  return (
    <div className="st-class">
      <label className="st-names">
        <span>
          <strong>Lista de nomes</strong>
          <output>
            {list.total} de {limit}
          </output>
        </span>
        <textarea rows={6} value={text} spellCheck={false} placeholder={"Cole aqui, um por linha:\nAna Clara\nBento\nHelena"} onChange={(event) => onChange(event.target.value)} />
      </label>
      <SheetTools text={text} onChange={onChange} />
      {list.rows.length > 0 && (
        <div className="st-class-names" role="group" aria-label="Ver as peças de">
          {list.rows.map((row, index) => (
            <button key={index} type="button" aria-pressed={index === at} onClick={() => onPick(index)}>
              {row.name}
              {row.count > 1 && ` ×${row.count}`}
            </button>
          ))}
        </div>
      )}
      {list.cut > 0 && (
        <p className="st-warning">
          {list.cut === 1 ? "1 nome ficou" : `${list.cut} nomes ficaram`} de fora: cabem {limit} por vez.
        </p>
      )}
    </div>
  );
}
