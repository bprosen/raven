/** Settings persistence (single row, id = 1). SERVER ONLY. */
import type { Settings } from "@/domain/types"
import type { DB } from "../db/client.server"
import { settings } from "../db/schema"

export async function saveSettings(db: DB, data: Settings) {
  await db.insert(settings).values({ id: 1, data }).onConflictDoUpdate({ target: settings.id, set: { data } })
}
