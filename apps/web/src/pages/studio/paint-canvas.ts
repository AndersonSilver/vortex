/** A peça que recebe tinta: guarda a cor de cada triângulo na placa de vídeo e troca só o que mudou. */
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, Vector3, type Intersection, type Raycaster } from "three";
import { extent, type Solid } from "../../studio/workshop/mesh-file";
import { castAt, type Finder } from "../../studio/workshop/paint-find";
import { eachLeaf, type Cell, type Point } from "../../studio/workshop/paint-tree";
import { standing } from "./stage";

const paintWith = (flatShading: boolean) => new MeshStandardMaterial({ vertexColors: true, roughness: 0.52, flatShading });
const ghost = (hex: string, opacity: number) => new MeshBasicMaterial({ color: hex, transparent: true, opacity, depthWrite: false, toneMapped: false });
const silent = (mesh: Mesh) => {
  mesh.raycast = () => {};
  return mesh;
};

export class PaintCanvas {
  readonly group: Group;
  private piece: Mesh;
  /** Os triângulos que a pintura dividiu são desenhados à parte, já em pedaços. */
  private fine: Mesh;
  private room = 0;
  private divided = new Set<number>();
  private tones: [number, number, number][] = [];
  private lit: Uint8Array;
  private glow: ArrayLike<number> = [];
  private ball: Mesh;
  private slab: Mesh;

