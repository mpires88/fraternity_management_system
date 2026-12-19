import type { DbClient, MutationResult } from '@/dal/types'
import { dateInTimeZone } from '@/lib/utils/dates'

// ── Types ──────────────────────────────────────────────────────────────────

export type RolloverStep = {
  key: string
  label: string
  description: string
  done: boolean
  /** Manual steps (elections) have no computed state — the UI renders a
   * check-off instead. Nothing is persisted (the wizard is stateless). */
  manual?: boolean
  href: string | null
}

export type RolloverStatus = {
  currentTerm: { id: string; name: string } | null
  nextTerm: { id: string; name: string } | null
  previousTerm: { id: string; name: string } | null
  steps: RolloverStep[]
}

export type PositionTurnoverEntry = {
  position_id: string
  person_id: string
  is_acting?: boolean
}

async function countRows(
  query: PromiseLike<{ count: number | null; error: { message: string } | null }>,
  what: string
): Promise<number> {
  const { count, error } = await query
  // A failed probe must surface — defaulting a done-check on error once
  // rendered a destructive step as already complete
  if (error) throw new Error(`Failed to check ${what}: ${error.message}`)
  return count ?? 0
}

// ── Rollover status (stateless — computed from data) ───────────────────────

/**
 * The checklist survives activation: before it, the rollover target is the
 * next UPCOMING term and the purge target is the still-active old term;
 * after it, the target is the newly ACTIVE term and the purge target is the
 * just-COMPLETED previous term. ('draft' is not a term status — terms are
 * upcoming/active/completed.)
 */
export async function getRolloverStatusDal(
  supabase: DbClient,
  groupId: string
): Promise<RolloverStatus> {
  const { data: terms, error: termsError } = await supabase
    .from('terms')
    .select('id, name, status, starts_on')
    .eq('group_id', groupId)
    .order('starts_on', { ascending: true })
  if (termsError) throw new Error(`Failed to load terms: ${termsError.message}`)

  const allTerms = terms ?? []
  const currentTerm = allTerms.find((t) => t.status === 'active') ?? null
  const nextTerm = allTerms.find((t) => t.status === 'upcoming') ?? null
  const completed = allTerms.filter((t) => t.status === 'completed')
  const previousTerm = completed.length > 0 ? completed[completed.length - 1] : null

  // The term the rollover is filling; the term whose recruitment data gets
  // purged
  const targetTerm = nextTerm ?? currentTerm
  const purgeTerm = nextTerm ? currentTerm : previousTerm

  let holdersForTarget = 0
  let openHoldersElsewhere = 0
  let hasClonedRequirements = false
  let hasBudget = false
  let feedbackCount = 0

  if (targetTerm) {
    holdersForTarget = await countRows(
      supabase
        .from('position_assignments')
        .select('id', { count: 'exact', head: true })
        .eq('group_id', groupId)
        .eq('term_id', targetTerm.id)
        .is('term_end', null),
      'target-term holders'
    )
    const openTotal = await countRows(
      supabase
        .from('position_assignments')
        .select('id', { count: 'exact', head: true })
        .eq('group_id', groupId)
        .is('term_end', null),
      'open holders'
    )
    openHoldersElsewhere = Math.max(0, openTotal - holdersForTarget)

    hasClonedRequirements =
      (await countRows(
        supabase
          .from('requirements')
          .select('id', { count: 'exact', head: true })
          .eq('group_id', groupId)
          .eq('term_id', targetTerm.id),
        'cloned requirements'
      )) > 0

    hasBudget =
      (await countRows(
        supabase
          .from('budgets')
          .select('id', { count: 'exact', head: true })
          .eq('group_id', groupId)
          .eq('term_id', targetTerm.id)
          .neq('status', 'archived'),
        'next-term budget'
      )) > 0
  }

  if (purgeTerm) {
    // ALL feedback across ALL of the term's prospects — sampling one
    // prospect previously produced a false "already clean"
    feedbackCount = await countRows(
      supabase
        .from('prospect_feedback')
        .select('id, prospects!inner(id)', { count: 'exact', head: true })
        .eq('prospects.group_id', groupId)
        .eq('prospects.term_id', purgeTerm.id),
      'recruitment feedback'
    )
  }

  const activated = !nextTerm && !!currentTerm && !!previousTerm

  const steps: RolloverStep[] = [
    {
      key: 'elections',
      label: 'Officer elections held',
      description:
        'Run the officer elections (a poll per office works well), then check this off. This is a manual check — nothing is stored.',
      done: false,
      manual: true,
      href: '/polls',
    },
    {
      key: 'next_term',
      label: 'Create the next term',
      description: nextTerm
        ? `"${nextTerm.name}" is ready (upcoming).`
        : activated
          ? 'Done — the new term has been created and activated.'
          : 'Create the upcoming term in the Terms tab above before proceeding.',
      done: !!nextTerm || activated,
      href: null,
    },
    {
      key: 'position_turnover',
      label: 'Position turnover',
      description:
        holdersForTarget > 0
          ? `${holdersForTarget} position holder${holdersForTarget !== 1 ? 's' : ''} assigned for ${targetTerm?.name ?? 'the new term'}.`
          : openHoldersElsewhere > 0
            ? 'End the outgoing officers’ assignments and appoint the incoming ones below.'
            : 'No current position holders to turn over — assign the new term’s officers below.',
      done: holdersForTarget > 0 && openHoldersElsewhere === 0,
      href: null,
    },
    {
      key: 'activate_term',
      label: 'Activate the next term',
      description: activated
        ? `"${currentTerm?.name}" is now the active term.`
        : nextTerm
          ? `When the steps above are finished, activate "${nextTerm.name}" in the Terms tab — this completes the old term.`
          : 'Create the upcoming term first.',
      done: activated,
      href: null,
    },
    {
      key: 'clone_requirements',
      label: 'Clone requirements',
      description: hasClonedRequirements
        ? `Requirements exist for ${targetTerm?.name ?? 'the new term'}.`
        : 'Use “Clone from previous term” on the Requirements page.',
      done: hasClonedRequirements,
      href: '/requirements',
    },
    {
      key: 'purge_feedback',
      label: 'Purge recruitment feedback',
      description:
        feedbackCount > 0
          ? `${feedbackCount} feedback entr${feedbackCount !== 1 ? 'ies' : 'y'} from ${purgeTerm?.name ?? 'the old term'} still need purging (Recruitment page).`
          : purgeTerm
            ? `No recruitment feedback remains for ${purgeTerm.name}.`
            : 'No previous term with recruitment data.',
      done: feedbackCount === 0,
      href: '/recruitment',
    },
    {
      key: 'open_budget',
      label: 'Open the budget cycle',
      description: hasBudget
        ? `A budget exists for ${targetTerm?.name ?? 'the new term'}.`
        : `Create ${targetTerm ? `the ${targetTerm.name}` : 'the new term’s'} budget to start the proposal cycle.`,
      done: hasBudget,
      href: '/budget',
    },
  ]

  return {
    currentTerm: currentTerm ? { id: currentTerm.id, name: currentTerm.name } : null,
    nextTerm: nextTerm ? { id: nextTerm.id, name: nextTerm.name } : null,
    previousTerm: previousTerm ? { id: previousTerm.id, name: previousTerm.name } : null,
    steps,
  }
}

