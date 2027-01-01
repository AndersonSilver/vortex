/**
 * O enxame do palco: milhares de partículas, cada uma presa por uma mola ao seu lugar na forma. Trocar a forma é só
 * trocar os lugares; o mouse empurra as que estão no caminho e elas voltam sozinhas.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, MathUtils, PerspectiveCamera, Points, Scene, ShaderMaterial, Vector3, WebGLRenderer } from "three";
import { calm } from "../motion";
import type { Cloud } from "./clouds";

const STEP = 1 / 60;
/** A lente e o ângulo em que o palco 3D mostra a peça: a nuvem termina em cima dela. O gerador entrega a frente da peça virada para o x. */
const LENS = 32;
export const PIECE_YAW = 1.22;
export const PIECE_TILT = 0.2;
/** Até onde o mouse alcança, com a forma medindo 2 de altura. */
const REACH = 0.36;

const VERTEX = `
attribute vec3 tone;
attribute vec2 seed;
attribute float heat;
uniform float scale;
uniform float front;
uniform float time;
varying vec3 vTone;
varying float vAlpha;
void main() {
  vec4 at = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * at;
  float glint = 0.72 + 0.28 * sin(time * (0.6 + seed.x * 1.8) + seed.y * 40.0);
  float line = exp(-pow((position.y - front) / 0.035, 2.0));
  float big = 0.6 + 1.3 * pow(seed.x, 6.0);
  gl_PointSize = max(1.0, big * (1.0 + heat * 0.7 + line * 0.5) * scale / -at.z);
  vTone = mix(tone, vec3(1.0), clamp(heat * 0.5 + line * 0.75, 0.0, 1.0));
  vAlpha = (0.34 + 0.5 * seed.y) * glint + heat * 0.35 + line * 0.5;
}`;
const FRAGMENT = `
uniform float shine;
varying vec3 vTone;
varying float vAlpha;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float soft = 1.0 - smoothstep(0.45, 1.0, r);
  if (soft <= 0.0) discard;
  gl_FragColor = vec4(vTone, soft * vAlpha * shine);
}`;

const PALE = new Color("#b9a8ff");

export class Swarm {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private body = new Group();
  private camera = new PerspectiveCamera(LENS, 1, 0.1, 100);
  private geometry = new BufferGeometry();
  private material: ShaderMaterial;
  private watcher: ResizeObserver;
  private frame = 0;
  private last = 0;
  private debt = 0;
  private time = Math.random() * 20;
  private still = calm();

  private cloud: Cloud | null = null;
  private place: Float32Array;
  private speed: Float32Array;
  private tone: Float32Array;
  private toneGoal: Float32Array;
  private heat: Float32Array;
  private seed: Float32Array;
  /** Mola, sorteio de quem já está na forma, atraso da troca, e raio, ângulo e altura na órbita. */
  private traits: Float32Array;
  private coloring = false;

  private pad = 0;
  private padNow = 0;
  private away = 0;
  private yaw = 0;
  private tilt = 0;
  private shine = 0;
  private built = 0;

  /** Quanto da forma já está de pé, de 0 a 1. O resto gira em volta. */
  progress = 1;
  /** Quanto da cor da nuvem aparece. */
  private tint = 0;
  /** Apaga aos poucos, para a peça de verdade aparecer. */
  leaving = false;

  private pointer = { x: 0, y: 0, speedX: 0, speedY: 0, on: false, seen: 0 };

