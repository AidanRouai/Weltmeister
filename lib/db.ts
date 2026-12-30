import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

export type Row = Record<string, any>;
export type Query = (sql: string, params?: unknown[]) => Promise<Row[]>;
export type Db = { q: Query; tx: <T>(fn: (q: Query) => Promise<T>) => Promise<T> };

export async function localDb(dir?: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  if (dir) mkdirSync(path.dirname(dir), { recursive: true });
  const pg = dir ? new PGlite(dir) : new PGlite();
  const [{ ready }] = (await pg.query<Row>("select to_regclass('public.players') is not null as ready")).rows;
  if (!ready) {
    const file = path.join(process.cwd(), "supabase/migrations/20261230000000_init.sql");
    await pg.transaction((t) => t.exec(readFileSync(file, "utf8")));
  }
  return {
    q: async (sql, params) => (await pg.query<Row>(sql, params as any[])).rows,
    tx: (fn) => pg.transaction((t) => fn(async (sql, params) => (await t.query<Row>(sql, params as any[])).rows)) as any,
  };
}

async function hostedDb(url: string): Promise<Db> {
  const { default: pg } = await import("pg");
  // Encrypted, but Supabase's certificate is signed by its own authority, so it is not checked here.
  const local = ["localhost", "127.0.0.1"].includes(new URL(url).hostname);
  const pool = new pg.Pool({ connectionString: url, max: 3, ssl: local ? false : { rejectUnauthorized: false } });
  return {
    q: async (sql, params) => (await pool.query(sql, params)).rows,
    tx: async (fn) => {
      const client = await pool.connect();
      try {
        await client.query("begin");
        const out = await fn(async (sql, params) => (await client.query(sql, params)).rows);
        await client.query("commit");
        return out;
      } catch (e) {
        await client.query("rollback").catch(() => {});
        throw e;
      } finally {
        client.release();
      }
    },
  };
}

const store = globalThis as { __db?: Promise<Db> };
/** DATABASE_URL selects Supabase. Without it, a database is kept in .data/. */
export function db() {
  if (!process.env.DATABASE_URL && process.env.VERCEL) throw new Error("DATABASE_URL is not set");
  return (store.__db ??= process.env.DATABASE_URL
    ? hostedDb(process.env.DATABASE_URL)
    : localDb(path.join(process.cwd(), ".data/pg")));
}
