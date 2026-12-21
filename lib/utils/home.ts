/**
 * Home screen logic (pure): sorts a person's checklist into Overdue / This
 * week / Later, decides the one action each row offers, and summarises the
 * chapter for officers. No DB access.
 */

import { rateProgressLine } from '@/lib/utils/attendance-rate'
import { addDays, dateInTimeZone } from '@/lib/utils/dates'

export type HomeAssignment = {
  id: string
  status: string
  progress: number
  requirement: {
    id: string
    title: string
    kind: string
    due_at: string | null
    amount_cents: number | null
    quota_target: number | null
    quota_unit: string | null
    requires_verification: boolean
  }
}

export type ChecklistBuckets<T extends HomeAssignment> = {
  overdue: T[]
  thisWeek: T[]
  later: T[]
  /** submitted and waiting for an officer — nothing left for the member to do */
  waiting: T[]
  doneCount: number
  total: number
}

const isDone = (status: string) => status === 'complete' || status === 'waived'

/** Local calendar date a requirement is due, or null. */
export function dueDate(dueAt: string | null, timeZone?: string): string | null {
  return dueAt ? dateInTimeZone(new Date(dueAt), timeZone) : null
}

/**
 * Overdue = due before today. This week = due today through six days out.
 * Later = everything else still open, undated last. Each bucket is soonest
 * first.
 */
export function bucketChecklist<T extends HomeAssignment>(
  assignments: T[],
  today: string,
  timeZone?: string
): ChecklistBuckets<T> {
  const weekEnd = addDays(today, 6)
  const out: ChecklistBuckets<T> = {
    overdue: [],
    thisWeek: [],
    later: [],
    waiting: [],
    doneCount: 0,
    total: assignments.length,
  }
  const due = (a: T) => dueDate(a.requirement.due_at, timeZone)
  const sorted = [...assignments].sort((a, b) =>
    (due(a) ?? '9999-99-99').localeCompare(due(b) ?? '9999-99-99')
  )
  for (const a of sorted) {
    if (isDone(a.status)) {
      out.doneCount++
      continue
    }
    if (a.status === 'submitted') {
      out.waiting.push(a)
      continue
    }
    const d = due(a)
    if (d !== null && d < today) out.overdue.push(a)
    else if (d !== null && d <= weekEnd) out.thisWeek.push(a)
    else out.later.push(a)
  }
  return out
}

export type RowAction =
  /** one tap on the home screen */
  | { type: 'status'; label: string; nextStatus: 'complete' | 'submitted' }
  /** needs the requirement page */
  | { type: 'open'; label: string }
  | null

/**
 * The single action a checklist row offers. Mirrors what the database lets a
 * member do to their own assignment (supabase/proposed/
 * requirement_write_hardening.sql): finish a plain task, submit one that
 * needs verification, log progress on a quota. Payments and attendance are
 * recorded by officers.
 */
export function rowAction(a: HomeAssignment): RowAction {
  if (a.status !== 'pending') return null
  const r = a.requirement
  if (r.kind === 'task') {
    return r.requires_verification
      ? { type: 'status', label: 'Submit', nextStatus: 'submitted' }
      : { type: 'status', label: 'Mark done', nextStatus: 'complete' }
  }
  if (r.kind === 'quota') return { type: 'open', label: 'Log' }
  if (r.kind === 'payment') return { type: 'open', label: 'Details' }
  return null
}

const cents = (n: number) =>
  (n / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })

/** Short description under a row's title. */
export function rowDetail(a: HomeAssignment): string {
  const r = a.requirement
  if (a.status === 'submitted') return 'Submitted · waiting for an officer'
  if (r.kind === 'payment' && r.amount_cents) {
    return `${cents(a.progress)} of ${cents(r.amount_cents)} paid`
  }
  if (r.kind === 'quota' && r.quota_target) {
    return `${a.progress} of ${r.quota_target} ${r.quota_unit ?? 'logged'}`
  }
  if (r.kind === 'attendance_rate') return rateProgressLine(a.progress, r.quota_target)
  if (r.kind === 'attendance') return 'An officer checks you in'
  return r.requires_verification ? 'Task · an officer verifies' : 'Task'
}

