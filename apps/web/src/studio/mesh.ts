/**
 * Transforma as fatias do modelo em malha: para a prévia (peça montada, em pé) e para o arquivo
 * de impressão (cada objeto deitado na mesa, um ao lado do outro).
 */
import { BufferGeometry, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, Path, Shape, Vector2 } from "three";
import { appendGeometry, build3mf, weld, type MfObject, type MfPart } from "../lib/three-mf";
import { boundsOf, type Poly, type Ring } from "./geometry";
import { hexOf, type Built, type Params, type Slab } from "./models";

/** A cena da prévia foi dimensionada para peças de poucas unidades; a peça em mm entra reduzida. */
const PREVIEW_SCALE = 0.03;
/** Espaço entre um objeto e o próximo na mesa de impressão, em mm. */
const BED_GAP = 8;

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
  geometry.translate(0, 0, slab.z0);
  return geometry;
}

/** A fatia inteira num sólido só. Basta para a prévia. */
const slabGeometry = (slab: Slab): BufferGeometry => extrude(slab.region.map(toShape), slab);

/** A peça montada e em pé, do jeito que vai ficar na estante. */
export function buildPreviewGroup(built: Built, params: Params): Group {
  // Um material por cor usada; fatias da mesma cor dividem o mesmo.
  const materials = new Map<string, MeshStandardMaterial>();
  const materialOf = (hex: string) => {
    let material = materials.get(hex);
    if (!material) {
      material = new MeshStandardMaterial({ color: hex, roughness: 0.5 });
      materials.set(hex, material);
    }
    return material;
  };
  const group = new Group();
  for (const object of built.objects) {
    for (const slab of object.slabs) {
      const geometry = slabGeometry(slab);
      if (object.lay) {
        // Objeto desenhado deitado (z é a altura dele). Montado, fica sob a peça: a altura dele
        // vira o y, e a profundidade passa para o eixo que vem na direção de quem olha.
        geometry.rotateX(-Math.PI / 2);
        geometry.translate(0, object.lay.y, object.lay.z);
      }
      if (object.shiftZ) geometry.translate(0, 0, object.shiftZ);
      group.add(new Mesh(geometry, materialOf(hexOf(slab.color, params))));
    }
  }
  group.position.y = -built.ground * PREVIEW_SCALE;
  group.scale.setScalar(PREVIEW_SCALE);
  return group;
}

export interface StudioPrintFile {
  blob: Blob;
  /** Quantos objetos separados o arquivo leva para a mesa. */
  objects: number;
  /** Quantas cores a peça usa. */
  colors: number;
}

/**
 * Arquivo de impressão: cada objeto deitado, de frente para cima, um ao lado do outro. Dentro
 * de cada objeto há uma parte por nome de fatia, para o fatiador deixar escolher o filamento.
 */
export function buildStudioFile(title: string, built: Built, params: Params): StudioPrintFile {
  const used = new Set<string>();
  const objects: MfObject[] = [];
  let cursor = 0;
  built.objects.forEach((object, index) => {
    const bounds = boundsOf(object.slabs.flatMap((slab) => slab.region));
    if (!bounds) return;
    const parts = new Map<string, MfPart>();
    for (const slab of object.slabs) {
      let part = parts.get(slab.part);
      if (!part) {
        part = { name: slab.part, colorHex: hexOf(slab.color, params), vertices: [], triangles: [] };
        parts.set(slab.part, part);
        used.add(part.colorHex.toUpperCase());
      }
      // Um sólido por ilha da fatia, soldado em separado. Duas ilhas que se tocam num ponto
      // ficam sendo dois sólidos fechados encostados; soldadas juntas, dividiriam uma aresta
      // entre quatro faces e o fatiador acusaria a malha.
      for (const poly of slab.region) {
        const raw = extrude(toShape(poly), slab);
        const welded = weld(raw);
        appendGeometry(part, welded, (x, y, z) => [x - bounds.minX + cursor, y - bounds.minY, z]);
        raw.dispose();
        welded.dispose();
      }
    }
    objects.push({ name: index === 0 ? title : object.name, parts: [...parts.values()] });
    cursor += bounds.maxX - bounds.minX + BED_GAP;
  });
  return { blob: build3mf(title, objects), objects: objects.length, colors: used.size };
}
