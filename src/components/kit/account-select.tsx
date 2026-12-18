import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useBudget } from "@/store/budget-store"
import { AccountIcon } from "../accounts/account-icon"

const NONE = "__none"

interface Props {
  /** `undefined` means no account. */
  value: string | undefined
  onChange: (id: string | undefined) => void
  id?: string
  /** Offer "No account" (default true). */
  allowNone?: boolean
  /** Hide these accounts (e.g. the other side of a transfer). */
  exclude?: string
  placeholder?: string
  /** Label for the empty choice (default "No account"). */
  noneLabel?: string
  className?: string
}

/** Picks one of the active accounts, plus the one already chosen if it has since been archived. */
export function AccountSelect({
  value,
  onChange,
  id,
  allowNone = true,
  exclude,
  placeholder = "Account",
  noneLabel = "No account",
  className = "w-full",
}: Props) {
  const accounts = useBudget((s) => s.accounts)
  const options = accounts.filter((a) => (!a.archived || a.id === value) && a.id !== exclude)
  return (
    <Select value={value ?? (allowNone ? NONE : undefined)} onValueChange={(v) => onChange(v === NONE ? undefined : v)}>
      <SelectTrigger id={id} className={className} aria-label={id ? undefined : noneLabel}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {allowNone && <SelectItem value={NONE}>{noneLabel}</SelectItem>}
        {options.map((a) => (
          <SelectItem key={a.id} value={a.id}>
            <AccountIcon kind={a.kind} className="text-muted-foreground" />
            {a.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
