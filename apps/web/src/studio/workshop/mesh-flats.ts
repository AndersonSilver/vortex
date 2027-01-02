/**
 * O gerador espalha na superfície plana um contorno da cor do que encosta nela, como o verde do pé em cima da base. Isso
 * não é pintura: aqui a divisa volta para a dobra onde as duas peças se encontram.
 */
import { lengthOf, type Faces } from "./mesh-regions";

/** Quanto um triângulo pode virar e ainda ser da mesma superfície plana, e a menor que conta, em relação à peça. */
const LEVEL = Math.cos((25 * Math.PI) / 180);
const WIDE = 0.02;
/** Até onde o contorno se afasta da dobra, em relação ao lado maior. */
const HALO = 0.06;
/** Quanto da beira da mancha que sai da superfície tem de ser dobra com a mesma tinta do outro lado. */
const TOUCH = 0.6;

/** Os triângulos ligados a `seed` que `fits` aceita. */
function spread(near: Int32Array, seed: number, fits: (face: number) => boolean): number[] {
  const patch = [seed];
  const done = new Set(patch);
  for (const face of patch) {
    for (let k = 0; k < 3; k++) {
      const other = near[face * 3 + k];
      if (other < 0 || done.has(other) || !fits(other)) continue;
      done.add(other);
      patch.push(other);
    }
  }
  return patch;
}

/** Tira os contornos: muda a tinta deles em `tints` e a cor em `tone` e `seen`. Devolve os triângulos em que a textura já não vale. */
export function level(tints: Int32Array, faces: Faces & { out: Float32Array }): Uint8Array {
  const { solid, many, side, near, middle, out, area, total, tone, seen } = faces;
  const stale = new Uint8Array(many);
  const flat = new Int32Array(many).fill(-1);
  for (let seed = 0; seed < many; seed++) {
    if (flat[seed] >= 0) continue;
    const [x, y, z] = [out[seed * 3], out[seed * 3 + 1], out[seed * 3 + 2]];
    const plane = spread(near, seed, (face) => flat[face] < 0 && out[face * 3] * x + out[face * 3 + 1] * y + out[face * 3 + 2] * z > LEVEL);
    for (const face of plane) flat[face] = seed;
    const size = plane.reduce((sum, face) => sum + area[face], 0);
    if (size < total * WIDE) continue;
    const shares = new Map<number, number>();
    for (const face of plane) shares.set(tints[face], (shares.get(tints[face]) ?? 0) + area[face]);
    const [main, most] = [...shares].reduce((a, b) => (b[1] > a[1] ? b : a));
    if (shares.size < 2 || most < size / 2) continue;

    const own = plane.filter((face) => tints[face] === main);
    const mean = (values: Float32Array) => [0, 1, 2].map((k) => own.reduce((sum, face) => sum + values[face * 3 + k] * area[face], 0) / most);
    const [clean, shown] = [mean(tone), mean(seen)];
    const done = new Set<number>();
    for (const first of plane) {
      if (tints[first] === main || done.has(first)) continue;
      const patch = spread(near, first, (face) => flat[face] === seed && tints[face] !== main);
      for (const face of patch) done.add(face);
      if (!isHalo(patch, seed)) continue;
      for (const face of patch) {
        tints[face] = main;
        stale[face] = 1;
        for (let k = 0; k < 3; k++) [tone[face * 3 + k], seen[face * 3 + k]] = [clean[k], shown[k]];
      }
    }
  }
  return stale;

  function isHalo(patch: number[], plane: number): boolean {
    /** De cada triângulo, o ponto da dobra mais perto dele. */
    const from = new Map<number, number>();
    let [leaving, touching] = [0, 0];
    for (const face of patch) {
      for (let k = 0; k < 3; k++) {
        const other = near[face * 3 + k];
        if (other < 0 || flat[other] === plane) continue;
        const long = lengthOf(solid, face * 3 + k);
        leaving += long;
        let hollow = 0;
        for (let j = 0; j < 3; j++) hollow += (middle[other * 3 + j] - middle[face * 3 + j]) * (out[face * 3 + j] - out[other * 3 + j]);
        if (hollow <= 0 || tints[other] !== tints[face]) continue;
        touching += long;
        from.set(face, face);
      }
    }
    if (!touching || touching < leaving * TOUCH) return false;
    const inside = new Set(patch);
    const far = (face: number, spot: number) => Math.hypot(middle[face * 3] - middle[spot * 3], middle[face * 3 + 1] - middle[spot * 3 + 1], middle[face * 3 + 2] - middle[spot * 3 + 2]);
    const line = [...from.keys()];
    for (const face of line) {
      for (let k = 0; k < 3; k++) {
        const other = near[face * 3 + k];
        if (!inside.has(other)) continue;
        const was = from.get(other);
        if (was !== undefined && far(other, was) <= far(other, from.get(face)!)) continue;
        from.set(other, from.get(face)!);
        line.push(other);
      }
    }
    let [close, all] = [0, 0];
    for (const face of patch) {
      all += area[face];
      if (from.has(face) && far(face, from.get(face)!) < side * HALO) close += area[face];
    }
    return close > all * 0.97;
  }
}
