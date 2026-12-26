/**
 * What an overdue subscription payment does to a group (Phase 28.3).
 * Pure: the stage itself is decided in the database (`group_lapse`); this
 * file is the wording and the rules for what stays open.
 */

export const LAPSE_STAGES = ['ok', 'warning', 'read_only', 'locked'] as const
export type LapseStage = (typeof LAPSE_STAGES)[number]

export type Lapse = {
  stage: LapseStage
  past_due_since: string | null
  read_only_on: string | null
  locks_on: string | null
}

export const NO_LAPSE: Lapse = {
  stage: 'ok',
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

export const CHANGES_BLOCKED_MESSAGE =
  "This group's subscription payment is overdue, so nothing can be added or changed until an admin updates billing."

export const EMERGENCY_ONLY_MESSAGE =
  "This group's subscription payment is overdue. Only an emergency can be reported until an admin updates billing."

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
    // members are not shown the warning; it is the admins' to fix
    if (!isAdmin) return null
    return `A subscription payment is overdue.${dates.readOnlyOn ? ` From ${dates.readOnlyOn} nothing can be added or changed.` : ''} ${fix}`
  }
  if (lapse.stage === 'read_only') {
    return `A subscription payment is overdue, so nothing can be added or changed.${dates.locksOn ? ` From ${dates.locksOn} this group is locked.` : ''} ${fix}`
  }
  if (lapse.stage === 'locked') {
    return `This group is locked because a subscription payment is overdue. ${fix}`
  }
  return null
}
