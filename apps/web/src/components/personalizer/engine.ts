/**
 * Cena 3D do estúdio: câmera, luz, chão e o giro com o dedo ou o mouse. Não sabe nada de peça;
 * recebe um grupo pronto e mostra. Este arquivo importa o three.js inteiro, então só entra na
 * página junto com o estúdio, que é carregado sob demanda.
 */
import {
  Box3,
  CanvasTexture,
  ConeGeometry,
  DirectionalLight,
  DoubleSide,
  FrontSide,
  Group,
  Material,
  Mesh,
  MeshBasicMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  Sphere,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Font } from "three/examples/jsm/loaders/FontLoader.js";
import { TTFLoader } from "three/examples/jsm/loaders/TTFLoader.js";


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

// ---- Cena ----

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

/** Bola de luz que se desfaz na borda, para o bico. Uma só para todas as cenas. */
let glowTexture: CanvasTexture | undefined;
function softGlow(): CanvasTexture {
  if (glowTexture) return glowTexture;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const context = canvas.getContext("2d")!;
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "rgba(255, 255, 255, 1)");
  gradient.addColorStop(0.1, "rgba(238, 228, 255, 0.95)");
  gradient.addColorStop(0.26, "rgba(160, 120, 255, 0.5)");
  gradient.addColorStop(0.55, "rgba(125, 80, 255, 0.14)");
  gradient.addColorStop(1, "rgba(120, 75, 255, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  glowTexture = new CanvasTexture(canvas);
  glowTexture.colorSpace = SRGBColorSpace;
  return glowTexture;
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

/** Onde há desenho no quadro. Sem a sobra em volta, a peça encosta na tábua da estante. */
function filled(context: CanvasRenderingContext2D, width: number, height: number) {
  const { data } = context.getImageData(0, 0, width, height);
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      if (data[(row * width + column) * 4 + 3] < 24) continue;
      left = Math.min(left, column);
      right = Math.max(right, column);
      top = Math.min(top, row);
      bottom = row;
    }
  }
  return right < 0 ? { x: 0, y: 0, w: width, h: height } : { x: left, y: top, w: right - left + 1, h: bottom - top + 1 };
}

