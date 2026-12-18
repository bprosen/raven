import { Plus } from "lucide-react"
import { Panel } from "@/components/kit/panel"
import { Button } from "@/components/ui/button"

export function EmptyGoals({ onCreate }: { onCreate: () => void }) {
  return (
    <Panel tone="rose">
      <div className="grid justify-items-center gap-3 py-12 text-center">
        <div>
          <h2 className="text-base font-semibold">No goals yet</h2>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            An emergency fund, a trip, a new laptop. Link a savings category and every transfer counts automatically.
          </p>
        </div>
        <Button onClick={onCreate}>
          <Plus /> New goal
        </Button>
        <span className="text-xs text-faint">Tip: aim for 3–6 months of needs in an emergency fund.</span>
      </div>
    </Panel>
  )
}
