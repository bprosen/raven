import { RotateCcw, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Panel } from "@/components/kit/panel"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { useBudget } from "@/store/budget-store"
import { BackupButtons } from "./backup-buttons"

export function DataPanel() {
  const loadDemo = useBudget((s) => s.loadDemo)
  const clearAll = useBudget((s) => s.clearAll)
  return (
    <Panel
      tone="amber"
      title="Data"
      description="Stored in a local SQLite database. Export everything as a backup, or just a period or kind of data. Importing reads the file and replaces or adds data to match."
    >
      <div className="flex flex-wrap gap-2">
        <BackupButtons />
        <Confirm
          trigger={
            <Button variant="outline" size="sm">
              <RotateCcw /> Load demo data
            </Button>
          }
          title="Replace with demo data?"
          description="Swaps everything you've recorded for a year of sample data. Your current transactions, rules and goals are removed."
          confirm="Load demo data"
          onConfirm={() => {
            loadDemo()
            toast.success("Demo data loaded")
          }}
        />
        <Confirm
          trigger={
            <Button variant="destructive" size="sm">
              <Trash2 /> Start fresh
            </Button>
          }
          title="Clear all data?"
          description="Removes every transaction, rule and goal and keeps the default categories. This can't be undone."
          confirm="Clear everything"
          onConfirm={() => {
            clearAll()
            toast("All data cleared")
          }}
        />
      </div>
    </Panel>
  )
}

/** A destructive action behind a confirmation dialog. */
export function Confirm({
  trigger,
  title,
  description,
  confirm,
  onConfirm,
}: {
  trigger: React.ReactNode
  title: string
  description: string
  confirm: string
  onConfirm: () => void
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>{confirm}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
