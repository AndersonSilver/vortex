/** A luva de lata, esculpida. */
import { flow, join, meet, smooth, tube, type Field, type Knot } from "./field";
import { plan, skinned, type Form, type Spec } from "./forms";

const { abs, atan2, max, min, sqrt } = Math;
const len = (x: number, y: number) => sqrt(x * x + y * y);
const n = (spec: Spec, key: string) => Number(spec[key]);
const FAR: Field = () => 30;


/** Parede com textura, lisa atrás do desenho, com alça de caneca se quiser. Os aros ficam por conta do modelo. */
export function canSleeve(spec: Spec): Form {
  const [inner, radius, low, high] = [n(spec, "inner"), n(spec, "radius"), n(spec, "low"), n(spec, "high")];
  const [clear, band] = [n(spec, "clear"), n(spec, "band")];
  const wall = plan(() => radius);
  const skin = skinned(String(spec.skin), wall);
  const middle = (low + high) / 2;
  const tall = high - low;
  const arm = (() => {
    if (!n(spec, "handle")) return FAR;
    const [reach, a, b] = [radius + 23, low + tall * 0.06 + 3, high - tall * 0.05 - 2];
    // As duas pontas sobem a 45 graus: a alça imprime em pé, sem suporte.
    const path = flow([[radius - 2, 0, a, 8], [radius + 13, 0, a + 11, 6.6], [reach - 1, 0, a + 24, 6], [reach + 1, 0, (a + b) / 2, 6], [reach - 2, 0, b - 23, 6.2], [radius + 12, 0, b - 11, 6.8], [radius - 2, 0, b, 8]], 8);
    const round = tube(path.map(([x, y, z, r]): Knot => [x, y, z, r]));
    return ((x, y, z) => meet(round(x, y, z), abs(y) - 6.4, 4)) as Field;
  })();
  const body: Field = (x, y, z) => {
    const r = len(x, y);
    let d = r - radius;
    if (d > -4 && d < 4 && z > low - 2 && z < high + 2) {
      const s = atan2(x, -y) * radius;
      // Janela lisa de cantos macios, com um filete em volta dela.
      const [p, q] = [abs(s) - clear + 7, abs(z - middle) - band + 7];
      const away = clear ? len(max(p, 0), max(q, 0)) + min(max(p, q), 0) - 7 : 20;
      d -= skin(x, y, z) * smooth(0.4, 2.2, away) * smooth(0, 1.6, z - low) * smooth(0, 1.6, high - z);
      if (clear && String(spec.skin) !== "smooth") d -= 1 * smooth(1.1, 0.5, abs(away - 0.6));
    }
    d = join(d, arm(x, y, z), 2.5);
    return max(d, inner - r, low - z, z - high);
  };
  const reach = radius + 3;
  return { body, box: { x: [-reach, n(spec, "handle") ? radius + 36 : reach], y: [-reach, reach], z: [low, high] } };
}
