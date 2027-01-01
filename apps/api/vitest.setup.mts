import { Client } from "pg";

/**
 * Papel do Postgres vale para o servidor inteiro. Dois arquivos de teste migram ao mesmo tempo, cada um no seu banco:
 * num servidor novo, os dois tentariam criar o mesmo papel. Aqui ele nasce antes dos dois.
 */
export default async function setup() {
  const target = process.env.TEST_DATABASE_URL;
  if (!target) return;
  const client = new Client({ connectionString: target });
  await client.connect();
  const { rowCount } = await client.query("SELECT 1 FROM pg_roles WHERE rolname = 'vortex_app'");
  if (!rowCount) await client.query("CREATE ROLE vortex_app NOLOGIN");
  await client.query("GRANT vortex_app TO CURRENT_USER");
  await client.end();
}
