import { defineConfig } from "drizzle-kit"

try {
  process.loadEnvFile()
} catch {
  // optional .env
}

export default defineConfig({
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
  dialect: "turso",
  dbCredentials: { url: process.env.DATABASE_URL ?? "file:./data/raven.db" },
})
