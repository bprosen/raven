import { ItemIcon } from "@/components/kit/item-icon"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { TxType } from "@/domain/types"
import { GROUP_LABEL } from "@/lib/labels"
import { useBudget } from "@/store/budget-store"

interface Props {
  value: string | null
  onChange: (id: string) => void
  type?: TxType
  id?: string
  className?: string
  placeholder?: string
  /** Accessible name when there's no visible <Label htmlFor>. */
  ariaLabel?: string
}

export function CategorySelect({ value, onChange, type, id, className, placeholder = "Category", ariaLabel }: Props) {
  const categories = useBudget((s) => s.categories)
  const active = categories.filter((c) => !c.archived && (!type || c.type === type))
  const groups = [
    { key: "income", label: "Income", items: active.filter((c) => c.type === "income") },
    ...(["needs", "wants", "savings"] as const).map((g) => ({
      key: g,
      label: GROUP_LABEL[g],
      items: active.filter((c) => c.type === "expense" && c.group === g),
    })),
  ].filter((g) => g.items.length > 0)

  return (
    <Select value={value ?? undefined} onValueChange={onChange}>
      <SelectTrigger id={id} className={className ?? "w-full"} aria-label={ariaLabel}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {groups.map((g) => (
          <SelectGroup key={g.key}>
            <SelectLabel>{g.label}</SelectLabel>
            {g.items.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                <ItemIcon icon={c.icon} className="text-muted-foreground" />
                {c.name}
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  )
}
