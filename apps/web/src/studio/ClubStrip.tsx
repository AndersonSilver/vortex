/** A coleção do mês numa faixa, para a página inicial, as coleções e os planos. */
import { Link } from "react-router-dom";
import { clubDay, currentEdition, isAhead } from "@vortex/shared";
import { sceneOf } from "./catalog";
import "./scene.css";

export function ClubStrip() {
  const edition = currentEdition();
  const picture = edition && sceneOf(edition.slug);
  if (!edition || !picture) return null;
  return (
    <Link to="/clube" className="scene">
      <img src={picture} alt="" loading="lazy" decoding="async" />
      <div>
        <h2>{edition.name}</h2>
        <p>
          A coleção do mês, só para quem assina.{isAhead(edition) && ` Dá tempo de imprimir e vender até ${clubDay(edition)}.`}
        </p>
        <span className="key">Ver a coleção</span>
      </div>
    </Link>
  );
}
