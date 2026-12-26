/**
 * The semester report (Phase 26.5): one term of a group in totals. The
 * numbers come from `get_term_report`; this file only shapes them. Pure.
 */

export type ReportRequirement = {
  id: string
  title: string
  kind: string
  quota_unit: string | null
  quota_target: number | null
  assigned: number
  finished: number
  excused: number
  unfinished: number
  /** total logged against a quota requirement, in its own unit */
  logged: number
}

export type ReportEvents = {
  category: string
  events: number
  with_attendance: number
  present_total: number
}

export type TermReport = {
  term: { id: string; name: string; starts_on: string; ends_on: string }
  /** the day the roster is read: the term's last day, or today while it runs */
  members_as_of: string
  /** false for a term that ended before the roster started being recorded */
  members_known: boolean
  /** current members on that day, by standing; alumni are not counted */
  members: { status: string; count: number }[]
  /** how many people had requirements that term: shown when the roster is not known */
  members_with_requirements: number
  officers: { title: string; names: string[] }[]
  requirements: ReportRequirement[]
  events: ReportEvents[]
  money: {
    budget_cents: number
    has_budget: boolean
    spent_cents: number
    waiting_cents: number
    requests: number
  }
  review: { opened: number; still_open: number }
  awards: { name: string; source: string; year: number; recipient: string | null }[]
}

/** Whole percent, or null when there is nothing to divide by. */
export function percent(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 100) : null
}

/** Share of assigned obligations that are settled: finished or excused. */
export function settledPercent(r: Pick<ReportRequirement, 'assigned' | 'finished' | 'excused'>) {
  return percent(r.finished + r.excused, r.assigned)
}

export function requirementTotals(list: ReportRequirement[]) {
  const t = { assigned: 0, finished: 0, excused: 0, unfinished: 0 }
  for (const r of list) {
    t.assigned += r.assigned
    t.finished += r.finished
    t.excused += r.excused
    t.unfinished += r.unfinished
  }
  return t
}

/** What was logged against quota requirements, summed per unit ("hours", "interviews"). */
export function loggedByUnit(list: ReportRequirement[]): { unit: string; total: number }[] {
  const units = new Map<string, number>()
  for (const r of list) {
    if (r.kind !== 'quota') continue
    const unit = r.quota_unit?.trim().toLowerCase() || 'entries'
    units.set(unit, (units.get(unit) ?? 0) + Number(r.logged))
  }
  return [...units.entries()]
    .map(([unit, total]) => ({ unit, total: Math.round(total * 100) / 100 }))
    .sort((a, b) => b.total - a.total)
}

/** Average number present at the events where attendance was taken. */
export function averagePresent(e: Pick<ReportEvents, 'with_attendance' | 'present_total'>) {
  return e.with_attendance > 0 ? Math.round(e.present_total / e.with_attendance) : null
}

export function memberTotal(members: TermReport['members']): number {
  return members.reduce((n, m) => n + m.count, 0)
}

/** Cents as "$1,234.50". */
export function dollars(cents: number): string {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}

/** The term to open by default: the one running today, else the most recent started. */
export function defaultReportTerm<T extends { id: string; starts_on: string; ends_on: string }>(
  terms: T[],
  today: string
): T | null {
  const started = terms
    .filter((t) => t.starts_on <= today)
    .sort((a, b) => (a.starts_on < b.starts_on ? 1 : -1))
  return started.find((t) => t.ends_on >= today) ?? started[0] ?? terms[0] ?? null
}
