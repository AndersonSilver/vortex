import { useEffect, useRef } from "react";
import { calm } from "../../studio/motion";

const VERTEX = `#version 300 es
void main() {
  vec2 corner = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

/**
 * Tudo é medido a partir de onde a peça pisa, com a altura do palco valendo 1. A cor sai com alfa zero,
 * que soma luz ao que está atrás em vez de cobrir.
 */
const FRAGMENT = `#version 300 es
precision highp float;
uniform vec3 floorAt; // x e y do chão e altura do palco, em pixels do quadro
uniform vec3 tone;
uniform float time;
uniform float power;
out vec4 color;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float mist(vec2 p) {
  return noise(p) * 0.55 + noise(p * 2.1 + 7.3) * 0.3 + noise(p * 4.3 - 3.1) * 0.15;
}

void main() {
  vec2 p = (gl_FragCoord.xy - floorAt.xy) / floorAt.z;
  float wall = smoothstep(-0.02, 0.12, p.y);

  // Facho: sai de cima do quadro e abre até o chão.
  float down = 1.34 - p.y;
  float lean = p.x + (p.y - 0.1) * 0.05;
  float wide = 0.07 + down * 0.36;
  float haze = mist(vec2(p.x * 1.5 + time * 0.035, p.y * 1.1 - time * 0.05));
  float cone = exp(-pow(abs(lean) / wide, 2.6) * 1.5);
  float beam = cone * (0.34 + 0.5 * smoothstep(0.2, 1.3, p.y)) * (0.5 + haze);
  float core = exp(-pow(lean / (wide * 0.38), 2.0)) * smoothstep(0.1, 1.25, p.y) * 0.3;

  // Clarão na parede, atrás da peça.
  float halo = exp(-dot((p - vec2(0.0, 0.5)) * vec2(0.92, 1.25), (p - vec2(0.0, 0.5)) * vec2(0.92, 1.25)) * 2.6);

  // Camadas de impressão: fatias empilhadas que ondulam, só onde a luz bate.
  float swell = mist(vec2(p.x * 0.85 - time * 0.018, p.y * 0.8 + time * 0.012)) - 0.5;
  float stack = (p.y + swell * 0.62) * 25.0;
  float edge = abs(fract(stack) - 0.5);
  float thin = fwidth(stack);
  float line = 1.0 - smoothstep(thin * 0.35, thin * 1.35, edge);
  // Some onde as fatias se apertam demais para o quadro.
  line *= 1.0 - smoothstep(0.22, 0.5, thin);
  // Do lado do título a luz chega fraca: a letra vem primeiro.
  vec2 r = (p - vec2(0.0, 0.62)) * vec2(p.x < 0.0 ? 0.98 : 0.7, 1.15);
  float reach = exp(-dot(r, r) * 2.2);
  float layers = line * reach * (0.55 + 0.45 * noise(vec2(p.x * 1.3 + time * 0.06, floor(stack + 0.5) * 0.7)));

  // Chão: a poça de luz e o rastro claro do facho.
  vec2 g = vec2(p.x, p.y - 0.045);
  float pool = exp(-dot(g * vec2(1.25, 8.5), g * vec2(1.25, 8.5)));
  float sheen = exp(-dot(g * vec2(1.9, 26.0), g * vec2(1.9, 26.0)));

  vec3 violet = vec3(0.46, 0.30, 0.98);
  vec3 pale = vec3(0.80, 0.74, 1.0);
  vec3 lit = mix(violet, tone, 0.42);
  vec3 light = vec3(0.0);
  light += mix(lit, violet, 0.45) * beam * 0.40 * wall;
  light += pale * core * 0.42 * wall;
  light += lit * halo * 0.23 * wall;
  light += mix(lit, pale, 0.45) * layers * 0.20 * wall;
  light += lit * pool * 0.34 + pale * sheen * 0.13;
  // Acaba antes da faixa do nome, sem linha de corte.
  light *= smoothstep(-0.10, 0.03, p.y) * power;
  // Grão fino: sem ele o degradê escuro aparece em faixas.
  light += (hash(gl_FragCoord.xy + fract(time) * 61.0) - 0.5) / 160.0 * step(0.004, light.b);
  color = vec4(max(light, 0.0), 0.0);
}`;

const UNIFORMS = ["floorAt", "tone", "time", "power"] as const;

function programOf(gl: WebGL2RenderingContext) {
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);

/**
 * Fundo da abertura: um facho de luz sobre a peça, com camadas de impressão quase apagadas na parede.
 * A luz puxa para o tom da peça em cena. Sem WebGL 2, fica o clarão do CSS.
 */
export function Backdrop({ tone }: { tone: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const wanted = useRef(tone);
  const wake = useRef<() => void>();
  useEffect(() => {
    wanted.current = tone;
    wake.current?.();
  }, [tone]);

  useEffect(() => {
    const canvas = ref.current!;
    const section = canvas.parentElement!;
    const gl = canvas.getContext("webgl2", { antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
    const program = gl && programOf(gl);
    if (!gl || !program) return;
    const still = calm();
    const at = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]));
    const now = channels(wanted.current);
    let power = still ? 1 : 0;
    let frame = 0;
    let last = 0;
    let seen = true;
    gl.useProgram(program);
    section.classList.add("lit");

    const draw = (time: number) => {
      frame = 0;
      // Trinta quadros por segundo bastam para uma luz tão lenta.
      if (still || time - last > 30) {
        const passed = Math.min(80, time - last);
        last = time;
        const target = channels(wanted.current);
        const ease = still ? 1 : 1 - Math.exp(-passed / 650);
        target.forEach((value, index) => (now[index] += (value - now[index]) * ease));
        power += (1 - power) * (still ? 1 : 1 - Math.exp(-passed / 800));
        gl.uniform3f(at.tone, now[0], now[1], now[2]);
        gl.uniform1f(at.power, power);
        gl.uniform1f(at.time, still ? 12 : time / 1000);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      if (!still && seen && !document.hidden) frame = requestAnimationFrame(draw);
    };
    const start = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    wake.current = start;

    const resize = () => {
      const { clientWidth: width, clientHeight: height } = canvas;
      const stage = section.querySelector<HTMLElement>(".hm-stage");
      if (!width || !height) return;
      // Luz difusa não precisa de todos os pontos da tela, e assim cabe em celular simples.
      const budget = width < 760 ? 420_000 : 1_500_000;
      const scale = Math.min(window.devicePixelRatio, 1.5, Math.sqrt(budget / (width * height)));
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
      const box = stage ? { left: stage.offsetLeft, bottom: stage.offsetTop + stage.offsetHeight, width: stage.offsetWidth, height: stage.offsetHeight } : { left: width * 0.43, bottom: height - 136, width: width * 0.56, height: height - 136 };
      gl.uniform3f(at.floorAt, (box.left + box.width / 2) * scale, (height - box.bottom) * scale, box.height * scale);
      start();
    };
    const sizes = new ResizeObserver(resize);
    sizes.observe(canvas);
    // O palco chega depois do texto, com o 3D.
    const arrival = new MutationObserver(resize);
    arrival.observe(section, { childList: true });
    const view = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      if (seen) start();
    });
    view.observe(section);
    document.addEventListener("visibilitychange", start);
    return () => {
      cancelAnimationFrame(frame);
      wake.current = undefined;
      sizes.disconnect();
      arrival.disconnect();
      view.disconnect();
      document.removeEventListener("visibilitychange", start);
      section.classList.remove("lit");
      gl.deleteProgram(program);
    };
  }, []);
  return <canvas ref={ref} className="hm-light" aria-hidden="true" />;
}
