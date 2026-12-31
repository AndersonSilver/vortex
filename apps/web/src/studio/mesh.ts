/**
 * Transforma as fatias do modelo em malha: para a prévia (peça montada, em pé) e para o arquivo
 * de impressão (cada objeto na posição de imprimir, em fileiras).
 */
import { BufferAttribute, BufferGeometry, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Path, Shape, Vector2 } from "three";
import { packPlates, type MaterialKey, type Packing, type Size } from "../lib/bambu-project";
import { appendGeometry, build3mf, weld, type MfObject, type MfPart } from "../lib/three-mf";
import { intersect, offset, rect, union, type Point, type Poly, type Ring } from "./geometry";
import { footprint as areaOf } from "./model-kit";
import type { Thread } from "./model-kit";
import type { Shell } from "./mug";
import { hexOf, type Built, type Params, type Slab } from "./models";

/** A cena da prévia foi dimensionada para peças de poucas unidades; a peça em mm entra reduzida. */
export const PREVIEW_SCALE = 0.03;

/**
 * Tira os pontos que ficam no meio de um trecho reto. O three.js ignora esses pontos ao fechar
 * a tampa do sólido, mas não ao levantar as paredes; a tampa fica com uma aresta longa onde a
 * parede tem várias curtas, e o fatiador vê a malha aberta. Acontece em tudo que é feito de
 * quadradinhos, como QR code.
 */
function straighten(ring: Ring): Vector2[] {
  const points: Vector2[] = [];
  for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = ring[(i - 1 + ring.length) % ring.length];
    const [bx, by] = ring[i];
    const [cx, cy] = ring[(i + 1) % ring.length];
    if (Math.abs((bx - ax) * (cy - by) - (by - ay) * (cx - bx)) > 1e-7) points.push(new Vector2(bx, by));
  }
  return points;
}

function toShape(poly: Poly): Shape {
  const shape = new Shape(straighten(poly.outer));
  for (const hole of poly.holes) {
    const points = straighten(hole);
    if (points.length >= 3) shape.holes.push(new Path(points));
  }
  return shape;
}

/** Região extrudada de z0 a z1. */
function extrude(shapes: Shape | Shape[], slab: Slab): BufferGeometry {
  const geometry = new ExtrudeGeometry(shapes, { depth: slab.z1 - slab.z0, bevelEnabled: false, curveSegments: 1 });
  const [outside, inside] = [slab.taper ?? 1, slab.taperHoles ?? slab.taper ?? 1];
  if (outside !== 1 || inside !== 1) {
    const position = geometry.getAttribute("position");
    const half = (slab.z1 - slab.z0) / 2;
    const key = (x: number, y: number) => `${Math.fround(x)}|${Math.fround(y)}`;
    const holes = new Set([shapes].flat().flatMap((shape) => shape.holes.flatMap((hole) => hole.getPoints().map(({ x, y }) => key(x, y)))));
    for (let i = 0; i < position.count; i++) {
      if (position.getZ(i) <= half) continue;
      const [x, y] = [position.getX(i), position.getY(i)];
      const scale = holes.has(key(x, y)) ? inside : outside;
      position.setXY(i, x * scale, y * scale);
    }
    geometry.computeVertexNormals();
  }
  geometry.translate(0, 0, slab.z0);
  return geometry;
}

/**
 * Enrola uma malha soldada num cilindro em pé. Antes de curvar, divide toda aresta comprida no
 * sentido da volta, sempre no meio: os dois triângulos vizinhos dividem no mesmo ponto, então a
 * malha continua fechada. Sem dividir, um triângulo largo viraria uma corda por dentro da parede.
 */
