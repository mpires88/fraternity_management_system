'use server'

import {
  createNoInputOrgQueryAction,
  createValidatedOrgAction,
} from '@/actions/utils/action-helpers'
import { assertGroupAdmin } from '@/actions/utils/assert-group-admin'
import { termBelongsToGroupDal } from '@/dal/housing'
import { getActiveMemberPersonIdsDal } from '@/dal/members'
import { resolveGroupSettingsDal } from '@/dal/platform-settings'
import { getPositionsForGroupDal } from '@/dal/positions'
import type { RolloverStatus } from '@/dal/term-rollover'
import { getRolloverStatusDal, turnoverPositionsDal } from '@/dal/term-rollover'
import { UserFacingError } from '@/lib/errors'
import { addDays, dateInTimeZone } from '@/lib/utils/dates'
import { chapterTimeZone, handoverDays } from '@/lib/utils/settings'
import { turnoverPositionsSchema } from '@/lib/validations/term-rollover'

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
    await assertGroupAdmin(supabase, groupId, 'Only group admins can run the rollover')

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

    // Outgoing officers keep access for the group's handover period, counted
    // in chapter time
    const { effective } = await resolveGroupSettingsDal(supabase, groupId)
    const today = dateInTimeZone(new Date(), chapterTimeZone(effective))
    const outgoingEndsOn = addDays(today, handoverDays(effective))

    const result = await turnoverPositionsDal(
      supabase,
      groupId,
      input.next_term_id,
      actor.personId,
      input.holders,
      { today, outgoingEndsOn }
    )
    if (!result.success) throw new UserFacingError(result.error ?? 'Turnover failed')
    return { ...result.data, outgoingEndsOn }
  },
  { revalidatePaths: ['/admin', '/officers'] }
)
