import { money } from '../budget-status'

/** Grand total, proposal and category counts, and the top three categories. */
export function BudgetSummary({
  rollup,
  proposalCount,
}: {
  rollup: { grandTotal: number; byCategory: Record<string, number> }
  proposalCount: number
}) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
      <div className="rounded-lg border border-border p-3">
        <div className="text-xs text-muted-foreground">Grand Total</div>
        <div className="text-lg font-semibold tabular-nums mt-1">${money(rollup.grandTotal)}</div>
      </div>
      <div className="rounded-lg border border-border p-3">
        <div className="text-xs text-muted-foreground">Proposals</div>
        <div className="text-lg font-semibold tabular-nums mt-1">{proposalCount}</div>
      </div>
      <div className="rounded-lg border border-border p-3">
        <div className="text-xs text-muted-foreground">Categories</div>
        <div className="text-lg font-semibold tabular-nums mt-1">
          {Object.keys(rollup.byCategory).length}
        </div>
      </div>
      <div className="rounded-lg border border-border p-3">
        <div className="text-xs text-muted-foreground">By Category</div>
        <div className="mt-1 space-y-0.5">
          {Object.entries(rollup.byCategory)
            .sort(([, a], [, b]) => b - a)
            .slice(0, 3)
            .map(([cat, amount]) => (
              <div key={cat} className="flex justify-between text-xs">
                <span className="text-muted-foreground truncate mr-2">{cat}</span>
                <span className="tabular-nums font-medium">${money(amount)}</span>
              </div>
            ))}
        </div>
      </div>
    </div>
  )
}
