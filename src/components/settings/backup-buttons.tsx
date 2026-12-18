import { Download, Upload } from "lucide-react"
import { useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  type Backup,
  describeBackup,
  describePeriod,
  type FullBackup,
  isPartialExport,
  joinList,
  mergeExport,
  type PartialExport,
  parseBackup,
} from "@/domain/backup"
import { selectData, useBudget } from "@/store/budget-store"
import { ExportDialog } from "./export-dialog"

const records = (n: number) => `${n} ${n === 1 ? "record" : "records"}`

/**
 * Export opens a dialog to choose what goes in the file. Import reads the file
 * to decide what to do: a full backup replaces everything, a partial export is
 * merged in. Either way it asks first.
 */
export function BackupButtons() {
  const input = useRef<HTMLInputElement>(null)
  const [exporting, setExporting] = useState(false)
  const [pending, setPending] = useState<Backup | null>(null)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    const parsed = parseBackup(await file.text())
    if (parsed.ok) setPending(parsed.backup)
    else toast.error("Couldn't import that file", { description: parsed.error })
  }

  const close = (open: boolean) => !open && setPending(null)

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setExporting(true)}>
        <Download /> Export data
      </Button>
      <Button variant="outline" size="sm" onClick={() => input.current?.click()}>
        <Upload /> Import data
      </Button>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        className="hidden"
        aria-label="Import file"
        onChange={(e) => {
          void onFile(e.target.files?.[0])
          // Clear it so choosing the same file again still fires a change.
          e.target.value = ""
        }}
      />

      <ExportDialog open={exporting} onClose={() => setExporting(false)} />

      {pending && isPartialExport(pending) ? (
        <MergeDialog file={pending} onOpenChange={close} />
      ) : (
        <ReplaceDialog backup={pending} onOpenChange={close} />
      )}
    </>
  )
}

function ReplaceDialog({ backup, onOpenChange }: { backup: FullBackup | null; onOpenChange: (open: boolean) => void }) {
  const importData = useBudget((s) => s.importData)
  return (
    <AlertDialog open={backup !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Replace your data with this backup?</AlertDialogTitle>
          <AlertDialogDescription>
            {backup && (
              <>
                The backup from {new Date(backup.exportedAt).toLocaleString()} has {describeBackup(backup)}. Everything
                you have now is replaced. Export a backup first if you want to keep it.
              </>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              if (!backup) return
              importData(backup.data)
              toast.success("Backup imported")
            }}
          >
            Replace with backup
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function MergeDialog({ file, onOpenChange }: { file: PartialExport; onOpenChange: (open: boolean) => void }) {
  const mergeData = useBudget((s) => s.mergeData)
  const locale = useBudget((s) => s.settings.locale)
  // A preview against the data as it is now; the store merges again on confirm.
  const { added, updated } = useMemo(() => mergeExport(selectData(useBudget.getState()), file), [file])
  const period = describePeriod(file.scope, locale)
  const settings = file.data.settings !== undefined
  const nothing = added + updated === 0 && !settings

  return (
    <AlertDialog open onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Add this export to your data?</AlertDialogTitle>
          <AlertDialogDescription>
            The export from {new Date(file.exportedAt).toLocaleString()}
            {period && <> covers {period} and</>} has {describeBackup(file)}.{" "}
            {nothing ? (
              "There's nothing in it to import."
            ) : (
              <>
                Importing{" "}
                {joinList([
                  ...(added > 0 ? [`adds ${records(added)}`] : []),
                  ...(updated > 0 ? [`updates ${records(updated)} already here`] : []),
                  ...(settings ? ["replaces your settings"] : []),
                ])}
                . Nothing is removed.
              </>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={nothing}
            onClick={() => {
              const result = mergeData(file)
              toast.success("Export imported", {
                description: `${records(result.added)} added, ${records(result.updated)} updated.`,
              })
            }}
          >
            Import
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
