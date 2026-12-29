/**
 * Transforma as fatias do modelo em malha: para a prévia (peça montada, em pé) e para o arquivo
 * de impressão (peça deitada, base ao lado).
 */
import { BufferGeometry, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, Path, Shape, Vector2 } from "three";
import { appendGeometry, build3mf, weld, type MfObject, type MfPart } from "../lib/three-mf";
import { TENON_HEIGHT, type Slab, type StringArtModel, type StringArtParams } from "./string-art";

/** A cena da prévia foi dimensionada para peças de poucas unidades; a peça em mm entra reduzida. */
const PREVIEW_SCALE = 0.03;
/** Espaço entre a peça e a base na mesa de impressão, em mm. */
const BED_GAP = 8;

/** A fatia como sólido: a região extrudada de z0 a z1. */
function slabGeometry(slab: Slab): BufferGeometry {
  const shapes = slab.region.map((poly) => {
    const shape = new Shape(poly.outer.map(([x, y]) => new Vector2(x, y)));
    for (const hole of poly.holes) shape.holes.push(new Path(hole.map(([x, y]) => new Vector2(x, y))));
    return shape;
  });
  const geometry = new ExtrudeGeometry(shapes, { depth: slab.z1 - slab.z0, bevelEnabled: false, curveSegments: 1 });
  geometry.translate(0, 0, slab.z0);
  return geometry;
}

/** A peça montada e em pé, com a base encaixada, do jeito que vai ficar na estante. */
export function buildPreviewGroup(model: StringArtModel, params: StringArtParams): Group {
  const materials = {
    frame: new MeshStandardMaterial({ color: params.frameColor, roughness: 0.5 }),
    string: new MeshStandardMaterial({ color: params.stringColor, roughness: 0.5 }),
  };
  const group = new Group();
  for (const slab of model.piece) group.add(new Mesh(slabGeometry(slab), materials[slab.color]));

  const frameDepth = Math.max(...model.piece.filter((slab) => slab.part === "Moldura").map((slab) => slab.z1));
  const baseTop = model.footBottomY + TENON_HEIGHT;
  for (const slab of model.base) {
    const geometry = slabGeometry(slab);
    // A base foi desenhada deitada na mesa (z é a altura dela). Na prévia ela fica sob a peça:
    // a altura da base vira o y, e a profundidade passa para o eixo que vem na direção de quem olha.
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, baseTop - model.baseSize.height, frameDepth / 2);
    group.add(new Mesh(geometry, materials[slab.color]));
  }

  const ground = model.base.length ? baseTop - model.baseSize.height : model.footBottomY;
  group.position.y = -ground * PREVIEW_SCALE;
  group.scale.setScalar(PREVIEW_SCALE);
  return group;
}

export interface StudioPrintFile {
  blob: Blob;
  /** Quantos objetos separados o arquivo leva para a mesa. */
  objects: number;
}

/**
 * Arquivo de impressão: a peça deitada de frente para cima, com os fios na mesa, e a base ao
 * lado, já na posição de imprimir. Cada objeto tem uma parte por nome de fatia, para o fatiador
 * deixar escolher o filamento da moldura e o dos fios.
 */
export function buildStudioFile(title: string, model: StringArtModel, params: StringArtParams): StudioPrintFile {
  const colors = { frame: params.frameColor, string: params.stringColor };

  const toObject = (name: string, slabs: Slab[], dx: number, dy: number): MfObject => {
    const parts = new Map<string, MfPart>();
    for (const slab of slabs) {
      let part = parts.get(slab.part);
      if (!part) {
        part = { name: slab.part, colorHex: colors[slab.color], vertices: [], triangles: [] };
        parts.set(slab.part, part);
      }
      const raw = slabGeometry(slab);
      const welded = weld(raw);
      appendGeometry(part, welded, (x, y, z) => [x + dx, y + dy, z]);
      raw.dispose();
      welded.dispose();
    }
    return { name, parts: [...parts.values()] };
  };

  const pieceMinX = -model.size.width / 2;
  const objects: MfObject[] = [toObject(title, model.piece, -pieceMinX, -model.footBottomY)];
  if (model.base.length) {
    objects.push(
      toObject(
        "Base",
        model.base,
        model.size.width + BED_GAP + model.baseSize.width / 2,
        model.baseSize.depth / 2,
      ),
    );
  }
  return { blob: build3mf(title, objects), objects: objects.length };
}
