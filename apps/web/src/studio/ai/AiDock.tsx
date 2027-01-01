/** A peça pronta: nome, cor, tamanho, quanto gasta e o arquivo. */
import { useEffect, useState } from "react";
import type { AiCreationDTO, StudioAccountDTO } from "@vortex/shared";
import { useToast } from "../../components/Toast";
import { duration, grams, plain } from "../../pages/studio/bench";
import { plainCredits } from "../account";
import { MaterialSelect, useMaterial } from "../MaterialSelect";
import { MmSlider } from "../parts";
import type { MeshDesk } from "../workshop/mesh-desk";
import { usePatchCreation } from "./data";
import { useSavePiece } from "./download";
import { COLORS, measure, needsSupport, printFile, tallOf, tallRange, type Facts, type Look, type Piece } from "./piece";

interface Props {
  creation: AiCreationDTO;
  piece: Piece | null;
  desk: MeshDesk;
  account: StudioAccountDTO | undefined;
  look: Look;
  onLook: (look: Look) => void;
  textured: boolean;
  onTextured: (textured: boolean) => void;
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

export function AiDock({ creation, piece, desk, account, look, onLook, textured, onTextured }: Props) {
  const { showToast } = useToast();
  const [material, setMaterial] = useMaterial();
  const { save, saving } = useSavePiece();
  const [facts, setFacts] = useState<Facts | null>(null);
  const opened = piece?.opened ?? null;
  const size = opened?.items[0].size;
  const tall = size && tallOf(size, look);

  useEffect(() => {
    if (!opened) return setFacts(null);
    let alive = true;
    const timer = window.setTimeout(() => {
      measure(desk, opened, look, material)
        .then((found) => alive && setFacts(found))
        .catch((error: Error) => alive && showToast(error.message, "error"));
    }, 160);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
    // A cor não muda a conta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desk, opened, look.tall, material]);

  const pays = !!account && account.charging && !account.exempt && !creation.released;
  const color = COLORS.find(([hex]) => hex === look.color)?.[1];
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
        <div className="ia-colors" role="group" aria-label="Cor do filamento">
          <span>
            Cor do filamento <em>{color}</em>
          </span>
          <div>
            {COLORS.map(([hex, name]) => (
              <button key={hex} type="button" style={{ background: hex }} aria-label={name} title={name} aria-pressed={look.color === hex} onClick={() => (onLook({ ...look, color: hex }), onTextured(false))} />
            ))}
          </div>
        </div>
        {creation.texture && (
          <div className="ia-see" role="group" aria-label="Como ver a peça">
            <button type="button" aria-pressed={!textured} onClick={() => onTextured(false)}>
              Como imprime
            </button>
            <button type="button" aria-pressed={textured} onClick={() => onTextured(true)}>
              Com a textura
            </button>
          </div>
        )}
        {size && tall ? <MmSlider label="Altura" value={tall} range={[...tallRange(size), 1]} onChange={(next) => onLook({ ...look, tall: next })} /> : <p className="ia-small">Medindo a peça…</p>}
        <MaterialSelect value={material} onChange={setMaterial} />
        <ul className="ia-check">
          <li>Sai em uma cor só: {color?.toLowerCase()}.</li>
          {facts && (facts.mouths === 0 ? <li>Malha fechada, sem buraco.</li> : <li className="bad">A malha tem {facts.mouths === 1 ? "uma abertura" : `${facts.mouths} aberturas`}. O Bambu Studio costuma fechar ao fatiar, mas confira a prévia.</li>)}
          {facts && <li>{needsSupport(facts) ? "Tem parte no ar: o arquivo já vai com suporte em árvore ligado." : "Imprime sem suporte."}</li>}
        </ul>
      </div>
      <div className="ia-dock-go">
        <button type="button" className="key" disabled={!opened || saving !== null} onClick={() => void save(creation, () => printFile(desk, opened!, creation.title, look, material))}>
          {saving ? "Montando o arquivo…" : `Baixar .3mf${pays ? " · 1 crédito" : ""}`}
        </button>
        <p className="ia-small">
          {pays ? `Você tem ${plainCredits(account.balance)}. Depois: ${account.balance - 1}. Baixar esta peça de novo é grátis.` : creation.released ? "Baixar esta peça de novo é grátis." : "Abre direto no Bambu Studio."}
        </p>
      </div>
    </section>
  );
}
