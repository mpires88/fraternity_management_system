/**
 * Members asking the presiding officer for time on a meeting's agenda
 * (Phase 21.3c). Pure: no database access.
 */

import type { AgendaSection } from './agenda'

export type AgendaRequestKind = 'report' | 'topic' | 'motion'
export type AgendaRequestStatus = 'pending' | 'accepted' | 'declined'

export type MyAgendaRequest = {
  id: string
  kind: AgendaRequestKind
  title: string
  note: string | null
  status: AgendaRequestStatus
  decline_reason: string | null
}

export type WaitingAgendaRequest = {
  id: string
  kind: AgendaRequestKind
  title: string
  note: string | null
  name: string
  created_at: string
}

export type AgendaRequests = {
  /** requests can still be made */
  open: boolean
  closes_at: string
  /** the viewer accepts and declines (presiding officer, admins) */
  can_decide: boolean
  mine: MyAgendaRequest[]
  /** only for those who decide */
  waiting: WaitingAgendaRequest[]
  /** agenda item id → who asked for it */
  requested_by: Record<string, string>
}

export const MAX_REQUEST_TITLE = 160
export const MAX_REQUEST_NOTE = 500
export const MAX_DECLINE_REASON = 500
export const DEFAULT_REQUEST_HOURS = 24

export const REQUEST_KINDS: { kind: AgendaRequestKind; label: string; hint: string }[] = [
  { kind: 'report', label: 'Give a report', hint: 'You have something to report to the group.' },
  { kind: 'topic', label: 'Discuss a matter', hint: 'You want the group to talk something over.' },
  { kind: 'motion', label: 'Make a motion', hint: 'You want the group to vote on something.' },
]

export function requestKindLabel(kind: AgendaRequestKind): string {
  return kind === 'report' ? 'Report' : kind === 'motion' ? 'Motion' : 'Discussion'
}

/** What is wrong with a request before it is sent, or null. */
export function requestProblem(title: string, note: string): string | null {
  const t = title.trim()
  if (!t) return 'Say what you need the time for'
  if (t.length > MAX_REQUEST_TITLE) return `Keep the title to ${MAX_REQUEST_TITLE} characters`
  if (note.trim().length > MAX_REQUEST_NOTE) {
    return `Keep the detail to ${MAX_REQUEST_NOTE} characters`
  }
  return null
}

/** "Requests close 24 hours before the meeting" */
export function requestHoursLabel(hours: number): string {
  if (hours <= 0) return 'Until the meeting starts'
  if (hours % 24 === 0) {
    const days = hours / 24
    return days === 1 ? '24 hours before' : `${days} days before`
  }
  return hours === 1 ? '1 hour before' : `${hours} hours before`
}

/**
 * The section a request most likely belongs in: reports with the reports,
 * anything else under new business, otherwise the last section that takes
 * items. Null when the agenda has no such section.
 */
export function suggestedSection(
  kind: AgendaRequestKind,
  sections: Pick<AgendaSection, 'id' | 'title' | 'kind'>[]
): string | null {
  const usable = sections.filter((s) => s.id && s.kind !== 'roll_call')
  const wanted = kind === 'report' ? /report/i : /new business/i
  const match = usable.find((s) => wanted.test(s.title)) ?? usable[usable.length - 1]
  return match?.id ?? null
}
