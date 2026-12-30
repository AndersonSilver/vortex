import { AsyncLocalStorage } from "async_hooks";
import type { DataSource } from "typeorm";

/**
 * De quem são os dados que esta requisição enxerga.
 *
 * `null` é a loja (vitrine, admin da Vórtex, webhooks). Um id de usuário é o painel próprio daquela
 * pessoa. Quem filtra é o Postgres, por RLS: cada conexão recebe o escopo antes de ser usada, então
 * uma consulta que esqueça o filtro devolve vazio em vez de devolver o dado de outra pessoa.
 * As políticas estão na migration OwnPanels.
 */
interface DataScope {
  ownerId: string | null;
}

/** Papel do banco sem superpoderes: superusuário ignora RLS, por isso a API troca de papel. */
const APP_ROLE = "vortex_app";
const STORE = "loja";

const storage = new AsyncLocalStorage<DataScope>();

export function runInScope<T>(ownerId: string | null, work: () => T): T {
  return storage.run({ ownerId }, work);
}

/** Id do dono do painel aberto nesta requisição, ou null quando ela é da loja. */
export function currentPanelOwner(): string | null {
  return storage.getStore()?.ownerId ?? null;
}

interface PgClient {
  query(sql: string, params?: unknown[]): Promise<unknown>;
}
type Lease = [client: PgClient, release: (error?: unknown) => void];
interface PoolDriver {
  obtainMasterConnection(): Promise<Lease>;
}

/**
 * Faz toda conexão entregue pelo TypeORM sair com o escopo da requisição atual. Chamar depois das
 * migrations, que precisam do papel original para mexer no schema.
 */
export function installDataScope(dataSource: DataSource): void {
  const driver = dataSource.driver as unknown as PoolDriver;
  const obtain = driver.obtainMasterConnection.bind(driver);
  const applied = new WeakMap<PgClient, string>();

  driver.obtainMasterConnection = async () => {
    const scope = storage.getStore();
    if (!scope) {
      // Sem escopo não dá para saber de quem é a consulta. Melhor falhar do que adivinhar.
      throw new Error("Consulta ao banco fora de um escopo de dados (runInScope).");
    }
    const owner = scope.ownerId ?? STORE;
    const [client, release] = await obtain();
    if (applied.get(client) !== owner) {
      applied.delete(client);
      try {
        await client.query("SELECT set_config('role', $1, false), set_config('app.owner', $2, false)", [
          APP_ROLE,
          owner,
        ]);
      } catch (error) {
        release(error);
        throw error;
      }
      applied.set(client, owner);
    }
    return [client, release];
  };
}
