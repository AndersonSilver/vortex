/** Enfeites repetidos ao longo de uma linha: a moldura da foto, a tampa da luminária, a borda do comedouro. */
import { iconOutline } from "./design";
import { area, boundsOf, intersect, subtract, transform, union, type Point, type Poly } from "./geometry";
import { choice, circle, stroke, type Field, type Params } from "./model-kit";

export const ORNAMENTS = {
  none: "Sem enfeite",
  line: "Filete",
  beads: "Contas",
  heart: "Corações",
  star: "Estrelas",
  flower: "Flores",
  tulip: "Tulipas",
  leaf: "Folhas",
  butterfly: "Borboletas",
  paw: "Patinhas",
  note: "Notas",
  moon: "Luas",
  crown: "Coroas",
  bow: "Laços",
  snowflake: "Neve",
  ball: "Bolas",
} as const;
export type Ornament = keyof typeof ORNAMENTS;

/** Os que apontam para fora da linha; os outros ficam sempre de pé. */
const FOLLOWS: Ornament[] = ["leaf", "tulip", "butterfly"];

const icon = (key: string): Poly[] => {
  const polys = iconOutline(key);
  const box = boundsOf(polys);
  if (!box) return [];
  // Pelo lado maior: nota e folha são altas, borboleta é larga.
  const scale = 1 / Math.max(box.maxX - box.minX, box.maxY - box.minY);
  return transform(polys, scale, 0, (-(box.minX + box.maxX) / 2) * scale, (-(box.minY + box.maxY) / 2) * scale);
};
export const ornamentArt = (kind: Ornament): Poly[] => {
  if (kind === "line") return stroke(circle(1), 0.12);
  if (kind === "beads") return [0, 1, 2, 3, 4, 5].flatMap((i) => circle(0.26, Math.cos((i * Math.PI) / 3) * 0.37, Math.sin((i * Math.PI) / 3) * 0.37));
  return icon(kind);
};

export const ornamentField = (key: string, label: string, more: { hint?: string; when?: (params: Params) => boolean } = {}): Field =>
  choice(key, label, Object.fromEntries(Object.entries(ORNAMENTS).map(([kind, name]) => [kind, kind === "none" ? name : [name, () => ornamentArt(kind as Ornament)]])) as Record<string, string | [string, () => Poly[]]>, more);

/** Lugares a espaços iguais ao longo de um contorno, a começar pelo ponto do meio em cima. */
export function along(ring: Point[], count: number): { x: number; y: number; angle: number }[] {
  const middle = (Math.min(...ring.map((p) => p[0])) + Math.max(...ring.map((p) => p[0]))) / 2;
  const lengths = ring.map(([x, y], i) => Math.hypot(ring[(i + 1) % ring.length][0] - x, ring[(i + 1) % ring.length][1] - y));
  const total = lengths.reduce((sum, value) => sum + value, 0);
  // O ponto mais alto que cruza o meio.
  let [start, best] = [0, -Infinity];
  let run = 0;
  ring.forEach(([ax, ay], i) => {
    const [bx, by] = ring[(i + 1) % ring.length];
    if (ax > middle !== bx > middle) {
      const t = (middle - ax) / (bx - ax);
      const y = ay + (by - ay) * t;
      if (y > best) [best, start] = [y, run + lengths[i] * t];
    }
    run += lengths[i];
  });
  return Array.from({ length: count }, (_, k) => {
    let left = (start + (total * k) / count) % total;
    let i = 0;
    while (left > lengths[i] && i < ring.length - 1) left -= lengths[i++];
    const [[ax, ay], [bx, by]] = [ring[i], ring[(i + 1) % ring.length]];
    const t = lengths[i] ? left / lengths[i] : 0;
    return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, angle: (Math.atan2(by - ay, bx - ax) * 180) / Math.PI };
  });
}

/** O enfeite repetido na volta do contorno, com motivos de `size` mm. O que não cabe inteiro em `within` fica de fora. */
export function ornamentRing(kind: Ornament, path: Poly[], size: number, within: Poly[]): Poly[] {
  if (kind === "none" || !path.length) return [];
  if (kind === "line") return intersect(stroke(path, Math.max(1, size * 0.17)), within);
  const ring = path[0].outer;
  const length = ring.reduce((sum, [x, y], i) => sum + Math.hypot(ring[(i + 1) % ring.length][0] - x, ring[(i + 1) % ring.length][1] - y), 0);
  const [motif, wide] = kind === "beads" ? [circle(1), size * 0.5] : [icon(kind), size];
  // Número par, para os dois lados ficarem iguais.
  const count = Math.max(4, Math.round(length / (wide * (kind === "beads" ? 1.75 : 1.65)) / 2) * 2);
  const turned = FOLLOWS.includes(kind);
  return union(
    along(ring, count).flatMap(({ x, y, angle }) => {
      const placed = transform(motif, wide, turned ? angle : 0, x, y);
      return area(subtract(placed, within)) < 0.01 * area(placed) ? placed : [];
    }),
  );
}
