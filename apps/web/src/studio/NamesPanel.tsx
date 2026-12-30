import { useRef, useState } from "react";
import { useToast } from "../components/Toast";
import { batches, MAX_PIECES, readSheet, type NameList } from "./names";

const people = (count: number) => (count === 1 ? "1 peça" : `${count} peças`);

/** Lista de nomes: digitada, colada de uma planilha ou lida de um arquivo. */
export function NamesPanel({
  text,
  list,
  perFile,
  hasColor,
  hasTeam,
  onChange,
}: {
  text: string;
  list: NameList;
  perFile: number;
  hasColor: boolean;
  hasTeam: boolean;
  onChange: (text: string) => void;
}) {
  const { showToast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(list.total > 0);
  const files = batches(Array(list.total).fill(0), perFile).length;
  const extras = ["quantidade", ...(hasColor ? ["cor"] : []), ...(hasTeam ? ["time"] : [])];

  async function read(file: File) {
    if (/\.(xlsx?|ods|numbers)$/i.test(file.name)) {
      showToast("Copie as células da planilha e cole aqui, ou salve como CSV.", "info");
      return;
    }
    try {
      onChange(await readSheet(file));
    } catch {
      showToast("Não consegui ler este arquivo. Copie as células da planilha e cole aqui.", "error");
    }
  }

  return (
    <details className="st-group" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Vários nomes de uma vez</summary>
      <label className="st-names">
        Um nome por linha, ou cole as colunas da planilha
        <textarea rows={5} value={text} placeholder={"Ana\nJoão\nMaria"} onChange={(event) => onChange(event.target.value)} />
      </label>
      <div className="st-names-tools">
        <button type="button" className="st-mini" onClick={() => fileRef.current?.click()}>
          Abrir CSV
        </button>
        {text !== "" && (
          <button type="button" className="st-mini" onClick={() => onChange("")}>
            Limpar
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept=".csv,.tsv,.txt,text/csv,text/plain"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void read(file);
          }}
        />
      </div>
      {list.total > 0 ? (
        <>
          <p className="st-muted">
            {people(list.total)}
            {files > 1 ? `, em ${files} arquivos dentro de um .zip` : ", num arquivo só"}. Cada uma leva seu nome no lugar do texto do desenho.
          </p>
          <ol className="st-names-list">
            {list.rows.map((row, index) => (
              <li key={index}>
                {row.color && <i style={{ background: row.color }} />}
                {row.name}
                {row.team && <small>{row.team}</small>}
                {row.count > 1 && <b>×{row.count}</b>}
              </li>
            ))}
          </ol>
        </>
      ) : (
        <p className="st-muted">
          Até {MAX_PIECES} peças. Na planilha, a primeira coluna é o nome; depois podem vir {extras.join(", ").replace(/, ([^,]*)$/, " e $1")}. Em branco, sai só a peça da prévia.
        </p>
      )}
      {list.cut > 0 && (
        <p className="st-warning">
          {list.cut === 1 ? "1 linha ficou" : `${list.cut} linhas ficaram`} de fora: o limite é de {MAX_PIECES} peças por vez.
        </p>
      )}
      {list.ignored.length > 0 && <p className="st-muted">Não usei: {[...new Set(list.ignored)].slice(0, 6).join(", ")}. Só reconheço {extras.join(", ")} depois do nome.</p>}
    </details>
  );
}
