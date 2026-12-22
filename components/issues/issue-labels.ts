/** Display labels and badge styles for issues, plus shared option types. */

export const STATUS_COLORS: Record<string, string> = {
  open: 'bg-amber-100 text-amber-900 dark:bg-amber-900/30 dark:text-amber-300',
  acknowledged: 'bg-sky-100 text-sky-900 dark:bg-sky-900/30 dark:text-sky-300',
  in_progress: 'bg-brand/10 text-brand',
  resolved: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-300',
  wont_fix: 'bg-muted text-muted-foreground',
}

export const STATUS_LABELS: Record<string, string> = {
  open: 'New',
  acknowledged: 'Seen',
  in_progress: 'Being worked on',
  resolved: 'Fixed',
  wont_fix: "Won't be fixed",
}

export const PRIORITY_COLORS: Record<string, string> = {
  low: 'bg-muted text-muted-foreground',
  medium: 'bg-muted text-muted-foreground',
  high: 'bg-amber-100 text-amber-900 dark:bg-amber-900/30 dark:text-amber-300',
  emergency: 'bg-destructive text-destructive-foreground',
}

export const PRIORITY_LABELS: Record<string, string> = {
  low: 'Low priority',
  medium: 'Medium priority',
  high: 'High priority',
  emergency: 'Emergency',
}

export const KIND_LABELS: Record<string, string> = {
  maintenance: 'Maintenance',
  safety: 'Safety',
  equipment: 'Equipment',
  operations: 'Operations',
  other: 'Other',
}

export const STATUS_PILL = 'rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap'

export const ERROR_BANNER =
  'rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive'

export const SMALL_INPUT =
  'rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40'

export const ACTIVE_STATUSES = ['open', 'acknowledged', 'in_progress']

export type Facility = { id: string; name: string }
export type Room = { id: string; name: string; facility_id: string }
export type Member = { id: string; name: string }
export type Contact = { id: string; name: string; phone: string | null }
