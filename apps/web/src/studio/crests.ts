/**
 * Escudos dos times na caneca e na caixa de presente.
 *
 * O estúdio só traz um escudo genérico por time: o mesmo desenho para todos, nas cores de cada um.
 * O escudo oficial é marca do clube; quem tem direito de usar envia a imagem uma vez e ela fica
 * guardada neste navegador, ligada ao time.
 */
import { useSyncExternalStore } from "react";
import { localOutline, newId, objectOutline, type Design, type DesignObject, type ImageLayer } from "./design";
import { boundsOf, intersect, mapPoints, normalize, offset, rect, shape, subtract, transform, union, type Point, type Poly } from "./geometry";

export interface Crest {
  name: string;
  /** Silhueta com largura 1, como em toda imagem do editor. */
  polys: Poly[];
  layers: ImageLayer[];
}

export type CrestStyle = "rows" | "columns" | "sash" | "halves" | "chevron";
export interface CrestRecipe {
  style: CrestStyle;
  rim: string;
  first: string;
  second: string;
}

/** É por este começo de nome que se sabe que o objeto é um escudo e pode ser trocado pelo de outro time. */
const PREFIX = "Escudo ";

// ---- Escudo genérico ----

const SIZE = 60;

/** Escudo de topo reto com um bico no meio, lados que fecham em ponta. */
const shield: Poly[] = (() => {
  const side: Point[] = [[0, 33], [9, 30.5], [20, 31.5], [30, 29]];
  for (let i = 1; i <= 24; i++) {
    const t = i / 24;
    side.push([30 * (1 - t ** 2.7), 29 - 62 * t]);
  }
  return [normalize([...side, ...side.slice(1, -1).reverse().map(([x, y]): Point => [-x, y])])];
})();

const cache = new Map<string, Crest>();

export function genericCrest(team: string, { style, rim, first, second }: CrestRecipe): Crest {
  const cached = cache.get(team);
  if (cached) return cached;
  const inner = offset(shield, -2.6);
  const field = offset(shield, -4.4);
  const bars = (vertical: boolean) =>
    Array.from({ length: 4 }, (_, i) => {
      const at = -31.5 + i * 18;
      return vertical ? rect(at, -40, at + 9, 40) : rect(-40, at, 40, at + 9);
    });
  const marks: Record<CrestStyle, () => Poly[]> = {
    rows: () => bars(false),
    columns: () => bars(true),
    sash: () => transform([rect(-60, -7, 60, 7)], 1, 42, 0, -1),
    halves: () => [rect(0, -40, 40, 40)],
    chevron: () => [normalize([[-40, -16], [0, 14], [40, -16], [40, -2], [0, 28], [-40, -2]])],
  };
  // Uma estrela no meio, sobre um disco, dá um centro ao escudo sem copiar o de ninguém.
  const disc = transform(shape("circle"), 25, 0, 0, 3);
  const ring = subtract(disc, offset(disc, -1.6));
  const star = transform(shape("star"), 16, 0, 0, 3.4);
  const plate = subtract(offset(disc, -1.6), star);
  const pattern = subtract(intersect(marks[style](), field), disc);
  const ground = subtract(field, [...pattern, ...disc]);
  const white = "#F6F6F4";
  const byColor = new Map<string, Poly[]>();
  const put = (hex: string, polys: Poly[]) => byColor.set(hex, [...(byColor.get(hex) ?? []), ...polys]);
  put(rim, subtract(shield, inner));
  put(white, subtract(inner, field));
  put(first, ground);
  put(second, pattern);
  put(rim, plate);
  put(white, [...ring, ...star]);
  const unit = (polys: Poly[]) => mapPoints(polys, ([x, y]) => [x / SIZE, y / SIZE]);
  const crest = { name: `${PREFIX}${team}`, polys: unit(shield), layers: [...byColor].map(([hex, polys]) => ({ hex, polys: unit(union(polys)) })) };
  cache.set(team, crest);
  return crest;
}

// ---- Escudos enviados ----

let own: Record<string, Crest> = {};
let loaded = false;
const listeners = new Set<() => void>();
const announce = (next: Record<string, Crest>) => {
  own = next;
  listeners.forEach((listener) => listener());
};

/** Imagem com muitas cores não cabe nos 5 MB do localStorage: estas vão para o IndexedDB. */
const open = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("vortex-studio", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("crests");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction("crests", mode);
      const request = work(transaction.objectStore("crests"));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

async function load() {
  if (loaded) return;
  loaded = true;
  try {
    const [keys, values] = [await run("readonly", (store) => store.getAllKeys()), await run("readonly", (store) => store.getAll())];
    announce({ ...Object.fromEntries(keys.map((key, i) => [String(key), values[i] as Crest])), ...own });
  } catch {
    // Navegador sem banco (aba anônima antiga): ficam os genéricos.
  }
}

/** Os escudos enviados, por time. */
export const useOwnCrests = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      void load();
      return () => listeners.delete(listener);
    },
    () => own,
  );

export async function saveCrest(team: string, image: Crest): Promise<Crest> {
  const crest = { ...image, name: `${PREFIX}${team}` };
  announce({ ...own, [team]: crest });
  await run("readwrite", (store) => store.put(crest, team));
  return crest;
}

export async function removeCrest(team: string): Promise<void> {
  announce(Object.fromEntries(Object.entries(own).filter(([key]) => key !== team)));
  await run("readwrite", (store) => store.delete(team));
}

// ---- No desenho ----

/** Tira o escudo da face. Foto, figura e texto ficam. */
const dropCrest = (design: Design, spot: CrestSpot): Design => ({
  ...design,
  objects: design.objects.filter((object) => !(object.kind === "image" && object.name.startsWith(PREFIX) && spot.inside(object))),
});

/** Onde o escudo entra num modelo: a área dele e quais objetos ficam na mesma face. */
export interface CrestSpot {
  x: number;
  y: number;
  width: number;
  height: number;
  inside: (object: DesignObject) => boolean;
}

export function crestObject(crest: Crest, spot: Pick<CrestSpot, "x" | "y" | "width" | "height">): DesignObject {
  const bounds = boundsOf(crest.polys);
  const ratio = bounds ? (bounds.maxY - bounds.minY) / (bounds.maxX - bounds.minX) : 1;
  return { id: newId(), kind: "image", name: crest.name, polys: crest.polys, layers: crest.layers, x: spot.x, y: spot.y, rotation: 0, size: Math.round(Math.min(spot.width, spot.height / ratio) * 2) / 2 };
}

/**
 * Troca o escudo do desenho, no lugar e na altura do que estava. Sem escudo (`null`), tira o que houver. Foto ou figura que a pessoa pôs
 * no lugar dele só sai com `force`.
 */
export function placeCrest(design: Design, spot: CrestSpot, crest: Crest | null, force: boolean): Design {
  if (!crest) return dropCrest(design, spot);
  const current = design.objects.find((object) => object.kind === "image" && object.name.startsWith(PREFIX) && spot.inside(object)) ?? (force ? design.objects.find((object) => object.kind !== "text" && spot.inside(object)) : undefined);
  if (!current) return force ? { ...design, objects: [...design.objects, crestObject(crest, spot)] } : design;
  const bounds = boundsOf(current.rotation ? transform(localOutline(current), 1, 0, 0, 0) : objectOutline(current));
  const height = bounds ? bounds.maxY - bounds.minY : spot.height;
  const next = { ...crestObject(crest, { x: current.x, y: current.y, width: Math.max(spot.width, current.size), height }), id: current.id, rotation: current.rotation };
  return { ...design, objects: design.objects.map((object) => (object === current ? next : object)) };
}
