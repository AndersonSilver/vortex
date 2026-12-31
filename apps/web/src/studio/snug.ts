/** Nome com uma figura do lado: o que fazer quando o nome troca ou a letra é mais larga do que se esperava. */
import { objectOutline, type Design, type DesignObject, type TextObject } from "./design";
import { boundsOf } from "./geometry";
import { fitText } from "./model-kit";

const nameOf = (design: Design) => design.objects.find((object): object is TextObject => object.kind === "text" && !object.arc && !object.rotation && object.text.trim() !== "");
/** A figura na mesma linha do nome. As soltas em volta, tortas, são enfeite. */
const besideOf = (design: Design, text: TextObject) => design.objects.find((object) => object.kind === "icon" && !object.rotation && Math.abs(object.y - text.y) < object.size / 2);
const swap = (design: Design, changed: (DesignObject | undefined)[]): Design => ({ ...design, objects: design.objects.map((object) => changed.find((one) => one?.id === object.id) ?? object) });

/** Largura provável do nome, sem a letra carregada. */
export const likely = (text: string, size: number) => ([...text].length * 0.56 + 0.1) * size;

/** Troca o nome mantendo a figura encostada nele. `width` e `high` são o lugar do nome no desenho de abertura. */
export const renameBeside =
  (width: number, high: number) =>
  (design: Design, name: string): Design => {
    const text = nameOf(design) ?? design.objects.find((object): object is TextObject => object.kind === "text");
    if (!text) return design;
    const icon = besideOf(design, text);
    const size = (text.size * fitText(name, width, high)) / fitText(text.text || name, width, high);
    const by = (likely(text.text, text.size) - likely(name, size)) / 2;
    return swap(design, [{ ...text, text: name, size }, icon && { ...icon, x: icon.x + (icon.x < text.x ? by : -by) }]);
  };

/** Se o nome passa de `width` ou sobe na figura, ele encolhe e os dois ficam lado a lado. Se cabe, nada muda. */
export function snug(design: Design, width: number): Design {
  const text = nameOf(design);
  const box = text && boundsOf(objectOutline(text));
  if (!text || !box) return design;
  const icon = besideOf(design, text);
  const mark = icon && boundsOf(objectOutline(icon));
  const [from, to] = [Math.min(box.minX, mark?.minX ?? Infinity), Math.max(box.maxX, mark?.maxX ?? -Infinity)];
  const crossed = !!mark && mark.maxX > box.minX - 0.4 && mark.minX < box.maxX + 0.4;
  if (!crossed && to - from <= width) return design;
  const [wide, side] = [box.maxX - box.minX, mark ? mark.maxX - mark.minX : 0];
  const gap = side * 0.2;
  const k = Math.max(0.2, Math.min(1, (width - side - gap) / wide));
  const total = side + gap + wide * k;
  const slack = Math.max(0, (width - total) / 2);
  const start = Math.max(-slack, Math.min(slack, (from + to) / 2)) - total / 2;
  const first = !!icon && icon.x < text.x;
  const middle = start + (first ? side + gap : 0) + (wide * k) / 2;
  const at = start + (first ? side / 2 : wide * k + gap + side / 2);
  return swap(design, [
    { ...text, size: text.size * k, x: middle - ((box.minX + box.maxX) / 2 - text.x) * k },
    icon && mark ? { ...icon, x: at - ((mark.minX + mark.maxX) / 2 - icon.x) } : undefined,
  ]);
}