  constructor(
    private solid: Solid,
    readonly finder: Finder,
    private cells: Cell[],
    hexes: string[],
    /** Uma normal por ponto deixa a superfície lisa; sem elas, as facetas aparecem. */
    private normals: Float32Array | null = null,
    stand: (...meshes: Mesh[]) => Group = standing,
  ) {
    const count = solid.faces.length / 3;
    this.lit = new Uint8Array(count);
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(count * 9), 3));
    geometry.setAttribute("color", new BufferAttribute(new Uint16Array(count * 9), 3, true));
    if (normals) geometry.setAttribute("normal", new BufferAttribute(Int16Array.from({ length: count * 9 }, (_, i) => normals[solid.faces[(i - (i % 3)) / 3] * 3 + (i % 3)] * 32767), 3, true));
    this.piece = new Mesh(geometry, paintWith(!normals));
    this.piece.frustumCulled = false;
    this.piece.raycast = (ray, hits) => this.cast(ray, hits);
    this.fine = silent(new Mesh(new BufferGeometry(), paintWith(!normals)));
    this.fine.frustumCulled = false;
    this.ball = silent(new Mesh(new SphereGeometry(1, 40, 24), ghost("#ffffff", 0.2)));
    const { max } = extent(solid.points);
    this.slab = silent(new Mesh(new BoxGeometry(max[0] * 2 + 3, max[1] * 2 + 3, 1), ghost("#b9a0ff", 0.24)));
    this.ball.visible = this.slab.visible = false;
    this.ball.scale.setScalar(0.001);
    this.slab.scale.z = 0.001;
    this.recolor(hexes);
    this.group = stand(this.piece, this.fine, this.slab, this.ball);
  }

  /** Raio na mesma medida da peça, com a busca rápida no lugar da conta triângulo a triângulo. */
  private cast(ray: Raycaster, hits: Intersection[]) {
    const back = this.piece.matrixWorld.clone().invert();
    const from = ray.ray.origin.clone().applyMatrix4(back);
    const way = ray.ray.direction.clone().transformDirection(back);
    const found = castAt(this.solid, this.finder, from.toArray(), way.toArray());
    if (!found) return;
    const point = from.addScaledVector(way, found.far).applyMatrix4(this.piece.matrixWorld);
    const [a, b, c] = this.corners(found.face).map((corner) => new Vector3(...corner));
    const normal = b.sub(a).cross(c.sub(a)).normalize();
    hits.push({ distance: point.distanceTo(ray.ray.origin), point, object: this.piece, faceIndex: found.face, normal });
  }
  /** O ponto tocado, em mm. */
  spotOf(hit: Intersection): Point {
    return this.piece.worldToLocal(hit.point.clone()).toArray() as Point;
  }
  corners(face: number, points = this.solid.points): [Point, Point, Point] {
    const { faces } = this.solid;
    return [0, 1, 2].map((k) => {
      const at = faces[face * 3 + k] * 3;
      return [points[at], points[at + 1], points[at + 2]];
    }) as [Point, Point, Point];
  }

  private sizes: Float32Array | null = null;
  /** Quanto cada cor cobre, em mm². */
  areas(colors: number): number[] {
    const sizeOf = (a: ArrayLike<number>, b: ArrayLike<number>, c: ArrayLike<number>) => {
      const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    };
    const sizes = (this.sizes ??= Float32Array.from({ length: this.lit.length }, (_, face) => sizeOf(...this.corners(face))));
    const out = new Array<number>(colors).fill(0);
    for (let face = 0; face < sizes.length; face++) {
      const cell = this.cells[face];
      if (typeof cell === "number") out[cell] += sizes[face];
      else eachLeaf(cell, ...this.corners(face), (tint, ...corners) => void (out[tint] += sizeOf(...corners)));
    }
    return out;
  }

  recolor(hexes: string[]) {
    const color = new Color();
    this.tones = hexes.map((hex) => color.set(hex).toArray().map((value) => Math.round(value * 65535)) as [number, number, number]);
    this.write(null);
  }

  /** As cores de todos os triângulos podem ter mudado. */
  repaint() {
    this.write(null);
  }

  private waiting = new Set<number>();
  /** Estes triângulos mudaram de cor. Um traço muda vários por quadro, então só vão para a tela no `flush`. */
  refresh(faces: ArrayLike<number>) {
    for (let i = 0; i < faces.length; i++) this.waiting.add(faces[i]);
  }
  flush() {
    if (!this.waiting.size) return;
    this.write([...this.waiting]);
    this.waiting.clear();
  }

  private toneOf(face: number, tint: number): [number, number, number] {
    const tone = this.tones[tint] ?? this.tones[0];
    // Aceso puxa para o lilás do site; em cor clara isso escurece, em escura clareia, e aparece nas duas.
    return this.lit[face] ? [tone[0] * 0.5 + 15000, tone[1] * 0.5 + 9500, tone[2] * 0.5 + 32000] : tone;
  }

  private write(faces: ArrayLike<number> | null) {
    const { position, color } = this.piece.geometry.attributes as Record<string, BufferAttribute>;
    const total = this.lit.length;
    const count = faces ? faces.length : total;
    const some = !!faces && count < 3000;
    let broken = false;
    for (let i = 0; i < count; i++) {
      const face = faces ? faces[i] : i;
      const cell = this.cells[face];
      const split = typeof cell !== "number";
      broken ||= split || this.divided.has(face);
      const at = face * 9;
      if (split) {
        this.divided.add(face);
        // Sem área, o inteiro some e ficam os pedaços.
        position.array.fill(0, at, at + 9);
      } else {
        this.divided.delete(face);
        const { points, faces: index } = this.solid;
        const tone = this.toneOf(face, cell);
        for (let k = 0; k < 3; k++) {
          const from = index[face * 3 + k] * 3;
          for (let axis = 0; axis < 3; axis++) {
            position.array[at + k * 3 + axis] = points[from + axis];
            color.array[at + k * 3 + axis] = tone[axis];
          }
        }
      }
      if (some) for (const one of [position, color]) one.addUpdateRange(at, 9);
    }
    for (const one of [position, color]) {
      if (!some) one.clearUpdateRanges();
      one.needsUpdate = true;
    }
    if (broken) this.writeFine();
  }

  private writeFine() {
    const spots: number[] = [];
    const tones: number[] = [];
    const ways: number[] = [];
    for (const face of this.divided) {
      // Os pedaços das normais saem na mesma ordem dos pedaços do triângulo.
      if (this.normals) eachLeaf(this.cells[face], ...this.corners(face, this.normals), (_, ...corners) => corners.forEach((way) => ways.push(way[0], way[1], way[2])));
      eachLeaf(this.cells[face], ...this.corners(face), (tint, ...corners) => {
        const tone = this.toneOf(face, tint);
        for (const corner of corners) {
          spots.push(corner[0], corner[1], corner[2]);
          tones.push(tone[0], tone[1], tone[2]);
        }
      });
    }
    let { geometry } = this.fine;
    if (spots.length > this.room) {
      this.room = Math.ceil(spots.length * 1.6);
      geometry.dispose();
      geometry = this.fine.geometry = new BufferGeometry();
      geometry.setAttribute("position", new BufferAttribute(new Float32Array(Math.ceil(this.room / 9) * 9), 3).setUsage(DynamicDrawUsage));
      geometry.setAttribute("color", new BufferAttribute(new Uint16Array(Math.ceil(this.room / 9) * 9), 3, true).setUsage(DynamicDrawUsage));
      if (this.normals) geometry.setAttribute("normal", new BufferAttribute(new Float32Array(Math.ceil(this.room / 9) * 9), 3).setUsage(DynamicDrawUsage));
    }
    if (geometry.attributes.position) {
      const { position, color, normal } = geometry.attributes as Record<string, BufferAttribute>;
      if (ways.length) {
        normal.array.set(ways);
        normal.needsUpdate = true;
      }
      position.array.set(spots);
      color.array.set(tones);
      position.needsUpdate = color.needsUpdate = true;
    }
    geometry.setDrawRange(0, spots.length / 3);
  }

  /** Acende a área que o clique vai pintar. */
  light(faces: ArrayLike<number>) {
    if (!faces.length && !this.glow.length) return;
    const old = this.glow;
    for (let i = 0; i < old.length; i++) this.lit[old[i]] = 0;
    for (let i = 0; i < faces.length; i++) this.lit[faces[i]] = 1;
    this.glow = faces;
    this.refresh(old);
    this.refresh(faces);
  }
  /** A bola do pincel, onde ele está. */
  aim(spot: Point | null, radius = 1) {
    this.ball.visible = !!spot;
    if (spot) this.ball.position.copy(new Vector3(...spot));
    this.ball.scale.setScalar(radius);
  }
  /** A fatia que a faixa vai pintar. */
  slice(span: [number, number] | null) {
    this.slab.visible = !!span;
    if (!span) return;
    this.slab.scale.z = Math.max(0.05, span[1] - span[0]);
    this.slab.position.z = (span[0] + span[1]) / 2;
  }
}