function wrapAround(source: BufferGeometry, { radius, profile }: NonNullable<Slab["wrap"]>): BufferGeometry {
  const position = source.getAttribute("position");
  const points: [number, number, number][] = [];
  for (let i = 0; i < position.count; i++) points.push([position.getX(i), position.getY(i), position.getZ(i)]);
  let triangles = Array.from(source.index!.array);
  const longest = Math.min(2, radius * 0.08);
  for (let divided = true; divided; ) {
    divided = false;
    const middles = new Map<string, number>();
    const middle = (a: number, b: number): number => {
      // Numa parede curva na altura, a aresta em pé também precisa acompanhar.
      if (Math.abs(points[a][0] - points[b][0]) <= longest && (!profile || Math.abs(points[a][1] - points[b][1]) <= 5)) return -1;
      const key = a < b ? `${a}|${b}` : `${b}|${a}`;
      let index = middles.get(key);
      if (index === undefined) {
        index = points.length;
        points.push([0, 1, 2].map((axis) => (points[a][axis] + points[b][axis]) / 2) as [number, number, number]);
        middles.set(key, index);
      }
      return index;
    };
    const next: number[] = [];
    for (let i = 0; i < triangles.length; i += 3) {
      let [a, b, c] = [triangles[i], triangles[i + 1], triangles[i + 2]];
      let [ab, bc, ca] = [middle(a, b), middle(b, c), middle(c, a)];
      const count = [ab, bc, ca].filter((index) => index >= 0).length;
      if (count === 0) {
        next.push(a, b, c);
        continue;
      }
      divided = true;
      if (count === 3) {
        next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
        continue;
      }
      // Gira o triângulo até a aresta dividida (ou, com duas, a inteira) ficar na posição ca.
      while (count === 1 ? ca < 0 : ca >= 0) [a, b, c, ab, bc, ca] = [b, c, a, bc, ca, ab];
      if (count === 1) next.push(a, b, ca, b, c, ca);
      else next.push(ab, b, bc, a, ab, bc, a, bc, c);
    }
    triangles = next;
  }
  const out = new Float32Array(points.length * 3);
  points.forEach(([x, y, z], i) => {
    const angle = x / radius;
    const reach = (profile ? profile(y) : radius) + z;
    out.set([reach * Math.sin(angle), -reach * Math.cos(angle), y], i * 3);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(out, 3));
  geometry.setIndex(triangles);
  return geometry;
}

/**
 * Cilindro com rosca, de z0 a z1. É uma grade de ângulo por altura: em cada ponto o raio vem do
 * perfil do filete, que sobe em hélice. Nas pontas o filete some aos poucos, para a rosca
 * encontrar o começo sem travar.
 */
function threaded(thread: Thread, z0: number, z1: number): BufferGeometry {
  const { side, wall, low, high, pitch, starts } = thread;
  const around = 144;
  const rows = Math.max(8, Math.ceil((z1 - z0) / 0.25));
  const depth = high - low;
  const crest = Math.max(0.2, (pitch - depth * 2) / 2);
  const radiusAt = (angle: number, z: number) => {
    const turn = (starts * angle) / (Math.PI * 2) - z / pitch;
    const along = (turn - Math.floor(turn)) * pitch;
    // Subida, crista, descida e fundo, nessa ordem.
    const height = Math.min(depth, along, Math.max(0, depth * 2 + crest - along));
    const near = Math.min(z - z0, z1 - z);
    return side === "outer" ? low + Math.min(height, near) : Math.max(low + height, high - near);
  };
  const vertices: number[] = [];
  const triangles: number[] = [];
  const ring = (radius: (angle: number) => number, z: number): number => {
    const first = vertices.length / 3;
    for (let i = 0; i < around; i++) {
      const angle = (i / around) * Math.PI * 2;
      const r = radius(angle);
      vertices.push(Math.cos(angle) * r, Math.sin(angle) * r, z);
    }
    return first;
  };
  // Junta dois anéis; `flip` troca o lado para onde a face olha.
  const join = (a: number, b: number, flip: boolean) => {
    for (let i = 0; i < around; i++) {
      const j = (i + 1) % around;
      if (flip) triangles.push(a + i, b + i, a + j, a + j, b + i, b + j);
      else triangles.push(a + i, a + j, b + i, a + j, b + j, b + i);
    }
  };
  const rings: number[] = [];
  for (let k = 0; k <= rows; k++) {
    const z = z0 + ((z1 - z0) * k) / rows;
    rings.push(ring((angle) => radiusAt(angle, z), z));
    if (k > 0) join(rings[k - 1], rings[k], side === "inner");
  }
  if (wall > 0) {
    const bottom = ring(() => wall, z0);
    const top = ring(() => wall, z1);
    join(bottom, top, side === "outer");
    join(rings[0], bottom, side === "outer");
    join(rings[rows], top, side === "inner");
  } else {
    for (const [first, up] of [[rings[0], false], [rings[rows], true]] as const) {
      const center = vertices.length / 3;
      vertices.push(0, 0, up ? z1 : z0);
      for (let i = 0; i < around; i++) {
        const j = (i + 1) % around;
        if (up) triangles.push(center, first + i, first + j);
        else triangles.push(center, first + j, first + i);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(vertices), 3));
  geometry.setIndex(triangles);
  return geometry;
}

/** Toda aresta dividida por exatamente dois triângulos? É o que o fatiador chama de malha fechada. */
function isClosed(geometry: BufferGeometry): boolean {
  const index = geometry.index!;
  const total = geometry.getAttribute("position").count;
  const edges = new Map<number, number>();
  for (let i = 0; i < index.count; i += 3) {
    const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    if (new Set(corners).size < 3) continue;
    for (let k = 0; k < 3; k++) {
      const [a, b] = [corners[k], corners[(k + 1) % 3]];
      const key = Math.min(a, b) * total + Math.max(a, b);
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  }
  for (const uses of edges.values()) if (uses !== 2) return false;
  return true;
}

function fromShell({ points, faces, normals, glow }: Shell): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  geometry.setIndex(new BufferAttribute(new Uint32Array(faces), 1));
  if (normals) geometry.setAttribute("normal", new BufferAttribute(normals.slice(), 3));
  if (glow) geometry.setAttribute("color", new BufferAttribute(glow.slice(), 3));
  return geometry;
}

/** Põe a fatia no lugar: de pé contra uma parede, ou de cabeça para baixo, com o topo na mesa. */
function turnOver(geometry: BufferGeometry, { flip, upright }: Slab): BufferGeometry {
  if (upright) geometry.rotateX(Math.PI / 2).translate(0, -upright.distance, 0).rotateZ((upright.turn * Math.PI) / 180);
  return flip === undefined ? geometry : geometry.rotateY(Math.PI).translate(0, 0, flip);
}

/**
 * As ilhas da fatia como sólidos fechados. A rara ilha que não fecha de jeito nenhum encosta nela
 * mesma num ponto: afinar uns centésimos de milímetro desfaz o toque.
 */
function solids(slab: Slab): BufferGeometry[] {
  if (slab.shell) return [fromShell(slab.shell(true))];
  if (slab.thread) return [threaded(slab.thread, slab.z0, slab.z1)];
  return slab.region.flatMap((poly) => {
    const whole = turnOver(solid(poly, slab), slab);
    if (slab.wrap || isClosed(whole)) return [whole];
    whole.dispose();
    return offset(offset([poly], -0.04), 0.03).map((part) => turnOver(solid(part, slab), slab));
  });
}

/** Uma ilha da fatia como sólido fechado e soldado, pronta para o arquivo. */
function solid(poly: Poly, slab: Slab): BufferGeometry {
  // Furos alinhados entre si às vezes fazem a triangulação ligar dois deles passando por cima de
  // um vértice de outro, e a tampa fica com uma emenda aberta. O alinhamento depende da direção:
  // triangular com a peça girada e desfazer o giro depois resolve.
  let welded = new BufferGeometry();
  for (const angle of [0, 0.37, 0.91, 1.31]) {
    welded.dispose();
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const turn = ([x, y]: Point): Point => [x * cos - y * sin, x * sin + y * cos];
    const raw = extrude(toShape(angle ? { outer: poly.outer.map(turn), holes: poly.holes.map((hole) => hole.map(turn)) } : poly), slab);
    if (angle) raw.rotateZ(-angle);
    welded = weld(raw);
    raw.dispose();
    if (isClosed(welded)) break;
  }
  if (!slab.wrap) return welded;
  const wrapped = wrapAround(welded, slab.wrap);
  welded.dispose();
  return wrapped;
}

/** As geometrias da fatia para a prévia. A plana sai num sólido só; a enrolada, um por ilha. */
function previewGeometries(slab: Slab): BufferGeometry[] {
  if (slab.shell) {
    const shell = slab.shell(false);
    const geometry = fromShell(shell);
    if (!shell.normals) geometry.computeVertexNormals();
    return [geometry];
  }
  if (!slab.wrap && !slab.thread) return [turnOver(extrude(slab.region.map(toShape), slab), slab)];
  return solids(slab).map((wrapped) => {
    const flat = wrapped.toNonIndexed();
    flat.computeVertexNormals();
    wrapped.dispose();
    return flat;
  });
}

/** A peça montada, do jeito que vai ser usada. */
export function buildPreviewGroup(built: Built, params: Params): Group {
  // Um material por cor usada; fatias da mesma cor dividem o mesmo.
  const materials = new Map<string, MeshStandardMaterial>();
  // O que está aceso não recebe luz: mostra a que atravessa a peça.
  let lamp: MeshBasicMaterial | undefined;
  const materialOf = (hex: string) => {
    let material = materials.get(hex);
    if (!material) {
      material = new MeshStandardMaterial({ color: hex, roughness: 0.5 });
      materials.set(hex, material);
    }
    return material;
  };
  const group = new Group();
  for (const object of [...built.objects, ...(built.ghosts ?? [])]) {
    if (object.hidden) continue;
    for (const slab of object.slabs) {
      if (slab.hole) continue;
      for (const geometry of previewGeometries(slab)) {
        if (object.faceDown) geometry.rotateY(Math.PI);
        if (object.lay) {
          // Objeto impresso na posição de uso (z é a altura dele). A altura vira o y, e a
          // profundidade passa para o eixo que vem na direção de quem olha.
          geometry.rotateX(-Math.PI / 2);
          geometry.translate(0, object.lay.y, object.lay.z);
        }
        if (object.lid) {
          geometry.rotateX(Math.PI / 2);
          geometry.rotateY(Math.PI);
          geometry.translate(0, object.lid.y, 0);
        }
        if (object.swing) geometry.translate(0, -object.swing.y, -object.swing.z).rotateX((-object.swing.degrees * Math.PI) / 180).translate(0, object.swing.y, object.swing.z);
        if (object.turn) geometry.rotateY((object.turn * Math.PI) / 180);
        if (object.shiftX) geometry.translate(object.shiftX, 0, 0);
        if (object.shiftZ) geometry.translate(0, 0, object.shiftZ);
        const lit = geometry.hasAttribute("color");
        group.add(new Mesh(geometry, lit ? (lamp ??= new MeshBasicMaterial({ vertexColors: true, toneMapped: false })) : materialOf(hexOf(slab.color, params))));
      }
    }
  }
  group.position.y = -built.ground * PREVIEW_SCALE;
  group.scale.setScalar(PREVIEW_SCALE);
  return group;
}

export interface PrintItem {
  title: string;
  built: Built;
  /** As cores da peça. Num kit, cada uma tem as suas. */
  params: Params;
}

export interface StudioPrintFile {
  blob: Blob;
  /** Quantos objetos separados o arquivo leva para a mesa. */
  objects: number;
  /** Quantas cores a peça usa. */
  colors: number;
  /** Em quantas mesas os objetos foram distribuídos. */
  plates: number;
  /** Todas as peças cabem na mesa? */
  fits: boolean;
  /** O projeto vai com a torre de limpeza ligada? */
  tower: boolean;
}

/**
 * As malhas de impressão: cada objeto na posição de imprimir, já distribuído nas placas. Dentro de
 * cada objeto há uma parte por nome de fatia, e cada cor é um filamento do projeto.
 */
export function layOut(items: PrintItem[], bed: number): { objects: MfObject[]; packing: Packing } {
  const objects: MfObject[] = [];
  const sizes: Size[] = [];
  for (const item of items) {
    const { params } = item;
    item.built.objects.forEach((object, index) => {
      const byName = new Map<string, MfPart>();
      for (const slab of object.slabs) {
        let part = byName.get(slab.part);
        if (!part) {
          part = { name: slab.part, colorHex: hexOf(slab.color, params), vertices: [], triangles: [], ...(slab.hole ? { hole: true } : {}) };
          byName.set(slab.part, part);
        }
        // Um sólido por ilha da fatia, soldado em separado. Duas ilhas que se tocam num ponto
        // ficam sendo dois sólidos fechados encostados; soldadas juntas, dividiriam uma aresta
        // entre quatro faces e o fatiador acusaria a malha.
        for (const geometry of solids(slab)) {
          appendGeometry(part, geometry, (x, y, z) => [x, y, z]);
          geometry.dispose();
        }
      }
      const parts = [...byName.values()].filter((part) => part.triangles.length > 0);
      let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
      for (const { vertices } of parts) {
        for (let i = 0; i < vertices.length; i += 3) {
          minX = Math.min(minX, vertices[i]);
          maxX = Math.max(maxX, vertices[i]);
          minY = Math.min(minY, vertices[i + 1]);
          maxY = Math.max(maxY, vertices[i + 1]);
        }
      }
      if (minX > maxX) return;
      for (const { vertices } of parts) {
        for (let i = 0; i < vertices.length; i += 3) {
          vertices[i] -= minX;
          vertices[i + 1] -= minY;
        }
      }
      objects.push({ name: index === 0 ? item.title : `${object.name} - ${item.title}`, parts, support: object.support, print: object.print });
      // Relevo enrolado e malha pronta não têm contorno na mesa; aí vale o retângulo inteiro.
      const footprint = object.slabs.some((slab) => slab.wrap || slab.shell || slab.upright)
        ? null
        : union(object.slabs.flatMap((slab) => areaOf(slab).map((poly) => ({ outer: poly.outer, holes: [] }))));
      sizes.push({
        width: maxX - minX,
        depth: maxY - minY,
        layer: object.print?.layerHeight,
        colors: parts.map((part) => part.colorHex.toUpperCase()),
        touches: (x0, y0, x1, y1) => !footprint || intersect(footprint, [rect(x0 + minX, y0 + minY, x1 + minX, y1 + minY)]).length > 0,
      });
    });
  }
  return { objects, packing: packPlates(sizes, bed) };
}

export function buildStudioFile(title: string, items: PrintItem[], bed: number, material: MaterialKey): StudioPrintFile {
  const { objects, packing } = layOut(items, bed);
  return {
    blob: build3mf(title, objects, packing, bed, material),
    objects: objects.length,
    colors: new Set(objects.flatMap((object) => object.parts.map((part) => part.colorHex.toUpperCase()))).size,
    plates: packing.plates.length,
    fits: packing.fits,
    tower: packing.tower,
  };
}
