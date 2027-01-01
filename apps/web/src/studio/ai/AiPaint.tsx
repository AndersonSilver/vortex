/** As telas da pintura: as ferramentas por cima da peça, o painel de quem está pintando e a prévia das cores da textura. */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { StudioAccountDTO } from "@vortex/shared";
import { plainCredits } from "../account";
import { MmSlider, StudioDialog } from "../parts";
import { AMS_INKS } from "../workshop/mesh-ink";
import type { Painting, Tool } from "./painting";
import { COLORS } from "./piece";

const ICONS: Record<Tool | "undo" | "redo", ReactNode> = {
  turn: <path d="M4.500 12c0-1.900 3.400-3.400 7.500-3.400s7.500 1.500 7.500 3.400-3.400 3.400-7.500 3.400c-.9 0-1.700-.1-2.500-.2M12 4.500c1.900 0 3.400 3.400 3.400 7.500 0 1-.1 2-.3 2.900M12 15.100l-2.700.1 1.800 2.400" />,
  brush: <path d="M19.600 4.400c-2.800.6-8 5.300-9.900 8.300l2.300 2.300c3-1.900 7.100-7.200 7.600-10.600ZM8.700 13.700c-1.800.1-2.900 1.300-3 3-.1 1.200-.7 2-1.700 2.500 2.900 1.100 6.800.3 7-3.200" />,
  fill: <path d="m10.500 3.800 8 8-6.900 6.900c-.7.7-1.700.7-2.400 0l-5.600-5.600c-.7-.7-.7-1.700 0-2.400L9 5.300M4 11.800h14.300M20.300 15.500c.9 1.300 1.400 2.200 1.400 2.900a1.400 1.400 0 0 1-2.800 0c0-.7.500-1.600 1.400-2.900Z" />,
  erase: <path d="m13.500 5 5.500 5.500-8 8H7.500L4.300 15.300c-.7-.7-.7-1.700 0-2.400L12.200 5c.4-.4 1-.4 1.300 0ZM8.700 8.600l5.600 5.600M11 18.500h8.500" />,
  undo: <path d="M8.500 5 4.500 9l4 4M5 9h9.300a5 5 0 0 1 0 10H9" />,
  redo: <path d="m15.500 5 4 4-4 4M19 9H9.700a5 5 0 0 0 0 10H15" />,
};
const TOOLS: [Tool, string, string][] = [
  ["turn", "Girar", "V"],
  ["brush", "Pincel", "B"],
  ["fill", "Balde", "G"],
  ["erase", "Borracha", "E"],
];
const HOW: Record<Tool, string> = {
  turn: "Arraste para girar a peça e pare no lado que quer pintar.",
  brush: "Arraste em cima da peça para pintar. Arraste no fundo para girar.",
  fill: "Toque numa região: a tinta vai até a dobra ou até a cor mudar.",
  erase: "Arraste para voltar à cor que a peça tinha antes da tinta.",
};
const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {ICONS[name]}
  </svg>
);
const nameOf = (hex: string) => COLORS.find(([one]) => one === hex)?.[1];
const percent = (share: number) => (share <= 0 ? "–" : share < 0.01 ? "<1%" : `${Math.round(share * 100)}%`);

