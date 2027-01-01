/** A peça pronta: a cena para o palco, as medidas e o arquivo de imprimir. A malha é trabalhada num worker. */
import { Box3, Group, Mesh, MeshStandardMaterial, Vector3, type Texture } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { useEffect, useState } from "react";
import type { AiCreationDTO } from "@vortex/shared";
import { MATERIALS, type MaterialKey } from "../../lib/bambu-project";
import { MeshDesk, type Opened, type Pose } from "../workshop/mesh-desk";
import { densityOf, flowOf, type Filament } from "../workshop/recipe";
import { fetchPiece } from "./data";

/** Lado maior da peça no palco, na medida do motor. */
const ON_STAGE = 3;

/** Monta a cena, com a base na mesa e o meio no centro. */
export async function sceneOf(bytes: ArrayBuffer): Promise<Group> {
  const { scene } = await new GLTFLoader().parseAsync(bytes.slice(0), "");
  const box = new Box3().setFromObject(scene);
  const size = box.getSize(new Vector3());
  const scale = ON_STAGE / Math.max(size.x, size.y, size.z, 1e-6);
  const middle = box.getCenter(new Vector3());
  scene.scale.multiplyScalar(scale);
  scene.position.set(-middle.x * scale, -box.min.y * scale, -middle.z * scale);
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
/** Com a textura, ou na cor do filamento, que é como ela sai da impressora. */
export function dress(group: Group, color: string, textured: boolean) {
  group.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const material = object.material as MeshStandardMaterial;
    const map = textured ? (material.userData.skin as Texture | null) : null;
    if (material.map !== map) material.needsUpdate = true;
    material.map = map;
    material.color.set(map ? "#ffffff" : color);
  });
}

// ---- Medidas e arquivo ----

/** A cor e o tamanho que a pessoa escolheu para esta peça, guardados neste navegador. */
export interface Look {
  color: string;
  /** Altura em mm. `null`: ainda não mexeu. */
  tall: number | null;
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
const lookKey = (id: string) => `vortex-ia:${id}`;
export function readLook(id: string): Look {
  try {
    const { color, tall } = JSON.parse(localStorage.getItem(lookKey(id)) ?? "null") as Look;
    return { color: /^#[0-9a-f]{6}$/i.test(color) ? color : COLORS[0][0], tall: Number.isFinite(tall) ? tall : null };
  } catch {
    return { color: COLORS[0][0], tall: null };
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
  /** Bocas abertas na malha. */
  mouths: number;
  /** cm² que ficam no ar. */
  overhang: number;
}
export async function measure(desk: MeshDesk, opened: Opened, look: Look, material: MaterialKey): Promise<Facts> {
  const { report, cost } = await desk.ask("measure", { pose: poseFor(opened, look), filaments: [filamentOf(look.color, material)], recipe: {} });
  return { grams: cost.grams, hours: cost.hours, mouths: report.mouths, overhang: report.overhang };
}
/** Área no ar a partir da qual o arquivo já sai pedindo suporte. */
const NEEDS_SUPPORT = 1;
export const needsSupport = ({ overhang }: Facts) => overhang > NEEDS_SUPPORT;

export const openPiece = (desk: MeshDesk, bytes: ArrayBuffer) => desk.ask("open", { name: "peca.glb", bytes: bytes.slice(0) });

/** O .3mf em uma cor. Suporte em árvore, que sai fácil e gasta menos, só quando a forma pede. */
export async function printFile(desk: MeshDesk, opened: Opened, title: string, look: Look, material: MaterialKey): Promise<Blob> {
  const pose = poseFor(opened, look);
  const facts = await measure(desk, opened, look, material);
  const { bytes } = await desk.ask("paintWrite", {
    title,
    pose,
    colors: [look.color],
    base: 0,
    tints: [],
    marks: new Map(),
    bed: bedFor(opened.items[0].size, pose.scale),
    material,
    process: needsSupport(facts) ? { enable_support: "1", support_type: "tree(auto)" } : {},
  });
  return new Blob([bytes as BlobPart], { type: "model/3mf" });
}

/** O arquivo de uma peça que não está no palco. */
export async function fileOf(creation: AiCreationDTO, material: MaterialKey): Promise<Blob> {
  const desk = new MeshDesk();
  try {
    return await printFile(desk, await openPiece(desk, await fetchPiece(creation.id)), creation.title, readLook(creation.id), material);
  } finally {
    desk.close();
  }
}

export interface Piece {
  id: string;
  bytes: ArrayBuffer;
  /** As medidas chegam um pouco depois da cena. */
  opened: Opened | null;
}
/** Traz a peça do servidor e a abre no worker. */
export function usePiece(desk: MeshDesk, id: string | null): { piece: Piece | null; problem: string | null } {
  const [state, setState] = useState<{ id: string; piece: Piece | null; problem: string | null } | null>(null);
  useEffect(() => {
    if (!id) return;
    const stop = new AbortController();
    fetchPiece(id, stop.signal)
      .then(async (bytes) => {
        if (stop.signal.aborted) return;
        setState({ id, piece: { id, bytes, opened: null }, problem: null });
        const opened = await openPiece(desk, bytes);
        if (!stop.signal.aborted) setState({ id, piece: { id, bytes, opened }, problem: null });
      })
      .catch((error: Error) => !stop.signal.aborted && setState((now) => ({ id, piece: now?.id === id ? now.piece : null, problem: "isAxiosError" in error ? "Não consegui trazer a peça. Veja a sua conexão e abra de novo." : error.message })));
    return () => stop.abort();
  }, [desk, id]);
  return state && state.id === id ? state : { piece: null, problem: null };
}
