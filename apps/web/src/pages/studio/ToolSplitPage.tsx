import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Color, Mesh, MeshStandardMaterial, type Group, type Intersection } from "three";
import { useToast } from "../../components/Toast";
import { downloadBlob, fileNameFor } from "../../lib/three-mf";
import { MaterialSelect, materialOf, useMaterial } from "../../studio/MaterialSelect";
import { MmSlider } from "../../studio/parts";
import type { Bill, SplitPart, SplitRule, SplitView } from "../../studio/workshop/color-split";
import type { Keep } from "../../studio/workshop/color-plan";
import { extent } from "../../studio/workshop/mesh-file";
import { Check, Choice, duration, Figures, grams, Part, plain, Stepper } from "./bench";
import { MeshDrop, MeshList, MeshSwap, mm, PoseFields, titleOf, useMeshFile, type MeshState } from "./mesh-bench";
import { paintedMesh, solidMesh, Stage3D, standing, zonedMesh, type Hand } from "./stage";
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
const MODES = [
  ["auto", "Automática"],
  ["hand", "Eu escolho"],
] as const;
const RESTS: readonly (readonly [Keep, string])[] = [
  ["paint", "Continua colorido"],
  ["drop", "Fica sem a cor"],
];
const SIGHTS = [
  ["whole", "Escolher na peça"],
  ["parts", "Ver separada"],
] as const;
const SHADE = new Color("#1d1927");
const GLOW = new Color("#7548f5");

function sideOf([x, y, z]: readonly number[]) {
  const [ax, ay, az] = [Math.abs(x), Math.abs(y), Math.abs(z)];
  if (az >= ax && az >= ay) return z > 0 ? "por cima" : "por baixo";
  if (ay >= ax) return y < 0 ? "pela frente" : "por trás";
  return x > 0 ? "pela direita" : "pela esquerda";
}

/**
 * Quanto cada parte anda para a peça desmontada caber na vista sem uma cobrir a outra. Vai da mais perto
 * da base para a mais de fora, e cada uma para no primeiro lugar livre do caminho dela.
 */
