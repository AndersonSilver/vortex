import { useEffect, useRef, useState } from "react";
import { useToast } from "../components/Toast";
import { toSvgPath } from "./geometry";
import { teamCrest, removeCrest, saveCrest, useOwnCrests, type Crest } from "./crests";
import { ImportImageDialog } from "./ImportImageDialog";
import type { Field, Params } from "./models";
import { analyze, prepareImage, toHex, vectorize } from "./trace";

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

/** O time que o nome do arquivo cita: "sao-paulo.png" é do São Paulo. O nome mais comprido ganha. */
const teamOf = (file: File, labels: string[]) =>
  labels.filter((label) => plain(file.name).includes(plain(label))).sort((a, b) => b.length - a.length)[0];

/** A mesma conta da tela de importar, com os ajustes de fábrica dela: quatro cores e sem o fundo. */
async function traceCrest(file: File, team: string): Promise<Crest> {
  const analysis = analyze(await prepareImage(file), 4, true);
  const { layers, silhouette } = vectorize(analysis, analysis.palette.map((_, index) => [index]), 1);
  return { name: team, polys: silhouette, layers: layers.map((layer, index) => ({ hex: toHex(analysis.palette[index]), polys: layer.polys })) };
}

function CrestThumb({ crest }: { crest: Crest }) {
  return (
    <svg viewBox="-0.56 -0.62 1.12 1.24" aria-hidden="true">
      <g transform="scale(1,-1)" fillRule="evenodd">
        {crest.layers.map((layer, index) => (
          <path key={index} d={toSvgPath(layer.polys)} fill={layer.hex ?? "#fff"} />
        ))}
      </g>
    </svg>
  );
}

/** Lista de times: escolher um troca as cores e o escudo. Cada time aceita uma imagem própria. */
export function TeamPicker({
  field,
  params,
  compact,
  onPick,
}: {
  field: Extract<Field, { kind: "palettes" }>;
  params: Params;
  /** Só a lista, sem o envio de escudo. */
  compact?: boolean;
  /** `force` põe o escudo mesmo no lugar de outra figura; `null` tira o que houver. */
  onPick: (changes: Params, crest: Crest | null, force: boolean) => void;
}) {
  const own = useOwnCrests();
  const { showToast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const manyRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const chosen = field.options.find((option) => option.label === params[field.key]);
  const crestOf = (option: (typeof field.options)[number]) => own[option.label] ?? teamCrest(option.label, option.crest);

  // Ctrl+V com uma imagem copiada abre a tela de importar para o time escolhido.
  const canPaste = Boolean(chosen) && !file && !compact;
  useEffect(() => {
    if (!canPaste) return;
    const onPaste = (event: ClipboardEvent) => {
      const image = [...(event.clipboardData?.files ?? [])].find((item) => item.type.startsWith("image/"));
      // Com o editor aberto por cima da bancada, só vale a lista que está nele; em outra tela de importar, nenhuma.
      const editor = document.querySelector(".st-editor");
      if (!image || document.querySelector(".st-dialog-overlay") || !rootRef.current?.offsetParent || (editor && !editor.contains(rootRef.current))) return;
      event.preventDefault();
      setFile(image);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [canPaste]);

  /** Vários arquivos de uma vez: cada um vai para o time que o nome cita. */
  async function importMany(files: File[]) {
    const labels = field.options.map((option) => option.label);
    const saved: string[] = [];
    const failed: string[] = [];
    for (const [index, item] of files.entries()) {
      setBusy(`Lendo ${index + 1} de ${files.length}...`);
      // Um instante para o aviso aparecer antes da conta, que trava a página.
      await new Promise((resolve) => setTimeout(resolve, 30));
      const team = teamOf(item, labels);
      try {
        if (!team) throw new Error("sem time no nome");
        const crest = await saveCrest(team, await traceCrest(item, team));
        saved.push(team);
        if (team === chosen?.label) onPick({}, crest, false);
      } catch {
        failed.push(item.name);
      }
    }
    setBusy(null);
    if (saved.length) showToast(`Escudos guardados: ${saved.join(", ")}.`, "success");
    if (failed.length) showToast(`Não entraram: ${failed.join(", ")}. O nome do arquivo precisa ter o nome do time.`, "error");
  }

  return (
    <div className="st-color" ref={rootRef}>
      <span className="st-color-label">{field.label}</span>
      {field.hint && <p>{field.hint}</p>}
      <div className="st-teams">
        {field.options.map((option) => (
          <button
            key={option.label}
            type="button"
            className={option === chosen ? "active" : ""}
            aria-pressed={option === chosen}
            // Peça que abriu sem time ganha o escudo já na primeira escolha.
            onClick={() => onPick({ ...option.colors, [field.key]: option.label }, crestOf(option), !chosen)}
          >
            <CrestThumb crest={crestOf(option)} />
            {option.label}
          </button>
        ))}
      </div>
      {!compact && (
      <div className="st-team-crest">
        <button type="button" className="st-mini" disabled={busy !== null} onClick={() => manyRef.current?.click()}>
          {busy ?? "Enviar vários escudos"}
        </button>
        <p>Dê a cada arquivo o nome do time, como sao-paulo.png.</p>
        <input
          ref={manyRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple
          hidden
          onChange={(event) => {
            const files = [...(event.target.files ?? [])];
            event.target.value = "";
            if (files.length) void importMany(files);
          }}
        />
      </div>
      )}
      {chosen && !compact && (
        <div className="st-team-crest">
          <p>{own[chosen.label] ? `${chosen.label}: usando a imagem que você enviou.` : `${chosen.label}: escudo do estúdio. Para usar outro, cole a imagem com Ctrl+V ou envie o arquivo. Ela fica guardada neste navegador.`}</p>
          <div className="st-layouts">
            <button type="button" className="st-mini" onClick={() => fileRef.current?.click()}>
              {own[chosen.label] ? "Trocar imagem" : "Enviar escudo"}
            </button>
            <button type="button" className="st-mini" onClick={() => onPick({}, crestOf(chosen), true)}>
              Pôr no desenho
            </button>
            <button type="button" className="st-mini" onClick={() => onPick({}, null, false)}>
              Sem escudo
            </button>
            {own[chosen.label] && (
              <button
                type="button"
                className="st-mini"
                onClick={() => {
                  removeCrest(chosen.label).catch(() => showToast("Não consegui apagar a imagem deste navegador.", "error"));
                  onPick({}, teamCrest(chosen.label, chosen.crest), false);
                }}
              >
                Voltar ao original
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            hidden
            onChange={(event) => {
              setFile(event.target.files?.[0] ?? null);
              event.target.value = "";
            }}
          />
        </div>
      )}
      {file && chosen && (
        <ImportImageDialog
          file={file}
          pieceColor={String(params.colorB)}
          onCancel={() => setFile(null)}
          onAdd={(image) => {
            setFile(null);
            saveCrest(chosen.label, image).catch(() => showToast("O escudo entrou no desenho, mas o navegador não conseguiu guardá-lo.", "error"));
            onPick({}, { ...image, name: `Escudo ${chosen.label}` }, true);
          }}
        />
      )}
    </div>
  );
}
