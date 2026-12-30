/**
 * Lista de nomes para gerar uma peça para cada um. Aceita nomes soltos, um por linha ou separados por
 * vírgula, e linhas coladas de uma planilha, com quantidade, cor e time em qualquer ordem.
 */
export interface NameRow {
  name: string;
  count: number;
  /** Cor da peça, em #RRGGBB. */
  color?: string;
  team?: string;
}

export interface NameList {
  rows: NameRow[];
  /** Peças somadas. */
  total: number;
  /** Células que não são nome, quantidade, cor nem time. */
  ignored: string[];
  /** Linhas que passaram do limite. */
  cut: number;
}

/** Quantas peças uma lista pode pedir, somando todos os arquivos. */
export const MAX_PIECES = 300;
const MAX_NAME = 40;

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

const HEADER = /^(nomes?|names?|alun[oa]s?|convidad[oa]s?|pessoas?|criancas?|jogador(es)?)( completos?)?$/;

export function readNames(text: string, colors: { name: string; hex: string }[], teams: string[]): NameList {
  const colorOf = (cell: string) => (/^#[0-9a-f]{6}$/i.test(cell) ? cell.toUpperCase() : colors.find((color) => plain(color.name) === plain(cell))?.hex.toUpperCase());
  const teamOf = (cell: string) => teams.find((team) => plain(team) === plain(cell));
  const list: NameList = { rows: [], total: 0, ignored: [], cut: 0 };
  const add = (row: NameRow) => {
    if (list.total + row.count > MAX_PIECES) list.cut++;
    else {
      list.rows.push(row);
      list.total += row.count;
    }
  };
  /** Diz o que a célula é, sem ser nome. Devolve falso quando não reconhece. */
  const detail = (row: NameRow, cell: string, table: boolean) => {
    const times = /^x?\s*(\d{1,3})\s*x?$/i.exec(cell);
    if (times) row.count = Math.max(1, Number(times[1]));
    // Fora da planilha, "Rosa" no meio de uma lista é gente.
    else if (!table) return false;
    else if (colorOf(cell)) row.color = colorOf(cell);
    else if (teamOf(cell)) row.team = teamOf(cell);
    else return false;
    return true;
  };

  text.split(/\r?\n/).forEach((line, index) => {
    const table = /[\t;]/.test(line);
    const cells = line.split(table ? /[\t;]/ : ",").map((cell) => cell.replace(/^"|"$/g, "").trim());
    if (index === 0 && HEADER.test(plain(cells[0]))) return;
    let row: NameRow | null = null;
    for (const cell of cells) {
      if (!cell) continue;
      if (row && detail(row, cell, table)) continue;
      if (row && table) {
        list.ignored.push(cell);
        continue;
      }
      if (row) add(row);
      row = { name: cell.slice(0, MAX_NAME), count: 1 };
    }
    if (row) add(row);
  });
  return list;
}

/** Arquivo de planilha exportado como CSV ou texto: a vírgula vira coluna. */
export async function readSheet(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  let text = new TextDecoder("utf-8").decode(bytes);
  // O Excel brasileiro salva CSV em Windows-1252: os acentos chegam trocados em UTF-8.
  if (text.includes("\uFFFD")) text = new TextDecoder("windows-1252").decode(bytes);
  text = text.replace(/^\uFEFF/, "");
  return /[\t;]/.test(text) ? text.trim() : text.trim().replace(/,/g, "\t");
}

/** Divide as peças em arquivos que o navegador e o fatiador aguentam. */
export function batches<T>(items: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) => items.slice(index * size, (index + 1) * size));
}
