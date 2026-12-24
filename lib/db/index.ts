import { neon } from "@neondatabase/serverless";
import { drizzle as drizzleNeon, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import { drizzle as drizzleNodePg } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

/**
 * The public `db` surface is shared by both drivers. The Neon HTTP driver is
 * used for hosted Neon databases (Vercel/serverless); a regular TCP `pg` pool
 * is used for any other PostgreSQL URL, such as a local development database.
 */
type Database = NeonHttpDatabase<typeof schema>;

let sql: ReturnType<typeof neon> | undefined;
let pool: Pool | undefined;
let db: Database | undefined;

function isNeonUrl(connectionString: string): boolean {
  try {
    return new URL(connectionString).hostname.endsWith(".neon.tech");
  } catch {
    return connectionString.includes(".neon.tech");
  }
}

const connectionString = process.env.DATABASE_URL;

if (connectionString) {
  try {
    if (isNeonUrl(connectionString)) {
      sql = neon(connectionString);
      db = drizzleNeon(sql, { schema });
    } else {
      pool = new Pool({ connectionString, options: "-c timezone=UTC" });
      db = drizzleNodePg(pool, { schema }) as unknown as Database;
    }
  } catch {
    console.warn("Database not configured. Running in demo mode.");
  }
}

export { db, sql, pool };
export * from "./schema";
