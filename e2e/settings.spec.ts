import type { Page } from "@playwright/test"
import { expect, open, saved, test } from "./fixtures"

/** The radios are visually hidden; people click the preview card that labels them. */
const themeCard = (page: Page, name: RegExp) => page.locator("label", { has: page.getByRole("radio", { name }) })

test("the chosen theme is remembered across reloads", async ({ page }) => {
  await open(page, "/settings", "Settings")
  await themeCard(page, /Light/).click()
  await expect(page.locator("html")).not.toHaveClass(/dark/)
  await page.reload()
  await expect(page.locator("html")).not.toHaveClass(/dark/)

  await themeCard(page, /Dark/).click()
  await expect(page.locator("html")).toHaveClass(/dark/)
})

test("a saved budget split persists", async ({ page }) => {
  await open(page, "/settings", "Settings")
  await page.getByRole("button", { name: "60/20/20" }).click()
  await page.getByRole("button", { name: "Save" }).click()
  await saved(page)

  await page.goto("/budget")
  await expect(page.getByText("Plan vs 60/20/20")).toBeVisible()
  await page.reload()
  await expect(page.getByText("Plan vs 60/20/20")).toBeVisible()
})

// Runs last in this file: it replaces everything in the shared database.
test("demo data replaces everything after confirming", async ({ page }) => {
  await open(page, "/settings", "Settings")
  await page.getByRole("button", { name: /Load demo data/ }).click()
  const confirm = page.getByRole("alertdialog", { name: "Replace with demo data?" })
  await confirm.getByRole("button", { name: "Load demo data" }).click()
  await expect(page.getByText("Demo data loaded")).toBeVisible()
  await saved(page)

  await page.goto("/accounts")
  await expect(page.getByRole("heading", { level: 1, name: "Accounts" })).toBeVisible()
  await expect(page.getByText("No accounts yet")).toHaveCount(0)
  await page.reload()
  await expect(page.getByText("No accounts yet")).toHaveCount(0)
})
