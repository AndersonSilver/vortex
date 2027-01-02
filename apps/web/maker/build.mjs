/** Junta o gerador de arquivos num módulo só, que a API abre numa thread, e num outro o que alivia as peças do Estúdio IA. `--watch` refaz a cada mudança. */
import { context } from "esbuild";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { sculptVersion } from "./sculpt-version.mjs";

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const VERSION = here("./dist/sculpt-version.txt");

const bundle = await context({
  entryPoints: { maker: here("./worker.ts"), slimmer: here("./slimmer.ts") },
  outdir: here("./dist"),
  outExtension: { ".js": ".mjs" },
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  // Dependência CommonJS que chama `require` por dentro.
  banner: { js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);' },
  logLevel: "warning",
  plugins: [
    {
      name: "sculpt-version",
      setup: ({ onStart }) =>
        onStart(async () => {
          await mkdir(here("./dist"), { recursive: true });
          await writeFile(VERSION, await sculptVersion());
        }),
    },
  ],
});
if (process.argv.includes("--watch")) await bundle.watch();
else {
  await bundle.rebuild();
  await bundle.dispose();
}
