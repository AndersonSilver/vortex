/**
 * O lugar do desenho na peça. Muitos modelos pegam o que foi desenhado e ajustam à área do nome:
 * mudam o tamanho e centralizam. No editor isso deixava a seleção longe do que aparece pintado, e
 * arrastar não fazia nada. Um desenho com `hand` já está no lugar e no tamanho da peça: o ajuste só
 * volta a agir enquanto ninguém mexeu na arrumação.
 */
import { designRegion, objectOutline, renameFirstText, type Design, type DesignObject, type Hand } from "./design";
import { boundsOf } from "./geometry";

/** Um ajuste feito durante a montagem da peça. */
export interface Fit {
  design: Design;
  w: number;
  h: number;
  x: number;
  y: number;
  most: number;
  tight: number;
  spin: number;
  /** O que foi aplicado a cada objeto: tamanho e deslocamento. */
  to: [k: number, x: number, y: number];
  /** Cada objeto já no lugar, quando cada um teve o ajuste dele. */
  each?: DesignObject[];
}
let record: Fit[] | null = null;
/** Roda `work` anotando cada ajuste de desenho feito nele. */
export function recording(work: () => void): Fit[] {
  const fits: Fit[] = (record = []);
  try {
    work();
  } finally {
    record = null;
  }
  return fits;
}

/** O desenho em outro lugar e outro tamanho: objetos e região andam juntos, e as cores das imagens também. */
export const placed = (design: Design, k: number, x = 0, y = 0): Design => ({ ...design, objects: design.objects.map((object) => ({ ...object, x: object.x * k + x, y: object.y * k + y, size: object.size * k })) });

/** O desenho girado em torno do centro da mesa. */
const turned = (design: Design, degrees: number): Design => {
  if (!degrees) return design;
  const [c, s] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  return { ...design, objects: design.objects.map((object) => ({ ...object, x: object.x * c - object.y * s, y: object.x * s + object.y * c, rotation: object.rotation + degrees })) };
};

const middle = (design: Design) => {
  const box = boundsOf(designRegion(design));
  return box && { w: box.maxX - box.minX || 1, h: box.maxY - box.minY || 1, x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2 };
};
type Middle = NonNullable<ReturnType<typeof middle>>;
const growth = (hand: Hand, { w, h }: Middle) => Math.min(hand.cap, hand.w / w, hand.h / h) * hand.tight;
/** Ninguém mexeu na arrumação: o desenho ocupa a área como o ajuste deixaria. */
const untouched = (hand: Hand, at: Middle | null) => !at || (Math.abs(growth(hand, at) - 1) < 0.004 && Math.hypot(at.x - hand.x, at.y - hand.y) < 0.05);

/** A folga que valia quando a pessoa arrumou o desenho à mão. Nulo enquanto o ajuste é automático. */
export const steady = (design: Design): number | null => (design.hand && !untouched(design.hand, middle(design)) ? design.hand.tight : null);

/**
 * Ajusta o desenho à caixa de `w` por `h` centrada em (x, y), sem passar de `most` vezes o tamanho
 * dele. `tight` é a folga que o modelo vai dando quando o canto não cabe; `spin`, quanto o desenho
 * gira para acompanhar a peça.
 */
export function fit(design: Design, w: number, h: number, x: number, y: number, most: number, tight = 1, spin = 0): Design {
  const { hand, ...flat } = design;
  const bare = hand ? flat : turned(flat, spin);
  const at = middle(hand ? design : bare);
  if (!at) return bare;
  let to: Fit["to"];
  if (hand && !untouched(hand, at)) {
    const k = Math.min(w / hand.w, h / hand.h);
    to = [k, x - hand.x * k, y - hand.y * k];
  } else {
    const k = Math.min(hand ? hand.cap : most, w / at.w, h / at.h) * tight;
    to = [k, x - at.x * k, y - at.y * k];
  }
  record?.push({ design, w, h, x, y, most: hand ? hand.cap : most, tight, spin: hand ? 0 : spin, to });
  // Sem `hand`: quem ajusta o resultado de novo parte do zero.
  return placed(bare, ...to);
}

