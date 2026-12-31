/** As malhas esculpidas, guardadas em disco: um vaso leva dezenas de segundos na primeira vez e nada nas outras. */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { mkdir, readdir, readFile, rename, stat, unlink, utimes, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { deserialize, serialize } from "node:v8";
import type { ShellShelf } from "../src/studio/sculptor";

/** Passando disto, saem as que estão há mais tempo sem uso. */
const LIMIT = 1_000_000_000;

/** `code`: o arquivo do gerador. Mudou a conta, as malhas antigas não servem mais. */
export function diskShelf(folder: string, code: string): ShellShelf {
  const version = createHash("sha256").update(readFileSync(code)).digest("hex");
  const pathOf = (id: string) => join(folder, `${createHash("sha256").update(version).update(id).digest("hex")}.shell`);

  async function trim() {
    const files = await Promise.all(
      (await readdir(folder)).filter((name) => name.endsWith(".shell")).map(async (name) => {
        const path = join(folder, name);
        const { size, mtimeMs } = await stat(path);
        return { path, size, mtimeMs };
      }),
    );
    let total = files.reduce((sum, { size }) => sum + size, 0);
    for (const { path, size } of files.sort((one, other) => one.mtimeMs - other.mtimeMs)) {
      if (total <= LIMIT) return;
      await unlink(path);
      total -= size;
    }
  }

  return {
    get: async (id) => {
      try {
        const path = pathOf(id);
        const shell = deserialize(await readFile(path));
        await utimes(path, new Date(), new Date());
        return shell;
      } catch {
        return null;
      }
    },
    put: async (id, { points, faces }) => {
      // Sem disco, a peça sai do mesmo jeito; só não fica guardada.
      try {
        await mkdir(folder, { recursive: true });
        const path = pathOf(id);
        const draft = `${path}.${process.pid}-${Math.random().toString(36).slice(2)}`;
        await writeFile(draft, serialize({ points, faces }));
        await rename(draft, path);
        await trim();
      } catch (error) {
        console.error("[estúdio] Malha não guardada:", (error as Error).message);
      }
    },
  };
}
