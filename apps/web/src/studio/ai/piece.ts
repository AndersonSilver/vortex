/** A peça pronta: a cena para o palco, as medidas e o arquivo de imprimir. A malha é trabalhada num worker. */
import { Box3, BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardMaterial, Vector3, type Object3D, type Texture } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { useEffect, useState } from "react";
import type { AiCreationDTO } from "@vortex/shared";
import { MATERIALS, type MaterialKey } from "../../lib/bambu-project";
import { MeshDesk, type Opened, type Pose } from "../workshop/mesh-desk";
import { densityOf, flowOf, type Filament } from "../workshop/recipe";
import type { PartView } from "../workshop/mesh-parts";
import { fetchPainting, fetchPiece } from "./data";

/** Lado maior da peça no palco, na medida do motor. */
const ON_STAGE = 3;

const partsOf = (views: PartView[]): Group => {
  const scene = new Group();
  views.forEach(({ points, normals, faces }, part) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(points, 3));
    geometry.setAttribute("normal", new BufferAttribute(normals, 3));
    geometry.setIndex(new BufferAttribute(faces, 1));
    const mesh = new Mesh(geometry, new MeshStandardMaterial());
    mesh.userData.part = part;
    scene.add(mesh);
  });
  return scene;
};
/** Põe no tamanho do palco, com a base na mesa e o meio no centro. */
export function seat(scene: Object3D, box: Box3) {
  const size = box.getSize(new Vector3());
  const scale = ON_STAGE / Math.max(size.x, size.y, size.z, 1e-6);
  const middle = box.getCenter(new Vector3());
  scene.scale.multiplyScalar(scale);
  scene.position.set(-middle.x * scale, -box.min.y * scale, -middle.z * scale);
}
/** De que parte é este pedaço da cena. */
export function partAt(object: Object3D | null): number | null {
  for (let node = object; node; node = node.parent) if (node.userData.part !== undefined) return node.userData.part as number;
  return null;
}
/** Monta a cena, com a base na mesa e o meio no centro: do arquivo ou, na peça dividida, das partes dela. */
export async function sceneOf(source: ArrayBuffer | PartView[]): Promise<Group> {
  const scene = Array.isArray(source) ? partsOf(source) : (await new GLTFLoader().parseAsync(source.slice(0), "")).scene;
  seat(scene, new Box3().setFromObject(scene));
  scene.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const own = [object.material].flat()[0] as MeshStandardMaterial;
    const skin: Texture | null = own.map ?? null;
    const material = new MeshStandardMaterial({ roughness: 0.55 });
    material.userData.skin = skin;
    // O motor descarta o material; a imagem vai junto.
    material.addEventListener("dispose", () => skin?.dispose());
    object.material = material;
    if (!object.geometry.hasAttribute("normal")) object.geometry.computeVertexNormals();
  });
  const group = new Group();
  group.add(scene);
  return group;
}
/** A peça do arquivo. A pintura, quando há, é a segunda da cena, por cima dela. */
const bodyOf = (group: Group) => group.children[0];
/** Mostra a peça pintada no lugar da outra. */
export function unveil(group: Group, easel: Group, painted: boolean) {
  const body = bodyOf(group);
  if (easel.parent !== group) group.add(easel);
  body.visible = !painted;
  easel.visible = painted;
  // Escondida, a malha inteira não precisa ser procurada a cada movimento do mouse.
  body.traverse((object) => {
    if (object instanceof Mesh) object.raycast = painted ? () => {} : Mesh.prototype.raycast;
  });
}
/** Com a textura, ou na cor do filamento, que é como ela sai da impressora. Na peça dividida, `paint` tem a cor de cada parte. */
export function dress(group: Group, paint: string[], textured: boolean) {
  bodyOf(group).traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const material = object.material as MeshStandardMaterial;
    const map = textured ? (material.userData.skin as Texture | null) : null;
    if (material.map !== map) material.needsUpdate = true;
    material.map = map;
    material.color.set(map ? "#ffffff" : (paint[object.userData.part ?? 0] ?? paint[0]));
  });
}
/** Acende uma parte, para a pessoa ver qual escolheu. `strength` de 0 a 1. */
export function light(group: Group, part: number | null, strength: number) {
  bodyOf(group).traverse((object) => {
    if (object instanceof Mesh) (object.material as MeshStandardMaterial).emissive.set("#a98bff").multiplyScalar(object.userData.part === part ? strength * 0.7 : 0);
  });
}
/** Quanto cada parte se afasta do meio da peça, em relação à distância em que já está dele. */
const AWAY = 0.5;
/** Afasta as partes umas das outras. `share`: 0 é a peça montada, 1 é tudo separado. A de baixo não sai da mesa. */
export function spread(group: Group, share: number) {
  for (const root of group.children) spreadIn(root, share);
}
function spreadIn(root: Object3D, share: number) {
  const meshes: Object3D[] = [];
  root.traverse((object) => object.userData.part !== undefined && meshes.push(object));
  if (!meshes.length) return;
  const boxOf = ({ geometry }: Mesh) => (geometry.boundingBox ?? (geometry.computeBoundingBox(), geometry.boundingBox))!;
  const boxes = meshes.map((object) => (object.userData.box as Box3 | undefined) ?? boxOf(object as Mesh));
  const whole = boxes.reduce((sum, box) => sum.union(box), new Box3()).getCenter(new Vector3());
  const ways = boxes.map((box) => box.getCenter(new Vector3()).sub(whole).multiplyScalar(AWAY));
  const drop = Math.min(...boxes.map((box, i) => box.min.y + ways[i].y)) - Math.min(...boxes.map(({ min }) => min.y));
  meshes.forEach((mesh, i) => mesh.position.copy(ways[i]).setY(ways[i].y - drop).multiplyScalar(share));
}

