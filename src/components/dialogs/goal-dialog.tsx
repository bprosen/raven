import { useEffect, useState } from "react"
import { toast } from "sonner"
import { IconPicker, IconTile, ItemIcon } from "@/components/kit/item-icon"
import { MoneyInput } from "@/components/kit/money-input"
import { Button } from "@/components/ui/button"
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { firstDay, today } from "@/domain/dates"
import { DEFAULT_GOAL_ICON, type IconKey } from "@/domain/icons"
import { GOAL_COLORS, type Goal, type GoalColor } from "@/domain/types"
import { cn } from "@/lib/utils"
import { useBudget } from "@/store/budget-store"

const NONE = "none"

interface Form {
  name: string
  icon: IconKey
  color: GoalColor
  target: number
  saved: number
  targetDate: string
  categoryId: string
  startDate: string
  emergency: boolean
}

const initial = (g?: Goal): Form => ({
  name: g?.name ?? "",
  icon: g?.icon ?? DEFAULT_GOAL_ICON,
  color: g?.color ?? "violet",
  target: g?.target ?? 0,
  saved: g?.saved ?? 0,
  targetDate: g?.targetDate ?? "",
  categoryId: g?.categoryId ?? NONE,
  startDate: g?.startDate ?? firstDay(today().slice(0, 7)),
  emergency: g?.emergency ?? false,
})

/** Create a goal (no `goal`) or edit one. */
export function GoalDialog({
  open,
  onOpenChange,
  goal,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  goal?: Goal
}) {
  const categories = useBudget((s) => s.categories)
  const goals = useBudget((s) => s.goals)
  const add = useBudget((s) => s.addGoal)
  const update = useBudget((s) => s.updateGoal)
  const [form, setForm] = useState<Form>(() => initial(goal))
  useEffect(() => {
    if (open) setForm(initial(goal))
  }, [open, goal])
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }))

  // A category can feed only one goal, otherwise transfers would be double counted
  const taken = new Set(goals.filter((g) => g.id !== goal?.id && g.categoryId).map((g) => g.categoryId))
  const savingsCats = categories.filter((c) => c.type === "expense" && c.group === "savings" && !c.archived)
  const linked = form.categoryId !== NONE
  const valid =
    form.name.trim().length > 0 && form.target > 0 && (!form.targetDate || form.targetDate >= form.startDate)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!valid) return
    const next = {
      name: form.name.trim(),
      icon: form.icon,
      color: form.color,
      target: form.target,
      saved: form.saved,
      startDate: form.startDate,
      targetDate: form.targetDate || undefined,
      categoryId: linked ? form.categoryId : undefined,
      emergency: form.emergency || undefined,
    }
    if (goal) {
      update(goal.id, next)
      toast.success("Goal updated")
    } else {
      add(next)
      toast.success(`${next.name} created`)
    }
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{goal ? "Edit goal" : "New goal"}</DialogTitle>
            <DialogDescription>Save toward something specific, with or without a deadline.</DialogDescription>
          </DialogHeader>

          <div className={cn("flex items-center gap-3", `tone-${form.color}`)}>
            <IconTile icon={form.icon} color="var(--tone)" className="size-11" />
            <div className="grid flex-1 gap-1.5">
              <Label htmlFor="goal-name">Name</Label>
              <Input
                id="goal-name"
                autoFocus
                placeholder="Japan trip, new car…"
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label>Icon</Label>
            <IconPicker value={form.icon} onChange={(icon) => set("icon", icon)} />
          </div>

          <div className="grid gap-1.5">
            <Label>Color</Label>
            <div className="flex gap-2">
              {GOAL_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={c}
                  aria-pressed={form.color === c}
                  onClick={() => set("color", c)}
                  className={cn(
                    "size-7 rounded-full bg-(--tone) ring-offset-2 ring-offset-popover transition",
                    `tone-${c}`,
                    form.color === c ? "ring-2 ring-foreground" : "",
                  )}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="goal-target">Target</Label>
              <MoneyInput id="goal-target" value={form.target} onValueChange={(v) => set("target", v)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="goal-date">Target date (optional)</Label>
              <Input
                id="goal-date"
                type="date"
                value={form.targetDate}
                onChange={(e) => set("targetDate", e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="goal-category">Linked savings category</Label>
              <Select value={form.categoryId} onValueChange={(v) => set("categoryId", v)}>
                <SelectTrigger id="goal-category" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>None, track manually</SelectItem>
                  {savingsCats.map((c) => (
                    <SelectItem key={c.id} value={c.id} disabled={taken.has(c.id)}>
                      <ItemIcon icon={c.icon} className="text-muted-foreground" />
                      {c.name}
                      {taken.has(c.id) ? " (in use)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="goal-saved">{linked ? "Opening balance" : "Saved so far"}</Label>
              <MoneyInput id="goal-saved" value={form.saved} onValueChange={(v) => set("saved", v)} />
            </div>
          </div>

          {linked && (
            <div className="grid gap-1.5">
              <Label htmlFor="goal-start">Count transfers from</Label>
              <Input
                id="goal-start"
                type="date"
                value={form.startDate}
                onChange={(e) => e.target.value && set("startDate", e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Transfers into this category from this date add to the goal automatically.
              </p>
            </div>
          )}

          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-hairline bg-muted/30 p-3.5 text-sm transition-colors hover:bg-muted/50">
            <span>
              <span className="font-medium">Emergency fund</span>
              <span className="block text-xs text-muted-foreground">Count toward months-of-expenses coverage</span>
            </span>
            <Switch checked={form.emergency} onCheckedChange={(v) => set("emergency", v)} />
          </label>

          {form.targetDate && form.targetDate < form.startDate && (
            <p className="text-sm text-(--bad)">The target date is before the goal starts.</p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="default" disabled={!valid}>
              {goal ? "Save" : "Create goal"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
