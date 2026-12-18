/**
 * Server functions are compiled by the TanStack Start Vite plugin, which the
 * test runner doesn't load, and they talk to the database. Page tests hydrate
 * the store directly and persist through the in-memory backend instead.
 */
import { vi } from "vitest"

vi.mock("@/store/server-backend", async () => ({
  serverBackend: (await import("@/store/backend")).memoryBackend,
}))

vi.mock("@/server/functions/budget-data.functions", () => ({
  getBudgetData: async () => {
    throw new Error("Page tests hydrate the store with renderApp(); the server is never called.")
  },
  replaceAllData: async () => {},
}))