// ── Position turnover ──────────────────────────────────────────────────────

/**
 * Idempotent and insert-first: new holders are created before anything is
 * ended, so a mid-way failure never leaves the group officerless. Holders
 * that already exist for the term are skipped, and only assignments NOT
 * belonging to the target term are ended — a double run (or two admins
 * racing) cannot end the rows it just created.
 */
export async function turnoverPositionsDal(
  supabase: DbClient,
  groupId: string,
  nextTermId: string,
  assignedBy: string,
  newHolders: PositionTurnoverEntry[],
  /** `today` in chapter time, and the first day outgoing officers are WITHOUT
   * access (today + the handover period; equal to `today` for no handover). */
  dates: { today: string; outgoingEndsOn: string } = {
    today: dateInTimeZone(),
    outgoingEndsOn: dateInTimeZone(),
  }
): Promise<MutationResult<{ created: number; skipped: number; ended: number }>> {
  const { today, outgoingEndsOn } = dates

  const { data: existing, error: existingErr } = await supabase
    .from('position_assignments')
    .select('position_id, person_id')
    .eq('group_id', groupId)
    .eq('term_id', nextTermId)
    .is('term_end', null)
  if (existingErr) return { success: false, error: existingErr.message }

  const existingKeys = new Set((existing ?? []).map((e) => `${e.position_id}:${e.person_id}`))
  const toInsert = newHolders.filter((h) => !existingKeys.has(`${h.position_id}:${h.person_id}`))

  if (toInsert.length > 0) {
    const rows = toInsert.map((h) => ({
      group_id: groupId,
      position_id: h.position_id,
      person_id: h.person_id,
      term_id: nextTermId,
      term_start: today,
      is_acting: h.is_acting ?? false,
      assigned_by: assignedBy,
    }))
    const { data: inserted, error: insertErr } = await supabase
      .from('position_assignments')
      .insert(rows)
      .select('id')
    if (insertErr) return { success: false, error: insertErr.message }
    if (!inserted?.length)
      return { success: false, error: 'No assignments were created — not yours to manage' }
  }

  // End every open assignment that is not part of the new term — on
  // `outgoingEndsOn`, so outgoing officers overlap with the new ones. Two passes
  // because .neq() does not match NULL term_id rows (legacy assignments).
  const { data: endedA, error: endErrA } = await supabase
    .from('position_assignments')
    .update({ term_end: outgoingEndsOn })
    .eq('group_id', groupId)
    .is('term_end', null)
    .neq('term_id', nextTermId)
    .select('id')
  if (endErrA) return { success: false, error: endErrA.message }

  const { data: endedB, error: endErrB } = await supabase
    .from('position_assignments')
    .update({ term_end: outgoingEndsOn })
    .eq('group_id', groupId)
    .is('term_end', null)
    .is('term_id', null)
    .select('id')
  if (endErrB) return { success: false, error: endErrB.message }

  return {
    success: true,
    data: {
      created: toInsert.length,
      skipped: newHolders.length - toInsert.length,
      ended: (endedA?.length ?? 0) + (endedB?.length ?? 0),
    },
  }
}
