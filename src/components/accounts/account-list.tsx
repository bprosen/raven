import { Link } from "@tanstack/react-router"
import { Archive, ArchiveRestore, ArrowLeftRight, ListFilter, MoreHorizontal, Pencil } from "lucide-react"
import { toast } from "sonner"
import { Panel } from "@/components/kit/panel"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ACCOUNT_KIND_LABEL } from "@/domain/accounts"
import { formatDate } from "@/domain/dates"
import type { Account, Cents } from "@/domain/types"
import { useLocale, useMoney } from "@/hooks/use-money"
import { cn } from "@/lib/utils"
import { useBudget } from "@/store/budget-store"
import { AccountIcon } from "./account-icon"

/** A debt balance as a positive amount owed (`0 - x` avoids showing −0). */
const owed = (balance: Cents) => 0 - balance

export interface AccountRow {
  account: Account
  balance: Cents
}

/** One group of accounts (assets or debts) with live balances and a total. */
export function AccountList({
  title,
  description,
  rows,
  debts = false,
  onEdit,
  onTransfer,
}: {
  title: string
  description: string
  rows: AccountRow[]
  /** Show balances as amounts owed. */
  debts?: boolean
  onEdit: (account: Account) => void
  onTransfer: (account: Account) => void
}) {
  const money = useMoney()
  const total = rows.reduce((t, r) => t + r.balance, 0)
  return (
    <Panel
      flush
      title={title}
      description={description}
      action={<span className="num text-sm font-semibold">{money(debts ? owed(total) : total)}</span>}
    >
      <ul className="border-t border-hairline">
        {rows.map(({ account, balance }) => (
          <li
            key={account.id}
            className="flex items-center gap-3 border-b border-hairline px-5 py-3 transition-colors last:border-b-0 hover:bg-muted/30"
          >
            <span
              className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground"
              aria-hidden
            >
              <AccountIcon kind={account.kind} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{account.name}</div>
              <div className="text-xs text-muted-foreground">{ACCOUNT_KIND_LABEL[account.kind]}</div>
            </div>
            <div className="text-right">
              <div className={cn("num text-sm font-semibold", balance < 0 && !debts && "text-(--bad)")}>
                {money(debts ? owed(balance) : balance)}
              </div>
              {debts && balance > 0 && <div className="text-xs text-muted-foreground">in credit</div>}
            </div>
            <AccountMenu account={account} onEdit={() => onEdit(account)} onTransfer={() => onTransfer(account)} />
          </li>
        ))}
      </ul>
    </Panel>
  )
}

function AccountMenu({
  account,
  onEdit,
  onTransfer,
}: {
  account: Account
  onEdit: () => void
  onTransfer: () => void
}) {
  const save = useBudget((s) => s.saveAccount)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`${account.name} options`}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        <DropdownMenuItem onSelect={onTransfer}>
          <ArrowLeftRight /> Transfer money
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/transactions" search={{ account: account.id, scope: "all" }}>
            <ListFilter /> View transactions
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onEdit}>
          <Pencil /> Edit
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => {
            save({ ...account, archived: true })
            toast(`${account.name} archived`, {
              description: "It's left out of net worth. Its history stays.",
              action: { label: "Undo", onClick: () => save({ ...account, archived: undefined }) },
            })
          }}
        >
          <Archive /> Archive
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Archived accounts as chips that restore them. */
export function ArchivedAccounts({ accounts }: { accounts: Account[] }) {
  const save = useBudget((s) => s.saveAccount)
  const locale = useLocale()
  return (
    <Panel title="Archived" description="Left out of net worth and pickers; their history stays.">
      <div className="flex flex-wrap gap-2">
        {accounts.map((a) => (
          <Button
            key={a.id}
            variant="outline"
            size="sm"
            title={`Opened ${formatDate(a.openedOn, locale)}`}
            onClick={() => {
              save({ ...a, archived: undefined })
              toast.success(`${a.name} restored`)
            }}
          >
            <AccountIcon kind={a.kind} className="text-muted-foreground" />
            {a.name}
            <ArchiveRestore className="text-muted-foreground" />
          </Button>
        ))}
      </div>
    </Panel>
  )
}
