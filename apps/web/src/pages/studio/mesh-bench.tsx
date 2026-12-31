/** O que o Raio-x e o Cortar dividem: abrir a malha da pessoa, escolher o objeto, virar e aumentar. */
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useToast } from "../../components/Toast";
import { MmSlider } from "../../studio/parts";
import { useMeshDesk, type MeshDesk, type Opened, type Pose } from "../../studio/workshop/mesh-desk";
import type { Solid } from "../../studio/workshop/mesh-file";
import type { Axis } from "../../studio/workshop/mesh-measure";
import { FileDrop, plain } from "./bench";

export const MESH_FILES = ".stl,.3mf,.obj";
const isMesh = (file: File) => /\.(stl|3mf|obj)$/i.test(file.name);
/** O que o navegador aguenta abrir sem engasgar. */
const HEAVIEST = 300 * 1024 * 1024;

export const mm = ([x, y, z]: readonly [number, number, number]) => `${plain(x, 1)} × ${plain(y, 1)} × ${plain(z, 1)} mm`;
export const titleOf = (file: File) => file.name.replace(/\.(stl|3mf|obj)$/i, "").replace(/[_]+/g, " ").trim() || "Peça";

export interface MeshState {
  desk: MeshDesk;
  file: File | null;
  opened: Opened | null;
  /** O que está sendo feito agora, para mostrar na tela. */
  opening: string | null;
  open: (file: File) => void;
  pose: Pose;
  setPose: (pose: Pose) => void;
  /** O objeto escolhido, já virado e na medida. */
  solid: Solid | null;
  /** A malha na tela é a da pose pedida? */
  fresh: boolean;
}

export function useMeshFile(): MeshState {
  const { showToast } = useToast();
  const desk = useMeshDesk();
  const location = useLocation();
  const navigate = useNavigate();
  const [state, setState] = useState<{ file: File; opened: Opened } | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [pose, setPose] = useState<Pose>({ item: 0, turns: [], scale: 1 });
  const [seen, setSeen] = useState<{ solid: Solid; pose: Pose; of: Opened } | null>(null);
  const asked = useRef(0);

  async function open(file: File) {
    if (!isMesh(file)) return showToast("Use um arquivo STL, 3MF ou OBJ.", "error");
    if (file.size > HEAVIEST) return showToast("Este arquivo passa de 300 MB. Reduza a malha no fatiador e tente de novo.", "error");
    const turn = ++asked.current;
    setOpening(`Abrindo ${file.name}…`);
    try {
      const opened = await desk.ask("open", { name: file.name, bytes: await file.arrayBuffer() });
      if (turn !== asked.current) return;
      // O maior objeto é o que a pessoa quase sempre quer ver primeiro.
      const bulk = opened.items.map(({ size: [x, y, z] }) => x * y * z);
      setPose({ item: bulk.indexOf(Math.max(...bulk)), turns: [], scale: 1 });
      setState({ file, opened });
    } catch (error) {
      if (turn === asked.current) showToast(error instanceof Error ? error.message : "Não consegui abrir este arquivo.", "error");
    } finally {
      if (turn === asked.current) setOpening(null);
    }
  }
  // A outra ferramenta passa o arquivo para cá.
  useEffect(() => {
    const passed = (location.state as { file?: File } | null)?.file;
    if (!passed) return;
    void open(passed);
    navigate(".", { replace: true, state: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const opened = state?.opened ?? null;
  useEffect(() => {
    if (!opened) return;
    let alive = true;
    // A régua de tamanho manda muitos valores seguidos.
    const timer = window.setTimeout(() => {
      desk
        .ask("view", pose)
        .then((solid) => alive && setSeen({ solid, pose, of: opened }))
        .catch((error: Error) => alive && showToast(error.message, "error"));
    }, 60);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desk, opened, pose]);

  const shown = seen && seen.of === opened ? seen : null;
  return { desk, file: state?.file ?? null, opened, opening, open: (file) => void open(file), pose, setPose, solid: shown?.solid ?? null, fresh: shown?.pose === pose };
}

export function MeshDrop({ mesh, art, title }: { mesh: MeshState; art: string; title: string }) {
  return (
    <FileDrop accept={MESH_FILES} art={art} title={title} busy={mesh.opening ?? undefined} onFile={mesh.open}>
      STL, 3MF ou OBJ, até 300 MB.
      <br />O arquivo é lido aqui mesmo e não sai do seu navegador.
    </FileDrop>
  );
}

/** Trocar de arquivo sem voltar para a tela de soltar. */
export function MeshSwap({ mesh }: { mesh: MeshState }) {
  return (
    <label className="wb-swap">
      <span>{mesh.opening ?? mesh.file?.name}</span>
      <em className="key-line">Abrir outro</em>
      <input
        type="file"
        accept={MESH_FILES}
        disabled={!!mesh.opening}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) mesh.open(file);
        }}
      />
    </label>
  );
}

export function PoseFields({ mesh: { opened, pose, setPose } }: { mesh: MeshState }) {
  const turn = (axis: Axis) => setPose({ ...pose, turns: [...pose.turns, axis] });
  return (
    <>
      {opened!.items.length > 1 && (
        <ul className="wb-list" aria-label="Objetos do arquivo">
          {opened!.items.map(({ name, count, size }, index) => (
            <li key={index}>
              <button type="button" aria-pressed={pose.item === index} onClick={() => setPose({ item: index, turns: [], scale: pose.scale })}>
                <span>{name}</span>
                <small>{count > 1 ? `${count} iguais` : ""}</small>
                <small>{mm(size)}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      <MmSlider label="Tamanho" unit="%" value={Math.round(pose.scale * 100)} range={[10, 400, 1]} onChange={(percent) => setPose({ ...pose, scale: percent / 100 })} />
      <div className="wb-choice">
        <span>Virar um quarto de volta</span>
        <div className="wb-row">
          <button type="button" className="st-mini" onClick={() => turn(0)}>
            Para trás
          </button>
          <button type="button" className="st-mini" onClick={() => turn(1)}>
            De lado
          </button>
          <button type="button" className="st-mini" onClick={() => turn(2)}>
            Na mesa
          </button>
          {(pose.turns.length > 0 || pose.scale !== 1) && (
            <button type="button" className="st-mini" onClick={() => setPose({ ...pose, turns: [], scale: 1 })}>
              Desfazer
            </button>
          )}
        </div>
      </div>
    </>
  );
}
