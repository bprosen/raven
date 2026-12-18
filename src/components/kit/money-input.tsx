import { useEffect, useState } from "react"
import { Input } from "@/components/ui/input"
import { fromCents, parseMoney } from "@/domain/money"
import type { Cents } from "@/domain/types"
import { cn } from "@/lib/utils"

interface Props extends Omit<React.ComponentProps<typeof Input>, "value" | "onChange"> {
  value: Cents
  onValueChange: (cents: Cents) => void
  /** Commit on blur/Enter instead of every keystroke (for inline table editing). */
  commitOnBlur?: boolean
}

const display = (c: Cents) => (c === 0 ? "" : String(fromCents(c)))

export function MoneyInput({ value, onValueChange, commitOnBlur, className, ...props }: Props) {
  const [text, setText] = useState(display(value))
  useEffect(() => setText(display(value)), [value])

  const commit = () => {
    const parsed = parseMoney(text)
    onValueChange(parsed === null ? 0 : Math.abs(parsed))
  }

  return (
    <Input
      inputMode="decimal"
      autoComplete="off"
      placeholder="0.00"
      className={cn("tabular text-right", className)}
      value={text}
      onChange={(e) => {
        setText(e.target.value)
        if (!commitOnBlur) {
          const parsed = parseMoney(e.target.value)
          onValueChange(parsed === null ? 0 : Math.abs(parsed))
        }
      }}
      onBlur={commitOnBlur ? commit : undefined}
      onKeyDown={(e) => {
        if (commitOnBlur && e.key === "Enter") e.currentTarget.blur()
      }}
      {...props}
    />
  )
}
