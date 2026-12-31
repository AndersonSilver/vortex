/** Junta o gerador de arquivos num módulo só, que a API abre numa thread. `--watch` refaz a cada mudança. */
import { context } from "esbuild";
import { fileURLToPath } from "node:url";

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const bundle = await context({
  entryPoints: [here("./worker.ts")],
  outfile: here("./dist/maker.mjs"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  // Dependência CommonJS que chama `require` por dentro.
  banner: { js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);' },
  logLevel: "warning",
});
if (process.argv.includes("--watch")) await bundle.watch();
else {
  await bundle.rebuild();
  await bundle.dispose();
}
