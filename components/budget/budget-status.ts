/** Budget status badge styles and labels, shared by the list and the detail page. */

export const STATUS_COLORS: Record<string, string> = {
  drafting: 'bg-muted text-muted-foreground',
  in_review: 'bg-amber-100 text-amber-900 dark:bg-amber-900/30 dark:text-amber-300',
  approved: 'bg-sky-100 text-sky-900 dark:bg-sky-900/30 dark:text-sky-300',
  ratified: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-300',
  archived: 'bg-muted text-muted-foreground',
}

export const STATUS_LABELS: Record<string, string> = {
  drafting: 'Drafting',
  in_review: 'In review',
  approved: 'Approved',
  ratified: 'Final',
  archived: 'Archived',
}

export const PROPOSAL_COLORS: Record<string, string> = {
  draft: 'bg-muted text-muted-foreground',
  submitted: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-300',
  returned: 'bg-amber-100 text-amber-900 dark:bg-amber-900/30 dark:text-amber-300',
}

export const PROPOSAL_LABELS: Record<string, string> = {
  draft: 'Not submitted',
  submitted: 'Submitted',
  returned: 'Sent back',
}

export const STATUS_PILL = 'shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold'

/** How a budget gets approved: short name plus a one-line explanation. */
export const APPROVAL_MODES: Array<{ value: string; label: string; help: string }> = [
  {
    value: 'approver',
    label: 'Treasurer sign-off',
    help: "The approving group's treasurer signs off. No member vote.",
  },
  {
    value: 'vote',
    label: 'Member vote',
    help: 'No sign-off. The approving group votes, and two-thirds in favor makes it final.',
  },
  {
    value: 'approver_then_vote',
    label: 'Sign-off, then vote',
    help: 'The treasurer signs off first, then members vote to make it final.',
  },
]

export const APPROVAL_LABELS: Record<string, string> = Object.fromEntries(
  APPROVAL_MODES.map((m) => [m.value, m.label])
)

export const ERROR_BANNER =
  'rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive'

export const money = (n: number) =>
  n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export type PollSummary = {
  status: string
  passed: boolean | null
  approveCount: number
  rejectCount: number
}
