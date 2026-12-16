/** Display labels and badge styles for issues, plus shared option types. */

export const STATUS_COLORS: Record<string, string> = {
  open: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  acknowledged: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  in_progress: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  resolved: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  wont_fix: 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800/30 dark:text-zinc-500',
}

export const STATUS_LABELS: Record<string, string> = {
  open: 'Open',
  acknowledged: 'Acknowledged',
  in_progress: 'In Progress',
  resolved: 'Resolved',
  wont_fix: "Won't Fix",
}

export const PRIORITY_COLORS: Record<string, string> = {
  low: 'text-zinc-500',
  medium: 'text-blue-600 dark:text-blue-400',
  high: 'text-amber-600 dark:text-amber-400',
  emergency: 'text-red-600 dark:text-red-400 font-bold',
}

export const KIND_LABELS: Record<string, string> = {
  maintenance: 'Maintenance',
  safety: 'Safety',
  equipment: 'Equipment',
  operations: 'Operations',
  other: 'Other',
}

export type Facility = { id: string; name: string }
export type Room = { id: string; name: string }
export type Member = { id: string; name: string }
