import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useToast } from "../../components/Toast";
import { downloadBlob, fileNameFor } from "../../lib/three-mf";
import { cutoutOf } from "../../studio/catalog";
import { boundsOf, mapPoints, toSvgPath } from "../../studio/geometry";
import { ImportImageDialog, type ImportedImage } from "../../studio/ImportImageDialog";
import { ToolFrame } from "./ToolFrame";

export const isPicture = (file: File) => /^image\/(png|jpeg|webp)$/.test(file.type);

const BLACK = "#111111";
/** Largura do desenho no arquivo. É vetor: serve só para as medidas saírem em números inteiros. */
const WIDE = 1000;

function svgOf({ layers, polys }: ImportedImage): string {
  const box = boundsOf(polys)!;
  const scale = WIDE / (box.maxX - box.minX);
  const paths = layers.map(({ hex, polys: shape }) => {
    const placed = mapPoints(shape, ([x, y]) => [(x - box.minX) * scale, (box.maxY - y) * scale]);
    return `  <path fill="${hex ?? BLACK}" fill-rule="evenodd" d="${toSvgPath(placed).replace(/(\.\d)\d+/g, "$1")}"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDE} ${Math.ceil((box.maxY - box.minY) * scale)}">\n${paths.join("\n")}\n</svg>\n`;
}

export default function ToolSvgPage() {
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  // A oficina manda para cá a imagem que soltaram nela.
  const [file, setFile] = useState<File | null>(() => (location.state as { file?: File } | null)?.file ?? null);
  useEffect(() => {
    if (location.state) navigate(".", { replace: true, state: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [over, setOver] = useState(false);

  function take(next: File | null | undefined) {
    if (!next) return;
    if (!isPicture(next)) return showToast("Use uma imagem PNG, JPG ou WebP.", "error");
    setFile(next);
  }
  // Print copiado também serve.
  useEffect(() => {
    const paste = (event: ClipboardEvent) => take([...(event.clipboardData?.files ?? [])][0]);
    window.addEventListener("paste", paste);
    return () => window.removeEventListener("paste", paste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <ToolFrame title="Imagem vira vetor" lead="Sai um SVG com uma camada para cada cor. A imagem é convertida no seu navegador e não é enviada para lugar nenhum.">
      <label
        className={`tool-drop${over ? " over" : ""}`}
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
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(event) => {
            take(event.target.files?.[0]);
            // A mesma imagem pode ser escolhida de novo.
            event.target.value = "";
          }}
        />
        <img src={cutoutOf("vetor")} alt="" />
        <strong>Escolha uma imagem ou arraste para cá</strong>
        <span>
          PNG, JPG ou WebP. Também dá para colar com Ctrl+V.
          <br />
          Logo e desenho de cores chapadas ficam melhores que foto.
        </span>
      </label>
      {file && (
        <ImportImageDialog
          file={file}
          pieceColor={BLACK}
          title="Converter para SVG"
          action="⬇ Baixar SVG"
          onCancel={() => setFile(null)}
          onAdd={(image) => {
            downloadBlob(new Blob([svgOf(image)], { type: "image/svg+xml" }), fileNameFor(image.name).replace(/3mf$/, "svg"));
            showToast(image.layers.length === 1 ? "SVG gerado em uma cor." : `SVG gerado com ${image.layers.length} cores, uma camada para cada.`, "success");
          }}
        />
      )}
    </ToolFrame>
  );
}