  constructor(
    private box: HTMLElement,
    canvas: HTMLCanvasElement,
    readonly count: number,
  ) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: "low-power" });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.place = new Float32Array(count * 3);
    this.speed = new Float32Array(count * 3);
    this.tone = new Float32Array(count * 3);
    this.toneGoal = new Float32Array(count * 3);
    this.heat = new Float32Array(count);
    this.seed = new Float32Array(count * 2);
    this.traits = new Float32Array(count * 6);
    for (let i = 0; i < count; i++) {
      // Começam soltas pelo palco e se juntam.
      const [angle, r] = [Math.random() * Math.PI * 2, 1.2 + Math.random() * 1.6];
      this.place.set([Math.cos(angle) * r, (Math.random() - 0.5) * 2.6, Math.sin(angle) * r * 0.6], i * 3);
      this.seed.set([Math.random(), Math.random()], i * 2);
      // Três braços, como os da marca.
      const arm = (Math.floor(Math.random() * 3) / 3) * Math.PI * 2;
      const out = Math.random() ** 1.4;
      this.traits.set([14 + Math.random() * 26, Math.random(), Math.random() * 0.45, out, arm + out * 2.4 + (Math.random() - 0.5) * 0.9, (Math.random() + Math.random() - 1) * 0.16], i * 6);
    }
    this.paint();
    this.tone.set(this.toneGoal);

    const live = (array: Float32Array, size: number) => {
      const attribute = new BufferAttribute(array, size);
      attribute.setUsage(DynamicDrawUsage);
      return attribute;
    };
    this.geometry.setAttribute("position", live(this.place, 3));
    this.geometry.setAttribute("tone", live(this.tone, 3));
    this.geometry.setAttribute("heat", live(this.heat, 1));
    this.geometry.setAttribute("seed", new BufferAttribute(this.seed, 2));
    this.material = new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: { scale: { value: 1 }, front: { value: 9 }, time: { value: 0 }, shine: { value: 0 } },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: AdditiveBlending,
    });
    const points = new Points(this.geometry, this.material);
    points.frustumCulled = false;
    this.body.add(points);
    this.scene.add(this.body);

    this.watcher = new ResizeObserver(() => this.resize());
    this.watcher.observe(box);
    this.resize();
    if (!this.still) {
      box.addEventListener("pointermove", this.onMove);
      box.addEventListener("pointerleave", this.onLeave);
      box.addEventListener("pointercancel", this.onLeave);
    }
    this.frame = requestAnimationFrame(this.tick);
  }

  private onMove = (event: PointerEvent) => {
    const { left, top, width, height } = this.box.getBoundingClientRect();
    const [x, y] = [((event.clientX - left) / width) * 2 - 1, 1 - ((event.clientY - top) / height) * 2];
    const { pointer } = this;
    const passed = Math.max(8, event.timeStamp - pointer.seen) / 1000;
    if (pointer.on && passed < 0.2) {
      pointer.speedX = MathUtils.clamp((x - pointer.x) / passed, -9, 9);
      pointer.speedY = MathUtils.clamp((y - pointer.y) / passed, -9, 9);
    }
    Object.assign(pointer, { x, y, on: true, seen: event.timeStamp });
  };
  private onLeave = () => {
    this.pointer.on = false;
  };

  /** Troca a forma. As partículas saem em redemoinho e chegam cada uma a seu tempo. */
  take(cloud: Cloud) {
    const first = !this.cloud;
    this.cloud = cloud;
    this.paint();
    for (let i = 0; i < this.count; i++) {
      this.traits[i * 6 + 2] = Math.random() * (first ? 0.25 : 0.45);
      if (first || this.still) continue;
      const [x, z] = [this.place[i * 3], this.place[i * 3 + 2]];
      const push = 1.1 + Math.random() * 1.7;
      this.speed[i * 3] += -z * push + x * 0.5;
      this.speed[i * 3 + 1] += (Math.random() - 0.4) * 0.9;
      this.speed[i * 3 + 2] += x * push + z * 0.5;
    }
    this.wake();
  }

  /** O pedaço de baixo do palco, em pontos da tela, que fica para o texto. */
  set below(pixels: number) {
    this.pad = pixels;
    this.wake();
  }
  set color(share: number) {
    if (Math.abs(share - this.tint) < 0.015) return;
    this.tint = share;
    this.paint();
    this.wake();
  }

  private paint() {
    const colors = this.cloud?.colors;
    const own = colors ? this.tint : 0;
    for (let i = 0; i < this.count; i++) {
      // Do branco ao lilás, cada uma com o seu tom.
      const white = this.seed[i * 2] ** 0.7;
      const pale = [PALE.r + (1 - PALE.r) * white, PALE.g + (1 - PALE.g) * white, 1];
      for (let k = 0; k < 3; k++) this.toneGoal[i * 3 + k] = pale[k] + (colors ? (colors[i * 3 + k] - pale[k]) * own : 0);
    }
    this.coloring = true;
  }

  private resize() {
    const { clientWidth: width, clientHeight: height } = this.box;
    if (!width || !height) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.wake();
  }

  private wake() {
    if (this.still) this.last = 0;
  }

  /** A que distância a forma cabe no palco, sobrando o lugar do texto. */
  private distance(): number {
    const vertical = Math.tan((LENS * Math.PI) / 360);
    const { cloud, box, pad } = this;
    if (cloud?.sphere) return (cloud.sphere / Math.sin(Math.atan(vertical * Math.min(1, this.camera.aspect)))) * 1.1;
    const [wide, tall] = cloud?.half ?? [1, 1];
    const free = Math.max(0.35, 1 - pad / Math.max(1, box.clientHeight));
    return Math.max(tall / (vertical * free * 0.8), wide / (vertical * this.camera.aspect * 0.84)) + 0.3;
  }

  private tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick);
    const { clientWidth: width, clientHeight: height } = this.box;
    if (!width || !height) return;
    if (this.still) {
      // Sem animação: um quadro só, a cada mudança.
      if (this.last) return;
      this.last = 1;
      this.settle();
      this.render(height);
      return;
    }
    const { top, bottom } = this.box.getBoundingClientRect();
    const passed = Math.min(0.05, (now - (this.last || now)) / 1000);
    this.last = now;
    if (bottom < 0 || top > window.innerHeight) return;
    this.debt += passed;
    while (this.debt >= STEP) {
      this.debt -= STEP;
      this.step();
    }
    this.render(height);
  };

  /** Direto no lugar, para quem pediu menos movimento. */
  private settle() {
    const points = this.cloud?.points;
    if (points) this.place.set(points);
    this.tone.set(this.toneGoal);
    this.away = this.distance();
    this.padNow = this.cloud?.sphere ? 0 : this.pad;
    this.shine = this.leaving ? 0 : 1;
    [this.yaw, this.tilt] = [0.3, 0.1];
  }

  private step() {
    const { place, speed, heat, traits, seed, count, cloud, pointer } = this;
    this.time += STEP;
    const { time } = this;
    const ease = (from: number, to: number, rate: number) => from + (to - from) * (1 - Math.exp(-STEP * rate));
    const landing = !!cloud?.sphere;
    this.away = this.away ? ease(this.away, this.distance(), 2.6) : this.distance();
    this.padNow = ease(this.padNow, landing ? 0 : this.pad, 3.2);
    this.shine = ease(this.shine, this.leaving ? 0 : 1, this.leaving ? 3 : 1.8);
    this.built = ease(this.built, this.progress, 1.3);
    const sway = Math.sin(time * 0.38) * 0.42;
    this.yaw = ease(this.yaw, landing ? PIECE_YAW : sway + (pointer.on ? pointer.x * 0.3 : 0), landing ? 4 : 2.2);
    this.tilt = ease(this.tilt, landing ? PIECE_TILT : 0.07 + (pointer.on ? -pointer.y * 0.16 : 0), landing ? 4 : 2.2);
    this.aim();

    // O raio do mouse, visto de dentro da nuvem.
    const from = this.body.worldToLocal(this.camera.position.clone());
    const to = this.body.worldToLocal(new Vector3(pointer.x, pointer.y, 0.5).unproject(this.camera));
    const ray = to.sub(from).normalize();
    const turned = (x: number, y: number) => new Vector3(x, y, 0).applyQuaternion(this.camera.quaternion).applyQuaternion(this.body.quaternion.clone().invert());
    const half = Math.tan((LENS * Math.PI) / 360) * this.away;
    const wind = turned(pointer.speedX * half * this.camera.aspect, pointer.speedY * half);
    const gust = Math.min(1, wind.length() / 5);
    pointer.speedX *= 0.9;
    pointer.speedY *= 0.9;
    const size = landing ? cloud.sphere! / 1.25 : 1;
    const reach = REACH * size;

    const moving = this.built < 0.995;
    const front = -1 + 2 * this.built;
    const loose = (0.006 + 0.03 * (1 - this.built)) * size;
    // A órbita cabe no palco: em tela estreita ela chega mais perto.
    const room = Math.min(1.75, Math.max(0.8, half * this.camera.aspect * 0.92));
    const idle = cloud ? 0.965 : 0;
    const points = cloud?.points;
    for (let i = 0; i < count; i++) {
      const [a, b, c, t] = [i * 3, i * 3 + 1, i * 3 + 2, i * 6];
      if (traits[t + 2] > 0) traits[t + 2] -= STEP;
      const late = traits[t + 2] > 0;
      const chance = traits[t + 1];
      // Uma parte já desenha a forma inteira; as outras entram de baixo para cima, como na impressora.
      const settled = points && (landing || (chance < idle && (!moving || chance < 0.46 || points[b] < front)));
      let x: number, y: number, z: number;
      if (settled) {
        const swing = time * (0.7 + seed[i * 2] * 0.9) + seed[i * 2 + 1] * 50;
        x = points![a] + Math.sin(swing) * loose;
        y = points![b] + Math.sin(swing * 1.3 + 2) * loose;
        z = points![c] + Math.cos(swing * 0.9) * loose;
      } else {
        const r = room * (0.62 + 0.38 * traits[t + 3]);
        const angle = traits[t + 4] + (time * 0.62) / (0.35 + traits[t + 3]);
        x = Math.cos(angle) * r;
        z = Math.sin(angle) * r;
        y = -0.34 + traits[t + 5] + x * 0.22;
      }
      const spring = (late ? 1.2 : traits[t]) * (landing ? 1.7 : 1);
      const drag = late ? 1.4 : 1.35 * Math.sqrt(spring);
      let [forceX, forceY, forceZ] = [spring * (x - place[a]) - drag * speed[a], spring * (y - place[b]) - drag * speed[b], spring * (z - place[c]) - drag * speed[c]];
      if (pointer.on) {
        const [dx, dy, dz] = [place[a] - from.x, place[b] - from.y, place[c] - from.z];
        const along = dx * ray.x + dy * ray.y + dz * ray.z;
        const [ox, oy, oz] = [dx - along * ray.x, dy - along * ray.y, dz - along * ray.z];
        const off = Math.sqrt(ox * ox + oy * oy + oz * oz);
        if (off < reach) {
          const near = (1 - off / reach) ** 2;
          const push = (near * (8 + 44 * gust) * size) / (off + 0.02);
          const carry = near * 7;
          forceX += ox * push + wind.x * carry;
          forceY += oy * push + wind.y * carry;
          forceZ += oz * push + wind.z * carry;
        }
      }
      speed[a] += forceX * STEP;
      speed[b] += forceY * STEP;
      speed[c] += forceZ * STEP;
      place[a] += speed[a] * STEP;
      place[b] += speed[b] * STEP;
      place[c] += speed[c] * STEP;
      const fast = Math.min(1, (Math.abs(speed[a]) + Math.abs(speed[b]) + Math.abs(speed[c])) * 0.22);
      heat[i] += ((settled ? fast : 0) - heat[i]) * 0.12;
    }
    if (this.coloring) {
      let most = 0;
      for (let i = 0; i < count * 3; i++) {
        const gap = this.toneGoal[i] - this.tone[i];
        this.tone[i] += gap * 0.05;
        most = Math.max(most, Math.abs(gap));
      }
      this.coloring = most > 0.004;
    }
  }

  private aim() {
    const { camera, body, away, yaw, tilt, box } = this;
    const landing = !!this.cloud?.sphere;
    // A peça pronta é vista da câmera do palco; as nuvens giram no lugar.
    const [around, above] = [yaw, tilt];
    camera.position.set(Math.cos(above) * Math.sin(around) * away, Math.sin(above) * away, Math.cos(above) * Math.cos(around) * away);
    camera.lookAt(0, 0, 0);
    camera.near = Math.max(0.05, away - 4);
    camera.far = away + 6;
    const { clientWidth: width, clientHeight: height } = box;
    if (this.padNow > 0.5 || !landing) camera.setViewOffset(width, height, 0, this.padNow / 2, width, height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    body.updateMatrixWorld();
  }

  private render(height: number) {
    this.aim();
    const { uniforms } = this.material;
    const ratio = this.renderer.getPixelRatio();
    uniforms.scale.value = (Math.min(height, 620 + height * 0.3) * ratio * 0.0062) / Math.tan((LENS * Math.PI) / 360);
    uniforms.time.value = this.time;
    uniforms.shine.value = this.shine;
    uniforms.front.value = !this.still && this.cloud && !this.cloud.sphere && this.built < 0.985 && this.progress < 1 ? -1 + 2 * this.built : 99;
    for (const name of ["position", "tone", "heat"]) this.geometry.getAttribute(name).needsUpdate = true;
    if (!this.renderer.getContext().isContextLost()) this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.watcher.disconnect();
    this.box.removeEventListener("pointermove", this.onMove);
    this.box.removeEventListener("pointerleave", this.onLeave);
    this.box.removeEventListener("pointercancel", this.onLeave);
    this.geometry.dispose();
    this.material.dispose();
    this.renderer.dispose();
    const { domElement } = this.renderer;
    // Fora da página de vez, a placa de vídeo é devolvida na hora. Em desenvolvimento o mesmo canvas volta a ser usado.
    window.setTimeout(() => !domElement.isConnected && this.renderer.forceContextLoss(), 400);
  }
}
