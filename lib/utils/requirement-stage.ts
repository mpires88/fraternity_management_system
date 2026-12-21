/**
 * Draft -> published -> locked (Phase 20.5a). Pure rules, mirrored by the
 * database (`guard_requirement_write` / `guard_requirement_publish`,
 * migration 20261221000007): keep the two in step. The database is the
 * boundary; this module exists so screens and actions can explain a refusal
 * before it happens.
 *
 *   draft      members do not see it, nobody is assigned, anything can change
 *   published  for FIX_WINDOW_HOURS an admin can still correct it (not its
 *              kind, term or who it is for); then locked: it can be made
 *              easier, never harder; in a strict program only the wording
 */

export type RequirementStage = 'draft' | 'published'

/** The part of a requirement the lock is about. */
export type LockedRules = {
  due_at: string | null
  occurs_at: string | null
  amount_cents: number | null
  quota_target: number | null
  requires_verification: boolean
}

export const HARDER_NEEDS_APPROVAL =
  'This requirement is published: it can be made easier, but making it harder needs approval'
export const STRICT_ONLY_WORDING =
  'This is part of a strict program: once published, only its wording can change'

const time = (iso: string | null) => (iso ? new Date(iso).getTime() : null)

/** A date that is newly set, or moved earlier, is harder. */
function dateIsHarder(before: string | null, after: string | null): boolean {
  const a = time(after)
  if (a === null) return false
  const b = time(before)
  return b === null || a < b
}

/** A number that is newly set, or raised, is harder. */
function numberIsHarder(before: number | null, after: number | null): boolean {
  if (after === null) return false
  return before === null || after > before
}

/** What in `after` would make a published requirement harder, in plain words. */
export function harderChanges(before: LockedRules, after: LockedRules): string[] {
  const out: string[] = []
  if (dateIsHarder(before.due_at, after.due_at)) out.push('an earlier due date')
  if (dateIsHarder(before.occurs_at, after.occurs_at)) out.push('an earlier event date')
  if (numberIsHarder(before.amount_cents, after.amount_cents)) out.push('a higher amount')
  if (numberIsHarder(before.quota_target, after.quota_target)) out.push('a higher target')
  if (after.requires_verification && !before.requires_verification) {
    out.push('officer confirmation switched on')
  }
  return out
}

function rulesDiffer(before: LockedRules, after: LockedRules): boolean {
  return (
    time(before.due_at) !== time(after.due_at) ||
    time(before.occurs_at) !== time(after.occurs_at) ||
    before.amount_cents !== after.amount_cents ||
    before.quota_target !== after.quota_target ||
    before.requires_verification !== after.requires_verification
  )
}

/**
 * Why an edit to a PUBLISHED requirement would be refused, or null when it
 * is fine. Not for drafts: anything goes there.
 */
export function lockedChangeProblem(
  before: LockedRules,
  after: LockedRules,
  strict: boolean
): string | null {
  if (strict) return rulesDiffer(before, after) ? `${STRICT_ONLY_WORDING}.` : null
  const harder = harderChanges(before, after)
  if (harder.length === 0) return null
  return `${HARDER_NEEDS_APPROVAL} (${harder.join(', ')}).`
}

/** Mirrors `requirement_fix_window()` (migration 20261221000008). */
export const FIX_WINDOW_HOURS = 48
const FIX_WINDOW_MS = FIX_WINDOW_HOURS * 60 * 60 * 1000

/** When the fix window of something published at `publishedAt` closes. */
export function fixWindowEnds(publishedAt: string | null): Date | null {
  return publishedAt ? new Date(new Date(publishedAt).getTime() + FIX_WINDOW_MS) : null
}

/** Still inside the fix window: an admin can correct it. */
export function inFixWindow(publishedAt: string | null, now: Date): boolean {
  const ends = fixWindowEnds(publishedAt)
  return ends !== null && now.getTime() < ends.getTime()
}

/**
 * Publishing once something else in the term is past its fix window is a
 * late addition and needs a reason. Before that it is still the same set
 * being put together.
 */
export function needsLateReason(publishedAts: (string | null)[], now: Date): boolean {
  return publishedAts.some((at) => at !== null && !inFixWindow(at, now))
}

export const LATE_REASON_MIN = 3
export const LATE_REASON_MAX = 500
