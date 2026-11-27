import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { State } from "../../domain/types";
import { restoreOperationalState } from "../../domain/operations";
import { seedState } from "../../domain/seed";

const globalStore = globalThis as unknown as {
  cxaQueue?: Promise<unknown>;
  cxaPool?: Pool;
};
const tables = [
  "agentActions", "applications", "questions", "formStarts",
  "members",
  "feedback",
  "knowledge",
  "problems",
  "recommendations",
  "surveys",
  "integrationEvents",
  "tasks",
] as const;
const tableName = (name: string) =>
  `cxa_${name.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)}`;
export const demoEnabled = () => process.env.CXA_DEMO_MODE !== "false";
const emptyState = (): State => ({
  version: 1,
  agentActions: [],
  applications: [], questions: [], formStarts: [],
  members: [],
  feedback: [],
  knowledge: [],
  problems: [],
  recommendations: [],
  surveys: [],
  integrationEvents: [],
  tasks: [],
});
export const initialState = () => (demoEnabled() ? seedState() : emptyState());
export const storageKind = () =>
  process.env.CXA_DATABASE_URL ? "postgres" : "local";

async function localTransaction<T>(
  change: (state: State) => T | Promise<T>,
  persist: boolean,
): Promise<T> {
  const file =
    process.env.CXA_DATA_FILE || path.join(process.cwd(), ".data", "cxa.json");
  let state: State;
  let fresh = false;
  try {
    state = JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    state = initialState();
    fresh = true;
  }
  if (state.version !== 1) throw new Error("Unsupported CXA data version");
  const migrated = !Array.isArray(state.tasks) || !Array.isArray(state.agentActions);
  state.agentActions ??= [];
  restoreOperationalState(state);
  const result = await change(state);
  if (persist || fresh || migrated) {
    await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
    const temporary = `${file}.${randomUUID()}.tmp`;
    await writeFile(temporary, JSON.stringify(state, null, 2), { mode: 0o600 });
    await rename(temporary, file);
  }
  return result;
}
async function postgresTransaction<T>(
  change: (state: State) => T | Promise<T>,
  persist: boolean,
): Promise<T> {
  globalStore.cxaPool ??= new Pool({
    connectionString: process.env.CXA_DATABASE_URL,
    max: 5, connectionTimeoutMillis: 8000, query_timeout: 12000,
  });
  const client = await globalStore.cxaPool.connect();
  try {
    await client.query("BEGIN");
    const schema = process.env.CXA_DATABASE_SCHEMA;
    if (schema) {
      if (!/^[a-z_][a-z0-9_]*$/.test(schema))
        throw new Error("Invalid CXA database schema");
      // Transaction-local settings also work with pooled Neon connections.
      await client.query("SELECT set_config('search_path', $1, true)", [schema]);
    }
    await client.query("SELECT pg_advisory_xact_lock(88742026)");
    // All names are a closed constant list. Old Tabuk tables are never read or altered.
    await client.query(tables.map(table => `CREATE TABLE IF NOT EXISTS ${tableName(table)} (id TEXT PRIMARY KEY, payload JSONB NOT NULL)`).concat("CREATE TABLE IF NOT EXISTS cxa_meta (id INTEGER PRIMARY KEY, version INTEGER NOT NULL)").join(";"));
    const ready = await client.query(
      "SELECT version FROM cxa_meta WHERE id = 1",
    );
    if (ready.rowCount && ready.rows[0].version !== 1)
      throw new Error("Unsupported CXA database version");
    const taskMigration = await client.query(
      "SELECT version FROM cxa_meta WHERE id = 2",
    );
    const migrateTasks = !taskMigration.rowCount;
    const fresh = !ready.rowCount;
    const state = fresh ? initialState() : emptyState();
    if (!fresh) {
      const result = await client.query(tables.map(table => `SELECT '${table}' AS collection, payload FROM ${tableName(table)}`).join(" UNION ALL "));
      for (const row of result.rows) (state[row.collection as typeof tables[number]] as unknown[]).push(row.payload);
    }
    const previous = new Map(tables.map(table => [table, new Map((fresh ? [] : state[table] as {id: string}[]).map(entry => [entry.id, JSON.stringify(entry)]))]));
    restoreOperationalState(state, migrateTasks);
    const result = await change(state);
    if (persist || fresh || migrateTasks) {
      for (const table of tables) {
        const entries = state[table] as { id: string }[];
        const before = previous.get(table)!;
        const ids = new Set(entries.map(entry => entry.id));
        const removed = [...before.keys()].filter(id => !ids.has(id));
        const changed = entries.filter(entry => before.get(entry.id) !== JSON.stringify(entry));
        if (removed.length) await client.query(`DELETE FROM ${tableName(table)} WHERE id = ANY($1::text[])`, [removed]);
        if (changed.length) await client.query(
          `INSERT INTO ${tableName(table)} (id, payload) SELECT entry->>'id', entry FROM jsonb_array_elements($1::jsonb) AS entry ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload`,
          [JSON.stringify(changed)],
        );
      }
      await client.query(
        "INSERT INTO cxa_meta (id, version) VALUES (1, 1), (2, 1) ON CONFLICT (id) DO NOTHING",
      );
    }
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
export async function transaction<T>(
  change: (state: State) => T | Promise<T>,
  persist = true,
): Promise<T> {
  // File storage is intentionally single-process; hosted deployments must use Postgres.
  const run = (globalStore.cxaQueue || Promise.resolve()).then(() =>
    storageKind() === "postgres"
      ? postgresTransaction(change, persist)
      : localTransaction(change, persist),
  );
  globalStore.cxaQueue = run.catch(() => undefined);
  return run;
}
export const readState = () =>
  transaction((state) => structuredClone(state), false);
