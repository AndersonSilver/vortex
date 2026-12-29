/**
 * Prévia 3D do personalizador. Este arquivo é o único que importa o three.js e só entra na página
 * por import() dinâmico, então a vitrine e o resto da loja não carregam a biblioteca.
 */
import {
  Box3,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  Path,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  Shape,
  Sphere,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Font } from "three/examples/jsm/loaders/FontLoader.js";
import { TTFLoader } from "three/examples/jsm/loaders/TTFLoader.js";
import { contrastOn } from "../../lib/personalization";
import type { PreviewState } from "./types";

// ---- Fontes ----

const fontCache = new Map<string, Promise<Font>>();

export function loadFont(url: string): Promise<Font> {
  let pending = fontCache.get(url);
  if (!pending) {
    const loader = new TTFLoader();
    // Contorno de OTF (CFF) gira ao contrário do TTF; sem inverter, as letras saem ocas.
    loader.reversed = /\.otf(\?|$)/i.test(url);
    pending = loader.loadAsync(url).then((data) => new Font(data));
    // Falha de rede não pode ficar guardada: a próxima tentativa precisa baixar de novo.
    pending.catch(() => fontCache.delete(url));
    fontCache.set(url, pending);
  }
  return pending;
}

interface FontData {
  glyphs: Record<string, unknown>;
  ascender: number;
  descender: number;
  resolution: number;
}

/** Separa o que a fonte sabe desenhar do que ela não tem (emoji, letra de outro alfabeto). */
export function splitByGlyphs(text: string, font: Font): { drawable: string; missing: string[] } {
  const glyphs = (font.data as unknown as FontData).glyphs;
  const missing: string[] = [];
  let drawable = "";
  for (const char of text) {
    if (char === " " || char in glyphs) drawable += char;
    else missing.push(char);
  }
  return { drawable, missing };
}

// ---- Geometria ----

interface TextBlock {
  geometries: BufferGeometry[];
  width: number;
  height: number;
  /** Altura da linha de base da última linha, contada do pé do bloco. */
  baseline: number;
}

/** Pontos mais próximos que isto (em altura de letra) contam como o mesmo ponto. */
const SAME_POINT_SQ = 1e-3 ** 2;

/**
 * Tira de um contorno os pontos repetidos e as "agulhas" (vai a um ponto e volta pelo mesmo
 * caminho). Fonte desenhada à mão tem dessas sobras; na tela não aparecem, mas no arquivo de
 * impressão viram paredes de espessura zero que o fatiador acusa como malha com defeito.
 */
export function cleanRing(points: Vector2[]): Vector2[] {
  const ring = points.slice();
  let changed = true;
  while (changed && ring.length > 3) {
    changed = false;
    for (let i = 0; i < ring.length && ring.length > 3; i++) {
      const previous = ring[(i - 1 + ring.length) % ring.length];
      const next = ring[(i + 1) % ring.length];
      if (ring[i].distanceToSquared(next) < SAME_POINT_SQ || previous.distanceToSquared(next) < SAME_POINT_SQ) {
        ring.splice(i, 1);
        changed = true;
        i--;
      }
    }
  }
  return ring;
}

/** Contorno de uma letra já em polígono e sem sobras, ou null se não sobrar área. */
function cleanOutline(shape: Shape, divisions: number): Shape | null {
  const { shape: outer, holes } = shape.extractPoints(divisions);
  const ring = cleanRing(outer);
  if (ring.length < 3) return null;
  const clean = new Shape(ring);
  for (const hole of holes) {
    const holeRing = cleanRing(hole);
    if (holeRing.length >= 3) clean.holes.push(new Path(holeRing));
  }
  return clean;
}

/**
 * Monta as linhas de texto extrudadas, centralizadas em x, com o pé do bloco em y = 0 e a face
 * de trás em z = 0. A altura das letras é normalizada (ascendente = 1) para toda fonte ocupar
 * um espaço parecido.
 */
