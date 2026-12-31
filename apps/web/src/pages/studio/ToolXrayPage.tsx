import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useToast } from "../../components/Toast";
import type { MaterialKey } from "../../lib/bambu-project";
import { MaterialSelect, useMaterial } from "../../studio/MaterialSelect";
import { MmSlider } from "../../studio/parts";
import { fitOf, MACHINES, type Report } from "../../studio/workshop/mesh-measure";
import { metresOf } from "../../studio/workshop/remaining";
import { duration, Figures, grams, Part, plain } from "./bench";
import { MeshDrop, MeshSwap, mm, PoseFields, titleOf, useMeshFile, type MeshState } from "./mesh-bench";
import { edgeLines, solidMesh, Stage3D, standing } from "./stage";
import { ToolFrame } from "./ToolFrame";
import type { PricedPiece } from "./ToolPricePage";

const PIECE = "#8f73f2";
const metres = (weight: number, material: MaterialKey) => `${plain(metresOf(weight, material === "petg" ? "PETG" : "PLA"), 1)} m de filamento`;

/** Peso e tempo do arquivo todo. Mede um objeto de cada vez, sem segurar a tela. */
function useWhole({ desk, opened, pose: { scale } }: MeshState, material: MaterialKey, infill: number) {
  const [whole, setWhole] = useState<{ grams: number; hours: number } | null>(null);
  const pieces = opened?.items.reduce((sum, { count }) => sum + count, 0) ?? 0;
  useEffect(() => {
    setWhole(null);
    if (!opened || pieces < 2) return;
    let alive = true;
    const timer = window.setTimeout(async () => {
      let [weight, hours] = [0, 0];
      try {
        for (const [item, { count }] of opened.items.entries()) {
          const report = await desk.ask("measure", { pose: { item, turns: [], scale }, material, infill });
          if (!alive) return;
          weight += report.grams * count;
          hours += report.hours * count;
        }
        setWhole({ grams: weight, hours });
      } catch {
        // Sem o total, os números do objeto escolhido continuam valendo.
      }
    }, 700);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [desk, opened, pieces, scale, material, infill]);
  return { whole, pieces };
}

function Reading({ mesh }: { mesh: MeshState }) {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { desk, opened, file, pose, solid, fresh } = mesh;
  const [material, setMaterial] = useMaterial();
  const [infill, setInfill] = useState(15);
  const [measured, setMeasured] = useState<{ report: Report; of: unknown } | null>(null);
  const request = useMemo(() => ({ pose, material, infill: infill / 100, opened }), [pose, material, infill, opened]);
  useEffect(() => {
    let alive = true;
    const timer = window.setTimeout(() => {
      const { opened: _, ...input } = request;
      desk
        .ask("measure", input)
        .then((report) => alive && setMeasured({ report, of: request }))
        .catch((error: Error) => alive && showToast(error.message, "error"));
    }, 120);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desk, request]);
  const report = measured?.report ?? null;
  const busy = measured?.of !== request;
  const { whole, pieces } = useWhole(mesh, material, infill / 100);
  const sliced = opened!.sliced;

  const holes = report && !busy ? report.holes : null;
  const make = useCallback(() => {
    if (!solid) return null;
    const piece = solidMesh(solid, PIECE);
    return holes?.length ? standing(piece, edgeLines(holes, "#ff5d6c")) : standing(piece);
  }, [solid, holes]);

  const item = opened!.items[pose.item];
  const name = opened!.items.length > 1 ? item.name : titleOf(file!);
  const send = (path: string) => {
    if (!report) return;
    // O fatiador mediu o arquivo inteiro: vale quando é a peça toda que está sendo cotada.
    const piece: PricedPiece = sliced && pieces === 1 && pose.scale === 1 ? { name, grams: sliced.grams, hours: sliced.seconds / 3600 } : { name, grams: report.grams, hours: report.hours };
    navigate(path, { state: { piece } });
  };
  const machines = report ? MACHINES.map((machine) => ({ ...machine, ...fitOf(report.size, machine.bed) })) : [];
  const needsSupport = report !== null && report.overhang > 1.5 && report.overhang > report.contact * 0.05;

  return (
    <div className="tool-two">
      <div className="tool-form">
        <Part title="O arquivo">
          <MeshSwap mesh={mesh} />
          <PoseFields mesh={mesh} />
        </Part>
        <Part title="Para a conta">
          <MaterialSelect value={material} onChange={setMaterial} />
          <MmSlider label="Preenchimento" unit="%" value={infill} range={[0, 100, 5]} onChange={setInfill} />
        </Part>
        <div className="wb-row">
          <button type="button" className="key" disabled={!report || busy} onClick={() => send("/oficina/quanto-cobrar")}>
            Quanto cobrar por ela
          </button>
          <button type="button" className="key-line" disabled={!report || busy} onClick={() => send("/oficina/quanto-resta")}>
            O rolo dá?
          </button>
          <button type="button" className="key-line" onClick={() => navigate("/oficina/cortar", { state: { file } })}>
            Cortar
          </button>
        </div>
      </div>
      <div className="wb-result">
        <Stage3D make={solid ? make : null} view={`${file!.name}|${file!.lastModified}|${pose.item}`} label={`Prévia 3D de ${name}`} busy={!fresh ? "Virando a malha…" : busy ? "Medindo…" : null} />
        {report && (
          <>
            <Figures
              busy={busy}
              lines={[
                { label: "Tamanho", value: mm(report.size) },
                { label: "Peso", value: grams(report.grams), note: metres(report.grams, material) },
                { label: "Tempo", value: duration(report.hours), note: "Perfil de 0,2 mm na A1" },
                ...(whole ? [{ label: `O arquivo todo, ${pieces} peças`, value: grams(whole.grams), note: `Cerca de ${duration(whole.hours)}, uma de cada vez` }] : []),
                ...(sliced ? [{ label: "No fatiador", value: grams(sliced.grams), note: `${duration(sliced.seconds / 3600)} em ${sliced.plates === 1 ? "1 placa" : `${sliced.plates} placas`}, já com suporte e purga` }] : []),
              ]}
            />
            <ul className="wb-checks">
              <li className={report.mouths ? "bad" : ""}>
                <b>Malha</b>
                <span>
                  {report.mouths
                    ? `${report.mouths === 1 ? "Tem 1 abertura, marcada" : `Tem ${plain(report.mouths)} aberturas, marcadas`} em vermelho na peça. O fatiador costuma fechar buraco pequeno sozinho; os grandes podem sumir com parede. No Bambu Studio, clique na peça com o botão direito e use Consertar modelo.`
                    : `Fechada, sem buraco. ${plain(report.triangles)} triângulos.`}
                </span>
              </li>
              <li className={needsSupport ? "bad" : ""}>
                <b>Suporte</b>
                <span>{needsSupport ? `Há ${plain(report.overhang, 1)} cm² no ar, a mais de 45 graus. Ligue o suporte ou vire a peça: esta medida muda na hora.` : "Nesta posição quase nada fica no ar. Deve sair sem suporte."}</span>
              </li>
              <li className={report.contact < 1 ? "bad" : ""}>
                <b>Base na mesa</b>
                <span>{report.contact < 1 ? `Só ${plain(report.contact, 2)} cm² encostam na mesa. Use brim ou vire a peça, senão ela pode soltar.` : `${plain(report.contact, 1)} cm² encostam na mesa.`}</span>
              </li>
              <li>
                <b>Cabe em</b>
                <div className="wb-machines">
                  {machines.map(({ name: machine, bed, fits, turn }) => (
                    <div key={machine} className={fits ? "" : "no"}>
                      {fits ? (turn ? `Sim, a ${turn} graus` : "Sim") : "Não cabe"}
                      <small>
                        {machine}, {bed.join(" × ")}
                      </small>
                    </div>
                  ))}
                </div>
              </li>
            </ul>
            <p className="st-muted">Peso e tempo são uma estimativa: no Bambu Studio, as peças conferidas deram de 1% a 15% de diferença no peso e até 25% no tempo. Suporte entra na conta quando a peça precisa dele.</p>
          </>
        )}
      </div>
    </div>
  );
}

export default function ToolXrayPage() {
  const mesh = useMeshFile();
  return (
    <ToolFrame title="Raio-x do arquivo" lead="Baixou um modelo? Veja o tamanho, o peso, o tempo e os defeitos antes de abrir o fatiador.">
      {mesh.opened ? <Reading mesh={mesh} /> : <MeshDrop mesh={mesh} art="raio-x" title="Solte o arquivo aqui ou clique para escolher" />}
    </ToolFrame>
  );
}
