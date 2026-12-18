import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { findSource, sortSources } from "@/domain/sources"
import type { IncomeSource } from "@/domain/types"
import { cn } from "@/lib/utils"
import { useBudget } from "@/store/budget-store"

/**
 * The transaction dialog's "Source" field for income: saved sources as one-tap
 * chips above a free-text box, and an option to save a new name as a source.
 */
export function SourceField({
  value,
  onChange,
  onPick,
  saveAsSource,
  onSaveAsSourceChange,
}: {
  value: string
  onChange: (name: string) => void
  onPick: (source: IncomeSource) => void
  saveAsSource: boolean
  onSaveAsSourceChange: (save: boolean) => void
}) {
  const sources = useBudget((s) => s.sources)
  const selected = findSource(sources, value)
  const isNew = value.trim().length > 0 && !selected

  return (
    <div className="grid gap-1.5">
      <Label htmlFor="tx-payee">Source</Label>
      {sources.length > 0 && (
        <fieldset className="m-0 flex min-w-0 flex-wrap gap-1.5 border-0 p-0">
          <legend className="sr-only">Saved sources</legend>
          {sortSources(sources).map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={selected?.id === s.id}
              onClick={() => onPick(s)}
              className={cn(
                "h-7 rounded-full border border-border px-3 text-xs transition-colors hover:bg-muted",
                selected?.id === s.id && "border-transparent bg-accent text-foreground ring-1 ring-primary",
              )}
            >
              {s.name}
            </button>
          ))}
        </fieldset>
      )}
      <Input
        id="tx-payee"
        placeholder={sources.length > 0 ? "Or type a new one" : "Employer, client…"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {isNew && (
        <Label className="mt-0.5 flex items-center gap-2 text-xs font-normal text-muted-foreground">
          <Checkbox checked={saveAsSource} onCheckedChange={(c) => onSaveAsSourceChange(c === true)} />
          Save “{value.trim()}” as an income source
        </Label>
      )}
    </div>
  )
}
