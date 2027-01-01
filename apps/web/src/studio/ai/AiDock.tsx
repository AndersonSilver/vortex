/** A peça pronta: nome, cor, tamanho, quanto gasta e o arquivo. */
import { useEffect, useState } from "react";
import type { AiCreationDTO, StudioAccountDTO } from "@vortex/shared";
import { useToast } from "../../components/Toast";
import { duration, grams, plain } from "../../pages/studio/bench";
import { plainCredits } from "../account";
import { MaterialSelect, useMaterial } from "../MaterialSelect";
import { MmSlider } from "../parts";
import type { MeshDesk } from "../workshop/mesh-desk";
import { PaintDock, PaintEntry, SeparateDock } from "./AiPaint";
import { useAiOffer, usePatchCreation } from "./data";
import { saveImage, useSavePiece } from "./download";
import type { Painting } from "./painting";
import { COLORS, measure, MOST_COLORS, needsSupport, paintOf, printFile, tallOf, tallRange, type Facts, type Look, type Piece } from "./piece";

interface Props {
  creation: AiCreationDTO;
  piece: Piece | null;
  desk: MeshDesk;
  account: StudioAccountDTO | undefined;
  look: Look;
  onLook: (look: Look) => void;
  textured: boolean;
  onTextured: (textured: boolean) => void;
  /** A parte escolhida na peça dividida; `null` é a peça toda. */
  part: number | null;
  onPart: (part: number | null) => void;
  painting: Painting;
}

/** O nome, que também é o do arquivo. Salva ao sair do campo. */
function NameField({ creation }: { creation: AiCreationDTO }) {
  const patch = usePatchCreation();
  const { showToast } = useToast();
  const [name, setName] = useState(creation.title);
  useEffect(() => setName(creation.title), [creation.title]);
  const save = () => {
    const title = name.trim();
    if (!title) return setName(creation.title);
    if (title !== creation.title) patch.mutate({ id: creation.id, title }, { onError: () => showToast("Não consegui guardar o nome. Tente de novo.", "error") });
  };
  return <input className="ia-name" value={name} maxLength={80} aria-label="Nome da peça" spellCheck={false} onChange={(event) => setName(event.target.value)} onBlur={save} onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()} />;
}

