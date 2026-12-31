/**
 * Foto da peça com cenário, feita no próprio navegador. A cena é a de um estúdio pequeno: mesa, parede,
 * uma luz grande de lado e o céu em volta. A imagem é a média de dezenas de quadros, cada um com a luz
 * e a câmera num ponto um pouco diferente: é isso que dá sombra macia, canto escurecido e borda lisa.
 */
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Box3,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DirectionalLight,
  FloatType,
  Group,
  HalfFloatType,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NearestFilter,
  NeutralToneMapping,
  NoToneMapping,
  OrthographicCamera,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  Sphere,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
  type Material,
  type Texture,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { chance } from "./field";

export const SCENES = {
  studio: "Estúdio claro",
  wood: "Mesa de madeira",
  vortex: "Roxo Vortex",
  party: "Festa",
  pitch: "Gramado",
  christmas: "Natal",
} as const;
export type SceneKey = keyof typeof SCENES;

export const FRAMES = {
  square: { label: "Quadrada", hint: "Feed", width: 1440, height: 1440 },
  tall: { label: "Em pé", hint: "Story e status", width: 1080, height: 1920 },
  wide: { label: "Deitada", hint: "Site e capa", width: 1600, height: 1200 },
} as const;
export type FrameKey = keyof typeof FRAMES;

export interface Shot {
  scene: SceneKey;
  frame: FrameKey;
  /** Giro da peça, em graus. */
  turn: number;
  /** Altura da câmera, em graus acima da mesa. */
  height: number;
  /** 1 enquadra a peça com folga; mais aproxima. */
  zoom: number;
}

interface Look {
  /** Cor de cima e de baixo do fundo. */
  wall: [string, string];
  floor: string;
  floorArt?: (context: CanvasRenderingContext2D, size: number) => void;
  /** Quantas repetições da textura do chão cabem no tamanho da peça. */
  tile?: number;
  gloss: number;
  key: string;
  sky: string;
  /** Luz da janela projetada na parede. */
  window?: boolean;
  /** Pontos de luz desfocados no fundo. */
  lamps?: string[];
  props?: "party" | "christmas" | "home";
  strength: [key: number, sky: number];
}

const SIZE = 1024;

/** Tábuas: veios longos por cima de um tom por tábua. */
function planks(context: CanvasRenderingContext2D, size: number) {
  const rows = 5;
  for (let row = 0; row < rows; row++) {
    const y = (row * size) / rows;
    const tone = chance(row, 1);
    context.fillStyle = `hsl(${28 + tone * 5} ${40 + tone * 8}% ${54 + chance(row, 2) * 9}%)`;
    context.fillRect(0, y, size, size / rows);
    context.save();
    context.beginPath();
    context.rect(0, y, size, size / rows);
    context.clip();
    for (let i = 0; i < 90; i++) {
      const at = y + chance(row * 97 + i, 3) * (size / rows);
      const bend = (chance(row * 97 + i, 4) - 0.5) * 26;
      context.strokeStyle = `rgba(${70 + chance(row * 97 + i, 5) * 40}, ${38 + chance(row * 97 + i, 5) * 20}, 16, ${0.04 + chance(row * 97 + i, 6) * 0.13})`;
      context.lineWidth = 0.6 + chance(row * 97 + i, 7) * 2.4;
      context.beginPath();
      context.moveTo(0, at);
      context.bezierCurveTo(size * 0.3, at + bend, size * 0.7, at - bend, size, at);
      context.stroke();
    }
    context.restore();
    context.fillStyle = "rgba(45, 24, 10, 0.55)";
    context.fillRect(0, y, size, 2);
  }
}

/** Gramado aparado em faixas, com as folhas por cima. */
function turf(context: CanvasRenderingContext2D, size: number) {
  for (let i = 0; i < 2; i++) {
    context.fillStyle = i ? "#2f7a34" : "#3b8d3f";
    context.fillRect((i * size) / 2, 0, size / 2, size);
  }
  for (let i = 0; i < 26000; i++) {
    const [x, y] = [chance(i, 1) * size, chance(i, 2) * size];
    context.strokeStyle = `hsla(${104 + chance(i, 3) * 26}, 52%, ${20 + chance(i, 4) * 32}%, 0.5)`;
    context.lineWidth = 1.1;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + (chance(i, 5) - 0.5) * 7, y - 3 - chance(i, 6) * 8);
    context.stroke();
  }
}

