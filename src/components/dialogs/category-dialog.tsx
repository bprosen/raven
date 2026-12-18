import { useEffect, useState } from "react"
import { toast } from "sonner"
import { IconPicker, IconTile } from "@/components/kit/item-icon"
import { MoneyInput } from "@/components/kit/money-input"
import { Segmented } from "@/components/kit/segmented"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { DEFAULT_CATEGORY_ICON, type IconKey } from "@/domain/icons"
import { BUDGET_GROUPS, type BudgetGroup, type Category, type TxType } from "@/domain/types"
import { cssVars } from "@/lib/css"
import { GROUP_COLOR, GROUP_HINT, GROUP_LABEL } from "@/lib/labels"
import { cn } from "@/lib/utils"
import { useBudget } from "@/store/budget-store"

interface Form {
  name: string
  icon: IconKey
  type: TxType
  group: BudgetGroup
  defaultBudget: number
  rollover: boolean
}

export type CategoryDraft = Partial<Pick<Category, "type" | "group">> & { category?: Category }

const initial = (d: CategoryDraft): Form => ({
  name: d.category?.name ?? "",
  icon: d.category?.icon ?? DEFAULT_CATEGORY_ICON,
  type: d.category?.type ?? d.type ?? "expense",
  group: d.category?.group ?? d.group ?? "needs",
  defaultBudget: d.category?.defaultBudget ?? 0,
  rollover: Boolean(d.category?.rolloverFrom),
})

/** Create or edit a category. `draft` null = closed. */
export function CategoryDialog({ draft, onClose }: { draft: CategoryDraft | null; onClose: () => void }) {
  const save = useBudget((s) => s.saveCategory)
  const categories = useBudget((s) => s.categories)
  const month = useBudget((s) => s.month)
  const [form, setForm] = useState<Form>(() => initial(draft ?? {}))
  useEffect(() => {
    if (draft) setForm(initial(draft))
  }, [draft])
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }))

  const editing = draft?.category
  const name = form.name.trim()
  const duplicate = categories.some(
    (c) => c.id !== editing?.id && c.type === form.type && c.name.toLowerCase() === name.toLowerCase(),
  )
  // Changing an existing category's type would orphan its transactions' direction
  const valid = name.length > 0 && !duplicate

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!valid) return
    const saved = save({
      ...(editing ?? {}),
      name,
      icon: form.icon,
      type: form.type,
      group: form.type === "expense" ? form.group : null,
      defaultBudget: form.defaultBudget,
      // Carry-over starts with the month on screen; keeping it on keeps its original start.
      rolloverFrom: form.type === "expense" && form.rollover ? (editing?.rolloverFrom ?? month) : undefined,
    })
    toast.success(editing ? `${saved.name} updated` : `${saved.name} added`)
    onClose()
  }

  return (
    <Dialog open={draft !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit category" : "New category"}</DialogTitle>
            <DialogDescription>Categories sort transactions into budget groups.</DialogDescription>
          </DialogHeader>

          <Segmented
            ariaLabel="Type"
            stretch
            value={form.type}
            onChange={(v) => set("type", v)}
            options={[
              { value: "expense", label: "Expense", disabled: Boolean(editing) },
              { value: "income", label: "Income", disabled: Boolean(editing) },
            ]}
          />

          <div className="grid grid-cols-[auto_1fr] items-end gap-3">
            <IconTile
              icon={form.icon}
              color={form.type === "income" ? "var(--income)" : GROUP_COLOR[form.group]}
              className="size-10"
            />
            <div className="grid gap-1.5">
              <Label htmlFor="cat-name">Name</Label>
              <Input id="cat-name" autoFocus value={form.name} onChange={(e) => set("name", e.target.value)} />
            </div>
          </div>
          {duplicate && <p className="-mt-2 text-sm text-(--bad)">A category with that name already exists.</p>}

          <div className="grid gap-1.5">
            <Label>Icon</Label>
            <IconPicker value={form.icon} onChange={(icon) => set("icon", icon)} />
          </div>

          {form.type === "expense" && (
            <div className="grid gap-1.5">
              <Label>Group</Label>
              <div className="grid grid-cols-3 gap-2">
                {BUDGET_GROUPS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    aria-pressed={form.group === g}
                    onClick={() => set("group", g)}
                    className={cn(
                      "flex items-center gap-2 rounded-xl border border-border px-3 py-2.5 text-left text-sm transition hover:bg-muted",
                      form.group === g && "border-transparent ring-2 ring-(--tone)",
                    )}
                    style={cssVars({ "--tone": GROUP_COLOR[g] })}
                  >
                    <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: GROUP_COLOR[g] }} />
                    {GROUP_LABEL[g]}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">{GROUP_HINT[form.group]}</p>
            </div>
          )}

          <div className="grid gap-1.5">
            <Label htmlFor="cat-budget">
              {form.type === "income" ? "Expected per month" : "Default monthly budget"}
            </Label>
            <MoneyInput id="cat-budget" value={form.defaultBudget} onValueChange={(v) => set("defaultBudget", v)} />
            <p className="text-xs text-muted-foreground">You can still change individual months on the Budget page.</p>
          </div>

          {form.type === "expense" && (
            <Label className="flex items-start gap-2.5 font-normal">
              <Checkbox
                className="mt-0.5"
                checked={form.rollover}
                onCheckedChange={(c) => set("rollover", c === true)}
              />
              <span className="grid gap-0.5">
                <span className="text-sm">Carry leftover budget into next month</span>
                <span className="text-xs text-muted-foreground">
                  Unspent money adds to next month&apos;s budget; overspending comes out of it.
                </span>
              </span>
            </Label>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="default" disabled={!valid}>
              {editing ? "Save" : "Add category"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
