/** A foto do pedido. Prepara a da pessoa antes de sair do aparelho: tamanho que o gerador aproveita e sem os dados escondidos da câmera. */

const LONGEST = 2048;
const SHORTEST = 256;
/** O servidor aceita até 10 MB. */
const HEAVIEST = 9_000_000;

export interface Photo {
  blob: Blob;
  url: string;
  /** Quando é uma imagem gerada aqui: o texto de onde ela saiu, que dá nome à peça. */
  prompt?: string;
}
export class PhotoProblem extends Error {}

const save = (canvas: HTMLCanvasElement, type: string) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.92));

export async function readPhoto(file: File): Promise<Photo> {
  // O navegador vira a foto do celular conforme a câmera anotou.
  const image = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (!image) throw new PhotoProblem(/heic|heif/i.test(file.type + file.name) ? "Este navegador não abre foto HEIC do iPhone. Mande em JPG ou tire um print dela." : "Não consegui abrir esta foto. Use JPG, PNG ou WebP.");
  const { width, height } = image;
  if (Math.min(width, height) < SHORTEST) throw new PhotoProblem(`A foto é pequena demais: ${width} × ${height}. Use uma com pelo menos ${SHORTEST} pixels de cada lado.`);
  const scale = Math.min(1, LONGEST / Math.max(width, height));
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [Math.round(width * scale), Math.round(height * scale)];
  const context = canvas.getContext("2d")!;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  // Recorte sem fundo ajuda o gerador: só o PNG guarda a transparência.
  let blob = /png|webp/.test(file.type) ? await save(canvas, "image/png") : null;
  if (!blob || blob.size > HEAVIEST) {
    context.globalCompositeOperation = "destination-over";
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    blob = await save(canvas, "image/jpeg");
  }
  if (!blob) throw new PhotoProblem("Não consegui preparar esta foto. Tente outra.");
  return { blob, url: URL.createObjectURL(blob) };
}

const THUMB = 480;
/** Retrato pequeno da imagem gerada, para a galeria. */
export async function thumbOf(url: string): Promise<string | null> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const scale = THUMB / Math.max(image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [Math.round(image.naturalWidth * scale), Math.round(image.naturalHeight * scale)];
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return [0.82, 0.6, 0.4].map((quality) => canvas.toDataURL("image/jpeg", quality)).find((data) => data.length < 88_000) ?? null;
}
