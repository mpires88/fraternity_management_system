/**
 * Attendance-rate requirements (Phase 20.8b): "attend at least N% of
 * events". Pure: the database does the counting (migration 20261221000015).
 * N is the requirement's `quota_target`; an assignment's `progress` is the
 * member's rate so far.
 */

export type RateEventStatus = 'present' | 'excused' | 'absent'

export type RateCounts = {
  /** Events that have happened, excused absences left out. */
  counted: number
  attended: number
  excused: number
  percent: number
}

export type RateDetail = RateCounts & {
  target: number
  /** Newest first. */
  events: { id: string; title: string; starts_at: string; status: RateEventStatus }[]
}

export type RateSummaryRow = RateCounts & { assignment_id: string; person_id: string }

/** "At least 75% of Chapter meeting events" / "… of events where attendance is taken". */
export function rateRuleLabel(target: number | null, categoryName: string | null): string {
  const share = `At least ${target ?? 0}%`
  return categoryName
    ? `${share} of ${categoryName} events`
    : `${share} of events where attendance is taken`
}

/** Under a member's row: "82% so far · you need 75%". */
export function rateProgressLine(percent: number, target: number | null): string {
  return `${Math.round(percent)}% so far · you need ${target ?? 0}%`
}

/** "7 of 9 events · 77%", with excused absences mentioned when there are any. */
export function rateCountsLine(c: RateCounts): string {
  if (c.counted === 0) {
    return c.excused > 0 ? `No events counted yet · ${c.excused} excused` : 'No events counted yet'
  }
  const base = `${c.attended} of ${c.counted} ${c.counted === 1 ? 'event' : 'events'} · ${c.percent}%`
  return c.excused > 0 ? `${base} · ${c.excused} excused` : base
}

/** Is the member at or above the mark right now. */
export function rateOnTrack(percent: number, target: number | null): boolean {
  return percent >= (target ?? 0)
}

export const RATE_EVENT_LABELS: Record<RateEventStatus, string> = {
  present: 'Present',
  excused: 'Excused',
  absent: 'Missed',
}

/**
 * How many of the next events a member below the mark must attend in a row
 * to reach it; 0 when they are there already, null when it takes more than
 * `limit` (shown as "more than …").
 */
export function eventsNeeded(c: RateCounts, target: number, limit = 50): number | null {
  for (let n = 0; n <= limit; n++) {
    const counted = c.counted + n
    const percent = counted === 0 ? 100 : Math.floor((100 * (c.attended + n)) / counted)
    if (percent >= target) return n
  }
  return null
}
