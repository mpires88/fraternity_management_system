/** Reimbursement status badges and the budget-area option type. */

export const STATUS_COLORS: Record<string, string> = {
  submitted: 'bg-amber-100 text-amber-900 dark:bg-amber-900/30 dark:text-amber-300',
  approved: 'bg-sky-100 text-sky-900 dark:bg-sky-900/30 dark:text-sky-300',
  rejected: 'bg-destructive/10 text-destructive',
  reimbursed: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-300',
  credited: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-300',
}

export const STATUS_LABELS: Record<string, string> = {
  submitted: 'Needs approval',
  approved: 'Approved, not paid yet',
  rejected: 'Rejected',
  reimbursed: 'Paid out',
  credited: 'Credited',
}

export const ERROR_BANNER =
  'rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive'

export const SMALL_INPUT =
  'rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40'

/** Dollars with two decimals, from a dollar amount. */
export const money = (n: number) =>
  n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** "2026-12-18" → "Dec 18, 2026", read as a local calendar day (no timezone shift). */
export function dayText(ymd: string) {
  const [y, m, d] = ymd.slice(0, 10).split('-').map(Number)
  if (!y || !m || !d) return ymd
  return new Date(y, m - 1, d).toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export type Proposal = { id: string; budget_title: string; label: string }
