import { lazy, Suspense } from "react";
import { useLocation } from "react-router-dom";
import { clubEdition, type PersonalizationFontDTO, type PersonalizedProductDTO } from "@vortex/shared";
import { coverOf, GROUPS, pieceOf, TEMPLATE_GROUPS } from "./catalog";
import { Picture, Tile } from "./gallery";

const DrawnThumb = lazy(() => import("../pages/studio/DrawnThumb"));

export function ModelArt({ product, fonts }: { product: PersonalizedProductDTO; fonts: PersonalizationFontDTO[] }) {
  // A foto enviada no cadastro vem primeiro. Modelo novo, ainda sem imagem, mostra o desenho dele.
  const photo = product.imageUrl ?? (pieceOf(product.slug) ? undefined : coverOf(product.slug));
  if (photo) return <img className="photo" src={photo} alt="" loading="lazy" decoding="async" />;
  const piece = pieceOf(product.slug);
  if (piece) return <Picture src={piece} />;
  return (
    <Suspense fallback={null}>
      <DrawnThumb product={product} fonts={fonts} />
    </Suspense>
  );
}

/** Um modelo na lista. `view`: o grupo que a tela já está mostrando. */
export function ModelCard({ product, fonts, index, view = null }: { product: PersonalizedProductDTO; fonts: PersonalizationFontDTO[]; index: number; view?: string | null }) {
  // Dentro de um grupo, o nome dele em cada card não diria nada.
  const groups = TEMPLATE_GROUPS[product.previewTemplate];
  const inView = groups.some((group) => group === view);
  const about = [clubEdition(product.slug) ? "Coleção do mês" : !inView && GROUPS[groups[0]], !product.active && "inativo"].filter(Boolean).join(" · ");
  const { pathname, search } = useLocation();
  return (
    <Tile
      to={`/personalizados/${product.slug}`}
      state={pathname === "/personalizados" ? { from: search } : undefined}
      title={product.name}
      sub={about}
      hint={product.description}
      index={index}
      show={(table, host) => table.show(host, product, fonts)}
    >
      <ModelArt product={product} fonts={fonts} />
    </Tile>
  );
}
