import { createFileRoute } from "@tanstack/react-router"
import { ArrowLeftRight, Plus } from "lucide-react"
import { useMemo, useState } from "react"
import { AccountList, type AccountRow, ArchivedAccounts } from "@/components/accounts/account-list"
import { TransfersPanel } from "@/components/accounts/transfers-panel"
import { NET_WORTH_SERIES, NetWorthChart } from "@/components/charts/net-worth-chart"
import { AccountDialog, type AccountDraft } from "@/components/dialogs/account-dialog"
import { TransferDialog, type TransferDraft } from "@/components/dialogs/transfer-dialog"
import { Money } from "@/components/kit/animated-number"
import { PageHeader } from "@/components/kit/page-header"
import { ChartPanel, DataTable, Panel } from "@/components/kit/panel"
import { Stagger } from "@/components/kit/reveal"
import { STAT_STRIP, Stat } from "@/components/kit/stat"
import { Button } from "@/components/ui/button"
import { balanceOf, isLiability, netWorthSeries } from "@/domain/accounts"
import { currentMonth, formatMonth, monthRange, today } from "@/domain/dates"
import { useLocale, useMoney } from "@/hooks/use-money"
import { useBudget } from "@/store/budget-store"

export const Route = createFileRoute("/accounts")({ component: AccountsPage })

function AccountsPage() {
  const accounts = useBudget((s) => s.accounts)
  const transactions = useBudget((s) => s.transactions)
  const transfers = useBudget((s) => s.transfers)
  const money = useMoney()
  const locale = useLocale()
  const now = today()
  const [accountDraft, setAccountDraft] = useState<AccountDraft | null>(null)
  const [transferDraft, setTransferDraft] = useState<TransferDraft | null>(null)

  const active = accounts.filter((a) => !a.archived)
  const archived = accounts.filter((a) => a.archived)
  const rows = useMemo<AccountRow[]>(
    () => active.map((account) => ({ account, balance: balanceOf(account, { transactions, transfers }) })),
    [active, transactions, transfers],
  )
  const series = useMemo(
    () => netWorthSeries(active, { transactions, transfers }, monthRange(currentMonth(), 12), now),
    [active, transactions, transfers, now],
  )
  const latest = series.at(-1)
  const previous = series.at(-2)
  const assets = rows.filter((r) => !isLiability(r.account.kind))
  const debts = rows.filter((r) => isLiability(r.account.kind))

  return (
    <Stagger className="grid gap-4 md:gap-5">
      <PageHeader title="Accounts" description="Balances across your accounts, and your net worth over time.">
        {active.length >= 2 && (
          <Button variant="outline" onClick={() => setTransferDraft({})}>
            <ArrowLeftRight /> Transfer
          </Button>
        )}
        <Button variant="default" onClick={() => setAccountDraft({})}>
          <Plus /> New account
        </Button>
      </PageHeader>

      {active.length === 0 ? (
        <Panel title="No accounts yet" description="Add your bank accounts, cards and loans to see your net worth.">
          <p className="max-w-prose text-sm text-muted-foreground">
            Accounts are optional. Once you have one, pick it when you add a transaction and its balance updates. Card
            payments and savings moves are transfers between accounts, so they don&apos;t count as spending.
          </p>
          <Button className="mt-4 w-fit" onClick={() => setAccountDraft({})}>
            <Plus /> Add your first account
          </Button>
        </Panel>
      ) : (
        <>
          <div className={STAT_STRIP}>
            <Stat
              label="Net worth"
              value={<Money value={latest?.netWorth ?? 0} />}
              trend={series.map((p) => p.netWorth)}
              tone="violet"
              hint="what you own minus what you owe"
            />
            <Stat
              label="Assets"
              value={<Money value={latest?.assets ?? 0} />}
              tone="emerald"
              hint={`${assets.length} accounts`}
            />
            <Stat
              label="Debts"
              value={<Money value={latest?.liabilities ?? 0} />}
              tone="rose"
              hint={`${debts.length} accounts`}
            />
            <Stat
              label="Change this month"
              value={<Money value={(latest?.netWorth ?? 0) - (previous?.netWorth ?? 0)} />}
              hint={previous ? `since ${formatMonth(previous.month, locale)} ended` : undefined}
              tone="sky"
            />
          </div>

          <ChartPanel
            tone="violet"
            title="Net worth"
            description="At each month end, with assets and debts behind it"
            table={
              <DataTable
                columns={["Month", NET_WORTH_SERIES.assets.label, NET_WORTH_SERIES.liabilities.label, "Net worth"]}
                rows={series.map((p) => [
                  formatMonth(p.month, locale),
                  money(p.assets, { cents: false }),
                  money(p.liabilities, { cents: false }),
                  money(p.netWorth, { cents: false }),
                ])}
              />
            }
          >
            <NetWorthChart data={series} />
          </ChartPanel>

          <div className="grid gap-4 md:gap-5 lg:grid-cols-2">
            {assets.length > 0 && (
              <AccountList
                title="Assets"
                description="Checking, savings, cash and investments"
                rows={assets}
                onEdit={(account) => setAccountDraft({ account })}
                onTransfer={(account) => setTransferDraft({ fromAccountId: account.id })}
              />
            )}
            {debts.length > 0 && (
              <AccountList
                debts
                title="Debts"
                description="Credit cards and loans, as amounts owed"
                rows={debts}
                onEdit={(account) => setAccountDraft({ account })}
                onTransfer={(account) => setTransferDraft({ fromAccountId: account.id })}
              />
            )}
          </div>

          <TransfersPanel onEdit={(transfer) => setTransferDraft({ transfer })} />
        </>
      )}

      {archived.length > 0 && <ArchivedAccounts accounts={archived} />}

      <AccountDialog draft={accountDraft} onClose={() => setAccountDraft(null)} />
      <TransferDialog draft={transferDraft} onClose={() => setTransferDraft(null)} />
    </Stagger>
  )
}
