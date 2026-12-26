import "server-only";
import fs from "node:fs";
import path from "node:path";
import { SCHEMA } from "./schema";

/**
 * One tiny query interface over two engines:
 * - DATABASE_URL set  -> real Postgres (Neon, Supabase, Render, your VPS)
 * - DATABASE_URL unset -> PGlite (Postgres in WASM) stored in ./.data, for zero-setup local dev
 */
type Row = Record<string, unknown>;
export interface Db {
  query<T = Row>(text: string, params?: unknown[]): Promise<T[]>;
}

declare global {
  var __closetDb: Promise<Db> | undefined;
}

async function connect(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { default: postgres } = await import("postgres");
    const sql = postgres(url, { max: 5, idle_timeout: 20, prepare: false });
    await sql.unsafe(SCHEMA);
    return {
      async query<T>(text: string, params: unknown[] = []) {
        const rows = await sql.unsafe(text, params as never[]);
        return rows as unknown as T[];
      },
    };
  }
  if (process.env.VERCEL) {
    throw new Error("DATABASE_URL is not set. Add a Postgres connection string in your Vercel project settings.");
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const dir = process.env.PGLITE_DIR ?? path.join(process.cwd(), ".data", "pglite");
  fs.mkdirSync(dir, { recursive: true });
  const pg = new PGlite(dir);
  await pg.exec(SCHEMA);
  return {
    async query<T>(text: string, params: unknown[] = []) {
      const res = await pg.query<T>(text, params as unknown[]);
      return res.rows;
    },
  };
}

export function db(): Promise<Db> {
  if (!globalThis.__closetDb) {
    globalThis.__closetDb = connect().catch((err) => {
      globalThis.__closetDb = undefined;
      throw err;
    });
  }
  return globalThis.__closetDb;
}

/** bytea comes back as Buffer (postgres) or Uint8Array (PGlite). */
export function toBuffer(v: unknown): Buffer | null {
  if (!v) return null;
  if (Buffer.isBuffer(v)) return v;
  if (v instanceof Uint8Array) return Buffer.from(v);
  return null;
}
