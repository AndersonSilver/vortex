import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { Box3, Vector3 } from "three";
import { PreviewEngine } from "../../components/personalizer/engine";
import { buildPreviewGroup } from "../../studio/mesh";
import { buildPiece, MODELS } from "../../studio/models";
import { useDesignFonts } from "../../studio/parts";
import { readyProject } from "../../studio/ready";
import type { Kind } from "./kinds";

/**
 * A peça de verdade, com o nome digitado, impressa na frente da pessoa e virada para o cursor. Em
 * `project` fica o desenho, para a bancada abrir com ele.
 */
export default function NameStage({ kind, text, project: out }: { kind: Kind; text: string; project: MutableRefObject<unknown> }) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [engine, setEngine] = useState<PreviewEngine | null>(null);
  const model = MODELS[kind.piece.template];
  const project = useMemo(() => readyProject({ ...kind.piece, title: text, text }), [kind, text]);
  const fontTick = useDesignFonts(project.design);

  useEffect(() => {
    let made: PreviewEngine;
    try {
      made = new PreviewEngine(stage.current!, canvas.current!);
    } catch {
      return; // Aparelho sem WebGL: fica só o nome.
    }
    setEngine(made);
    const turn = (event: PointerEvent) => {
      if (event.pointerType === "mouse") made.face({ x: (event.clientX / window.innerWidth) * 2 - 1, y: (event.clientY / window.innerHeight) * 2 - 1 });
    };
    window.addEventListener("pointermove", turn, { passive: true });
    return () => {
      window.removeEventListener("pointermove", turn);
      made.dispose();
      setEngine(null);
    };
  }, []);

  useEffect(() => {
    out.current = project;
    if (!engine) return;
    const built = buildPiece(model, project.design, project.params);
    // Sem objetos, a letra ainda está chegando: fontTick chama de novo.
    if (!built?.objects.length) return;
    const group = buildPreviewGroup(built, project.params);
    const size = new Box3().setFromObject(group).getSize(new Vector3());
    const { clientWidth, clientHeight } = stage.current!;
    const fit = Math.max(size.y, (size.x / clientWidth) * clientHeight) / size.length();
    engine.show(group, kind.slug, built.view?.elevation ?? model.elevation ?? 0.1, built.view?.azimuth ?? model.azimuth ?? 0, Math.min(1, fit * 1.12));
    engine.print(2400);
  }, [engine, project, fontTick, kind, model, out]);

  return (
    <div ref={stage} className="hm-stage">
      <canvas ref={canvas} />
    </div>
  );
}
