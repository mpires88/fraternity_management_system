'use client'

import { useOrg, useViewerTimeZone } from '@/lib/context/org-context'
import { dualDeadlineText, dualTimeText, formatInZone } from '@/lib/utils/dates'

const DAY = { month: 'short', day: 'numeric' } as const
const WEEKDAY_DAY = { weekday: 'short', month: 'short', day: 'numeric' } as const

/**
 * A date-only deadline: "Dec 17" on the chapter's clock,
 * "Dec 17, 8:59 PM your time (11:59 PM ET)" off it (Phase 19).
 */
export function DeadlineText({ iso }: { iso: string }) {
  const { chapterTimeZone } = useOrg()
  const viewerZone = useViewerTimeZone()
  return <>{dualDeadlineText(iso, viewerZone, chapterTimeZone, DAY)}</>
}

/** A timed instant: "Thu, Dec 17, 4:00 PM your time (7:00 PM ET)". */
export function EventTimeText({ iso, weekday = false }: { iso: string; weekday?: boolean }) {
  const { chapterTimeZone } = useOrg()
  const viewerZone = useViewerTimeZone()
  return <>{dualTimeText(iso, viewerZone, chapterTimeZone, weekday ? WEEKDAY_DAY : DAY)}</>
}

/** A chapter calendar day (an event date stored as 00:00 chapter time): "Dec 17". */
export function ChapterDayText({ iso }: { iso: string }) {
  const { chapterTimeZone } = useOrg()
  return <>{formatInZone(iso, chapterTimeZone, DAY)}</>
}
