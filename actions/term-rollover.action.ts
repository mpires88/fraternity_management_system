'use server'

import {
  createNoInputOrgQueryAction,
  createValidatedOrgAction,
} from '@/actions/utils/action-helpers'
import { termBelongsToGroupDal } from '@/dal/housing'
import { getActiveMemberPersonIdsDal } from '@/dal/members'
import { getPositionsForGroupDal } from '@/dal/positions'
import type { RolloverStatus } from '@/dal/term-rollover'
import { getRolloverStatusDal, turnoverPositionsDal } from '@/dal/term-rollover'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import { turnoverPositionsSchema } from '@/lib/validations/term-rollover'

/** Officer turnover ends every current assignment — full-admin work. RLS
 * enforces it too; this gives a clear denial instead of a silent no-op. */
async function assertGroupAdmin(supabase: DbClient, groupId: string): Promise<void> {
  const { data } = await supabase.rpc('get_my_admin_group_ids')
  if (!((data as string[] | null) ?? []).includes(groupId)) {
    throw new UserFacingError('Only group admins can run the rollover')
  }
}

// ── Queries ────────────────────────────────────────────────────────────────

export const getRolloverChecklist = createNoInputOrgQueryAction<RolloverStatus>(
  async (supabase, _actor, groupId) => {
    return getRolloverStatusDal(supabase, groupId)
  }
)

// ── Position turnover ──────────────────────────────────────────────────────

export const turnoverPositions = createValidatedOrgAction(
  turnoverPositionsSchema,
  async (supabase, actor, groupId, input) => {
    await assertGroupAdmin(supabase, groupId)

    // Bind everything to THIS group: the term, the positions, and the people
    if (!(await termBelongsToGroupDal(supabase, groupId, input.next_term_id)))
      throw new UserFacingError('That term does not belong to this group')

    if (input.holders.length > 0) {
      const [positions, memberIds] = await Promise.all([
        getPositionsForGroupDal(supabase, groupId),
        getActiveMemberPersonIdsDal(supabase, groupId),
      ])
      const positionIds = new Set(positions.map((p) => p.id))
      const memberIdSet = new Set(memberIds)
      for (const h of input.holders) {
        if (!positionIds.has(h.position_id))
          throw new UserFacingError('A selected position does not belong to this group')
        if (!memberIdSet.has(h.person_id))
          throw new UserFacingError('A selected person is not an active member of this group')
      }
    }

    const result = await turnoverPositionsDal(
      supabase,
      groupId,
      input.next_term_id,
      actor.personId,
      input.holders
    )
    if (!result.success) throw new UserFacingError(result.error ?? 'Turnover failed')
    return result.data
  },
  { revalidatePaths: ['/admin'] }
)
