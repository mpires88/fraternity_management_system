import { getMyReviewCasesDal, getReviewCasesDal } from '@/dal/requirement-review'
import type { DbClient } from '@/dal/types'
import type { ReviewCase } from '@/lib/utils/review'
import {
  buildStanding,
  type StandingAssignment,
  type StandingTerm,
  type StandingTermInfo,
} from '@/lib/utils/standing'

type Row = {
  id: string
  status: string | null
  note: string | null
  requirements: { title: string; due_at: string | null; term_id: string; group_id: string } | null
}

/**
 * One member's standing in a group, term by term (Phase 26.4). RLS decides
 * what comes back: a member reads their own assignments and cases, an
 * admin reads everyone's in the group.
 */
export async function getMemberStandingDal(
  supabase: DbClient,
  groupId: string,
  personId: string,
  isSelf: boolean,
  today: string
): Promise<StandingTerm[]> {
  const [terms, assignments, cases] = await Promise.all([
    supabase.from('terms').select('id, name, starts_on, ends_on').eq('group_id', groupId),
    supabase
      .from('requirement_assignments')
      .select('id, status, note, requirements!inner(title, due_at, term_id, group_id)')
      .eq('person_id', personId)
      .eq('requirements.group_id', groupId)
      .is('voided_at', null),
    isSelf
      ? getMyReviewCasesDal(supabase, groupId).then((r) => r.cases)
      : getReviewCasesDal(supabase, groupId).then((r) =>
          (r?.cases ?? []).filter((c: ReviewCase) => c.person_id === personId)
        ),
  ])
  const list: StandingAssignment[] = ((assignments.data ?? []) as unknown as Row[])
    .filter((r) => r.requirements)
    .map((r) => ({
      id: r.id,
      term_id: r.requirements?.term_id ?? '',
      title: r.requirements?.title ?? '',
      due_at: r.requirements?.due_at ?? null,
      status: r.status ?? 'pending',
      note: r.note,
    }))
  return buildStanding((terms.data ?? []) as StandingTermInfo[], list, cases, today)
}
