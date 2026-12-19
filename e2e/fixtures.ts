import { test as base, expect, type Page } from "@playwright/test"

/** A name no other test (or earlier run against the same database) has used. */
export const unique = (prefix: string) =>
  `${prefix} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

/**
 * Every test fails on uncaught page errors or console errors, so a broken
 * server function or render shows up even when the assertion it breaks is elsewhere.
 */
export const test = base.extend<{ errors: string[]; expectedErrors: RegExp[] }>({
  /** Console errors a test expects, e.g. the 404 for a missing page: `test.use({ expectedErrors: [...] })`. */
  expectedErrors: [[], { option: true }],
  errors: [
    async ({ page, expectedErrors }, use) => {
      const errors: string[] = []
      const record = (text: string) => {
        if (!expectedErrors.some((pattern) => pattern.test(text))) errors.push(text)
      }
      page.on("pageerror", (error) => record(error.message))
      page.on("console", (message) => {
        if (message.type() === "error") record(message.text())
      })
      await use(errors)
      expect(errors, "console or page errors").toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

/** Opens a page and waits until the store has loaded from the server. */
export async function open(page: Page, path: string, heading: string | RegExp) {
  await page.goto(path)
  await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible()
}

/**
 * Waits for queued writes to reach the server. Writes are server-function POSTs sent one at a
 * time by the sync queue, and nothing polls, so an idle network means the queue is empty.
 */
export async function saved(page: Page) {
  await page.waitForLoadState("networkidle")
}
