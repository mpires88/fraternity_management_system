'use server'

import { createValidatedOrgAction } from '@/actions/utils/action-helpers'
import {
  addPastOfficerDal,
  addPastTermDal,
  canEditHistoryDal,
  removePastOfficerDal,
} from '@/dal/chapter-history'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import { addPastOfficerSchema, removePastOfficerSchema } from '@/lib/validations/history'

/**
 * Officers of earlier semesters (Phase 26.6b): the group's admins and
 * platform admins. The database functions check the same and only ever
 * write to a term that is over.
 */
async function assertCanEditHistory(supabase: DbClient, groupId: string) {
  if (!(await canEditHistoryDal(supabase, groupId))) {
    throw new UserFacingError('Only admins can add to the history')
  }
}

export const addPastOfficer = createValidatedOrgAction(
  addPastOfficerSchema,
  async (supabase, _actor, groupId, input) => {
    await assertCanEditHistory(supabase, groupId)
    let termId = input.term_id
    if (!termId && input.definition_id && input.year) {
      const term = await addPastTermDal(supabase, groupId, input.definition_id, input.year)
      if (!term.success) throw new UserFacingError(term.error)
      termId = term.data
    }
    if (!termId) throw new UserFacingError('Choose the semester')
    const result = await addPastOfficerDal(supabase, groupId, {
      term_id: termId,
      position_id: input.position_id,
      person_id: input.person_id,
    })
    if (!result.success) throw new UserFacingError(result.error)
    return { term_id: termId }
  },
  { revalidatePaths: ['/history', '/members'] }
)

export const removePastOfficer = createValidatedOrgAction(
  removePastOfficerSchema,
  async (supabase, _actor, groupId, input) => {
    await assertCanEditHistory(supabase, groupId)
    const result = await removePastOfficerDal(supabase, input.assignment_id)
    if (!result.success) throw new UserFacingError(result.error)
  },
  { revalidatePaths: ['/history', '/members'] }
)
