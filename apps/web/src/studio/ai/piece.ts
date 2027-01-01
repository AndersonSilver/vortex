/** A peça pronta: a cena para o palco, as medidas e o arquivo de imprimir. A malha é trabalhada num worker. */
import { Box3, BufferAttribute, BufferGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Points, PointsMaterial, Quaternion, SRGBColorSpace, Vector3, type Object3D, type Texture } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { useEffect, useState } from "react";
import type { AiCreationDTO } from "@vortex/shared";
import { MATERIALS, type MaterialKey } from "../../lib/bambu-project";
import { MeshDesk, type Bench, type Opened, type Pose, type Span } from "../workshop/mesh-desk";
import type { Walls, Way } from "../workshop/mesh-stand";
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
  // Por fora, o giro na mesa; por dentro, como ela foi virada.
  return new Group().add(new Group().add(new Group().add(scene)));
}
const spinOf = (group: Group) => group.children[0];
export const tiltOf = (group: Group) => spinOf(group).children[0];
/** A peça do arquivo. A pintura, quando há, é a segunda da cena, por cima dela. */
const bodyOf = (group: Group) => tiltOf(group).children[0];
/** Mostra a peça pintada no lugar da outra. */
export function unveil(group: Group, easel: Group, painted: boolean) {
  const body = bodyOf(group);
  if (easel.parent !== tiltOf(group)) tiltOf(group).add(easel);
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
  // Para que lado, na peça, fica o alto do palco.
  const up = new Vector3(0, 1, 0).applyQuaternion(tiltOf(group).quaternion.clone().invert());
  for (const root of tiltOf(group).children) spreadIn(root, share, up);
}
function spreadIn(root: Object3D, share: number, up: Vector3) {
  const meshes: Object3D[] = [];
  root.traverse((object) => object.userData.part !== undefined && meshes.push(object));
  if (!meshes.length) return;
  const boxOf = ({ geometry }: Mesh) => (geometry.boundingBox ?? (geometry.computeBoundingBox(), geometry.boundingBox))!;
  const boxes = meshes.map((object) => (object.userData.box as Box3 | undefined) ?? boxOf(object as Mesh));
  const whole = boxes.reduce((sum, box) => sum.union(box), new Box3()).getCenter(new Vector3());
  const ways = boxes.map((box) => box.getCenter(new Vector3()).sub(whole).multiplyScalar(AWAY));
  const lows = boxes.map((box) => {
    const half = box.getSize(new Vector3()).multiplyScalar(0.5);
    return box.getCenter(new Vector3()).dot(up) - half.x * Math.abs(up.x) - half.y * Math.abs(up.y) - half.z * Math.abs(up.z);
  });
  const drop = Math.min(...lows.map((low, i) => low + ways[i].dot(up))) - Math.min(...lows);
  meshes.forEach((mesh, i) => mesh.position.copy(ways[i]).addScaledVector(up, -drop).multiplyScalar(share));
}

// ---- Posição na mesa ----

/** Como a peça fica no palco. */
export interface Posture {
  tilt: Quaternion;
  /** Giro em volta da altura, em radianos. */
  spin: number;
  /** Onde fica o meio da peça virada, para a base dela encostar no chão. */
  place: Vector3;
  /** Largura, altura e profundidade no palco, já sem o que a base plana tira. */
  size: Vector3;
  sunk: boolean;
  /** Quantas unidades do palco tem um mm da peça impressa. */
  unit: number;
}
/** Posiciona a peça, e diz ao motor de que tamanho ela ficou. */
export function posture(group: Group, { tilt, spin, place, size }: Pick<Posture, "tilt" | "spin" | "place" | "size">) {
  spinOf(group).rotation.y = spin;
  tiltOf(group).quaternion.copy(tilt);
  tiltOf(group).position.copy(place);
  const [cos, sin] = [Math.abs(Math.cos(spin)), Math.abs(Math.sin(spin))];
  const [x, z] = [(size.x * cos + size.z * sin) / 2, (size.x * sin + size.z * cos) / 2];
  group.userData.box = new Box3(new Vector3(-x, 0, -z), new Vector3(x, size.y, z));
}

