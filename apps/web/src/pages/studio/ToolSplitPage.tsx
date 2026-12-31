import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Mesh, MeshStandardMaterial, type Group, type Intersection } from "three";
import { useToast } from "../../components/Toast";
import { downloadBlob, fileNameFor } from "../../lib/three-mf";
import { MaterialSelect, materialOf, useMaterial } from "../../studio/MaterialSelect";
import { MmSlider } from "../../studio/parts";
import type { Bill, SplitPart, SplitRule, SplitView } from "../../studio/workshop/color-split";
import type { Keep } from "../../studio/workshop/color-plan";
import { extent } from "../../studio/workshop/mesh-file";
import { Check, Choice, duration, Figures, grams, Part, plain, Stepper } from "./bench";
import { MeshDrop, MeshList, MeshSwap, mm, PoseFields, titleOf, useMeshFile, type MeshState } from "./mesh-bench";
import { paintedMesh, solidMesh, Stage3D, standing } from "./stage";
import { ToolFrame } from "./ToolFrame";

const BEDS = [
  [256, "A1, P1S e X1C"],
  [180, "A1 mini"],
] as const;
const FATES: readonly (readonly ["split" | Keep, string])[] = [
  ["split", "Separar"],
  ["paint", "Imprimir junto"],
  ["drop", "Tirar a cor"],
];
const WAYS = { base: "Base", inlay: "Encaixe reto", chunk: "Pedaço" } as const;

function sideOf([x, y, z]: readonly number[]) {
  const [ax, ay, az] = [Math.abs(x), Math.abs(y), Math.abs(z)];
  if (az >= ax && az >= ay) return z > 0 ? "por cima" : "por baixo";
  if (ay >= ax) return y < 0 ? "pela frente" : "por trás";
  return x > 0 ? "pela direita" : "pela esquerda";
}

/** Um pedido por vez: enquanto o worker trabalha, só o último ajuste fica na fila. */
function useAsked<In, Out>(input: In | null, ask: (input: In) => Promise<Out>, wait: number): { out: Out | null; busy: boolean } {
  const { showToast } = useToast();
  const [state, setState] = useState<{ of: In; out: Out | null } | null>(null);
  const latest = useRef(input);
  latest.current = input;
  const running = useRef(false);
  useEffect(() => {
    if (!input) return;
    const timer = window.setTimeout(async () => {
      if (running.current) return;
      running.current = true;
      for (let done: In | null = null; latest.current && latest.current !== done; ) {
        const now = (done = latest.current);
        const out = await ask(now).catch((error: Error) => {
          if (latest.current === now) showToast(error.message, "error");
          return null;
        });
        if (latest.current === now) setState({ of: now, out });
      }
      running.current = false;
    }, wait);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input]);
  return { out: input ? (state?.out ?? null) : null, busy: !!input && state?.of !== input };
}