// ---- Medidas e arquivo ----

/** A cor e o tamanho que a pessoa escolheu para esta peça, guardados neste navegador. */
export interface Look {
  color: string;
  /** Altura em mm. `null`: ainda não mexeu. */
  tall: number | null;
  /** Na peça dividida, as partes que têm cor diferente da geral. */
  parts: Record<number, string>;
  /** As partes vão soltas para a mesa, em vez de a peça montada. */
  loose: boolean;
}
export const COLORS: [string, string][] = [
  ["#8F7BE0", "Lilás"],
  ["#F4F1EA", "Branco"],
  ["#2B2A33", "Preto"],
  ["#9AA0AB", "Cinza"],
  ["#C98A5E", "Madeira"],
  ["#D9483B", "Vermelho"],
  ["#2F6FDB", "Azul"],
  ["#3E9B5F", "Verde"],
  ["#F2B632", "Amarelo"],
];
/** Quantos filamentos cabem num arquivo: os que um AMS carrega. */
export const MOST_COLORS = 4;
/** A cor de cada parte. A peça inteira é uma parte só. */
export const paintOf = ({ color, parts }: Look, count: number): string[] => Array.from({ length: count }, (_, part) => parts[part] ?? color);

const lookKey = (id: string) => `vortex-ia:${id}`;
export function readLook(id: string): Look {
  try {
    const { color, tall, parts, loose } = JSON.parse(localStorage.getItem(lookKey(id)) ?? "null") as Look;
    const known = (hex: unknown): hex is string => COLORS.some(([one]) => one === hex);
    return {
      color: known(color) ? color : COLORS[0][0],
      tall: Number.isFinite(tall) ? tall : null,
      parts: Object.fromEntries(Object.entries(parts ?? {}).filter(([, hex]) => known(hex))),
      loose: loose === true,
    };
  } catch {
    return { color: COLORS[0][0], tall: null, parts: {}, loose: false };
  }
}
export function keepLook(id: string, look: Look) {
  try {
    localStorage.setItem(lookKey(id), JSON.stringify(look));
  } catch {
    // Sem espaço no navegador: vale só enquanto a tela está aberta.
  }
}

/** Com quanto a peça nasce, e até onde cresce: a mesa maior tem 256 mm, e a borda não é usada. */
const FIRST = 100;
const LARGEST = 240;
const SMALLEST = 15;
const longest = (size: number[]) => Math.max(...size);
/** De que altura a que altura o lado maior fica entre os limites. */
export const tallRange = (size: number[]): [number, number] => [Math.ceil((SMALLEST * size[2]) / longest(size)), Math.floor((LARGEST * size[2]) / longest(size))].map((value) => Math.max(1, value)) as [number, number];
export const tallOf = (size: number[], { tall }: Look) => {
  const [low, high] = tallRange(size);
  return Math.min(high, Math.max(low, tall ?? Math.round((FIRST * size[2]) / longest(size))));
};
export const poseFor = ({ items: [{ size }] }: Opened, look: Look): Pose => ({ item: 0, turns: [], scale: tallOf(size, look) / size[2] });
/** A menor mesa em que ela cabe. */
const bedFor = (size: number[], scale: number) => (longest(size.slice(0, 2)) * scale <= 170 && size[2] * scale <= 175 ? 180 : 256);