const drawn = (side: number, draw: (pen: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = side;
  draw(canvas.getContext("2d")!);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
};
/** A mesa da impressora, com um quadrado a cada 10 mm. Mede 1 por mm. */
export function plateOf(bed: 180 | 256): Mesh {
  const px = 1536 / bed;
  const map = drawn(1536, (pen) => {
    pen.beginPath();
    pen.roundRect(4, 4, 1528, 1528, 6 * px);
    pen.fillStyle = "rgba(150, 125, 240, 0.1)";
    pen.fill();
    pen.clip();
    for (let mm = 10; mm < bed; mm += 10) {
      pen.fillStyle = mm % 50 ? "rgba(190, 175, 255, 0.13)" : "rgba(190, 175, 255, 0.3)";
      pen.fillRect(mm * px - 1, 0, 2, 1536);
      pen.fillRect(0, 1536 - mm * px - 1, 1536, 2);
    }
    pen.strokeStyle = "rgba(190, 175, 255, 0.6)";
    pen.lineWidth = 8;
    pen.stroke();
  });
  const material = new MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
  material.addEventListener("dispose", () => map.dispose());
  const plate = new Mesh(new PlaneGeometry(bed, bed), material);
  plate.rotation.x = -Math.PI / 2;
  plate.position.y = -0.014;
  plate.renderOrder = -1;
  plate.raycast = () => {};
  return plate;
}
/** Acende na peça os primeiros `count` pontos medidos. Entra dentro da peça virada, e acompanha ela. */
export function dotsOf({ items: [{ size }] }: Opened, { spots }: Walls, count: number): Points {
  const k = ON_STAGE / longest(size);
  const points = new Float32Array(count * 3);
  for (let i = 0; i < points.length; i += 3) points.set([spots[i] * k, spots[i + 2] * k, -spots[i + 1] * k], i);
  const geometry = new BufferGeometry().setAttribute("position", new BufferAttribute(points, 3));
  const map = drawn(32, (pen) => {
    pen.arc(16, 16, 15, 0, Math.PI * 2);
    pen.fillStyle = "#fff";
    pen.fill();
  });
  const material = new PointsMaterial({ color: "#ff5a45", size: 0.045, map, alphaTest: 0.5, toneMapped: false });
  const dots = new Points(geometry, material);
  dots.raycast = () => {};
  dots.addEventListener("removed", () => [geometry, material, map].forEach((own) => own.dispose()));
  return dots;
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
  /** Como foi virada, em quatérnio, com a altura do palco em y. `null`: em pé, como veio. */
  way: Way | null;
  /** Giro em volta da altura, em graus. */
  spin: number;
  /** Quanto a base plana corta embaixo, em mm. */
  flat: number;
}
/** Como a peça vem: em pé, sem giro e com a base do jeito que é. */
export const UPRIGHT = { way: null, spin: 0, flat: 0 } satisfies Partial<Look>;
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
    const { color, tall, parts, loose, way, spin, flat } = JSON.parse(localStorage.getItem(lookKey(id)) ?? "null") as Look;
    const known = (hex: unknown): hex is string => COLORS.some(([one]) => one === hex);
    const turned = Array.isArray(way) && way.length === 4 && Math.abs(Math.hypot(...way) - 1) < 0.01;
    return {
      color: known(color) ? color : COLORS[0][0],
      tall: Number.isFinite(tall) ? tall : null,
      parts: Object.fromEntries(Object.entries(parts ?? {}).filter(([, hex]) => known(hex))),
      loose: loose === true,
      way: turned ? way : null,
      spin: Number.isFinite(spin) ? spin : 0,
      flat: Number.isFinite(flat) && flat > 0 ? flat : 0,
    };
  } catch {
    return { color: COLORS[0][0], tall: null, parts: {}, loose: false, ...UPRIGHT };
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
/** O giro do palco escrito nos eixos do arquivo, onde a altura é z. */
const inFile = ({ x, y, z, w }: Quaternion): Way => [x, -z, y, w];
const UP = new Vector3(0, 1, 0);
export const tiltFor = ({ way }: Pick<Look, "way">) => (way ? new Quaternion(...way).normalize() : new Quaternion());
const turnFor = (look: Look) => new Quaternion().setFromAxisAngle(UP, (look.spin * Math.PI) / 180).multiply(tiltFor(look));
/** Vira a peça para que o lado que olha para `out`, no palco, encoste na mesa. */
export const layOn = (look: Look, out: Vector3): Way => new Quaternion().setFromUnitVectors(out.clone().normalize(), new Vector3(0, -1, 0)).multiply(turnFor(look)).normalize().toArray() as Way;
export const poseFor = ({ items: [{ size }] }: Opened, look: Look): Pose => ({
  item: 0,
  turns: [],
  scale: tallOf(size, look) / size[2],
  way: look.way || look.spin ? inFile(turnFor(look)) : undefined,
  flat: look.flat || undefined,
});
const sidesOf = ({ min, max }: Span) => max.map((value, k) => value - min[k]);

/** Até onde a peça vai, no tamanho do arquivo: virada como está e, além disso, girada na mesa. */
export interface Stance {
  tilted: Span;
  onBed: Span;
}
const standing = (size: number[]): Span => ({ min: [-size[0] / 2, -size[1] / 2, 0], max: [size[0] / 2, size[1] / 2, size[2]] });
async function stanceOf(desk: MeshDesk, { items: [{ size }] }: Opened, look: Look): Promise<Stance> {
  if (!look.way && !look.spin) return { tilted: standing(size), onBed: standing(size) };
  const [tilted, onBed] = await desk.ask("stance", { ways: [inFile(tiltFor(look)), inFile(turnFor(look))] });
  return { tilted, onBed };
}
/** Largura, profundidade e altura em mm, como sai da impressora. Sem o giro: ele não muda a peça, só o lugar que ela toma. */
export function sizeOf({ items: [{ size }] }: Opened, { tilted }: Stance, look: Look): [number, number, number] {
  const scale = tallOf(size, look) / size[2];
  const [wide, deep, high] = sidesOf(tilted).map((side) => side * scale);
  return [wide, deep, Math.max(0, high - look.flat)];
}
/** A menor mesa em que ela cabe, ou `null` quando não cabe em nenhuma. */
export function bedOf({ items: [{ size }] }: Opened, { onBed }: Stance, look: Look): 180 | 256 | null {
  const scale = tallOf(size, look) / size[2];
  const [wide, deep, high] = sidesOf(onBed).map((side) => side * scale);
  const tall = high - look.flat;
  return Math.max(wide, deep) <= 170 && tall <= 175 ? 180 : Math.max(wide, deep) <= 246 && tall <= 250 ? 256 : null;
}
export function postureOf({ items: [{ size }] }: Opened, { tilted: { min, max } }: Stance, look: Look): Posture {
  const k = ON_STAGE / longest(size);
  const unit = (k * size[2]) / tallOf(size, look);
  const cut = look.flat * unit;
  return {
    tilt: tiltFor(look),
    spin: (look.spin * Math.PI) / 180,
    place: new Vector3((-(min[0] + max[0]) / 2) * k, -min[2] * k - cut, ((min[1] + max[1]) / 2) * k),
    size: new Vector3((max[0] - min[0]) * k, Math.max(0.01, (max[2] - min[2]) * k - cut), (max[1] - min[1]) * k),
    sunk: look.flat > 0,
    unit,
  };
}
export const moved = ({ way, spin, flat }: Look) => !!way || spin !== 0 || flat > 0;
const sameWay = (a: Way | null, b: Way | null) => a?.join() === b?.join();

/** A medida da peça na posição escolhida. Enquanto a de outra posição não chega, `null`. */
export function useStance(desk: MeshDesk, ready: Ready | null, look: Look): Stance | null {
  const [state, setState] = useState<{ ready: Ready; way: Way | null; stance: Stance } | null>(null);
  const { way, spin } = look;
  const known = !!state && state.ready === ready && sameWay(state.way, way);
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    const ask = () =>
      stanceOf(desk, ready.opened, look).then(
        (stance) => alive && setState({ ready, way, stance }),
        () => {},
      );
    // O giro só muda o lugar que ela toma na mesa: a conta espera a mão parar.
    const timer = window.setTimeout(ask, known ? 90 : 0);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desk, ready, way?.join(), spin]);
  return known ? state.stance : null;
}