function Splitting({ mesh }: { mesh: MeshState }) {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { desk, file, opened, pose, shown, fresh } = mesh;
  const { filaments, recipe: asked } = opened!;
  const title = titleOf(file!);
  const [material, setMaterial] = useMaterial(materialOf(filaments[0]?.kind));
  const [bed, setBed] = useState<number>(asked?.bed === 180 ? 180 : 256);
  const [copies, setCopies] = useState(1);
  const [support, setSupport] = useState(asked?.support ?? false);
  const [least, setLeast] = useState(4);
  const [depth, setDepth] = useState(2.4);
  const [gap, setGap] = useState(0.12);
  const [pins, setPins] = useState(true);
  const [pin, setPin] = useState(3);
  const [fates, setFates] = useState<{ of: string; keep: [number, Keep][] }>({ of: "", keep: [] });
  const [chosen, setChosen] = useState<number | null>(null);
  const [apart, setApart] = useState(45);

  // As manchas são outras quando a peça, a posição ou o corte de detalhe muda.
  const stand = `${file!.name}|${pose.item}|${pose.turns.join("")}|${pose.scale}|${least}`;
  const keep = useMemo(() => (fates.of === stand ? fates.keep : []), [fates, stand]);
  const colorful = !!shown?.paint;
  const rule = useMemo<SplitRule>(() => ({ least, depth, gap, pin: pins ? pin : 0, keep }), [least, depth, gap, pins, pin, keep]);
  const request = useMemo(() => (colorful && fresh ? { pose, rule } : null), [colorful, fresh, pose, rule]);
  const { out: view, busy } = useAsked(request, (input) => desk.ask("split", input), 350);
  const wish = useMemo(() => (view && request && !busy ? { ...request, filaments, recipe: { support, bed }, copies, bed } : null), [view, request, busy, filaments, support, copies, bed]);
  const { out: bill, busy: billing } = useAsked(wish, (input) => desk.ask("splitBill", input), 60);

  const parts = useMemo(() => [...(view?.parts ?? [])].map((part, index) => ({ ...part, index })).sort((a, b) => (a.turn < 0 ? 1e6 : a.turn) - (b.turn < 0 ? 1e6 : b.turn)), [view]);
  const single = parts.filter((part) => part.with < 0);
  const stuck = single.filter(({ way, out }) => way !== "base" && !out);
  const patch = chosen === null ? null : (parts.find(({ index }) => index === chosen)?.patch ?? null);

  const hexes = useMemo(() => filaments.map(({ hex }) => hex), [filaments]);
  const make = useCallback(() => {
    if (!shown) return null;
    if (!view) return standing(paintedMesh(shown, hexes.length ? hexes : ["#8f73f2"]));
    return standing(
      ...view.parts.map((part, index) => {
        const piece = solidMesh(part.solid, hexes[part.tint]);
        piece.userData = { index };
        return piece;
      }),
    );
  }, [shown, view, hexes]);
  const reach = useMemo(() => {
    if (!shown) return 0;
    const { max } = extent(shown.paint?.points ?? shown.solid.points);
    return Math.max(max[0] * 2, max[1] * 2, max[2]);
  }, [shown]);
  // Quem monta por último sai primeiro e vai mais longe: assim uma parte nunca atravessa a outra.
  const tune = useCallback(
    (scene: Group) => {
      if (!view) return;
      const last = Math.max(1, ...view.parts.map(({ turn }) => turn));
      scene.traverse((node) => {
        if (!(node instanceof Mesh) || node.userData.index === undefined) return;
        const part: SplitPart = view.parts[node.userData.index as number];
        const far = part.out ? (apart / 100) * reach * 0.6 * (0.25 + (0.75 * part.turn) / last) : 0;
        node.position.set(...((part.out ?? [0, 0, 0]).map((value) => value * far) as [number, number, number]));
        const tone = node.material as MeshStandardMaterial;
        const dim = chosen !== null && node.userData.index !== chosen;
        tone.transparent = dim;
        tone.opacity = dim ? 0.16 : 1;
        tone.depthWrite = !dim;
        tone.needsUpdate = true;
      });
    },
    [view, apart, reach, chosen],
  );
  const pick = useCallback((hit: Intersection | null) => setChosen((old) => (hit?.object.userData.index === undefined || hit.object.userData.index === old ? null : (hit.object.userData.index as number))), []);
  useEffect(() => setChosen(null), [view]);

  const decide = (of: number, fate: "split" | Keep) => setFates({ of: stand, keep: [...keep.filter(([other]) => other !== of), ...(fate === "split" ? [] : [[of, fate] as [number, Keep]])] });

  const [saving, setSaving] = useState(false);
  async function save() {
    if (!wish) return;
    setSaving(true);
    try {
      const { bytes, plates } = await desk.ask("splitWrite", { ...wish, title, material });
      downloadBlob(new Blob([bytes as BlobPart], { type: "model/3mf" }), fileNameFor(`${title} por cor`));
      showToast(`Arquivo gerado: ${single.length * copies} partes em ${plates === 1 ? "1 placa" : `${plates} placas`}.`, "success");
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
          <PoseFields mesh={mesh} />
        </Part>
        {colorful && (
          <>
            <Part title="As partes">
              <ol className="wb-list wb-parts" aria-label="Partes, na ordem de montar">
                {single.map((part) => (
                  <li key={part.index}>
                    <button type="button" aria-pressed={chosen === part.index} onClick={() => setChosen(chosen === part.index ? null : part.index)}>
                      <i className="wb-swatch" style={{ background: hexes[part.tint] }} aria-hidden="true" />
                      <span>
                        {part.turn < 0 ? "–" : part.turn + 1}. {WAYS[part.way]}
                      </span>
                      <small>{part.way === "base" ? "segura as outras" : part.out ? `entra ${sideOf(part.out)}` : "não achei por onde entra"}</small>
                      <small>{mm(part.size)}</small>
                    </button>
                    {chosen === part.index && part.way !== "base" && patch !== null && <Choice label="Esta mancha" value="split" options={FATES} onChange={(fate) => decide(patch, fate)} />}
                  </li>
                ))}
                {view?.kept.map(({ patch: of, tint, how }) => (
                  <li key={`junto ${of}`}>
                    <button type="button" onClick={() => decide(of, "split")} title="Voltar a separar">
                      <i className="wb-swatch" style={{ background: hexes[tint] }} aria-hidden="true" />
                      <span>{how === "paint" ? "Impressa junto" : "Sem a cor"}</span>
                      <small>clique para separar</small>
                    </button>
                  </li>
                ))}
              </ol>
              <MmSlider label="Menor mancha" unit="mm²" hint="Detalhe menor que isto fica com a cor em volta." value={least} range={[1, 80, 1]} onChange={setLeast} />
            </Part>
            <Part title="Encaixe">
              <MmSlider label="Folga" hint="Espaço em volta de cada parte. 0,12 entra justo na maioria das impressoras." value={gap} range={[0, 0.4, 0.02]} onChange={setGap} />
              <MmSlider label="Fundo do encaixe" value={depth} range={[1, 8, 0.2]} onChange={setDepth} />
              <Check checked={pins} onChange={setPins}>
                Pino nos pedaços grandes
              </Check>
              {pins && <MmSlider label="Diâmetro do pino" value={pin} range={[2, 8, 0.5]} onChange={setPin} />}
            </Part>
            <Part title="Para imprimir">
              <Stepper label="Quantas peças" value={copies} min={1} max={20} onChange={setCopies} />
              <Choice label="Mesa" value={bed} options={BEDS} onChange={setBed} />
              <Check checked={support} onChange={setSupport}>
                Com suporte
              </Check>
            </Part>
            <MaterialSelect value={material} onChange={setMaterial} />
            <button type="button" className="key" disabled={!wish || saving} onClick={() => void save()}>
              {saving ? "Gerando…" : "Baixar .3mf"}
            </button>
            <p className="st-muted">Cada cor sai em placas só dela, então serve também para impressora sem AMS. O número da parte é o da ordem de montar.</p>
          </>
        )}
      </div>
      <div className="wb-result">
        <Stage3D make={shown ? make : null} view={`${file!.name}|${file!.lastModified}|${pose.item}|${pose.turns.join("")}`} label={`Prévia 3D de ${title} separada por cor`} elevation={0.24} azimuth={0.62} close={1.3} tune={tune} onPick={view ? pick : undefined} busy={!fresh ? "Lendo as cores…" : busy ? "Separando as cores…" : null}>
          {view && (
            <div className="wb-stage-low">
              <label>
                <span>Desmontar</span>
                <input type="range" min={0} max={100} value={apart} style={{ "--at": `${apart}%` } as CSSProperties} onChange={(event) => setApart(Number(event.target.value))} />
              </label>
            </div>
          )}
        </Stage3D>
        {shown && !colorful && (
          <p className="st-warning">
            {filaments.length ? "Este objeto tem uma cor só, então não há o que separar." : "Este arquivo não guarda cor. STL e OBJ são assim: a pintura só existe no .3mf."}{" "}
            <button type="button" className="st-link" onClick={() => navigate("/oficina/pintar", { state: { file } })}>
              Pintar esta peça
            </button>
          </p>
        )}
        {view && (
          <Figures
            busy={busy}
            lines={[
              { label: "Partes", value: plain(single.length), note: `${plain(new Set(single.map(({ tint }) => tint)).size)} cores` },
              { label: "Pinos", value: plain(view.pegs), note: view.pegs ? "Saem com a cor da base" : "Nenhum pedaço pediu" },
              { label: "Placas", value: bill ? plain(bill.after.plates) : "…", note: "Uma cor em cada" },
              { label: "Peso", value: bill ? grams(bill.after.grams) : "…", note: copies > 1 ? `${copies} peças` : undefined },
            ]}
          />
        )}
        {view && bill && <Versus bill={bill} busy={busy || billing} />}
        {view && !busy && stuck.length > 0 && (
          <p className="st-warning">
            {stuck.length === 1 ? "Uma parte não tem por onde entrar" : `${stuck.length} partes não têm por onde entrar`}: a peça se fecha em volta. Escolha a parte na lista e mande imprimir junto, ou tire a cor dela.
          </p>
        )}
        {view && !busy && (
          <p className="st-muted">
            Faça um teste de folga antes da peça boa: o encaixe depende da sua impressora.{" "}
            <button type="button" className="st-link" onClick={() => navigate("/oficina/testes")}>
              Peças de teste
            </button>
          </p>
        )}
      </div>
    </div>
  );
}

/** Inteira ou separada: o mesmo tanto de peças, lado a lado. */
function Versus({ bill: { before, after }, busy }: { bill: { before: Bill; after: Bill }; busy: boolean }) {
  const saved = before.grams - after.grams;
  const faster = before.hours - after.hours;
  const rows: [string, Bill][] = [
    ["Inteira, trocando de cor", before],
    ["Separada por cor", after],
  ];
  return (
    <section className={`wb-spend${busy ? " busy" : ""}`} aria-busy={busy}>
      <h3>O que muda</h3>
      <table>
        <thead>
          <tr>
            <th scope="col">Como imprimir</th>
            <th scope="col">Filamento</th>
            <th scope="col">Purga e torre</th>
            <th scope="col">Trocas</th>
            <th scope="col">Tempo</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, one]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td>{grams(one.grams)}</td>
              <td>{one.waste < 0.05 ? "–" : grams(one.waste)}</td>
              <td>{one.changes ? plain(one.changes) : "–"}</td>
              <td>{duration(one.hours)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="st-muted">
        {saved > 1 ? `Economiza ${grams(saved)} de filamento${faster > 0.2 ? ` e ${duration(faster)} de impressão` : ""}. ` : "Nesta peça, separar não economiza filamento. "}
        Montar e colar fica por sua conta. Peso e tempo são estimativas.
      </p>
    </section>
  );
}

export default function ToolSplitPage() {
  const mesh = useMeshFile();
  return (
    <ToolFrame title="Separar por cor" lead="A peça pintada vira partes de uma cor só, que se encaixam. Sem troca de filamento, sem purga.">
      {mesh.opened ? <Splitting key={`${mesh.file!.name}|${mesh.file!.lastModified}`} mesh={mesh} /> : <MeshDrop mesh={mesh} art="separar-cores" title="Solte a peça pintada aqui ou clique para escolher" />}
    </ToolFrame>
  );
}
