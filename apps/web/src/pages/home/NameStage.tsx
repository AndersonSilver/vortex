import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { PreviewEngine } from "../../components/personalizer/engine";
import { placeCrest, teamCrest } from "../../studio/crests";
import { buildPreviewGroup } from "../../studio/mesh";
import { fitText } from "../../studio/model-kit";
import { buildPiece, MODELS } from "../../studio/models";
import { useDesignFonts } from "../../studio/parts";
import { readyProject } from "../../studio/ready";
import { TEAMS } from "../../studio/models-mug";
import type { Kind } from "./kinds";

/** O desenho de abertura da peça, já com as cores e o escudo do time, se tiver um. */
function projectOf({ piece, team }: Kind, text: string) {
  const project = readyProject({ ...piece, title: text, text });
  const spot = MODELS[piece.template].crest;
  const theme = TEAMS.find(({ label }) => label === team);
  if (!theme || !spot) return project;
  // O nome fica embaixo do escudo que está virado para a pessoa, e não na frente da caneca.
  const objects = project.design.objects.map((object) => (object.kind === "text" && object.text === text ? { ...object, x: spot.xs[1], y: object.y - 3, size: fitText(text, 62, 17) } : object));
  return { design: placeCrest({ ...project.design, objects }, spot, teamCrest(theme.label, theme.crest), true), params: { ...project.params, ...theme.colors, team: theme.label } };
}

/**
 * A peça de verdade, com o nome digitado, impressa na frente da pessoa e virada para o cursor. Em
 * `project` fica o desenho, para a bancada abrir com ele.
 */
export default function NameStage({ kind, text, project: out }: { kind: Kind; text: string; project: MutableRefObject<unknown> }) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [engine, setEngine] = useState<PreviewEngine | null>(null);
  const model = MODELS[kind.piece.template];
  const project = useMemo(() => projectOf(kind, text), [kind, text]);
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
    // Sem objetos, a letra ainda está chegando: fontTick chama de novo. A peça de antes sai, para a tela não mostrar outra que não a escolhida.
    if (!built?.objects.length) return engine.show(null, "");
    const { elevation, azimuth } = { ...model, ...built.view, ...kind.view };
    engine.show(buildPreviewGroup(built, project.params), kind.slug, elevation ?? 0.1, azimuth ?? 0, "tight");
    engine.print(2400);
  }, [engine, project, fontTick, kind, model, out]);

  return (
    <div ref={stage} className="hm-stage">
      <canvas ref={canvas} />
    </div>
  );
}
