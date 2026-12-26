'use server'

import { createValidatedAction } from '@/actions/utils/action-helpers'
import { deletePersonActivityDal, savePersonActivityDal } from '@/dal/person-activities'
import { UserFacingError } from '@/lib/errors'
import { activityProblem } from '@/lib/utils/campus-activities'
import { dateInTimeZone } from '@/lib/utils/dates'
import {
  deleteCampusActivitySchema,
  saveCampusActivitySchema,
} from '@/lib/validations/campus-activity'

/**
 * Campus involvement (Phase 26.1). Members enter their own; nothing needs
 * confirming. Both actions act on the caller's own entries only: the
 * person id comes from the session, never from the form.
 */
export const saveCampusActivity = createValidatedAction(
  saveCampusActivitySchema,
  async (supabase, actor, input) => {
    // One day of slack, so a month that has begun in the member's zone is never "the future"
    const tomorrow = dateInTimeZone(new Date(Date.now() + 86_400_000))
    const problem = activityProblem(input, tomorrow)
    if (problem) throw new UserFacingError(problem)
    const result = await savePersonActivityDal(supabase, actor.personId, input)
    if (!result.success) throw new UserFacingError(result.error ?? 'This entry could not be saved')
  },
  { revalidatePaths: ['/profile', '/members'] }
)

export const deleteCampusActivity = createValidatedAction(
  deleteCampusActivitySchema,
  async (supabase, actor, input) => {
    const result = await deletePersonActivityDal(supabase, actor.personId, input.id)
    if (!result.success)
      throw new UserFacingError(result.error ?? 'This entry could not be removed')
  },
  { revalidatePaths: ['/profile', '/members'] }
)
