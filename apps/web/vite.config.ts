import { spawn } from "node:child_process";
import { readdirSync } from "node:fs";
import { dirname, posix, relative, resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

/**
 * Só no desenvolvimento: cada imagem de um `import.meta.glob` vira um módulo, e são centenas por página aberta.
 * Aqui a lista já sai com os endereços, e o navegador só baixa a imagem que aparece na tela.
 * Imagem nova ou retirada entra na próxima vez que a página abrir.
 */
function pictureLists(): Plugin {
  /** Os arquivos que têm uma lista de imagens. */
  const listers = new Set<string>();
  return {
    name: "picture-lists",
    apply: "serve",
    enforce: "pre",
    configureServer({ watcher, moduleGraph }) {
      const refresh = (file: string) => {
        if (!file.endsWith(".webp")) return;
        for (const id of listers) for (const module of moduleGraph.getModulesByFile(id) ?? []) moduleGraph.invalidateModule(module);
      };
      watcher.on("add", refresh);
      watcher.on("unlink", refresh);
    },
    transform(code, id) {
      if (!id.includes("/src/") || !code.includes("import.meta.glob<string>(")) return;
      listers.add(id.split("?")[0]);
      return code.replace(/import\.meta\.glob<string>\("([^"*]+)\*\.webp",[^)]*\)/g, (_, folder: string) => {
        const path = resolve(dirname(id.split("?")[0]), folder);
        const served = `/${relative(__dirname, path).split("\\").join(posix.sep)}/`;
        const files = readdirSync(path).filter((file) => file.endsWith(".webp"));
        return `(${JSON.stringify(Object.fromEntries(files.map((file) => [folder + file, served + file])))} as Record<string, string>)`;
      });
    },
  };
}

/** Só no desenvolvimento: refaz o gerador de arquivos da API a cada mudança nos modelos. Fecha junto com o servidor. */
function makerBundle(): Plugin {
  return {
    name: "maker-bundle",
    apply: "serve",
    configureServer(server) {
      const child = spawn(process.execPath, [resolve(__dirname, "maker/build.mjs"), "--watch"], { stdio: ["pipe", "inherit", "inherit"] });
      server.httpServer?.once("close", () => child.kill());
    },
  };
}

export default defineConfig({
  plugins: [pictureLists(), makerBundle(), react()],
  // O worker da Oficina baixa o cortador de sólidos só quando precisa.
  worker: { format: "es" },
  optimizeDeps: { exclude: ["manifold-3d"] },
  server: {
    port: 5173,
    host: true,
  },
});
