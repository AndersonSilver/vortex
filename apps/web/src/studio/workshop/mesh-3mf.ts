/**
 * Abre um .3mf: as peças, as cores e os ajustes de impressão. A cor pode vir de três jeitos: pintada
 * triângulo a triângulo no Bambu Studio e no Orca, por parte do objeto, ou nas cores do próprio 3MF.
 */
import { strFromU8, unzipSync } from "three/examples/jsm/libs/fflate.module.js";
import { plateOrigin } from "../../lib/bambu-project";
import { MAX_TRIANGLES, MeshProblem, type Loaded, type LoadedItem, type Paint, type PlateMap, type Run, type Sliced, type Solid } from "./mesh-file";
import { densityOf, flowOf, hexOf, ownRecipe, projectRecipe, type Filament, type Recipe } from "./recipe";

/** Linha a linha do 3MF: x' = x·m0 + y·m3 + z·m6 + m9, e assim por diante. */
type Turn = number[];
const STILL: Turn = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
const turnOf = (text: string | undefined): Turn => {
  const values = text?.trim().split(/\s+/).map(Number) ?? [];
  return values.length === 12 && values.every(Number.isFinite) ? values : STILL;
};
/** Primeiro `a`, depois `b`. */
const join = (a: Turn, b: Turn): Turn => {
  const out: number[] = [];
  for (let row = 0; row < 4; row++) for (let k = 0; k < 3; k++) out.push(a[row * 3] * b[k] + a[row * 3 + 1] * b[3 + k] + a[row * 3 + 2] * b[6 + k] + (row === 3 ? b[9 + k] : 0));
  return out;
};
const attribute = (tag: string, name: string) => new RegExp(`(?:^|[\\s:])${name}\\s*=\\s*"([^"]*)"`).exec(tag)?.[1];
const plain = (text: string) => text.replace(/&(lt|gt|quot|apos|amp|#\d+);/g, (_, code: string) => ({ lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" })[code] ?? String.fromCodePoint(Number(code.slice(1)) || 32));
const UNITS: Record<string, number> = { micron: 0.001, millimeter: 1, centimeter: 10, inch: 25.4, foot: 304.8, meter: 1000 };

interface Link {
  id: string;
  path: string;
  turn: Turn;
}
interface Piece {
  name: string;
  points: Float64Array | null;
  faces: Uint32Array | null;
  /** A pintura do Bambu, por triângulo: o texto que ele grava. */
  brush: Map<number, string> | null;
  /** Cor do 3MF padrão por triângulo, em posição na lista de cores; -1 é a do objeto. */
  dye: Int16Array | null;
  /** Cor do 3MF padrão do objeto todo. */
  hue: number;
  inner: Link[];
}

/** Lista que cresce sem copiar a cada ponto. */
class Heap {
  data = new Float32Array(9 * 4096);
  size = 0;
  push(value: number) {
    if (this.size === this.data.length) {
      const larger = new Float32Array(this.data.length * 2);
      larger.set(this.data);
      this.data = larger;
    }
    this.data[this.size++] = value;
  }
}

/** As cores do 3MF padrão, juntas numa lista só. Passou de 32, a mais parecida serve. */
class Dyes {
  hexes: string[] = [];
  private known = new Map<string, number>();
  of(hex: string): number {
    const at = this.known.get(hex);
    if (at !== undefined) return at;
    let index = this.hexes.length;
    if (index >= 32) {
      const rgb = (text: string) => [1, 3, 5].map((start) => parseInt(text.slice(start, start + 2), 16));
      const far = (other: string) => rgb(other).reduce((sum, value, k) => sum + (value - rgb(hex)[k]) ** 2, 0);
      index = this.hexes.reduce((best, other, i) => (far(other) < far(this.hexes[best]) ? i : best), 0);
    } else this.hexes.push(hex);
    this.known.set(hex, index);
    return index;
  }
}

/** Três números de cada ponto. Quase todo programa grava nesta ordem; quando não, lê um a um. */
function pointsOf(body: string): Float64Array {
  const out: number[] = [];
  for (const match of body.matchAll(/<(?:\w+:)?vertex\s+x="([^"]*)"\s+y="([^"]*)"\s+z="([^"]*)"/g)) out.push(+match[1], +match[2], +match[3]);
  if (!out.length) for (const [found] of body.matchAll(/<(?:\w+:)?vertex\b[^>]*>/g)) out.push(...["x", "y", "z"].map((key) => Number(attribute(found, key))));
  return new Float64Array(out);
}

function readModel(text: string, home: string, pieces: Map<string, Piece>, dyes: Dyes): Link[] {
  // Grupos de cor: de id para as cores dele, na ordem.
  const inks = new Map<string, number[]>();
  for (const [, , head, body] of text.matchAll(/<(?:\w+:)?(colorgroup|basematerials)\b([^>]*)>([\s\S]*?)<\/(?:\w+:)?\1>/g)) {
    const colors = [...body.matchAll(/(?:displaycolor|color)\s*=\s*"([^"]*)"/g)].map((match) => dyes.of(hexOf(match[1]) ?? "#FFFFFF"));
    inks.set(attribute(head, "id") ?? "", colors);
  }
  for (const [, head, body] of text.matchAll(/<(?:\w+:)?object\b([^>]*)>([\s\S]*?)<\/(?:\w+:)?object>/g)) {
    const id = attribute(head, "id");
    // Modificador e bloqueio de suporte não são peça.
    if (!id || /support|other/.test(attribute(head, "type") ?? "")) continue;
    const points = pointsOf(body);
    const faces: number[] = [];
    const brush = new Map<number, string>();
    const group = attribute(head, "pid");
    const hue = inks.get(group ?? "")?.[Number(attribute(head, "pindex") ?? 0)] ?? -1;
    let dye: number[] | null = null;
    for (const match of body.matchAll(/<(?:\w+:)?triangle\b([^>]*)>/g)) {
      const quick = /^\s+v1="(\d+)"\s+v2="(\d+)"\s+v3="(\d+)"/.exec(match[1]);
      const at = faces.length / 3;
      if (quick) faces.push(+quick[1], +quick[2], +quick[3]);
      else faces.push(...["v1", "v2", "v3"].map((key) => Number(attribute(match[1], key))));
      const rest = quick ? match[1].slice(quick[0].length) : match[1];
      if (rest.length < 5) continue;
      const strokes = /paint_color="([^"]+)"/.exec(rest)?.[1];
      if (strokes) brush.set(at, strokes);
      if (!inks.size) continue;
      const own = inks.get(attribute(rest, "pid") ?? group ?? "")?.[Number(attribute(rest, "p1") ?? -1)];
      if (own !== undefined) (dye ??= [])[at] = own;
    }
    const inner = [...body.matchAll(/<(?:\w+:)?component\b[^>]*>/g)].map(([tag]) => ({ id: attribute(tag, "objectid") ?? "", path: attribute(tag, "path")?.replace(/^\//, "") ?? home, turn: turnOf(attribute(tag, "transform")) }));
    pieces.set(`${home}#${id}`, {
      name: plain(attribute(head, "name") ?? ""),
      points: points.length ? points : null,
      faces: faces.length ? new Uint32Array(faces) : null,
      brush: brush.size ? brush : null,
      dye: dye && Int16Array.from({ length: faces.length / 3 }, (_, i) => dye![i] ?? -1),
      hue,
      inner,
    });
  }
  return [...text.matchAll(/<(?:\w+:)?item\b[^>]*>/g)].filter(([tag]) => attribute(tag, "printable") !== "0").map(([tag]) => ({ id: attribute(tag, "objectid") ?? "", path: attribute(tag, "path")?.replace(/^\//, "") ?? home, turn: turnOf(attribute(tag, "transform")) }));
}

type Corner = [number, number, number];
const middle = (a: Corner, b: Corner): Corner => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];

/**
 * Desenha um triângulo pintado. O texto é lido de trás para a frente, quatro bits por letra: os dois de
 * baixo dizem em quantos lados o triângulo foi cortado; os de cima, a cor (0 é a do objeto) ou qual é o
 * lado especial do corte. Os pedaços vêm do último para o primeiro.
 */
export function strokes(text: string, corners: [Corner, Corner, Corner], put: (tint: number, a: Corner, b: Corner, c: Corner) => void) {
  let at = text.length;
  const next = () => (at > 0 ? parseInt(text[--at], 16) || 0 : 0);
  const draw = (a: Corner, b: Corner, c: Corner, depth: number) => {
    const code = next();
    const cuts = code & 3;
    if (!cuts || depth > 24) {
      let tint = code >> 2;
      if (tint === 3) {
        let more = next();
        while (more === 15) {
          tint += 15;
          more = next();
        }
        tint += more;
      }
      return put(tint, a, b, c);
    }
    const [p, q, r] = [
      [a, b, c],
      [b, c, a],
      [c, a, b],
      [a, b, c],
    ][code >> 2];
    if (cuts === 1) {
      const m = middle(q, r);
      draw(m, r, p, depth + 1);
      draw(p, q, m, depth + 1);
    } else if (cuts === 2) {
      const [m, n] = [middle(p, q), middle(p, r)];
      draw(q, r, n, depth + 1);
      draw(m, q, n, depth + 1);
      draw(p, m, n, depth + 1);
    } else {
      const [m, n, o] = [middle(p, q), middle(q, r), middle(r, p)];
      draw(m, n, o, depth + 1);
      draw(n, r, o, depth + 1);
      draw(m, q, n, depth + 1);
      draw(p, m, o, depth + 1);
    }
  };
  draw(...corners, 0);
}

/** Tempo e peso que o Bambu Studio (ou o Orca) gravou ao fatiar. */
function slicedOf(text: string | undefined): Sliced | null {
  if (!text) return null;
  const all = (key: string) => [...text.matchAll(new RegExp(`key="${key}"\\s+value="([^"]*)"`, "g"))].map((match) => Number(match[1])).filter((value) => value > 0);
  const [seconds, grams] = [all("prediction"), all("weight")];
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
  return seconds.length && grams.length ? { plates: seconds.length, seconds: sum(seconds), grams: sum(grams) } : null;
}

interface ObjectNote {
  name: string;
  /** Filamento do objeto e de cada parte, a partir de 1. */
  tint: number;
  parts: Map<string, number>;
  /** Partes que o Bambu usa para tirar material, mudar ajuste ou marcar suporte: não são a peça. */
  skipped: Set<string>;
  own: Partial<Recipe>;
}
const notesOf = (text: string) => Object.fromEntries([...text.matchAll(/<metadata\s+key="([^"]*)"\s+value="([^"]*)"/g)].map(([, key, value]) => [key, value]));

function readNotes(text: string): { objects: Map<string, ObjectNote>; plates: { id: string; instance: number }[][] } {
  const objects = new Map<string, ObjectNote>();
  for (const [, id, body] of text.matchAll(/<object\s+id="([^"]*)"[^>]*>([\s\S]*?)<\/object>/g)) {
    const cut = body.search(/<part\b/);
    const all = notesOf(cut < 0 ? body : body.slice(0, cut));
    const note: ObjectNote = { name: plain(all.name ?? ""), tint: Number(all.extruder) || 1, parts: new Map(), skipped: new Set(), own: ownRecipe(all) };
    for (const [, head, inside] of body.matchAll(/<part\b([^>]*)>([\s\S]*?)<\/part>/g)) {
      const part = attribute(head, "id") ?? "";
      const kind = attribute(head, "subtype");
      if (kind && kind !== "normal_part") note.skipped.add(part);
      const tint = Number(notesOf(inside).extruder);
      if (tint > 0) note.parts.set(part, tint);
    }
    objects.set(id, note);
  }
  const plates = [...text.matchAll(/<plate>([\s\S]*?)<\/plate>/g)].map(([, body]) =>
    [...body.matchAll(/<model_instance>([\s\S]*?)<\/model_instance>/g)].map(([, inside]) => {
      const all = notesOf(inside);
      return { id: all.object_id ?? "", instance: Number(all.instance_id) || 0 };
    }),
  );
  return { objects, plates };
}

/** Junta os triângulos da mesma parte e da mesma cor, um grupo depois do outro. */
function sorted(points: Float32Array, owners: number[], tints: number[]): Paint {
  const groups = new Map<number, number[]>();
  tints.forEach((tint, i) => {
    const key = owners[i] * 256 + tint;
    const group = groups.get(key);
    if (group) group.push(i);
    else groups.set(key, [i]);
  });
  const out = new Float32Array(points.length);
  const runs: Run[] = [];
  let at = 0;
  for (const [key, group] of [...groups].sort(([a], [b]) => a - b)) {
    runs.push({ shell: Math.floor(key / 256), tint: key % 256, from: at, count: group.length });
    for (const i of group) out.set(points.subarray(i * 9, i * 9 + 9), at++ * 9);
  }
  return { points: out, runs };
}

export function read3mf(title: string, bytes: Uint8Array, tidy: (soup: Float32Array) => Solid): Loaded {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, { filter: ({ name }) => /\.model$|(slice_info|model_settings|project_settings)\.config$/.test(name) });
  } catch {
    throw new MeshProblem("Não consegui abrir este .3mf. O arquivo pode ter vindo incompleto.");
  }
  const textOf = (end: string) => {
    const name = Object.keys(files).find((one) => one.endsWith(end));
    return name ? strFromU8(files[name]) : undefined;
  };
  const pieces = new Map<string, Piece>();
  const dyes = new Dyes();
  const names = Object.keys(files).filter((name) => name.endsWith(".model"));
  const main = names.find((name) => /3dmodel\.model$/i.test(name)) ?? names[0];
  if (!main) throw new MeshProblem("Este .3mf só tem o resultado do fatiador, sem a peça dentro.");
  let build: Link[] = [];
  let unit = 1;
  let propped = false;
  for (const name of names) {
    const text = strFromU8(files[name]);
    const items = readModel(text, name, pieces, dyes);
    propped ||= text.includes('paint_supports="');
    if (name !== main) continue;
    build = items;
    unit = UNITS[attribute(/<(?:\w+:)?model\b[^>]*>/.exec(text)?.[0] ?? "", "unit") ?? "millimeter"] ?? 1;
  }
  const project = projectRecipe(textOf("project_settings.config") ?? "");
  if (project?.byHand && !propped) project.recipe.support = false;
  const { objects, plates } = readNotes(textOf("model_settings.config") ?? "");
  // Arquivo do Bambu manda na cor; sem ele, valem as cores do próprio 3MF.
  const listed = project?.filaments.length ? project.filaments : null;
  const filaments: Filament[] = listed ?? dyes.hexes.map((hex) => ({ hex, kind: "", density: densityOf("PLA"), flow: flowOf("PLA") }));
  const last = Math.max(0, Math.min(filaments.length, 32) - 1);

  let read = 0;
  const gather = (link: Link, note: ObjectNote | undefined) => {
    const [whole, painted] = [new Heap(), new Heap()];
    const [owners, tints]: [number[], number[]] = [[], []];
    let brushed = 0;
    const place = ({ id, path, turn }: Link, depth: number, above: number) => {
      const piece = pieces.get(`${path}#${id}`);
      if (!piece || depth > 8 || (depth > 0 && note?.skipped.has(id))) return;
      const base = listed ? Math.min(last, (note?.parts.get(id) ?? note?.tint ?? 1) - 1) : piece.hue >= 0 ? piece.hue : above;
      if (piece.points && piece.faces) {
        if ((read += piece.faces.length / 3) > MAX_TRIANGLES) throw new MeshProblem("O arquivo tem triângulos demais para abrir no navegador.");
        // Peça espelhada pela posição vira do avesso; os cantos trocam de ordem para a face continuar para fora.
        const [a, b, c, d, e, f, g, h, i] = turn;
        const mirrored = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g) < 0;
        const { points, faces, brush, dye } = piece;
        // Parte pintada é um sólido só, com várias cores; as lisas da mesma cor se juntam.
        const shell = brush || dye ? 100 + brushed++ : base;
        const seat = (corner: number): Corner => {
          const at = faces[corner] * 3;
          const [x, y, z] = [points[at], points[at + 1], points[at + 2]];
          return [0, 1, 2].map((k) => (x * turn[k] + y * turn[3 + k] + z * turn[6 + k] + turn[9 + k]) * unit) as Corner;
        };
        const put = (tint: number, ...corners: [Corner, Corner, Corner]) => {
          for (const at of mirrored ? [0, 2, 1] : [0, 1, 2]) for (const value of corners[at]) painted.push(value);
          owners.push(shell);
          tints.push(tint);
        };
        for (let t = 0; t < faces.length / 3; t++) {
          const corners: [Corner, Corner, Corner] = [seat(t * 3), seat(t * 3 + 1), seat(t * 3 + 2)];
          for (const at of mirrored ? [0, 2, 1] : [0, 1, 2]) for (const value of corners[at]) whole.push(value);
          const marks = listed && brush?.get(t);
          if (marks) strokes(marks, corners, (tint, ...own) => put(tint ? Math.min(last, tint - 1) : base, ...own));
          else put(!listed && dye && dye[t] >= 0 ? dye[t] : base, ...corners);
        }
        if (painted.size / 9 > MAX_TRIANGLES * 1.5) throw new MeshProblem("A pintura deste arquivo tem pedaços demais para abrir no navegador.");
      }
      for (const inner of piece.inner) place({ ...inner, turn: join(inner.turn, turn) }, depth + 1, base);
    };
    place(link, 0, 0);
    return { soup: whole.data.slice(0, whole.size), points: painted.data.subarray(0, painted.size), owners, tints };
  };

  // Do que o objeto é feito. Dois objetos que usam a mesma malha, do mesmo jeito, são a mesma peça.
  const madeOf = ({ id, path }: Link, note: ObjectNote | undefined): string => {
    const piece = pieces.get(`${path}#${id}`);
    const tint = (one: string) => note?.parts.get(one) ?? note?.tint ?? 1;
    const inner = piece?.points ? null : piece?.inner.filter((one) => !note?.skipped.has(one.id));
    const own = JSON.stringify(note?.own ?? {});
    return inner ? `${inner.map((one) => `${one.path}#${one.id}*${tint(one.id)}@${one.turn.map((value) => value.toFixed(4)).join()}`).join("+")}${own}` : `${path}#${id}*${tint(id)}${own}`;
  };
  const items: LoadedItem[] = [];
  const found = new Map<string, { item: number; middle: [number, number] }>();
  const placed: { id: string; item: number; x: number; y: number }[] = [];
  for (const link of build) {
    const note = objects.get(link.id);
    // A mesma peça na mesma posição de imprimir, em outro lugar da mesa, conta como cópia.
    const key = `${madeOf(link, note)}|${link.turn.slice(0, 9).map((value) => value.toFixed(4)).join()}`;
    let known = found.get(key);
    if (known) items[known.item].count++;
    else {
      const { soup, points, owners, tints } = gather({ ...link, turn: [...link.turn.slice(0, 9), 0, 0, 0] }, note);
      if (!soup.length || !soup.every(Number.isFinite)) continue;
      const solid = tidy(soup);
      if (!solid.faces.length) continue;
      const [low, high] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
      for (let i = 0; i < soup.length; i++) {
        low[i % 3] = Math.min(low[i % 3], soup[i]);
        high[i % 3] = Math.max(high[i % 3], soup[i]);
      }
      const move = [-(low[0] + high[0]) / 2, -(low[1] + high[1]) / 2, -low[2]];
      const several = tints.some((tint) => tint !== tints[0]);
      const paint = several ? sorted(points.map((value, i) => value + move[i % 3]), owners, tints) : null;
      const name = (note?.name || pieces.get(`${link.path}#${link.id}`)?.name || "").replace(/\.(stl|3mf|obj|step|stp)$/i, "");
      known = { item: items.length, middle: [-move[0], -move[1]] };
      found.set(key, known);
      items.push({ name, count: 1, solid, paint, tint: tints[0], own: note?.own ?? {} });
    }
    placed.push({ id: link.id, item: known.item, x: known.middle[0] + link.turn[9] * unit, y: known.middle[1] + link.turn[10] * unit });
  }
  if (!items.length) throw new MeshProblem("Não achei nenhuma peça neste .3mf.");
  items.forEach((item, i) => (item.name ||= items.length > 1 ? `Peça ${i + 1}` : title));

  const bed = project?.recipe.bed ?? 256;
  const maps = plates.map((plate, index): PlateMap => {
    const [left, front] = plateOrigin(index, plates.length, bed);
    const places = plate.flatMap(({ id, instance }) => {
      const one = placed.filter((other) => other.id === id)[instance];
      return one ? [{ item: one.item, x: one.x - left, y: one.y - front }] : [];
    });
    return { places, tower: project?.towers[index] ?? project?.towers[0] ?? null };
  });
  return { items, sliced: slicedOf(textOf("slice_info.config")), filaments, recipe: project?.recipe ?? null, plates: maps.filter(({ places }) => places.length) };
}
