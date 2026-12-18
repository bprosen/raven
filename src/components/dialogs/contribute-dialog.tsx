import { useEffect, useState } from "react"
import { toast } from "sonner"
import { MoneyInput } from "@/components/kit/money-input"
import { Segmented } from "@/components/kit/segmented"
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
import { today } from "@/domain/dates"
import type { GoalProgress } from "@/domain/goals"
import { useMoney } from "@/hooks/use-money"
import { useBudget } from "@/store/budget-store"

/** Add money to (or take money out of) a goal. */
export function ContributeDialog({
  progress,
  onOpenChange,
}: {
  progress: GoalProgress | null
  onOpenChange: (open: boolean) => void
}) {
  const contribute = useBudget((s) => s.contributeToGoal)
  const categories = useBudget((s) => s.categories)
  const money = useMoney()
  const [amount, setAmount] = useState(0)
  const [date, setDate] = useState(today())
  const [mode, setMode] = useState<"add" | "withdraw">("add")
  const goalId = progress?.goal.id
  const suggested = progress?.needed && progress.needed > 0 ? progress.needed : 0
  // Reset only when a different goal opens, not on every parent re-render
  // biome-ignore lint/correctness/useExhaustiveDependencies: `suggested` is read once per opening
  useEffect(() => {
    if (goalId) {
      setAmount(suggested)
      setDate(today())
      setMode("add")
    }
  }, [goalId])

  const open = progress !== null
  if (!progress) return null
  const { goal } = progress
  const category = categories.find((c) => c.id === goal.categoryId)
  const maxWithdraw = goal.saved
  const valid = amount > 0 && (mode === "add" || amount <= maxWithdraw)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!valid) return
    contribute(goal.id, mode === "add" ? amount : -amount, date)
    toast.success(
      mode === "add" ? `Added ${money(amount)} to ${goal.name}` : `Withdrew ${money(amount)} from ${goal.name}`,
    )
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{goal.name}</DialogTitle>
            <DialogDescription>
              {money(progress.saved, { cents: false })} of {money(goal.target, { cents: false })} saved
            </DialogDescription>
          </DialogHeader>
          <Segmented
            ariaLabel="Add or withdraw"
            stretch
            value={mode}
            onChange={setMode}
            options={[
              { value: "add", label: "Add money" },
              { value: "withdraw", label: "Withdraw", disabled: maxWithdraw === 0 },
            ]}
          />
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="contrib-amount">Amount</Label>
              <MoneyInput id="contrib-amount" autoFocus value={amount} onValueChange={setAmount} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="contrib-date">Date</Label>
              <Input
                id="contrib-date"
                type="date"
                value={date}
                disabled={mode === "withdraw" || !category}
                onChange={(e) => e.target.value && setDate(e.target.value)}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            {mode === "add" && category
              ? `Records a ${category.name} transfer, so it shows up in your budget too.`
              : mode === "add"
                ? "Raises the goal's own balance."
                : `Takes money from the goal's own balance (up to ${money(maxWithdraw)}). To undo a transfer, delete the transaction.`}
          </p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="default" disabled={!valid}>
              {mode === "add" ? "Add" : "Withdraw"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
