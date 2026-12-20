/** How quickly an issue of each priority should be fixed, and whether it is late. */

export type IssuePriority = 'low' | 'medium' | 'high' | 'emergency'

export const PRIORITY_ORDER: IssuePriority[] = ['emergency', 'high', 'medium', 'low']

/** Days allowed from the report to the fix. Emergency means the same day. */
export const FIX_WITHIN_DAYS: Record<IssuePriority, number> = {
  emergency: 0,
  high: 3,
  medium: 14,
  low: 60,
}

export const FIX_WITHIN_TEXT: Record<IssuePriority, string> = {
  emergency: 'Fix right away',
  high: 'Fix within 3 days',
  medium: 'Fix within 2 weeks',
  low: 'Fix within 2 months',
}

const DAY_MS = 24 * 60 * 60 * 1000

/** Local midnight of the given moment. */
function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

/**
 * The target for an open issue, by local calendar day: the date it should be
 * fixed by and how many days late it is (0 when it is still on time).
 * Returns null for a priority we do not know.
 */
export function fixTarget(
  priority: string,
  reportedAt: string | Date,
  now: Date = new Date()
): { fixBy: Date; daysLate: number } | null {
  if (!(priority in FIX_WITHIN_DAYS)) return null
  const reported = startOfDay(new Date(reportedAt))
  if (Number.isNaN(reported.getTime())) return null
  const fixBy = new Date(
    reported.getFullYear(),
    reported.getMonth(),
    reported.getDate() + FIX_WITHIN_DAYS[priority as IssuePriority]
  )
  const daysLate = Math.max(0, Math.round((startOfDay(now).getTime() - fixBy.getTime()) / DAY_MS))
  return { fixBy, daysLate }
}
