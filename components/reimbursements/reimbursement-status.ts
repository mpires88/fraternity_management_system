/** Reimbursement status badges and the budget-area option type. */

export const STATUS_COLORS: Record<string, string> = {
  submitted: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  approved: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  rejected: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  reimbursed: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  credited: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300',
}

export const STATUS_LABELS: Record<string, string> = {
  submitted: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
  reimbursed: 'Paid Out',
  credited: 'Credited',
}

export type Proposal = { id: string; budget_title: string; label: string }
