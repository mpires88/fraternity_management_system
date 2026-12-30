/**
 * Campus involvement (Phase 26.1): the organizations a member belongs to
 * outside the chapter, with or without a position, and the months. Pure.
 */

export type CampusActivity = {
  id: string
  organization: string
  /** the position held; null = a member with no position */
  role: string | null
  /** first day of the starting month, YYYY-MM-DD */
  started_on: string
  /** first day of the last month; null = still involved */
  ended_on: string | null
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

/** "2024-09-01" → "Sep 2024". Reads the text, so no time zone can shift the month. */
export function monthLabel(date: string): string {
  const [y, m] = date.split('-')
  return `${MONTHS[Number(m) - 1] ?? ''} ${y}`.trim()
}

/** "Sep 2024 – May 2026", "Sep 2025 – now", or one month alone. */
export function activityRange(a: Pick<CampusActivity, 'started_on' | 'ended_on'>): string {
  const start = monthLabel(a.started_on)
  if (!a.ended_on) return `${start} – now`
  const end = monthLabel(a.ended_on)
  return end === start ? start : `${start} – ${end}`
}

/** A month and year as the stored date (first of the month). */
export function monthDate(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}-01`
}

/** Splits a stored date back into the form's year and month. */
export function monthParts(date: string): { year: number; month: number } {
  const [y, m] = date.split('-')
  return { year: Number(y), month: Number(m) }
}

export const isLeadership = (a: Pick<CampusActivity, 'role'>) => Boolean(a.role?.trim())

/** Current ones first, then the most recently ended; ties by latest start. */
export function sortActivities<T extends Pick<CampusActivity, 'started_on' | 'ended_on'>>(
  list: T[]
): T[] {
  return [...list].sort((a, b) => {
    if (!a.ended_on !== !b.ended_on) return a.ended_on ? 1 : -1
    if (a.ended_on && b.ended_on && a.ended_on !== b.ended_on)
      return a.ended_on < b.ended_on ? 1 : -1
    return a.started_on < b.started_on ? 1 : a.started_on > b.started_on ? -1 : 0
  })
}

/** Why an entry cannot be saved, or null. `today` is YYYY-MM-DD in the user's zone. */
export function activityProblem(
  a: { organization: string; started_on: string; ended_on: string | null },
  today: string
): string | null {
  if (!a.organization.trim()) return 'Enter the organization.'
  if (a.started_on > today) return 'The start cannot be in the future.'
  if (a.ended_on && a.ended_on < a.started_on) return 'The end cannot be before the start.'
  if (a.ended_on && a.ended_on > today)
    return 'The end cannot be in the future. Leave it as still involved.'
  return null
}
