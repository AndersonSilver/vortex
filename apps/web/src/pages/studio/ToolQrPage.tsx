import { useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useToast } from "../../components/Toast";
import { usePersonalizedProducts } from "../../hooks/usePersonalization";
import { downloadBlob } from "../../lib/three-mf";
import { qrToPolys } from "../../studio/design";
import { FONTS, initialProject } from "../../studio/looks";
import { MODELS } from "../../studio/models";
import { QR_KINDS, useQrFields } from "../../studio/QrDialog";
import { qrImage, type QrImage } from "../../studio/qr-image";
import { ToolFrame } from "./ToolFrame";

const SIZES = [512, 1024, 2048];

/** Quanto uma cor clareia, de 0 a 1, do jeito que o olho e a câmera percebem. */
function light(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const PLAQUE = "qr_plaque";

export default function ToolQrPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { data: products = [] } = usePersonalizedProducts();
  const plaque = products.find((product) => product.previewTemplate === PLAQUE);
  // O tipo fica no endereço, para o índice ao lado e o link direto abrirem no certo.
  const [query, setQuery] = useSearchParams();
  const { kind, fields, read } = useQrFields({
    initial: (useLocation().state as { text?: string } | null)?.text || undefined,
    suggested: QR_KINDS.find(({ key }) => key === query.get("tipo"))?.key,
    onKind: (key) => setQuery({ tipo: key }, { replace: true }),
  });
  const [dark, setDark] = useState("#111111");
  const [paper, setPaper] = useState("#FFFFFF");
  const [clear, setClear] = useState(false);
  const [pixels, setPixels] = useState(1024);

  let text = "";
  let problem = "";
  let code: QrImage | null = null;
  try {
    text = read();
    code = qrImage(text);
  } catch (reason) {
    problem = text ? "É texto demais para um QR code." : reason instanceof Error ? reason.message : "Conteúdo inválido.";
  }
  const side = code?.side ?? 0;
  const back = clear ? null : paper;
  // Transparente vai quase sempre para papel ou fundo branco.
  const contrast = (light(back ?? "#FFFFFF") + 0.05) / (light(dark) + 0.05);
  const name = `qr-code-${kind}`;

  async function savePng() {
    const blob = await code!.png(dark, back, pixels);
    if (blob) downloadBlob(blob, `${name}.png`);
    else showToast("Não consegui gerar a imagem.", "error");
  }

  function toPlaque() {
    const project = initialProject(PLAQUE, MODELS[PLAQUE], FONTS.pacifico, "");
    const polys = qrToPolys(text);
    navigate(`/personalizados/${plaque!.slug}`, {
      state: { project: { ...project, design: { ...project.design, objects: project.design.objects.map((object) => (object.kind === "qr" ? { ...object, text, polys } : object)) } } },
    });
  }

  return (
    <ToolFrame title="QR code" lead="O código aponta direto para o seu conteúdo: não expira e não passa por nenhum encurtador.">
      <div className="tool-two">
        <div className="tool-form">
          {fields}
          <div className="tool-pair">
            <label>
              Cor do código
              <input type="color" value={dark} onChange={(event) => setDark(event.target.value)} />
            </label>
            <label>
              Cor do fundo
              <input type="color" value={paper} disabled={clear} onChange={(event) => setPaper(event.target.value)} />
            </label>
          </div>
          <label className="tool-check">
            <input type="checkbox" checked={clear} onChange={(event) => setClear(event.target.checked)} />
            Fundo transparente
          </label>
          {contrast < 4 && <p className="st-warning">{contrast < 1 ? "Código claro sobre fundo escuro: muito celular não lê." : "As duas cores são parecidas demais e o celular pode não ler."}</p>}
          <label>
            Tamanho do PNG
            <select value={pixels} onChange={(event) => setPixels(Number(event.target.value))}>
              {SIZES.map((size) => (
                <option key={size} value={size}>
                  cerca de {size} px
                </option>
              ))}
            </select>
          </label>
          <div className="tool-pair">
            <button type="button" className="key" disabled={!code} onClick={() => void savePng()}>
              PNG
            </button>
            <button type="button" className="key" disabled={!code} onClick={() => downloadBlob(code!.svg(dark, back), `${name}.svg`)}>
              SVG
            </button>
          </div>
          {plaque && (
            <button type="button" className="key-line" disabled={!code} onClick={toPlaque}>
              Fazer uma placa 3D com este código
            </button>
          )}
        </div>
        <div className="tool-stage">
          {code ? (
            <svg viewBox={`0 0 ${side} ${side}`} width="380" role="img" aria-label="Prévia do QR code" shapeRendering="crispEdges">
              <rect width={side} height={side} fill={back ?? "#FFFFFF"} />
              <path fill={dark} d={code.path} />
            </svg>
          ) : (
            <p>{problem}</p>
          )}
          {code && <p>Aponte a câmera do celular para a tela e confira antes de imprimir.{kind === "pix" && " No app do banco, veja o nome de quem recebe."}</p>}
        </div>
      </div>
    </ToolFrame>
  );
}