const filamentOf = (color: string, material: MaterialKey): Filament => {
  const kind = MATERIALS[material].type;
  return { hex: color, kind, density: densityOf(kind), flow: flowOf(kind) };
};
/** Os filamentos que o arquivo usa, sem repetir, e qual deles vai em cada parte. */
const spoolsOf = (look: Look, count: number) => {
  const paint = paintOf(look, count);
  const colors = [...new Set(paint)];
  return { colors, tints: paint.map((hex) => colors.indexOf(hex)) };
};
/** `inks`: os filamentos da pintura que está valendo no worker. Sem ela, a cor é a de `look`. */
export function measure(desk: MeshDesk, { opened, parts }: Ready, look: Look, material: MaterialKey, inks: string[] | null): Promise<Bench> {
  const pose = poseFor(opened, look);
  if (inks) return desk.ask("inkMeasure", { pose, loose: look.loose, filaments: inks.map((color) => filamentOf(color, material)), recipe: {} });
  const { colors, tints } = spoolsOf(look, parts?.length ?? 1);
  return desk.ask("partsMeasure", { pose, divided: !!parts, tints, loose: look.loose && !!parts, filaments: colors.map((color) => filamentOf(color, material)), recipe: {} });
}
/** Área no ar a partir da qual o arquivo já sai pedindo suporte. */
const NEEDS_SUPPORT = 1;
export const needsSupport = ({ overhang }: Bench) => overhang > NEEDS_SUPPORT;

