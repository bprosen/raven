/**
 * Test helper: a fresh, migrated database per call (temp file — libSQL's
 * ":memory:" mode runs transactions on a separate connection). Use in tests
 * that start with `// @vitest-environment node`.
 */
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createDb, prepareDb } from "./db/client.server"

export async function createTestDb() {
  const dir = mkdtempSync(join(tmpdir(), "raven-test-"))
  const db = await prepareDb(createDb(`file:${join(dir, "test.db")}`))
  return {
    db,
    cleanup: () => {
      db.$client.close()
      rmSync(dir, { recursive: true, force: true })
    },
  }
}