const LOOKS: Record<SceneKey, Look> = {
  studio: { wall: ["#f3f1ee", "#ebe7e2"], floor: "#ebe7e2", gloss: 0.75, key: "#fff3e2", sky: "#dfe8ff", strength: [2.3, 1.5] },
  wood: { wall: ["#e9ddcb", "#cdb99d"], floor: "#ffffff", floorArt: planks, tile: 0.42, gloss: 0.5, key: "#ffe7c4", sky: "#dbe6ff", window: true, props: "home", strength: [2.9, 1.15] },
  vortex: { wall: ["#2a1b57", "#120d26"], floor: "#1a1330", gloss: 0.24, key: "#ffffff", sky: "#a58bff", lamps: ["#8b5cff", "#00d4ff", "#c04bff"], strength: [2.5, 1.35] },
  party: { wall: ["#ffdce8", "#ffcbdc"], floor: "#ffcbdc", gloss: 0.7, key: "#fff4e6", sky: "#ffe6f2", props: "party", strength: [2.2, 1.5] },
  pitch: { wall: ["#16325c", "#0b1a33"], floor: "#ffffff", floorArt: turf, tile: 0.5, gloss: 0.95, key: "#fffbe9", sky: "#a9c6ff", lamps: ["#fff6d8", "#ffffff", "#dfeaff"], strength: [2.8, 1.3] },
  christmas: { wall: ["#0f4030", "#0a2a21"], floor: "#7d1420", gloss: 0.6, key: "#ffe3b8", sky: "#ffdcb0", lamps: ["#ffd27a", "#ff9e57", "#fff0c4"], props: "christmas", strength: [2.7, 1.15] },
};