export function AiDock({ creation, piece, desk, account, look, onLook, textured, onTextured, part, onPart, painting }: Props) {
  const { showToast } = useToast();
  const [material, setMaterial] = useMaterial();
  const { save, saving } = useSavePiece();
  const [facts, setFacts] = useState<Facts | null>(null);
  const ready = piece?.ready ?? null;
  const size = ready?.opened.items[0].size;
  const tall = size && tallOf(size, look);

  const many = ready?.parts?.length ?? 1;
  const paint = paintOf(look, many);
  const mixed = many > 1 ? paint.join() : "";
  const { inks, kept, used, mode, trouble } = painting;
  const spools = inks ? used : new Set(paint).size;
  const { data: offer } = useAiOffer();

  useEffect(() => {
    if (!ready) return setFacts(null);
    // Com o pincel na mão, a conta espera.
    if (mode) return;
    let alive = true;
    const timer = window.setTimeout(() => {
      measure(desk, ready, look, material, inks)
        .then((found) => alive && setFacts(found))
        .catch((error: Error) => alive && showToast(error.message, "error"));
    }, 160);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
    // Numa cor só, trocar de cor não muda a conta. Em partes, muda: são as trocas de filamento.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desk, ready, look.tall, look.loose, mixed, material, mode, inks?.join(), kept]);

  const pays = !!account && account.charging && !account.exempt && !creation.released;
  const nameOf = (hex: string) => COLORS.find(([one]) => one === hex)?.[1];
  const now = part === null ? (spools === 1 ? paint[0] : null) : paint[part];
  const pour = (hex: string) => {
    const next: Look = part === null ? { ...look, color: hex, parts: {} } : { ...look, parts: { ...look.parts, [part]: hex } };
    if (new Set(paintOf(next, many)).size > MOST_COLORS) return showToast(`O arquivo leva até ${MOST_COLORS} cores. Repita uma das que já estão na peça.`, "info");
    onLook(next);
    onTextured(false);
  };
  const see = creation.texture && (
    <div className="ia-see" role="group" aria-label="Como ver a peça">
      <button type="button" aria-pressed={!textured} onClick={() => onTextured(false)}>
        {mode ? "Em filamento" : "Como imprime"}
      </button>
      <button type="button" aria-pressed={textured} onClick={() => onTextured(true)}>
        Com a textura
      </button>
    </div>
  );
  const price = creation.separated ? 0 : (offer?.prices.colors ?? 0);
  if (mode === "edit")
    return (
      <PaintDock painting={painting} title={creation.title}>
        {see}
      </PaintDock>
    );
  if (mode === "preview") return <SeparateDock painting={painting} price={price} account={account} had={!!creation.painting} see={see} />;
  return (
    <section className="ia-dock" aria-label="Peça aberta">
      <div className="ia-dock-body">
        <div className="ia-dock-name">
          <NameField key={creation.id} creation={creation} />
          {size && tall && (
            <p>
              {size.map((side) => plain((side * tall) / size[2], 0)).join(" × ")} mm
              {facts && ` · ${grams(facts.grams)} · ${duration(facts.hours)}`}
            </p>
          )}
        </div>
        {many > 1 && !inks && (
          <div className="ia-parts" role="group" aria-label="Partes da peça">
            <span>
              {many} partes <em>Toque em uma, aqui ou na peça, para trocar a cor dela.</em>
            </span>
            <div>
              <button type="button" aria-pressed={part === null} onClick={() => onPart(null)}>
                Todas
              </button>
              {paint.map((hex, i) => (
                <button key={i} type="button" aria-pressed={part === i} aria-label={`Parte ${i + 1}, ${nameOf(hex)}`} onClick={() => onPart(i)}>
                  <i style={{ background: hex }} />
                  {i + 1}
                </button>
              ))}
            </div>
          </div>
        )}
        {!inks && (
          <div className="ia-colors" role="group" aria-label="Cor do filamento">
            <span>
              {part === null ? "Cor do filamento" : `Cor da parte ${part + 1}`} <em>{now ? nameOf(now) : `${spools} cores`}</em>
            </span>
            <div>
              {COLORS.map(([hex, name]) => (
                <button key={hex} type="button" style={{ background: hex }} aria-label={name} title={name} aria-pressed={now === hex} onClick={() => pour(hex)} />
              ))}
            </div>
          </div>
        )}
        {ready && <PaintEntry painting={painting} texture={creation.texture} parts={many > 1} price={account?.exempt ? 0 : price} />}
        {see}
        {many > 1 && (
          <div className="ia-see" role="group" aria-label="Como as partes vão para a mesa">
            <button type="button" aria-pressed={!look.loose} onClick={() => onLook({ ...look, loose: false })}>
              Montada
            </button>
            <button type="button" aria-pressed={look.loose} onClick={() => onLook({ ...look, loose: true })}>
              Partes soltas
            </button>
          </div>
        )}
        {size && tall ? <MmSlider label="Altura" value={tall} range={[...tallRange(size), 1]} onChange={(next) => onLook({ ...look, tall: next })} /> : <p className="ia-small">Medindo a peça…</p>}
        <MaterialSelect value={material} onChange={setMaterial} />
        <ul className="ia-check">
          {creation.parts && ready && many === 1 && <li className="bad">O gerador não achou onde dividir esta peça: ela veio inteira.</li>}
          {many > 1 && <li>{look.loose ? "Cada parte sai sozinha na mesa, para colar depois." : "As partes saem juntas, já no lugar."}</li>}
          {trouble && <li className="bad">A pintura guardada não abriu agora, e o arquivo sairia sem ela. Recarregue a página antes de baixar.</li>}
          {inks && spools > 1 && <li>No arquivo, cada cor é um objeto separado e fechado.</li>}
          {spools === 1 ? (
            <li>Sai em uma cor só{!inks && `: ${nameOf(paint[0])?.toLowerCase()}`}.</li>
          ) : look.loose && !inks ? (
            <li>{spools} cores, uma placa para cada: não troca de filamento no meio.</li>
          ) : (
            <li>
              {spools} cores{facts && `, com ${facts.changes} ${facts.changes === 1 ? "troca" : "trocas"} de filamento`}. Precisa de AMS.{many > 1 && !look.loose && " Em partes soltas gasta menos."}
            </li>
          )}
          {facts && (facts.mouths === 0 ? <li>{many > 1 ? "Todas as partes são fechadas, sem buraco." : "Malha fechada, sem buraco."}</li> : <li className="bad">A malha tem {facts.mouths === 1 ? "uma abertura" : `${facts.mouths} aberturas`}. O Bambu Studio costuma fechar ao fatiar, mas confira a prévia.</li>)}
          {facts && <li>{needsSupport(facts) ? "Tem parte no ar: o arquivo já vai com suporte em árvore ligado." : "Imprime sem suporte."}</li>}
        </ul>
      </div>
      <div className="ia-dock-go">
        <button type="button" className="key" disabled={!ready || trouble || saving !== null} onClick={() => void save(creation, () => printFile(desk, ready!, creation.title, look, material, inks))}>
          {saving ? "Montando o arquivo…" : `Baixar .3mf${pays ? " · 1 crédito" : ""}`}
        </button>
        <p className="ia-small">
          {pays ? `Você tem ${plainCredits(account.balance)}. Depois: ${account.balance - 1}. Baixar esta peça de novo é grátis.` : creation.released ? "Baixar esta peça de novo é grátis." : "Abre direto no Bambu Studio."}
        </p>
      </div>
    </section>
  );
}

/** A imagem pronta: nome, arquivo e o caminho para fazer outra. */
export function AiImageDock({ creation, url, onAgain }: { creation: AiCreationDTO; url: string | undefined; onAgain: () => void }) {
  return (
    <section className="ia-dock" aria-label="Imagem aberta">
      <div className="ia-dock-body">
        <div className="ia-dock-name">
          <NameField key={creation.id} creation={creation} />
          <p>Imagem de referência</p>
        </div>
        <p className="ia-asked">{creation.prompt}</p>
      </div>
      <div className="ia-dock-go two">
        <button type="button" className="key-line" onClick={onAgain}>
          Mudar o texto
        </button>
        <button type="button" className="key-line" disabled={!url} onClick={() => void saveImage(creation.title, url!)}>
          Baixar imagem
        </button>
      </div>
    </section>
  );
}
