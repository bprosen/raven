/**
 * Database connection. SERVER ONLY — import this only from `*.server.ts`
 * files or inside `createServerFn` handlers (never from components/loaders).
 */
import { mkdirSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { createClient } from "@libsql/client"
import { drizzle } from "drizzle-orm/libsql"
import { migrate } from "drizzle-orm/libsql/migrator"
import { schema } from "./schema"

export type DB = ReturnType<typeof createDb>

export const MIGRATIONS_FOLDER = resolve(process.cwd(), "drizzle")
const DEFAULT_URL = "file:./data/raven.db"

function databaseUrl() {
  if (!process.env.DATABASE_URL) {
    try {
      process.loadEnvFile() // reads ./.env if present (Node ≥ 21.7)
    } catch {
      // no .env file — fall back to the default
    }
  }
  return process.env.DATABASE_URL ?? DEFAULT_URL
}

/** Creates a Drizzle client. Use ":memory:" in tests. */
export function createDb(url: string) {
  if (url.startsWith("file:")) mkdirSync(dirname(url.slice("file:".length)), { recursive: true })
  const client = createClient({ url })
  return drizzle(client, { schema })
}

/** Applies pending migrations and enables foreign keys. Idempotent. */
export async function prepareDb(db: DB) {
  await db.run("PRAGMA foreign_keys = ON")
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER })
  return db
}

let instance: Promise<DB> | undefined

/** Process-wide singleton, migrated on first use. */
export function getDb(): Promise<DB> {
  instance ??= prepareDb(createDb(databaseUrl())).catch((error) => {
    instance = undefined // allow a retry after fixing the cause
    throw error
  })
  return instance
}
