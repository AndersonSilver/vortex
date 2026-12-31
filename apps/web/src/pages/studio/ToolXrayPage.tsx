import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Group } from "three";
import { useToast } from "../../components/Toast";
import { MATERIALS } from "../../lib/bambu-project";
import { DENSITY } from "../../studio/estimate";
import { MaterialSelect, useMaterial } from "../../studio/MaterialSelect";
import { MmSlider } from "../../studio/parts";
import type { MeshTasks, Pose, Wish } from "../../studio/workshop/mesh-desk";
import { fitOf, MACHINES } from "../../studio/workshop/mesh-measure";
import type { PlateCost } from "../../studio/workshop/mesh-print";
import { flowOf, type Recipe } from "../../studio/workshop/recipe";
import { metresOf } from "../../studio/workshop/remaining";
import { Check, duration, Figures, grams, Part, plain } from "./bench";
import { MeshDrop, MeshList, MeshSwap, mm, PoseFields, titleOf, useMeshFile, type MeshState } from "./mesh-bench";
import { Spend } from "./Spend";
import { bedMesh, edgeLines, paintedMesh, Stage3D, standing, towerMesh } from "./stage";
import { ToolFrame } from "./ToolFrame";
import type { PricedPiece } from "./ToolPricePage";

/** A cor da peça quando o arquivo não traz nenhuma. */
const PIECE = "#8f73f2";
const wait = (milliseconds: number) => new Promise((done) => window.setTimeout(done, milliseconds));
type Layout = MeshTasks["layout"]["out"];

