/** O caminho do arquivo: monta, acerta o crédito do download e só então entrega. */
import { isAxiosError } from "axios";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { AiCreationDTO } from "@vortex/shared";
import { useToast } from "../../components/Toast";
import { extractErrorMessage } from "../../lib/api-client";
import { downloadBlob, fileNameFor } from "../../lib/three-mf";
import { plainCredits } from "../account";
import { releasePiece, useRefreshAi } from "./data";
import type { Printed } from "./piece";

export function useSavePiece() {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const refresh = useRefreshAi();
  const [saving, setSaving] = useState<string | null>(null);
  async function save(creation: AiCreationDTO, build: () => Promise<Printed>) {
    if (saving) return;
    setSaving(creation.id);
    try {
      const { file, fused } = await build();
      // Depois de montar: arquivo que não sai não gasta crédito.
      const { charged, balance } = await releasePiece(creation.id);
      downloadBlob(file, fileNameFor(creation.title));
      showToast(`Arquivo pronto.${charged ? ` Usou ${plainCredits(charged)}; ${balance === 1 ? "resta" : "restam"} ${balance}.` : ""}${fused ? " A malha desta peça não fechou por completo: as cores vão marcadas na superfície, e não em objetos separados. O Bambu Studio abre do mesmo jeito." : ""}`, "success");
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 402) {
        showToast(extractErrorMessage(error, "Faltam créditos para baixar."), "info");
        navigate("/planos", { state: { from: "/estudio-ia" } });
      } else showToast(isAxiosError(error) ? extractErrorMessage(error, "Não consegui baixar a peça. Veja a sua conexão e tente de novo.") : (error as Error).message, "error");
    } finally {
      setSaving(null);
      refresh();
    }
  }
  return { save, saving };
}

/** A imagem gerada não custa nada para baixar. `url` é a que já está na tela. */
export async function saveImage(title: string, url: string) {
  const image = await (await fetch(url)).blob();
  downloadBlob(image, fileNameFor(title).replace(/3mf$/, image.type === "image/png" ? "png" : "jpg"));
}