// ---- Dá para imprimir? ----

/** O fio que sai do bico de 0,4 mm. Parede mais fina que um fio some ao fatiar; com menos de dois, sai numa passada só. */
const LINE = 0.4;
/** Parte da superfície a partir da qual a parede fina conta. Menos que isso é ponta ou quina. */
const GONE_SHARE = 0.002;
const WEAK_SHARE = 0.005;
/** Quantas vezes mais alta que o lado do apoio a peça pode ser sem risco de soltar da mesa. */
const TIPPY = 8;

export interface Verdict {
  /** `gone`: a parede some. `weak`: quebra fácil. */
  walls: "gone" | "weak" | null;
  /** A mais fina que conta, em mm. */
  thinnest: number | null;
  /** Quantos pontos medidos estão na parede fina: os primeiros da lista. */
  thin: number;
  /** A altura em que as paredes ficam boas, na medida de `look.tall`. `null`: nem no maior tamanho. */
  grow: number | null;
  bed: 180 | 256 | null;
  tippy: boolean;
}
export function judge(ready: Ready, stance: Stance, look: Look, { lean }: Bench, { thick, many }: Walls): Verdict {
  const { size } = ready.opened.items[0];
  const tall = tallOf(size, look);
  const scale = tall / size[2];
  const thinnerThan = (mm: number) => {
    let [low, high] = [0, thick.length];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (thick[middle] * scale < mm) low = middle + 1;
      else high = middle;
    }
    return low;
  };
  const at = (share: number) => thick[Math.min(thick.length - 1, Math.ceil(many * share))];
  const walls = thinnerThan(LINE * 0.98) > many * GONE_SHARE ? "gone" : thinnerThan(LINE * 1.96) > many * WEAK_SHARE ? "weak" : null;
  const share = walls === "gone" ? GONE_SHARE : WEAK_SHARE;
  const needed = Math.ceil(Math.max((LINE * 2) / at(WEAK_SHARE), LINE / at(GONE_SHARE)) * size[2]);
  return {
    walls,
    thinnest: walls && at(share) * scale,
    thin: thinnerThan(LINE * 1.96),
    grow: walls && needed > tall && needed <= tallRange(size)[1] ? needed : null,
    bed: bedOf(ready.opened, stance, look),
    tippy: lean > TIPPY,
  };
}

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
  const [facts, stance] = await Promise.all([measure(desk, ready, look, material, inks), stanceOf(desk, opened, look)]);
  const order = {
    title,
    pose: poseFor(opened, look),
    loose: look.loose && !!parts,
    bed: bedOf(opened, stance, look) ?? 256,
    material,
    process: needsSupport(facts) ? { enable_support: "1", support_type: "tree(auto)" } : ({} as Record<string, string>),
  };
  const { bytes, fused } = inks ? await desk.ask("inkWrite", order) : { ...(await desk.ask("partsWrite", { ...order, divided: !!parts, ...spoolsOf(look, parts?.length ?? 1) })), fused: 0 };
  return { file: new Blob([bytes as BlobPart], { type: "model/3mf" }), fused };
}

/** A espessura das paredes. Não depende do tamanho nem da posição: mede uma vez por peça, depois da primeira conta. */
export function useWalls(desk: MeshDesk, ready: Ready | null): Walls | null {
  const [state, setState] = useState<{ ready: Ready; walls: Walls } | null>(null);
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    const timer = window.setTimeout(
      () =>
        desk.ask("walls", { divided: !!ready.parts }).then(
          (walls) => alive && setState({ ready, walls }),
          () => {},
        ),
      400,
    );
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [desk, ready]);
  return state?.ready === ready ? (state?.walls ?? null) : null;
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
