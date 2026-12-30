import { useEffect, useRef } from "react";
import { calm } from "./motion";

/** Curvas de nível de um relevo que se move devagar, como o caminho do bico no fatiador. O cursor levanta um morro. */
const SHADER = `#version 300 es
precision highp float;
uniform float time, scroll, ratio;
uniform vec3 hand;
out vec4 color;
void main() {
  vec2 at = gl_FragCoord.xy / ratio;
  vec2 p = (at - vec2(0., scroll * .3)) / 560.;
  vec2 q = p + .42 * vec2(sin(p.y * 1.7 + time), cos(p.x * 1.3 - time * .8));
  float height = sin(q.x * 1.5 + sin(q.y * 1.2 + time * .6)) + cos(q.y * 1.7 - q.x * .6);
  vec2 away = (at - hand.xy) / 250.;
  float near = exp(-dot(away, away)) * hand.z;
  float level = (height + near * 1.1) * 5.;
  float line = 1. - smoothstep(0., 1.3, abs(fract(level - .5) - .5) / fwidth(level));
  float light = line * (.13 + near * .5);
  color = vec4(mix(vec3(.55, .5, .7), vec3(.62, .44, 1.), near) * light, light);
}`;

export function Currents() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, powerPreference: "low-power" });
    if (!gl) return;
    const program = gl.createProgram()!;
    for (const [kind, source] of [
      [gl.VERTEX_SHADER, "#version 300 es\nvoid main(){gl_Position=vec4(vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.,0.,1.);}"],
      [gl.FRAGMENT_SHADER, SHADER],
    ] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    const [time, scroll, ratio, hand] = ["time", "scroll", "ratio", "hand"].map((name) => gl.getUniformLocation(program, name));
    const still = calm();
    const target = { x: 0, y: 0, z: 0 };
    const now = { x: 0, y: 0, z: 0 };
    let frame = 0;
    let last = -1000;

    const draw = (stamp: number) => {
      if (!still) frame = requestAnimationFrame(draw);
      if (stamp - last < 30) return;
      last = stamp;
      for (const axis of ["x", "y", "z"] as const) now[axis] += (target[axis] - now[axis]) * 0.12;
      gl.uniform1f(time, still ? 4 : stamp / 9000);
      gl.uniform1f(scroll, window.scrollY);
      gl.uniform3f(hand, now.x, window.innerHeight - now.y, now.z);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const resize = () => {
      const scale = Math.min(1.5, window.devicePixelRatio);
      canvas.width = window.innerWidth * scale;
      canvas.height = window.innerHeight * scale;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(ratio, scale);
      last = -1000;
      if (still) draw(0);
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      if (target.z === 0) Object.assign(now, { x: event.clientX, y: event.clientY });
      Object.assign(target, { x: event.clientX, y: event.clientY, z: 1 });
    };
    const leave = () => (target.z = 0);
    resize();
    if (!still) frame = requestAnimationFrame(draw);
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, []);
  return <canvas ref={ref} className="sh-currents" aria-hidden="true" />;
}