/** As cores, na ordem dos filamentos. Muitas não cabem na largura do celular: a fila corre, e a escolhida fica à vista. */
function Slots({ painting: { hexes, tint, setTint, shares, addInk } }: { painting: Painting }) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Só a fila corre: `scrollIntoView` levaria a página junto.
    const now = row.current?.querySelector<HTMLElement>("[aria-checked=true]");
    if (now) row.current!.scrollTo({ left: now.offsetLeft - (row.current!.clientWidth - now.offsetWidth) / 2 });
  }, [tint, hexes.length]);
  return (
    <div ref={row} className={hexes.length > 6 ? "ia-slots many" : "ia-slots"} role="radiogroup" aria-label="Cor da tinta">
      {hexes.map((hex, i) => (
        <button key={i} type="button" role="radio" aria-checked={tint === i} aria-label={`Cor ${i + 1}, ${nameOf(hex) ?? hex}`} title={i < 9 ? `${nameOf(hex) ?? hex} (${i + 1})` : (nameOf(hex) ?? hex)} onClick={() => setTint(i)}>
          <i style={{ background: hex }} />
          <small>{percent(shares[i] ?? 0)}</small>
        </button>
      ))}
      {addInk && (
        <button type="button" className="more" aria-label="Mais uma cor" title="Mais uma cor" onClick={addInk}>
          <i>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M12 6v12M6 12h12" />
            </svg>
          </i>
        </button>
      )}
    </div>
  );
}

