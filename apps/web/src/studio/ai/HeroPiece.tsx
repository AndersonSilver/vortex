/** A peça da abertura: gira sozinha e, de tempos em tempos, outra se imprime no lugar dela. */
import { Group, Mesh, MeshStandardMaterial } from "three";
import { useEffect, useRef } from "react";
import { PreviewEngine } from "../../components/personalizer/engine";
import { calm } from "../motion";
import { FORMS, formGeometry } from "./forms";

const STAY_MS = 11_000;
const PRINT_MS = 3000;

export default function HeroPiece() {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let engine: PreviewEngine;
    try {
      engine = new PreviewEngine(box.current!, canvas.current!);
    } catch {
      return; // Aparelho sem WebGL: fica só o texto.
    }
    engine.spin = 0.5;
    let at = -1;
    const next = () => {
      const form = FORMS[(at = (at + 1) % FORMS.length)];
      const group = new Group();
      group.add(new Mesh(formGeometry(form, 3), new MeshStandardMaterial({ color: form.color, roughness: 0.42 })));
      engine.show(group, "vitrine", 0.26, 0, 0.92);
      engine.print(PRINT_MS);
    };
    next();
    const timer = window.setInterval(() => {
      if (!calm() && !document.hidden && box.current!.getBoundingClientRect().bottom > 120) next();
    }, STAY_MS);
    return () => {
      window.clearInterval(timer);
      engine.dispose();
    };
  }, []);
  return (
    <div ref={box} className="ia-hero-stage" aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  );
}
