import { money } from '../budget-status'
import { SpentBar } from './spent-bar'

/** Grand total with proposal count, and spending by category. */
export function BudgetSummary({
  rollup,
  proposalCount,
  spent,
}: {
  rollup: { grandTotal: number; byCategory: Record<string, number> }
  proposalCount: number
  /** Total spent so far, or null when the viewer may not see it. */
  spent: number | null
}) {
  const categories = Object.entries(rollup.byCategory).sort(([, a], [, b]) => b - a)
  const largest = categories[0]?.[1] ?? 0

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <div className="rounded-2xl border border-border bg-card px-5 py-5">
        <div className="text-[13px] font-semibold text-muted-foreground">Total planned</div>
        <div className="mt-1 text-[32px] leading-tight font-semibold tracking-tight tabular-nums text-foreground">
          ${money(rollup.grandTotal)}
        </div>
        <div className="mt-1 text-sm text-muted-foreground">
          {proposalCount} proposal{proposalCount !== 1 ? 's' : ''} · {categories.length} categor
          {categories.length !== 1 ? 'ies' : 'y'}
        </div>
        {spent !== null && spent > 0 && (
          <div className="mt-3 border-t border-border pt-3">
            <SpentBar spent={spent} budgeted={rollup.grandTotal} />
            <div className="mt-1.5 text-sm text-muted-foreground">
              <span className="font-semibold tabular-nums text-foreground">${money(spent)}</span>{' '}
              spent so far
            </div>
          </div>
        )}
      </div>
      <div className="rounded-2xl border border-border bg-card px-5 py-5">
        <div className="text-[13px] font-semibold text-muted-foreground mb-3">By category</div>
        {categories.length === 0 ? (
          <p className="text-sm text-muted-foreground">No line items yet.</p>
        ) : (
          <ul className="space-y-2.5">
            {categories.map(([category, amount]) => (
              <li key={category} className="flex items-center gap-3 text-sm">
                <span className="w-32 shrink-0 truncate text-foreground">{category}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full bg-brand"
                    style={{ width: `${largest > 0 ? Math.max(2, (amount / largest) * 100) : 0}%` }}
                  />
                </span>
                <span className="w-24 shrink-0 text-right font-semibold tabular-nums text-foreground">
                  ${money(amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
