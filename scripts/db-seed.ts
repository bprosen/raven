/**
 * Replaces ALL data in the database with 12 months of demo data.
 *   pnpm db:seed
 */
import { generateDemoData } from "../src/domain/seed"
import { getDb } from "../src/server/db/client.server"
import { replaceBudgetData } from "../src/server/repositories/budget-data.server"

const db = await getDb()
const data = generateDemoData()
await replaceBudgetData(db, data)
console.log(
  `Seeded ${data.transactions.length} transactions, ${data.categories.length} categories, ${data.recurring.length} recurring rules.`,
)
