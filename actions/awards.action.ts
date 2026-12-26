'use server'

import { createValidatedOrgAction } from '@/actions/utils/action-helpers'
import { assertGroupAdmin } from '@/actions/utils/assert-group-admin'
import {
  canGiveAwardsDal,
  giveAwardDal,
  removeAwardDal,
  saveAwardTypeDal,
  setAwardOfficesDal,
  setAwardTypeArchivedDal,
} from '@/dal/awards'
import { notifyAwardGiven } from '@/dal/notification-triggers'
import type { DbClient, MutationResult } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import { awardProblem } from '@/lib/utils/awards'
import {
  archiveAwardTypeSchema,
  awardOfficesSchema,
  giveAwardSchema,
  removeAwardSchema,
  saveAwardTypeSchema,
} from '@/lib/validations/award'

/**
 * Awards (Phase 26.2). Admins, the presiding officer and the holders of
 * the offices the admins chose may give awards and keep the list of
 * names. RLS enforces the same; this gives a clear answer instead of a
 * silent no-op.
 */
async function assertCanGiveAwards(supabase: DbClient, groupId: string) {
  if (!(await canGiveAwardsDal(supabase, groupId))) {
    throw new UserFacingError('You cannot give awards in this group')
  }
}

function done(result: MutationResult<void>) {
  if (!result.success) throw new UserFacingError(result.error)
}

const PATHS = { revalidatePaths: ['/members', '/profile'] }

export const saveAwardType = createValidatedOrgAction(
  saveAwardTypeSchema,
  async (supabase, _actor, groupId, input) => {
    await assertCanGiveAwards(supabase, groupId)
    done(await saveAwardTypeDal(supabase, groupId, input))
  },
  PATHS
)

export const archiveAwardType = createValidatedOrgAction(
  archiveAwardTypeSchema,
  async (supabase, _actor, groupId, input) => {
    await assertCanGiveAwards(supabase, groupId)
    done(await setAwardTypeArchivedDal(supabase, groupId, input.id, input.archived))
  },
  PATHS
)

export const giveAward = createValidatedOrgAction(
  giveAwardSchema,
  async (supabase, actor, groupId, input) => {
    await assertCanGiveAwards(supabase, groupId)
    const problem = awardProblem(input, new Date().getFullYear())
    if (problem) throw new UserFacingError(problem)
    done(await giveAwardDal(supabase, groupId, input, actor.personId))
    // Tell the recipient, unless they recorded it themselves or it went to the group
    if (input.person_id && input.person_id !== actor.personId) {
      await notifyAwardGiven(
        createServiceRoleClient(),
        groupId,
        input.person_id,
        input.award_type_id,
        input.year
      )
    }
  },
  PATHS
)

export const removeAward = createValidatedOrgAction(
  removeAwardSchema,
  async (supabase, _actor, groupId, input) => {
    await assertCanGiveAwards(supabase, groupId)
    done(await removeAwardDal(supabase, groupId, input.id))
  },
  PATHS
)

/** Which offices may give awards, besides admins and the presiding officer. Admins only. */
export const setAwardOffices = createValidatedOrgAction(
  awardOfficesSchema,
  async (supabase, _actor, groupId, input) => {
    await assertGroupAdmin(supabase, groupId, 'Only group admins can choose who gives awards')
    done(await setAwardOfficesDal(supabase, groupId, input.positionIds))
  },
  PATHS
)
