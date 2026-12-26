/**
 * What an overdue subscription payment does to a group (Phase 28.3).
 * Pure: the stage itself is decided in the database (`group_lapse`); this
 * file is the wording and the rules for what stays open.
 */

export const LAPSE_STAGES = ['ok', 'warning', 'read_only', 'locked'] as const
export type LapseStage = (typeof LAPSE_STAGES)[number]

export type LapseReason = 'overdue' | 'cancelled'

export type Lapse = {
  stage: LapseStage
  /** why: a payment is overdue, or the subscription was cancelled */
  reason: LapseReason
  past_due_since: string | null
  read_only_on: string | null
  locks_on: string | null
}

export const NO_LAPSE: Lapse = {
  stage: 'ok',
  reason: 'overdue',
  past_due_since: null,
  read_only_on: null,
  locks_on: null,
}

/** Reads the database's answer; anything unexpected counts as no lapse, so a fault never locks a group. */
export function parseLapse(raw: unknown): Lapse {
  if (!raw || typeof raw !== 'object') return NO_LAPSE
  const r = raw as Record<string, unknown>
  const stage = LAPSE_STAGES.find((s) => s === r.stage)
  if (!stage || stage === 'ok') return NO_LAPSE
  const day = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)
  return {
    stage,
    reason: r.reason === 'cancelled' ? 'cancelled' : 'overdue',
    past_due_since: day(r.past_due_since),
    read_only_on: day(r.read_only_on),
    locks_on: day(r.locks_on),
  }
}

/** True when nothing may be added or changed in the group. */
export function blocksChanges(stage: LapseStage): boolean {
  return stage === 'read_only' || stage === 'locked'
}

/**
 * While a group is locked, which of its pages still open. `rest` is the
 * address after the group ("issues", "admin", "members/123").
 * Everyone keeps Issues, so an emergency can still be reported; admins
 * keep Settings, which is where billing is fixed.
 */
export function openWhileLocked(rest: string, isAdmin: boolean): boolean {
  const first = rest.split('/').filter(Boolean)[0] ?? ''
  if (first === 'issues') return true
  return isAdmin && first === 'admin'
}

/** Why a change was refused. */
export function changesBlockedMessage(reason: LapseReason): string {
  return reason === 'cancelled'
    ? "This group's subscription was cancelled, so nothing can be added or changed."
    : "This group's subscription payment is overdue, so nothing can be added or changed until an admin updates billing."
}

/** Why an issue that is not an emergency was refused. */
export function emergencyOnlyMessage(reason: LapseReason): string {
  return reason === 'cancelled'
    ? "This group's subscription was cancelled. Only an emergency can be reported."
    : "This group's subscription payment is overdue. Only an emergency can be reported until an admin updates billing."
}

/** How a locked group gets going again, for the locked page. */
export function lockedExplanation(
  reason: LapseReason,
  isAdmin: boolean,
  productName: string
): string {
  if (reason === 'cancelled') {
    return isAdmin
      ? `The subscription was cancelled. Get in touch with ${productName} to start it again. Nothing has been deleted.`
      : `The subscription was cancelled. An admin of this group can get in touch with ${productName} to start it again. Nothing has been deleted.`
  }
  return isAdmin
    ? 'A subscription payment is overdue. Everything comes back as soon as billing is updated. Nothing has been deleted.'
    : 'A subscription payment is overdue. An admin of this group needs to update billing. Everything comes back as soon as they do; nothing has been deleted.'
}

/** The line shown across the top of the group's pages. Dates are already formatted. */
export function lapseBanner(
  lapse: Lapse,
  isAdmin: boolean,
  dates: { readOnlyOn: string | null; locksOn: string | null }
): string | null {
  const fix = isAdmin
    ? 'Update billing in Settings, under Subscription.'
    : 'An admin of this group needs to update billing.'
  if (lapse.stage === 'warning') {
    if (lapse.reason === 'cancelled') {
      if (!isAdmin) return null
      return `The subscription was cancelled.${dates.locksOn ? ` From ${dates.locksOn} this group is locked.` : ''}`
    }
    // members are not shown the warning; it is the admins' to fix
    if (!isAdmin) return null
    return `A subscription payment is overdue.${dates.readOnlyOn ? ` From ${dates.readOnlyOn} nothing can be added or changed.` : ''} ${fix}`
  }
  if (lapse.stage === 'read_only') {
    return `A subscription payment is overdue, so nothing can be added or changed.${dates.locksOn ? ` From ${dates.locksOn} this group is locked.` : ''} ${fix}`
  }
  if (lapse.stage === 'locked') {
    if (lapse.reason === 'cancelled')
      return 'This group is locked because its subscription was cancelled.'
    return `This group is locked because a subscription payment is overdue. ${fix}`
  }
  return null
}