/** Refaz uma conta do worker quando o pedido muda. O resultado velho fica na tela até o novo chegar. */
function useAsked<Result>(key: unknown, delay: number, ask: (() => Promise<Result>) | null): { result: Result | null; stale: boolean } {
  const { showToast } = useToast();
  const [done, setDone] = useState<{ key: unknown; result: Result } | null>(null);
  useEffect(() => {
    if (!ask) return;
    let alive = true;
    const timer = window.setTimeout(() => {
      ask()
        .then((result) => alive && setDone({ key, result }))
        .catch((error: Error) => alive && showToast(error.message, "error"));
    }, delay);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return { result: done?.result ?? null, stale: !!ask && done?.key !== key };
}

/** Peso e tempo do arquivo inteiro: placa por placa ou, sem placas, uma peça de cada vez. */
function useWhole({ desk, opened }: MeshState, wish: Wish, scale: number, runs: number) {
  const key = useMemo(() => ({ opened, wish, scale }), [opened, wish, scale]);
  const { result } = useAsked(
    key,
    500,
    runs < 2
      ? null
      : async () => {
          const { items, plates } = opened!;
          const groups = plates.length ? plates.map(({ places }) => countOf(places)) : items.flatMap(({ count }, item) => Array.from({ length: count }, () => [{ item, count: 1 }]));
          const sum = { of: key, grams: 0, hours: 0 };
          const known = new Map<string, PlateCost>();
          for (const group of groups) {
            const name = JSON.stringify(group);
            // Entre uma conta e outra, o que a pessoa pediu na tela passa na frente.
            if (!known.has(name)) known.set(name, (await wait(0), await desk.ask("plate", { ...wish, items: group, scale })));
            sum.grams += known.get(name)!.grams;
            sum.hours += known.get(name)!.hours;
          }
          return sum;
        },
  );
  return runs > 1 && result?.of === key ? result : null;
}
const countOf = (places: { item: number }[]) => {
  const count = new Map<number, number>();
  for (const { item } of places) count.set(item, (count.get(item) ?? 0) + 1);
  return [...count].map(([item, many]) => ({ item, count: many }));
};

function Reading({ mesh }: { mesh: MeshState }) {
  const navigate = useNavigate();
  const { desk, file, pose, solid, shown, fresh } = mesh;
  const opened = mesh.opened!;
  const { items, plates, sliced } = opened;
  const [material, setMaterial] = useMaterial();
  const [change, setChange] = useState<Partial<Recipe>>({});
  // Placa com várias peças abre inteira: a purga é dividida entre elas.
  const [plate, setPlate] = useState<number | null>(plates[0]?.places.length > 1 ? 0 : null);
  const told = opened.filaments.some(({ kind }) => kind);
  const filaments = useMemo(() => {
    const picked = { kind: MATERIALS[material].type, density: DENSITY[material], flow: flowOf(MATERIALS[material].type) };
    if (!opened.filaments.length) return [{ hex: PIECE, ...picked }];
    return told ? opened.filaments : opened.filaments.map(({ hex }) => ({ hex, ...picked }));
  }, [opened, told, material]);
  const hexes = useMemo(() => filaments.map(({ hex }) => hex), [filaments]);
  const wish = useMemo<Wish>(() => ({ filaments, recipe: change }), [filaments, change]);

  const alone = useMemo(() => ({ pose, wish, opened }), [pose, wish, opened]);
  const piece = useAsked(alone, 120, () => desk.ask("measure", { pose, ...wish }));
  const places = plate === null ? null : plates[plate].places;
  const table = useMemo(() => ({ plate, wish, opened }), [plate, wish, opened]);
  const shared = useAsked<PlateCost & { of: unknown }>(table, 120, places && (async () => ({ ...(await desk.ask("plate", { ...wish, items: countOf(places), scale: 1 })), of: table })));
  const layout = useAsked<{ of: number | null; pieces: Layout }>(plate, 0, places && (async () => ({ of: plate, pieces: await desk.ask("layout", { plate: plate! }) })));

  const report = piece.result?.report ?? null;
  const cost = places ? shared.result : (piece.result?.cost ?? null);
  const busy = places ? shared.stale : piece.stale;
  const recipe = { ...opened.recipe, ...items[pose.item].own, ...change };
  const infill = recipe.infill ?? 0.15;
  const layer = recipe.layer ?? 0.2;
  const needsSupport = report !== null && report.overhang > 1.5 && report.overhang > report.contact * 0.05;
  const support = recipe.support ?? (report !== null && report.overhang > report.contact * 0.25 && report.overhang > 1.5);
  const tower = recipe.tower ?? true;
  const colors = new Set((places ?? [{ item: pose.item }]).flatMap(({ item }) => items[item].tints)).size;

  const holes = !places && report && !busy ? report.holes : null;
  const pieces = places && layout.result?.of === plate ? layout.result.pieces : null;
  const bands = places && !shared.stale && tower ? (shared.result?.bands ?? null) : null;
  const make = useCallback(() => {
    if (places) {
      if (!pieces) return null;
      const made = new Map(pieces.map(({ item, shown: one }) => [item, paintedMesh(one, hexes)]));
      const scene = new Group();
      for (const { item, x, y } of places) {
        // Peças iguais usam a mesma malha.
        const copy = made.get(item)!.clone();
        copy.position.set(x, y, 0);
        scene.add(copy);
      }
      const at = plates[plate!].tower;
      if (bands?.length && at) scene.add(towerMesh(bands, layer, 24, at, hexes));
      const bed = opened.recipe?.bed ?? 256;
      scene.add(bedMesh(bed));
      scene.position.set(-bed / 2, -bed / 2, 0);
      return standing(scene);
    }
    if (!shown) return null;
    const mine = paintedMesh(shown, hexes);
    return holes?.length ? standing(mine, edgeLines(holes, "#ff5d6c")) : standing(mine);
  }, [places, pieces, bands, plates, plate, layer, opened, shown, hexes, holes]);

  const count = items.reduce((sum, item) => sum + item.count, 0);
  const whole = useWhole(mesh, wish, places ? 1 : pose.scale, plates.length || count);
  const item = items[pose.item];
  const name = places ? `${titleOf(file!)}, placa ${plate! + 1}` : items.length > 1 ? item.name : titleOf(file!);
  const send = (path: string) => {
    if (!cost) return;
    // O fatiador mediu o arquivo inteiro: vale quando é a peça toda que está sendo cotada, do jeito que veio.
    const exact = sliced && (count === 1 || (places && plates.length === 1)) && pose.scale === 1 && !Object.keys(change).length;
    const priced: PricedPiece = { name, grams: exact ? sliced.grams : cost.grams, hours: exact ? sliced.seconds / 3600 : cost.hours, pieces: places?.length ?? 1 };
    navigate(path, { state: { piece: priced } });
  };
  // Um rolo é de uma cor: o que importa é o filamento mais usado.
  const roll = () => {
    const most = Math.max(...cost!.shares.map((share) => share.piece + share.support + share.purge + share.tower));
    navigate("/oficina/quanto-resta", { state: { piece: { name, grams: most, hours: cost!.hours } } });
  };
  const machines = report ? MACHINES.map((machine) => ({ ...machine, ...fitOf(report.size, machine.bed) })) : [];
  const several = cost !== null && cost.shares.length > 1;

  return (
    <div className="tool-two">
      <div className="tool-form">
        <Part title="O arquivo">
          <MeshSwap mesh={mesh} />
          <MeshList mesh={mesh} plate={plate} onPlate={setPlate} />
          {!places && <PoseFields mesh={mesh} />}
        </Part>
        <Part title="Para a conta">
          {!told && <MaterialSelect value={material} onChange={setMaterial} />}
          <MmSlider label="Preenchimento" unit="%" value={Math.round(infill * 100)} range={[0, 100, 1]} onChange={(percent) => setChange({ ...change, infill: percent / 100 })} />
          <Check checked={support} onChange={(on) => setChange({ ...change, support: on })}>
            Com suporte
          </Check>
          {colors > 1 && (
            <Check checked={tower} onChange={(on) => setChange({ ...change, tower: on })}>
              Com torre de limpeza
            </Check>
          )}
          {opened.recipe && (
            <p className="st-muted">
              Do arquivo: {[opened.recipe.printer, `camada de ${plain(layer, 2)} mm`, `${plain(recipe.walls ?? 2)} paredes`].filter(Boolean).join(", ")}.
              {Object.keys(change).length > 0 && (
                <button type="button" className="wb-link" onClick={() => setChange({})}>
                  Voltar ao que veio nele
                </button>
              )}
            </p>
          )}
        </Part>
        <div className="wb-row">
          <button type="button" className="key" disabled={!cost || busy} onClick={() => send("/oficina/quanto-cobrar")}>
            Quanto cobrar
          </button>
          <button type="button" className="key-line" disabled={!cost || busy} title={several ? "Confere o filamento mais usado" : undefined} onClick={roll}>
            O rolo dá?
          </button>
          <button type="button" className="key-line" onClick={() => navigate("/oficina/cortar", { state: { file } })}>
            Cortar
          </button>
          {opened.items.some(({ tints }) => tints.length > 1) && (
            <button type="button" className="key-line" onClick={() => navigate("/oficina/separar-cores", { state: { file } })}>
              Separar por cor
            </button>
          )}
        </div>
      </div>
      <div className="wb-result">
        <Stage3D
          make={(places ? pieces : solid) ? make : null}
          view={`${file!.name}|${file!.lastModified}|${places ? `placa ${plate}` : pose.item}`}
          label={`Prévia 3D de ${name}`}
          elevation={places ? 0.75 : undefined}
          azimuth={places ? 0.25 : undefined}
          close={places ? 0.72 : undefined}
          busy={(places ? !pieces : !fresh) ? "Montando a peça…" : busy ? "Medindo…" : null}
        />
        {cost && report && (
          <>
            <Figures
              busy={busy}
              lines={[
                places ? { label: "Peças", value: plain(places.length), note: `Mesa de ${plain(opened.recipe?.bed ?? 256)} mm` } : { label: "Tamanho, em mm", value: mm(report.size).replace(" mm", "") },
                { label: "Peso", value: grams(cost.grams), note: places && places.length > 1 ? `${grams(cost.grams / places.length)} por peça` : `${plain(metresOf(cost.grams, filaments[0].kind || "PLA"), 1)} m de filamento` },
                { label: "Tempo", value: duration(cost.hours), note: places && places.length > 1 ? `${duration(cost.hours / places.length)} por peça` : `Camada de ${plain(layer, 2)} mm` },
                ...(cost.changes ? [{ label: "Trocas de cor", value: plain(cost.changes), note: `${duration(cost.changing)} só trocando` }] : []),
                ...(whole ? [{ label: "O arquivo todo", value: grams(whole.grams), note: `${duration(whole.hours)}, ${plates.length ? (plates.length === 1 ? "1 placa" : `${plates.length} placas`) : "uma peça de cada vez"}` }] : []),
                ...(sliced ? [{ label: "No fatiador", value: grams(sliced.grams), note: `${duration(sliced.seconds / 3600)} em ${sliced.plates === 1 ? "1 placa" : `${sliced.plates} placas`}` }] : []),
              ]}
            />
            <Spend cost={cost} filaments={filaments} busy={busy} />
            {!places && (
              <ul className="wb-checks">
                {cost.changes > 0 && (
                  <li>
                    <b>Trocas</b>
                    <span>A conta é da peça sozinha na mesa. Com mais iguais na mesma placa as trocas não aumentam, e a purga se divide entre elas.</span>
                  </li>
                )}
                <li className={report.mouths ? "bad" : ""}>
                  <b>Malha</b>
                  <span>
                    {report.mouths
                      ? `${report.mouths === 1 ? "Tem 1 abertura, marcada" : `Tem ${plain(report.mouths)} aberturas, marcadas`} em vermelho na peça. O fatiador costuma fechar buraco pequeno sozinho; os grandes podem sumir com parede. No Bambu Studio, clique na peça com o botão direito e use Consertar modelo.`
                      : `Fechada, sem buraco. ${plain(report.triangles)} triângulos.`}
                  </span>
                </li>
                <li className={needsSupport && !support ? "bad" : ""}>
                  <b>Suporte</b>
                  <span>
                    {!needsSupport
                      ? "Nesta posição quase nada fica no ar. Deve sair sem suporte."
                      : support
                        ? `Há ${plain(report.overhang, 1)} cm² no ar, a mais de 45 graus. O suporte está ligado e já entra na conta.`
                        : `Há ${plain(report.overhang, 1)} cm² no ar, a mais de 45 graus. Ligue o suporte ou vire a peça: esta medida muda na hora.`}
                  </span>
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
            )}
            <p className="st-muted">
              Peso e tempo são estimativas. Em placas já fatiadas no Bambu Studio, o peso ficou em média a 5% do dele, e o tempo, a 12%.
              Peça de poucos gramas e suporte pintado à mão erram mais.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

export default function ToolXrayPage() {
  const mesh = useMeshFile();
  return (
    <ToolFrame title="Raio-x do arquivo" lead="Baixou um modelo? Veja as cores, o peso, o tempo, a purga e os defeitos antes de abrir o fatiador.">
      {/* Arquivo novo, ajustes novos. */}
      {mesh.opened ? <Reading key={`${mesh.file!.name}|${mesh.file!.lastModified}|${mesh.file!.size}`} mesh={mesh} /> : <MeshDrop mesh={mesh} art="raio-x" title="Solte o arquivo aqui ou clique para escolher" />}
    </ToolFrame>
  );
}
