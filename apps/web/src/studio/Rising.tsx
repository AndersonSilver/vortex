/** A peça nascendo da mesa para cima, por dentro do próprio contorno em arame. Quem usa diz a altura em `--done`, de 0 a 1. */
import type { CSSProperties } from "react";
import "./sculpting.css";

export function Rising({ images, cut = true, landing }: { images: string[]; /** Recortes sem fundo, e não fotos. */ cut?: boolean; /** A peça clicada na lista pousa aqui. */ landing?: boolean }) {
  return (
    <div className={`st-forge-piece${cut ? "" : " photo"}${images.length > 1 ? " many" : ""}${landing ? " cl-landing" : ""}`} aria-hidden="true">
      {images.map((image) => (
        <div key={image} style={{ "--piece": `url("${image}")` } as CSSProperties}>
          <img className="ghost" src={image} alt="" />
          {cut && <i className="net" />}
          <img className="made" src={image} alt="" />
        </div>
      ))}
      <i className="beam">
        <b />
      </i>
    </div>
  );
}
