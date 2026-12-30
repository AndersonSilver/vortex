import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useToast } from "../../components/Toast";
import { downloadBlob } from "../../lib/three-mf";
import { cutoutOf } from "../../studio/catalog";
import { ruled, RULINGS, type Ruling } from "../../studio/notebook";
import { qrImage } from "../../studio/qr-image";
import { TESTS } from "../../studio/tests";
import { Masthead } from "./Masthead";
import { isPicture } from "./ToolSvgPage";

/** Um coração em quadradinhos que vira contorno: o que o conversor faz. */
const PIXELS = ["01100110", "11111111", "11111111", "11111111", "01111110", "00111100", "00011000"];

function VectorTile() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [over, setOver] = useState(false);
  function take(file: File | undefined) {
    if (!file) return;
    if (isPicture(file)) navigate("/oficina/svg", { state: { file } });
    else showToast("Use uma imagem PNG, JPG ou WebP.", "error");
  }
  return (
    <label
      className={`tile tile-svg tone-violet${over ? " over" : ""}`}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        take(event.dataTransfer.files[0]);
      }}
    >
      <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => take(event.target.files?.[0])} />
      <h2>Imagem vira vetor</h2>
      <p>Solte aqui um logo ou desenho e receba o SVG separado por cor.</p>
      <span className="key">Escolher imagem</span>
      <svg viewBox="0 0 176 88" aria-hidden="true">
        {PIXELS.flatMap((row, y) => [...row].map((on, x) => on === "1" && <rect key={`${x}-${y}`} className="px" x={8 + x * 9} y={12 + y * 9} width="9" height="9" style={{ animationDelay: `${(x + y) * 35}ms` }} />))}
        <path className="vec" d="M132 76C106 58 100 44 100 32c0-11 8-19 17-19 7 0 12 4 15 10 3-6 8-10 15-10 9 0 17 8 17 19 0 12-6 26-32 44z" />
        {[[132, 23], [100, 32], [164, 32], [132, 76]].map(([x, y]) => (
          <rect key={`${x}-${y}`} className="node" x={x - 2.6} y={y - 2.6} width="5.2" height="5.2" />
        ))}
      </svg>
    </label>
  );
}

const SAMPLE = "https://vortex3d.com.br";
const [DARK, PAPER] = ["#1b0b45", "#ffffff"];

function QrTile() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [text, setText] = useState("");
  const code = useMemo(() => {
    try {
      return qrImage(text.trim() || SAMPLE);
    } catch {
      return null;
    }
  }, [text]);
  const ready = text.trim() !== "" && code !== null;
  async function png() {
    const blob = await code!.png(DARK, PAPER, 1024);
    if (blob) downloadBlob(blob, "qr-code.png");
    else showToast("Não consegui gerar a imagem.", "error");
  }
  return (
    <section className="tile tile-qr tone-lilac">
      <div>
        <h2>QR code na hora</h2>
        <input value={text} maxLength={300} placeholder="Cole um link ou escreva" aria-label="Link ou texto do QR code" onChange={(event) => setText(event.target.value)} />
        <div className="tile-acts">
          <button type="button" className="key" disabled={!ready} onClick={() => void png()}>
            Baixar PNG
          </button>
          <button type="button" className="key-line" onClick={() => navigate("/oficina/qr-code", { state: { text: text.trim() } })}>
            Pix, Wi-Fi e cores
          </button>
        </div>
      </div>
      {code ? (
        <svg className={ready ? "" : "sample"} viewBox={`0 0 ${code.side} ${code.side}`} shapeRendering="crispEdges" role="img" aria-label={ready ? "QR code do seu texto" : "QR code de exemplo"}>
          <rect width={code.side} height={code.side} fill={PAPER} />
          <path fill={DARK} d={code.path} />
        </svg>
      ) : (
        <p role="alert">É texto demais para um QR code.</p>
      )}
    </section>
  );
}

const PAGE = { width: 148, height: 210, margin: 10, binding: 0, color: "#6c3bff", pages: 1, heading: false };
const LOOK: Record<Ruling, { spacing: number; weight: number }> = { grid: { spacing: 7, weight: 0.5 }, dots: { spacing: 7, weight: 1.5 }, lines: { spacing: 10, weight: 0.6 }, blank: { spacing: 7, weight: 0.5 } };

function NotebookTile() {
  const [ruling, setRuling] = useState<Ruling>("grid");
  const { lines, dots } = useMemo(() => ruled({ ...PAGE, ruling, ...LOOK[ruling] }), [ruling]);
  return (
    <section className="tile tile-book tone-orchid">
      <h2>Folhas de caderno</h2>
      <p>PDF em escala exata para miolo, planner e fichário.</p>
      <div className="book-kinds">
        {(Object.keys(RULINGS) as Ruling[]).map((key) => (
          <Link key={key} to={`/oficina/caderno?folha=${key}`} onPointerEnter={() => setRuling(key)} onFocus={() => setRuling(key)} className={ruling === key ? "on" : ""}>
            {RULINGS[key]}
          </Link>
        ))}
      </div>
      <svg viewBox="0 0 148 210" aria-hidden="true">
        <rect width="148" height="210" rx="2" fill="#fff" />
        <path d={lines.map(([x1, y1, x2, y2]) => `M${x1} ${y1}L${x2} ${y2}`).join("")} stroke={PAGE.color} strokeOpacity=".6" strokeWidth={LOOK[ruling].weight} fill="none" />
        {dots.length > 0 && <path d={dots.map(([x, y]) => `M${x} ${y}h0`).join("")} stroke={PAGE.color} strokeWidth={LOOK.dots.weight} strokeLinecap="round" />}
      </svg>
    </section>
  );
}

/** Oficina: as ferramentas já funcionam aqui; a tela de cada uma guarda os ajustes finos. */
export default function WorkshopPage() {
  return (
    <div className="shop tone-ink">
      <Masthead title="Oficina" lead="Ferramentas grátis para quem imprime. Use aqui mesmo, sem conta e sem gastar crédito." />
      <div className="shop-bench">
        <VectorTile />
        <QrTile />
        <NotebookTile />
        <Link to="/oficina/testes" className="tile tile-tests tone-grape">
          <h2>Peças de teste</h2>
          <p>{TESTS.length} arquivos para acertar folga, medida, cores e primeira camada antes da peça de verdade.</p>
          <span className="key">Ver os testes</span>
          <img src={cutoutOf("testes")} alt="" />
        </Link>
      </div>
    </div>
  );
}
