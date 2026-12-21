import type { SupabaseClient } from '@supabase/supabase-js'
import {
  notifyReviewCaseOpened,
  notifyReviewDecided,
  notifyReviewReferred,
} from '@/dal/notification-triggers'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import type { ReviewCase, ReviewList } from '@/lib/utils/review'
import type { DecideReviewCaseInput } from '@/lib/validations/review'

/*
 * Phase 20.10: the review committee. Everything here goes through the
 * functions of migration 20261221000016, which are not in the generated
 * types until `npm run types:db` is re-run.
 */
const untyped = (supabase: DbClient) => supabase as unknown as SupabaseClient

/** The database's own wording is written for people: pass it on. */
function refusal(error: { message: string }): UserFacingError {
  return new UserFacingError(error.message)
}

type ReferredRow = { case_id: string; group_id: string; person_id: string; reopened: boolean }

/** The committee, without one person (the member a case is about). */
export async function getReviewCommitteePersonIdsDal(
  supabase: DbClient,
  groupId: string,
  except?: string
): Promise<string[]> {
  const { data } = await untyped(supabase).rpc('get_review_committee_person_ids', {
    p_group_id: groupId,
    p_except: except ?? null,
  })
  return ((data as string[] | null) ?? []).filter(Boolean)
}

async function committeeName(supabase: DbClient, groupId: string): Promise<string> {
  const { data } = await untyped(supabase).rpc('get_my_review_cases', { p_group_id: groupId })
  return (data as { committee_name: string | null } | null)?.committee_name ?? 'review committee'
}

/**
 * Refer what is overdue past the grace period, bring back cases whose date
 * ran out, close the ones with nothing left — then tell the members referred
 * and the committee. Safe to call on every page load: it does nothing when
 * nothing changed. `groupId` null = every group (service role only).
 */
export async function runReviewReferralsDal(
  supabase: DbClient,
  groupId: string | null
): Promise<number> {
  const { data, error } = await untyped(supabase).rpc('refer_overdue_requirements', {
    p_group_id: groupId,
  })
  const rows = (error ? [] : ((data as ReferredRow[] | null) ?? [])) as ReferredRow[]
  if (rows.length === 0) return 0

  const byGroup = new Map<string, ReferredRow[]>()
  for (const row of rows) byGroup.set(row.group_id, [...(byGroup.get(row.group_id) ?? []), row])
  for (const [group, list] of byGroup) {
    const [name, committee] = await Promise.all([
      committeeName(supabase, group),
      getReviewCommitteePersonIdsDal(supabase, group),
    ])
    await Promise.all([
      // A case that came back was already announced to the member.
      ...list
        .filter((row) => !row.reopened)
        .map((row) => notifyReviewReferred(supabase, group, row.person_id, name, '/requirements')),
      // A committee member is not told about their own case.
      notifyReviewCaseOpened(
        supabase,
        group,
        list.length,
        '/requirements/review',
        committee.filter((id) => list.some((row) => row.person_id !== id))
      ),
    ])
  }
  return rows.length
}

/** The committee's and the admins' list; null for anyone else. */
export async function getReviewCasesDal(
  supabase: DbClient,
  groupId: string
): Promise<ReviewList | null> {
  const { data } = await untyped(supabase).rpc('get_review_cases', { p_group_id: groupId })
  return (data as ReviewList | null) ?? null
}

/** The signed-in member's own cases in one group. */
export async function getMyReviewCasesDal(
  supabase: DbClient,
  groupId: string
): Promise<{ committee_name: string | null; cases: ReviewCase[] }> {
  const { data } = await untyped(supabase).rpc('get_my_review_cases', { p_group_id: groupId })
  return (
    (data as { committee_name: string | null; cases: ReviewCase[] } | null) ?? {
      committee_name: null,
      cases: [],
    }
  )
}

/** Which group a case belongs to, as far as the caller may see it. */
export async function getReviewCaseGroupDal(
  supabase: DbClient,
  caseId: string
): Promise<string | null> {
  const { data } = await untyped(supabase)
    .from('requirement_review_cases')
    .select('group_id')
    .eq('id', caseId)
    .maybeSingle()
  return (data as { group_id: string } | null)?.group_id ?? null
}

/** Record the committee's decision, then tell the member. */
export async function decideReviewCaseDal(
  supabase: DbClient,
  input: DecideReviewCaseInput
): Promise<void> {
  const { data, error } = await untyped(supabase).rpc('decide_review_case', {
    p_case_id: input.caseId,
    p_decision: input.decision,
    p_note: input.note,
    p_due_at: input.dueAt ?? null,
    p_follow_up_kind: input.followUpKind ?? null,
    p_follow_up_title: input.followUpTitle ?? null,
    p_follow_up_amount_cents: input.followUpAmountCents ?? null,
    p_status_id: input.statusId ?? null,
  })
  if (error) throw refusal(error)
  const result = data as { group_id: string; person_id: string } | null
  if (!result) throw new UserFacingError('The decision was not recorded. Please try again.')
  await notifyReviewDecided(
    supabase,
    result.group_id,
    result.person_id,
    await committeeName(supabase, result.group_id),
    '/requirements'
  )
}
