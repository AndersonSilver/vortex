import { useMemo } from "react";
import type { PersonalizationFontDTO, PersonalizedProductDTO } from "@vortex/shared";
import { MODELS } from "../../studio/models";
import { QueuedThumb } from "../../studio/parts";
import { openingOf } from "../../studio/turntable";
import "../../studio/studio.css";

/** Desenho do modelo, para o que ainda não tem imagem pronta. */
export default function DrawnThumb({ product, fonts }: { product: PersonalizedProductDTO; fonts: PersonalizationFontDTO[] }) {
  const opening = useMemo(() => openingOf(product, fonts), [product, fonts]);
  return opening && <QueuedThumb model={MODELS[product.previewTemplate]} design={opening.design} params={opening.params} />;
}