/** O que a API aceita guardar de retrato, em letras. */
const SNAPSHOT_LIMIT = 90_000;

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
  /** Balanço de apresentação: liga até o cliente tocar na peça. */
  private swaying: boolean;
  private swayStart = performance.now();
  private framedFor = "";
  private closeness: number | "tight" = 1;
  /** Impressão em curso: o plano que corta a peça na altura da camada, a luz da camada e o bico. */
  private printing: { start: number; duration: number; box: Box3; cut: Plane; tools: Group; glow: Mesh; head: Group } | null = null;
  private facing: { x: number; y: number } | null = null;
  private reach = 0.6;
  /** Desligado, a peça flutua: sem a mancha de sombra embaixo. */
  floor = true;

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
    this.shadow.visible = false;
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
  private frameCamera(resetAngle: boolean, elevation = 0.12, azimuth = 0) {
    if (!this.piece) return;
    const sphere = new Box3().setFromObject(this.piece).getBoundingSphere(new Sphere());
    const vertical = (this.camera.fov * Math.PI) / 180;
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * this.camera.aspect);
    const distance = (sphere.radius / Math.sin(Math.min(vertical, horizontal) / 2)) * 1.1 * (this.closeness === "tight" ? 1 : this.closeness);

    this.controls.target.copy(sphere.center);
    this.controls.minDistance = distance * 0.55;
    this.controls.maxDistance = distance * 1.6;
    if (resetAngle) {
      this.camera.position.set(
        sphere.center.x + Math.cos(elevation) * Math.sin(azimuth) * distance,
        sphere.center.y + Math.sin(elevation) * distance,
        sphere.center.z + Math.cos(elevation) * Math.cos(azimuth) * distance,
      );
    } else {
      // Mesma direção de antes, só corrige a distância para o novo tamanho.
      const direction = new Vector3().subVectors(this.camera.position, this.controls.target).normalize();
      this.camera.position.copy(sphere.center).addScaledVector(direction, distance);
    }
    this.controls.update();
    if (this.closeness === "tight") this.fillFrame();
    const footprint = sphere.radius * 2.6;
    this.shadow.scale.set(footprint, footprint * 0.55, 1);
    this.shadow.position.x = sphere.center.x;
  }

  /** Aproxima até a peça ocupar 92% do quadro. A perspectiva muda com a distância, daí as voltas. */
  private fillFrame() {
    const box = new Box3().setFromObject(this.piece!);
    for (let turn = 0; turn < 4; turn++) {
      this.camera.updateMatrixWorld();
      let widest = 0;
      for (let corner = 0; corner < 8; corner++) {
        const point = new Vector3(corner & 1 ? box.max.x : box.min.x, corner & 2 ? box.max.y : box.min.y, corner & 4 ? box.max.z : box.min.z).project(this.camera);
        widest = Math.max(widest, Math.abs(point.x), Math.abs(point.y));
      }
      this.camera.position.sub(this.controls.target).multiplyScalar(widest / 0.92).add(this.controls.target);
    }
    const distance = this.camera.position.distanceTo(this.controls.target);
    this.controls.minDistance = distance * 0.55;
    this.controls.maxDistance = distance * 1.6;
    this.controls.update();
  }

  /**
   * Troca a peça em cena. `viewKey` diz de que "tipo" de peça se trata: quando muda, a câmera
   * volta para o ângulo de apresentação; quando é o mesmo, o ângulo que a pessoa escolheu fica.
   * `closeness` abaixo de 1 aproxima a câmera, para conjunto largo e baixo; "tight" enche o quadro com
   * a peça. O motor passa a ser dono do grupo e o descarta na próxima troca.
   */
  show(group: Group | null, viewKey: string, elevation = 0.12, azimuth = 0, closeness: number | "tight" = 1): void {
    if (this.disposed) {
      if (group) disposeGroup(group);
      return;
    }
    this.finishPrint();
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
      this.pivot.rotation.set(0, 0, 0);
      this.pivot.updateMatrixWorld(true);
      this.closeness = closeness;
      this.frameCamera(resetAngle, elevation, azimuth);
    }
    this.shadow.visible = !!group && this.floor;
    this.dirty = true;
  }

  /** Imprime a peça que está em cena, camada por camada, com o bico correndo por cima. */
  print(duration = 2800): void {
    this.finishPrint();
    if (!this.piece || this.disposed || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = new Box3().setFromObject(this.piece);
    const size = box.getSize(new Vector3());
    const unit = Math.max(size.x, size.y) / 100;
    const cut = new Plane(new Vector3(0, -1, 0), box.min.y);
    this.renderer.localClippingEnabled = true;
    this.eachMaterial((material) => {
      material.clippingPlanes = [cut];
      material.side = DoubleSide;
      material.needsUpdate = true;
    });
    const light = { map: softGlow(), transparent: true, depthWrite: false, toneMapped: false, side: DoubleSide };
    const glow = new Mesh(new PlaneGeometry(size.x * 1.5, size.z * 2.4), new MeshBasicMaterial({ ...light, opacity: 0.85 }));
    glow.rotation.x = -Math.PI / 2;
    const tip = new Mesh(new ConeGeometry(unit * 1.9, unit * 4.4, 24), new MeshBasicMaterial({ color: 0xcdbff2 }));
    tip.rotation.x = Math.PI;
    tip.position.y = unit * 2.3;
    const halo = new Mesh(new PlaneGeometry(unit * 24, unit * 24), new MeshBasicMaterial(light));
    halo.position.z = unit * 2;
    const head = new Group().add(tip, halo);
    head.position.z = box.max.z;
    const tools = new Group().add(glow, head);
    this.pivot.add(tools);
    this.printing = { start: performance.now(), duration, box, cut, tools, glow, head };
    this.dirty = true;
  }

  private eachMaterial(change: (material: Material) => void) {
    this.piece?.traverse((object) => object instanceof Mesh && change(object.material as Material));
  }

  private finishPrint() {
    if (!this.printing) return;
    this.pivot.remove(this.printing.tools);
    disposeGroup(this.printing.tools);
    this.eachMaterial((material) => {
      material.clippingPlanes = null;
      material.side = FrontSide;
      material.needsUpdate = true;
    });
    this.printing = null;
    this.dirty = true;
  }

  /** Vira a peça para o cursor: de -1 a 1 em cada eixo, até `reach` radianos. `null` volta para a frente. */
  face(at: { x: number; y: number } | null, reach = 0.6) {
    this.reach = reach;
    this.swaying = false;
    this.facing = at;
  }

  /** De onde a pessoa está olhando, em graus: giro em volta da peça e altura acima do chão. */
  view(): { turn: number; height: number } {
    const away = new Vector3().subVectors(this.camera.position, this.controls.target);
    return { turn: (Math.atan2(-away.x, away.z) * 180) / Math.PI, height: (Math.atan2(away.y, Math.hypot(away.x, away.z)) * 180) / Math.PI };
  }

  /** Retrato da peça como está na tela, sem fundo, para a estante. */
  snapshot(width: number, height: number): string | null {
    if (!this.piece || this.disposed) return null;
    const { width: oldWidth, height: oldHeight } = this.renderer.getSize(new Vector2());
    const ratio = this.renderer.getPixelRatio();
    const turn = this.pivot.rotation.y;
    this.pivot.rotation.y = 0;
    this.shadow.visible = false;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
    // Copiado antes de o navegador limpar o quadro, que não fica guardado.
    const full = document.createElement("canvas");
    [full.width, full.height] = [width, height];
    const context = full.getContext("2d", { willReadFrequently: true })!;
    context.drawImage(this.canvas, 0, 0);
    const { x, y, w, h } = filled(context, width, height);
    const copy = (scale: number) => {
      const canvas = document.createElement("canvas");
      [canvas.width, canvas.height] = [Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale))];
      canvas.getContext("2d")!.drawImage(full, x, y, w, h, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/webp", 0.86);
    };
    // Navegador que não grava WebP devolve PNG, bem maior: aí o retrato encolhe até caber.
    let image = copy(1);
    for (const scale of [0.7, 0.5, 0.35]) if (image.length > SNAPSHOT_LIMIT) image = copy(scale);
    this.pivot.rotation.y = turn;
    this.shadow.visible = true;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(oldWidth, oldHeight, false);
    this.camera.aspect = oldWidth / Math.max(1, oldHeight);
    this.camera.updateProjectionMatrix();
    this.dirty = true;
    return image.length > SNAPSHOT_LIMIT ? null : image;
  }

  private tick = (now: number) => {
    if (this.disposed) return;
    this.frame = requestAnimationFrame(this.tick);
    if (this.printing) {
      const { start, duration, box, cut, glow, head } = this.printing;
      const done = Math.min(1, (now - start) / duration);
      const layers = 70;
      const height = box.min.y + ((box.max.y - box.min.y) * Math.ceil(done * layers)) / layers;
      cut.constant = height;
      glow.position.set((box.min.x + box.max.x) / 2, height, (box.min.z + box.max.z) / 2);
      head.position.x = (box.min.x + box.max.x) / 2 + (Math.sin((now - start) / 85) * (box.max.x - box.min.x)) / 2;
      head.position.y = height;
      this.dirty = true;
      if (done === 1) this.finishPrint();
    }
    if (this.facing) {
      const turn = this.facing.x * this.reach - this.pivot.rotation.y;
      const tilt = (this.printing ? 0 : this.facing.y * 0.16) - this.pivot.rotation.x;
      if (Math.abs(turn) + Math.abs(tilt) > 0.0008) {
        this.pivot.rotation.y += turn * 0.07;
        this.pivot.rotation.x += tilt * 0.07;
        this.dirty = true;
      }
    } else if (this.swaying) {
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
    this.finishPrint();
    if (this.piece) disposeGroup(this.piece);
    this.shadow.geometry.dispose();
    const shadowMaterial = this.shadow.material as MeshBasicMaterial;
    shadowMaterial.map?.dispose();
    shadowMaterial.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }
}
