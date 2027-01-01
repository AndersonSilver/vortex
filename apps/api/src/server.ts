import "reflect-metadata";
import { createApp } from "./app";
import { env } from "./config/env";
import { AppDataSource } from "./config/data-source";
import { installDataScope } from "./config/data-scope";
import { ensureBucketExists } from "./config/storage";
import { wake } from "./modules/studio-ai/studio-ai.service";
import { prepareModels } from "./modules/studio/studio.service";

/** Primeiro o site atende quem estava esperando ele voltar. */
const PREPARE_AFTER_MS = 20_000;

async function main() {
  await AppDataSource.initialize();
  console.log("[api] Postgres conectado.");

  const pendingMigrations = await AppDataSource.showMigrations();
  if (pendingMigrations) {
    console.log("[api] Rodando migrations pendentes...");
    await AppDataSource.runMigrations();
    console.log("[api] Migrations aplicadas.");
  }

  installDataScope(AppDataSource);

  await ensureBucketExists();
  console.log("[api] Bucket MinIO verificado.");

  const app = createApp();
  app.listen(env.apiPort, () => {
    console.log(`[api] Servidor rodando em http://localhost:${env.apiPort}`);
  });

  // Geração que estava em andamento quando o servidor parou segue de onde estava.
  wake();

  // Esculpir ocupa a máquina: no computador de quem desenvolve, só com pedido.
  if (process.env.NODE_ENV === "production" || process.env.STUDIO_PREPARE) {
    setTimeout(() => prepareModels().catch((error: Error) => console.error("[estúdio] Preparo dos modelos parou:", error.message)), PREPARE_AFTER_MS).unref();
  }
}

main().catch((error) => {
  console.error("[api] Falha ao iniciar o servidor:", error);
  process.exit(1);
});
