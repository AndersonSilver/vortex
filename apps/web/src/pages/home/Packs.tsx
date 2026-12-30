import { Piece } from "../../studio/pack-piece";
import { READY } from "../../studio/ready";

const CHOSEN = ["trio-de-vasos", "arraial-de-mesa", "lar-doce-lar", "podio-de-medalhas"].flatMap((slug) => READY.find((pack) => pack.slug === slug) ?? []);

/** Quatro coleções na abertura do site. */
export default function Packs() {
  return (
    <div className="field">
      {CHOSEN.map((pack) => (
        <Piece key={pack.slug} pack={pack} />
      ))}
    </div>
  );
}