/**
 * O mesmo para o modelo que ajusta cada nome a um canto: `make` arruma tudo, e depois que alguém
 * mexe à mão vale o desenho como está, no tamanho da peça (`w`).
 */
export function fitEach(design: Design, w: number, make: () => Design): Design {
  const { hand, ...bare } = design;
  if (hand) {
    const k = w / hand.w;
    record?.push({ design, w, h: w, x: 0, y: 0, most: 0, tight: 1, spin: 0, to: [k, 0, 0] });
    return placed(bare, k);
  }
  const made = make();
  record?.push({ design, w, h: w, x: 0, y: 0, most: 0, tight: 1, spin: 0, to: [1, 0, 0], each: made.objects });
  return made;
}

/** O desenho levado para onde o ajuste o pôs. `dx` e `dy`: quanto a mesa mostra a peça fora do lugar. */
export function settle({ design, w, h, x, y, most, tight, spin, each, to: [k, tx, ty] }: Fit, whole: Design, dx: number, dy: number): Design {
  const mine = new Set(design.objects.map(({ id }) => id));
  const was = whole.hand?.from ?? [1, 0, 0, spin];
  const moved = placed(each ? { ...whole, objects: whole.objects.map((object) => each.find(({ id }) => id === object.id) ?? object) } : turned(whole, spin), k, tx + dx, ty + dy).objects;
  return {
    ...whole,
    objects: whole.objects.map((object, i) => (mine.has(object.id) ? moved[i] : object)),
    hand: { w, h, x: x + dx, y: y + dy, cap: most / k, tight, from: [was[0] * k, was[1] * k + tx + dx, was[2] * k + ty + dy, was[3]] },
  };
}

/** O desenho de volta às medidas próprias, para quem mexe nele por posição fixa. */
export function loose(design: Design): Design {
  const { hand, ...bare } = design;
  if (!hand) return design;
  const [k, x, y, spin] = hand.from;
  return turned(placed(bare, 1 / k, -x / k, -y / k), -spin);
}

/** Depois de trocar a letra por outra que pode nem ter carregado: o ajuste automático refaz o lugar. */
export const relaxed = (before: Design, after: Design): Design => (before.hand && untouched(before.hand, middle(before)) ? loose(after) : after);

/**
 * Depois de trocar o texto ou a letra. Arrumação automática se ajusta de novo; a que a pessoa fez
 * fica, e só encolhe o texto que não cabe mais.
 */
export function retouched(before: Design, after: Design): Design {
  const { hand } = after;
  if (!hand) return after;
  if (untouched(hand, middle(before))) {
    const at = middle(after);
    if (!at) return after;
    const k = growth(hand, at);
    const [x, y] = [hand.x - at.x * k, hand.y - at.y * k];
    return { ...placed(after, k, x, y), hand: { ...hand, cap: hand.cap / k, from: [hand.from[0] * k, hand.from[1] * k + x, hand.from[2] * k + y, hand.from[3]] } };
  }
  return {
    ...after,
    objects: after.objects.map((object): DesignObject => {
      const old = before.objects.find(({ id }) => id === object.id);
      if (object.kind !== "text" || old?.kind !== "text" || (old.text === object.text && old.fontUrl === object.fontUrl)) return object;
      const [now, then] = [boundsOf(objectOutline(object)), boundsOf(objectOutline(old))];
      if (!now || !then) return object;
      const w = Math.max(then.maxX - then.minX, hand.w - Math.abs(object.x - hand.x) * 2);
      const h = Math.max(then.maxY - then.minY, hand.h - Math.abs(object.y - hand.y) * 2);
      return { ...object, size: object.size * Math.min(1, w / (now.maxX - now.minX || 1), h / (now.maxY - now.minY || 1)) };
    }),
  };
}

/** O desenho com outro nome, do jeito do modelo. */
export const renamed = (model: { rename?: (design: Design, name: string) => Design }, design: Design, name: string): Design =>
  model.rename ? model.rename(loose(design), name) : retouched(design, renameFirstText(design, name));
