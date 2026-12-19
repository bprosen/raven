import { expect, open, test } from "./fixtures"

const PAGES = [
  ["/", "Overview"],
  ["/transactions", "Transactions"],
  ["/budget", "Budget"],
  ["/groups", "Groups"],
  ["/recurring", "Recurring"],
  ["/accounts", "Accounts"],
  ["/goals", "Goals"],
  ["/what-if", "What if"],
  ["/settings", "Settings"],
] as const

test("the health check answers", async ({ request }) => {
  const response = await request.get("/healthz")
  expect(response.ok()).toBe(true)
  expect(await response.text()).toBe("ok")
})

for (const [path, heading] of PAGES) {
  test(`${heading} loads without errors`, async ({ page }) => {
    await open(page, path, heading)
  })
}

test.describe("unknown URLs", () => {
  test.use({ expectedErrors: [/status of 404/] })

  test("show the not-found page", async ({ page }) => {
    const response = await page.goto("/nowhere")
    expect(response?.status()).toBe(404)
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible()
  })
})

test("hashed assets are cached for a year", async ({ page, request }) => {
  await open(page, "/", "Overview")
  const css = await page.locator('link[rel="stylesheet"]').first().getAttribute("href")
  expect(css).toMatch(/^\/assets\//)
  const response = await request.get(css ?? "")
  expect(response.headers()["cache-control"]).toContain("immutable")
})