const filamentOf = (color: string, material: MaterialKey): Filament => {
  const kind = MATERIALS[material].type;
  return { hex: color, kind, density: densityOf(kind), flow: flowOf(kind) };
};
export interface Facts {
  grams: number;
  hours: number;
  /** Trocas de filamento. */
  changes: number;
  /** Bocas abertas na malha. */
  mouths: number;
  /** cm² que ficam no ar. */
  overhang: number;
}
/** Os filamentos que o arquivo usa, sem repetir, e qual deles vai em cada parte. */
const spoolsOf = (look: Look, count: number) => {
  const paint = paintOf(look, count);
  const colors = [...new Set(paint)];
  return { colors, tints: paint.map((hex) => colors.indexOf(hex)) };
};
/** `inks`: os filamentos da pintura que está valendo no worker. Sem ela, a cor é a de `look`. */
export async function measure(desk: MeshDesk, { opened, parts }: Ready, look: Look, material: MaterialKey, inks: string[] | null): Promise<Facts> {
  if (inks) return desk.ask("inkMeasure", { pose: poseFor(opened, look), loose: look.loose, filaments: inks.map((color) => filamentOf(color, material)), recipe: {} });
  if (parts) {
    const { colors, tints } = spoolsOf(look, parts.length);
    const cost = await desk.ask("partsMeasure", { pose: poseFor(opened, look), tints, loose: look.loose, filaments: colors.map((color) => filamentOf(color, material)), recipe: {} });
    return { ...cost, mouths: parts.reduce((sum, { mouths }) => sum + mouths, 0) };
  }
  const { report, cost } = await desk.ask("measure", { pose: poseFor(opened, look), filaments: [filamentOf(look.color, material)], recipe: {} });
  return { grams: cost.grams, hours: cost.hours, changes: cost.changes, mouths: report.mouths, overhang: report.overhang };
}
/** Área no ar a partir da qual o arquivo já sai pedindo suporte. */
const NEEDS_SUPPORT = 1;
export const needsSupport = ({ overhang }: Facts) => overhang > NEEDS_SUPPORT;

/** O que o arquivo precisa: as medidas da peça e, se ela veio dividida, as partes. */
export interface Ready {
  opened: Opened;
  parts: PartView[] | null;
}
async function openPiece(desk: MeshDesk, bytes: ArrayBuffer, divided: boolean): Promise<Ready> {
  const opened = await desk.ask("open", { name: "peca.glb", bytes: bytes.slice(0) });
  return { opened, parts: divided ? await desk.ask("parts", { item: 0 }) : null };
}

export interface Printed {
  file: Blob;
  /** Partes que não viraram sólidos separados: vão inteiras, com a cor marcada na superfície. */
  fused: number;
}
/** O .3mf: em uma cor, com um filamento para cada parte ou com um corpo fechado para cada cor da pintura. Suporte em árvore, que sai fácil e gasta menos, só quando a forma pede. */
export async function printFile(desk: MeshDesk, ready: Ready, title: string, look: Look, material: MaterialKey, inks: string[] | null): Promise<Printed> {
  const { opened, parts } = ready;
  const pose = poseFor(opened, look);
  const facts = await measure(desk, ready, look, material, inks);
  const order = { title, pose, bed: bedFor(opened.items[0].size, pose.scale), material, process: needsSupport(facts) ? { enable_support: "1", support_type: "tree(auto)" } : ({} as Record<string, string>) };
  const blobOf = (bytes: Uint8Array) => new Blob([bytes as BlobPart], { type: "model/3mf" });
  if (inks) {
    const { bytes, fused } = await desk.ask("inkWrite", { ...order, loose: look.loose });
    return { file: blobOf(bytes), fused };
  }
  const { bytes } = parts
    ? await desk.ask("partsWrite", { ...order, ...spoolsOf(look, parts.length), loose: look.loose })
    : await desk.ask("paintWrite", { ...order, colors: [look.color], base: 0, tints: [], marks: new Map() });
  return { file: blobOf(bytes), fused: 0 };
}

/** O arquivo de uma peça que não está no palco. */
export async function fileOf(creation: AiCreationDTO, material: MaterialKey): Promise<Printed> {
  const desk = new MeshDesk();
  try {
    const [bytes, painting] = await Promise.all([fetchPiece(creation.id), creation.painting && fetchPainting(creation.id, creation.painting)]);
    const ready = await openPiece(desk, bytes, creation.parts);
    const ink = painting ? await desk.ask("inkOpen", { bytes: new Uint8Array(painting), divided: creation.parts }) : null;
    return await printFile(desk, ready, creation.title, readLook(creation.id), material, ink && ink.hexes);
  } finally {
    desk.close();
  }
}

export interface Piece {
  id: string;
  bytes: ArrayBuffer;
  /** O arquivo inteiro tem de ser lido antes de ela aparecer: é das partes que a cena é feita. */
  divided: boolean;
  /** As medidas chegam um pouco depois da cena. */
  ready: Ready | null;
}
/** Traz a peça do servidor e a abre no worker. */
export function usePiece(desk: MeshDesk, id: string | null, divided: boolean): { piece: Piece | null; problem: string | null } {
  const [state, setState] = useState<{ id: string; piece: Piece | null; problem: string | null } | null>(null);
  useEffect(() => {
    if (!id) return;
    const stop = new AbortController();
    fetchPiece(id, stop.signal)
      .then(async (bytes) => {
        if (stop.signal.aborted) return;
        setState({ id, piece: { id, bytes, divided, ready: null }, problem: null });
        const ready = await openPiece(desk, bytes, divided);
        if (!stop.signal.aborted) setState({ id, piece: { id, bytes, divided, ready }, problem: null });
      })
      .catch((error: Error) => !stop.signal.aborted && setState((now) => ({ id, piece: now?.id === id ? now.piece : null, problem: "isAxiosError" in error ? "Não consegui trazer a peça. Veja a sua conexão e abra de novo." : error.message })));
    return () => stop.abort();
  }, [desk, id, divided]);
  return state && state.id === id ? state : { piece: null, problem: null };
}
