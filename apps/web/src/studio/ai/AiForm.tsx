/** O pedido: de onde a peça nasce, a qualidade, o acabamento e quanto custa, tudo à vista. */
import { useEffect, useId, useRef, useState, type DragEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { AI_MIN_PHOTOS, AI_MODELS, AI_MODES, AI_PROMPT_MAX, AI_PROMPT_MIN, AI_SIDES, aiCost, type AiCreationDTO, type AiMode, type AiModel, type AiOfferDTO, type AiSide, type StudioAccountDTO } from "@vortex/shared";
import { useToast } from "../../components/Toast";
import { useStoreSettings } from "../../hooks/useSettings";
import { extractErrorMessage } from "../../lib/api-client";
import { loginPath } from "../../lib/return-to";
import { useAuthStore } from "../../state/auth-store";
import { plainCredits } from "../account";
import { useAskPiece } from "./data";
import { PhotoProblem, readPhoto, type Photo } from "./photo";

const art = (children: ReactNode) => (
  <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
const MODES: Record<AiMode, { name: string; about: string; art: ReactNode }> = {
  photo: { name: "Foto para 3D", about: "Uma foto do objeto", art: art(<><rect x="6" y="11" width="36" height="28" rx="4" /><path d="M6 33l10-10 9 9 5-5 12 11" /><circle cx="32" cy="20" r="3.2" /></>) },
  text: { name: "Texto para 3D", about: "Uma frase sua", art: art(<><path d="M10 15v-4h28v4M24 11v26M18 37h12" /></>) },
  photos: { name: "Várias fotos", about: "De 2 a 4 lados, mais fiel", art: art(<><path d="M24 6l15 8.5v17L24 40 9 31.500v-17z" /><path d="M9 14.500L24 23l15-8.500M24 23v17" /><path d="M3 24v10l8 5M45 24v10l-8 5" opacity=".55" /></>) },
  image: { name: "Gerar imagem", about: "Uma frase vira imagem, e a imagem vira 3D", art: art(<><path d="M40 24v11a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4V15a4 4 0 0 1 4-4h12" /><path d="M8 34l10-10 8 8 5-5 9 8" /><path d="M36 5c.7 5.200 2.300 6.800 7.500 7.500-5.200.7-6.800 2.300-7.500 7.500-.7-5.200-2.300-6.800-7.500-7.500 5.200-.7 6.800-2.300 7.500-7.500z" /></>) },
};
const MODELS: Record<AiModel, { name: string; code: string; about: string }> = {
  h31: { name: "Essencial", code: "H3.1", about: "Formas simples e primeiros testes." },
  h35: { name: "Detalhado", code: "H3.5", about: "Mais relevo, dobras e cantos definidos." },
};
/** O que a peça leva além da forma. Textura e partes não saem juntas: é uma coisa ou outra. */
type Finish = "plain" | "texture" | "parts";
const FINISHES: Record<Finish, { name: string; about: string }> = {
  plain: { name: "Só a forma", about: "Uma peça inteira, para imprimir em uma cor." },
  texture: { name: "Com textura", about: "Mostra as cores na tela. O arquivo sai em uma cor, até você pintar ou separar as cores." },
  parts: { name: "Em partes", about: "Já vem dividida, e cada parte pode ter a sua cor. Sem textura." },
};
const WRITES: AiMode[] = ["text", "image"];
const IDEAS: [string, string][] = [
  ["Vaso torcido", "Vaso baixo com gomos torcidos e borda ondulada, base larga e lisa"],
  ["Luminária cogumelo", "Luminária de mesa em forma de cogumelo, chapéu largo e liso, pé grosso"],
  ["Torre de castelo", "Porta-canetas em forma de torre de castelo, com pedras em relevo e ameias no topo"],
  ["Foguete retrô", "Foguete retrô de pé, corpo redondo e liso, com três aletas grossas apoiadas no chão"],
];

/** O mesmo bule, visto de cada lado: o bico diz para onde é a frente. */
const SIDES: Record<AiSide, { name: string; art: ReactNode }> = {
  front: { name: "Frente", art: art(<><path d="M13 19h22c3 4 3 15-3 19H16c-6-4-6-15-3-19z" /><path d="M16 19c1-5 15-5 16 0M24 13.500v-2" /><circle cx="24" cy="27" r="3.4" /></>) },
  left: { name: "Lado esquerdo", art: art(<><path d="M15 19h19c3 4 3 15-3 19H18c-6-4-6-15-3-19z" /><path d="M17 19c1-5 14-5 15 0M24.5 13.500v-2M13.5 30C8 28 9 21 4 19M35.5 22c8-2 8 11-.5 11" /></>) },
  back: { name: "Costas", art: art(<><path d="M13 19h22c3 4 3 15-3 19H16c-6-4-6-15-3-19z" /><path d="M16 19c1-5 15-5 16 0M24 13.500v-2M24 22v11" strokeWidth="1.6" /><path d="M22.3 22h3.400v11h-3.400z" /></>) },
  right: { name: "Lado direito", art: art(<><path d="M14 19h19c3 4 3 15-3 19H17c-6-4-6-15-3-19z" /><path d="M16 19c1-5 14-5 15 0M23.5 13.500v-2M34.5 30c5.5-2 4.5-9 9.5-11M12.5 22c-8-2-8 11 .5 11" /></>) },
};
const TIPS: Record<"photo" | "photos" | "image", string[]> = {
  photo: ["O objeto inteiro, sem cortar", "Fundo liso e luz clara", "Um objeto só, de frente ou levemente de lado"],
  photos: ["Gire o objeto e deixe a câmera parada", "Mesma distância e mesma luz em todas", "O lado que faltar, o gerador imagina"],
  image: ["Para quem não tem foto boa", "Gostou da imagem? Com um clique ela vira peça em 3D", "Não gostou? Mude o texto e faça outra"],
};

interface Draft {
  mode: AiMode;
  model: AiModel;
  finish: Finish;
  prompt: string;
}
const DRAFT_KEY = "vortex-ia:pedido";
/** O pedido fica na aba, para quem vai entrar na conta e volta. */
function readDraft(): Draft {
  const first: Draft = { mode: "photo", model: "h31", finish: "plain", prompt: "" };
  try {
    const kept = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? "null") as Draft | null;
    return kept && AI_MODES.includes(kept.mode) && AI_MODELS.includes(kept.model) && (!kept.finish || kept.finish in FINISHES) ? { ...first, ...kept } : first;
  } catch {
    return first;
  }
}

function PhotoSlot({ photo, label, art: picture, big, onPick, onClear }: { photo?: Photo; label: string; art: ReactNode; big?: boolean; onPick: (file: File) => void; onClear: () => void }) {
  const [over, setOver] = useState(false);
  const drop = {
    onDragOver: (event: DragEvent) => {
      event.preventDefault();
      setOver(true);
    },
    onDragLeave: () => setOver(false),
    onDrop: (event: DragEvent) => {
      event.preventDefault();
      setOver(false);
      const file = event.dataTransfer.files[0];
      if (file) onPick(file);
    },
  };
  return (
    <div className={`ia-slot${big ? " big" : ""}${over ? " over" : ""}${photo ? " filled" : ""}`} {...drop}>
      <label>
        <input
          type="file"
          accept="image/*"
          aria-label={photo ? `Trocar a foto: ${label}` : `Escolher a foto: ${label}`}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) onPick(file);
          }}
        />
        {photo ? <img src={photo.url} alt={`Foto: ${label}`} /> : picture}
        <span>{photo && big ? "Trocar a foto" : label}</span>
      </label>
      {photo && (
        <button type="button" onClick={onClear} aria-label={`Tirar a foto: ${label}`}>
          ×
        </button>
      )}
    </div>
  );
}

