'use server'

import { createValidatedOrgAction } from '@/actions/utils/action-helpers'
import {
  decideReviewCaseDal,
  getReviewCaseGroupDal,
  getReviewCasesDal,
} from '@/dal/requirement-review'
import { UserFacingError } from '@/lib/errors'
import { decideReviewCaseSchema } from '@/lib/validations/review'

/**
 * A review committee member records the decision on a case (Phase 20.10).
 * The database checks it again: committee only, never one's own case, and
 * only a case that is waiting for a decision.
 */
export const decideReviewCase = createValidatedOrgAction(
  decideReviewCaseSchema,
  async (supabase, _actor, groupId, input) => {
    const list = await getReviewCasesDal(supabase, groupId)
    if (!list?.can_decide) {
      throw new UserFacingError('Only the review committee can decide a case')
    }
    if ((await getReviewCaseGroupDal(supabase, input.caseId)) !== groupId) {
      throw new UserFacingError('That case belongs to a different group')
    }
    if (!list.cases.some((c) => c.id === input.caseId)) {
      throw new UserFacingError('You cannot decide your own case')
    }
    await decideReviewCaseDal(supabase, input)
  },
  { revalidatePaths: ['/requirements'] }
)
