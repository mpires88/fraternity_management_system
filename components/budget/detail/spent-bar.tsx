/** A thin bar of spent against budgeted; full and amber once spending goes over. */
export function SpentBar({ spent, budgeted }: { spent: number; budgeted: number }) {
  const over = Math.round(spent * 100) > Math.round(budgeted * 100)
  const percent = budgeted > 0 ? Math.min(100, (spent / budgeted) * 100) : spent > 0 ? 100 : 0
  return (
    <div
      className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted"
      role="img"
      aria-label={`${Math.round(budgeted > 0 ? (spent / budgeted) * 100 : 0)}% of the budget spent`}
    >
      <div
        className={`h-full rounded-full ${over ? 'bg-amber-500' : 'bg-brand'}`}
        style={{ width: `${percent}%` }}
      />
    </div>
  )
}