interface Props {
  offer: AiOfferDTO | undefined;
  account: StudioAccountDTO | undefined;
  onAsked: (creation: AiCreationDTO) => void;
  /** A foto principal do pedido, para o palco já mostrá-la. */
  onPhoto: (url: string | null) => void;
  /** A imagem gerada que está no palco: já entra como a foto do pedido. */
  made: Photo | null;
  /** A pessoa quer outra imagem, a partir deste texto. */
  again: { prompt: string } | null;
  /** A pessoa trocou ou tirou a foto do pedido. */
  onSwap: () => void;
  /** Onde o palco repete o botão de gerar. */
  echo: HTMLElement | null;
}

export function AiForm({ offer, account, onAsked, onPhoto, made, again, onSwap, echo }: Props) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const user = useAuthStore((state) => state.user);
  const { data: settings } = useStoreSettings();
  const ask = useAskPiece();
  const field = useId();
  const [draft, setDraft] = useState(readDraft);
  const [photos, setPhotos] = useState<Partial<Record<AiSide, Photo>>>({});
  const { mode, model, finish, prompt } = draft;
  const [texture, parts] = mode === "image" ? [false, false] : [finish === "texture", finish === "parts"];
  const change = (next: Partial<Draft>) => setDraft((now) => ({ ...now, ...next }));
  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Sem espaço na aba: o pedido só não volta depois do login.
    }
  }, [draft]);

  useEffect(() => {
    if (!made) return;
    setPhotos({ front: made });
    setDraft((now) => ({ ...now, mode: "photo" }));
  }, [made]);
  useEffect(() => {
    if (again) setDraft((now) => ({ ...now, mode: "image", prompt: again.prompt }));
  }, [again]);

  const urls = useRef(new Set<string>());
  useEffect(() => () => urls.current.forEach((url) => URL.revokeObjectURL(url)), []);
  async function pick(side: AiSide, file: File) {
    try {
      const photo = await readPhoto(file);
      urls.current.add(photo.url);
      setPhotos((now) => ({ ...now, [side]: photo }));
      onSwap();
    } catch (error) {
      showToast(error instanceof PhotoProblem ? error.message : "Não consegui abrir esta foto. Tente outra.", "error");
    }
  }
  const main = WRITES.includes(mode) ? null : ((photos.front ?? (mode === "photos" ? AI_SIDES.map((side) => photos[side]).find(Boolean) : undefined))?.url ?? null);
  useEffect(() => onPhoto(main), [onPhoto, main]);
  const clear = (side: AiSide) => {
    setPhotos(({ [side]: _, ...rest }) => rest);
    onSwap();
  };

  const sent = mode === "photos" ? AI_SIDES.filter((side) => photos[side]).length : photos.front ? 1 : 0;
  const missing =
    WRITES.includes(mode)
      ? prompt.trim().length < AI_PROMPT_MIN && (mode === "text" ? "Descreva a peça para gerar." : "Descreva o objeto para gerar.")
      : mode === "photo"
        ? !sent && "Escolha uma foto para gerar."
        : (!photos.front && "Comece pela foto da frente.") || (sent < AI_MIN_PHOTOS && "Escolha pelo menos mais um lado.");

  const cost = offer && aiCost(offer.prices, { mode, model, texture, parts });
  const exempt = account?.exempt;
  const short = !!account && !exempt && cost !== undefined && account.balance < cost;
  const closed = offer?.open === false;
  const selling = settings?.creditsEnabled !== false;

  function submit() {
    if (!user) return navigate(loginPath("/estudio-ia"));
    if (cost === undefined || missing || short || closed || ask.isPending) return;
    ask.mutate(
      { mode, model, texture, parts, prompt: WRITES.includes(mode) ? prompt.trim() : mode === "photo" ? (photos.front?.prompt ?? "") : "", photos, credits: cost },
      {
        onSuccess: ({ creation }) => onAsked(creation),
        onError: (error) => showToast(extractErrorMessage(error, "Não consegui falar com o site. Veja em Minhas criações se a peça começou antes de tentar de novo."), "error"),
      },
    );
  }

  const thing = mode === "image" ? "imagem" : "peça";
  const action =
    short && selling ? (
      <Link to="/planos" state={{ from: "/estudio-ia" }} className="key">
        Ver planos e pacotes
      </Link>
    ) : (
      !short && (
        <button type="submit" form={field} className="key" disabled={closed || (!!user && (!!missing || !account)) || cost === undefined || ask.isPending}>
          {ask.isPending ? "Enviando…" : `${user ? `Gerar ${thing}` : "Entrar e gerar"}${cost === undefined ? "" : ` · ${plainCredits(cost)}`}`}
        </button>
      )
    );

  return (
    <form
      id={field}
      className="ia-form"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="ia-form-body">
        <div className="ia-modes" role="tablist" aria-label="De onde a peça nasce">
          {AI_MODES.map((key) => (
            <button key={key} type="button" role="tab" id={`${field}-${key}`} aria-controls={`${field}-panel`} aria-selected={mode === key} title={MODES[key].about} onClick={() => change({ mode: key })}>
              {MODES[key].art}
              <strong>{MODES[key].name}</strong>
            </button>
          ))}
        </div>

        <div className="ia-source" role="tabpanel" id={`${field}-panel`} aria-labelledby={`${field}-${mode}`}>
          {WRITES.includes(mode) && (
            <>
              <label className="ia-prompt">
                <span>{mode === "text" ? "O que você quer imprimir?" : "Como é o objeto?"}</span>
                <textarea value={prompt} maxLength={AI_PROMPT_MAX} rows={5} placeholder="Diga a forma, o estilo e a pose. Ex.: luminária de mesa em forma de cogumelo, com base larga." onChange={(event) => change({ prompt: event.target.value })} />
                <small>
                  {prompt.length} de {AI_PROMPT_MAX}
                </small>
              </label>
              <div className="ia-ideas" role="group" aria-label="Ideias para começar">
                {IDEAS.map(([name, idea]) => (
                  <button key={name} type="button" onClick={() => change({ prompt: idea })}>
                    {name}
                  </button>
                ))}
              </div>
            </>
          )}
          {mode === "photo" && <PhotoSlot big photo={photos.front} label="Escolha uma foto ou solte aqui" art={MODES.photo.art} onPick={(file) => void pick("front", file)} onClear={() => clear("front")} />}
          {mode === "photos" && (
            <div className="ia-sides">
              {AI_SIDES.map((side) => (
                <PhotoSlot key={side} photo={photos[side]} label={SIDES[side].name} art={SIDES[side].art} onPick={(file) => void pick(side, file)} onClear={() => clear(side)} />
              ))}
            </div>
          )}
          {mode === "photo" && photos.front?.prompt ? (
            <p className="ia-small">Imagem gerada aqui. Escolha a qualidade e o acabamento, e ela vira peça.</p>
          ) : (
            mode !== "text" && (
              <ul className="ia-tips">
                {TIPS[mode].map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            )
          )}
          {!WRITES.includes(mode) && !photos.front?.prompt && <p className="ia-small">Use só foto que é sua ou que você pode usar. Não mande foto de criança nem de documento.</p>}
        </div>

        {mode !== "image" && (
          <>
            <fieldset className="ia-pick">
              <legend>Qualidade</legend>
              {AI_MODELS.map((key) => (
                <label key={key}>
                  <input type="radio" name={`${field}-model`} checked={model === key} onChange={() => change({ model: key })} />
                  <strong>
                    {MODELS[key].name} <i>{MODELS[key].code}</i>
                  </strong>
                  <span>{MODELS[key].about}</span>
                  {offer && <b>{plainCredits(aiCost(offer.prices, { mode, model: key, texture: false, parts: false }))}</b>}
                </label>
              ))}
            </fieldset>
            <fieldset className="ia-pick rows">
              <legend>Acabamento</legend>
              {(Object.keys(FINISHES) as Finish[]).map((key) => (
                <label key={key}>
                  <input type="radio" name={`${field}-finish`} checked={finish === key} onChange={() => change({ finish: key })} />
                  <strong>{FINISHES[key].name}</strong>
                  <span>{FINISHES[key].about}</span>
                  {key === "plain" ? <b>Incluída</b> : offer && <b>+ {plainCredits(offer.prices[key])}</b>}
                </label>
              ))}
            </fieldset>
          </>
        )}
      </div>

      <div className="ia-go">
        {closed && (
          <p className="ia-warn" role="status">
            <strong>Geração temporariamente indisponível.</strong> Nada é cobrado. Tente de novo mais tarde.
          </p>
        )}
        {short && (
          <p className="ia-warn" role="status">
            <strong>Faltam {plainCredits(cost! - account.balance)}.</strong> Esta {thing} custa {cost} e você tem {account.balance}.{!selling && " Os créditos ainda não estão à venda."}
          </p>
        )}
        {action}
        {echo && createPortal(action, echo)}
        <p className="ia-after" role="status">
          {!user
            ? `Você precisa de uma conta. ${WRITES.includes(mode) ? "O texto fica guardado aqui." : "A foto é escolhida de novo depois de entrar."}`
            : missing
              ? missing
              : exempt
                ? "Conta da loja: não gasta créditos."
                : account && cost !== undefined && !short && `Você tem ${plainCredits(account.balance)}. Depois desta ${thing}: ${account.balance - cost}.`}
        </p>
        <p className="ia-small">O crédito fica reservado e só é cobrado quando a {thing} termina. Se falhar, ele volta. {mode === "image" ? "Imagem" : "Peça"} pronta não tem devolução, mesmo que não agrade.</p>
      </div>
    </form>
  );
}