/** "Due Thu 4 Feb" / "Was due Mon 1 Feb" / null when undated. */
export function dueLabel(dueAt: string | null, today: string, timeZone?: string): string | null {
  const d = dueDate(dueAt, timeZone)
  if (!d) return null
  const text = new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
  if (d < today) return `Was due ${text}`
  if (d === today) return 'Due today'
  return `Due ${text}`
}

// ── Chapter tab (officers) ──────────────────────────────────────────────────

export type RequirementProgress = {
  id: string
  title: string
  kind: string
  due_at: string | null
  is_active: boolean
  total_assignments: number
  completed_assignments: number
}

export type BehindRow = {
  id: string
  title: string
  kind: string
  dueAt: string | null
  remaining: number
  total: number
  overdue: boolean
}

export type ChapterSummary = {
  /** share of all assignments done, 0–100, or null when nothing is assigned */
  percentComplete: number | null
  behind: BehindRow[]
}

/** Requirements with people still outstanding: overdue first, then soonest due. */
export function summarizeChapter(
  requirements: RequirementProgress[],
  today: string,
  timeZone?: string
): ChapterSummary {
  const active = requirements.filter((r) => r.is_active && r.total_assignments > 0)
  const total = active.reduce((n, r) => n + r.total_assignments, 0)
  const done = active.reduce((n, r) => n + r.completed_assignments, 0)
  const behind = active
    .filter((r) => r.completed_assignments < r.total_assignments)
    .map((r) => {
      const d = dueDate(r.due_at, timeZone)
      return {
        id: r.id,
        title: r.title,
        kind: r.kind,
        dueAt: r.due_at,
        remaining: r.total_assignments - r.completed_assignments,
        total: r.total_assignments,
        overdue: d !== null && d < today,
        sortKey: d ?? '9999-99-99',
      }
    })
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
    .map(({ sortKey: _sortKey, ...row }) => row)
  return { percentComplete: total === 0 ? null : Math.round((done / total) * 100), behind }
}

/** Sum of dollar amounts without float drift (CLAUDE.md recurring finding #6). */
export function sumDollarsToCents(amounts: number[]): number {
  return amounts.reduce((n, a) => n + Math.round(a * 100), 0)
}

export const formatCents = cents

// ── Coming up (home timeline) ───────────────────────────────────────────────

export type HomePoll = { id: string; title: string; closes_at: string | null }

export type ComingUpItem<T extends HomeAssignment> =
  | { type: 'assignment'; date: string | null; assignment: T }
  | { type: 'poll'; date: string | null; poll: HomePoll }

/**
 * One list of everything still ahead of the member: this week's and later
 * requirements plus open polls, soonest first, undated last. Dates are local
 * calendar dates (YYYY-MM-DD) in the chapter's time zone.
 */
export function comingUp<T extends HomeAssignment>(
  buckets: Pick<ChecklistBuckets<T>, 'thisWeek' | 'later'>,
  polls: HomePoll[],
  timeZone?: string
): ComingUpItem<T>[] {
  const items: ComingUpItem<T>[] = [
    ...[...buckets.thisWeek, ...buckets.later].map((assignment) => ({
      type: 'assignment' as const,
      date: dueDate(assignment.requirement.due_at, timeZone),
      assignment,
    })),
    ...polls.map((poll) => ({
      type: 'poll' as const,
      date: dueDate(poll.closes_at, timeZone),
      poll,
    })),
  ]
  // Array.sort is stable, so same-day items keep their bucket order.
  return items.sort((a, b) => (a.date ?? '9999-99-99').localeCompare(b.date ?? '9999-99-99'))
}

/** The soonest dated requirement still open and not overdue, or null. */
export function nextDeadline<T extends HomeAssignment>(
  items: ComingUpItem<T>[]
): { date: string; assignment: T } | null {
  for (const item of items) {
    if (item.type === 'assignment' && item.date !== null) {
      return { date: item.date, assignment: item.assignment }
    }
  }
  return null
}