function buildTextBlock(lines: string[], font: Font, depth: number, detail: number): TextBlock | null {
  const data = font.data as unknown as FontData;
  const size = data.resolution / data.ascender;
  const pitch = ((data.ascender - data.descender) / data.ascender) * 0.92;
  const bevel = Math.min(0.02, depth / 4);

  const geometries: BufferGeometry[] = [];
  const bounds = new Box3();
  lines.forEach((line, index) => {
    if (line.trim() === "") return;
    const outlines = font
      .generateShapes(line, size)
      .map((shape) => cleanOutline(shape, Math.round(5 * detail)))
      .filter((shape): shape is Shape => shape !== null);
    if (outlines.length === 0) return;
    const geometry = new ExtrudeGeometry(outlines, {
      depth: depth - bevel * 2,
      // Os contornos já chegam como polígonos; não há curva para dividir de novo.
      curveSegments: 1,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel * 0.7,
      bevelSegments: 2,
    });
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    if (!Number.isFinite(box.min.x)) {
      geometry.dispose();
      return;
    }
    geometry.translate(-(box.min.x + box.max.x) / 2, -index * pitch, -box.min.z);
    geometry.computeBoundingBox();
    bounds.union(geometry.boundingBox!);
    geometries.push(geometry);
  });
  if (geometries.length === 0) return null;

  const lastBaseline = -(lines.length - 1) * pitch;
  const centerX = (bounds.min.x + bounds.max.x) / 2;
  for (const geometry of geometries) geometry.translate(-centerX, -bounds.min.y, 0);
  return {
    geometries,
    width: bounds.max.x - bounds.min.x,
    height: bounds.max.y - bounds.min.y,
    baseline: lastBaseline - bounds.min.y,
  };
}

