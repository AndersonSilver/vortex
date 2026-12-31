import { type CSSProperties, useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useToast } from "../../components/Toast";
import { downloadBlob, fileNameFor } from "../../lib/three-mf";
import { MaterialSelect, materialOf, useMaterial } from "../../studio/MaterialSelect";
import { MmSlider } from "../../studio/parts";
import type { MeshTasks } from "../../studio/workshop/mesh-desk";
import { evenCuts, type Cuts, type PinRule } from "../../studio/workshop/mesh-cut";
import { extent } from "../../studio/workshop/mesh-file";
import { fitOf, MACHINES, type Axis } from "../../studio/workshop/mesh-measure";
import { Check, Figures, Part, plain, Stepper } from "./bench";
import { MeshDrop, MeshList, MeshSwap, mm, PoseFields, titleOf, useMeshFile, type MeshState } from "./mesh-bench";
import { paintedMesh, solidMesh, Stage3D, standing } from "./stage";
import { ToolFrame } from "./ToolFrame";

/** Vizinhos saem em tons diferentes, para o corte aparecer. */
const TONES = ["#8f73f2", "#c9b8ff", "#5f42c9"];
const SIDES: { axis: Axis; name: string; cut: string }[] = [
  { axis: 0, name: "Na largura", cut: "Corte da largura" },
  { axis: 1, name: "Na profundidade", cut: "Corte da profundidade" },
  { axis: 2, name: "Na altura", cut: "Corte da altura" },
];
const MOST = 8;
/** Sobra em volta do pedaço, para não encostar na borda da mesa. */
const EDGE = 4;