function painted(size: number, paint: (context: CanvasRenderingContext2D, size: number) => void): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  paint(canvas.getContext("2d")!, size);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Chão que sobe numa curva e vira parede, como o fundo infinito de estúdio de foto. */
function cove(width: number, front: number, back: number, high: number, bend: number): BufferGeometry {
  const profile: [z: number, y: number][] = [[front, 0], [-back + bend, 0]];
  for (let i = 1; i <= 24; i++) {
    const angle = (i / 24) * (Math.PI / 2);
    profile.push([-back + bend - Math.sin(angle) * bend, bend - Math.cos(angle) * bend]);
  }
  profile.push([-back, high]);
  const points: number[] = [];
  const uv: number[] = [];
  const faces: number[] = [];
  profile.forEach(([z, y], i) => {
    points.push(-width / 2, y, z, width / 2, y, z);
    uv.push(0, y / high, 1, y / high);
    if (i) faces.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

/** Vaso com planta e livros, longe o bastante para saírem desfocados. */
function home(radius: number): Group {
  const group = new Group();
  const matte = (color: string, roughness = 0.75) => new MeshStandardMaterial({ color, roughness });
  const plant = new Group();
  const pot = new Mesh(new CylinderGeometry(0.34, 0.26, 0.5, 40), matte("#f2ece2", 0.5));
  pot.position.y = 0.25;
  plant.add(pot);
  const leaf = new SphereGeometry(1, 20, 14);
  const greens = ["#3f7d4b", "#4f9259", "#2f6640"].map((color) => matte(color, 0.6));
  for (let i = 0; i < 26; i++) {
    const angle = i * 2.4;
    const lean = 0.25 + chance(i, 31) * 0.75;
    const long = 0.42 + chance(i, 32) * 0.3;
    const blade = new Mesh(leaf, greens[i % 3]);
    blade.scale.set(0.1, long, 0.03);
    blade.position.y = long * 0.9;
    const arm = new Group();
    arm.add(blade);
    arm.position.y = 0.45;
    arm.rotation.set(0, angle, lean * 0.95);
    plant.add(arm);
  }
  plant.scale.setScalar(radius * 1.05);
  plant.position.set(-radius * 1.95, 0, -radius * 2.1);
  group.add(plant);
  [["#b5543f", 1.25, 0.2], ["#e9d9b8", 1.12, 0.16], ["#2f4858", 1, 0.18]].reduce((y, [color, wide, thick], i) => {
    const book = new Mesh(new BoxGeometry(Number(wide), Number(thick), 0.8), matte(String(color)));
    book.scale.setScalar(radius);
    book.position.set(radius * 1.9, (y + Number(thick) / 2) * radius, -radius * 2.2);
    book.rotation.y = -0.25 + i * 0.13;
    group.add(book);
    return y + Number(thick);
  }, 0);
  return group;
}

/** Confete e bolas de festa, ou bolas e presentes de Natal, dos lados e atrás: nunca na frente da peça. */
function props(kind: "party" | "christmas" | "home", radius: number): Group {
  if (kind === "home") return home(radius);
  const group = new Group();
  const colors = kind === "party" ? ["#ff7da8", "#ffd166", "#7bdff2", "#b79cff", "#ffffff"] : ["#d4af37", "#b3202c", "#f3ead7", "#1f6b4a"];
  const shiny = colors.map((color) => new MeshPhysicalMaterial({ color, roughness: kind === "party" ? 0.35 : 0.22, metalness: kind === "party" ? 0 : 0.35, clearcoat: 0.6 }));
  const ball = new SphereGeometry(1, 40, 28);
  const put = (x: number, z: number, size: number, tone: number, y = size) => {
    const mesh = new Mesh(ball, shiny[tone % shiny.length]);
    mesh.scale.setScalar(size);
    mesh.position.set(x, y, z);
    group.add(mesh);
  };
  const spots: [number, number, number][] = [[-1.75, -1.2, 0.34], [-1.25, -1.75, 0.22], [1.7, -1.35, 0.3], [2.2, -0.75, 0.18], [1.2, -1.95, 0.24], [-2.25, -0.5, 0.16]];
  spots.forEach(([x, z, size], i) => put(x * radius, z * radius, size * radius, i));
  if (kind === "party") {
    const paper = new CylinderGeometry(1, 1, 0.12, 14);
    for (let i = 0; i < 90; i++) {
      const angle = chance(i, 11) * Math.PI * 2;
      const far = (1.25 + chance(i, 12) * 1.5) * radius;
      const mesh = new Mesh(paper, shiny[i % shiny.length]);
      mesh.scale.setScalar(radius * (0.022 + chance(i, 13) * 0.018));
      mesh.position.set(Math.cos(angle) * far, radius * 0.004, Math.sin(angle) * far);
      group.add(mesh);
    }
  } else {
    const box = new BoxGeometry(1, 1, 1);
    const gift = (x: number, z: number, size: number, paper: number, ribbon: number, turn: number) => {
      const one = new Group();
      const body = new Mesh(box, shiny[paper]);
      body.scale.set(size, size * 0.72, size);
      body.position.y = size * 0.36;
      one.add(body);
      for (const across of [true, false]) {
        const band = new Mesh(box, shiny[ribbon]);
        band.scale.set(across ? size * 1.02 : size * 0.16, size * 0.74, across ? size * 0.16 : size * 1.02);
        band.position.y = size * 0.362;
        one.add(band);
      }
      one.position.set(x, 0, z);
      one.rotation.y = turn;
      group.add(one);
    };
    gift(-1.55 * radius, -1.55 * radius, 0.75 * radius, 2, 1, 0.4);
    gift(1.5 * radius, -1.7 * radius, 0.6 * radius, 1, 0, -0.5);
  }
  return group;
}

/** Discos de luz fora de foco, no fundo. */
function lamps(colors: string[], radius: number, high: number): Group {
  const group = new Group();
  const disc = painted(128, (context) => {
    const glow = context.createRadialGradient(64, 64, 0, 64, 64, 62);
    glow.addColorStop(0, "rgba(255,255,255,.5)");
    glow.addColorStop(0.82, "rgba(255,255,255,.62)");
    glow.addColorStop(0.92, "rgba(255,255,255,.85)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, 128, 128);
  });
  for (let i = 0; i < 34; i++) {
    const material = new MeshBasicMaterial({ map: disc, color: colors[i % colors.length], transparent: true, opacity: 0.1 + chance(i, 21) * 0.3, blending: AdditiveBlending, depthWrite: false });
    const mesh = new Mesh(new PlaneGeometry(1, 1), material);
    mesh.scale.setScalar(radius * (0.22 + chance(i, 22) * 0.5));
    mesh.position.set((chance(i, 23) - 0.5) * radius * 11, radius * 0.9 + chance(i, 24) * high * 0.8, -radius * (3.2 + chance(i, 25) * 0.4));
    mesh.renderOrder = 2;
    group.add(mesh);
  }
  return group;
}

/** Pontos bem espalhados no quadrado, sem repetir fileira: a média fica lisa com poucos quadros. */
const halton = (index: number, base: number) => {
  let [f, r, i] = [1, 0, index + 1];
  while (i > 0) {
    f /= base;
    r += f * (i % base);
    i = Math.floor(i / base);
  }
  return r;
};

const SCREEN = /* glsl */ `varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Desenha a foto aos poucos no canvas recebido. Um estúdio por janela aberta; `dispose` no fim. */
export class PhotoStudio {
  private renderer: WebGLRenderer;
  private environment: Texture;
  private camera = new PerspectiveCamera(24, 1, 0.1, 500);
  private flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad = new Mesh(new PlaneGeometry(2, 2));
  private sum: WebGLRenderTarget | null = null;
  private one: WebGLRenderTarget | null = null;
  private add = new ShaderMaterial({
    uniforms: { frame: { value: null }, share: { value: 1 } },
    vertexShader: SCREEN,
    fragmentShader: /* glsl */ `uniform sampler2D frame; uniform float share; varying vec2 at; void main() { gl_FragColor = vec4(min(texture2D(frame, at).rgb, vec3(12.0)) * share, share); }`,
    blending: AdditiveBlending,
    premultipliedAlpha: true,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  private finish = new ShaderMaterial({
    uniforms: { sum: { value: null } },
    vertexShader: SCREEN,
    // Escurece de leve os cantos e passa a média para as cores da tela.
    fragmentShader: /* glsl */ `uniform sampler2D sum; varying vec2 at;
      void main() {
        vec4 total = texture2D(sum, at);
        vec2 away = at - 0.5;
        gl_FragColor = vec4(total.rgb / max(total.a, 1e-4) * (1.0 - dot(away, away) * 0.42), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthTest: false,
    depthWrite: false,
  });
  private run = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.autoClear = false;
    const pmrem = new PMREMGenerator(this.renderer);
    this.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.quad.frustumCulled = false;
  }

  /** Para a foto em andamento, se houver. */
  stop() {
    this.run++;
  }

  /**
   * Fotografa a peça. `piece` devolve um grupo novo, que é descartado no fim. `onProgress` recebe de 0 a 1.
   * Devolve falso quando outra foto começou no meio.
   */
  async shoot(piece: () => Group, shot: Shot, samples: number, onProgress: (share: number) => void): Promise<boolean> {
    const run = ++this.run;
    const { width, height } = FRAMES[shot.frame];
    const look = LOOKS[shot.scene];
    const scene = new Scene();
    const trash: (BufferGeometry | Material | Texture)[] = [];

    const model = piece();
    model.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      node.castShadow = node.receiveShadow = true;
      const old = node.material as MeshStandardMaterial | MeshBasicMaterial;
      if (old instanceof MeshStandardMaterial) {
        old.roughness = 0.42;
        old.envMapIntensity = 0.45;
      }
    });
    const stand = new Group();
    stand.add(model);
    stand.rotation.y = (shot.turn * Math.PI) / 180;
    scene.add(stand);
    stand.updateMatrixWorld(true);
    const box = new Box3().setFromObject(stand);
    const sphere = box.getBoundingSphere(new Sphere());
    stand.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
    const center = new Vector3(0, (box.max.y - box.min.y) / 2, 0);
    const r = sphere.radius;

    scene.environment = this.environment;
    scene.environmentIntensity = 0.35;

    // Fundo: mesa e parede numa peça só, com o degradê e a textura do cenário.
    const wide = r * 26;
    const high = r * 12;
    const wall = painted(256, (context, size) => {
      const fade = context.createLinearGradient(0, 0, 0, size);
      fade.addColorStop(0, look.wall[0]);
      fade.addColorStop(1, look.wall[1]);
      context.fillStyle = fade;
      context.fillRect(0, 0, size, size);
    });
    const split = Boolean(look.floorArt) || look.wall[1] !== look.floor;
    const backdrop = new Mesh(cove(wide, r * 12, r * 4.2, high, split ? 0.001 : r * 2), new MeshStandardMaterial({ map: wall, roughness: 0.9, envMapIntensity: 0.4 }));
    backdrop.receiveShadow = true;
    scene.add(backdrop);
    if (split) {
      const art = look.floorArt && painted(SIZE, look.floorArt);
      if (art) {
        art.wrapS = art.wrapT = RepeatWrapping;
        art.repeat.setScalar((26 / 4) * (look.tile ?? 0.5));
      }
      const table = new Mesh(new PlaneGeometry(wide, wide).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: look.floor, map: art ?? null, roughness: look.gloss, envMapIntensity: 0.6 }));
      table.position.set(0, 0.002, wide / 2 - r * 4.2);
      table.receiveShadow = true;
      scene.add(table);
      if (art) trash.push(art);
    }
    trash.push(wall);
    if (look.lamps) scene.add(lamps(look.lamps, r, high * 0.5));
    if (look.props) {
      const extras = props(look.props, r * 0.95);
      extras.traverse((node) => {
        if (node instanceof Mesh) node.castShadow = node.receiveShadow = true;
      });
      scene.add(extras);
    }

    const [keyPower, skyPower] = look.strength;
    const light = (color: string) => {
      const lamp = new DirectionalLight(new Color(color), 1);
      lamp.castShadow = true;
      lamp.shadow.mapSize.setScalar(2048);
      Object.assign(lamp.shadow.camera, { left: -r * 4, right: r * 4, top: r * 4, bottom: -r * 4, near: 0.1, far: r * 40 });
      lamp.shadow.normalBias = r * 0.006;
      lamp.shadow.bias = -0.0004;
      lamp.target.position.copy(center);
      scene.add(lamp, lamp.target);
      return lamp;
    };
    const key = light(look.key);
    const sky = light(look.sky);
    // Um pouco de luz de quem fotografa: sem ela, branco virado para a câmera sai cinza.
    const fill = new DirectionalLight(0xffffff, 0.75);
    fill.position.set(r * 1.5, center.y + r * 2.5, r * 10);
    fill.target.position.copy(center);
    scene.add(fill, fill.target);
    if (look.window) {
      // Caixilho entre o sol e a mesa: a luz chega em quadros, como a de uma janela.
      const frame = new MeshBasicMaterial({ colorWrite: false, depthWrite: false });
      const direction = new Vector3(-0.62, 0.72, 0.55).normalize();
      const bars = new Group();
      for (let i = -1; i <= 1; i++) {
        for (const upright of [true, false]) {
          const bar = new Mesh(new BoxGeometry(upright ? r * 0.16 : r * 7, upright ? r * 7 : r * 0.16, r * 0.05), frame);
          bar.position.set(upright ? i * r * 1.9 : 0, upright ? 0 : i * r * 1.9, 0);
          bar.castShadow = true;
          bars.add(bar);
        }
      }
      bars.position.copy(direction).multiplyScalar(r * 9).add(center);
      bars.lookAt(center);
      scene.add(bars);
    }

    // Câmera: afasta até a peça caber na largura e na altura.
    const camera = this.camera;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const vertical = (camera.fov * Math.PI) / 180;
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * camera.aspect);
    const distance = ((r / Math.sin(Math.min(vertical, horizontal) / 2)) * 1.16) / shot.zoom;
    const rise = (shot.height * Math.PI) / 180;
    const eye = new Vector3(0, center.y + Math.sin(rise) * distance, Math.cos(rise) * distance);
    const aim = center.clone();

    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    if (this.sum?.width !== width || this.sum.height !== height) {
      this.sum?.dispose();
      this.one?.dispose();
      this.sum = new WebGLRenderTarget(width, height, { type: FloatType, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false });
      this.one = new WebGLRenderTarget(width, height, { type: HalfFloatType, samples: 0 });
    }
    const clean = () => {
      scene.traverse((node) => {
        if (!(node instanceof Mesh)) return;
        node.geometry.dispose();
        trash.push(node.material as Material);
      });
      key.shadow.map?.dispose();
      sky.shadow.map?.dispose();
      for (const item of new Set(trash)) item.dispose();
    };

    this.renderer.setRenderTarget(this.sum);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.clear();
    const from = new Vector3(-0.62, 0.72, 0.55).normalize();
    for (let i = 0; i < samples; i++) {
      if (run !== this.run) {
        clean();
        return false;
      }
      const [u, v, s, t, a, b, c, d] = [2, 3, 5, 7, 11, 13, 17, 19].map((base) => halton(i, base));
      // A luz principal é um painel grande: cada quadro acende um ponto dele.
      const spread = look.window ? 0.1 : 0.42;
      key.position.set(from.x + (u - 0.5) * spread, from.y + (v - 0.5) * spread, from.z + (s - 0.5) * spread).multiplyScalar(r * 14).add(center);
      key.intensity = keyPower;
      // O resto vem do céu, de toda parte, mais de cima do que dos lados.
      const angle = t * Math.PI * 2;
      const up = Math.sqrt(1 - a * 0.94);
      const side = Math.sqrt(1 - up * up);
      sky.position.set(Math.cos(angle) * side, up, Math.sin(angle) * side).multiplyScalar(r * 14).add(center);
      sky.intensity = skyPower;
      // Tremer a câmera em volta do ponto focado desfoca o que está longe da peça.
      const lens = distance * 0.0042 * Math.sqrt(b);
      camera.position.set(eye.x + Math.cos(c * Math.PI * 2) * lens, eye.y + Math.sin(c * Math.PI * 2) * lens, eye.z);
      camera.lookAt(aim);
      camera.setViewOffset(width, height, u - 0.5, d - 0.5, width, height);

      this.renderer.toneMapping = NoToneMapping;
      this.renderer.setRenderTarget(this.one);
      this.renderer.setClearColor(new Color(look.wall[0]), 1);
      this.renderer.clear();
      this.renderer.render(scene, camera);
      this.add.uniforms.frame.value = this.one!.texture;
      this.draw(this.add, this.sum);
      if (i === 3 || i % 12 === 11 || i === samples - 1) {
        this.finish.uniforms.sum.value = this.sum.texture;
        this.renderer.toneMapping = NeutralToneMapping;
        this.renderer.toneMappingExposure = 0.92;
        this.draw(this.finish, null);
        onProgress((i + 1) / samples);
      }
      if (i % 4 === 3) await new Promise((next) => setTimeout(next));
    }
    camera.clearViewOffset();
    clean();
    return true;
  }

  private draw(material: ShaderMaterial, target: WebGLRenderTarget | null) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quad, this.flat);
  }

  toBlob(): Promise<Blob> {
    return new Promise((resolve, reject) => this.canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("O navegador não gerou a imagem."))), "image/jpeg", 0.93));
  }

  dispose() {
    this.stop();
    this.sum?.dispose();
    this.one?.dispose();
    this.environment.dispose();
    this.add.dispose();
    this.finish.dispose();
    this.quad.geometry.dispose();
    this.renderer.dispose();
  }
}
