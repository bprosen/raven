/**
 * Server functions are the network boundary: validate input with zod, get the
 * db, call a repository. Safe to import from client code — the build swaps
 * the handlers for RPC stubs in the browser bundle.
 */
import { createServerFn } from "@tanstack/react-start"
import { budgetDataSchema } from "@/domain/schemas"
import { getDb } from "../db/client.server"
import { ensureDefaults, loadBudgetData, replaceBudgetData } from "../repositories/budget-data.server"

/** Everything the client store needs. Bootstraps defaults on an empty database. */
export const getBudgetData = createServerFn({ method: "GET" }).handler(async () => {
  const db = await getDb()
  await ensureDefaults(db)
  return loadBudgetData(db)
})

/** Replaces all data (load demo data, start fresh). */
export const replaceAllData = createServerFn({ method: "POST" })
  .validator(budgetDataSchema)
  .handler(async ({ data }) => {
    const db = await getDb()
    await replaceBudgetData(db, data)
    return { ok: true as const }
  })