function roundedRect(width: number, height: number, radius: number): Shape {
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);
  const shape = new Shape();
  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + height - r);
  shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  shape.lineTo(x + r, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

/** Chapa de cantos arredondados, centrada em x e y, com a face de trás em z = 0. */
function plate(shape: Shape, depth: number, detail = 1): BufferGeometry {
  const bevel = Math.min(0.025, depth / 4);
  const geometry = new ExtrudeGeometry(shape, {
    depth: depth - bevel * 2,
    curveSegments: Math.round(10 * detail),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  geometry.translate(0, 0, bevel);
  return geometry;
}

export interface Materials {
  body: Material;
  accent: Material;
  metal: Material;
}

interface Built {
  group: Group;
  /** Inclinação inicial da câmera acima do horizonte, em radianos. */
  elevation: number;
}

/**
 * Os moldes. Cada um recebe o texto e devolve a peça com o pé em y = 0. Produto novo escolhe um
 * destes no admin; molde novo é uma função a mais aqui e um valor em PREVIEW_TEMPLATES.
 */
export function buildPiece(
  state: PreviewState,
  font: Font,
  lines: string[],
  materials: Materials,
  /** 1 na prévia. O arquivo de impressão pede curvas mais lisas e passa um valor maior. */
  detail = 1,
): Built | null {
  const group = new Group();
  const text3d = (depth: number) => buildTextBlock(lines, font, depth, detail);
  const slab = (shape: Shape, depth: number) => plate(shape, depth, detail);
  const add = (geometry: BufferGeometry, material: Material, position?: [number, number, number]) => {
    const mesh = new Mesh(geometry, material);
    if (position) mesh.position.set(...position);
    group.add(mesh);
    return mesh;
  };

  switch (state.template) {
    case "text": {
      const text = text3d(0.3);
      if (!text) return null;
      for (const geometry of text.geometries) add(geometry, materials.body, [0, 0, -0.15]);
      return { group, elevation: 0.12 };
    }

    case "text_base": {
      const text = text3d(0.32);
      if (!text) return null;
      const baseHeight = 0.16;
      const base = slab(roundedRect(text.width + 0.7, 0.9, 0.12), baseHeight);
      base.rotateX(-Math.PI / 2);
      add(base, materials.body);
      // O texto afunda um pouco na base para não parecer solto.
      for (const geometry of text.geometries) add(geometry, materials.body, [0, baseHeight - 0.03, -0.16]);
      return { group, elevation: 0.2 };
    }

    case "cake_topper": {
      const text = text3d(0.09);
      if (!text) return null;
      const stick = Math.max(1.7, text.height * 0.9);
      for (const geometry of text.geometries) add(geometry, materials.body, [0, stick, -0.045]);
      // Barra na linha de base: é o que segura as letras soltas juntas na peça de verdade.
      add(new BoxGeometry(text.width * 0.94, 0.07, 0.09), materials.body, [0, stick + text.baseline + 0.02, 0]);
      const spread = Math.min(text.width * 0.28, 1.6);
      for (const x of [-spread, spread]) {
        const height = stick + text.baseline + 0.05;
        add(new BoxGeometry(0.08, height, 0.07), materials.body, [x, height / 2, 0]);
      }
      return { group, elevation: 0.08 };
    }

    case "keychain": {
      const text = text3d(0.09);
      if (!text) return null;
      const depth = 0.14;
      const hole = 0.17;
      const tab = 0.62;
      const width = text.width + 0.5 + tab;
      const height = text.height + 0.5;
      const shape = roundedRect(width, height, height / 2.4);
      const holeX = -width / 2 + tab * 0.55;
      shape.holes.push(new Path().absarc(holeX, 0, hole, 0, Math.PI * 2, true));
      add(slab(shape, depth), materials.body, [0, height / 2, -depth / 2]);
      for (const geometry of text.geometries) {
        add(geometry, materials.accent, [tab / 2, 0.25, depth / 2 - 0.01]);
      }
      // Argola quase deitada, com o centro a um raio do furo: assim o aro atravessa o furo e dá
      // a volta pela borda da plaquinha, como no chaveiro de verdade.
      const ringRadius = 0.3;
      const ring = add(new TorusGeometry(ringRadius, 0.035, 10, 40), materials.metal, [
        holeX - ringRadius,
        height / 2,
        0,
      ]);
      ring.rotation.x = Math.PI / 2 - 0.6;
      return { group, elevation: 0.15 };
    }

    case "plaque": {
      const text = text3d(0.1);
      if (!text) return null;
      const depth = 0.14;
      const width = text.width + 0.9;
      const height = text.height + 0.7;
      const foot = 0.14;
      const footGeometry = slab(roundedRect(width * 0.72, 0.8, 0.1), foot);
      footGeometry.rotateX(-Math.PI / 2);
      add(footGeometry, materials.body);
      add(slab(roundedRect(width, height, 0.18), depth), materials.body, [0, foot + height / 2 - 0.03, -depth / 2]);
      for (const geometry of text.geometries) {
        add(geometry, materials.accent, [0, foot + 0.35 - 0.03, depth / 2 - 0.01]);
      }
      return { group, elevation: 0.14 };
    }

    case "box": {
      const text = text3d(0.08);
      if (!text) return null;
      const width = Math.max(text.width + 0.8, 2.4);
      const length = Math.max(text.height + 0.8, width * 0.7);
      const bodyHeight = Math.max(1, width * 0.34);
      const lid = 0.26;
      const body = slab(roundedRect(width, length, 0.16), bodyHeight);
      body.rotateX(-Math.PI / 2);
      add(body, materials.body);
      const lidGeometry = slab(roundedRect(width + 0.1, length + 0.1, 0.2), lid);
      lidGeometry.rotateX(-Math.PI / 2);
      add(lidGeometry, materials.body, [0, bodyHeight + 0.02, 0]);
      // Texto deitado sobre a tampa, lido de quem olha de frente e de cima.
      for (const geometry of text.geometries) {
        geometry.translate(0, -text.height / 2, 0);
        geometry.rotateX(-Math.PI / 2);
        add(geometry, materials.accent, [0, bodyHeight + lid + 0.01, 0]);
      }
      return { group, elevation: 0.85 };
    }
  }
}

// ---- Cena ----

function makeMaterials(state: PreviewState): Materials {
  const color = new Color(state.colorHex);
  const body = new MeshStandardMaterial({ color });
  if (state.finish === "metallic") {
    // Filamento silk: brilho de metal, mas sem virar espelho, senão a cor some nas faces planas.
    body.metalness = 0.55;
    body.roughness = 0.28;
    body.envMapIntensity = 1.5;
  } else if (state.finish === "translucent") {
    body.transparent = true;
    body.opacity = 0.6;
    body.roughness = 0.12;
  } else {
    body.roughness = 0.5;
  }
  const accent = new MeshStandardMaterial({ color: new Color(contrastOn(state.colorHex)), roughness: 0.55 });
  const metal = new MeshStandardMaterial({ color: 0xc9ccd3, metalness: 1, roughness: 0.25 });
  return { body, accent, metal };
}

/** Mancha escura embaixo da peça: dá chão sem ligar sombra de verdade, que pesa no celular. */
function makeShadowTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const context = canvas.getContext("2d")!;
  const gradient = context.createRadialGradient(64, 64, 4, 64, 64, 64);
  gradient.addColorStop(0, "rgba(0,0,0,0.55)");
  gradient.addColorStop(0.6, "rgba(0,0,0,0.18)");
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  return new CanvasTexture(canvas);
}

function disposeGroup(group: Group) {
  const materials = new Set<Material>();
  group.traverse((object) => {
    if (object instanceof Mesh) {
      object.geometry.dispose();
      materials.add(object.material as Material);
    }
  });
  for (const material of materials) material.dispose();
}

export interface EngineResult {
  /** Caracteres digitados que a fonte escolhida não tem. */
  missing: string[];
}

export class PreviewEngine {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(32, 1, 0.1, 200);
  private controls: OrbitControls;
  private pivot = new Group();
  private piece: Group | null = null;
  private shadow: Mesh;
  private resizeObserver: ResizeObserver;
  private frame = 0;
  private dirty = true;
  private disposed = false;
  private updateToken = 0;
  /** Balanço de apresentação: liga até o cliente tocar na peça. */
  private swaying: boolean;
  private swayStart = performance.now();
  private framedFor = "";

  constructor(
    private container: HTMLElement,
    private canvas: HTMLCanvasElement,
  ) {
    // Lança erro se o aparelho não tiver WebGL; quem chama cai para a prévia simples.
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    // Neutro, e não o ACES de costume: o ACES lava a cor, e aqui a cor da peça precisa bater
    // com a bolinha que o cliente tocou.
    this.renderer.toneMapping = NeutralToneMapping;

    const pmrem = new PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.75;
    pmrem.dispose();
    const key = new DirectionalLight(0xffffff, 1.1);
    key.position.set(3, 6, 5);
    this.scene.add(key);

    this.shadow = new Mesh(
      new PlaneGeometry(1, 1),
      new MeshBasicMaterial({ map: makeShadowTexture(), transparent: true, depthWrite: false }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = -0.01;
    this.scene.add(this.shadow, this.pivot);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    // Para pouco abaixo do horizonte: dá para ver a peça de todo lado, menos por baixo do chão.
    this.controls.maxPolarAngle = Math.PI * 0.53;
    this.controls.addEventListener("start", () => {
      this.swaying = false;
    });
    // A rodinha do mouse continua rolando a página em vez de dar zoom na peça. No celular o zoom
    // é de pinça, que não passa por aqui.
    container.addEventListener("wheel", this.stopWheel, { capture: true });

    this.swaying = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
    this.frame = requestAnimationFrame(this.tick);
  }

  private stopWheel = (event: Event) => event.stopPropagation();

  private resize() {
    const { clientWidth: width, clientHeight: height } = this.container;
    if (width === 0 || height === 0) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    if (this.piece) this.frameCamera(false);
    this.dirty = true;
  }

  /** Afasta a câmera até a peça caber inteira, na largura e na altura. */
  private frameCamera(resetAngle: boolean, elevation = 0.12) {
    if (!this.piece) return;
    const sphere = new Box3().setFromObject(this.piece).getBoundingSphere(new Sphere());
    const vertical = (this.camera.fov * Math.PI) / 180;
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * this.camera.aspect);
    const distance = (sphere.radius / Math.sin(Math.min(vertical, horizontal) / 2)) * 1.1;

    this.controls.target.copy(sphere.center);
    this.controls.minDistance = distance * 0.55;
    this.controls.maxDistance = distance * 1.6;
    if (resetAngle) {
      this.camera.position.set(
        sphere.center.x,
        sphere.center.y + Math.sin(elevation) * distance,
        sphere.center.z + Math.cos(elevation) * distance,
      );
    } else {
      // Mesma direção de antes, só corrige a distância para o novo tamanho.
      const direction = new Vector3().subVectors(this.camera.position, this.controls.target).normalize();
      this.camera.position.copy(sphere.center).addScaledVector(direction, distance);
    }
    this.controls.update();
    const footprint = sphere.radius * 2.6;
    this.shadow.scale.set(footprint, footprint * 0.55, 1);
    this.shadow.position.x = sphere.center.x;
  }

  /** Redesenha a peça. Chamadas atropeladas por uma mais nova são descartadas. */
  async update(state: PreviewState): Promise<EngineResult> {
    const token = ++this.updateToken;
    const font = await loadFont(state.fontUrl);
    if (this.disposed || token !== this.updateToken) return { missing: [] };

    const missing = new Set<string>();
    const lines = state.lines.map((line) => {
      const split = splitByGlyphs(line, font);
      split.missing.forEach((char) => missing.add(char));
      return split.drawable;
    });

    const built = buildPiece(state, font, lines, makeMaterials(state));
    this.show(built?.group ?? null, state.template, built?.elevation);
    return { missing: [...missing] };
  }

  /**
   * Troca a peça em cena. `viewKey` diz de que "tipo" de peça se trata: quando muda, a câmera
   * volta para o ângulo de apresentação; quando é o mesmo, o ângulo que a pessoa escolheu fica.
   * O motor passa a ser dono do grupo e o descarta na próxima troca.
   */
  show(group: Group | null, viewKey: string, elevation = 0.12): void {
    if (this.disposed) {
      if (group) disposeGroup(group);
      return;
    }
    if (this.piece) {
      this.pivot.remove(this.piece);
      disposeGroup(this.piece);
      this.piece = null;
    }
    if (group) {
      this.piece = group;
      this.pivot.add(group);
      const resetAngle = this.framedFor !== viewKey;
      this.framedFor = viewKey;
      this.pivot.rotation.y = 0;
      this.frameCamera(resetAngle, elevation);
    }
    this.shadow.visible = !!group;
    this.dirty = true;
  }

  private tick = (now: number) => {
    if (this.disposed) return;
    this.frame = requestAnimationFrame(this.tick);
    if (this.swaying) {
      const phase = (now - this.swayStart) / 1400;
      this.pivot.rotation.y = Math.sin(phase) * 0.42;
      this.dirty = true;
      // Dois vaivéns bastam para mostrar que a peça gira; depois para e deixa de gastar bateria.
      if (phase >= Math.PI * 4) this.swaying = false;
    } else if (Math.abs(this.pivot.rotation.y) > 0.001) {
      // Volta devagar para o centro quando o cliente assume o controle.
      this.pivot.rotation.y *= 0.9;
      this.dirty = true;
    }
    if (this.controls.update() || this.dirty) {
      this.renderer.render(this.scene, this.camera);
      this.dirty = false;
    }
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.container.removeEventListener("wheel", this.stopWheel, { capture: true });
    this.controls.dispose();
    if (this.piece) disposeGroup(this.piece);
    this.shadow.geometry.dispose();
    const shadowMaterial = this.shadow.material as MeshBasicMaterial;
    shadowMaterial.map?.dispose();
    shadowMaterial.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }
}
