/** Como várias peças se arrumam juntas: na vitrine da tela e no chão da foto. */
import { Box3, Group } from "three";

/** Proporção do palco: as fileiras se arrumam para a foto do kit ocupar a tela. */
const STAGE_RATIO = 1.35;

/** As peças em fileiras, como numa vitrine: as que têm corpo embaixo e as chapas penduradas em cima. */
export function shelf(groups: Group[]): Group {
  const gap = 0.55;
  const sized = groups
    .map((group) => {
      const box = new Box3().setFromObject(group);
      return { group, box, width: box.max.x - box.min.x, height: box.max.y - box.min.y, deep: box.max.z - box.min.z };
    })
    .sort((one, other) => other.deep - one.deep);
  type Row = typeof sized;
  const widthOf = (row: Row) => row.reduce((sum, item) => sum + item.width, 0) + gap * (row.length - 1);
  const heightOf = (row: Row) => Math.max(...row.map((item) => item.height));
  /** Todas as quebras possíveis, na ordem. Dobram a cada peça, então em pacote grande valem só as fileiras iguais. */
  const even = (row: Row): Row[][] => Array.from({ length: row.length }, (_, count) => Array.from({ length: Math.ceil(row.length / (count + 1)) }, (__, i) => row.slice(i * (count + 1), (i + 1) * (count + 1))));
  const splits = (rest: Row): Row[][] => (rest.length === 0 ? [[]] : rest.flatMap((_, i) => splits(rest.slice(i + 1)).map((tail) => [rest.slice(0, i + 1), ...tail])));
  const bulk = (rows: Row[]) => Math.max(Math.max(...rows.map(widthOf)) / STAGE_RATIO, rows.reduce((sum, row) => sum + heightOf(row), 0) + gap * (rows.length - 1));
  const rows = (sized.length > 8 ? even(sized) : splits(sized)).reduce((best, next) => (bulk(next) < bulk(best) * 0.98 ? next : best));
  const all = new Group();
  let y = 0;
  for (const row of rows) {
    let x = -widthOf(row) / 2;
    for (const { group, box, width } of row) {
      group.position.x += x - box.min.x;
      group.position.y += y - box.min.y;
      group.position.z -= (box.min.z + box.max.z) / 2;
      x += width + gap;
      all.add(group);
    }
    y += heightOf(row) + gap;
  }
  return all;
}

/** Para a foto: todas as peças no chão, as altas atrás e as baixas na frente. */
export function onFloor(groups: Group[]): Group {
  const gap = 0.4;
  const sized = groups
    .map((group) => ({ group, box: new Box3().setFromObject(group) }))
    .map(({ group, box }) => ({ group, box, width: box.max.x - box.min.x, height: box.max.y - box.min.y, deep: box.max.z - box.min.z }))
    .sort((one, other) => other.height - one.height);
  const total = sized.reduce((sum, item) => sum + item.width + gap, 0);
  const tallest = sized[0]?.height ?? 0;
  const rows: (typeof sized)[] = [[]];
  let used = 0;
  for (const item of sized) {
    // Só vai para a frente o que é bem mais baixo e não tapa a peça de trás.
    if (rows.length === 1 && rows[0].length && item.height < tallest * 0.55 && used > total * 0.45) rows.push([]);
    rows[rows.length - 1].push(item);
    used += item.width + gap;
  }
  const all = new Group();
  let z = 0;
  for (const row of rows) {
    let x = -(row.reduce((sum, item) => sum + item.width, 0) + gap * (row.length - 1)) / 2;
    const deep = Math.max(0, ...row.map((item) => item.deep));
    for (const { group, box, width } of row) {
      group.position.x += x - box.min.x;
      group.position.y -= box.min.y;
      group.position.z += z + deep / 2 - (box.min.z + box.max.z) / 2;
      x += width + gap;
      all.add(group);
    }
    z += deep + gap;
  }
  return all;
}