/** Por cima da peça: valem também em tela cheia, onde o painel não aparece. */
export function PaintTools({ painting }: { painting: Painting }) {
  const { mode, tool, setTool, setTint, undo, redo, canUndo, canRedo, easel, finish } = painting;
  const now = useRef(painting);
  now.current = painting;
  useEffect(() => {
    if (mode !== "edit") return;
    const key = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && event.target.matches("input:not([type=range], [type=color]), select, textarea")) return;
      const letter = event.key.toLowerCase();
      if (event.ctrlKey || event.metaKey) {
        if (letter !== "z" && letter !== "y") return;
        event.preventDefault();
        return letter === "y" || event.shiftKey ? now.current.redo() : now.current.undo();
      }
      if (event.altKey) return;
      const own = TOOLS.find(([, , shortcut]) => shortcut.toLowerCase() === letter);
      if (own) setTool(own[0]);
      else if (/^[1-9]$/.test(event.key) && +event.key <= now.current.hexes.length) setTint(+event.key - 1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [mode, setTool, setTint]);
  if (mode !== "edit") return null;
  return (
    <>
      <div className="ia-tools" role="toolbar" aria-label="Ferramentas de pintura" aria-orientation="vertical">
        {TOOLS.map(([key, name, shortcut]) => (
          <button key={key} type="button" aria-pressed={tool === key} aria-label={name} title={`${name} (${shortcut})`} onClick={() => setTool(key)}>
            <Icon name={key} />
          </button>
        ))}
        <hr />
        <button type="button" disabled={!canUndo} aria-label="Desfazer" title="Desfazer (Ctrl+Z)" onClick={undo}>
          <Icon name="undo" />
        </button>
        <button type="button" disabled={!canRedo} aria-label="Refazer" title="Refazer (Ctrl+Shift+Z)" onClick={redo}>
          <Icon name="redo" />
        </button>
      </div>
      {easel && <Slots painting={painting} />}
      <button type="button" className="key ia-finish" onClick={finish}>
        Pronto
      </button>
    </>
  );
}

/** O painel de quem está pintando. */
export function PaintDock({ painting, title, children }: { painting: Painting; title: string; children?: ReactNode }) {
  const { hexes, tint, recolor, tool, size, setSize, angle, setAngle, paintAll, saved, easel, finish } = painting;
  const hex = hexes[tint];
  return (
    <section className="ia-dock" aria-label="Pintura da peça">
      <div className="ia-dock-body">
        <div className="ia-dock-name">
          <h2>Pintar a peça</h2>
          <p>{title}</p>
        </div>
        <p className="ia-how">{HOW[tool]}</p>
        {(tool === "brush" || tool === "erase") && <MmSlider label={tool === "brush" ? "Largura do pincel" : "Largura da borracha"} value={size} range={[1, 60, 1]} onChange={setSize} />}
        {tool === "fill" && <MmSlider label="Até onde o balde vai" unit="°" hint="Menor para em qualquer dobra. Em 180° ele só para onde a cor muda." value={angle} range={[2, 180, 1]} onChange={setAngle} />}
        {children}
        {hex && (
          <div className="ia-colors" role="group" aria-label={`Filamento da cor ${tint + 1}`}>
            <span>
              Filamento da cor {tint + 1} <em>{nameOf(hex) ?? "Outra cor"}</em>
            </span>
            <div>
              {COLORS.map(([one, name]) => (
                <button key={one} type="button" style={{ background: one }} aria-label={name} title={name} aria-pressed={hex === one} onClick={() => recolor(one)} />
              ))}
              <label className={nameOf(hex) ? "" : "on"} title="Outra cor">
                <input type="color" value={hex} aria-label="Outra cor" onChange={(event) => recolor(event.target.value)} />
              </label>
            </div>
          </div>
        )}
        <button type="button" className="key-line" disabled={!easel} onClick={paintAll}>
          Pintar tudo com a cor {tint + 1}
        </button>
      </div>
      <div className="ia-dock-go">
        <button type="button" className="key" onClick={finish}>
          Pronto
        </button>
        <p className="ia-small" role="status">
          {saved === "saving" ? "Guardando…" : saved === "saved" ? "Pintura guardada na sua conta." : saved === "failed" ? "A pintura ainda não foi guardada. Vou tentar de novo em instantes." : "Pintar não custa créditos. A pintura fica guardada sozinha."}
        </p>
      </div>
    </section>
  );
}

/** A prévia das cores da textura: nada foi cobrado, e nada mudou ainda. */
export function SeparateDock({ painting, price, account, had, see }: { painting: Painting; price: number; account: StudioAccountDTO | undefined; /** Já havia uma pintura. */ had: boolean; /** O botão que mostra a textura, para comparar. */ see: ReactNode }) {
  const { kinds, keep, toggle, most, busy, finding, apply, discard } = painting;
  const early = finding?.hexes ?? [];
  const cost = account?.exempt ? 0 : price;
  const short = !!account && cost > account.balance;
  const counts = [...(kinds.length > AMS_INKS ? [AMS_INKS, AMS_INKS * 2] : [2, 3]).filter((count) => count < kinds.length), kinds.length];
  return (
    <section className="ia-dock" aria-label="Separar as cores da textura">
      <div className="ia-dock-body">
        <div className="ia-dock-name">
          <h2>Cores da textura</h2>
          <p>Prévia. Nada foi cobrado ainda.</p>
        </div>
        {kinds.length === 0 && (
          <div className="ia-kinds soon" aria-hidden="true">
            <span>{early.length ? `${early.length} cores achadas` : "Procurando as cores"}</span>
            <ul>
              {Array.from({ length: early.length || 9 }, (_, i) => (
                <li key={i} style={{ "--i": i } as CSSProperties}>
                  <i style={early[i] ? { background: early[i] } : undefined} />
                  <b />
                </li>
              ))}
            </ul>
          </div>
        )}
        {kinds.length > 2 && (
          <div className="ia-amount" role="group" aria-label="Quantas cores">
            <span>Quantas cores</span>
            <div>
              {counts.map((count) => (
                <button key={count} type="button" aria-pressed={keep.length === count} disabled={!!busy} onClick={() => most(count)}>
                  {count === kinds.length ? `Todas (${count})` : count}
                </button>
              ))}
            </div>
          </div>
        )}
        {kinds.length > 0 && (
          <div className="ia-kinds" role="group" aria-label="Cores achadas na textura">
            <span>{kinds.length > 2 ? "Quais ficam" : "Cores achadas"}</span>
            <ul>
              {kinds.map(({ hex, share }, kind) => {
                const on = keep.includes(kind);
                return (
                  <li key={kind}>
                    <button type="button" aria-pressed={on} aria-label={`Cor ${hex}, ${percent(share)} da peça`} onClick={() => toggle(kind)}>
                      <i style={{ background: hex }} />
                      {percent(share)}
                    </button>
                  </li>
                );
              })}
            </ul>
            {kinds.length > 2 && <p>Toque numa cor para tirar ou pôr: a que sai vira a mais parecida.</p>}
          </div>
        )}
        {kinds.length > 0 && see}
        <ul className="ia-check">
          {kinds.length === 1 && <li>Achei uma cor só nesta textura.</li>}
          {keep.length > AMS_INKS && <li>{`${keep.length} cores na impressora: ${Math.ceil(keep.length / AMS_INKS)} AMS, com ${AMS_INKS} filamentos em cada. Para usar um só, fique com ${AMS_INKS}.`}</li>}
          <li>A separação vira uma pintura comum: depois você troca os filamentos e corrige com o pincel.</li>
          {had && <li className="bad">Ela entra no lugar da pintura que a peça tem hoje.</li>}
        </ul>
      </div>
      <div className="ia-dock-go">
        <button type="button" className="key" disabled={!!busy || keep.length < 2} onClick={() => apply(price)}>
          {cost ? `Aplicar · ${plainCredits(cost)}` : "Aplicar"}
        </button>
        <button type="button" className="key-line" disabled={busy === "Guardando as cores…"} onClick={discard}>
          {kinds.length ? "Descartar" : "Cancelar"}
        </button>
        <p className="ia-small">
          {!account || account.exempt
            ? "Sem custo para a conta da loja."
            : cost === 0
              ? "Você já pagou a separação desta peça. Refazer é grátis."
              : short
                ? `Você tem ${plainCredits(account.balance)}. Ao aplicar, levo você aos planos.`
                : `Você tem ${plainCredits(account.balance)}. Depois: ${account.balance - cost}. Refazer nesta peça é grátis.`}
        </p>
      </div>
    </section>
  );
}

/** Na peça aberta: começar a pintar, ou o que já está pintado. */
export function PaintEntry({ painting, texture, parts, price }: { painting: Painting; texture: boolean; parts: boolean; /** O que custa separar as cores; zero quando já foi pago. */ price: number }) {
  const { has, hexes, shares, start, separate, remove } = painting;
  const [asking, setAsking] = useState(false);
  return (
    <div className="ia-entry">
      <span>{has ? "Pintura" : "Pintar"}</span>
      {has ? (
        <ul className="ia-found" aria-label="Cores da pintura">
          {hexes.map((hex, i) =>
            shares[i] > 0 ? (
              <li key={i} title={nameOf(hex) ?? hex}>
                <i style={{ background: hex }} />
                {percent(shares[i])}
              </li>
            ) : null,
          )}
        </ul>
      ) : (
        <p>{parts ? "Cada parte tem uma cor. Com o pincel você pinta os detalhes, em até 16 cores." : "Sem pintura, a peça sai em uma cor. Pinte do seu jeito, em até 16 cores."}</p>
      )}
      <div>
        <button type="button" className="key-line" onClick={start}>
          {has ? "Editar a pintura" : "Pintar a peça"}
        </button>
        {has && (
          <button type="button" className="ia-quiet" onClick={() => setAsking(true)}>
            Tirar a pintura
          </button>
        )}
      </div>
      {texture && (
        <>
          <p>A textura é só para ver: a impressora não imprime imagem. Dela dá para separar as cores em filamentos{price > 0 ? ", com prévia antes de pagar" : ". Nesta peça, refazer é grátis"}.</p>
          <div>
            <button type="button" className="key-line" onClick={separate}>
              Separar as cores{price > 0 && ` · ${plainCredits(price)}`}
            </button>
          </div>
        </>
      )}
      {asking && (
        <StudioDialog
          request={{ title: "Tirar a pintura?", message: "A peça volta à cor que tinha antes. As cores pintadas não voltam.", confirmLabel: "Tirar", danger: true, onConfirm: remove }}
          onClose={() => setAsking(false)}
        />
      )}
    </div>
  );
}
