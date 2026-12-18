/**
 * Empties the database back to default categories and settings.
 *   pnpm db:reset
 */
import { emptyData } from "../src/domain/seed"
import { getDb } from "../src/server/db/client.server"
import { replaceBudgetData } from "../src/server/repositories/budget-data.server"

const db = await getDb()
await replaceBudgetData(db, emptyData())
console.log("Database reset to defaults.")