function spacedOut(parts: SplitPart[], reach: number): number[] {
  const far = parts.map(() => 0);
  const placed: { low: number[]; high: number[] }[] = [];
  const boxes = parts.map(({ solid }) => extent(solid.points));
  const line = parts.map((_, index) => index).filter((index) => parts[index].out && parts[index].with < 0).sort((a, b) => parts[a].turn - parts[b].turn);
  for (const index of line) {
    const { out, size } = parts[index];
    const { min, max } = boxes[index];
    const along = out!.reduce((sum, value, k) => sum + Math.abs(value) * size[k], 0);
    const room = reach * 0.012;
    let go = Math.max(along * 0.75, reach * 0.09);
    // Encaixada em outra, vai para a frente dela, nunca para trás.
    for (const other of line.slice(0, line.indexOf(index))) {
      if ([0, 1, 2].every((k) => min[k] < boxes[other].max[k] + room && max[k] > boxes[other].min[k] - room)) go = Math.max(go, far[other] * out!.reduce((sum, value, k) => sum + value * parts[other].out![k], 0) + along * 0.6);
    }
    const hits = () => placed.some(({ low, high }) => [0, 1, 2].every((k) => min[k] + out![k] * go < high[k] + room && max[k] + out![k] * go > low[k] - room));
    while (go < reach && hits()) go += reach * 0.015;
    far[index] = go;
    placed.push({ low: [0, 1, 2].map((k) => min[k] + out![k] * go), high: [0, 1, 2].map((k) => max[k] + out![k] * go) });
  }
  const shrink = Math.min(1, (reach * 0.7) / Math.max(1e-6, ...far));
  return parts.map((part, index) => (part.with < 0 ? far[index] : far[part.with] ?? 0) * shrink);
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
  const [apart, setApart] = useState(70);
  const [mode, setMode] = useState<"auto" | "hand">("auto");
  const [picked, setPicked] = useState<{ of: string; only: number[] }>({ of: "", only: [] });
  const [rest, setRest] = useState<Keep>("paint");
  const [sight, setSight] = useState<"whole" | "parts">("whole");
  const [over, setOver] = useState<number | null>(null);

  // As manchas são outras quando a peça, a posição ou o corte de detalhe muda.
  const stand = `${file!.name}|${pose.item}|${pose.turns.join("")}|${pose.scale}|${least}`;
  const keep = useMemo(() => (fates.of === stand ? fates.keep : []), [fates, stand]);
  const only = useMemo(() => (picked.of === stand ? picked.only : []), [picked, stand]);
  const byHand = mode === "hand";
  const colorful = !!shown?.paint;
  const rule = useMemo<SplitRule>(() => ({ least, depth, gap, pin: pins ? pin : 0, keep, only: byHand ? only : null, rest }), [least, depth, gap, pins, pin, keep, byHand, only, rest]);
  const request = useMemo(() => (colorful && fresh ? { pose, rule } : null), [colorful, fresh, pose, rule]);
  const { out: view, busy } = useAsked<{ pose: typeof pose; rule: SplitRule }, SplitView>(request, (input) => desk.ask("split", input), 350);
  const wish = useMemo(() => (view && request && !busy ? { ...request, filaments, recipe: { support, bed }, copies, bed } : null), [view, request, busy, filaments, support, copies, bed]);
  const { out: bill, busy: billing } = useAsked(wish, (input) => desk.ask("splitBill", input), 60);

  const parts = useMemo(() => [...(view?.parts ?? [])].map((part, index) => ({ ...part, index })).sort((a, b) => (a.turn < 0 ? 1e6 : a.turn) - (b.turn < 0 ? 1e6 : b.turn)), [view]);
  const single = parts.filter((part) => part.with < 0);
  const stuck = view?.stuck ?? [];
  const many = new Set(single.map(({ tint }) => tint)).size;
  const patch = chosen === null ? null : (parts.find(({ index }) => index === chosen)?.patch ?? null);

  const hexes = useMemo(() => filaments.map(({ hex }) => hex), [filaments]);
  const choosing = byHand && sight === "whole" && !!view && !!shown?.paint;
  // As manchas só mudam com a peça ou o corte de detalhe: escolher não remonta a cena.
  const zones = useRef<{ of: string; zones: Uint16Array; tints: number[]; base: number } | null>(null);
  if (view && !busy && zones.current?.of !== stand) zones.current = { of: stand, zones: view.zones, tints: view.areas.map(({ tint }) => tint), base: view.base };
  const map = zones.current?.of === stand ? zones.current : null;
  const makeWhole = useCallback(() => (shown?.paint && map ? standing(zonedMesh(shown.paint, map.zones, map.tints.map((tint) => hexes[tint]))) : null), [shown, map, hexes]);
  const light = useCallback(
    (scene: Group) =>
      scene.traverse((node) => {
        if (!(node instanceof Mesh) || !Array.isArray(node.material)) return;
        (node.material as MeshStandardMaterial[]).forEach((tone, zone) => {
          tone.color.set(hexes[map!.tints[zone]]);
          if (only.length && !only.includes(zone)) tone.color.lerp(SHADE, 0.72);
          tone.emissive.copy(GLOW);
          tone.emissiveIntensity = zone === over ? 0.55 : 0;
        });
      }),
    [map, hexes, only, over],
  );
  const makeParts = useCallback(() => {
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
  const far = useMemo(() => (view ? spacedOut(view.parts, reach) : []), [view, reach]);
  const tune = useCallback(
    (scene: Group) => {
      if (!view) return;
      scene.traverse((node) => {
        if (!(node instanceof Mesh) || node.userData.index === undefined) return;
        const part: SplitPart = view.parts[node.userData.index as number];
        const go = (apart / 100) * far[node.userData.index as number];
        node.position.set(...((part.out ?? [0, 0, 0]).map((value) => value * go) as [number, number, number]));
        const tone = node.material as MeshStandardMaterial;
        const dim = chosen !== null && node.userData.index !== chosen;
        tone.transparent = dim;
        tone.opacity = dim ? 0.16 : 1;
        tone.depthWrite = !dim;
        tone.needsUpdate = true;
      });
    },
    [view, apart, far, chosen],
  );
  const pick = useCallback((hit: Intersection | null) => setChosen((old) => (hit?.object.userData.index === undefined || hit.object.userData.index === old ? null : (hit.object.userData.index as number))), []);
  useEffect(() => setChosen(null), [view]);

  const zoneOf = (hit: Intersection | null) => hit?.face?.materialIndex ?? null;
  const toggle = (zones: number[], on = !zones.every((zone) => only.includes(zone))) => setPicked({ of: stand, only: on ? [...new Set([...only, ...zones])] : only.filter((zone) => !zones.includes(zone)) });
  function choose(hit: Intersection | null) {
    const zone = zoneOf(hit);
    if (zone === null || !map) return;
    if (zone === map.base) showToast("Esta é a base, a maior parte: as outras se separam dela.", "info");
    else toggle([zone]);
  }
  const hand = useMemo<Hand>(() => ({ press: () => false, glide: (hit) => setOver(zoneOf(hit)), lift: () => {} }), []);
  /** As cores que têm o que separar, com as manchas de cada uma. */
  const colors = useMemo(() => {
    const own = new Map<number, number[]>();
    map?.tints.forEach((tint, zone) => zone !== map.base && own.set(tint, [...(own.get(tint) ?? []), zone]));
    return [...own];
  }, [map]);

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
              <Choice
                label="Como separar"
                value={mode}
                options={MODES}
                onChange={(next) => {
                  setMode(next);
                  setSight("whole");
                }}
              />
              {byHand && (
                <>
                  <p className="st-muted">{only.length ? "Clique de novo para desfazer a escolha." : "Clique na peça, na parte que quer separar. Ou escolha a cor inteira:"}</p>
                  <div className="wb-tints" role="group" aria-label="Separar todas as partes de uma cor">
                    {colors.map(([tint, own]) => {
                      const on = own.filter((zone) => only.includes(zone)).length;
                      return (
                        <button key={tint} type="button" aria-pressed={on === own.length} onClick={() => toggle(own)} title={on === own.length ? "Desfazer" : "Separar todas desta cor"}>
                          <i className="wb-swatch" style={{ background: hexes[tint] }} aria-hidden="true" />
                          {on} de {own.length}
                        </button>
                      );
                    })}
                    {only.length > 0 && (
                      <button type="button" className="st-link" onClick={() => setPicked({ of: stand, only: [] })}>
                        Limpar
                      </button>
                    )}
                  </div>
                  <Choice label="O que eu não escolher" value={rest} options={RESTS} onChange={setRest} />
                </>
              )}
              <ol className="wb-list wb-parts" aria-label="Partes, na ordem de montar">
                {(byHand && !only.length ? [] : single).map((part) => (
                  <li key={part.index}>
                    <button type="button" aria-pressed={chosen === part.index} onClick={() => setChosen(chosen === part.index ? null : part.index)}>
                      <i className="wb-swatch" style={{ background: hexes[part.tint] }} aria-hidden="true" />
                      <span>
                        {part.turn + 1}. {part.way === "base" ? "Base" : "Parte"}
                      </span>
                      <small>{part.way === "base" ? "segura as outras" : part.out ? `entra ${sideOf(part.out)}` : "pedaço da base, para colar"}</small>
                      <small>{mm(part.size)}</small>
                    </button>
                    {chosen === part.index && patch !== null && patch !== view?.base &&
                      (byHand ? (
                        <button type="button" className="st-link" onClick={() => toggle([patch], false)}>
                          Não separar esta
                        </button>
                      ) : (
                        <Choice label="Esta parte" value="split" options={FATES} onChange={(fate) => decide(patch, fate)} />
                      ))}
                  </li>
                ))}
                {(byHand ? [] : (view?.kept ?? [])).map(({ patch: of, tint, how }) => (
                  <li key={`junto ${of}`}>
                    <button type="button" onClick={() => decide(of, "split")} title="Voltar a separar">
                      <i className="wb-swatch" style={{ background: hexes[tint] }} aria-hidden="true" />
                      <span>{how === "paint" ? "Impressa junto" : "Sem a cor"}</span>
                      <small>clique para separar</small>
                    </button>
                  </li>
                ))}
              </ol>
              <MmSlider label="Menor detalhe" unit="mm²" hint="Mancha menor que isto fica com a cor em volta. Aumente para ter menos partes." value={least} range={[1, 80, 1]} onChange={setLeast} />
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
            <p className="st-muted">
              {view?.parts.some((part) => part.with >= 0) ? "A parte que continua colorida imprime trocando de cor, com AMS. As outras saem em placas de uma cor só." : "Cada cor sai em placas só dela, então serve também para impressora sem AMS."} O número da parte é o da ordem de montar.
            </p>
          </>
        )}
      </div>
      <div className="wb-result">
        <Stage3D make={!shown ? null : choosing ? makeWhole : makeParts} view={`${file!.name}|${file!.lastModified}|${pose.item}|${pose.turns.join("")}`} label={`Prévia 3D de ${title} separada por cor`} elevation={0.24} azimuth={0.62} close={1.3} tune={choosing ? light : tune} hand={choosing ? hand : undefined} onPick={choosing ? choose : view ? pick : undefined} busy={!fresh ? "Lendo as cores…" : busy ? "Separando as cores…" : null}>
          {byHand && view && (
            <div className="wb-stage-top">
              <Choice value={sight} options={SIGHTS} onChange={setSight} />
            </div>
          )}
          {view && !choosing && (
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
              { label: "Partes", value: plain(single.length), note: many === 1 ? "Uma cor só" : `${plain(many)} cores` },
              { label: "Pinos", value: plain(view.pegs), note: view.pegs ? "Saem com a cor da base" : "Nenhum pedaço pediu" },
              { label: "Placas", value: bill ? plain(bill.after.plates) : "…", note: view.parts.some((part) => part.with >= 0) ? "Só a colorida troca de cor" : "Uma cor em cada" },
              { label: "Peso", value: bill ? grams(bill.after.grams) : "…", note: copies > 1 ? `${copies} peças` : undefined },
            ]}
          />
        )}
        {view && bill && <Versus bill={bill} busy={busy || billing} />}
        {view && !busy && stuck.length > 0 && (
          <p className="st-warning">
            {stuck.length === 1 ? "Uma mancha ficou" : `${stuck.length} manchas ficaram`} com a cor do vizinho: {stuck.length === 1 ? "ela não tem" : "elas não têm"} por onde sair, porque a peça se fecha em volta.{" "}
            {!byHand && (
              <button type="button" className="st-link" onClick={() => setFates({ of: stand, keep: [...keep, ...stuck.map(({ patch: of }) => [of, "paint"] as [number, Keep])] })}>
                Imprimir junto, na cor
              </button>
            )}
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
