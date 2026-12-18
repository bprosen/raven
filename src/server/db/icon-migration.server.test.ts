// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createClient } from "@libsql/client"
import { afterEach, describe, expect, it } from "vitest"

const DRIZZLE = join(process.cwd(), "drizzle")
const migration = (file: string) =>
  readFileSync(join(DRIZZLE, file), "utf8")
    .split("--> statement-breakpoint")
    .map((s) => s.trim())
    .filter(Boolean)

describe("0003 category icons migration", () => {
  let dir = ""
  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  it("turns stored emoji into icon keys, with a default for unknown ones", async () => {
    dir = mkdtempSync(join(tmpdir(), "raven-mig-"))
    const client = createClient({ url: `file:${join(dir, "test.db")}` })
    for (const file of ["0000_init.sql", "0001_transactions.sql", "0002_goals.sql"]) {
      await client.batch(migration(file))
    }
    await client.batch([
      "INSERT INTO categories (id, name, type, emoji) VALUES ('a', 'Rent', 'expense', '🏠'), ('b', 'Odd', 'expense', '🦄')",
      "INSERT INTO goals (id, name, emoji, color, target, start_date) VALUES ('g', 'Trip', '🗾', 'rose', 100, '2026-01-01'), ('h', 'Mystery', '🦄', 'sky', 100, '2026-01-01')",
    ])

    await client.batch(migration("0003_category-icons.sql"))

    const cats = await client.execute("SELECT id, icon FROM categories ORDER BY id")
    expect(cats.rows.map((r) => r.icon)).toEqual(["home", "tag"])
    const goals = await client.execute("SELECT id, icon FROM goals ORDER BY id")
    expect(goals.rows.map((r) => r.icon)).toEqual(["map", "target"])
    client.close()
  })
})
