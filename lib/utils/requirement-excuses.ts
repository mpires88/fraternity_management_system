/**
 * Phase 20.2 "Excuses": an admin or the chair excuses someone from one
 * requirement with a recorded reason, and a member can ask for that.
 * Pure helpers shared by the screens and the actions.
 */

export const EXCUSE_REASON_MIN = 3
export const EXCUSE_REASON_MAX = 1000

export type ExcuseRequestStatus = 'pending' | 'granted' | 'declined' | 'withdrawn'

/** A member's request to be excused, as the member sees it. */
export type MyExcuseRequest = {
  id: string
  assignment_id: string
  status: ExcuseRequestStatus
  reason: string
  decision_note: string | null
  decided_by_name: string | null
  created_at: string
}

/** A reason is usable once trimmed text is long enough to say something. */
export function isUsableReason(text: string): boolean {
  const length = text.trim().length
  return length >= EXCUSE_REASON_MIN && length <= EXCUSE_REASON_MAX
}

/** The newest request per assignment; older ones are history. */
export function latestExcuseByAssignment(
  requests: MyExcuseRequest[]
): Record<string, MyExcuseRequest> {
  const latest: Record<string, MyExcuseRequest> = {}
  for (const request of requests) {
    const seen = latest[request.assignment_id]
    if (!seen || request.created_at > seen.created_at) latest[request.assignment_id] = request
  }
  return latest
}

/** A member can ask while the requirement is still open and nothing is waiting. */
export function canAskForExcuse(assignmentStatus: string, latest: MyExcuseRequest | undefined) {
  if (assignmentStatus === 'complete' || assignmentStatus === 'waived') return false
  return latest?.status !== 'pending'
}

/** "Excused by Ben Ortiz: studying abroad" — who and why, wherever progress shows. */
export function excusedLine(byName: string | null, reason: string | null): string {
  const who = byName ? `Excused by ${byName}` : 'Excused'
  const why = reason?.trim()
  return why ? `${who}: ${why}` : who
}

/** What a member reads about their latest request, or null when there is nothing to say. */
export function excuseRequestLine(latest: MyExcuseRequest | undefined): string | null {
  if (!latest) return null
  if (latest.status === 'pending') return 'You asked to be excused. Waiting for an answer.'
  if (latest.status === 'declined') {
    const who = latest.decided_by_name ? ` by ${latest.decided_by_name}` : ''
    const note = latest.decision_note?.trim()
    return note
      ? `Your request to be excused was declined${who}: ${note}`
      : `Your request to be excused was declined${who}.`
  }
  return null
}
