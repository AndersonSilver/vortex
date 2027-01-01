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
  type Intersection,
  Material,
  Mesh,
  MeshBasicMaterial,
  NeutralToneMapping,
  type Object3D,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  PMREMGenerator,
  Raycaster,
  Scene,
  Sphere,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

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

/** O chão: fica o que está acima dele. */
const GROUND = new Plane(new Vector3(0, 1, 0), 0);

function disposeGroup(group: Group) {
  const materials = new Set<Material>();
  group.traverse((object) => {
    if (object instanceof Mesh) {
      object.geometry.dispose();
      // Peça de várias cores numa malha só tem um material por cor.
      for (const material of [object.material as Material | Material[]].flat()) materials.add(material);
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

/** A peça como está na tela, recortada, e onde ela fica no palco. Medidas em pixels da página. */
export interface Portrait {
  image: string;
  left: number;
  top: number;
  width: number;
  height: number;
}
/** O lado maior do retrato, em pixels da imagem. */
const PORTRAIT_MAX = 1400;

/** Até onde a bancada deixa afastar e aproximar. 1 é a peça inteira no quadro. */
export const ZOOM_MIN = 0.6;
export const ZOOM_MAX = 6;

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
  /** De frente e sem balanço enquanto o retrato dela está na tela. */
  private held = false;
  /** Até quanto o balanço vira a peça para cada lado, em radianos. */
  sway = 0.42;
  private framedFor = "";
  private closeness: number | "tight" = 1;
  /** Impressão em curso: o plano que corta a peça na altura da camada, a luz da camada e o bico. */
  private printing: { start: number; duration: number; box: Box3; cut: Plane; tools: Group; glow: Mesh; head: Group } | null = null;
  /** Nada aparece abaixo do chão: é a base plana. */
  private sunk = false;
  private plate: Mesh | null = null;
  private facing: { x: number; y: number } | null = null;
  private reach = 0.6;
  private zoomable = false;
  private lastTick = 0;
  /** Distância da câmera com a peça inteira no quadro, e o raio e o centro da peça. */
  private home = 1;
  private radius = 1;
  private center = new Vector3();
  /** Zoom a caminho: aonde chegar e o ponto do quadro que fica parado, de -1 a 1. */
  private zooming: { goal: number; at: Vector2 } | null = null;
  /** Avisa a cada mudança de zoom. */
  onZoom: ((zoom: number) => void) | null = null;
  /** Giro contínuo de vitrine, em radianos por segundo. Para quando a pessoa pega na peça. */
  spin = 0;
  /** Numa página que rola, a rodinha só aproxima com Ctrl: sem ele, ela segue rolando a página. */
  wheelNeedsCtrl = false;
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

    this.lightRoom();
    this.scene.environmentIntensity = 0.75;
    canvas.addEventListener("webglcontextrestored", this.onRestored);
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
      this.zooming = null;
    });
    container.addEventListener("wheel", this.onWheel, { capture: true, passive: false });

    this.swaying = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
    this.frame = requestAnimationFrame(this.tick);
  }

  /** A luz do ambiente mora na placa de vídeo: some junto com o contexto e é refeita na volta. */
  private lightRoom() {
    const pmrem = new PMREMGenerator(this.renderer);
    this.scene.environment?.dispose();
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
  }

  private onRestored = () => {
    if (this.disposed) return;
    this.lightRoom();
    this.dirty = true;
  };

  /**
   * Desenha um quadro. Placa de vídeo fraca ou ocupada derruba o contexto no meio do desenho, e aí o three.js
   * estoura: sem este cuidado a página inteira cai por causa da prévia. Devolve se o quadro saiu.
   */
  private draw(): boolean {
    const lost = () => this.renderer.getContext().isContextLost();
    if (lost()) return false;
    try {
      this.renderer.render(this.scene, this.camera);
      return !lost();
    } catch (error) {
      if (lost()) return false;
      throw error;
    }
  }

  /** Fora das bancadas a rodinha continua rolando a página. Nelas, aproxima a peça no ponto do cursor. */
  private onWheel = (event: WheelEvent) => {
    event.stopPropagation();
    if (!this.zoomable || (this.wheelNeedsCtrl && !event.ctrlKey)) return;
    event.preventDefault();
    const { left, top, width, height } = this.canvas.getBoundingClientRect();
    const at = new Vector2(((event.clientX - left) / width) * 2 - 1, 1 - ((event.clientY - top) / height) * 2);
    const lines = event.deltaMode === 1 ? 33 : event.deltaMode === 2 ? 400 : 1;
    // Pinça no touchpad chega como rodinha com Ctrl e passo bem menor.
    const travel = Math.max(-240, Math.min(240, event.deltaY * lines)) * (event.ctrlKey ? 6 : 1);
    this.zoomBy(Math.exp(-travel * 0.0018), at);
  };

  /**
   * Liga o zoom da bancada: rodinha, pinça e `zoomTo`. O zoom é da lente, e não da distância: de perto, a
   * câmera nunca atravessa a peça. Aproximada, a peça anda com o botão direito ou com dois dedos.
   */
  allowZoom(): void {
    this.zoomable = true;
    this.controls.enablePan = true;
    this.controls.minDistance = 0;
    this.controls.maxDistance = Infinity;
  }

  /** Vai até este zoom sem sair do ângulo. `at` é o ponto do quadro que fica parado. */
  zoomTo(zoom: number, at = new Vector2()): void {
    if (!this.zoomable || !this.piece || this.held || this.disposed) return;
    this.swaying = false;
    this.zooming = { goal: Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom)), at };
  }

  /** Soma ao zoom que já está a caminho: clique ou rodinha em sequência não perde passo. */
  zoomBy(times: number, at?: Vector2): void {
    this.zoomTo((this.zooming?.goal ?? this.camera.zoom) * times, at);
  }

  private setZoom(zoom: number) {
    this.camera.zoom = zoom;
    this.camera.updateProjectionMatrix();
    // De perto o mesmo arrasto vira menos a peça e anda junto com o dedo.
    this.controls.rotateSpeed = 1 / Math.sqrt(Math.max(1, zoom));
    this.controls.panSpeed = 1 / zoom;
    this.dirty = true;
    this.onZoom?.(zoom);
  }

  /** Um passo do zoom, `passed` ms depois do último: aparelho lento chega no mesmo tempo. O que sobra de desvio do centro some sozinho conforme a peça volta a caber no quadro. */
  private stepZoom(passed: number) {
    const { camera, controls } = this;
    if (this.zooming) {
      const { goal, at } = this.zooming;
      const gap = Math.log(goal / camera.zoom);
      const close = Math.abs(gap) < 0.002 || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const next = close ? goal : camera.zoom * Math.exp(gap * (1 - Math.exp(-passed / 75)));
      // Meia altura do quadro, na profundidade do centro da peça, antes e depois.
      const half = Math.tan((camera.fov * Math.PI) / 360) * this.home;
      const slide = half / camera.zoom - half / next;
      const shift = new Vector3(at.x * slide * camera.aspect, at.y * slide, 0).applyQuaternion(camera.quaternion);
      camera.position.add(shift);
      controls.target.add(shift);
      if (next !== camera.zoom) this.setZoom(next);
      if (close) this.zooming = null;
    }
    // A pinça anda com a câmera: vira zoom da lente e a câmera volta para a distância dela.
    const away = new Vector3().subVectors(camera.position, controls.target);
    const pinched = this.home / away.length();
    if (Math.abs(pinched - 1) > 1e-4) {
      this.setZoom(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, camera.zoom * pinched)));
      camera.position.copy(controls.target).add(away.setLength(this.home));
    }
    this.keepInside();
  }

  /** A mira não sai da peça, e com ela inteira no quadro fica no centro. */
  private keepInside() {
    const offset = new Vector3().subVectors(this.controls.target, this.center);
    const most = this.radius * Math.max(0, 1 - 1 / this.camera.zoom);
    if (offset.length() <= most + 1e-6) return;
    const back = offset.clone().setLength(most).sub(offset);
    this.controls.target.add(back);
    this.camera.position.add(back);
    this.dirty = true;
  }

  /** Desenha um quadro com a peça inteira e centrada, sem mexer no zoom de quem está olhando. */
  private renderWhole(): boolean {
    const { zoom } = this.camera;
    const place = this.camera.position.clone();
    this.camera.zoom = 1;
    this.camera.position.sub(this.controls.target).add(this.center);
    this.camera.updateProjectionMatrix();
    const drawn = this.draw();
    this.camera.zoom = zoom;
    this.camera.position.copy(place);
    this.camera.updateProjectionMatrix();
    return drawn;
  }

  private resize() {
    const { clientWidth: width, clientHeight: height } = this.container;
    if (width === 0 || height === 0) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    if (this.piece) this.frameCamera(false);
    this.dirty = true;
  }

  /** O tamanho da peça. Quem a montou pode dizer qual é: girada, a conta pelas caixas dela sai maior. */
  private boxOf(piece: Group): Box3 {
    return (piece.userData.box as Box3 | undefined)?.clone() ?? new Box3().setFromObject(piece);
  }
  /** A peça mudou de posição ou de tamanho: enquadra de novo, do mesmo ângulo. */
  reframe(): void {
    if (this.piece && !this.disposed) this.frameCamera(false);
    this.dirty = true;
  }

  /** Afasta a câmera até a peça caber inteira, na largura e na altura. */
  private frameCamera(resetAngle: boolean, elevation = 0.12, azimuth = 0) {
    if (!this.piece) return;
    const sphere = this.boxOf(this.piece).getBoundingSphere(new Sphere());
    const vertical = (this.camera.fov * Math.PI) / 180;
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * this.camera.aspect);
    const distance = (sphere.radius / Math.sin(Math.min(vertical, horizontal) / 2)) * 1.1 * (this.closeness === "tight" ? 1 : this.closeness);

    const direction = new Vector3().subVectors(this.camera.position, this.controls.target).normalize();
    const offset = new Vector3().subVectors(this.controls.target, this.center);
    this.controls.target.copy(sphere.center);
    this.center.copy(sphere.center);
    this.radius = sphere.radius;
    this.home = distance;
    if (!this.zoomable) {
      this.controls.minDistance = distance * 0.55;
      this.controls.maxDistance = distance * 1.6;
    }
    if (resetAngle) {
      this.zooming = null;
      if (this.zoomable) this.setZoom(1);
      this.camera.position.set(
        sphere.center.x + Math.cos(elevation) * Math.sin(azimuth) * distance,
        sphere.center.y + Math.sin(elevation) * distance,
        sphere.center.z + Math.cos(elevation) * Math.cos(azimuth) * distance,
      );
    } else {
      // Mesma direção, mesmo zoom e mesmo ponto de antes, só corrige a distância para o novo tamanho.
      if (this.zoomable) this.controls.target.add(offset);
      this.camera.position.copy(this.controls.target).addScaledVector(direction, distance);
      if (this.zoomable) this.keepInside();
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
    this.sunk = false;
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
      // O balanço recomeça do meio: toda peça entra de frente.
      if (resetAngle) this.swayStart = performance.now();
      this.pivot.rotation.set(0, 0, 0);
      this.pivot.updateMatrixWorld(true);
      this.closeness = closeness;
      this.frameCamera(resetAngle, elevation, azimuth);
    }
    this.shadow.visible = !!group && this.floor;
    this.dirty = true;
  }

  /** Mexe na peça em cena sem montar outra: afastar partes, acender uma. */
  adjust(change: (piece: Group) => void): void {
    if (!this.piece || this.disposed) return;
    change(this.piece);
    this.dirty = true;
  }

  /** O que está embaixo deste ponto da tela. */
  pick(clientX: number, clientY: number): Intersection | null {
    if (!this.piece || this.disposed) return null;
    const { left, top, width, height } = this.canvas.getBoundingClientRect();
    const ray = new Raycaster();
    ray.setFromCamera(new Vector2(((clientX - left) / width) * 2 - 1, 1 - ((clientY - top) / height) * 2), this.camera);
    // Quem está escondido não conta.
    const seen = ({ object }: Intersection) => {
      for (let node: Object3D | null = object; node; node = node.parent) if (!node.visible) return false;
      return true;
    };
    return ray.intersectObject(this.piece, true).find(seen) ?? null;
  }

  /** Solta ou prende o giro: pintando, arrastar é pincel. */
  set turning(free: boolean) {
    this.controls.enableRotate = free;
  }

  /** Sem o balanço de apresentação: quem vai mexer na peça precisa dela parada. */
  still(): void {
    this.swaying = false;
    // O giro passa para a câmera: a peça para como a pessoa a estava vendo.
    const up = new Vector3(0, 1, 0);
    this.camera.position.applyAxisAngle(up, -this.pivot.rotation.y);
    this.controls.target.applyAxisAngle(up, -this.pivot.rotation.y);
    this.pivot.rotation.set(0, 0, 0);
  }

  /** Imprime a peça que está em cena, camada por camada, com o bico correndo por cima. */
  print(duration = 2800): void {
    this.finishPrint();
    if (!this.piece || this.disposed || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = this.boxOf(this.piece);
    const size = box.getSize(new Vector3());
    const unit = Math.max(size.x, size.y) / 100;
    const cut = new Plane(new Vector3(0, -1, 0), box.min.y);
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
    this.clip();
    this.dirty = true;
  }

  private eachMaterial(change: (material: Material) => void) {
    this.piece?.traverse((object) => object instanceof Mesh && change(object.material as Material));
  }

  /** Corta a peça na camada que está sendo impressa e, com a base plana, no chão. */
  private clip() {
    const planes = [...(this.printing ? [this.printing.cut] : []), ...(this.sunk ? [GROUND] : [])];
    if (planes.length) this.renderer.localClippingEnabled = true;
    const side = this.printing ? DoubleSide : FrontSide;
    this.eachMaterial((material) => {
      if ((material.clippingPlanes?.length ?? 0) !== planes.length || material.side !== side) material.needsUpdate = true;
      material.clippingPlanes = planes.length ? planes : null;
      material.side = side;
    });
    this.dirty = true;
  }
  /** Esconde o que passa para baixo do chão. Vale para a peça em cena: outra que entra começa inteira. */
  sink(on: boolean): void {
    if (this.disposed || (!on && !this.sunk)) return;
    this.sunk = on;
    this.clip();
  }
  /** A mesa da impressora embaixo da peça. Não conta no enquadramento nem sai no retrato. */
  lay(plate: Mesh | null): void {
    if (this.plate) {
      this.pivot.remove(this.plate);
      disposeGroup(new Group().add(this.plate));
    }
    this.plate = plate;
    if (plate) this.pivot.add(plate);
    this.dirty = true;
  }

  private finishPrint() {
    if (!this.printing) return;
    this.pivot.remove(this.printing.tools);
    disposeGroup(this.printing.tools);
    this.printing = null;
    this.clip();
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

  /** Retrato no tamanho do palco: posto em cima da peça, não se vê a troca. */
  portrait(): Portrait | null {
    if (!this.piece || this.disposed) return null;
    const turn = this.pivot.rotation.y;
    const floor = this.shadow.visible;
    this.pivot.rotation.y = 0;
    this.shadow.visible = false;
    const drawn = this.renderWhole();
    const { width, height } = this.canvas;
    const full = document.createElement("canvas");
    [full.width, full.height] = [width, height];
    const context = full.getContext("2d", { willReadFrequently: true })!;
    context.drawImage(this.canvas, 0, 0);
    this.pivot.rotation.y = turn;
    this.shadow.visible = floor;
    this.dirty = true;
    if (!drawn) return null;
    const { x, y, w, h } = filled(context, width, height);
    const scale = Math.min(1, PORTRAIT_MAX / Math.max(w, h));
    const cut = document.createElement("canvas");
    [cut.width, cut.height] = [Math.round(w * scale), Math.round(h * scale)];
    cut.getContext("2d")!.drawImage(full, x, y, w, h, 0, 0, cut.width, cut.height);
    const unit = width / this.container.clientWidth;
    return { image: cut.toDataURL("image/webp", 0.92), left: x / unit, top: y / unit, width: w / unit, height: h / unit };
  }

  /** Segura a peça de frente, ou solta: aí o balanço começa do meio. */
  hold(still: boolean): void {
    this.held = still;
    if (still) this.pivot.rotation.set(0, 0, 0);
    else this.swayStart = performance.now();
    this.dirty = true;
  }

  /** Retrato da peça como está na tela, sem fundo, para a estante. */
  snapshot(width: number, height: number): string | null {
    if (!this.piece || this.disposed) return null;
    const { width: oldWidth, height: oldHeight } = this.renderer.getSize(new Vector2());
    const ratio = this.renderer.getPixelRatio();
    const turn = this.pivot.rotation.y;
    this.pivot.rotation.y = 0;
    this.shadow.visible = false;
    if (this.plate) this.plate.visible = false;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    const drawn = this.renderWhole();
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
    if (this.plate) this.plate.visible = true;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(oldWidth, oldHeight, false);
    this.camera.aspect = oldWidth / Math.max(1, oldHeight);
    this.camera.updateProjectionMatrix();
    this.dirty = true;
    return !drawn || image.length > SNAPSHOT_LIMIT ? null : image;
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
    } else if (this.swaying && !this.held && this.spin) {
      // Enquanto surge, a peça fica de frente; o giro começa quando ela está inteira.
      if (this.printing) this.swayStart = now;
      this.pivot.rotation.y = (((now - this.swayStart) / 1000) * this.spin) % (Math.PI * 2);
      this.dirty = true;
    } else if (this.swaying && !this.held) {
      const phase = (now - this.swayStart) / 1400;
      this.pivot.rotation.y = Math.sin(phase) * this.sway;
      this.dirty = true;
      // Dois vaivéns bastam para mostrar que a peça gira; depois para e deixa de gastar bateria.
      if (phase >= Math.PI * 4) this.swaying = false;
    } else if (Math.abs(this.pivot.rotation.y) > 0.001) {
      // Volta devagar para o centro quando o cliente assume o controle.
      this.pivot.rotation.y *= 0.9;
      this.dirty = true;
    }
    const moved = this.controls.update();
    if (this.zoomable && this.piece) this.stepZoom(now - this.lastTick);
    this.lastTick = now;
    if (moved || this.dirty) {
      this.draw();
      this.dirty = false;
    }
  };

  /** `release` devolve a placa de vídeo na hora, sem esperar a limpeza do navegador. Só para quadro que não volta a ser usado. */
  dispose(release = false) {
    this.disposed = true;
    this.canvas.removeEventListener("webglcontextrestored", this.onRestored);
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.container.removeEventListener("wheel", this.onWheel, { capture: true });
    this.controls.dispose();
    this.finishPrint();
    if (this.piece) disposeGroup(this.piece);
    this.lay(null);
    this.shadow.geometry.dispose();
    const shadowMaterial = this.shadow.material as MeshBasicMaterial;
    shadowMaterial.map?.dispose();
    shadowMaterial.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    if (release) this.renderer.forceContextLoss();
  }
}
