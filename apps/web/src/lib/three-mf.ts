/**
 * As malhas de impressão e a entrega de um arquivo ao navegador. Quem escreve o .3mf é o servidor
 * (apps/web/maker): aqui só se mede a peça.
 */
import type { BufferGeometry } from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Uma parte de cor única dentro de um objeto. */
export interface MfPart {
  name: string;
  colorHex: string;
  /** x, y, z de cada vértice, em sequência, em milímetros. */
  vertices: number[];
  /** Três índices de vértice por triângulo. */
  triangles: number[];
  /** Parte negativa: o fatiador tira este volume do objeto, sem suporte dentro. */
  hole?: boolean;
}

/** Um objeto da mesa. Com mais de uma parte, o fatiador deixa escolher o filamento de cada uma. */
export interface MfObject {
  name: string;
  parts: MfPart[];
  /** O objeto tem parte no ar e já vai com suporte em árvore ligado, só para ele. */
  support?: boolean;
  /** Altura de camada e tipo de parede só deste objeto. */
  print?: { layerHeight?: number; thinWalls?: boolean; /** Sem miolo oco: peça que a luz atravessa. */ solid?: boolean; /** Aba na mesa, para peça alta e fina não soltar. */ brim?: boolean; /** Limpa o bico no recheio da peça, para perder menos filamento na torre. */ purgeInside?: boolean; /** Miolo: só o que segura os tetos, ou uma grade aberta. Sem isto, o do perfil. */ core?: "light" | "firm"; /** Troca de cor poucas vezes, sempre na camada inteira: dispensa a torre de limpeza. */ bare?: boolean };
}

/**
 * Junta os vértices repetidos de uma malha. O three.js entrega triângulos soltos, cada um com
 * seus três vértices; o fatiador só entende que a peça é fechada se triângulos vizinhos
 * apontarem para o mesmo vértice. Devolve uma cópia; a original não é alterada.
 */
export function weld(source: BufferGeometry): BufferGeometry {
  let geometry = source.index ? source.toNonIndexed() : source.clone();
  for (const name of Object.keys(geometry.attributes)) {
    if (name !== "position") geometry.deleteAttribute(name);
  }
  // Tolerância mínima de propósito: só junta vértices que são o mesmo ponto. Uma tolerância
  // folgada cola pontos vizinhos de cantos apertados das letras e cria arestas com quatro faces.
  geometry = mergeVertices(geometry, 1e-6);
  return geometry;
}

/** Acrescenta uma malha já soldada à parte, passando cada vértice por `place`. */
export function appendGeometry(
  part: MfPart,
  geometry: BufferGeometry,
  place: (x: number, y: number, z: number) => [number, number, number],
): void {
  const offset = part.vertices.length / 3;
  const position = geometry.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    part.vertices.push(...place(position.getX(i), position.getY(i), position.getZ(i)));
  }
  const index = geometry.index!;
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    const b = index.getX(i + 1);
    const c = index.getX(i + 2);
    // Triângulo que perdeu um vértice na junção não tem área; fora.
    if (a !== b && b !== c && a !== c) part.triangles.push(a + offset, b + offset, c + offset);
  }
}

/** Nome de arquivo sem acento nem espaço, a partir do título da peça. */
export function fileNameFor(title: string): string {
  const slug = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return `${slug || "peca"}.3mf`;
}

/** Entrega o arquivo ao navegador como download. */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  // O navegador precisa de um instante para começar o download antes de a URL sumir.
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
