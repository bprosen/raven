/** Settings server functions (budget rule split, preferences). */
import { createServerFn } from "@tanstack/react-start"
import { settingsSchema } from "@/domain/schemas"
import { getDb } from "../db/client.server"
import { saveSettings } from "../repositories/settings.server"

export const updateSettingsFn = createServerFn({ method: "POST" })
  .validator(settingsSchema)
  .handler(async ({ data }) => {
    const db = await getDb()
    await saveSettings(db, data)
    return { ok: true as const }
  })
