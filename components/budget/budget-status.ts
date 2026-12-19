/** Budget status badge styles and labels, shared by the list and the detail page. */

export const STATUS_COLORS: Record<string, string> = {
  drafting: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800/50 dark:text-zinc-300',
  in_review: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  approved: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  ratified: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  archived: 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800/30 dark:text-zinc-500',
}

export const STATUS_LABELS: Record<string, string> = {
  drafting: 'Drafting',
  in_review: 'In Review',
  approved: 'Approved',
  ratified: 'Ratified',
  archived: 'Archived',
}

export const PROPOSAL_COLORS: Record<string, string> = {
  draft: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800/50 dark:text-zinc-400',
  submitted: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  returned: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
}

export const money = (n: number) =>
  n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export type PollSummary = {
  status: string
  passed: boolean | null
  approveCount: number
  rejectCount: number
}
