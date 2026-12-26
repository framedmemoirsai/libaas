// Copies your wardrobe from this Mac (./.data) into the live site's database.
//
//   1. Paste the live database address after LIVE_DATABASE_URL= in .env.local
//   2. Stop `npm run dev` (the local database can only be open once)
//   3. npx tsx scripts/copy-wardrobe.ts
//
// Safe to run again: anything already there is left as it is, and nothing is ever deleted.
import { readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import postgres from "postgres";
import { SCHEMA } from "../lib/schema";

type Row = Record<string, unknown>;
export type Query = (text: string, params?: unknown[]) => Promise<Row[]>;

/** Clothes still in the wardrobe, and the looks you kept or wore. Trial looks stay behind. */
const TABLES = [
  ["garments", "NOT archived"],
  ["outfits", "saved OR worn_on IS NOT NULL"],
] as const;

export async function copyWardrobe(from: Query, to: Query) {
  const done: Record<string, { copied: number; alreadyThere: number }> = {};
  for (const [table, keep] of TABLES) {
    const columns = await from("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = $1 ORDER BY ordinal_position", [table]);
    const names = columns.map((c) => String(c.column_name));
    // dates and JSON travel as text, so nothing shifts by a time zone on the way
    const picks = columns.map((c) => (/date|timestamp|json/.test(String(c.data_type)) ? `${c.column_name}::text AS ${c.column_name}` : String(c.column_name)));
    const rows = await from(`SELECT ${picks.join(", ")} FROM ${table} WHERE ${keep}`);
    const insert = `INSERT INTO ${table} (${names.join(", ")}) VALUES (${names.map((_, i) => `$${i + 1}`).join(", ")}) ON CONFLICT (id) DO NOTHING RETURNING id`;
    let copied = 0;
    for (const row of rows) copied += (await to(insert, names.map((n) => row[n] ?? null))).length;
    done[table] = { copied, alreadyThere: rows.length - copied };
  }
  return done;
}

function liveAddress() {
  const line = readFileSync(".env.local", "utf8").split("\n").find((l) => l.startsWith("LIVE_DATABASE_URL="));
  return (process.env.LIVE_DATABASE_URL || line?.slice("LIVE_DATABASE_URL=".length) || "").trim().replace(/^["']|["']$/g, "");
}

async function main() {
  const address = liveAddress();
  if (!/^postgres(ql)?:\/\//.test(address)) throw new Error("Paste the live database address after LIVE_DATABASE_URL= in .env.local first.");
  const local = new PGlite(path.join(process.cwd(), ".data", "pglite"));
  const live = postgres(address, { max: 1, prepare: false });
  try {
    await live.unsafe(SCHEMA);
    console.log(
      await copyWardrobe(
        async (text, params = []) => (await local.query<Row>(text, params)).rows,
        async (text, params = []) => (await live.unsafe(text, params as never[])) as unknown as Row[],
      ),
    );
  } finally {
    await live.end();
    await local.close();
  }
}

if (process.argv[1]?.endsWith("copy-wardrobe.ts")) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
