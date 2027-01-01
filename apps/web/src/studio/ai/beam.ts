/** O feixe que lê a peça enquanto as cores são achadas, e que depois troca a textura pelos filamentos. */
import { Box3, Mesh, MeshStandardMaterial, type Group, type Object3D } from "three";

interface Beam {
  /** A altura do feixe e o tamanho da peça, no palco. */
  beamAt: { value: number };
  beamTall: { value: number };
  /** 1 subindo, -1 descendo: o rastro fica para trás. */
  beamWay: { value: number };
  beamGlow: { value: number };
  /** 0 mostra tudo; 1, só o que está abaixo do feixe; -1, só o que está acima. */
  beamSide: { value: number };
}

const GLOW = /* glsl */ `
#include <emissivemap_fragment>
{
  float off = vBeamY - beamAt;
  if (off * beamSide > 0.0) discard;
  float behind = -off * beamWay / (beamTall * 0.3);
  float wake = behind < 0.0 ? 0.0 : pow(max(0.0, 1.0 - behind), 2.0);
  float line = exp(-pow(off / (beamTall * 0.006), 2.0));
  float layers = 0.72 + 0.28 * sin(vBeamY / beamTall * 560.0);
  totalEmissiveRadiance += beamGlow * (vec3(0.78, 0.7, 1.0) * line + vec3(0.34, 0.2, 0.85) * wake * layers * 0.34);
}`;

/** O material passa a saber onde o feixe está. Da segunda vez em diante só os números mudam. */
function beamOf(material: MeshStandardMaterial): Beam {
  const own = material.userData.beam as Beam | undefined;
  if (own) return own;
  const beam: Beam = { beamAt: { value: 0 }, beamTall: { value: 1 }, beamWay: { value: 1 }, beamGlow: { value: 0 }, beamSide: { value: 0 } };
  material.userData.beam = beam;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, beam);
    shader.vertexShader = `varying float vBeamY;\n${shader.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvBeamY = (modelMatrix * vec4(transformed, 1.0)).y;")}`;
    shader.fragmentShader = `varying float vBeamY;\nuniform float beamAt, beamTall, beamWay, beamGlow, beamSide;\n${shader.fragmentShader.replace("#include <emissivemap_fragment>", GLOW)}`;
  };
  material.customProgramCacheKey = () => "beam";
  material.needsUpdate = true;
  return beam;
}

const shine = (root: Object3D, box: Box3, at: number, way: number, glow: number, side: number) => {
  const tall = box.max.y - box.min.y || 1;
  root.traverse((object) => {
    if (!(object instanceof Mesh && object.material instanceof MeshStandardMaterial)) return;
    const beam = beamOf(object.material);
    beam.beamAt.value = box.min.y + tall * at;
    beam.beamTall.value = tall;
    beam.beamWay.value = way;
    beam.beamGlow.value = glow;
    beam.beamSide.value = side;
  });
};
const sizeOf = (group: Group) => (group.userData.box as Box3 | undefined) ?? new Box3().setFromObject(group);

/** Uma volta do feixe, `ms` depois do começo: sobe e desce, mais devagar nas pontas. */
const SWEEP_MS = 1900;
export function readWith(group: Group, body: Object3D, ms: number) {
  const turn = (ms / SWEEP_MS) * Math.PI;
  shine(body, sizeOf(group), 0.5 - 0.54 * Math.cos(turn), Math.sin(turn) >= 0 ? 1 : -1, Math.min(1, ms / 400), 0);
}
/** A peça pintada aparece embaixo do feixe, e a textura some em cima dele. `share` de 0 a 1. */
export function swapWith(group: Group, body: Object3D, painted: Object3D, share: number) {
  const box = sizeOf(group);
  const at = -0.03 + 1.06 * (share < 0.5 ? 2 * share ** 2 : 1 - 2 * (1 - share) ** 2);
  shine(body, box, at, 1, 1, -1);
  shine(painted, box, at, 1, 1, 1);
}
/** Apaga o feixe e mostra tudo de novo. */
export function beamOff(...roots: Object3D[]) {
  for (const root of roots) {
    root.traverse((object) => {
      const beam = object instanceof Mesh && (object.material.userData.beam as Beam | undefined);
      if (beam) beam.beamGlow.value = beam.beamSide.value = 0;
    });
  }
}
