/**
 * As malhas esculpidas, guardadas em disco: um vaso leva dezenas de segundos na primeira vez e nada nas
 * outras. Cada uma tem dois arquivos: `.shell`, a que vai para o .3mf, e `.view`, a que a tela do site busca.
 * Aqui moram também as `.light`, do `lighter.ts`.
 */
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rename, stat, unlink, utimes, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { deserialize, serialize } from "node:v8";
import { promisify } from "node:util";
import { gzip } from "node:zlib";
import type { ShellShelf } from "../src/studio/sculptor";
import { packView } from "./shell-view";

/** Passando disto, saem as que estão há mais tempo sem uso. */
const LIMIT = 4_000_000_000;
const DAY_MS = 24 * 60 * 60_000;
const pressed = promisify(gzip);

/** `version`: a marca da conta de esculpir. Mudou a conta, as malhas antigas não servem mais. */
export function diskShelf(folder: string, version: string, missed: () => void): ShellShelf {
  const pathOf = (id: string, kind: "shell" | "view") => join(folder, `${createHash("sha256").update(id).digest("hex")}.${version}.${kind}`);

  async function trim() {
    const files = await Promise.all(
      (await readdir(folder)).filter((name) => /\.(shell|view|light)$/.test(name)).map(async (name) => {
        const path = join(folder, name);
        const { size, mtimeMs } = await stat(path);
        // As de uma conta antiga são as primeiras a sair, e em um dia saem mesmo com espaço sobrando.
        const old = !name.includes(`.${version}.`);
        if (old && Date.now() - mtimeMs > DAY_MS) {
          await unlink(path);
          return { path, size: 0, age: Infinity };
        }
        return { path, size, age: old ? 0 : mtimeMs };
      }),
    );
    let total = files.reduce((sum, { size }) => sum + size, 0);
    for (const { path, size } of files.sort((one, other) => one.age - other.age)) {
      if (total <= LIMIT) return;
      await unlink(path);
      total -= size;
    }
  }

  /** Aparece inteiro ou não aparece: outra thread pode estar lendo. */
  async function save(path: string, bytes: Uint8Array) {
    const draft = `${path}.${process.pid}-${Math.random().toString(36).slice(2)}`;
    await writeFile(draft, bytes);
    await rename(draft, path);
  }

  return {
    get: async (id) => {
      try {
        const path = pathOf(id, "shell");
        const shell = deserialize(await readFile(path));
        const now = new Date();
        await Promise.all([utimes(path, now, now), utimes(pathOf(id, "view"), now, now).catch(() => undefined)]);
        return shell;
      } catch {
        missed();
        return null;
      }
    },
    put: async (id, shell) => {
      // Sem disco, a peça sai do mesmo jeito; só não fica guardada.
      try {
        await mkdir(folder, { recursive: true });
        const view = await packView(shell);
        if (view) await save(pathOf(id, "view"), await pressed(view, { level: 9 }));
        await save(pathOf(id, "shell"), serialize({ points: shell.points, faces: shell.faces }));
        await trim();
      } catch (error) {
        console.error("[estúdio] Malha não guardada:", (error as Error).message);
      }
    },
  };
}
