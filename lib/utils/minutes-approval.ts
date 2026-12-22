/**
 * Approval of the last minutes (Phase 21.5). Pure: no database access.
 */

export type ApprovalKind = 'approved' | 'corrected'

export type MinutesCorrection = {
  id: string
  body: string
  created_at: string
  /** made when the minutes were approved, as against found later */
  at_approval: boolean
  by_name: string | null
}

export type MinutesRef = { event_id: string; title: string; starts_at: string }

export type ApprovedHere = MinutesRef & { approval: ApprovalKind; corrections: string | null }

export type MinutesApproval = {
  approved_at: string | null
  approval: ApprovalKind | null
  /** the meeting at which these minutes were approved */
  approved_at_event: { id: string; title: string; starts_at: string } | null
  corrections: MinutesCorrection[]
  /** minutes of earlier meetings approved at this meeting */
  approved_here: ApprovedHere[]
  /** published minutes of earlier meetings still waiting; only for whoever writes this draft */
  to_approve: MinutesRef[]
}

export const MAX_CORRECTION = 2000

/** The tag beside the title of published minutes. */
export function approvalTag(a: MinutesApproval | null | undefined): {
  label: string
  approved: boolean
} {
  if (!a?.approved_at) return { label: 'Minutes not yet approved', approved: false }
  return {
    label: a.approval === 'corrected' ? 'Approved as corrected' : 'Approved',
    approved: true,
  }
}

/**
 * How an approval reads in the minutes of the meeting that gave it:
 * "The minutes of March 3 were approved as corrected: …"
 */
export function approvedHereLine(a: ApprovedHere, day: (iso: string) => string): string {
  const which = `The minutes of ${day(a.starts_at)}`
  if (a.approval === 'corrected') {
    const text = a.corrections?.trim()
    return text
      ? `${which} were approved as corrected: ${text}`
      : `${which} were approved as corrected.`
  }
  return `${which} were approved.`
}

/** What is wrong with a correction before it is saved, or null. */
export function correctionProblem(body: string): string | null {
  const text = body.trim()
  if (!text) return 'Write the correction'
  if (text.length > MAX_CORRECTION) return `Keep the correction to ${MAX_CORRECTION} characters`
  return null
}
