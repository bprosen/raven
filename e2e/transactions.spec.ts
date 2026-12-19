import { expect, open, saved, test, unique } from "./fixtures"

test("a new transaction is saved to the database and survives a reload", async ({ page }) => {
  const payee = unique("Bakery")
  await open(page, "/transactions", "Transactions")

  await page.keyboard.press("n")
  const dialog = page.getByRole("dialog", { name: "New transaction" })
  await dialog.getByLabel("Amount").fill("18.25")
  await dialog.getByLabel("Payee").fill(payee)
  await dialog.getByRole("button", { name: "Add" }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText(payee)).toBeVisible()

  await saved(page)
  await page.reload()
  await expect(page.getByText(payee)).toBeVisible()
  await expect(page.getByText("$18.25").first()).toBeVisible()
})

test("a deleted transaction stays deleted after a reload", async ({ page }) => {
  const payee = unique("Hardware")
  await open(page, "/transactions", "Transactions")

  await page.keyboard.press("n")
  const create = page.getByRole("dialog", { name: "New transaction" })
  await create.getByLabel("Amount").fill("42")
  await create.getByLabel("Payee").fill(payee)
  await create.getByRole("button", { name: "Add" }).click()
  await expect(create).toBeHidden()

  await page.getByText(payee).click()
  const edit = page.getByRole("dialog", { name: "Edit transaction" })
  await edit.getByRole("button", { name: "Delete" }).click()
  await expect(page.getByText(payee)).toHaveCount(0)

  await saved(page)
  await page.reload()
  await expect(page.getByRole("heading", { level: 1, name: "Transactions" })).toBeVisible()
  await expect(page.getByText(payee)).toHaveCount(0)
})

test("quick add records a charge from one line", async ({ page }) => {
  const payee = unique("Corner shop")
  await open(page, "/transactions", "Transactions")

  const line = page.getByRole("textbox", { name: "Quick add" })
  await line.fill(`7.50 ${payee}`)
  await line.press("Enter")
  await expect(line).toHaveValue("")

  await saved(page)
  await page.reload()
  await expect(page.getByText(payee, { exact: false }).first()).toBeVisible()
})