function Cutting({ mesh }: { mesh: MeshState }) {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { desk, file, opened, pose, solid, shown, fresh } = mesh;
  const { filaments } = opened!;
  const hexes = useMemo(() => filaments.map(({ hex }) => hex), [filaments]);
  const [material, setMaterial] = useMaterial(materialOf(filaments[0]?.kind));
  const [machine, setMachine] = useState(0);
  const { bed } = MACHINES[machine];
  const [pins, setPins] = useState(true);
  const [rule, setRule] = useState<PinRule>({ diameter: 5, gap: 0.2, depth: 8 });
  const [apart, setApart] = useState(12);

  const box = useMemo(() => solid && extent(solid.points), [solid]);
  const size = useMemo(() => box && ([0, 1, 2].map((k) => box.max[k] - box.min[k]) as [number, number, number]), [box]);
  const room = useMemo(() => bed.map((side, k) => side - (k < 2 ? EDGE : 1)) as [number, number, number], [bed]);
  /** O que a pessoa pôs. Vale para esta malha e esta mesa; mudou uma das duas, volta o automático. */
  const [own, setOwn] = useState<{ of: unknown; bed: unknown; cuts: Cuts } | null>(null);
  const automatic = useMemo<Cuts>(() => {
    if (!solid || !size || fitOf(size, room).fits) return [[], [], []];
    return evenCuts(solid, room);
  }, [solid, size, room]);
  const cuts = own && own.of === solid && own.bed === bed ? own.cuts : automatic;
  const setCuts = (axis: Axis, planes: number[]) => setOwn({ of: solid, bed, cuts: cuts.map((old, k) => (k === axis ? planes : old)) as Cuts });
  const total = cuts.reduce((sum, planes) => sum + planes.length, 0);

  const [done, setDone] = useState<{ result: MeshTasks["cut"]["out"]; of: unknown } | null>(null);
  const request = useMemo(() => ({ pose, cuts, rule: pins ? rule : null }), [pose, cuts, pins, rule]);
  useEffect(() => {
    if (!solid || !fresh || !total) return setDone(null);
    let alive = true;
    const timer = window.setTimeout(() => {
      desk
        .ask("cut", request)
        .then((result) => alive && setDone({ result, of: request }))
        .catch((error: Error) => alive && showToast(error.message, "error"));
    }, 260);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desk, request, solid, fresh, total]);
  const result = done?.result ?? null;
  const busy = total > 0 && done?.of !== request;

  const make = useCallback(() => {
    if (!shown || !box) return null;
    // Arquivo com cor aparece com a cor dele; sem cor, no roxo.
    if (!result) return standing(hexes.length ? paintedMesh(shown, hexes) : solidMesh(shown.solid, TONES[0]));
    const middle = ([0, 1, 2] as const).map((k) => Math.max(...result.parts.map(({ place }) => place[k])) / 2);
    return standing(
      ...result.parts.map(({ solid: part, place }, index) => {
        const paint = result.paints[index];
        const piece = paint ? paintedMesh({ solid: part, paint, tint: 0 }, hexes) : solidMesh(part, TONES[(place[0] + place[1] + place[2]) % TONES.length]);
        piece.position.set((place[0] - middle[0]) * apart, (place[1] - middle[1]) * apart, place[2] * apart);
        return piece;
      }),
    );
  }, [shown, hexes, box, result, apart]);

  const biggest = result?.parts.map(({ solid: { points } }) => extent(points)).map(({ min, max }) => [0, 1, 2].map((k) => max[k] - min[k]) as [number, number, number]);
  const allFit = biggest ? biggest.every((part) => fitOf(part, bed).fits) : size ? fitOf(size, bed).fits : true;
  const title = titleOf(file!);

  const [saving, setSaving] = useState(false);
  async function save() {
    setSaving(true);
    try {
      const { bytes, plates } = await desk.ask("write", { title, bed: bed[0], material });
      downloadBlob(new Blob([bytes as BlobPart], { type: "model/3mf" }), fileNameFor(`${title} cortada`));
      showToast(`Arquivo gerado: ${result!.parts.length} pedaços${result!.pins ? ` e ${result!.pins} pinos` : ""} em ${plates === 1 ? "1 placa" : `${plates} placas`}.`, "success");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Não consegui gerar o arquivo.", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="tool-two">
      <div className="tool-form">
        <Part title="A peça">
          <MeshSwap mesh={mesh} />
          <MeshList mesh={mesh} />
          {shown?.paint && (
            <div className="wb-offer">
              <p>Quer cada cor numa parte separada, que encaixa?</p>
              <button type="button" className="key-line" onClick={() => navigate("/oficina/separar-cores", { state: { file } })}>
                Separar por cor
              </button>
            </div>
          )}
          <PoseFields mesh={mesh} />
          <label>
            Impressora
            <select value={machine} onChange={(event) => setMachine(Number(event.target.value))}>
              {MACHINES.map(({ name, bed: sides }, index) => (
                <option key={name} value={index}>
                  {name} ({sides.join(" × ")} mm)
                </option>
              ))}
            </select>
          </label>
        </Part>
        <Part title="Onde cortar">
          {box &&
            size &&
            SIDES.map(({ axis, name, cut }) => (
              <div key={axis} className="wb-cuts">
                <Stepper
                  label={name}
                  value={cuts[axis].length + 1}
                  min={1}
                  max={MOST}
                  show={(count) => (count === 1 ? "inteira" : `${count} partes`)}
                  onChange={(count) => setCuts(axis, evenCuts(solid!, [1e9, 1e9, 1e9], [0, 1, 2].map((k) => (k === axis ? count : 1)) as [number, number, number])[axis])}
                />
                {cuts[axis].map((at, index) => {
                  // Cada corte anda entre os vizinhos, sem encostar neles.
                  const low = Math.ceil((cuts[axis][index - 1] ?? box.min[axis]) - box.min[axis] + 2);
                  const high = Math.floor((cuts[axis][index + 1] ?? box.max[axis]) - box.min[axis] - 2);
                  return (
                    <MmSlider
                      key={index}
                      label={cuts[axis].length > 1 ? `${cut} ${index + 1}` : cut}
                      value={Math.round((at - box.min[axis]) * 10) / 10}
                      range={[low, Math.max(low + 1, high), 0.5]}
                      onChange={(value) => setCuts(axis, cuts[axis].map((old, i) => (i === index ? box.min[axis] + value : old)))}
                    />
                  );
                })}
              </div>
            ))}
          {own && cuts === own.cuts && (
            <button type="button" className="st-mini" onClick={() => setOwn(null)}>
              Voltar à divisão automática
            </button>
          )}
        </Part>
        <Part title="Pinos de encaixe">
          <Check checked={pins} onChange={setPins}>
            Furo nos dois lados e pino separado
          </Check>
          {pins && (
            <>
              <MmSlider label="Diâmetro do pino" value={rule.diameter} range={[3, 12, 0.5]} onChange={(diameter) => setRule({ ...rule, diameter, depth: Math.max(6, Math.round(diameter * 1.6)) })} />
              <MmSlider label="Folga" hint="Quanto o furo é maior que o pino. 0,2 entra apertado na maioria das impressoras." value={rule.gap} range={[0.05, 0.6, 0.05]} onChange={(gap) => setRule({ ...rule, gap })} />
            </>
          )}
        </Part>
        <MaterialSelect value={material} onChange={setMaterial} />
        <button type="button" className="key" disabled={!result || busy || saving} onClick={() => void save()}>
          {saving ? "Gerando…" : "Baixar .3mf"}
        </button>
        <p className="st-muted">O arquivo abre no Bambu Studio como projeto da A1{bed[0] === 180 ? " mini" : ""}. Impressora de outra marca? Abra no fatiador dela e escolha a sua máquina.</p>
      </div>
      <div className="wb-result">
        <Stage3D make={solid ? make : null} view={`${file!.name}|${file!.lastModified}|${pose.item}`} label={`Prévia 3D de ${title} cortada`} close={0.86} busy={!fresh ? "Virando a malha…" : busy ? "Cortando…" : null}>
          {result && (
            <div className="wb-stage-low">
              <label>
                <span>Afastar</span>
                <input type="range" min={0} max={60} value={apart} style={{ "--at": `${(apart / 60) * 100}%` } as CSSProperties} onChange={(event) => setApart(Number(event.target.value))} />
              </label>
            </div>
          )}
        </Stage3D>
        {size && (
          <Figures
            busy={busy}
            lines={[
              { label: "Peça inteira", value: mm(size) },
              ...(result && biggest
                ? [
                    { label: "Pedaços", value: plain(result.parts.length), note: allFit ? "Todos cabem na mesa" : "Algum ainda não cabe" },
                    ...(pins ? [{ label: "Pinos", value: plain(result.pins), note: "Saem deitados, na mesma mesa" }] : []),
                  ]
                : [{ label: "Cabe na mesa?", value: allFit ? "Sim, inteira" : "Não" }]),
            ]}
          />
        )}
        {!total && size && <p className="st-muted">{allFit ? "Esta peça já cabe inteira nesta mesa. Se quiser dividir mesmo assim, aumente as partes ao lado." : "Aumente as partes ao lado para dividir a peça."}</p>}
        {result && !busy && (
          <>
            {!allFit && <p className="st-warning">Há pedaço maior que a mesa de {bed[0]} mm. Aumente o número de partes.</p>}
            {pins && result.bare > 0 && <p className="st-warning">{result.bare === 1 ? "Uma emenda ficou sem pino" : `${result.bare} emendas ficaram sem pino`} por falta de parede. Cole ali, diminua o pino ou mude o corte de lugar.</p>}
            {result.openAfter > 0 && (
              <p className="st-warning">
                {result.openBefore > 0 ? "A malha já veio com buraco, e ele continua num dos pedaços." : "Um pedaço ficou com um buraco pequeno na malha."} O fatiador costuma fechar sozinho. Confira no{" "}
                <button type="button" className="st-link" onClick={() => navigate("/oficina/raio-x", { state: { file } })}>
                  Raio-x
                </button>
                .
              </p>
            )}
          </>
        )}
        {opened!.items.length > 1 && <p className="st-muted">O arquivo tem {opened!.items.length} objetos. O corte vale para o que está escolhido ao lado.</p>}
      </div>
    </div>
  );
}

export default function ToolCutPage() {
  const mesh = useMeshFile();
  return (
    <ToolFrame title="Cortar peça grande" lead="O que não cabe na mesa sai em pedaços retos, com furo e pino para montar depois.">
      {mesh.opened ? <Cutting mesh={mesh} /> : <MeshDrop mesh={mesh} art="cortar" title="Solte a peça grande aqui ou clique para escolher" />}
    </ToolFrame>
  );
}
