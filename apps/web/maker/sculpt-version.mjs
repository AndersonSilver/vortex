/**
 * Uma marca curta da conta que esculpe as peças. Só muda quando a conta muda: publicar outra coisa
 * no site não joga fora as malhas já guardadas.
 */
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

const here = (path) => fileURLToPath(new URL(path, import.meta.url));

export async function sculptVersion() {
  const { outputFiles } = await build({
    stdin: { contents: 'export * from "../src/studio/carve"; export * from "../src/studio/sculptor"; export * from "./shell-view";', resolveDir: here("."), loader: "ts" },
    bundle: true,
    write: false,
    // Sem nomes de arquivo nem comentário: o texto depende só do código.
    minify: true,
    platform: "node",
    format: "esm",
    target: "node20",
    logLevel: "silent",
  });
  return createHash("sha256").update(outputFiles[0].contents).digest("hex").slice(0, 12);
}
