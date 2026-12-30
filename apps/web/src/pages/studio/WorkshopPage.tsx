import { useMemo, useRef, useState, type ReactNode } from "react";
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

function VectorBay() {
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
      className={`bay-body bay-svg${over ? " over" : ""}`}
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
      <span className="bay-say">
        <span className="bay-lead">Solte aqui um logo ou desenho e receba o SVG separado por cor.</span>
        <span className="key">Escolher imagem</span>
      </span>
      <svg className="bay-art" viewBox="0 0 88 84" aria-hidden="true">
        {PIXELS.flatMap((row, y) => [...row].map((on, x) => on === "1" && <rect key={`${x}-${y}`} className="px" x={8.3 + x * 9} y={11.3 + y * 9} width="8.4" height="8.4" style={{ animationDelay: `${(x + y) * 45}ms` }} />))}
        <path className="vec" pathLength="1" d="M44 74C18 56 8 43 8 30c0-12 8-20 18-20 8 0 14 5 18 12 4-7 10-12 18-12 10 0 18 8 18 20 0 13-10 26-36 44z" />
        {[[44, 22], [8, 30], [80, 30], [44, 74]].map(([x, y], index) => (
          <rect key={index} className="node" x={x - 1.8} y={y - 1.8} width="3.6" height="3.6" style={{ animationDelay: `${index * 90}ms` }} />
        ))}
      </svg>
    </label>
  );
}

const SAMPLE = "https://vortex3d.com.br";
const [DARK, PAPER] = ["#0b0a10", "#ffffff"];

function QrBay() {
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
    <div className="bay-body bay-qr">
      <div className="bay-say">
        <input value={text} maxLength={300} placeholder="Cole um link ou escreva" aria-label="Link ou texto do QR code" onChange={(event) => setText(event.target.value)} />
        <div className="bay-acts">
          <button type="button" className="key" disabled={!ready} onClick={() => void png()}>
            Baixar PNG
          </button>
          <button type="button" className="key-line" onClick={() => navigate("/oficina/qr-code", { state: { text: text.trim() } })}>
            Pix, Wi-Fi e cores
          </button>
        </div>
      </div>
      {code ? (
        <svg className={`bay-art${ready ? "" : " sample"}`} viewBox={`0 0 ${code.side} ${code.side}`} shapeRendering="crispEdges" role="img" aria-label={ready ? "QR code do seu texto" : "QR code de exemplo"}>
          <rect width={code.side} height={code.side} fill={PAPER} />
          <path key={code.path} className="scan" fill={DARK} d={code.path} />
        </svg>
      ) : (
        <p role="alert">É texto demais para um QR code.</p>
      )}
    </div>
  );
}

const PAGE = { width: 148, height: 210, margin: 10, binding: 0, color: "#5a4a8a", pages: 1, heading: false };
const LOOK: Record<Ruling, { spacing: number; weight: number }> = { grid: { spacing: 7, weight: 0.5 }, dots: { spacing: 7, weight: 1.5 }, lines: { spacing: 10, weight: 0.6 }, blank: { spacing: 7, weight: 0.5 } };

function NotebookBay() {
  const [ruling, setRuling] = useState<Ruling>("grid");
  const { lines, dots } = useMemo(() => ruled({ ...PAGE, ruling, ...LOOK[ruling] }), [ruling]);
  return (
    <div className="bay-body bay-book">
      <div className="bay-say">
        <p className="bay-lead">PDF em escala exata para miolo, planner e fichário.</p>
        <div className="book-kinds">
          {(Object.keys(RULINGS) as Ruling[]).map((key) => (
            <Link key={key} to={`/oficina/caderno?folha=${key}`} onPointerEnter={() => setRuling(key)} onFocus={() => setRuling(key)} className={ruling === key ? "on" : ""}>
              {RULINGS[key]}
            </Link>
          ))}
        </div>
      </div>
      <svg className="bay-art" viewBox="0 0 148 210" aria-hidden="true">
        <rect width="148" height="210" rx="1.5" fill="#f4f1fa" />
        <path key={ruling} className="draw" pathLength="1" d={lines.map(([x1, y1, x2, y2]) => `M${x1} ${y1}L${x2} ${y2}`).join("")} stroke={PAGE.color} strokeOpacity=".6" strokeWidth={LOOK[ruling].weight} fill="none" />
        {dots.length > 0 && <path className="scan" d={dots.map(([x, y]) => `M${x} ${y}h0`).join("")} stroke={PAGE.color} strokeWidth={LOOK.dots.weight} strokeLinecap="round" />}
      </svg>
    </div>
  );
}

const BAYS: { title: string; body: ReactNode }[] = [
  { title: "Imagem vira vetor", body: <VectorBay /> },
  { title: "QR code na hora", body: <QrBay /> },
  { title: "Folhas de caderno", body: <NotebookBay /> },
  {
    title: "Peças de teste",
    body: (
      <div className="bay-body bay-tests">
        <div className="bay-say">
          <p className="bay-lead">{TESTS.length} arquivos para acertar folga, medida, cores e primeira camada antes da peça de verdade.</p>
          <Link to="/oficina/testes" className="key">
            Ver os testes
          </Link>
        </div>
        <img className="bay-art" src={cutoutOf("testes")} alt="" />
      </div>
    ),
  },
];

/** Oficina: quatro ferramentas lado a lado. A que recebe o cursor se abre, já funcionando. */
export default function WorkshopPage() {
  const [open, setOpen] = useState(0);
  const timer = useRef(0);
  return (
    <div className="shop">
      <Masthead title="Oficina" lead="Ferramentas grátis para quem imprime. Use aqui mesmo, sem conta e sem gastar crédito." />
      <div className="bays">
        {BAYS.map(({ title, body }, index) => (
          <section
            key={title}
            className={`bay${open === index ? " open" : ""}`}
            onPointerEnter={(event) => {
              if (event.pointerType === "mouse") timer.current = window.setTimeout(() => setOpen(index), 110);
            }}
            onPointerLeave={() => clearTimeout(timer.current)}
          >
            <h2>
              <button type="button" aria-expanded={open === index} onClick={() => setOpen(index)}>
                {title}
              </button>
            </h2>
            <div className="bay-in" {...(open === index ? {} : { inert: "" })}>
              {body}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
